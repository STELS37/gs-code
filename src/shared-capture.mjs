// A project-scoped resident compiler owner. The SDK supplies MCP framing
// and connection negotiation; each connection gets its own agent session,
// while all captures use the same incremental compiler and byte store.
import net from "node:net";
import path from "node:path";
import {lstatSync,realpathSync,chmodSync} from "node:fs";

function socketPath(filename){
  if(process.platform==="win32")throw Error("Shared capture currently uses a Unix domain socket");
  const full=path.resolve(filename),parent=realpathSync(path.dirname(full)),info=lstatSync(parent);
  // The socket is reachable only inside its owner's private directory.
  // A configured project is an authority boundary, not a remote file RPC.
  if(!info.isDirectory()||info.uid!==process.getuid()||(info.mode&0o077)!==0)
    throw Error("Shared capture socket requires an owner-private directory (0700)");
  return path.join(parent,path.basename(full));
}
export async function openSharedCapture({manifest,snapshotStore,socket,identity="fragment",research}){
  if(!manifest||!snapshotStore||!socket)throw Error("Shared capture requires a manifest, database and socket path");
  if(!["merkle","fragment"].includes(identity))throw Error("Shared capture expects a persistent snapshot identity");
  const address=socketPath(socket),filename=path.resolve(manifest);
  const [{engine},{openSnapshotStore},{createAgentMcpServer},{serveStdio,StdioServerTransport}]=await Promise.all([
    import("./graph.mjs"),import("./snapshot-store.mjs"),import("./agent-mcp.mjs"),import("@modelcontextprotocol/server/stdio")]);
  const store=openSnapshotStore(snapshotStore);
  let captureSession;
  try{captureSession=engine.createCaptureSession({identity,immutableSnapshots:true,snapshotStore:store});}
  catch(error){store.close();throw error;}
  const peers=new Map();
  let closing=false,closed;
  const server=net.createServer(peer=>{
    peer.on("error",()=>peer.destroy());
    if(closing){peer.destroy();return;}
    const transport=new StdioServerTransport(peer,peer);
    let handle;
    try{
      handle=serveStdio(()=>createAgentMcpServer({manifest:filename,research,
        snapshotStore:store,identity,captureSession}),{transport,onerror:()=>peer.destroy()});
      peers.set(peer,handle);
      peer.once("close",()=>{peers.delete(peer);void handle.close().catch(()=>{});});
    }catch{peer.destroy();if(handle)void handle.close().catch(()=>{});}
  });
  function close(){
    if(closed)return closed;
    closing=true;
    closed=(async()=>{
      const stop=new Promise(resolve=>server.close(()=>resolve()));
      const sessions=[...peers.entries()];peers.clear();
      for(const [peer] of sessions)peer.destroy();
      await Promise.allSettled(sessions.map(([,handle])=>handle.close()));
      await stop;
      store.close();
    })();
    return closed;
  }
  try{
    await new Promise((resolve,reject)=>{
      const error=e=>{server.removeListener("listening",ready);reject(e);};
      const ready=()=>{server.removeListener("error",error);resolve();};
      server.once("error",error);server.once("listening",ready);
      server.listen({path:address,exclusive:true});
    });
    chmodSync(address,0o600);
    server.on("error",()=>{void close();});
  }catch(error){
    if(server.listening)await close();else store.close();
    throw error;
  }
  return Object.freeze({address,identity,close});
}
export async function serveSharedCapture(manifest,options){
  const {openConfiguredEvolution}=await import("./evolution-mcp.mjs");
  const research=await openConfiguredEvolution(options);
  const owner=await openSharedCapture({manifest,...options,research});
  const stop=()=>{void owner.close().catch(error=>{console.error(String(error));process.exitCode=1;});};
  process.once("SIGINT",stop);process.once("SIGTERM",stop);
  console.error("GS Code shared capture ready: "+owner.address);
}
// Byte-transparent stdio proxy. No custom JSON protocol, compiler or
// database is loaded in the independent agent process.
export async function connectSharedCapture(socket,{input=process.stdin,output=process.stdout}={}){
  const address=socketPath(socket);
  await new Promise((resolve,reject)=>{
    const peer=net.createConnection({path:address});
    let ended=false;
    const finish=error=>{
      if(ended)return;ended=true;
      input.unpipe(peer);peer.unpipe(output);input.pause();
      input.off("error",failed);output.off("error",failed);
      peer.destroy();
      if(error)reject(error);else resolve();
    };
    const failed=error=>finish(error);
    peer.once("error",failed);input.once("error",failed);output.once("error",failed);
    peer.once("connect",()=>{input.pipe(peer);peer.pipe(output,{end:false});});
    peer.once("close",()=>finish());
  });
}

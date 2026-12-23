// Shared resident owners use one byte-transparent MCP transport. The
// compiler and model supply factories; the endpoint owns only connections.
import net from "node:net";
import path from "node:path";
import {lstatSync,realpathSync,chmodSync} from "node:fs";
import {serveZeroDepCompatStdio as serveStdio,ZeroStdioServerTransport as StdioServerTransport} from "./zero-dep-mcp.mjs";
export function sharedMcpSocketPath(filename){
  if(process.platform==="win32")throw Error("Shared MCP currently uses a Unix domain socket");
  const full=path.resolve(filename),parent=realpathSync(path.dirname(full)),info=lstatSync(parent);
  if(!info.isDirectory()||info.uid!==process.getuid()||(info.mode&0o077)!==0)
    throw Error("Shared MCP socket requires an owner-private directory (0700)");
  const address=path.join(parent,path.basename(full));
  if(Buffer.byteLength(address)>(process.platform==="linux"?107:103))throw Error("MCP socket path exceeds Unix address capacity");
  return address;
}
export async function listenSharedMcpEndpoint({socket,factory}){
  const address=sharedMcpSocketPath(socket),peers=new Map();
  let closing=false,closed;
  const server=net.createServer(peer=>{
    peer.on("error",()=>peer.destroy());
    if(closing){peer.destroy();return;}
    const transport=new StdioServerTransport(peer,peer);
    let handle;
    try{
      handle=serveStdio(factory,{transport,onerror:()=>peer.destroy()});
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
    if(server.listening)await close();
    throw error;
  }
  return Object.freeze({address,connections:()=>peers.size,close});
}
export async function connectSharedMcp(socket,{input=process.stdin,output=process.stdout}={}){
  const address=sharedMcpSocketPath(socket);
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
export function serveSharedMcpOwner(owner,message){
  const stop=()=>{void owner.close().catch(error=>{console.error(String(error));process.exitCode=1;});};
  process.once("SIGINT",stop);process.once("SIGTERM",stop);
  console.error(message);
}

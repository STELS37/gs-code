// A project-scoped resident compiler owner. The SDK supplies MCP framing
// and connection negotiation; each connection gets its own agent session,
// while all captures use the same incremental compiler and byte store.
import net from "node:net";
import path from "node:path";
import {lstatSync,realpathSync,chmodSync,readFileSync} from "node:fs";

function socketPath(filename){
  if(process.platform==="win32")throw Error("Shared capture currently uses a Unix domain socket");
  const full=path.resolve(filename),parent=realpathSync(path.dirname(full)),info=lstatSync(parent);
  // The socket is reachable only inside its owner's private directory.
  // A configured project is an authority boundary, not a remote file RPC.
  if(!info.isDirectory()||info.uid!==process.getuid()||(info.mode&0o077)!==0)
    throw Error("Shared capture socket requires an owner-private directory (0700)");
  const address=path.join(parent,path.basename(full));
  if(Buffer.byteLength(address)>(process.platform==="linux"?107:103))throw Error("Capture socket path exceeds Unix address capacity");
  return address;
}
async function captureRuntime(){
  const [{engine},{openSnapshotStore},{createAgentMcpServer},{serveStdio,StdioServerTransport},resources]=await Promise.all([
    import("./graph.mjs"),import("./snapshot-store.mjs"),import("./agent-mcp.mjs"),
    import("@modelcontextprotocol/server/stdio"),import("./native-resources.mjs")]);
  return {engine,openSnapshotStore,createAgentMcpServer,serveStdio,StdioServerTransport,...resources};
}
// The transport endpoint does not own the database or compiler. Both the
// single-project and multi-project modes use this same connection path.
async function listenEndpoint({runtime,manifest,address,store,identity,captureSession,research,captureResources}){
  const {createAgentMcpServer,serveStdio,StdioServerTransport}=runtime;
  const peers=new Map();
  let closing=false,closed;
  const server=net.createServer(peer=>{
    peer.on("error",()=>peer.destroy());
    if(closing){peer.destroy();return;}
    const transport=new StdioServerTransport(peer,peer);
    let handle;
    try{
      handle=serveStdio(()=>createAgentMcpServer({manifest,research,
        snapshotStore:store,identity,captureSession,captureResources}),{transport,onerror:()=>peer.destroy()});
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
  return Object.freeze({address,identity,connections:()=>peers.size,close});
}
const validIdentity=identity=>["merkle","fragment"].includes(identity);
export async function openSharedCapture({manifest,snapshotStore,socket,identity="fragment",research}){
  if(!manifest||!snapshotStore||!socket)throw Error("Shared capture requires a manifest, database and socket path");
  if(!validIdentity(identity))throw Error("Shared capture expects a persistent snapshot identity");
  const address=socketPath(socket),runtime=await captureRuntime(),store=runtime.openSnapshotStore(snapshotStore,{sharedViews:true});
  try{
    const captureSession=runtime.engine.createCaptureSession({identity,immutableSnapshots:true,snapshotStore:store});
    const endpoint=await listenEndpoint({runtime,manifest:path.resolve(manifest),address,store,identity,captureSession,research});
    let closed;
    return Object.freeze({address,identity,close:()=>closed??=(async()=>{try{await endpoint.close();}finally{store.close();}})()});
  }catch(error){store.close();throw error;}
}

const defaultCaptureBudget=1024*1024*1024;
// One compiler owner per manifest/identity and one immutable object store
// for the entire configured domain. The existing native resource pool
// arbitrates disposable compiler state along with other registered caches.
export async function openSharedCapturePool({projects,snapshotStore,socketDirectory,
  maxBytes=defaultCaptureBudget,cacheBytes,resources,research}){
  if(!Array.isArray(projects)||!projects.length||!snapshotStore||!socketDirectory)
    throw Error("Expected capture projects, snapshot store and socket directory");
  const routes=new Map(),owners=new Map(),endpoints=new Map();
  for(const p of projects){
    if(typeof p?.id!=="string"||! /^[A-Za-z0-9_-]+$/.test(p.id)||routes.has(p.id)||
      typeof p.manifest!=="string"||!p.manifest||!validIdentity(p.identity??"fragment"))
      throw Error("Invalid or duplicate capture project");
    const manifest=path.resolve(p.manifest),identity=p.identity??"fragment",
      address=socketPath(path.join(socketDirectory,p.id+".sock")),key=JSON.stringify([manifest,identity]);
    routes.set(p.id,{id:p.id,manifest,identity,address,key});
  }
  const runtime=await captureRuntime();
  resources??=runtime.createNativeResourcePool({maxBytes});
  const store=runtime.openSnapshotStore(snapshotStore,{sharedViews:true,resources,...(cacheBytes===undefined?{}:{cacheBytes})});
  const {createTypeScriptLexicalCache}=await import("./adapters/typescript-lexical.mjs");
  const lexicalCache=createTypeScriptLexicalCache(resources);
  let closing=false,closed;
  const empty=()=>({compilerInputs:0,syntaxNodes:0,sourceUtf16Bytes:0,lexicalDeclarations:0,semanticRecords:0,estimatedBytes:0});
  function createOwner(route){
    let session,usage=empty(),requests=0,replays=0,analyses=0,evictions=0,creations=0,failures=0;
    const resource=resources.register("capture-compiler",target=>{
      if(usage.estimatedBytes<=target)return usage.estimatedBytes;
      session=undefined;usage=empty();evictions++;
      return 0;
    });
    const captureSession=Object.freeze({
      captureAccess(filename){
        if(closing||path.resolve(filename)!==route.manifest)throw Error("Capture owner unavailable for manifest");
        return resource.run(()=>{
          requests++;
          try{
            if(!session){session=runtime.engine.createCaptureSession({identity:route.identity,immutableSnapshots:true,snapshotStore:store,lexicalCache});creations++;}
            const result=session.captureAccess(filename);
            if(result.analysis.persistentCapture?.hit)replays++;else analyses++;
            usage=session.residency();
            resource.update(usage.estimatedBytes);
            return result;
          }catch(error){
            failures++;session=undefined;usage=empty();resource.update(0);throw error;
          }
        });
      }
    });
    return {id:route.id,captureSession,stats:()=>({resident:usage.estimatedBytes>0,requests,replays,analyses,evictions,creations,failures,...usage}),
      close(){session=undefined;usage=empty();resource.close();}};
  }
  function stats(){
    return {schema:"gs-code/capture-pool-status-v1",resources:resources.stats(),owners:owners.size,
      residentOwners:[...owners.values()].filter(o=>o.stats().resident).length,
      projects:[...routes.values()].map(r=>({id:r.id,owner:owners.get(r.key).id,identity:r.identity,
        connections:endpoints.get(r.id)?.connections()??0,...owners.get(r.key).stats()})),storage:store.stats(),lexical:lexicalCache.stats()};
  }
  function close(){
    if(closed)return closed;
    closing=true;
    closed=(async()=>{
      try{await Promise.allSettled([...endpoints.values()].map(e=>e.close()));}
      finally{for(const owner of owners.values())owner.close();lexicalCache.close();store.close();}
    })();
    return closed;
  }
  try{
    for(const route of routes.values())if(!owners.has(route.key))owners.set(route.key,createOwner(route));
    for(const route of routes.values()){
      const endpoint=await listenEndpoint({runtime,...route,store,research,
        captureSession:owners.get(route.key).captureSession,captureResources:stats});
      endpoints.set(route.id,endpoint);
    }
  }catch(error){await close();throw error;}
  return Object.freeze({projects:[...routes.values()].map(({id,address,identity})=>({id,address,identity})),
    stats,setBudget:bytes=>{resources.setBudget(bytes);return stats();},close});
}
function serveOwner(owner,message){
  const stop=()=>{void owner.close().catch(error=>{console.error(String(error));process.exitCode=1;});};
  process.once("SIGINT",stop);process.once("SIGTERM",stop);
  console.error(message);
}
export async function serveSharedCapture(manifest,options){
  const {openConfiguredEvolution}=await import("./evolution-mcp.mjs");
  const research=await openConfiguredEvolution(options);
  const owner=await openSharedCapture({manifest,...options,research});
  serveOwner(owner,"GS Code shared capture ready: "+owner.address);
}
export async function serveSharedCapturePool(filename,options={}){
  const config=JSON.parse(readFileSync(filename,"utf8")),root=path.dirname(path.resolve(filename));
  if(config?.schema!=="gs-code/capture-pool-v1"||!Array.isArray(config.projects)||
    typeof config.snapshotStore!=="string"||typeof config.socketDirectory!=="string")
    throw Error("Expected gs-code/capture-pool-v1 configuration");
  const {nativeResources}=await import("./native-resources.mjs");
  // The CLI owns its process: native proof/research caches can participate
  // in the same resource account rather than a second memory manager.
  nativeResources.setBudget(config.maxBytes??defaultCaptureBudget);
  const {openConfiguredEvolution}=await import("./evolution-mcp.mjs");
  const research=await openConfiguredEvolution(options);
  const owner=await openSharedCapturePool({projects:config.projects.map(p=>({...p,manifest:path.resolve(root,p.manifest)})),
    snapshotStore:path.resolve(root,config.snapshotStore),socketDirectory:path.resolve(root,config.socketDirectory),
    cacheBytes:config.cacheBytes,resources:nativeResources,research});
  serveOwner(owner,"GS Code capture pool ready: "+JSON.stringify(owner.projects));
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

#!/usr/bin/env node
import net from "node:net";
import {lstatSync,realpathSync,chmodSync} from "node:fs";
import path from "node:path";
import {readFileSync} from "node:fs";
import {createGuidedMcpServer} from "./guided-mcp.mjs";
import {registerEvolutionTools,openConfiguredEvolution} from "./evolution-mcp.mjs";
import {serveZeroDepCompatStdio as serveStdio,ZeroStdioServerTransport as StdioServerTransport} from "./zero-dep-mcp.mjs";
import {z} from "./zero-dep-schema.mjs";
import {engine} from "./graph.mjs";
import {createAgentSession,changeSections} from "./agent-session.mjs";
// Parse the project mode once. Shared research is a capability of every
// engineering session, not a separate mandatory server or network service.
const [mode,input,...args]=process.argv.slice(2);
const native=["--native","--native-graph","--native-ir","--native-store"];
const common={"--evolution-store":"evolutionStore","--catalog":"catalog"};
function options(fields){
  const result={};
  for(let i=0;i<args.length;i+=2){
    const flag=args[i];
    if(!Object.hasOwn(fields,flag)||!args[i+1]||Object.hasOwn(result,fields[flag]))
      throw new Error("Invalid or repeated GS Code option "+flag);
    result[fields[flag]]=args[i+1];
  }
  return result;
}
if(!input||!["--capture-pool","--capture-server","--capture-connect","--connect","--evolution-store","--manifest","--native-relations","--native-state","--native-physical","--native-tensor","--native-llama2c","--native-gguf",...native].includes(mode)){
  console.error("Usage: node src/mcp-stdio.mjs --capture-pool pool.json | --capture-server project.json --snapshot-store database --socket path | --connect path | --capture-connect path | --evolution-store directory [--catalog directory] | --manifest project.json [--snapshot-identity legacy|merkle|fragment] [--snapshot-store database [--snapshot sha256]] | --native-relations model.gs-or-json [--store directory] [--initial data.json] | --native-state model.gs-or-json --state-store directory-or-database [--state-backend tree|native|sqlite] [--proof-cache directory] | --native-physical model.gs-or-json [--memory map.json] | --native-tensor model.gs | --native-llama2c checkpoint.bin --tokenizer tokenizer.bin [--weight-format name] [--group-size N] | --native-gguf model.gguf [--socket path] [--capacity-bytes N] [--resource-budget-bytes N] [--max-batch-requests N] [--max-batch-tokens N] [--max-output-bytes N] [--max-wait-ms N] | (--native source.gs | --native-graph source.gs | --native-ir program.json | --native-store directory-or-database) [--proof-cache directory]. Engineering modes share a default local evolution store; override it with [--evolution-store directory] or GS_CODE_EVOLUTION_STORE and optionally select [--catalog directory]. Native scalar sessions accept [--arithmetic-profile profile.json] or GS_CODE_ARITHMETIC_PROFILE for calibrated JavaScript arithmetic selection.");
  process.exitCode=1;
}else if(mode==="--capture-pool"){
  const {serveSharedCapturePool}={serveSharedCapturePool:_r5ServeSharedCapturePool};
  await serveSharedCapturePool(input,options(common));
}else if(mode==="--capture-server"){
  const {serveSharedCapture}={serveSharedCapture:_r5ServeSharedCapture};
  await serveSharedCapture(input,options({...common,"--snapshot-store":"snapshotStore","--socket":"socket","--snapshot-identity":"identity"}));
}else if(mode==="--capture-connect"||mode==="--connect"){
  options({});
  const {connectSharedMcp}=await import("./mcp-stdio.mjs");
  await connectSharedMcp(input);
}else if(mode==="--evolution-store"){
  const {serveEvolution}=await import("./evolution-mcp.mjs");
  await serveEvolution({directory:input,...options({"--catalog":"catalog"})});
}else if(mode==="--manifest"){
  const {serveAgent}={serveAgent:_r5ServeAgent};
  await serveAgent(input,options({...common,"--snapshot-store":"snapshotStore","--snapshot":"resumeSnapshot","--snapshot-identity":"identity"}));
}else if(mode==="--native-relations"){
  const {serveNativeRelations}=await import("./native-relations-mcp.mjs");
  await serveNativeRelations({modelPath:input,...options({...common,"--initial":"initialPath","--store":"storePath"})});
}else if(mode==="--native-physical"){
  const {serveNativePhysical}=await import("./native-physical-mcp.mjs");
  await serveNativePhysical({modelPath:input,...options({...common,"--memory":"memoryPath"})});
}else if(mode==="--native-tensor"){
  const {serveNativeTensor}=await import("./native-tensor-mcp.mjs");
  await serveNativeTensor({modelPath:input,...options(common)});
}else if(mode==="--native-llama2c"){
  const {serveNativeLlama2c}=await import("./native-language-model-mcp.mjs");
  await serveNativeLlama2c({checkpoint:input,...options({...common,"--tokenizer":"tokenizerPath","--weight-format":"weightFormat","--group-size":"groupSize"})});
}else if(mode==="--native-gguf"){
  const {serveNativeGGUFLanguage}=await import("./native-language-model-mcp.mjs");
  await serveNativeGGUFLanguage({checkpoint:input,...options({...common,
    "--socket":"socket","--capacity-bytes":"capacityBytes","--resource-budget-bytes":"resourceBudgetBytes","--max-batch-requests":"maxBatchRequests",
    "--max-batch-tokens":"maxBatchTokens","--max-output-bytes":"maxOutputBytes","--max-wait-ms":"maxWaitMs",
    "--max-queued-requests":"maxQueuedRequests","--max-queued-tokens":"maxQueuedTokens"})});
}else if(mode==="--native-state"){
  const configured=options({...common,"--state-store":"storePath","--state-backend":"stateBackend","--proof-cache":"proofCacheDir"});
  if(!configured.storePath)throw new Error("Native state requires --state-store");
  const {serveNativeState}=await import("./native-state-mcp.mjs");
  await serveNativeState({modelPath:input,...configured});
}else{
  const {serveNative}=await import("./native-mcp.mjs");
  await serveNative({path:input,format:mode==="--native-store"?"store":mode==="--native-ir"?"ir":mode==="--native-graph"?"graph-source":"source",
    ...options({...common,"--proof-cache":"proofCacheDir","--arithmetic-profile":"arithmeticProfilePath"})});
}

// Consolidated R5: agent-mcp.mjs & shared-capture.mjs
// MCP is a transport adapter around the same in-process agent API.

const version=JSON.parse(readFileSync(new URL("../package.json",import.meta.url),"utf8")).version;
const snapshot=z.string().regex(/^[a-f0-9]{64}$/);
const id=z.string().min(1);
const pagination={offset:z.number().int().min(0).optional(),limit:z.number().int().min(1).max(100).optional()};
const reviewPair={expectedCurrent:snapshot,expectedBaseline:snapshot};
const depth=z.number().int().min(0).max(8).optional();
const sourceChars=z.number().int().min(0).max(16000).optional();
const object=z.looseObject({});
const contextOptions=z.strictObject({count:z.number().int().min(1).max(5).optional(),depth,limit:pagination.limit,sourceChars}).optional();

export function createAgentMcpServer({manifest,analysisEngine=engine,research,snapshotStore,resumeSnapshot,identity,captureSession,captureResources}) {
  const session=createAgentSession({engine:analysisEngine,manifest,snapshotStore,resumeSnapshot,identity,captureSession});
  const {register,finish}=createGuidedMcpServer({name:"gs-code",version,mode:"interop",
    instructions:"Use gs_status or gs_find to acquire a pinned snapshot. Request context in gs_find to combine search and evidence in one call, or use gs_context and gs_source separately. Edit through your normal coding tools. Call gs_refresh after edits, inspect gs_changes (declaration-impact-after and declaration-impact-before give source-linked symbol witnesses), prioritize catalogued tests using gs_test_plan, and verify independent test outcomes using gs_verify. A static report is not a passing runtime test. Retain the baseline until you explicitly choose to checkpoint. Use gs_migration_plan, gs_migration_preview and gs_migration_verify to discover, extract and compare supported exact value computations against their original pinned declarations."
  });
  register("gs_status","Get current and baseline snapshot IDs, analysis coverage, session scan count and component reuse statistics.",{},session.status);
  if(captureResources)register("gs_capture_resources","Inspect the configured shared compiler owners, estimated disposable memory, evictions, capture reuse and shared snapshot storage.",{},captureResources);
  register("gs_find","Find source declarations by name, file, category or one-based line and UTF-16 column in a pinned snapshot. Optionally include source and dependency context for the first matches in one call.",{
    snapshot:snapshot.optional(),query:z.string().optional(),file:z.string().optional(),line:z.number().int().min(1).optional(),column:z.number().int().min(1).optional(),category:z.string().optional(),
    match:z.enum(["exact","prefix","contains"]).optional(),...pagination,
    context:contextOptions},session.find);
  register("gs_context","Get a declaration's source, dependencies, dependents, effects, ports and protocol observations from a pinned version.",{
    snapshot,id,depth,limit:pagination.limit,sourceChars},session.context);
  register("gs_source","Read an exact UTF-16 range of a captured source file from a pinned snapshot, not mutable disk contents.",{
    snapshot,file:id,start:z.number().int().min(0).optional(),end:z.number().int().min(0).optional(),
    maxChars:z.number().int().min(1).max(16000).optional()},session.source);
  register("gs_trace","Trace candidate value/control dependencies from a value port, forward or backward.",{
    snapshot,port:id,direction:z.enum(["forward","backward"]).optional(),depth,limit:pagination.limit},session.trace);
  register("gs_migration_plan","Classify top-level TypeScript and Python declarations and captured exact closures in a pinned snapshot for exact value migration. Returns a paged inventory; unsupported code remains in the host.",{
    snapshot,file:z.string().optional(),...pagination},session.migrationPlan);
  register("gs_migration_preview","Produce canonical GS source for the exact pinned declaration without editing the project.",{
    snapshot,id},session.migrationPreview);
  register("gs_migration_verify","Compare the original TypeScript or Python lexical closure, GS interpreter and emitted JavaScript on independent cases; TypeScript also attempts independent symbolic equivalence verification. Bigint arguments are decimal strings, text arguments are JSON strings, booleans are JSON booleans; structured arguments use inputParameters' plain-data field paths; integer collections are arrays of exact decimal strings. Does not deploy.",{
    snapshot,id,cases:z.array(z.array(z.json())).min(1).max(1000),
    includeObservations:z.boolean().optional()},async({includeObservations=false,...args})=>{
      const report=await session.migrationPreview(args);
      if(includeObservations||!report.evidence.observations)return report;
      const {receiptHash:pinnedReceiptHash,evidence,...binding}=report;
      const {observations,receiptHash:verificationReceiptHash,...summary}=evidence;
      const failures=observations.filter(o=>!o.passed);
      return {...binding,schema:"gs-code/pinned-migration-summary-v1",pinnedReceiptHash,
        evidence:{...summary,verificationReceiptHash,passedCount:observations.length-failures.length,
          failedCount:failures.length,failures:failures.slice(0,20),remainingFailures:Math.max(0,failures.length-20)}};
    });
  register("gs_refresh","Analyze files after edits and retain the original baseline. Use review:false to defer whole-graph comparison until gs_review. Does not edit source.",{
    expectedCurrent:snapshot,review:z.boolean().optional()},session.refresh,{stateful:true});
  register("gs_review","Summarize static changes, impact scope and interface findings between the retained baseline and current snapshot.",reviewPair,session.review);
  register("gs_changes","Retrieve a page of change evidence, declaration impact witnesses or affected files for the exact baseline/current pair. For declaration impact, optionally bundle pinned source and dependency context.",{
    ...reviewPair,section:z.enum(changeSections),...pagination,context:contextOptions},session.changes);
  register("gs_test_plan","Prioritize test identifiers using a supplied test-to-source catalog or per-test executed-line coverage receipt bound to a retained snapshot. Includes every candidate test; does not run tests or prove coverage.",{
    ...reviewPair,catalog:object.optional(),coverage:object.optional(),baselineCatalog:object.optional(),baselineCoverage:object.optional(),removedOffset:z.number().int().min(0).optional(),...pagination},session.testPlan);
  register("gs_checkpoint","Explicitly advance the in-memory baseline to the current snapshot; does not imply verification or modify source.",reviewPair,
    session.checkpoint,{stateful:true});
  register("gs_plan","Compile a language-neutral executable contract and return a page of input-only runner cases.",{
    contract:object,maxCases:z.number().int().min(1).max(100000).optional(),...pagination},session.plan);
  register("gs_verify","Compare externally collected baseline and candidate observations against one independent oracle or contract; return exact counterexamples.",{
    ...reviewPair,oracle:object.optional(),contract:object.optional(),baselineReceipt:object,candidateReceipt:object,...pagination},session.verify);
  if(research)registerEvolutionTools(register,research);
  return finish();
}

async function _r5ServeAgent(manifest,options={}) {
  const research=await openConfiguredEvolution(options);
  if(options.resumeSnapshot&&!options.snapshotStore)throw new Error("Resume requires --snapshot-store");
  const snapshotStore=options.snapshotStore?
    (await import("./snapshot-store.mjs")).openSnapshotStore(options.snapshotStore):undefined;
  // The stdio helper resolves after connecting the transport, not after
  // its lifetime. Keep the backing store alive until the input closes.
  const close=()=>snapshotStore?.close();
  if(snapshotStore){process.stdin.once("end",close);process.stdin.once("close",close);}
  try{return await serveStdio(()=>createAgentMcpServer({manifest,research,snapshotStore,resumeSnapshot:options.resumeSnapshot,identity:options.identity}));}
  catch(error){process.stdin.off("end",close);process.stdin.off("close",close);close();throw error;}
}

// A project-scoped resident compiler owner. The SDK supplies MCP framing
// and connection negotiation; each connection gets its own agent session,
// while all captures use the same incremental compiler and byte store.
export {connectSharedMcp as connectSharedCapture};
async function captureRuntime(){
  const [{engine},{openSnapshotStore},{createAgentMcpServer},resources]=await Promise.all([
    import("./graph.mjs"),import("./snapshot-store.mjs"),Promise.resolve({serveAgent}),import("./native-resources.mjs")]);
  return {engine,openSnapshotStore,createAgentMcpServer,...resources};
}
async function listenEndpoint({runtime,manifest,address,store,identity,captureSession,research,captureResources}){
  const endpoint=await listenSharedMcpEndpoint({socket:address,factory:()=>runtime.createAgentMcpServer({manifest,research,
    snapshotStore:store,identity,captureSession,captureResources})});
  return Object.freeze({...endpoint,identity});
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
async function _r5ServeSharedCapture(manifest,options){
  const {openConfiguredEvolution}=await import("./evolution-mcp.mjs");
  const research=await openConfiguredEvolution(options);
  const owner=await openSharedCapture({manifest,...options,research});
  serveOwner(owner,"GS Code shared capture ready: "+owner.address);
}
async function _r5ServeSharedCapturePool(filename,options={}){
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


// Consolidated R6: shared-mcp.mjs
// Shared resident owners use one byte-transparent MCP transport. The
// compiler and model supply factories; the endpoint owns only connections.
export {sharedMcpSocketPath as socketPath};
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

const socketPath=sharedMcpSocketPath,serveOwner=serveSharedMcpOwner;

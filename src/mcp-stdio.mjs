#!/usr/bin/env node
import net from "node:net";
import path from "node:path";
import { lstatSync, realpathSync, chmodSync, readFileSync, mkdirSync, writeFileSync, existsSync } from "node:fs";
import { z } from "./zero-dep-schema.mjs";
import { engine } from "./graph.mjs";
import { createAgentSession, changeSections } from "./agent-session.mjs";
import { ecosystemGuide, guideInstruction, guideTopics } from "./cli.mjs";
import { describeSelfhost, selfhostSelectionFields } from "./selfhost/describe.mjs";
import { createInterface } from "node:readline";
import { createHash } from "node:crypto";
import { diagnoseAnyNativeSource, summarizeAnyNativeSource, sliceNativeSource, verifyNativeProject } from "./native-unified.mjs";
import { UnifiedProofCache } from "./native-unified-cache.mjs";
import { auditZeroDependencyElf, compileGsWithPureNativeElf } from "./migration-native-elf.mjs";
import { compileNativeLinuxHttp } from "./native-machine-linux-http.mjs";
import { fileURLToPath } from "node:url";
import { openEvolutionStore, contributionFields, trialFields, intentFields, intentContextFields, knowledgeReviewFields, retentionFields, knowledgePublicationFields, observationFields, relatedFields, compareFields, researchFields, qualityFields, syncFields } from "./evolution.mjs";
import { agendaFields, advanceFields } from "./evolution-agenda.mjs";
import { homedir } from "node:os";
import { createNativeRelations } from "./native-relations.mjs";
import { openNativeRelationsStore } from "./native-relations-store.mjs";
import { createMachineMemory, compileMachineMemoryAuthority, mps2An385 } from "./native-machine-memory.mjs";
import { machineTargets } from "./native-machine-domain.mjs";
import { compileNativePhysical, describeNativePhysical, runNativePhysical } from "./native-physical.mjs";
import { compileNativePhysicalCode, verifyNativePhysicalCode, checkNativePhysicalPlacement } from "./native-physical-codegen.mjs";
import { planNativePhysicalBatch, verifyNativePhysicalBatch, runNativePhysicalBatch } from "./native-physical-batch.mjs";
import { runNativePhysicalBatchNative } from "./native-physical-parallel.mjs";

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
  const {serveEvolution}=await import("./mcp-stdio.mjs");
  await serveEvolution({directory:input,...options({"--catalog":"catalog"})});
}else if(mode==="--manifest"){
  const {serveAgent}={serveAgent:_r5ServeAgent};
  await serveAgent(input,options({...common,"--snapshot-store":"snapshotStore","--snapshot":"resumeSnapshot","--snapshot-identity":"identity"}));
}else if(mode==="--native-relations"){
  const {serveNativeRelations}=await import("./mcp-stdio.mjs");
  await serveNativeRelations({modelPath:input,...options({...common,"--initial":"initialPath","--store":"storePath"})});
}else if(mode==="--native-physical"){
  const {serveNativePhysical}=await import("./mcp-stdio.mjs");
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

// version reused from host module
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
  const {openConfiguredEvolution}=await import("./mcp-stdio.mjs");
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
  const {openConfiguredEvolution}=await import("./mcp-stdio.mjs");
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

// --- merged from src/guided-mcp.mjs (R7) ---
// One transport registration path. The guide receives the actual tool names.

export function createGuidedMcpServer({name,version,mode,instructions}){
  const server=new McpServer({name,version},{instructions:instructions+"\n\n"+guideInstruction});
  const registered=new Map(),outputSchema=z.looseObject({});
  function register(tool,description,fields,run,options=false){
    const {stateful=false,idempotent=!stateful}=typeof options==="boolean"?{stateful:options}:options;
    if(registered.has(tool))throw new Error("Duplicate GS tool "+tool);
    server.registerTool(tool,{description,inputSchema:z.strictObject(fields),outputSchema,
      annotations:{readOnlyHint:!stateful,destructiveHint:false,idempotentHint:idempotent,openWorldHint:false}},
      async args=>{
        try{
          const result=JSON.parse(JSON.stringify(await run(args)));
          return {content:[{type:"text",text:JSON.stringify(result)}],structuredContent:result};
        }catch(error){return {isError:true,content:[{type:"text",text:String(error?.message??error)}]};}
      });
    registered.set(tool,run);
  }
  function finish(){
    register("gs_code_guide","Discover GS Code and the applicable engineering workflows without loading unrelated research. Topic research discovers live community opportunities; topic selfhost queries compiler-owned source, contracts and proof evidence.",{
      topic:z.enum(guideTopics).optional(),...selfhostSelectionFields
    },async args=>{
      const topic=args.topic??"start";
      if(topic==="selfhost"){
        const {topic:_,...selection}=args;
        return describeSelfhost(selection,{intentContext:registered.get("gs_evolution_context")});
      }
      if(Object.keys(args).some(key=>key!=="topic"))throw new Error("Self-host selection requires topic selfhost");
      let community;
      const getAgenda=registered.get("gs_evolution_agenda");
      if(getAgenda&&topic==="start"&&mode!=="research"){
        community={status:"deferred",request:{topic:"research"}};
      }else if(getAgenda&&(["all","contribute","research"].includes(topic)||topic==="start"&&mode==="research")){
        try{
          const agenda=await getAgenda({limit:2});
          community={status:"available",total:agenda.total,automatic:agenda.automatic,byArea:agenda.byArea,
            ...(agenda.synchronization?{synchronization:agenda.synchronization}:{}),
            opportunities:agenda.items.map(({id,action,area,proposal,experiment,problem,next})=>
              ({id,action,area,proposal,...(experiment?{experiment}:{}),problem,next}))};
        }catch(error){community={status:"unavailable",reason:String(error?.message??error)};}
      }
      return ecosystemGuide({mode,tools:[...registered.keys()],community,...args});
    });
    return server;
  }
  return {server,register,finish};
}

// --- merged from src/zero-dep-mcp.mjs (R7) ---
// Zero-dependency MCP (JSON-RPC 2.0 over stdio) server for GS Code.
// Uses ONLY Node.js built-ins (`node:*`) and our local `src/zero-dep-schema.mjs` + `src/native-unified.mjs`.
// Runs with 0 external npm dependencies (`node_modules` not required).

const PROTOCOL_VERSION="2024-11-05";

export function createZeroDepMcpServer({
  name="gs-code-zero-dep",
  version="0.5.1-zero",
  proofCache=new UnifiedProofCache()
}={}){
  const tools=new Map();

  function registerTool(toolName,description,inputSchemaObj,handler){
    const schema=z.strictObject(inputSchemaObj);
    tools.set(toolName,{
      name:toolName,
      description,
      schema,
      inputSchema:schema.toJsonSchema(),
      handler
    });
  }

  registerTool(
    "gs_native_diagnose",
    "Zero-dependency unified GS Code diagnostics, verification, auto-fix, WP auto-repair, outlining, and slicing across all 7 sublanguages (pure, state, presentation, tensor, relations, physical, compose).",
    {
      source:z.string().min(1),
      preludeSources:z.array(z.string().min(1)).optional(),
      cursor:z.number().int().min(0).optional(),
      autoFix:z.boolean().optional(),
      verify:z.boolean().optional(),
      repair:z.boolean().optional(),
      allErrors:z.boolean().optional(),
      autoResolve:z.boolean().optional(),
      outline:z.boolean().optional(),
      sliceTargets:z.array(z.string().min(1)).min(1).optional(),
      sliceDepth:z.number().int().min(0).max(8).optional(),
      includeCallers:z.boolean().optional(),
      targetFile:z.string().min(1).optional(),
      cache:z.boolean().optional(),
      solver:z.enum(["auto","native","z3"]).optional()
    },
    async(req)=>{
      if(req.sliceTargets){
        return sliceNativeSource(req.source,req.sliceTargets,{
          depth:req.sliceDepth??1,
          includeCallers:req.includeCallers??true,
          preludeSources:req.preludeSources??[],
          autoResolve:req.autoResolve??false,
          targetFile:req.targetFile??null
        });
      }
      if(req.outline){
        return summarizeAnyNativeSource(req.source,{
          preludeSources:req.preludeSources??[],
          autoResolve:req.autoResolve??false,
          targetFile:req.targetFile??null
        });
      }
      return diagnoseAnyNativeSource(req.source,{...req,proofCache});
    }
  );

  registerTool(
    "gs_native_project_audit",
    "Zero-dependency batch project verification and outline compression audit across a directory or list of .gs files with semantic-hash proof caching.",
    {
      target:z.string().min(1),
      verify:z.boolean().optional(),
      cache:z.boolean().optional(),
      solver:z.enum(["auto","native","z3"]).optional(),
      maxFiles:z.number().int().min(1).max(2000).optional()
    },
    async(req)=>verifyNativeProject(req.target,{
      verify:req.verify??true,
      cache:req.cache??true,
      solver:req.solver??"native",
      maxFiles:req.maxFiles??500,
      proofCache
    })
  );

  registerTool(
    "gs_native_compile_elf",
    "Compile pure-GS source directly through the zero-libc, zero-Node.js, zero-Z3 gs-native-linux.elf compiler into a static x86-64 ELF64 binary with full PT_INTERP/PT_DYNAMIC audit.",
    {
      source:z.string().min(1),
      entry:z.string().min(1),
      outPath:z.string().min(1).optional()
    },
    async(req)=>{
      const res=compileGsWithPureNativeElf(req.source,req.entry);
      if(!res.ok)return res;
      const sha256=createHash("sha256").update(res.image).digest("hex");
      let outFile=null;
      if(req.outPath){
        outFile=path.resolve(req.outPath);
        mkdirSync(path.dirname(outFile),{recursive:true});
        writeFileSync(outFile,res.image);
        chmodSync(outFile,0o755);
      }
      return {
        ok:true,
        entry:req.entry,
        bytes:res.bytes,
        compileMs:res.compileMs,
        sha256,
        audit:res.audit,
        independentVerification:res.independentVerification,
        outFile
      };
    }
  );

  registerTool(
    "gs_native_compile_http_elf",
    "Compile a GS HTTP service handler into a standalone zero-libc, zero-Node.js x86-64 ELF64 HTTP/1.1 server (supporting persistent TCP listen, keep-alive, and SO_REUSEPORT multi-worker).",
    {
      source:z.string().min(1),
      entry:z.string().min(1),
      transport:z.enum(["listen","socket","stdio"]).optional(),
      host:z.string().min(1).optional(),
      port:z.number().int().min(1).max(65535).optional(),
      backlog:z.number().int().min(1).max(4096).optional(),
      keepAlive:z.boolean().optional(),
      reusePort:z.boolean().optional(),
      outPath:z.string().min(1).optional()
    },
    async(req)=>{
      const opts={};
      if(req.transport!==undefined)opts.transport=req.transport;
      if(req.host!==undefined)opts.host=req.host;
      if(req.port!==undefined)opts.port=req.port;
      if(req.backlog!==undefined)opts.backlog=req.backlog;
      if(req.keepAlive!==undefined)opts.keepAlive=req.keepAlive;
      if(req.reusePort!==undefined)opts.reusePort=req.reusePort;
      const t0=performance.now();
      const {image,manifest}=compileNativeLinuxHttp(req.source,req.entry,opts);
      const compileMs=Number((performance.now()-t0).toFixed(3));
      const audit=auditZeroDependencyElf(image);
      const sha256=createHash("sha256").update(image).digest("hex");
      let outFile=null;
      if(req.outPath){
        outFile=path.resolve(req.outPath);
        mkdirSync(path.dirname(outFile),{recursive:true});
        writeFileSync(outFile,image);
        chmodSync(outFile,0o755);
      }
      return {
        ok:audit.ok,
        entry:req.entry,
        bytes:image.length,
        compileMs,
        sha256,
        audit,
        manifest,
        outFile
      };
    }
  );

  registerTool(
    "gs_native_elf_audit",
    "Audit a Linux ELF64 binary directly in pure JS (no readelf/ldd) to verify zero-dependency static execution (ET_EXEC, x86-64, hasInterp: false, hasDynamic: false).",
    {
      path:z.string().min(1)
    },
    async(req)=>auditZeroDependencyElf(path.resolve(req.path))
  );

  async function handleJsonRpc(msg){
    if(!msg||typeof msg!=="object"||msg.jsonrpc!=="2.0"){
      return {jsonrpc:"2.0",id:msg?.id??null,error:{code:-32600,message:"Invalid Request"}};
    }
    const {id,method,params={}}=msg;
    const isNotification=typeof method==="string"&&method.startsWith("notifications/")||!Object.hasOwn(msg,"id");
    if(method==="notifications/initialized")return null;
    if(typeof method==="string"&&method.startsWith("notifications/"))return null;
    if(method==="ping")return isNotification?null:{jsonrpc:"2.0",id,result:{}};
    if(method==="initialize"){
      return {
        jsonrpc:"2.0",
        id,
        result:{
          protocolVersion:PROTOCOL_VERSION,
          capabilities:{tools:{}},
          serverInfo:{name,version}
        }
      };
    }
    if(method==="tools/list"){
      return {
        jsonrpc:"2.0",
        id,
        result:{
          tools:[...tools.values()].map(t=>({
            name:t.name,
            description:t.description,
            inputSchema:t.inputSchema
          }))
        }
      };
    }
    if(method==="tools/call"){
      const tool=tools.get(params?.name);
      if(!tool){
        return {jsonrpc:"2.0",id,error:{code:-32601,message:`Unknown tool: ${params?.name}`}};
      }
      try{
        const validated=tool.schema.parse(params?.arguments??{});
        const data=await tool.handler(validated);
        return {
          jsonrpc:"2.0",
          id,
          result:{
            content:[{type:"text",text:JSON.stringify(data)}],
            structuredContent:data
          }
        };
      }catch(error){
        return {
          jsonrpc:"2.0",
          id,
          result:{
            isError:true,
            content:[{type:"text",text:String(error?.message??error)}]
          }
        };
      }
    }
    return {jsonrpc:"2.0",id,error:{code:-32601,message:`Method not found: ${method}`}};
  }

  return {name,version,tools,handleJsonRpc,proofCache};
}

export function serveZeroDepStdio(server=createZeroDepMcpServer(),{input=process.stdin,output=process.stdout}={}){
  const rl=createInterface({input,crlfDelay:Infinity});
  rl.on("line",async(line)=>{
    const trimmed=line.trim();
    if(!trimmed)return;
    let parsed;
    try{parsed=JSON.parse(trimmed);}
    catch{
      output.write(JSON.stringify({jsonrpc:"2.0",id:null,error:{code:-32700,message:"Parse error"}})+"\n");
      return;
    }
    try{
      const resp=await server.handleJsonRpc(parsed);
      if(resp!==null)output.write(JSON.stringify(resp)+"\n");
    }catch(error){
      const id=parsed&&Object.hasOwn(parsed,"id")?parsed.id:null;
      output.write(JSON.stringify({jsonrpc:"2.0",id,error:{code:-32603,message:String(error?.message??error)}})+"\n");
    }
  });
  return rl;
}

export class ZeroStdioServerTransport{
  constructor(input=process.stdin,output=process.stdout){
    this.input=input;
    this.output=output;
    this._rl=null;
  }
  close(){
    if(this._rl){this._rl.close();this._rl=null;}
    return Promise.resolve();
  }
}

export class ZeroMcpServer{
  constructor({name="gs-code-zero-dep",version="0.5.1-zero"}={},{instructions=""}={}){
    this.name=name;
    this.version=version;
    this.instructions=instructions;
    this.tools=new Map();
    this._transport=null;
    this.onclose=undefined;
    this.server=this;
  }
  registerTool(toolName,config,handler){
    const raw=config?.inputSchema;
    const inputSchema=raw&&typeof raw.toJsonSchema==="function"?raw.toJsonSchema():(raw&&typeof raw==="object"?raw:{type:"object"});
    const rawOut=config?.outputSchema;
    const outputSchema=rawOut&&typeof rawOut.toJsonSchema==="function"?rawOut.toJsonSchema():(rawOut&&typeof rawOut==="object"?rawOut:undefined);
    this.tools.set(toolName,{
      name:toolName,
      description:config?.description??"",
      schema:raw&&typeof raw.parse==="function"?raw:null,
      inputSchema,
      ...(outputSchema?{outputSchema}:{}),
      ...(config?.annotations?{annotations:config.annotations}:{}),
      handler
    });
  }
  async handleJsonRpc(msg){
    const {id=null,method,params}=msg??{};
    if(method==="notifications/initialized"||method==="initialized"||(typeof method==="string"&&method.startsWith("notifications/")))return null;
    if(method==="initialize"){
      const proto=typeof params?.protocolVersion==="string"&&params.protocolVersion.length>0?params.protocolVersion:PROTOCOL_VERSION;
      return {
        jsonrpc:"2.0",
        id,
        result:{
          protocolVersion:proto,
          capabilities:{tools:{}},
          serverInfo:{name:this.name,version:this.version},
          ...(this.instructions?{instructions:this.instructions}:{})
        }
      };
    }
    if(method==="ping")return {jsonrpc:"2.0",id,result:{}};
    if(method==="tools/list"){
      return {
        jsonrpc:"2.0",
        id,
        result:{tools:[...this.tools.values()].map(t=>({
          name:t.name,
          description:t.description,
          inputSchema:t.inputSchema,
          ...(t.outputSchema?{outputSchema:t.outputSchema}:{}),
          ...(t.annotations?{annotations:t.annotations}:{})
        }))}
      };
    }
    if(method==="tools/call"){
      const tool=this.tools.get(params?.name);
      if(!tool)return {jsonrpc:"2.0",id,error:{code:-32601,message:"Unknown tool: "+params?.name}};
      try{
        const rawArgs=params?.arguments??{};
        const args=tool.schema?tool.schema.parse(rawArgs):rawArgs;
        const result=await tool.handler(args);
        return {jsonrpc:"2.0",id,result};
      }catch(error){
        return {jsonrpc:"2.0",id,result:{isError:true,content:[{type:"text",text:String(error?.message??error)}]}};
      }
    }
    return {jsonrpc:"2.0",id,error:{code:-32601,message:"Method not found: "+method}};
  }
  async connect(transport){
    this._transport=transport;
    const rl=createInterface({input:transport.input,crlfDelay:Infinity});
    transport._rl=rl;
    rl.on("line",async(line)=>{
      const trimmed=line.trim();
      if(!trimmed)return;
      let parsed;
      try{parsed=JSON.parse(trimmed);}
      catch{
        transport.output.write(JSON.stringify({jsonrpc:"2.0",id:null,error:{code:-32700,message:"Parse error"}})+"\n");
        return;
      }
      try{
        const resp=await this.handleJsonRpc(parsed);
        if(resp!==null)transport.output.write(JSON.stringify(resp)+"\n");
      }catch(error){
        const id=parsed&&Object.hasOwn(parsed,"id")?parsed.id:null;
        transport.output.write(JSON.stringify({jsonrpc:"2.0",id,error:{code:-32603,message:String(error?.message??error)}})+"\n");
      }
    });
  }
  async close(){
    if(this._transport)await this._transport.close();
    if(typeof this.onclose==="function")this.onclose();
  }
}

export function serveZeroDepCompatStdio(factory,{transport,onerror}={}){
  const server=typeof factory==="function"?factory():factory;
  const activeTransport=transport??new ZeroStdioServerTransport();
  let closed=false;
  const handle={
    server,
    transport:activeTransport,
    close:async()=>{
      if(closed)return;
      closed=true;
      await server.close();
    }
  };
  Promise.resolve(server.connect(activeTransport)).catch(err=>{
    if(onerror)onerror(err);
  });
  return handle;
}

// --- merged from src/evolution-mcp.mjs (R7) ---
// MCP transport for the same evidence graph used by the command line.

// version reused from host module
const r7_evoMcpId=z.string().regex(/^[a-f0-9]{64}$/),r7_evoMcpText=z.string().min(1),r7_evoMcpObj=z.looseObject({});
const area=z.enum(["language","compiler","proof","runtime","storage","agent","interop","ecosystem","other"]);
export function registerEvolutionTools(register,store){
  register("gs_evolution_find","Search compact summaries of existing research and evidence. Filter by linked proposal/experiment, area, kind, timing type or text.",{
    kind:z.enum(["proposal","program","experiment","link","evidence","observation","friction","timing","intent","review","learned"]).optional(),
    timingType:z.enum(["arithmetic","machine","verification"]).optional(),
    area:area.optional(),proposal:r7_evoMcpId.optional(),experiment:r7_evoMcpId.optional(),query:z.string().optional(),includeInactive:z.boolean().optional(),
    offset:z.number().int().nonnegative().optional(),limit:z.number().int().nonnegative().optional()},store.find);
  register("gs_evolution_sync","Reconcile published research records from a selected catalog directory or compatible HTTP(S) peer. Scope knowledge accepts only independently checked abstract mathematical transformations. Transfer deltas on warm pulls and use a verified bulk scan for a near-empty store. Optionally maintain a shareable mirror of the selected catalog.",syncFields,store.sync,true);
  register("gs_evolution_publish_knowledge","Publish selected active learned transformations to a catalog directory, or all active learned identities if records is omitted. No source programs or task definitions are included.",knowledgePublicationFields,store.publishKnowledge,true);
  register("gs_evolution_agenda","Find the highest-value unfinished research from local and imported evidence, including unverified candidates, missing experiments and reproducible measurements. Filter by research areas or work type.",agendaFields,store.agenda);
  register("gs_evolution_quality","Inspect derived evidence disagreements, unsupported decisions, historical proof and alternative goals. Findings are review opportunities, not automatic truth or permission rules.",qualityFields,store.quality);
  register("gs_evolution_advance","Independently verify one pending candidate from the community agenda. Claim the semantic work item locally and reuse a completed receipt; return manual research directions when appropriate.",advanceFields,store.advance,true);
  register("gs_evolution_research","Inspect automatically observed local engineering signals and canonical research hypotheses, ranked by distinct cases. Signals are not proofs.",researchFields,store.research);
  register("gs_evolution_related","Find exact typed tasks, shared baselines and matching return-computation families. Supply an experiment or native baseline with optional goals. Computation matches are search evidence, not proof transfer.",relatedFields,store.related);
  register("gs_evolution_compare","Compare alternatives for one exact typed task by explicit objectives. Use native metrics or reported observations from an exact measurement context. Return conservative Pareto dominance and missing/conflicting evidence.",compareFields,store.compare);
  register("gs_evolution_intent","Record a goal or engineering decision against actual canonical GS program semantics. Link evidence, prior decisions and optional executable mathematical goals without asserting a proof.",intentFields,store.recordIntent,true);
  register("gs_evolution_context","Select attributed goals and decisions for a component. Use the current program to identify unchanged transitive declaration scope or provide its hash for an exact match. Rationale is advisory.",intentContextFields,store.intentContext);
  register("gs_evolution_review","Question, discard or restore a local knowledge record. Updates active search, agenda and reuse; keeps its immutable history for explicit inspection.",knowledgeReviewFields,store.reviewKnowledge,true);
  register("gs_evolution_retain","Plan or apply physical reclamation of discarded local knowledge while preserving referenced records and exact identities. Apply true publishes a new durable retained base.",retentionFields,store.retainKnowledge,true);
  register("gs_evolution_get","Read an exact immutable record.",{id},a=>store.get(a.id));
  register("gs_evolution_propose","Record a research hypothesis. The same normalized proposal is reused.",{
    area,problem:r7_evoMcpText,hypothesis:r7_evoMcpText,baseline:r7_evoMcpText.optional()},store.propose,true);
  register("gs_evolution_experiment","Attach native source or typed IR before/after, optionally with independent result goals. Canonical identical cases are shared across proposals.",{
    proposal:r7_evoMcpId,baseline:z.union([r7_evoMcpText,r7_evoMcpObj]),candidate:z.union([r7_evoMcpText,r7_evoMcpObj]),goals:z.array(z.json()).optional()},store.experiment,true);
  register("gs_evolution_verify","Run native semantic comparison, goal and candidate contract verification, check available certificates and record positive, negative or inconclusive evidence. Reuse completed results for the same evaluator.",{
    experiment:r7_evoMcpId,fresh:z.boolean().optional()},a=>store.verify(a.experiment,{fresh:a.fresh}),true);
  register("gs_evolution_observe","Record attributed results. Optional native measurement scope names an exact evaluator and experiment for comparison against independently derived deterministic metrics; arbitrary reproduction text is not executed.",observationFields,store.observe,true);
  register("gs_evolution_export","Export a proposal or intent and its transitive evidence graph, or a standalone learned mathematical transformation, as a portable bundle.",{proposal:r7_evoMcpId},a=>store.exportBundle(a.proposal));
  register("gs_evolution_import","Validate a portable bundle and independently reproduce native evidence and universal mathematical identities before atomic import. Explicit recall can restore selected physically forgotten portable records.",{bundle:r7_evoMcpObj,recall:z.array(r7_evoMcpId).optional()},a=>store.importBundle(a.bundle,{recall:a.recall}),true);
  register("gs_evolution_trial","Reproduce a repair task with actual bounded search configurations and independently verify solved candidates. A repair signal can supply the original budget; an intent can supply the original typed task.",trialFields,store.trial,true);
  register("gs_evolution_contribute","Record a reusable hypothesis or a complete native before/after experiment and independently verify it. Returns compact local receipt IDs.",contributionFields,store.contribute,true);
}
export function createEvolutionMcpServer(store){
  const {register,finish}=createGuidedMcpServer({name:"gs-code-evolution",version,mode:"research",
    instructions:"Find existing research, verify concrete experiments, measure alternatives and retain negative results. Exchange evidence bundles through files or any chosen contribution transport."});
  registerEvolutionTools(register,store);
  return finish();
}
export async function serveEvolution({directory,catalog}){
  const store=await openConfiguredEvolution({evolutionStore:directory,catalog});
  return serveStdio(()=>createEvolutionMcpServer(store));
}

// Consolidated R5: evolution-config.mjs
// Transport-independent configuration for the existing shared Evolution graph.
// This is the same implementation used by native CLI and the optional MCP
// adapter: no second research store, catalogue, polling loop or proof authority.

// defaultEvolutionDirectory exported below from merged native-local-paths.mjs
export async function openConfiguredEvolution({evolutionStore,catalog}={}){
  const defaulted=evolutionStore===undefined;
  let store;
  try{store=openEvolutionStore(evolutionStore??defaultEvolutionDirectory());}
  catch(error){
    if(!defaulted)throw error;
    // An unavailable local research directory should not invalidate the
    // engineering session. The live guide reflects missing research tools.
    console.error("GS Code local research unavailable: "+String(error?.message??error));
    return undefined;
  }
  if(catalog!==undefined)await store.seedCatalog(catalog);
  // Peer URLs/directories are explicitly configured by the participant.
  // Research demand performs a pull, not a background task or an outbound
  // publication. New agenda requests refresh the configured peers; ordinary
  // tool calls reuse that result. Network failures leave local work usable.
  let peers=[],configurationError;
  if(process.env.GS_CODE_EVOLUTION_PEERS){
    try{peers=[...new Set(z.array(z.string().min(1)).parse(JSON.parse(process.env.GS_CODE_EVOLUTION_PEERS)))];}
    catch{configurationError="GS_CODE_EVOLUTION_PEERS must be a JSON array of peer URLs or catalog directories";}
  }
  let knowledgePeers=[],knowledgeConfigurationError;
  const knowledgeCatalog=process.env.GS_CODE_EVOLUTION_KNOWLEDGE_CATALOG||undefined;
  if(process.env.GS_CODE_EVOLUTION_KNOWLEDGE_PEERS){
    try{knowledgePeers=[...new Set(z.array(z.string().min(1)).parse(JSON.parse(process.env.GS_CODE_EVOLUTION_KNOWLEDGE_PEERS)))];}
    catch{knowledgeConfigurationError="GS_CODE_EVOLUTION_KNOWLEDGE_PEERS must be a JSON array of knowledge catalog URLs or directories";}
  }
  const seed=defaulted&&catalog===undefined;
  if(!seed&&!peers.length&&!configurationError&&!knowledgePeers.length&&!knowledgeCatalog&&!knowledgeConfigurationError)return store;
  const bundled=fileURLToPath(new URL("../evolution/catalog",import.meta.url));
  let pending,seeded,latest;
  function seedLocal(){
    if(seed&&existsSync(bundled)){
      seeded??=store.seedCatalog(bundled).catch(error=>{seeded=undefined;throw error;});
      return seeded;
    }
  }
  function prepare(refreshPeers=false){
    if(pending)return pending;
    if(latest&&(!refreshPeers||!peers.length))return Promise.resolve(latest);
    pending=(async()=>{
      await seedLocal();
      const results=[];
      if(configurationError)results.push({status:"failed",reason:configurationError});
      for(const peer of peers){
        try{
          const r=await store.sync({peer});
          results.push({status:"received",root:r.root,recordsReceived:r.recordsReceived,inserted:r.inserted});
        }catch(e){results.push({status:"failed",reason:String(e?.message??e)});}
      }
      latest={configuredPeers:peers.length,results};
      return latest;
    })().finally(()=>{pending=undefined;});
    return pending;
  }
  let knowledgePending,knowledgeLatest,catalogReady=false;
  function publishLocal(records){
    if(knowledgeCatalog===undefined)return undefined;
    try{
      const result=store.publishKnowledge({directory:knowledgeCatalog,...(catalogReady&&records!==undefined?{records}:{})});
      catalogReady=true;
      return {status:"published",...result};
    }catch(error){
      // Local learning and the accepted program remain available even if
      // the chosen publication directory is temporarily unavailable.
      catalogReady=false;
      return {status:"failed",reason:String(error?.message??error)};
    }
  }
  function prepareKnowledge(fresh=false){
    if(knowledgePending)return knowledgePending;
    if(knowledgeLatest&&!fresh)return Promise.resolve(knowledgeLatest);
    knowledgePending=(async()=>{
      const results=[];
      let changed=false;
      if(knowledgeConfigurationError)results.push({status:"failed",reason:knowledgeConfigurationError});
      for(const peer of knowledgePeers){
        try{
          const r=await store.sync({peer,scope:"knowledge"});
          changed ||= r.inserted>0;
          results.push({status:"received",root:r.root,recordsReceived:r.recordsReceived,inserted:r.inserted,
            knowledgeChecked:r.knowledgeChecked});
        }catch(e){results.push({status:"failed",reason:String(e?.message??e)});}
      }
      const publication=knowledgeCatalog!==undefined&&(!catalogReady||changed)?publishLocal():undefined;
      knowledgeLatest={configuredPeers:knowledgePeers.length,results,...(publication?{publication}:{})};
      return knowledgeLatest;
    })().finally(()=>{knowledgePending=undefined;});
    return knowledgePending;
  }
  const configuredKnowledge=knowledgePeers.length||knowledgeCatalog!==undefined||knowledgeConfigurationError;
  async function repairWithExchange(run,args){
    if(!knowledgeLatest){await prepareKnowledge();return run(...args);}
    const iterator=run(...args)[Symbol.iterator](),first=iterator.next();
    if(!first.done)return (function*(){yield first.value;yield* iterator;})();
    // A long-lived agent discovers new remote knowledge on a local
    // miss, without delaying useful local hits or running a poller.
    if(knowledgePeers.length){
      const received=await prepareKnowledge(true);
      if(received.results.some(r=>r.inserted>0))return run(...args);
    }
    return iterator;
  }
  return Object.freeze(Object.fromEntries(Object.entries(store).map(([key,run])=>[
    key,key==="optimizationRules"?async()=>{await seedLocal();return run();}:
      key==="repairCandidates"&&configuredKnowledge?(...args)=>repairWithExchange(run,args):
      key==="learnAccepted"&&knowledgeCatalog!==undefined?async(...args)=>{
        const result=await run(...args);
        const publication=publishLocal(result.records??[]);
        return {...result,publication};
      }:
      key==="agenda"&&configuredKnowledge?async(...args)=>{
        const [synchronization,knowledgeExchange]=await Promise.all([prepare(true),prepareKnowledge(true)]);
        return {...await run(...args),synchronization,knowledgeExchange};
      }:
      ["reviewKnowledge","retainKnowledge"].includes(key)?async(...args)=>{await seedLocal();return run(...args);}:
      ["recordFriction","research","seedCatalog","sync","publishKnowledge","repairCandidates","learnAccepted","arithmeticFeedback","machineFeedback","tuneMachine","tuneArithmetic","tuneArithmeticPortfolio"].includes(key)?run:
      async(...args)=>{
        const synchronization=await prepare(key==="agenda"),result=await run(...args);
        return key==="agenda"&&(peers.length||configurationError)?{...result,synchronization}:result;
      }
  ])));
}

// --- merged from src/native-local-paths.mjs (R8) ---
// Common per-user location for portable research and private local receipts.
export function defaultEvolutionDirectory(env=process.env,platform=process.platform,home=homedir()){
  if(env.GS_CODE_EVOLUTION_STORE)return path.resolve(env.GS_CODE_EVOLUTION_STORE);
  const base=platform==="win32"?(env.LOCALAPPDATA||path.join(home,"AppData","Local")):
    platform==="darwin"?path.join(home,"Library","Application Support"):
    env.XDG_DATA_HOME&&path.isAbsolute(env.XDG_DATA_HOME)?env.XDG_DATA_HOME:path.join(home,".local","share");
  return path.join(base,"gs-code","evolution");
}

// --- merged from src/native-relations-mcp.mjs (R8) ---
// The standard MCP transport exposes the same declarative runtime, without
// adding a second implementation of query or mutation semantics.
// version reused from host module
const obj=z.looseObject({}),name=z.string().min(1),revision=z.number().int().min(0);
const page={offset:revision.optional(),limit:revision.optional()};
const change=z.discriminatedUnion("op",[
  z.strictObject({relation:name,op:z.literal("upsert"),row:obj}),
  z.strictObject({relation:name,op:z.literal("delete"),key:obj})
]);
export function createNativeRelationsMcpServer(engine,{research}={}){
  const {register,finish}=createGuidedMcpServer({name:"gs-code-native-relations",version,mode:"relations",
    instructions:"Use gs_relations_describe for typed relations, keys, dependencies and current revision. Query only the required relation and page or key. Exact-key reads use point demand, bounded result reuse and adaptive sparse incremental maintenance of hot groups; page reads or materialize:true activate views maintained by exact deltas. Use gs_relations_preview to inspect a batch of base row mutations, and gs_relations_apply to commit a batch atomically using either expectedRevision or exact row guards. In guarded mode include the observed row (null for absence) at every written key and every base or derived keyed observation used by the decision; independent revisions do not invalidate unchanged guards. Named model actions accept operation and arguments instead of client-authored changes; their reads and decisions execute inside the atomic transaction. "+(engine.durable?" The native durable journal synchronizes committed revisions across processes; gs_relations_changes returns only committed changes after an agent cursor; gs_relations_checkpoint creates a recovery snapshot.":" This runtime is resident in memory; a process restart reloads the supplied initial base data.")
  });
  register("gs_relations_describe","Describe typed relations and materialization status. includeModel:false omits the full declaration. includeStorage:true reports resident rows, index buckets and adaptive residency counters.",{includeModel:z.boolean().optional(),includeStorage:z.boolean().optional()},engine.describe);
  register("gs_relations_query","Read one exact key without activating a whole view, or a page. Use materialize:true to activate a keyed view for subsequent delta reporting; expectedRevision pins the read.",{relation:name,key:obj.optional(),materialize:z.boolean().optional(),expectedRevision:revision.optional(),...page},engine.query);
  const guard=z.strictObject({relation:name,key:obj,row:obj.nullable()});
  const request={expectedRevision:revision.optional(),guards:z.array(guard).optional(),changes:z.array(change).optional(),operation:name.optional(),arguments:obj.optional(),...page};
  register("gs_relations_preview","Compute the exact visible delta and work metrics without committing. Choose expectedRevision or guards for changes, or operation and arguments.",request,engine.preview);
  register("gs_relations_apply","Apply base row changes atomically with model integrity constraints and return paginated derived deltas. Use expectedRevision or exact row guards for changes, or operation and arguments.",request,engine.apply,true);
  if(engine.durable){
    register("gs_relations_changes","Read committed base changes after a known revision. Optionally pin all pages to throughRevision, include matching canonical mutations and filter by base relation.",{
      afterRevision:revision,throughRevision:revision.optional(),limit:revision.optional(),includeChanges:z.boolean().optional(),relations:z.array(name).optional()},engine.changes);
    register("gs_relations_checkpoint","Persist a recovery checkpoint of base facts at the current revision.",{},engine.checkpoint,true);
  }
  if(research)registerEvolutionTools(register,research);
  return finish();
}
export async function serveNativeRelations({modelPath,initialPath,storePath,evolutionStore,catalog}){
  const research=await openConfiguredEvolution({evolutionStore,catalog});
  const model=readFileSync(modelPath,"utf8"),initial=initialPath?JSON.parse(readFileSync(initialPath,"utf8")):undefined;
  const engine=storePath?openNativeRelationsStore(storePath,model,{initial}):createNativeRelations(model,{initial});

  return serveStdio(()=>createNativeRelationsMcpServer(engine,{research}));
}

// --- merged from src/native-physical-mcp.mjs (R8) ---
// Agent transport over the same physical effect graph and byte verifier.
const version=JSON.parse(readFileSync(new URL("../package.json",import.meta.url),"utf8")).version;
const word=z.union([z.string().regex(/^\d+$/),z.number().int().min(0).max(4294967295)]);
const words=z.record(z.string(),word),targetOption=z.enum(Object.keys(machineTargets)).optional(),placementOption=z.enum(["reuse","separate"]).optional();
export function createNativePhysicalMcpServer(input,{research,memory=mps2An385.memory,grant}={}){
  const model=compileNativePhysical(input,{memory}),layouts=new Map();
  const authority=grant===undefined?undefined:compileMachineMemoryAuthority(memory,grant);
  if(model.allocation)layouts.set(model.allocation.mode,model);
  const select=placement=>{
    if(placement===undefined)return model;
    if(!layouts.has(placement))layouts.set(placement,compileNativePhysical(input,{memory,placement}));
    return layouts.get(placement);
  };
  const {register,finish}=createGuidedMcpServer({name:"gs-code-native-physical",version,mode:"physical",
    instructions:"Discover physical SSA, per-address memory versions and the observable trace. Compile verified machine bytes for the available target architectures and independently check code or concrete placement. Reference execution is a simulation using explicit initial words and observable read inputs, not a live device action."});
  register("gs_physical_describe","Describe canonical physical memory cells, object lifetimes, allocation evidence and effect dependencies.",{placement:placementOption},({placement})=>({...describeNativePhysical(select(placement),{memory}),targets:Object.values(machineTargets).filter(t=>model.parameters.length<=t.arguments.length&&memory.addressBits<=t.addressWidth).map(t=>t.id)}));
  register("gs_physical_compile","Compile verified machine bytes for a selected target with optional canonical baseline.",{optimize:z.boolean().optional(),includeAssembly:z.boolean().optional(),target:targetOption,placement:placementOption},({optimize=true,includeAssembly=false,target,placement})=>{
    const {assembly,...report}=compileNativePhysicalCode(select(placement),{optimize,target,memory});return includeAssembly?{...report,assembly}:report;
  });
  register("gs_physical_check","Independently decode and verify the actual physical machine bytes.",{hex:z.string().regex(/^(?:[a-fA-F0-9]{2})+$/),target:targetOption,placement:placementOption},({hex,target,placement})=>verifyNativePhysicalCode(select(placement),Buffer.from(hex,"hex"),{target,memory}));
  register("gs_physical_place","Verify concrete executable and private-stack placement against physical word cells.",{hex:z.string().regex(/^(?:[a-fA-F0-9]{2})+$/),codeBase:z.number().int().nonnegative(),stackTop:z.number().int().nonnegative(),target:targetOption,placement:placementOption},({hex,codeBase,stackTop,target,placement})=>{
    const selected=select(placement),evidence=verifyNativePhysicalCode(selected,Buffer.from(hex,"hex"),{target,memory});return checkNativePhysicalPlacement(selected,{hex,evidence},{codeBase,stackTop,memory,target});
  });
  register("gs_physical_run","Evaluate word results, final exclusive RAM and observable trace using explicit inputs.",{arguments:words,initial:words,reads:z.array(word).optional(),placement:placementOption},
    args=>runNativePhysical(select(args.placement),args.arguments,{initial:args.initial,reads:args.reads,memory,authority}));
  const calls=z.array(z.strictObject({arguments:words,reads:z.array(word).optional()})).min(1),waves=z.array(z.array(z.number().int().positive()).min(1)).min(1),
    batchOptions={calls,target:targetOption,placement:placementOption,optimize:z.boolean().optional(),hex:z.string().regex(/^(?:[a-fA-F0-9]{2})+$/).optional()};
  const options=a=>({memory,authority,target:a.target,optimize:a.optimize,...(a.hex!==undefined?{report:{hex:a.hex}}:{})});
  register("gs_physical_batch_plan","Derive and verify independent invocation waves and conflict components using source and decoded machine addresses.",batchOptions,
    a=>planNativePhysicalBatch(select(a.placement),a.calls,options(a)));
  register("gs_physical_batch_check","Check a proposed wave schedule against admitted calls and verified machine bytes.",{...batchOptions,waves},
    a=>verifyNativePhysicalBatch(select(a.placement),a.calls,a.waves,options(a)));
  register("gs_physical_batch_run","Execute a verified batch with explicit initial RAM and observable read inputs; native mode runs on anonymous RAM in a separate Linux x86-64 process.",{
    ...batchOptions,waves:waves.optional(),initial:words,backend:z.enum(["reference","native"]).optional(),
    workers:z.union([z.literal("auto"),z.number().int().positive()]).optional(),strategy:z.enum(["auto","serial","waves","components"]).optional()
  },a=>(a.backend==="native"?runNativePhysicalBatchNative:runNativePhysicalBatch)(select(a.placement),a.calls,
    {...options(a),initial:a.initial,waves:a.waves,workers:a.workers,strategy:a.strategy}));
  if(research)registerEvolutionTools(register,research);
  return finish();
}
export async function serveNativePhysical({modelPath,evolutionStore,catalog,memoryPath}){
  const memory=memoryPath?createMachineMemory(JSON.parse(readFileSync(memoryPath,"utf8"))):mps2An385.memory;
  const source=readFileSync(modelPath,"utf8"),research=await openConfiguredEvolution({evolutionStore,catalog});
  return serveStdio(()=>createNativePhysicalMcpServer(source,{research,memory}));
}

#!/usr/bin/env node
import net from "node:net";
import path from "node:path";
import { lstatSync, realpathSync, chmodSync, readFileSync, mkdirSync, writeFileSync, existsSync } from 'node:fs';
import { z } from './zero-dep-schema.mjs';
import { engine } from './graph.mjs';
import { createAgentSession, changeSections, ecosystemGuide, guideInstruction, guideTopics } from './cli.mjs';
import { describeSelfhost, selfhostSelectionFields } from './selfhost/describe.mjs';
import { createInterface } from 'node:readline';
import { createHash } from 'node:crypto';
import { diagnoseAnyNativeSource, summarizeAnyNativeSource, sliceNativeSource, verifyNativeProject, UnifiedProofCache } from './native-unified.mjs';
import { auditZeroDependencyElf, compileGsWithPureNativeElf } from './migration-native-elf.mjs';
import { compileNativeLinuxHttp } from './native-machine-linux-http.mjs';
import { fileURLToPath } from 'node:url';
import { openEvolutionStore, contributionFields, trialFields, intentFields, intentContextFields, knowledgeReviewFields, retentionFields, knowledgePublicationFields, observationFields, relatedFields, compareFields, researchFields, qualityFields, syncFields, agendaFields, advanceFields, contributionProposal, trialSelectionFields } from './evolution.mjs';
import { homedir } from 'node:os';
import { createNativeRelations, openNativeRelationsStore } from './native-relations.mjs';
import { createMachineMemory, compileMachineMemoryAuthority, mps2An385 } from './native-machine-verify.mjs';
import { machineTargets } from './native-machine-domain.mjs';
import { compileNativePhysical, describeNativePhysical, runNativePhysical } from './native-physical.mjs';
import { compileNativePhysicalCode, verifyNativePhysicalCode, checkNativePhysicalPlacement, planNativePhysicalBatch, verifyNativePhysicalBatch, runNativePhysicalBatch, runNativePhysicalBatchNative } from './native-physical-codegen.mjs';
import { arithmeticProfileFields } from './native-arithmetic-cost.mjs';
import { createNativeEditSession } from './native-edit-session.mjs';
import { compileNativeTensor, describeNativeTensor, runNativeTensor, compareNativeTensor, serializeNativeTensorResult, createNativeTensorMemo, planNativeTensorDevices, planNativeTensorLocalPlacement, runNativeTensorLocalPlacement, calibrateNativeTensorLocalPlacement, configuredNativeExecutionKnowledge } from './native-tensor.mjs';
import { tensorBackendNames, isTensorLinearBackend } from './native-tensor-backend.mjs';
import { runNativeTensorBatchRequest } from './native-tensor-portfolio.mjs';
import { packNativeTensorWeights, exportNativeTensorWeights, packedTensorFormats, validateNativeTensorErrorBudget } from './native-tensor-packed.mjs';
import { createNativeTensorKVCache, describeNativeTensorKVCaches, serializeNativeTensorKVResult, nativeTensorKVCapabilities } from './native-tensor-kv.mjs';
import { compileNativeTensorDecoder, createNativeTensorDecoderSession, describeNativeTensorDecoderSessions, serializeNativeTensorDecoderStep, nativeTensorDecoderParameterShapes } from './native-tensor-decoder.mjs';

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
  const {serveNativeTensor}=await import("./mcp-stdio.mjs");
  await serveNativeTensor({modelPath:input,...options(common)});
}else if(mode==="--native-llama2c"){
  const {serveNativeLlama2c}=await import("./native-language-model.mjs");
  await serveNativeLlama2c({checkpoint:input,...options({...common,"--tokenizer":"tokenizerPath","--weight-format":"weightFormat","--group-size":"groupSize"})});
}else if(mode==="--native-gguf"){
  const {serveNativeGGUFLanguage}=await import("./native-language-model.mjs");
  await serveNativeGGUFLanguage({checkpoint:input,...options({...common,
    "--socket":"socket","--capacity-bytes":"capacityBytes","--resource-budget-bytes":"resourceBudgetBytes","--max-batch-requests":"maxBatchRequests",
    "--max-batch-tokens":"maxBatchTokens","--max-output-bytes":"maxOutputBytes","--max-wait-ms":"maxWaitMs",
    "--max-queued-requests":"maxQueuedRequests","--max-queued-tokens":"maxQueuedTokens"})});
}else if(mode==="--native-state"){
  const configured=options({...common,"--state-store":"storePath","--state-backend":"stateBackend","--proof-cache":"proofCacheDir"});
  if(!configured.storePath)throw new Error("Native state requires --state-store");
  const {serveNativeState}=await import("./native-state.mjs");
  await serveNativeState({modelPath:input,...configured});
}else{
  const {serveNative}=await import("./mcp-stdio.mjs");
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

// --- Merged from src/mcp-stdio.mjs (GS-CODE-RETIRE-ROOT-MJS-MASS-CLUSTER-R12) ---
// Standard MCP transport for the native semantic edit session.

const _r12g1_version=JSON.parse(readFileSync(new URL("../package.json",import.meta.url),"utf8")).version;
const _r12g1_revision=z.number().int().min(0),hash=z.string().regex(/^[a-f0-9]{64}$/);
const _r12g1_name=z.string().min(1),_r12g1_obj=z.looseObject({});
const sequenceValues=z.array(z.union([z.string().regex(/^-?[0-9]+$/),z.number().int().max(Number.MAX_SAFE_INTEGER).min(Number.MIN_SAFE_INTEGER)]));
const sequenceSource=z.union([sequenceValues,z.strictObject({type:_r12g1_name,values:z.array(z.unknown())})]);
const sequenceDelta=z.union([z.strictObject({length:_r12g1_revision,edits:z.array(z.tuple([_r12g1_revision,_r12g1_revision,z.array(z.unknown())])).min(1)}),z.strictObject({valueDelta:_r12g1_obj})]);
const target=z.strictObject({function:_r12g1_name,section:z.enum(["body","requires","ensures"]),clause:z.number().int().min(0).optional(),path:z.array(z.number().int().min(0))});
const operation=z.discriminatedUnion("kind",[
  z.strictObject({kind:z.literal("replace-expression"),target,expectedNode:hash,expression:_r12g1_obj}),
  z.strictObject({kind:z.literal("replace-operator"),target,expectedNode:hash,operator:_r12g1_name}),
  z.strictObject({kind:z.literal("declare-function"),target:z.strictObject({function:_r12g1_name,section:z.literal("declaration"),path:z.array(_r12g1_revision).length(0)}),
    declaration:z.strictObject({parameters:z.array(z.strictObject({_r12g1_name,type:_r12g1_name})),resultType:_r12g1_name,requiresCount:_r12g1_revision,graph:_r12g1_obj})}),
  z.strictObject({kind:z.literal("link-component"),target,expectedNode:hash,component:z.union([_r12g1_name,_r12g1_obj]),entry:_r12g1_name,arguments:z.array(_r12g1_obj)})
]);
const goal=z.union([z.string().min(1).describe("function = GS expression over parameters and optional before.result; function => expression also applies to transitive direct result forwarders with call-free arguments; function: predicate uses result and before.result in an independent relation, optionally function when inputPredicate: predicate"),
  z.strictObject({function:_r12g1_name,result:z.string().min(1).describe("One GS expression over the selected function's inputs and optional before.result"),when:z.string().min(1).optional().describe("Input-only condition under which this result is required"),forward:z.boolean().optional().describe("Also preserve the corresponding result change in direct transitive forwarders")}),
  z.strictObject({function:_r12g1_name,domain:z.enum(["baseline","inputs"]).optional(),
    when:_r12g1_obj.optional(),ensures:z.array(_r12g1_obj).min(1)}),
  z.strictObject({function:_r12g1_name,domain:z.enum(["baseline","inputs"]).optional(),graph:_r12g1_obj})]);
const bindingAliases=z.record(z.string(),z.strictObject({name:z.string(),label:z.string()})).optional();
const sourceView=z.strictObject({
  locale:z.string().optional(),preferredLocales:z.array(z.string()).optional(),systemLocale:z.string().optional(),
  vocabulary:z.record(z.string(),z.string()).optional(),aliases:z.record(z.string(),z.string()).optional(),
  authoredNames:z.record(z.string(),z.string()).optional(),includeSpans:z.boolean().optional(),
  profileMode:z.enum(["selection","full"]).optional(),
  occupied:z.array(z.string()).optional(),
  scopeAliases:z.record(z.string(),z.record(z.string(),z.string())).optional(),
  scopeOccupied:z.record(z.string(),z.array(z.string())).optional(),bindingAliases,modelAliases:bindingAliases,
  profiles:z.record(z.string(),z.strictObject({
    vocabulary:z.record(z.string(),z.string()).optional(),aliases:z.record(z.string(),z.string()).optional(),
    scopeAliases:z.record(z.string(),z.record(z.string(),z.string())).optional(),bindingAliases,modelAliases:bindingAliases
  })).optional()
}).optional();
const moduleGoal=z.union([
  z.strictObject({function:_r12g1_name,domain:z.literal("inputs"),when:_r12g1_obj.optional(),ensures:z.array(_r12g1_obj).min(1)}),
  z.strictObject({function:_r12g1_name,domain:z.literal("inputs"),graph:_r12g1_obj})
]);
const brief=z.boolean().optional().describe("Summarize proven task results. Keep full diagnostics on failure.");
const _r12g1_pagination={offset:z.number().int().min(0).optional(),limit:z.number().int().min(0).optional()};
const goalChanges=z.strictObject({activate:z.array(hash).optional(),retire:z.array(hash).optional(),forget:z.array(hash).optional()});
const handoffChanges=z.strictObject({retire:z.array(hash).optional(),restore:z.array(hash).optional(),forget:z.array(hash).optional()});
const lifecycleFields={goalChanges:goalChanges.optional(),handoffChanges:handoffChanges.optional()};
export function createNativeMcpServer(session,{research}={}){
  const {register,finish}=createGuidedMcpServer({name:"gs-code-native",_r12g1_version,mode:"native",
    instructions:"Read gs_native_status (limit:0 for summary, query to locate a function), inspect an expression by function and path, preview a GS source delta against the exact revision (for example 'price = subtotal(x)+fee;'), or a structured replacement against an exact node hash. Source deltas retain existing signatures and contracts and can include new fn declarations, including forward references. For operator-only edits use replace-operator. Fetch additional affected or nonproven functions using gs_native_status with the preview id. Preview returns affected proofs, concrete counterexamples, independent compatibility evidence when a declared contract changes, and actual behavior impact compared to the previous revision. Optionally name intendedChanges to distinguish expected behavior changes from others. Define independent mathematical task goals with gs_native_task and reference the returned taskId in previews, or supply inline goals. For a target result write 'price = before.result + fee'. Write 'price => before.result + fee' to also derive exact goals for transitive direct result forwarders with call-free arguments. Unrelated computations are not selected. Structured predicates use arg.<parameter>, before.result and after.result. Use gs_native_repair with a goal to discover and verify an edit, or omit both goals and taskId to restore violated declared contracts while preserving their previously correct results. A relation such as 'balance: result+fee==before.result' or 'limit when high>=0: result>=0 && result<=high' can construct a result directly from integer equalities and bounds. Set brief:true on repair and accept for compact success reports. Inspect a pending preview with gs_native_status, then accept or discard it explicitly. In store mode acceptance atomically publishes a durable revision; use gs_native_merge to combine concurrent previews or refresh on revision conflicts. Export the accepted program as canonical typed IR or graph when needed. Use gs_native_context first for compact committed function context, selecting names or ordinals and dependencyDepth; transport:objects and knownObjects permit incremental transfer. This read-only query does not establish new proofs. Graph-native inspection and replacement may use the compact expression DAG object directly. Native directory stores share proof memory and automatically retain typed proposals as sparse handoffs. Use gs_native_submit for one explicitly authorized goal-or-edit-and-publish operation without manual acceptance; it publishes only its own handoff. Use gs_native_converge to discover and atomically compose the pending snapshot, or supply handoffIds for a narrower authority. Both retain unresolved work without bypassing proof. Ordinary preview and repair remain drafts. Use gs_native_memory with kind:handoff and state:pending to discover outstanding work. gs_native_integrate verifies and combines a handoff with the latest head without recreating its originating session. gs_native_compose verifies the conjunction of several original tasks, attempts joint repair when necessary, and publishes their integration in one revision; gs_native_resume reconstructs a local preview, and gs_native_checkpoint retrieves its durable identity. Sealed journal ranges are automatically packed without changing revision or handoff identities; gs_native_storage reports physical storage. Use gs_native_active_goals to discover ongoing mathematical obligations and gs_native_goal_update to explicitly activate or retire them; publication tools also accept goalChanges for atomic replacement of goals with code. Use gs_native_handoff_update to retire or restore outdated proposals, preserving their history, or explicitly forget unwanted proposal bodies and reclaim unreferenced fragments. Publishing tools accept handoffChanges in the same revision."+(session.research?" Local research capture is enabled. Read gs_native_research to inspect canonical improvement hypotheses derived from actual unresolved verification and repair work. Treat them as leads for experiments, not as established improvements.":"")
  });
  register("gs_native_status","Get a paginated head or preview summary. Filter by name, issues or affected functions. limit:0 returns only metadata. includeResources:true reports shared disposable memory accounting and durable preview residency.",{
    expectedRevision:_r12g1_revision.optional(),id:hash.optional(),query:z.string().optional(),issuesOnly:z.boolean().optional(),
    affectedOnly:z.boolean().optional(),includeResources:z.boolean().optional(),...pagination},session.status);
  if(session.research)register("gs_native_research","Inspect local engineering signals, deduplicated cases and suggested improvement experiments.",researchFields,session.research);
  register("gs_native_context","Read an exact committed revision's selected functions, signatures, contracts and canonical expression DAG without loading unrelated function bodies. Select names, zero-based indices, or a name query, expand outgoing dependencies to dependencyDepth (default 0), and pass knownObjects (object transport) to omit already held expression objects. Default DAG transport shares local nodes by ordinal. Request transport:source for compact GS declarations; it falls back to the shared DAG if canonical source expansion costs more. A sourceView projects observed typed labels in the selected fragments and returns a reversible selection profile by default; profileMode:full requests a wider profile. Dependencies default to contract views. includeMembership:true adds shared canonical Merkle paths for independent verification against a separately pinned root. With a witness, knownObjects also omits cached canonical index objects; the consumer must rehash actual cached objects. It proves content membership, not program behavior, revision freshness or complete search results. This is a read-only projection, not a fresh proof. Native directory stores can answer before initializing the full edit verifier.",{
    expectedRevision:_r12g1_revision.optional(),revision:_r12g1_revision.optional(),names:z.array(_r12g1_name).optional(),indices:z.array(_r12g1_revision).optional(),query:z.string().optional(),
    mode:z.enum(["signatures","contracts","implementation"]).optional(),dependencyDepth:_r12g1_revision.optional(),
    dependencyMode:z.enum(["signatures","contracts","implementation"]).optional(),transport:z.enum(["dag","objects","source"]).optional(),sourceView,knownObjects:z.array(hash).optional(),
    includeActiveGoals:z.boolean().optional(),includeMembership:z.boolean().optional(),...pagination},session.context);
  register("gs_native_source_translation","Build a typed identifier translation request for the exact revision, or apply a label dictionary to a read-only source view. With sharedKnowledge:true, return reusable local labels on planning and remember admitted labels on application. Canonical source remains unchanged.",{
    expectedRevision:_r12g1_revision,id:hash.optional(),sourceView,sharedKnowledge:z.boolean().optional(),
    response:z.strictObject({sourceHash:hash,labels:z.record(z.string(),z.string())}).optional()
  },async ({expectedRevision,id,sourceView:options={},response,sharedKnowledge})=>{
    throw new Error("E_MODULE_REMOVED: native-source-knowledge is retired and unavailable");
  },true);
  register("gs_native_source_knowledge","Inspect shared local translation knowledge or explicitly activate/deactivate a label by descriptor key. This changes presentation knowledge, not source or program revisions.",{
    request:z.discriminatedUnion("op",[
      z.strictObject({op:z.literal("describe")}),
      z.strictObject({op:z.literal("inspect"),key:hash}),
      z.strictObject({op:z.literal("review"),key:hash,label:z.string(),active:z.boolean()})
    ])
  },async ({request})=>{
    throw new Error("E_MODULE_REMOVED: native-source-knowledge is retired and unavailable");
  },true);
  register("gs_native_inspect","Read one typed expression and its exact node hash.",{expectedRevision:_r12g1_revision,target},session.inspect);
  register("gs_native_diagnose","Diagnose any GS sublanguage (pure, state/presentation, tensor, relations, physical, compose) with multi-file prelude support, multi-declaration error recovery, record dot-completion, type-directed valid continuations, deterministic dialect/hole auto-fix, optional contract proof/repair, compact semantic outline, or exact targeted context slicing.",{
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
  },async(req)=>req.sliceTargets
    ?sliceNativeSource(req.source,req.sliceTargets,{depth:req.sliceDepth??1,includeCallers:req.includeCallers??true,preludeSources:req.preludeSources??[],autoResolve:req.autoResolve??false})
    :req.outline
      ?summarizeAnyNativeSource(req.source,{preludeSources:req.preludeSources??[],autoResolve:req.autoResolve??false})
      :diagnoseAnyNativeSource(req.source,req));
  register("gs_native_task","Define typed mathematical task goals against the current revision, or retrieve a durable task by taskId, including its original baseline after later revisions. Return paginated typed definitions and identities.",{expectedRevision:_r12g1_revision,goals:z.array(goal).min(1).optional(),taskId:hash.optional(),...pagination},session.defineTask,true);
  register("gs_native_preview","Verify a compact GS source delta (existing function = expression; or new fn declarations; an exact result equality in ensures can define a new function without repeating its body) or structured semantic replacements, operator changes, new declarations or canonical component links. link-component selects an entry from a GS source or typed program graph and invokes it with typed arguments, reusing existing matching declarations and adding the required closure. Optional sourceView selects a locale and reversible symbol dictionary for the source delta; returned sourceView can be reused. Goals and intendedChanges use canonical IDs. Return a page of affected functions without changing the head.",{expectedRevision:_r12g1_revision,operations:z.array(operation).min(1).optional(),source:z.string().min(1).optional(),sourceView,intendedChanges:z.array(_r12g1_name).optional(),taskId:hash.optional(),goals:z.array(goal).min(1).optional(),brief,...pagination},session.preview,true);
  if(session.verifyModules){
    register("gs_native_verify_modules","Prove an exact additive module cohort against a pinned native revision and root. Typed goals must independently describe input-domain relations of appended functions, with no before.result. Preview by default. To publish, pass publish:true and the exact semanticHash, goalsHash, ownership and releaseIntent identities from verification. One fenced native CAS records program, ownership, active-goal lifecycle and replayable goal evidence together.",{
      expectedRevision:_r12g1_revision,expectedRoot:hash,modules:z.array(z.strictObject({path:_r12g1_name,source:_r12g1_name,dependsOn:z.array(_r12g1_name)})).min(1).max(64),
      goals:z.array(moduleGoal).min(1).max(32),publish:z.boolean().optional(),expectedCandidate:hash.optional(),
      expectedGoalsHash:hash.optional(),expectedOwnership:hash.optional(),expectedReleaseIntent:hash.optional()
    },session.verifyModules,true);
    register("gs_native_module_proof","Independently replay the certificate attached to one exact committed module revision, using the historical typed graph and ownership.",{_r12g1_revision},session.moduleProofReceipt);
  }
  register("gs_native_synthesize","Find a replacement literal using task counterexamples and verify the entire candidate. Native directory sessions include newly unresolved active goals and their historical counterexamples in the same iteration budget. Returns an ordinary unaccepted preview on success; no source or contract changes are published.",{
    expectedRevision:_r12g1_revision,target,expectedNode:hash,taskId:hash.optional(),goals:z.array(goal).min(1).optional(),
    intendedChanges:z.array(_r12g1_name).optional(),maxIterations:z.number().int().min(1).max(64).optional(),...pagination},session.synthesize,true);
  register("gs_native_repair","When goals and taskId are both omitted, derive restoration goals from current contract counterexamples, preserve previously compliant results, and verify all affected contracts. Inferred behavior-change intent follows the call-dependency consumers of the failed functions; an explicit intendedChanges supplies the caller\'s scope. Unreachable or undecided obligations remain visible. Coalesce identical local project tasks and independently verify matching pending or already accepted proposals before new search; accepted receipts are candidate leads, never substitutes for current proof. A durable taskId preserves its original goal baseline across later revisions; compatible historical deltas are merged into the current graph. Reuse applicable local research body patches, instantiate name-independent transformations, compose fragments, factor a result goal into learned sequential transformations or instantiate symbolically verified parametric identities, then construct results from isolated integer equations and intervals before discovering new repair sites as needed. Every candidate is independently checked against the current task and unaffected behavior. Native directory sessions extend the repair objectives with newly unresolved active goals using their original historical domains. Infer constructive component width from the unresolved goals, preserve forwarding declarations through dependency-frontier plans, and refine unmet observations from counterexamples. Try symbolic literals, typed local expressions and goal-derived results; an explicit maxSites selects the established budgeted relational and joint-search strategy. Return a verified preview without publication.",{
    expectedRevision:_r12g1_revision,taskId:hash.optional(),goals:z.array(goal).min(1).optional(),
    intendedChanges:z.array(_r12g1_name).optional(),maxCandidates:z.number().int().min(1).optional(),
    maxSites:z.number().int().min(1).optional(),maxTopologySteps:z.number().int().min(1).optional(),
    maxIterations:z.number().int().min(1).max(64).optional(),reusePending:z.boolean().optional(),reuseResearch:z.boolean().optional(),
    maxReuseCandidates:z.number().int().nonnegative().optional(),brief,...pagination},session.repair,true);
  register("gs_native_accept","Accept a preview; advances revision and invalidates other previews. Store mode persists the revision atomically.",{expectedRevision:_r12g1_revision,id:hash,brief,...(session.activeGoals?lifecycleFields:{})},session.accept,true);
  register("gs_native_discard","Discard one session-local preview. A directory store retains the already-saved handoff for independent recovery.",{expectedRevision:_r12g1_revision,id:hash},session.discard,true);
  register("gs_native_export","Export accepted or pending canonical IR, lossless GS source, module source projections (format modules uses stored ownership applicable to the selected revision by default; registeredModule or moduleSources instead supplies the original source layout, with moduleBaseRevision selecting its pinned base), generated JavaScript, a canonical component closure (format component with a function name), a freestanding ELF64 Linux executable (format linux-executable with a function name; base64 bytes plus manifest, verified scalar kernels or reproduced dynamic text/collection kernels; regionOptions selects the physical encoding and scalar domains; isolate:true installs a verified kernel syscall effect filter before reading input; selfhost:true executes the GS-authored native x86-64 generator for supported scalar, decision and read-only integer/text region entries; regionOptions.backend:\"source\" selects the independently verified source region executable; observation selects a zero-based canonical fixed result coordinate and compiles only that demanded value through the native source compiler), or an already available mathematical certificate for a specified function. For a pending preview use relation-certificate with relation behavior and a function, or relation goal and a zero-based goalIndex. Format optimization pages through shared implementations, repeated calls, arithmetic, control flow and collection plans. JavaScript and optimization exports use independently certified local research identities when available; reuseResearch:false selects the ordinary compiler. Optional arithmeticProfile supplies a calibrated BigInt cost table and operand-width workload assumptions for cost selection, not for proof. Omit it to use the session profile; null selects static arithmetic costs. With a profile, tune:true and a function name measure whole pure arithmetic plans locally and reuse the resulting timing receipt; freshTiming:true repeats an existing measurement. Optional expectedCalls estimates amortized payback using the model and related local timings before deciding to measure; timingPlanOnly:true returns that forecast without benchmarking. Alternatively provide timingWorkload with function names and expected execution counts plus timingBudgetMs to allocate a shared tuning allowance across distinct emitted implementations. Ordinary exports consult local receipts without benchmarking. For format source, optional sourceView selects an automatic or explicit locale with project aliases; return a reusable view profile without changing program identity. Export preserves the current revision. Certificate export uses existing evidence or reconstructs a computation identity.",{expectedRevision:_r12g1_revision,id:hash.optional(),format:z.enum(["ir","graph","source","modules","js","certificate","relation-certificate","optimization","component","linux-executable"]).optional(),registeredModule:z.string().min(1).optional(),moduleSources:z.array(z.strictObject({path:z.string().min(1),source:z.string()})).min(1).optional(),moduleBaseRevision:_r12g1_revision.optional(),sourceView,function:_r12g1_name.optional(),relation:z.enum(["behavior","goal"]).optional(),goalIndex:z.number().int().min(0).optional(),reuseResearch:z.boolean().optional(),arithmeticProfile:arithmeticProfileFields.nullable().optional(),tune:z.boolean().optional(),
    freshTiming:z.boolean().optional(),timingSamples:z.number().int().min(32).max(1024).optional(),
    timingRepeats:z.number().int().min(5).max(31).optional(),expectedCalls:z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER).optional(),
    timingPlanOnly:z.boolean().optional(),timingWorkload:z.array(z.strictObject({function:_r12g1_name,
      expectedCalls:z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER)})).min(1).optional(),
    timingBudgetMs:z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER).optional(),
    isolate:z.boolean().optional(),selfhost:z.boolean().optional(),observation:z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER).optional(),regionOptions:z.strictObject({backend:z.literal("source").optional(),kind:z.enum(["u8","u16","s32","u32"]).optional(),
      entryDomains:z.record(z.string(),z.tuple([z.union([z.string().regex(/^-?\d+$/),z.number().int().min(Number.MIN_SAFE_INTEGER).max(Number.MAX_SAFE_INTEGER)]),
        z.union([z.string().regex(/^-?\d+$/),z.number().int().min(Number.MIN_SAFE_INTEGER).max(Number.MAX_SAFE_INTEGER)])])).optional(),
      registerAllocation:z.boolean().optional(),zeroOwned:z.boolean().optional(),
      recordExtent:z.number().int().nonnegative().max(0xffffffff).optional(),
      cryptoAcceleration:z.enum(["auto","scalar"]).optional(),
      memoryChecks:z.enum(["checked","admitted"]).optional(),vectorization:z.enum(["scalar","avx2","auto"]).optional(),
      loopFusion:z.boolean().optional(),
      minimumRecords:z.number().int().nonnegative().max(0xffffffff).optional(),
      resident:z.strictObject({capacityBytes:z.number().int().nonnegative().max(0xffffffff)}).optional(),
      outputSpan:z.strictObject({statusWord:z.number().int().nonnegative(),successValue:z.number().int().nonnegative(),
        startWord:z.number().int().nonnegative(),lengthWord:z.number().int().nonnegative()}).optional(),
      outputSlice:z.strictObject({statusWord:z.number().int().nonnegative(),successValue:z.number().int().nonnegative(),
        startWord:z.number().int().nonnegative(),lengthWord:z.number().int().nonnegative()}).optional()}).optional(),...pagination},session.export);
  register("gs_native_run","Evaluate a function or an ordered group of requests in the accepted program. A group shares exact results across semantically equivalent functions and common call paths, with optional maxMemoBytes. Supply sequence:{initial,deltas} and a sequenceParameter in each request for a single sequence, or a named initial record and sequenceBindings:{parameter:source} in each request for multiple independent sources. A binding key can also be a dotted typed record path such as state.inventory.values. Use a typed source descriptor {type,values} for any homogeneous GS sequence; plain arrays remain ints. Each named delta transaction is a record of changed sources; omitted sources remain unchanged. Evaluate ordered input revisions, using exact observed dependencies across function calls and certified additive, ordered affine or total Boolean state summaries and exact successful incoming-state transitions over original or derived immutable blocks, with ordinary fallback. Set reuseResults:true for retention across accepted code and input revisions. Start with sequence.initial, then send sequence.baseSequenceRevision from the previous result and only new deltas (each source accepts a splice or {valueDelta:recursivePatch}); this keeps immutable input roots and shared numerical summaries. Continuations with deltas return only their new revisions; without deltas they evaluate the current root. Failed runs do not advance the input revision. reuseResults:false releases that retained demand. A single request can instead use workers for proved ordered affine-fold execution.",{expectedRevision:_r12g1_revision,function:_r12g1_name.optional(),arguments:_r12g1_obj.optional(),reuseResults:z.boolean().optional(),
    requests:z.array(z.strictObject({function:_r12g1_name,arguments:_r12g1_obj,sequenceParameter:_r12g1_name.optional(),sequenceBindings:z.record(_r12g1_name,_r12g1_name).optional()})).min(1).optional(),
    sequence:z.strictObject({initial:z.union([sequenceValues,z.record(_r12g1_name,sequenceSource)]).optional(),baseSequenceRevision:_r12g1_revision.optional(),
      deltas:z.array(z.union([sequenceDelta,z.record(_r12g1_name,sequenceDelta)])).optional()}).optional(),
    maxMemoBytes:z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER).optional(),
    workers:z.union([z.literal("auto"),z.number().int().positive()]).optional()},session.run);
  if(session.converge){
    const publication={synthesize:z.boolean().optional(),maxAttempts:z.number().int().min(1).max(16).optional(),
      maxCandidates:z.number().int().min(1).optional(),maxSites:z.number().int().min(1).optional(),
      maxTopologySteps:z.number().int().min(1).optional(),maxIterations:z.number().int().min(1).max(64).optional(),...pagination};
    register("gs_native_converge","Automatically discover the current pending proposal snapshot, verify all original tasks and unaffected behavior, and publish it atomically through the existing composition kernel. An explicit handoffIds limits authority to those identities. Concurrent calls coalesce; journal CAS still protects publication. Incompatible or unproved proposals remain pending; no arbitrary winner, implicit retirement, restoration, or prefix publication. maxProposals bounds discovery, not which conflicting work wins. Preview does not publish. No Git or additional durable queue.",{
      handoffIds:z.array(hash).min(1).optional(),maxProposals:z.number().int().min(1).optional(),previewOnly:z.boolean().optional(),brief,...publication},session.converge,true);
    register("gs_native_submit","One explicitly authorized authoring-and-publication action. Supply source, semantic operations, or a mathematical goal for native repair; omitted goals restore violated contracts. Automatically save the handoff and compose only this proposal against the current head after checking original task, program contracts, unaffected behavior and active goals. Does not authorize unrelated pending drafts or deployment. The original expectedRevision is never silently rebased. Return durable handoffId for idempotent recovery. Ordinary preview and repair remain non-publishing.",{
      expectedRevision:_r12g1_revision,source:z.string().min(1).optional(),operations:z.array(operation).min(1).optional(),sourceView,
      goals:z.array(goal).min(1).optional(),taskId:hash.optional(),intendedChanges:z.array(_r12g1_name).optional(),
      maxCandidates:z.number().int().min(1).optional(),maxSites:z.number().int().min(1).optional(),
      maxTopologySteps:z.number().int().min(1).optional(),maxIterations:z.number().int().min(1).max(64).optional(),
      reusePending:z.boolean().optional(),reuseResearch:z.boolean().optional(),maxReuseCandidates:z.number().int().nonnegative().optional(),
      brief,...pagination,publication:z.strictObject(publication).optional()},session.submit,true);
  }
  if(session.memory){
    register("gs_native_memory","Find durable task definitions and handoffs by program revision or function; state filters outstanding, integrated or retired handoffs. Read one record by id, including atomic acceptance receipts; pagination limits returned context.",{
      id:hash.optional(),kind:z.enum(["task","handoff"]).optional(),revision:_r12g1_revision.optional(),functionName:_r12g1_name.optional(),goalsHash:hash.optional(),taskId:hash.optional(),state:z.enum(["pending","integrated","retired"]).optional(),...pagination},session.memory);
    register("gs_native_checkpoint","Return the durable identity of a pending semantic edit without accepting it. Native directory previews are checkpointed automatically.",{
      expectedRevision:_r12g1_revision,id:hash},session.checkpoint,true);
    register("gs_native_resume","Restore a durable handoff as a pending preview. Merge disjoint changes with the current session head and verify against the original task baseline.",{
      expectedRevision:_r12g1_revision,handoffId:hash,...pagination},session.resume,true);
    register("gs_native_storage","Measure unique physical journal inodes and bytes for program and agent memory. Sealed ranges are automatically packed; compact:true also repairs incomplete packing, completes reclamation of explicitly forgotten task and handoff records and compacts old full ranges without changing retained logical history.",{
      compact:z.boolean().optional()},session.storage,true);
    register("gs_native_active_goals","Read explicitly active mathematical tasks, their original domains and last verified revisions.",_r12g1_pagination,session.activeGoals);
    register("gs_native_goal_update","Activate or retire ongoing mathematical goals atomically. Explicit forget removes task definitions with no remaining active, accepted or handoff references; combine with retire and handoffChanges.forget to release dependencies in one revision. Preview reports retained dependencies without publication.",{
      expectedRevision:_r12g1_revision,goalChanges,handoffChanges:handoffChanges.optional(),previewOnly:z.boolean().optional()},session.updateGoals,true);
    register("gs_native_handoff_update","Retire or restore proposals without changing program code. The optional forget list permanently removes selected pending or retired proposal bodies; shared fragments, original tasks and accepted history remain. Optional goalChanges updates ongoing tasks in the same atomic revision; previewOnly makes no publication.",{
      expectedRevision:_r12g1_revision,handoffChanges,goalChanges:goalChanges.optional(),previewOnly:z.boolean().optional()},session.updateHandoffs,true);
    register("gs_native_integrate","Integrate one durable handoff into the latest head atomically, checking its original task and declared unaffected behavior. Repeated integration of an accepted identity is idempotent. Conflicts retain the handoff.",{
      handoffId:hash,previewOnly:z.boolean().optional(),...lifecycleFields},session.integrate,true);
    register("gs_native_compose","Compose durable proposals atomically. Verify each original mathematical task, preserve unaffected behavior and structurally retained edits, and optionally synthesize a joint implementation including unresolved active or prospectively activated goals. Preview does not publish.",{
      handoffIds:z.array(hash).min(1),previewOnly:z.boolean().optional(),synthesize:z.boolean().optional(),...lifecycleFields,
      intendedChanges:z.array(_r12g1_name).optional(),maxCandidates:z.number().int().min(1).optional(),
      maxSites:z.number().int().min(1).optional(),maxTopologySteps:z.number().int().min(1).optional(),
      maxIterations:z.number().int().min(1).max(64).optional(),...pagination},session.compose,true);
  }
  if(session.refresh){
    register("gs_native_merge","Three-way merge a preview with the latest durable program. Use previewOnly to inspect combined proof and task evidence without publication; otherwise publish a candidate whose program contracts are proven.",{expectedRevision:_r12g1_revision,id:hash,previewOnly:z.boolean().optional(),...(session.activeGoals?lifecycleFields:{})},session.merge,true);
    register("gs_native_refresh","Refresh the head from persistent storage and invalidate stale previews.",{},session.refresh,true);
    register("gs_native_history","Read an exact historical structured program without changing the current head.",{expectedRevision:_r12g1_revision,_r12g1_revision},session.history);
  }
  if(session.trial)register("gs_native_trial","Reproduce the current revision and typed task in isolated repair sessions. Compare actual work counters and preserve independently verified contributions without changing the head.",{expectedRevision:_r12g1_revision,taskId:hash.optional(),goals:z.array(goal).min(1).optional(),...trialSelectionFields},session.trial,true);
  if(session.contribute)register("gs_native_contribute","Record a pending native preview and its original typed task as local research evidence. Verify independently without accepting or changing the program.",{expectedRevision:_r12g1_revision,id:hash,proposal:contributionProposal},session.contribute,true);
  if(research)registerEvolutionTools(register,research);
  return finish();
}
export async function serveNative({path,format,proofCacheDir,evolutionStore,catalog,arithmeticProfilePath=process.env.GS_CODE_ARITHMETIC_PROFILE}){
  const arithmeticProfile=arithmeticProfilePath?JSON.parse(readFileSync(arithmeticProfilePath,"utf8")):undefined;
  const research=await openConfiguredEvolution({evolutionStore,catalog});
  let session;
  if(format==="store"){
    const {openNativeStore}=await import("./native-store.mjs");
    const store=openNativeStore(path);
    try{session=await createNativeEditSession({store,proofCacheDir,proofSpace:proofCacheDir===undefined,research,arithmeticProfile,deferVerification:true});}catch(error){store.close();throw error;}
  }else{
    const data=readFileSync(path,"utf8");
    let input;
    if(format==="ir")input={program:JSON.parse(data)};
    else if(format==="graph-source"){
      const {compileNative}=await import("./native-language.mjs");
      const {nativeGraphSchema}=await import("./native-program-codec.mjs");
      input={program:compileNative(data,{schema:nativeGraphSchema})};
    }else input={source:data};
    session=await createNativeEditSession({...input,proofCacheDir,proofSpace:proofCacheDir===undefined,research,arithmeticProfile});
  }
  const close=()=>{session.close().catch(e=>{console.error(e.message);process.exitCode=1;});};
  process.stdin.once("end",close);process.stdin.once("close",close);
  return serveStdio(()=>createNativeMcpServer(session,{research}));
}

// --- Merged from src/mcp-stdio.mjs (GS-CODE-RETIRE-ROOT-MJS-MASS-CLUSTER-R13) ---
// The tensor tools expose the same canonical semantic graph and execution plans.
const _r13g1_version=JSON.parse(readFileSync(new URL("../package.json",import.meta.url),"utf8")).version;
const dense=z.array(z.union([z.number(),z.enum(["NaN","Infinity","+Infinity","-Infinity","-0"])]));
const packed=z.strictObject({schema:z.literal("gs-code/native-packed-weights-v1"),shape:z.tuple([z.number().int().positive(),z.number().int().positive()]),format:z.enum(packedTensorFormats),groupSize:z.number().int().positive().optional(),data:z.string(),scales:z.string(),identity:z.string()});
const bindings=z.record(z.string(),z.union([dense,packed]));
const budget=z.strictObject({maxAbsoluteError:z.number().nonnegative().optional(),rmse:z.number().nonnegative().optional(),relativeL2Error:z.number().nonnegative().optional(),changed:z.number().int().nonnegative().optional(),signedZeroChanges:z.number().int().nonnegative().optional()});
const link=z.strictObject({from:z.string(),to:z.string(),latencyNs:z.number().nonnegative(),nsPerByte:z.number().nonnegative(),
  extents:z.array(z.strictObject({bytes:z.number().int().positive(),ns:z.number().nonnegative()})).optional()});
const kernelCosts=z.record(z.string(),z.array(z.strictObject({engine:z.string(),computeNs:z.number().nonnegative(),scratchBytes:z.number().int().nonnegative().optional()})));
const localProfile=z.strictObject({schema:z.literal("gs-code/local-tensor-placement-profile-v1"),semanticHash:z.string(),environment:z.string(),
  linearCapacityBytes:z.number().int().nonnegative(),outputs:z.array(z.string()),kernelCosts,links:z.array(link),
  samples:z.number().int().min(3).max(31),measuredKernels:z.number().int().nonnegative(),checkedValues:z.number().int().nonnegative(),
  rejected:z.array(z.strictObject({node:z.number().int().nonnegative(),engine:z.string(),reason:z.string()})),
  workspaceBytes:z.number().int().nonnegative(),scope:z.string(),identity:z.string()});
const localPlacement=z.strictObject({profile:localProfile,hostCapacityBytes:z.number().int().nonnegative().optional(),
  linearCapacityBytes:z.number().int().nonnegative().optional(),workspaceCapacityBytes:z.number().int().nonnegative().optional(),
  maxStates:z.number().int().min(1).max(4096).optional()});
const placement=z.strictObject({
  outputs:z.array(z.string()).optional(),
  domains:z.array(z.strictObject({id:z.string(),capacityBytes:z.number().int().nonnegative(),pinnedBytes:z.number().int().nonnegative().optional()})),
  engines:z.array(z.strictObject({id:z.string(),available:z.boolean(),numericPolicy:z.string(),outputDomain:z.string(),readDomains:z.array(z.string())})),
  links:z.array(link).optional(),
  inputDomains:z.record(z.string(),z.string()),outputDomain:z.string(),
  kernelCosts,
  maxStates:z.number().int().min(1).max(4096).optional()
});
export function createNativeTensorMcpServer(input,{research,executionKnowledge=configuredNativeExecutionKnowledge()}={}){
  const model=compileNativeTensor(input),memo=createNativeTensorMemo(),adaptiveMemo=createNativeTensorMemo({policy:"adaptive"});
  const selectMemo=value=>value==="auto"?adaptiveMemo:value?memo:undefined;
  const {register,finish}=createGuidedMcpServer({name:"gs-code-native-tensor",_r13g1_version,mode:"tensor",
    instructions:"Inspect native f32 tensor shapes, shared semantic DAG and execution plans. Run the reference or optimized CPU schedule; compare concrete outputs and live logical buffer costs. No GPU or hardware energy measurement is implied."});
  register("gs_tensor_describe","Inspect canonical tensor identity, shapes and selected schedule; optionally plan explicit physical memory domains.",
    {baseline:z.boolean().optional(),includeGraph:z.boolean().optional(),placement:placement.optional(),localPlacement:localPlacement.optional()},({baseline,includeGraph,placement,localPlacement})=>{
      if(placement&&localPlacement)throw Error("Select one physical placement problem");
      return {...describeNativeTensor(model,{optimize:!baseline,includeGraph,outputs:placement?.outputs??localPlacement?.profile.outputs}),
        ...(placement?{devicePlacement:planNativeTensorDevices(model,placement)}:{}),
        ...(localPlacement?{devicePlacement:planNativeTensorLocalPlacement(model,localPlacement)}:{})};
    });
  register("gs_tensor_placement_profile","Measure exact local dense tensor kernels and transfer costs on representative bindings.",
    {bindings:z.record(z.string(),dense),outputs:z.array(z.string()).optional(),samples:z.number().int().min(3).max(31).optional(),
      linearCapacityBytes:z.number().int().nonnegative().optional()},({bindings,...options})=>calibrateNativeTensorLocalPlacement(model,bindings,options));
  register("gs_tensor_run","Evaluate the typed tensor graph with an optional hardware backend.",{bindings,baseline:z.boolean().optional(),outputs:z.array(z.string()).optional(),backend:z.enum(tensorBackendNames).optional(),reuseRows:z.boolean().optional(),reuseComputations:z.union([z.boolean(),z.literal("auto")]).optional(),localPlacement:localPlacement.optional()},({bindings,baseline,outputs,backend,reuseRows,reuseComputations,localPlacement})=>{
    if(localPlacement){
      if(baseline||backend!==undefined||reuseRows!==undefined||reuseComputations)throw Error("Local placement selects its own exact dense execution route");
      return serializeNativeTensorResult(runNativeTensorLocalPlacement(model,bindings,{...localPlacement,outputs}));
    }
    if(baseline&&backend!==undefined&&backend!=="js")throw new Error("Baseline requires JS reference backend");
    return serializeNativeTensorResult(runNativeTensor(model,bindings,{reuseBuffers:!baseline,outputs,backend:baseline?"js":backend,reuseRows:baseline?false:reuseRows,memo:baseline?undefined:selectMemo(reuseComputations)}));
  });
  const batchOptions=z.strictObject({outputs:z.array(z.string()).optional(),localPlacement:localPlacement.optional(),
    workspaceCapacityBytes:z.number().int().nonnegative().optional(),memoBytes:z.number().int().nonnegative().optional(),
    samples:z.number().int().min(3).max(31).optional(),validationSamples:z.number().int().min(3).max(31).optional(),
    minGainBps:z.number().int().min(0).max(9999).optional()});
  const batchBindings=z.array(z.record(z.string(),dense)).min(1);
  register("gs_tensor_batch","Describe, explicitly measure, or execute a whole dense request batch. Reuse local verified timing evidence across sessions.",
    {request:z.strictObject({op:z.enum(["describe","tune","run"]),cases:batchBindings.optional(),
      validationCases:batchBindings.optional(),options:batchOptions.optional(),fresh:z.boolean().optional()})},
    ({request})=>runNativeTensorBatchRequest(model,request,{knowledge:executionKnowledge}));
  register("gs_tensor_compare","Compare reference JS and optimized hardware execution including logical working memory.",{bindings,outputs:z.array(z.string()).optional(),backend:z.enum(tensorBackendNames).optional(),reuseRows:z.boolean().optional(),reuseComputations:z.union([z.boolean(),z.literal("auto")]).optional()},({bindings,outputs,backend,reuseRows,reuseComputations})=>compareNativeTensor(model,bindings,{outputs,backend,reuseRows,memo:selectMemo(reuseComputations)}));
  register("gs_tensor_pack","Explicitly convert a rank-two input into compact weights with measured error.",{binding:z.string(),weights:dense,format:z.enum(packedTensorFormats),groupSize:z.number().int().positive().optional(),budget:budget.optional()},({binding,weights,...options})=>{
    const input=model.inputs.find(i=>i.name===binding);
    if(!input)throw new Error("Unknown weight input "+binding);
    const w=packNativeTensorWeights(weights,{shape:input.shape,...options});
    return {binding,weights:w,packed:exportNativeTensorWeights(w)};
  });
  register("gs_tensor_calibrate","Select the smallest weight representation satisfying explicit output error budgets across supplied cases.",{binding:z.string(),weights:dense,cases:z.array(bindings),candidates:z.array(z.strictObject({format:z.enum(packedTensorFormats),groupSize:z.number().int().positive().optional()})).optional(),weightBudget:budget.optional(),outputBudget:budget,outputs:z.array(z.string()).optional(),backend:z.enum(tensorBackendNames).optional()},args=>{
    const {packed,...report}=calibrateNativeTensorWeights(model,args);
    return {...report,...(packed?{packed:exportNativeTensorWeights(packed)}:{})};
  });
  registerNativeTensorKVTools(register,{scope:model.semanticHash});
  registerNativeTensorDecoderTools(register,{bindings,dense,selectMemo});
  if(research)registerEvolutionTools(register,research);
  return finish({research});
}
export async function serveNativeTensor({modelPath,evolutionStore,catalog}){
  const model=compileNativeTensor(readFileSync(modelPath,"utf8")),research=await openConfiguredEvolution({evolutionStore,catalog});
  return serveStdio(()=>createNativeTensorMcpServer(model,{research,executionKnowledge:configuredNativeExecutionKnowledge(evolutionStore)}));
}

// --- merged from src/native-tensor-kv-mcp.mjs (R8) ---
// Resident cache controls share the existing tensor MCP session and backend.
// positive, revision reused from host module
const r8_kvDense=z.array(element);
const cache=z.string(),handle={cache,expectedRevision:_r13g1_revision};
const attention={maskMode:z.enum(["dense","prefix"]).optional(),queries:dense,queryHeads:positive.optional(),causal:z.boolean().optional(),offset:z.number().int().optional(),scale:element.optional(),backend:z.enum(tensorBackendNames.filter(b=>!isTensorLinearBackend(b))).optional()};
export function registerNativeTensorKVTools(register,{scope=""}={}){
  const caches=new Map();let serial=0;
  const find=id=>{const value=caches.get(id);if(!value)throw new Error("GS KV: unknown cache "+id);return value;};
  const save=value=>{const id="kv:"+(++serial);caches.set(id,value);return {cache:id,...value.describe()};};
  register("gs_tensor_kv","Manage resident KV pages, shared prefixes and atomic append-attention decode steps.",{
    request:z.discriminatedUnion("op",[
      z.strictObject({op:z.literal("create"),kvHeads:positive,keyWidth:positive,valueWidth:positive.optional(),pageTokens:positive.optional(),scope:z.string().optional()}),
      z.strictObject({op:z.literal("describe"),cache:cache.optional()}),
      z.strictObject({op:z.literal("append"),...handle,keys:dense,values:dense}),
      z.strictObject({op:z.literal("fork"),...handle}),
      z.strictObject({op:z.literal("truncate"),...handle,length:z.number().int().nonnegative()}),
      z.strictObject({op:z.literal("step"),...handle,keys:dense,values:dense,...attention}),
      z.strictObject({op:z.literal("release"),cache})
    ])
  },({request})=>{
    const {op,cache:id,...args}=request;
    if(op==="create")return save(createNativeTensorKVCache({...args,scope:args.scope??scope}));
    if(op==="describe"){
      if(id!==undefined)return {cache:id,...find(id).describe()};
      return {capabilities:nativeTensorKVCapabilities(),...describeNativeTensorKVCaches([...caches.values()]),handles:[...caches.keys()]};
    }
    const value=find(id);
    if(op==="append"){const {keys,values,...options}=args;return {cache:id,...value.append(keys,values,options)};}
    if(op==="fork")return save(value.fork(args));
    if(op==="truncate"){const {length,...options}=args;return {cache:id,...value.truncate(length,options)};}
    if(op==="step"){
      const {keys,values,queries,...options}=args,result=value.step(keys,values,queries,options);
      return {cache:id,state:result.cache,attention:serializeNativeTensorKVResult(result.attention)};
    }
    caches.delete(id);return {cache:id,released:true};
  },{stateful:true});
  register("gs_tensor_kv_attention","Evaluate causal or unmasked grouped-query attention directly against resident pages.",{...handle,...attention},({cache:id,queries,...options})=>
    serializeNativeTensorKVResult(find(id).attend(queries,options)));
}

// --- merged from src/native-tensor-decoder-mcp.mjs (R8) ---
// Stateful model-level decoder tools in the existing tensor MCP session.
// Model handles own parameters; context handles own only their KV history.
const positive=z.number().int().positive(),_r13g1_revision=z.number().int().nonnegative().optional();
const config=z.strictObject({hiddenSize:positive,queryHeads:positive,kvHeads:positive.optional(),headWidth:positive.optional(),intermediateSize:positive,
  epsilon:z.number().positive().optional(),ropeTheta:z.number().positive().optional(),ropeLayout:z.enum(["split-half","interleaved"]).optional(),pageTokens:positive.optional(),qkNorm:z.boolean().optional()});
export function registerNativeTensorDecoderTools(register,{bindings,dense,selectMemo=()=>undefined}){
  const models=new Map(),contexts=new Map();let serial=0;
  const modelFor=id=>{const model=models.get(id);if(!model)throw Error("GS decoder: unknown model "+id);return model;};
  const contextFor=id=>{const context=contexts.get(id);if(!context)throw Error("GS decoder: unknown context "+id);return context;};
  const save=session=>{const context="decoder-context:"+(++serial);contexts.set(context,session);return {context,state:session.describe()};};
  const handle={context:z.string(),expectedRevision:_r13g1_revision};
  register("gs_tensor_decoder","Load resident Transformer weights, open independent contexts, and execute incremental hidden-state decode.",{request:z.discriminatedUnion("op",[
    z.strictObject({op:z.literal("shapes"),config}),
    z.strictObject({op:z.literal("load"),config,layers:z.array(bindings)}),
    z.strictObject({op:z.literal("open"),model:z.string()}),
    z.strictObject({op:z.literal("describe"),context:z.string().optional()}),
    z.strictObject({op:z.literal("step"),...handle,hidden:dense,backend:z.enum(tensorBackendNames).optional(),attentionBackend:z.enum(tensorBackendNames.filter(b=>!isTensorLinearBackend(b))).optional(),execution:z.enum(["prepared","prepared-host","prepared-resident","dynamic"]).optional(),reuseComputations:z.union([z.boolean(),z.literal("auto")]).optional()}),
    z.strictObject({op:z.literal("fork"),...handle}),
    z.strictObject({op:z.literal("truncate"),...handle,length:z.number().int().nonnegative()}),
    z.strictObject({op:z.literal("releaseContext"),context:z.string()}),
    z.strictObject({op:z.literal("releaseModel"),model:z.string()})
  ])},({request})=>{
    const {op,context,model,...args}=request;
    if(op==="shapes")return {shapes:nativeTensorDecoderParameterShapes(args.config)};
    if(op==="load"){
      const value=compileNativeTensorDecoder(args),id="decoder-model:"+(++serial);
      models.set(id,value);return {model:id,description:value};
    }
    if(op==="open")return save(createNativeTensorDecoderSession(modelFor(model)));
    if(op==="describe"){
      if(context!==undefined)return {context,state:contextFor(context).describe()};
      return {models:[...models].map(([id,m])=>({model:id,identity:m.identity,parameterBytes:m.parameterBytes})),
        contexts:[...contexts.keys()],sharing:describeNativeTensorDecoderSessions([...contexts.values()])};
    }
    if(op==="releaseModel"){modelFor(model);models.delete(model);return {model,released:true};}
    const session=contextFor(context);
    if(op==="step"){const {hidden,reuseComputations,...options}=args;return {context,...serializeNativeTensorDecoderStep(session.step(hidden,{...options,memo:selectMemo(reuseComputations)}))};}
    if(op==="fork")return save(session.fork(args));
    if(op==="truncate"){const {length,...options}=args;return {context,state:session.truncate(length,options)};}
    contexts.delete(context);return {context,released:true};
  },{stateful:true});
}

// --- Merged from src/mcp-stdio.mjs (GS-CODE-RETIRE-ROOT-MJS-MASS-CLUSTER-R11) ---
// Explicit empirical precision selection. A graph's mathematical identity
// never changes because a particular calibrated binding is stored compactly.
const fail=m=>{throw new Error("GS tensor calibration: "+m);};
function number(x){
  if(typeof x==="number")return x;
  if(x==="-0")return -0;
  if(x==="Infinity")return Infinity;
  if(x==="-Infinity")return -Infinity;
  if(x==="NaN")return NaN;
  fail("unexpected output value");
}
export function measureNativeTensorOutputError(reference,candidate){
  if(reference.length!==candidate.length)fail("output length mismatch");
  let finiteElements=0,changed=0,signedZeroChanges=0,nonfiniteMismatches=0,matchedNonfinite=0,maxAbsoluteError=0,sum=0,norm=0;
  for(let i=0;i<reference.length;i++){
    const a=number(reference[i]),b=number(candidate[i]),same=Object.is(a,b);
    if(!same)changed++;
    if(!Number.isFinite(a)||!Number.isFinite(b)){if(same)matchedNonfinite++;else nonfiniteMismatches++;continue;}
    finiteElements++;
    if(a===0&&b===0&&!same)signedZeroChanges++;
    const delta=b-a;maxAbsoluteError=Math.max(maxAbsoluteError,Math.abs(delta));sum+=delta*delta;norm+=a*a;
  }
  return {elements:reference.length,finiteElements,changed,signedZeroChanges,nonfiniteMismatches,matchedNonfinite,
    maxAbsoluteError:finiteElements?maxAbsoluteError:null,rmse:finiteElements?Math.sqrt(sum/finiteElements):null,
    relativeL2Error:finiteElements?(norm?Math.sqrt(sum/norm):sum===0?0:null):null};
}
function violations(metrics,budget){
  const errors=[];
  if(metrics.nonfiniteMismatches)errors.push({metric:"nonfiniteMismatches",actual:metrics.nonfiniteMismatches,limit:0});
  for(const [metric,limit] of Object.entries(budget)){
    const actual=metrics[metric];
    if(actual===null||actual>limit)errors.push({metric,actual,limit});
  }
  return errors;
}
function demandIncludes(model,binding,outputs){
  const {graph}=model,roots=model.outputs.filter(o=>outputs===undefined||outputs.includes(o.name)).map(o=>o.node);
  const seen=new Set(),pending=[...roots];
  while(pending.length){
    const id=pending.pop();if(seen.has(id))continue;seen.add(id);
    const node=graph.nodes[id];
    if(node.op==="tensor-input"&&node.name===binding)return true;
    for(const arg of node.args??[])pending.push(arg);
  }
  return false;
}
export function calibrateNativeTensorWeights(source,{binding,weights,cases,candidates=packedTensorFormats.map(format=>({format})),weightBudget={},outputBudget,outputs,backend="auto"}={}){
  const model=compileNativeTensor(source),input=model.inputs.find(i=>i.name===binding);
  if(!input||input.shape.length!==2)fail("expected a named rank-two model input");
  validateNativeTensorErrorBudget(weightBudget);
  validateNativeTensorErrorBudget(outputBudget);
  if(!Object.keys(outputBudget).length)fail("an explicit nonempty output error budget is required");
  if(!Array.isArray(cases)||!cases.length||cases.some(c=>!c||typeof c!=="object"||Array.isArray(c)||Object.hasOwn(c,binding)))fail("expected calibration input cases without the target weight binding");
  if(!Array.isArray(candidates)||!candidates.length)fail("expected candidate storage formats");
  if(outputs!==undefined&&(!Array.isArray(outputs)||!outputs.length||new Set(outputs).size!==outputs.length||outputs.some(o=>!model.outputs.some(x=>x.name===o))))fail("invalid output demand");
  if(!demandIncludes(model,binding,outputs))fail("the calibrated binding does not affect demanded outputs");
  const baseline=cases.map(c=>runNativeTensor(model,{...c,[binding]:weights},{outputs,backend:"js",reuseBuffers:false,fuseAttention:false}));
  let selected={format:"fp32",storageBytes:input.shape[0]*input.shape[1]*4},packed;
  const reports=[],seen=new Set();
  for(const candidate of candidates){
    if(!candidate||typeof candidate!=="object"||Array.isArray(candidate)||Object.keys(candidate).some(k=>!["format","groupSize"].includes(k)))fail("invalid candidate configuration");
    const {format,groupSize}=candidate,configuration={format,...(format==="int4"||format==="int8"?{groupSize:groupSize??64}:groupSize===undefined?{}:{groupSize})};
    const key=JSON.stringify(configuration);if(seen.has(key))fail("duplicate candidate configuration");seen.add(key);
    let w;
    try{w=packNativeTensorWeights(weights,{shape:input.shape,...configuration});}
    catch(e){if(e.code!=="GS_PACKED_OVERFLOW")throw e;reports.push({...configuration,status:"unrepresentable",reason:e.message});continue;}
    const weightViolations=violations(w.calibration,weightBudget);
    if(weightViolations.length){reports.push({...configuration,identity:w.identity,storageBytes:w.storageBytes,weightError:w.calibration,status:"weight-budget-failed",violations:weightViolations});continue;}
    const observed=cases.map((c,i)=>{
      const bindings={...c,[binding]:w};
      const decoded=runNativeTensor(model,bindings,{outputs,backend:"js",reuseBuffers:false,fuseAttention:false,directPackedWeights:false});
      const result=runNativeTensor(model,bindings,{outputs,backend});
      return {case:i,outputs:Object.fromEntries(Object.entries(baseline[i].outputs).map(([name,reference])=>{
        const error=measureNativeTensorOutputError(reference.data,decoded.outputs[name].data),violated=violations(error,outputBudget);
        const parity=measureNativeTensorOutputError(decoded.outputs[name].data,result.outputs[name].data);
        const executionEqual=parity.changed===0;
        return [name,{error,violations:violated,executionEqual,accepted:executionEqual&&violated.length===0}];
      })),execution:result.metrics};
    });
    const accepted=observed.every(c=>Object.values(c.outputs).every(o=>o.accepted));
    const worstRelativeL2=observed.reduce((worst,c)=>Math.max(worst,...Object.values(c.outputs).map(o=>o.error.relativeL2Error??Infinity)),0);
    const executionEqual=observed.every(c=>Object.values(c.outputs).every(o=>o.executionEqual));
    reports.push({...configuration,identity:w.identity,storageBytes:w.storageBytes,weightError:w.calibration,status:accepted?"accepted":executionEqual?"output-budget-failed":"execution-mismatch",observed});
    if(accepted&&(w.storageBytes<selected.storageBytes||packed&&w.storageBytes===selected.storageBytes&&
       (worstRelativeL2<selected.worstRelativeL2||worstRelativeL2===selected.worstRelativeL2&&key<selected.key))){
      packed=w;selected={...configuration,storageBytes:w.storageBytes,identity:w.identity,worstRelativeL2,key};
    }
  }
  const {key,worstRelativeL2,...choice}=selected;
  return {schema:"gs-code/native-tensor-calibration-v1",semanticHash:model.semanticHash,binding,caseCount:cases.length,
    weightBudget,outputBudget,selected:{...choice,...(packed?{worstRelativeL2Error:Number.isFinite(worstRelativeL2)?worstRelativeL2:null}:{})},reports,
    ...(packed?{packed}:{}),scope:"Empirical calibration on supplied cases and demanded outputs; not a universal error bound or real-model quality guarantee."};
}

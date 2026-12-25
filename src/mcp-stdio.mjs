#!/usr/bin/env node
import net from "node:net";
import path from "node:path";
import { lstatSync, realpathSync, chmodSync, readFileSync, mkdirSync, writeFileSync, existsSync, mkdtempSync, rmSync } from "node:fs";
import { z } from "./zero-dep-schema.mjs";
import { engine } from "./graph.mjs";
import { createAgentSession, changeSections, ecosystemGuide, guideInstruction, guideTopics } from "./cli.mjs";
import { describeSelfhost, selfhostSelectionFields } from "./selfhost/describe.mjs";
import { createInterface } from "node:readline";
import { createHash } from "node:crypto";
import { diagnoseAnyNativeSource, summarizeAnyNativeSource, sliceNativeSource, verifyNativeProject, UnifiedProofCache, compileNativePhysical, describeNativePhysical, runNativePhysical, executePhysical, createPhysicalState, physicalDependencies, physicalMemory, physicalArguments, physicalWord, physicalEffectsAuthorized, addressExpression, physicalCellExtent, addressKey, addressRelation, addressDependencies, physicalAddressCell, addressBounds, physicalValueKey, createPhysicalAddressResolver, evaluateAddress } from "./native-unified.mjs";
import { auditZeroDependencyElf, compileGsWithPureNativeElf } from "./migration-native-elf.mjs";
import { compileNativeLinuxHttp } from "./native-machine-linux.mjs";
import { fileURLToPath } from "node:url";
import { openEvolutionStore, contributionFields, trialFields, intentFields, intentContextFields, knowledgeReviewFields, retentionFields, knowledgePublicationFields, observationFields, relatedFields, compareFields, researchFields, qualityFields, syncFields, agendaFields, advanceFields, contributionProposal, trialSelectionFields, arithmeticProfileFields, planNativeArithmetic, createNativeWorkCoordinator } from "./evolution.mjs";
import { homedir, availableParallelism, tmpdir } from "node:os";
import { createNativeRelations, openNativeRelationsStore } from "./native-relations.mjs";
import { createMachineMemory, compileMachineMemoryAuthority, mps2An385, decodeRiscv, decodeThumb, decodeNativeMachine, machineMemoryAuthorityHash, machineMemoryAuthorityCovers } from "./native-machine-verify.mjs";
import { machineTargets, machineTarget, MachineLoweringUnsupported, machinePolynomial, polynomialIdentity } from "./native-machine-domain.mjs";
import { createNativeEditSession } from "./native-edit-session.mjs";
import { compileNativeTensor, describeNativeTensor, runNativeTensor, compareNativeTensor, serializeNativeTensorResult, createNativeTensorMemo, planNativeTensorDevices, planNativeTensorLocalPlacement, runNativeTensorLocalPlacement, calibrateNativeTensorLocalPlacement, configuredNativeExecutionKnowledge, compileNativeTensorDecoder, createNativeTensorDecoderSession, describeNativeTensorDecoderSessions, serializeNativeTensorDecoderStep, nativeTensorDecoderParameterShapes, createNativeTensorDenseAdmission, planNativeTensorPreparedExecution, prepareNativeTensorExecution, prepareNativeTensorLocalPlacement, nativeExecutionEnvironment } from "./native-tensor.mjs";
import { tensorBackendNames, isTensorLinearBackend, packNativeTensorWeights, exportNativeTensorWeights, packedTensorFormats, validateNativeTensorErrorBudget, createNativeTensorKVCache, describeNativeTensorKVCaches, serializeNativeTensorKVResult, nativeTensorKVCapabilities, tensorBackendCapabilities, nativeTensorThreadBudget } from "./native-tensor-qwen4.mjs";
import { machineStorage, thumbConstant, thumbMove, prepareThumbArithmetic, emitThumbArithmetic, emitThumbStackAccess, finishThumbFrame, createRiscvEmitter, prepareRiscvArithmetic, createX86Emitter, prepareX86Arithmetic } from "./native-machine.mjs";
import { machineAssembly } from "./native-machine-control.mjs";
import { hashObject } from "./snapshot.mjs";
import { join } from "node:path";
import { execFileSync } from "node:child_process";
import { verifyEffectComponents, planEffectWaves, verifyEffectWaves, planEffectComponents, NativeEffectAuthorityError } from "./native-state.mjs";
import { tensorDispatchHost, configuredTensorDispatchPolicy, rankTensorDispatchTrials, replayTensorExecutionEvidence, tensorExecutionCaseId } from "./native-sequence-demand.mjs";
import { nativeResources, createNativeResourcePool, quoteNativeWorkspace, reserveNativeWorkspace } from "./native-resources.mjs";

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

// --- Merged from src/native-physical-codegen.mjs (GS-CODE-RETIRE-ROOT-MJS-MASS-CLUSTER-R14) ---
// Target extraction from the physical SSA graph. Hardware-specific encoders
// share the same graph, liveness allocator and semantic effect checker.
const defaultTarget="armv7m-thumb";
const unsupported=message=>{throw new MachineLoweringUnsupported(message);};
const sha=bytes=>createHash("sha256").update(bytes).digest("hex");

function physicalOperationGraph(model,steps,{optimize,prepare}){
  let id=0;const order=[],effects=[],env=new Map(),intern=new Map(),seen=new Map();
  const node=(op,fields={})=>{const n={id:++id,op,inputs:[],...fields};order.push(n);return n;};
  model.parameters.forEach(name=>env.set(name,node("var",{name})));
  function value(e){
    if(e.op==="var"){
      const n=env.get(e.name);if(!n)throw new Error("Unknown physical graph binding");return n;
    }
    if(seen.has(e))return seen.get(e);
    const args=(e.args??[]).map(value),constant=e.op==="literal"?BigInt.asUintN(32,BigInt(e.value)):undefined;
    const key=e.op==="literal"?"i:"+constant:e.op+":"+args.map(a=>a.id).join(",");
    let n=intern.get(key);
    if(!n){n=node(e.op,{args,value:constant});prepare(n,optimize);intern.set(key,n);}
    seen.set(e,n);return n;
  }
  const expression=e=>value(optimize?(planNativeArithmetic(e)?.root??e):e);
  for(const s of steps){
    if(s.op==="let")env.set(s.bind,expression(s.value));
    else if(s.op==="load"){
      const pointer=typeof s.address==="number"?[]:[expression(addressExpression(s.address,model.parameters))];
      const n=node("load",{address:s.address,inputs:pointer});effects.push(n);env.set(s.bind,n);
    }else if(s.op==="store"){
      const pointer=typeof s.address==="number"?[]:[expression(addressExpression(s.address,model.parameters))];
      effects.push(node("store",{address:s.address,inputs:[expression(s.value),...pointer]}));
    }
    else throw new Error("Invalid physical operation graph node");
  }
  const result=expression(model.result),needed=new Set(),pending=[result,...effects];
  while(pending.length){const n=pending.pop();if(needed.has(n))continue;needed.add(n);pending.push(...n.inputs);}
  // Filter, rather than reorder, the original dependency-respecting list.
  // Distinct effect occurrences survive even when their addresses coincide.
  return {result,order:order.filter(n=>needed.has(n)),effects};
}
// Only instruction encoding and the address-register convention are target
// dependent. The ordered semantic graph and allocation pass are universal.
function createPhysicalEmitter(target,optimize){
  if(target==="riscv32-ilp32"){
    const emitter=createRiscvEmitter();
    return {...emitter,prepare:prepareRiscvArithmetic,registers:machineTarget(target).registers.filter(r=>r!==31)};
  }
  if(target==="x86_64-sysv"){
    const emitter=createX86Emitter(32);
    return {...emitter,prepare:(n,enabled)=>prepareX86Arithmetic(n,32,enabled),
      registers:machineTarget(target).registers.filter(r=>r!==11),
      arithmetic:(n,inputs,allocation,result)=>emitter.arithmetic(n,inputs,allocation,{immediates:optimize,preferLea:optimize,result}),
      finish:info=>emitter.finish(info,"unsigned")};
  }
  const words=[];let instructions=0,addressBase;
  const emit=(...hs)=>{words.push(...hs);instructions++;};
  const move=(dst,src)=>{if(dst!==src)emit(thumbMove(dst,src));};
  const constant=(r,v)=>{const hs=thumbConstant(r,v);words.push(...hs);instructions+=hs.length===1?1:hs.length/2;};
  function physicalAccess(read,r,address,pointer){
    if(pointer!==undefined){
      emit((read?0xf8d0:0xf8c0)|pointer,r<<12);return;
    }
    const base=Math.floor(address/4096)*4096;
    if(base!==addressBase){constant(12,base);addressBase=base;}
    emit(read?0xf8dc:0xf8cc,(r<<12)|(address-base));
  }
  function arithmetic(n,inputs,allocation,result){
    const {register,dies,available}=allocation,[a,b]=inputs,ra=register(a),rb=b===undefined?undefined:register(b);
    const dst=result&&available(0)?0:dies(a)?ra:b&&dies(b)?rb:allocation.acquire();
    emitThumbArithmetic(n,dst,ra,rb,{emit,move});return dst;
  }
  return {prepare:prepareThumbArithmetic,registers:machineTarget(target).arguments,move,constant,physicalAccess,arithmetic,
    stackAccess:(read,r,offset)=>emitThumbStackAccess(read,r,offset,emit),
    finish(info){
      const frame=finishThumbFrame(words,instructions,info);
      return {...frame,cost:frame.instructions+info.stackReads+info.stackWrites};
    }};
}
function schedulePhysical(model,steps,{optimize,stack,target}){
  const abi=machineTarget(target),emitter=createPhysicalEmitter(target,optimize);
  const {result,order}=physicalOperationGraph(model,steps,{optimize,prepare:emitter.prepare});
  const {constant,move,physicalAccess,stackAccess}=emitter;
  let physicalLoads=0,physicalStores=0;
  const storage=machineStorage(order,result,{registers:emitter.registers,
    arguments:new Map(model.parameters.map((p,i)=>[p,abi.arguments[i]])),wordBytes:4,stackAlignment:abi.stackAlignment,
    stackCapacity:stack?abi.maxStackBytes:0,constant,
    load:(r,offset)=>stackAccess(true,r,offset),store:(r,offset)=>stackAccess(false,r,offset)});
  for(const n of order){
    if(n.op==="var")continue;
    if(n.op==="literal"){storage.literal(n);continue;}
    const allocation=storage.operands(n),{register,dies}=allocation;
    if(n.op==="store"){
      const [v,pointer]=n.inputs;physicalAccess(false,register(v),n.address,pointer===undefined?undefined:register(pointer));
      physicalStores++;allocation.finish();continue;
    }
    if(n.op==="load"){
      const pointer=n.inputs[0],dst=pointer&&dies(pointer)?register(pointer):allocation.acquire();
      physicalAccess(true,dst,n.address,pointer===undefined?undefined:register(pointer));
      physicalLoads++;allocation.finish(dst);continue;
    }
    const inputs=n.inputs.slice(),commutative=n.op==="add"||n.op==="mul";
    if(commutative&&inputs.length===2&&dies(inputs[1])&&(!dies(inputs[0])||register(inputs[1])===abi.resultRegister))inputs.reverse();
    const dst=emitter.arithmetic(n,inputs,allocation,n===result);allocation.finish(dst);
  }
  move(abi.resultRegister,storage.result());
  const info=storage.describe(),frame=emitter.finish(info);
  return {...frame,...info,physicalLoads,physicalStores,
    cost:frame.cost+(target==="armv7m-thumb"?physicalLoads+physicalStores:0)};
}
function physicalTarget(model,memory,target){
  const abi=machineTarget(target);
  if(memory.addressBits>abi.addressWidth)unsupported("physical "+target+" target needs a representable "+abi.addressWidth+"-bit address space");
  if(model.parameters.length>abi.arguments.length)unsupported("physical ABI needs up to "+abi.arguments.length+" register arguments");
  return abi;
}
export function verifyNativePhysicalCode(input,bytes,{memory=mps2An385.memory,target=defaultTarget,placement,includeAccesses=false}={}){
  // A proof describes a private byte snapshot, not a mutable view.
  if(!(bytes instanceof Uint8Array)||!bytes.length||bytes.length>65536)throw new Error("Invalid physical machine byte stream");
  bytes=Buffer.from(bytes);
  const model=compileNativePhysical(input,{memory,placement});
  physicalTarget(model,memory,target);
  const state=symbolicPhysicalState(model),accesses=[],fn={parameters:model.parameters.map(name=>({name}))};
  // Record the real decoded address operands, not emitter annotations.
  const physical=includeAccesses?{...state,
    load(address){const value=state.load(address);accesses.push({op:"load",address});return value;},
    store(address,value){state.store(address,value);accesses.push({op:"store",address});}
  }:state;
  const decoded=target==="armv7m-thumb"?decodeThumb(bytes,fn,{physical}):target==="riscv32-ilp32"?decodeRiscv(bytes,fn,{physical}):decodeNativeMachine(bytes,fn,32,"unsigned",{physical});
  const observation=verifyPhysicalObservation(model,{result:decoded.root,...physical.snapshot()});
  return {...observation,target,codeHash:sha(bytes),bytes:bytes.length,instructions:decoded.instructions,
    ...(includeAccesses?{accesses}:{}),
    stackBytes:decoded.stackBytes,stackReads:decoded.stackReads,stackWrites:decoded.stackWrites,
    abi:(target==="armv7m-thumb"?"AAPCS32":target==="riscv32-ilp32"?"RV32IM ILP32 uint32 arguments/result":"SysV AMD64 uint32 arguments/result")+"; exclusive cells and private frame disjoint from code and externally mutable memory"+(Boolean(model.parameterLimits)?"; index arguments satisfy parameterLimits (exclusive upper bounds)":""),
    ...(Boolean(model.parameterLimits)?{admission:{parameterLimits:model.parameterLimits,addressWidth:32}}:{}),
    scope:"Actual "+target+" bytes, modular word values, final exclusive words and ordered observable instruction trace; assumes declared mappings, appropriate device memory ordering, valid aligned private stack if used, and exclusive ownership."+(model.allocation?" The caller-owned local arena has no observable final contents; its object placement is independently checked.":"")};
}
export function compileNativePhysicalCode(input,{memory=mps2An385.memory,optimize=true,target=defaultTarget,placement}={}){
  const model=compileNativePhysical(input,{memory,placement});
  physicalTarget(model,memory,target);
  const baseline=planNativePhysical(model,{optimize:false}),optimized=optimize?planNativePhysical(model):baseline;
  const candidates=[],rejected=[],seen=new Set();
  // Retain the canonical schedule as a cost baseline. Forwarding a value
  // may increase its register lifetime; compare actual allocations rather
  // than declaring every reduction in source traffic a machine-level win.
  const variants=optimize?[[optimized,true],[optimized,false],[baseline,true],[baseline,false]]:[[baseline,false]];
  for(const [plan,arithmetic] of variants)for(const stack of [false,true]){
    try{
      const candidate=schedulePhysical(model,plan.steps,{optimize:arithmetic,stack,target}),key=sha(candidate.bytes);
      if(seen.has(key))continue;
      seen.add(key);
      const evidence=verifyNativePhysicalCode(model,candidate.bytes,{memory,target});
      candidates.push({...candidate,evidence,plan});
    }catch(error){if(!(error instanceof MachineLoweringUnsupported))throw error;rejected.push(error.message);}
  }
  candidates.sort((a,b)=>a.cost-b.cost||a.bytes.length-b.bytes.length||a.stackBytes-b.stackBytes);
  const selected=candidates[0];if(!selected)unsupported("No physical machine schedule: "+rejected.join("; "));
  const plan=selected.plan;
  const symbol="gs_physical_"+model.name,hex=Buffer.from(selected.bytes).toString("hex"),
    assembly=machineAssembly(target,symbol,selected.bytes);
  return {schema:"gs-code/native-physical-code-v1",target,symbol,hex,assembly,evidence:selected.evidence,
    ...(model.allocation?{allocation:model.allocation}:{}),
    optimization:{forwardedLoads:plan.forwardedLoads,deadStores:plan.deadStores,unusedLoads:plan.unusedLoads,deadValues:plan.deadValues,
      physicalLoads:selected.physicalLoads,physicalStores:selected.physicalStores,peakRegisters:selected.peakRegisters,
      stackBytes:selected.stackBytes,stackReads:selected.stackReads,stackWrites:selected.stackWrites,
      costModel:target==="armv7m-thumb"?"thumb-instructions-plus-memory-traffic-v1":target==="riscv32-ilp32"?"rv32im-weighted-instructions-plus-memory-traffic-v1":"x86-weighted-instructions-plus-memory-traffic-v1",estimatedCost:selected.cost,
      candidates:candidates.map(c=>({bytes:c.bytes.length,instructions:c.instructions,stackBytes:c.stackBytes,stackReads:c.stackReads,stackWrites:c.stackWrites,cost:c.cost})),
      rejected:[...new Set(rejected)]}};
}
// At a concrete board call site, establish the private-stack obligation
// and code residency against the same declared physical memory.
export function checkNativePhysicalPlacement(input,report,{codeBase,stackTop,memory=mps2An385.memory,target=report.target??report.evidence?.target??defaultTarget,placement=report.allocation?.mode}){
  const model=compileNativePhysical(input,{memory,placement}),raw=Buffer.from(report.hex,"hex"),abi=physicalTarget(model,memory,target),
    evidence=verifyNativePhysicalCode(model,raw,{memory,target});
  if(report.evidence?.codeHash!==evidence.codeHash)throw new Error("Physical code hash differs");
  memory.range(codeBase,raw.length,"x",abi.codeAlignment);
  const overlap=(a,n,b,m)=>a<b+m&&b<a+n;
  if(model.cells.some(c=>overlap(c.address,physicalCellExtent(c),codeBase,raw.length)))throw new Error("Physical word aliases executable code");
  const entryOffset=abi.entryStackOffset,accessAlignment=abi.returnAddressBytes||abi.stackAlignment;
  if(!Number.isSafeInteger(stackTop)||stackTop<0||stackTop>2**memory.addressBits||stackTop%abi.stackAlignment!==entryOffset)throw new Error("Invalid physical stack alignment or address");
  if(abi.returnAddressBytes){
    const n=abi.returnAddressBytes;
    if(memory.range(stackTop,n,"r",n).kind!=="ram"||memory.range(stackTop,n,"w",n).kind!=="ram")throw new Error("Physical return address is not RAM");
    if(model.cells.some(c=>overlap(c.address,physicalCellExtent(c),stackTop,n))||overlap(stackTop,n,codeBase,raw.length))
      throw new Error("Physical return address aliases code or declared word");
  }
  if(evidence.stackBytes){
    const bottom=stackTop-evidence.stackBytes;
    if(memory.range(bottom,evidence.stackBytes,"w",accessAlignment).kind!=="ram")throw new Error("Physical stack is not RAM");
    if(evidence.stackReads)memory.range(bottom,evidence.stackBytes,"r",accessAlignment);
    if(overlap(bottom,evidence.stackBytes,codeBase,raw.length)||model.cells.some(c=>overlap(c.address,physicalCellExtent(c),bottom,evidence.stackBytes)))
      throw new Error("Physical stack aliases code or declared word");
  }
  return {target,codeBase,codeBytes:raw.length,stackTop,stackBytes:evidence.stackBytes,semanticHash:model.semanticHash,codeHash:evidence.codeHash,...(model.allocation?{allocation:evidence.allocation}:{})};
}

// --- merged from src/native-physical-proof.mjs (R9) ---
// Translation validation compares the complete symbolic observation:
// returned word, final exclusive RAM, and ordered observable reads/writes.
const variable=name=>({op:"var",name}),literal=value=>({op:"literal",value}),
  operator=name=>(...args)=>({op:name,args});
const algebra={literal,add:operator("add"),sub:operator("sub"),mul:operator("mul"),neg:operator("neg")};
export function physicalSymbols(model){
  const parameters=model.parameters.map(variable),
    initial=new Map(model.cells.filter(c=>c.mode==="exclusive").map(c=>[c.address,variable("m"+c.address)]));
  const readObservable=index=>variable("io"+index);
  return {parameters,initial,readObservable,algebra};
}
export function symbolicPhysicalState(model){
  if(model.parameterLimits)return createIndexedPhysicalProofState(model);
  const s=physicalSymbols(model);return createPhysicalState(model,s.initial,s.readObservable);
}
function symbolicExecution(model,steps){
  const symbols=physicalSymbols(model);
  return executePhysical(model,steps,model.parameterLimits?
    {...symbols,physical:createIndexedPhysicalProofState(model),resolveAddress:address=>address}:symbols);
}
export function verifyPhysicalObservation(model,actual){
  const expected=symbolicExecution(model,model.steps);
  if(model.parameterLimits)return verifyIndexedPhysicalObservation(model,expected,actual);
  const mismatch=reason=>{throw new Error("GS physical refinement differs: "+reason);};
  if(actual.trace.length!==expected.trace.length||actual.trace.some((e,i)=>e.op!==expected.trace[i].op||e.address!==expected.trace[i].address))
    mismatch("ordered observable trace");
  if(actual.state.size!==expected.state.size||[...expected.state.keys()].some(a=>!actual.state.has(a)))mismatch("exclusive word coverage");
  const pairs=[[expected.result,actual.result,"return word"]];
  for(const [a,v] of expected.state)pairs.push([v,actual.state.get(a),"final word "+a]);
  expected.trace.forEach((e,i)=>pairs.push([e.value,actual.trace[i].value,"observable word "+i]));
  const names=[...model.parameters,...expected.state.keys()].map((n,i)=>i<model.parameters.length?n:"m"+n);
  for(let i=0;i<expected.trace.length;i++)if(expected.trace[i].op==="load")names.push("io"+i);
  const fn={parameters:names.map(name=>({name}))};
  const normalized=machinePolynomial(fn,pairs.flatMap(p=>p.slice(0,2))).map(terms=>polynomialIdentity(terms,32));
  for(let i=0;i<pairs.length;i++)if(normalized[i*2]!==normalized[i*2+1])mismatch(pairs[i][2]);
  return {status:"verified",proof:"physical-word-polynomial-and-ordered-effects-v1",semanticHash:model.semanticHash,
    memoryHash:model.memoryHash,exclusiveWords:expected.state.size,observableEffects:expected.trace.length,
    sourceLoads:expected.loads,sourceStores:expected.stores,loads:actual.loads,stores:actual.stores,
    observations:pairs.length};
}
export function verifyPhysicalPlan(model,steps){
  return verifyPhysicalObservation(model,symbolicExecution(model,steps));
}

// --- merged from src/native-physical-opt.mjs (R9) ---
// Memory SSA over canonical word addresses. Fixed cells and bounded
// indexed cells use one effect optimizer; only alias classification varies.
const _optVariable=name=>({op:"var",type:"int",name});
export function planNativePhysical(model,{optimize=true}={}){
  const exclusive=address=>physicalAddressCell(model,address).mode!=="observable",
    scratch=address=>physicalAddressCell(model,address).mode==="scratch",
    relation=(a,b)=>addressRelation(a,b,model.parameterLimits??[]),
    dynamic=model.steps.some(s=>s.address!==undefined&&typeof s.address!=="number");
  if(!optimize)return {steps:model.steps,evidence:verifyPhysicalPlan(model,model.steps),forwardedLoads:0,deadStores:0,unusedLoads:0,deadValues:0};
  const known=new Map(),forward=[];let forwardedLoads=0,deadStores=0,unusedLoads=0,deadValues=0;
  for(const s of model.steps){
    if(s.op==="load"&&exclusive(s.address)){
      const entry=known.get(addressKey(s.address));
      if(entry){forward.push({op:"let",bind:s.bind,value:entry.value});forwardedLoads++;}
      else{forward.push(s);known.set(addressKey(s.address),{address:s.address,value:_optVariable(s.bind)});}
    }else{
      forward.push(s);
      if(s.op==="store"&&exclusive(s.address)){
        if(dynamic){for(const [key,entry] of known)if(relation(entry.address,s.address)!=="disjoint")known.delete(key);}
        else known.delete(addressKey(s.address));
        known.set(addressKey(s.address),{address:s.address,value:s.value});
      }
    }
  }
  // Exit observes every exclusive word. An earlier write is dead only
  // when a retained later write definitely covers it and no needed
  // intervening read can observe that address.
  const covered=new Map(),neededScratch=new Map(),live=physicalDependencies(model.result),kept=[];
  for(let i=forward.length-1;i>=0;i--){
    const s=forward[i];
    if(s.op==="store"){
      if(exclusive(s.address)){
        const key=addressKey(s.address);
        if(scratch(s.address)){
          // A local object's final contents are not observable. A store
          // is live only if a retained future read may see its value.
          if(![...neededScratch.values()].some(a=>relation(a,s.address)!=="disjoint")){deadStores++;continue;}
          neededScratch.delete(key);
        }else{
          if(covered.has(key)){deadStores++;continue;}
          covered.set(key,s.address);
        }
      }
      physicalDependencies(s.value,live);
      addressDependencies(s.address,model.parameters).forEach(p=>live.add(p));
    }else if(s.op==="load"){
      const used=live.delete(s.bind);
      if(exclusive(s.address)){
        if(!used){unusedLoads++;continue;}
        if(scratch(s.address))neededScratch.set(addressKey(s.address),s.address);
        if(dynamic){for(const [key,address] of covered)if(relation(address,s.address)!=="disjoint")covered.delete(key);}
        else covered.delete(addressKey(s.address));
      }
      addressDependencies(s.address,model.parameters).forEach(p=>live.add(p));
    }else if(s.op==="let"){
      if(!live.delete(s.bind)){deadValues++;continue;}
      physicalDependencies(s.value,live);
    }
    kept.push(s);
  }
  const steps=kept.reverse(),evidence=verifyPhysicalPlan(model,steps);
  return {steps,evidence,forwardedLoads,deadStores,unusedLoads,deadValues};
}

// --- merged from src/native-physical-array-proof.mjs (R10) ---
// A functional symbolic word array, without expansion into individual cells.
// Each initial Select is an atom of the same arbitrary input memory. A
// potentially aliasing store contributes a read-over-write conditional;
// congruent branches and proved disjointness remove it. Treating distinct
// atoms as independent is conservative (may miss a proof, never add one).
const _papVar=name=>({op:"var",name});
const _papFail=message=>{throw new Error("GS indexed physical: "+message);};
export function createIndexedPhysicalProofState(model){
  const memory=physicalMemory(model),limits=model.parameterLimits,trace=[],writes=[],atoms=new Map(),keys=new WeakMap();
  const provedAddresses=new Map(model.steps.filter(s=>s.op!=="let").map(s=>[addressKey(s.address),s.address]));
  let loads=0,stores=0;
  function key(value){
    if(!value||typeof value!=="object")_papFail("missing symbolic word");
    if(!keys.has(value))keys.set(value,physicalValueKey(value));
    return keys.get(value);
  }
  function atom(definition){
    const id="physical_"+hashObject(definition);
    if(!atoms.has(id))atoms.set(id,_papVar(id));
    return atoms.get(id);
  }
  function select(address,scratch){
    // Unlike external RAM, scratch has no initial symbolic word. Walk
    // the same write history once for value provenance and initialization.
    let result=scratch?undefined:atom(["initial",addressKey(address)]);
    for(const w of writes){
      const relation=addressRelation(address,w.address,limits);
      if(relation==="same")result=w.value;
      else if(relation==="may-alias"&&result!==undefined){
        const yes=key(w.value),no=key(result);
        if(yes!==no)result=atom(["read-over-write",[addressKey(address),addressKey(w.address)].sort(),yes,no]);
      }
    }
    if(result===undefined)_papFail("scratch read before definite initialization");
    return result;
  }
  function access(op,address,value){
    // A candidate plan cannot supply invented bounds or cell ownership.
    // Recover the canonical source descriptor before reasoning about it.
    const key=addressKey(address);
    if(!provedAddresses.has(key))_papFail("address has no proved source provenance");
    address=provedAddresses.get(key);
    const cell=physicalAddressCell(model,address),mode=op==="load"?"r":"w";
    if(typeof address==="number")memory.access(address,4,mode);
    else{
      const [lo,hi]=addressBounds(address);
      if(cell.kind==="device")_papFail("dynamic device access has no register identity");
      memory.range(lo,hi-lo+4,mode,4);
    }
    if(op==="store"&&memory.regions.find(r=>r.name===cell.region).permissions.includes("x"))_papFail("self-modifying physical access");
    if(op==="load")loads++;else stores++;
    if(cell.mode==="observable"){
      if(op==="load")value=_papVar("io"+trace.length);
      trace.push({op,address,value});return value;
    }
    if(op==="load")return select(address,cell.mode==="scratch");
    // A final Store(Store(M,a,x),a,y) is Store(M,a,y). Intermediate
    // writes to other addresses remain, even if they may alias a. Their
    // computed values already capture reads at their original positions.
    for(let i=writes.length-1;i>=0;i--)if(addressRelation(writes[i].address,address,limits)==="same")writes.splice(i,1);
    const entry={address,value};writes.push(entry);
    // Canonicalize commuting adjacent stores when independence is proved.
    for(let i=writes.length-1;i>0;i--){
      if(addressKey(writes[i-1].address)<=addressKey(entry.address)||
         addressRelation(writes[i-1].address,entry.address,limits)!=="disjoint")break;
      writes[i]=writes[i-1];writes[i-1]=entry;
    }
  }
  return {load:address=>access("load",address),store:(address,value)=>access("store",address,value),
    symbolicAddress:createPhysicalAddressResolver(model),
    snapshot:()=>({state:new Map(),writes:writes.filter(w=>physicalAddressCell(model,w.address).mode==="exclusive"),trace:trace.slice(),loads,stores,symbolicAtoms:atoms.size})};
}
export function verifyIndexedPhysicalObservation(model,expected,actual){
  const mismatch=reason=>{throw new Error("GS physical refinement differs: "+reason);};
  if(!Array.isArray(actual.writes)||actual.writes.length!==expected.writes.length||
      actual.writes.some((w,i)=>addressKey(w.address)!==addressKey(expected.writes[i].address)))mismatch("final symbolic array writes");
  if(actual.trace.length!==expected.trace.length||actual.trace.some((e,i)=>e.op!==expected.trace[i].op||addressKey(e.address)!==addressKey(expected.trace[i].address)))mismatch("ordered observable trace");
  const pairs=[[expected.result,actual.result,"return word"]];
  expected.writes.forEach((w,i)=>pairs.push([w.value,actual.writes[i].value,"final array write "+i]));
  expected.trace.forEach((e,i)=>pairs.push([e.value,actual.trace[i].value,"observable word "+i]));
  for(const [a,b,label] of pairs)if(physicalValueKey(a)!==physicalValueKey(b))mismatch(label);
  return {status:"verified",proof:"bounded-affine-address-and-symbolic-array-refinement-v1",semanticHash:model.semanticHash,memoryHash:model.memoryHash,
    parameterLimits:model.parameterLimits,exclusiveWords:model.cells.filter(c=>c.mode==="exclusive").reduce((n,c)=>n+(c.count??1),0),
    symbolicWrites:expected.writes.length,symbolicAtoms:Math.max(expected.symbolicAtoms,actual.symbolicAtoms),
    observableEffects:expected.trace.length,sourceLoads:expected.loads,sourceStores:expected.stores,loads:actual.loads,stores:actual.stores,
    observations:pairs.length,...(model.allocation?{allocation:model.allocation.evidence}:{} )};
}

// --- Merged from src/native-physical-codegen.mjs (GS-CODE-RETIRE-ROOT-MJS-MASS-CLUSTER-R11) ---
// Hosted native execution of a certified physical batch. The child
// process uses anonymous RAM, never a live device mapping. The kernel
// bytes are exactly those independently decoded by preparePhysicalBatch.
const _r14_0_fail=reason=>{throw new Error("GS native physical batch: "+reason);};
const cWord=x=>String(x)+"u";
function chooseDispatch(batch,workers,strategy){
  if(workers!=="auto"&&(!Number.isSafeInteger(workers)||workers<1))_r14_0_fail("invalid worker count");
  if(!["auto","serial","waves","components"].includes(strategy))_r14_0_fail("invalid dispatch strategy");
  const {plan,code}=batch,limit=Math.min(workers==="auto"?availableParallelism():workers,availableParallelism(),plan.evidence.maxWidth),
    work=plan.evidence.invocations*code.evidence.instructions;
  if(strategy==="serial"||limit===1||(strategy==="auto"&&workers==="auto"&&work<50000*limit))
    return {strategy:"serial",workers:1,groups:[Array.from({length:plan.evidence.invocations},(_,i)=>i+1)],estimatedInstructionWork:work};
  const lanes=Array.from({length:Math.min(limit,plan.components.length)},()=>[]);
  for(const component of [...plan.components].sort((a,b)=>b.length-a.length||a[0]-b[0])){
    const lane=lanes.reduce((a,b)=>a.length<=b.length?a:b);for(const id of component)lane.push(id);
  }
  lanes.forEach(lane=>lane.sort((a,b)=>a-b));
  verifyEffectComponents(plan.effects,lanes);
  const componentSlots=Math.max(...lanes.map(l=>l.length)),waveSlots=plan.waves.reduce((n,w)=>n+Math.ceil(w.length/limit),0);
  const chosen=strategy==="auto"?(componentSlots<=waveSlots?"components":"waves"):strategy;
  return {strategy:chosen,workers:chosen==="components"?lanes.length:limit,groups:chosen==="components"?lanes:plan.waves,
    estimatedInstructionWork:work,estimatedUnitSlots:{components:componentSlots,waves:waveSlots}};
}
function driver(batch,state,dispatch){
  const {model,invocations,plan}=batch,n=invocations.length,p=model.parameters.length;
  const addresses=[...new Set([...Object.keys(state.initial).map(Number),...state.final,
    ...invocations.flatMap(c=>[...c.source.accesses,...c.machine.accesses].map(a=>a.address))])].sort((a,b)=>a-b);
  const initial=Object.entries(state.initial),ordered=dispatch.groups.flat().map(i=>i-1),bounds=[0];
  for(const group of dispatch.groups)bounds.push(bounds.at(-1)+group.length);
  const invoke="uint32_t k=order[i];results[k]=gs_batch_kernel("+Array.from({length:p},(_,i)=>"arguments[k]["+i+"]").join(",")+");";
  const serial=["for(uint32_t i=0;i<"+n+"u;i++){"+invoke+"}"];
  const components=[
    "#pragma omp parallel num_threads("+dispatch.workers+")",
    "{","#pragma omp single nowait","team=omp_get_num_threads();",
    "#pragma omp for schedule(static,1) nowait",
    "for(size_t w=0;w<"+dispatch.groups.length+"u;w++)for(uint32_t i=bounds[w];i<bounds[w+1];i++){"+invoke+"}",
    "}"
  ];
  const waves=[
    "#pragma omp parallel num_threads("+dispatch.workers+")",
    "{","#pragma omp single nowait","team=omp_get_num_threads();",
    "for(size_t w=0;w<"+dispatch.groups.length+"u;w++){",
    "#pragma omp for schedule(static)",
    "for(uint32_t i=bounds[w];i<bounds[w+1];i++){"+invoke+"}",
    "}}"
  ];
  const array=(name,values,address=false)=>"static const "+(address?"uint64_t ":"uint32_t ")+name+"[]={"+(values.length?values.map(v=>address?"UINT64_C("+v+")":cWord(v)).join(","):"0u")+"};";
  const args=invocations.map(c=>"{"+(p?c.words.map(cWord).join(","):"0u")+"}").join(",");
  return [
    "#define _GNU_SOURCE","#include <stdint.h>","#include <inttypes.h>","#include <stdio.h>","#include <unistd.h>","#include <sys/mman.h>","#include <omp.h>",
    "extern uint32_t gs_batch_kernel("+ (p?Array(p).fill("uint32_t").join(","):"void")+");",
    array("addresses",addresses,true),array("initial_addresses",initial.map(([a])=>a),true),array("initial_values",initial.map(([,v])=>v)),array("final_addresses",state.final,true),
    array("order",ordered),array("bounds",bounds),
    "static const uint32_t arguments["+n+"]["+Math.max(1,p)+"]={"+args+"};",
    "static uint32_t results["+n+"];",
    "static uint32_t *word(uint64_t a){return (uint32_t*)(uintptr_t)a;}",
    "int main(void){",
    "long page=sysconf(_SC_PAGESIZE);if(page<=0)return 2;uintptr_t last=UINTPTR_MAX;",
    "for(size_t i=0;i<"+addresses.length+"u;i++){uintptr_t a=addresses[i],base=a-(a%(uintptr_t)page);if(base==last)continue;",
    "void *q=mmap((void*)base,(size_t)page,PROT_READ|PROT_WRITE,MAP_PRIVATE|MAP_ANONYMOUS|MAP_FIXED_NOREPLACE,-1,0);if(q==MAP_FAILED){perror(\"mmap\");return 3;}last=base;}",
    "for(size_t i=0;i<"+initial.length+"u;i++)*word(initial_addresses[i])=initial_values[i];",
    "int team=1;omp_set_dynamic(0);double start=omp_get_wtime();",
    ...(dispatch.strategy==="serial"?serial:dispatch.strategy==="components"?components:waves),
    "double elapsed=omp_get_wtime()-start;",
    "printf(\"%d %.9f\\n\",team,elapsed);",
    "for(size_t i=0;i<"+n+"u;i++)printf(\"%\" PRIu32 \"\\n\",results[i]);",
    "for(size_t i=0;i<"+state.final.length+"u;i++)printf(\"%\" PRIu32 \"\\n\",*word(final_addresses[i]));",
    "return 0;}"
  ].join("\n");
}
export function runNativePhysicalBatchNative(input,calls,{initial={},workers="auto",strategy="auto",...options}={}){
  if(process.platform!=="linux"||process.arch!=="x64")_r14_0_fail("hosted native runner requires Linux x86-64");
  if(options.target!==undefined&&options.target!=="x86_64-sysv")_r14_0_fail("hosted target differs from x86-64");
  const batch=preparePhysicalBatch(input,calls,{...options,target:"x86_64-sysv"});
  if(batch.invocations.some(c=>c.source.observable||c.machine.observable))_r14_0_fail("hosted RAM runner does not model live observable device operations; use the explicit reference inputs");
  const state=physicalBatchState(batch,initial),dispatch=chooseDispatch(batch,workers,strategy),requested=dispatch.workers,n=batch.invocations.length;
  const dir=mkdtempSync(join(tmpdir(),"gs-native-batch-"));
  try{
    const source=join(dir,"batch.c"),asm=join(dir,"kernel.s"),exe=join(dir,"batch");
    writeFileSync(source,driver(batch,state,dispatch));
    writeFileSync(asm,machineAssembly("x86_64-sysv","gs_batch_kernel",Buffer.from(batch.code.hex,"hex")));
    const begin=process.hrtime.bigint();
    execFileSync("gcc",["-std=c11","-O2","-fopenmp",source,asm,"-o",exe],{timeout:60000,maxBuffer:1024*1024,stdio:["ignore","pipe","pipe"]});
    const buildSeconds=Number(process.hrtime.bigint()-begin)/1e9;
    const output=execFileSync(exe,[],{timeout:60000,maxBuffer:1024*1024+16*(n+state.final.length),encoding:"utf8"}).trim().split("\n"),
      [teamText,timeText]=output.shift().split(" "),team=Number(teamText),kernelSeconds=Number(timeText);
    if(!Number.isSafeInteger(team)||team<1||team>requested||!Number.isFinite(kernelSeconds)||kernelSeconds<0||
      output.length!==n+state.final.length||output.some(v=>!/^\d+$/.test(v)||BigInt(v)>4294967295n))_r14_0_fail("invalid native batch response");
    return {results:output.slice(0,n),state:Object.fromEntries(state.final.map((a,i)=>[a,output[n+i]])),trace:[],
      plan:batch.plan,execution:{backend:"native-x86-openmp",strategy:dispatch.strategy,workers:team,requestedWorkers:requested,buildSeconds,kernelSeconds,
        synchronizationPhases:dispatch.strategy==="serial"?0:dispatch.strategy==="components"?1:dispatch.groups.length,
        estimatedInstructionWork:dispatch.estimatedInstructionWork,...(dispatch.estimatedUnitSlots?{estimatedUnitSlots:dispatch.estimatedUnitSlots}:{}),
        scope:"Anonymous RAM in a child process; one OpenMP team for verified groups or waves; time includes dispatch and synchronization but not compilation."}};
  }finally{rmSync(dir,{recursive:true,force:true});}
}

// --- Merged from src/native-physical-codegen.mjs (GS-CODE-RETIRE-ROOT-MJS-MASS-CLUSTER-R11) ---
// Batch invocations are a serial specification plus a verified execution
// partial order. Concrete index admission specializes the same affine
// addresses used by the machine-byte verifier. No array is enumerated.
const _r11g2_fail=reason=>{throw new Error("GS physical batch: "+reason);};
const wordKey=a=>"word:"+a,orderedIO="observable:ordered";
function invocationEffects(model,steps,args){
  const reads=new Set(),writes=new Set(),accesses=[];let observable=0;
  for(const s of steps){
    if(s.op==="let")continue;
    const address=evaluateAddress(s.address,args),cell=physicalAddressCell(model,address);
    if(s.op==="load")reads.add(wordKey(address));else writes.add(wordKey(address));
    if(cell.mode==="observable"){writes.add(orderedIO);observable++;}
    accesses.push({op:s.op,address,mode:cell.mode});
  }
  return {reads:[...reads],writes:[...writes],accesses,observable};
}
export function preparePhysicalBatch(input,calls,{memory=mps2An385.memory,placement,target="armv7m-thumb",optimize=true,report,waves,authority}={}){
  const model=compileNativePhysical(input,{memory,placement});
  if(!Array.isArray(calls)||!calls.length)_r11g2_fail("expected nonempty invocations");
  // Capture the byte stream once. Do not verify one caller-supplied
  // accessor value and later execute a different one.
  const hex=(report??compileNativePhysicalCode(model,{memory,target,optimize})).hex;
  if(typeof hex!=="string"||hex.length>131072||! /^(?:[a-fA-F0-9]{2})+$/.test(hex))_r11g2_fail("invalid machine bytes");
  const bytes=Buffer.from(hex,"hex");
  const evidence=verifyNativePhysicalCode(model,bytes,{memory,target,includeAccesses:true});
  const authorityHash=authority===undefined?undefined:machineMemoryAuthorityHash(memory,authority);
  const universal=authority===undefined||physicalEffectsAuthorized(model,model.steps,authority)&&
    physicalEffectsAuthorized(model,evidence.accesses,authority);
  const admitted=new Set();
  function admit(accesses){
    if(universal)return;
    for(const a of accesses){
      const key=a.op+":"+a.address;
      if(admitted.has(key))continue;
      if(!machineMemoryAuthorityCovers(memory,authority,a.address,4,a.op==="load"?"r":"w"))
        throw new NativeEffectAuthorityError();
      admitted.add(key);
    }
  }
  const invocations=Array.from(calls,c=>{
    if(!c||typeof c!=="object"||Array.isArray(c)||!Object.hasOwn(c,"arguments")||Object.keys(c).some(k=>k!=="arguments"&&k!=="reads"))_r11g2_fail("invalid invocation");
    const args=physicalArguments(model,c.arguments),source=invocationEffects(model,model.steps,args),machine=invocationEffects(model,evidence.accesses,args);
    admit(source.accesses);admit(machine.accesses);
    const suppliedReads=c.reads,reads=suppliedReads===undefined?[]:suppliedReads;
    if(!Array.isArray(reads))_r11g2_fail("invalid observable inputs");
    return {arguments:Object.fromEntries(model.parameterNames.map((n,i)=>[n,args[i].toString()])),
      words:args.map(String),reads:Array.from(reads,v=>physicalWord(v).toString()),source,machine,
      effects:{reads:[...new Set([...source.reads,...machine.reads])].sort(),writes:[...new Set([...source.writes,...machine.writes])].sort()}};
  });
  const effects=invocations.map(c=>c.effects);
  const claimed=waves===undefined?undefined:structuredClone(waves);
  const schedule=claimed===undefined?planEffectWaves(effects):{waves:claimed,evidence:verifyEffectWaves(effects,claimed)};
  const plan={schema:"gs-code/native-physical-batch-v1",semanticHash:model.semanticHash,memoryHash:model.memoryHash,target,
    codeHash:evidence.codeHash,...(model.allocation?{layoutHash:model.allocation.evidence.layoutHash}:{}),
    invocationHash:hashObject(invocations.map(c=>({words:c.words,reads:c.reads}))),effects,
    waves:schedule.waves,evidence:schedule.evidence,...planEffectComponents(effects),
    sourceAccesses:invocations.reduce((n,c)=>n+c.source.accesses.length,0),machineAccesses:invocations.reduce((n,c)=>n+c.machine.accesses.length,0),
    ...(authorityHash?{authority:{authorityHash,mode:universal?"symbolic-range":"concrete",concreteAccessChecks:admitted.size}}:{}),
    scope:"Concrete admitted arguments; union of source and independently decoded machine accesses; ordered observable operations share one resource; caller owns mapped memory and each worker has a disjoint private ABI stack."};
  plan.batchHash=hashObject({semanticHash:plan.semanticHash,memoryHash:plan.memoryHash,target,codeHash:plan.codeHash,
    layoutHash:plan.layoutHash??null,invocationHash:plan.invocationHash,scheduleHash:plan.evidence.scheduleHash,componentHash:plan.componentEvidence.componentHash,
    ...(authorityHash?{authorityHash}:{})});
  return {model,code:{hex:bytes.toString("hex"),evidence},invocations,plan};
}
export function planNativePhysicalBatch(input,calls,options={}){
  return preparePhysicalBatch(input,calls,options).plan;
}
export function verifyNativePhysicalBatch(input,calls,waves,options={}){
  if(!Array.isArray(waves))_r11g2_fail("expected claimed execution waves");
  return preparePhysicalBatch(input,calls,{...options,waves}).plan;
}
// Determine the exact initial word obligations and the sparse output domain
// in original program order. Scratch is private and initialized by source
// operations; its bytes are not returned as externally visible state.
export function physicalBatchState(batch,initial={}){
  const {model,invocations}=batch;
  if(!initial||typeof initial!=="object"||Array.isArray(initial))_r11g2_fail("invalid initial memory");
  const state=new Map();
  for(const [key,value] of Object.entries(initial)){
    const address=Number(key);
    if(!Number.isSafeInteger(address)||String(address)!==key||physicalAddressCell(model,address).mode!=="exclusive")_r11g2_fail("invalid initial memory word");
    state.set(address,physicalWord(value).toString());
  }
  if(!model.parameterLimits)for(const c of model.cells)if(c.mode==="exclusive"&&!state.has(c.address))_r11g2_fail("missing initial physical word "+c.address);
  const final=new Set(state.keys()),machineFinal=new Set(state.keys());
  function checkAccesses(accesses,available,kind){
    const scratch=new Set();let reads=0;
    for(const a of accesses){
      if(a.mode==="observable"){if(a.op==="load")reads++;continue;}
      const initialized=a.mode==="scratch"?scratch:available;
      if(a.op==="load"&&!initialized.has(a.address))
        _r11g2_fail(a.mode==="scratch"?"uninitialized "+kind+" scratch word":"missing initial physical word "+a.address+" ("+kind+")");
      if(a.op==="store")initialized.add(a.address);
    }
    return reads;
  }
  for(const c of invocations){
    // Both traces must be executable on the actual supplied words. A
    // dead machine read is still a memory effect, even if its result
    // disappears from the polynomial equivalence proof.
    if(checkAccesses(c.source.accesses,final,"source")!==c.reads.length||
       checkAccesses(c.machine.accesses,machineFinal,"machine")!==c.reads.length)
      _r11g2_fail("observable input count differs");
  }
  if(final.size!==machineFinal.size||[...final].some(a=>!machineFinal.has(a)))_r11g2_fail("machine final memory domain differs");
  return {initial:Object.fromEntries(state),final:[...final].sort((a,b)=>a-b)};
}
export function runNativePhysicalBatch(input,calls,{initial={},...options}={}){
  const batch=preparePhysicalBatch(input,calls,options),{model,invocations,plan}=batch;
  let state=physicalBatchState(batch,initial).initial;
  const results=Array(invocations.length),trace=[];
  // This reference executes each admitted wave in order; it does not
  // claim to launch worker threads. Results retain original call identity.
  for(const wave of plan.waves)for(const id of wave){
    const c=invocations[id-1],r=runNativePhysical(model,c.arguments,{memory:options.memory??mps2An385.memory,initial:state,reads:c.reads});
    state=r.state;results[id-1]=r.result;trace.push(...r.trace.map(e=>({invocation:id,...e})));
  }
  return {results,state,trace,plan,execution:{backend:"reference",workers:1}};
}

// --- Merged from src/native-tensor-portfolio.mjs (GS-CODE-RETIRE-ROOT-MJS-MASS-CLUSTER-R14) ---
// Whole-graph selection over existing exact execution routes. A batch
// is the unit of measurement and admission, including preparation,
// all result copies and within-batch reuse. No speculative production runs.

const _r14_1_fail=m=>{throw Error("GS tensor portfolio: "+m);};
const schema="gs-code/native-tensor-batch-v1",protocol="whole-batch-quotient-v2";
const bytes=n=>{if(!Number.isSafeInteger(n)||n<0)_r14_1_fail("invalid byte extent");return n;};
const count=(n,min,max)=>{if(!Number.isSafeInteger(n)||n<min||n>max)_r14_1_fail("invalid measurement count");return n;};
const median=xs=>xs.slice().sort((a,b)=>a-b)[Math.floor(xs.length/2)];
const raw=a=>Buffer.from(a.buffer,a.byteOffset,a.byteLength);
const workCoordinator=createNativeWorkCoordinator();
const environment=()=>{const caps=tensorBackendCapabilities();return hashObject({
  runtime:nativeExecutionEnvironment(),host:tensorDispatchHost(caps).identity,wasm:caps.portable?.moduleHash??null,
  supported:caps.supported,threads:nativeTensorThreadBudget()??null,
  configuredThreads:process.env.GS_CODE_TENSOR_THREADS??null,dispatchProfile:configuredTensorDispatchPolicy(caps)?.describe()??null
});};
function exact(a,b){
  if(a.semanticHash!==b.semanticHash)return false;
  const names=Object.keys(a.outputs);
  return names.length===Object.keys(b.outputs).length&&names.every(n=>{
    const x=a.outputs[n],y=b.outputs[n];
    return y&&x.type===y.type&&x.shape.length===y.shape.length&&x.shape.every((v,i)=>v===y.shape[i])&&raw(x.data).equals(raw(y.data));
  });
}
function validateBatch(cases){
  if(!Array.isArray(cases)||!cases.length)_r14_1_fail("expected nonempty dense request batch");
  return cases.length;
}
export function createNativeTensorBatchPortfolio(source,{
  outputs,localPlacement,resources=nativeResources,knowledge=configuredNativeExecutionKnowledge(),
  workspaceCapacityBytes=Number.MAX_SAFE_INTEGER,memoBytes=4*1024*1024,
  samples=3,validationSamples=3,minGainBps=500
}={}){
  samples=count(samples,3,31);validationSamples=count(validationSamples,3,31);minGainBps=count(minGainBps,0,9999);
  bytes(workspaceCapacityBytes);bytes(memoBytes);
  const model=compileNativeTensor(source),admission=createNativeTensorDenseAdmission(model,outputs??localPlacement?.profile?.outputs),
    {demand}=admission,env=environment(),caps=tensorBackendCapabilities(),routes=[],rejected=[];
  // Bounded process-local decisions also work without a durable store.
  // They are cost receipts, not additional tensor payloads.
  const residentEvidence=new Map(),disqualified=new Map();let knowledgeErrors=0;
  function remember(map,key,value){
    map.delete(key);map.set(key,value);
    if(map.size>128)map.delete(map.keys().next().value);
  }
  const config=localPlacement===undefined?undefined:structuredClone(localPlacement);
  const addPrepared=(name,options,memo)=>{
    const execution={outputs:demand.outputs,...options,outputFormat:"f32"},
      plan=planNativeTensorPreparedExecution(model,{},execution),
      arenaBytes=plan.reservedArenaBytes,retentionBytes=memo?memoBytes:0,
      body={kind:"prepared",name,execution,layout:plan.layoutKey,arenaBytes,retentionBytes,memo:memo??null};
    const id=hashObject(body);
    routes.push({...body,id,plan});
  };
  addPrepared("prepared-auto",{backend:"auto"});
  addPrepared("prepared-auto-no-in-place",{backend:"auto",reuseBuffers:false,fuseAttention:"auto",reuseRows:true});
  if(demand.hasContractions){
    addPrepared("prepared-auto-no-row-reuse",{backend:"auto",reuseRows:false});
    // Compare the existing exact native projection with a compiled
    // whole-graph module and its host-dispatched counterpart.
    for(const backend of ["js",...caps.supported.filter(b=>b==="wasm-simd"||b==="wasm-hybrid")]){
      addPrepared("prepared-"+backend,{backend});
      if(backend.startsWith("wasm-"))addPrepared("prepared-"+backend+"-host",{backend,compileWasm:false});
    }
  }else if(caps.supported.includes("wasm-simd")){
    addPrepared("prepared-wasm-simd",{backend:"wasm-simd"});
  }
  const baseline=routes[0],unfused=planNativeTensorPreparedExecution(model,{},
    {outputs:demand.outputs,backend:"auto",fuseAttention:false,outputFormat:"f32"});
  if(unfused.layoutKey!==baseline.plan.layoutKey)addPrepared("prepared-auto-unfused",{backend:"auto",fuseAttention:false});
  if(memoBytes){
    addPrepared("prepared-auto-eager-memo",{backend:"auto"},"eager");
    addPrepared("prepared-auto-adaptive-memo",{backend:"auto"},"adaptive");
  }
  if(config){
    // The local plan is independently checked against its explicit
    // capacity. Runtime admission is for the complete batch below.
    const options={...config,outputs:demand.outputs,resources:false},
      plan=planNativeTensorLocalPlacement(model,options);
    if(plan.status==="planned"){
      const body={kind:"placement",name:"measured-placement",profile:config.profile?.identity??null,
        placementHash:plan.evidence.placementHash,arenaBytes:plan.local.arenaBytes,retentionBytes:0};
      routes.push({...body,id:hashObject(body),plan,options});
    }else rejected.push({name:"measured-placement",reason:plan.status});
  }
  const referencePlan=planNativeTensorPreparedExecution(model,{},
    {outputs:demand.outputs,backend:"js",reuseBuffers:false,fuseAttention:false,reuseRows:false,outputFormat:"f32"}),
    reference={kind:"prepared",name:"reference",id:hashObject(["reference",referencePlan.layoutKey]),plan:referencePlan,
      execution:{outputs:demand.outputs,backend:"js",reuseBuffers:false,fuseAttention:false,reuseRows:false,outputFormat:"f32"},
      arenaBytes:referencePlan.reservedArenaBytes,retentionBytes:0};
  const workspace=(route,length)=>bytes(route.arenaBytes+route.retentionBytes+bytes(demand.outputBytes*length)),
    context=(batch,route)=>({key:batch.key,choices:[baseline.id,route.id],objective:"latency",samples,validationSamples,minGainBps});
  function admit(cases){
    const batch=admission.snapshotBatch(cases),length=batch.cases.length;
    // A unique demanded input proves every complete binding is unique.
    // This ordinary path needs no tuple interning or result map.
    let representatives,uniqueRequests=length,partialReuse=length>1&&batch.repeated;
    if(length>1&&!batch.pattern.some(p=>p.every((v,i)=>v===i))){
      // Admission already proved exact input equivalence. Reuse its
      // class IDs rather than comparing tensor payloads again.
      const classes=new Map(),unique=[];
      representatives=Array.from({length},(_,i)=>{
        const key=batch.pattern.map(p=>p[i]).join(",");
        const representative=classes.get(key);
        if(representative!==undefined)return representative;
        classes.set(key,i);unique.push(i);return i;
      });
      uniqueRequests=unique.length;
      // Memo candidates address reuse BETWEEN distinct evaluations.
      partialReuse=uniqueRequests>1&&batch.pattern.some(p=>new Set(unique.map(i=>p[i])).size<uniqueRequests);
    }
    return {...batch,representatives,uniqueRequests,partialReuse,
      key:hashObject({schema,protocol,graph:model.semanticHash,outputs:demand.outputs,environment:env,
        length,pattern:batch.pattern,exceptional:batch.exceptional})};
  }
  const eligible=batch=>routes.filter(r=>!r.memo||batch.partialReuse);
  const snapshotBytes=length=>bytes(demand.inputBytes*length);
  function checkEnvironment(){if(environment()!==env)_r14_1_fail("execution environment changed");}
  function quote(route,length){
    const extent=workspace(route,length);
    if(extent>workspaceCapacityBytes)return {bytes:extent,feasible:false,reason:"workspace-capacity"};
    return quoteNativeWorkspace(resources,extent);
  }
  function execute(route,batch,{optional=false,allowance=Infinity}={}){
    const extent=workspace(route,batch.cases.length);
    if(extent>workspaceCapacityBytes)return {status:"deferred",reason:"workspace-capacity"};
    const lease=reserveNativeWorkspace(resources,"tensor-batch-workspace",extent,{maxEvictedUtilityNs:optional?0:allowance});
    if(lease.status!=="reserved")return lease;
    // Suballocate under the parent lease. A transient arena is reused
    // within the batch and reclaimed at its boundary, not retained once
    // per losing candidate. The global pool accounts this memory once.
    let child,memo;
    const started=performance.now(),cpuStart=process.cpuUsage();
    try{
      let prepared;
      if(route.kind==="prepared"){
        child=createNativeResourcePool({maxBytes:route.arenaBytes+route.retentionBytes});
        if(route.memo)memo=createNativeTensorMemo({policy:route.memo,maxBytes:route.retentionBytes,resources:child});
        prepared=prepareNativeTensorExecution(model,{}, {...route.execution,resources:child,memo});
        if(optional&&prepared.describe().backend!==route.plan.backend)return {status:"deferred",reason:"backend-fallback"};
      }else{
        prepared=prepareNativeTensorLocalPlacement(model,route.options);
        if(prepared.describe().evidence.placementHash!==route.placementHash)_r14_1_fail("placement route changed");
      }
      const results=[];
      let kernels=0,products=0,eliminated=0,hits=0,transferBytes=0,peakResident=0,reuses=0,requestProducts=0;
      for(const [i,input] of batch.cases.entries()){
        const source=batch.representatives?.[i]??i;
        // Keep the independent unoptimized verification path exhaustive.
        // Every production route executes the same exact request quotient.
        if(route!==reference&&source!==i){
          const prior=results[source],copies=new Map();
          const outputs=Object.fromEntries(Object.entries(prior.outputs).map(([name,o])=>{
            if(!copies.has(o.data))copies.set(o.data,o.data.slice());
            return [name,{...o,data:copies.get(o.data)}];
          }));
          const avoided=(prior.metrics.matmulScalarProducts??0)+(prior.metrics.memo?.scalarProductsEliminated??0)+
            (prior.metrics.rowReuse?.scalarProductsEliminated??0);
          requestProducts+=avoided;eliminated+=avoided;reuses++;
          results.push({schema:prior.schema,semanticHash:prior.semanticHash,outputs,metrics:{kernelCalls:0,
            ...(route.kind==="prepared"?{matmulScalarProducts:0}:{}),
            batchReuse:{sourceIndex:source,outputCopyBytes:demand.outputBytes}}});
          continue;
        }
        const r=prepared.run(input,{outputFormat:"f32",memo});
        const m=r.metrics;
        if(route.kind==="prepared"&&m.prepared.reservedArenaBytes>route.arenaBytes)_r14_1_fail("prepared arena exceeded its plan");
        if(route.kind==="placement"&&m.devicePlacement.placementHash!==route.placementHash)_r14_1_fail("placement changed during batch");
        results.push(r);kernels+=m.kernelCalls??0;products+=m.matmulScalarProducts??0;
        eliminated+=(m.memo?.scalarProductsEliminated??0)+(m.rowReuse?.scalarProductsEliminated??0);
        hits+=m.memo?.hits??0;transferBytes+=m.devicePlacement?.transferBytes??0;
        if(child)peakResident=Math.max(peakResident,child.stats().estimatedBytes);
      }
      // Include teardown in the measured batch lifetime.
      memo?.close();memo=undefined;child?.setBudget(0);child=undefined;
      const cpu=process.cpuUsage(cpuStart),wallNs=Math.max(1,Math.round((performance.now()-started)*1e6));
      return {status:"executed",results,receipt:{wallNs,cpuNs:(cpu.user+cpu.system)*1000,work:batch.cases.length},
        metrics:{route:route.name,routeId:route.id??null,workspaceBytes:extent,workspace:lease.quote,
          kernelCalls:kernels,matmulScalarProducts:route.kind==="prepared"?products:null,scalarProductsEliminated:eliminated,
          memoHits:hits,requestEvaluations:batch.cases.length-reuses,requestReuses:reuses,
          requestScalarProductsEliminated:route.kind==="prepared"?requestProducts:null,
          explicitDomainTransferBytes:route.kind==="placement"?transferBytes:null,peakResidentBytes:peakResident}};
    }finally{memo?.close();child?.setBudget(0);lease.release();}
  }
  function localLookup(ctx){
    const local=residentEvidence.get(tensorExecutionCaseId(ctx));
    if(local){
      const age=Date.now()-local.recordedAtMs;
      return {...local,expired:age<0||age>=24*60*60*1000};
    }
  }
  function lookupMany(contexts){
    let saved;
    if(knowledge!==false)try{
      saved=knowledge.lookupMany?knowledge.lookupMany(contexts):contexts.map(ctx=>knowledge.lookup(ctx));
    }catch{knowledgeErrors++;}
    return residentEvidence.size?contexts.map((ctx,i)=>saved?.[i]??localLookup(ctx)):saved??contexts.map(()=>undefined);
  }
  const safeLookup=ctx=>lookupMany([ctx])[0];
  function qualifyKey(batch,route){return batch.key+":"+route.id;}
  function allowed(batch,route){return !disqualified.has(qualifyKey(batch,route));}
  function rank(batch){
    const available=eligible(batch),observations=new Map(),baselines=[],
      comparable=available.slice(1).filter(route=>allowed(batch,route)),
      receipts=lookupMany(comparable.map(route=>context(batch,route)));
    for(const [i,route] of comparable.entries()){
      const saved=receipts[i];
      if(!saved||saved.expired)continue;
      const decision=saved.decision,trial=decision.candidates.find(c=>c.route===route.id),validation=decision.validation;
      if(!trial||!Number.isFinite(decision.baselineNs)||decision.baselineNs<=0)continue;
      baselines.push(validation?.baseline>0?validation.baseline:decision.baselineNs);
      if(decision.selected===route.id&&decision.stage==="validated"&&validation?.accepted&&validation.baseline>0){
        // Require both independent phases. Compare conservative ratios
        // to a common baseline, rather than raw times from different pairs.
        observations.set(route.id,{id:saved.id,ratio:Math.max(trial.costNs/decision.baselineNs,validation.cost/validation.baseline),decision});
      }
    }
    const baselineNs=baselines.length?median(baselines):null;
    const rows=available.map(route=>{
      const q=allowed(batch,route)?quote(route,batch.cases.length):
        {bytes:workspace(route,batch.cases.length),feasible:false,reason:"raw-f32-mismatch"},observed=observations.get(route.id),
        costNs=route===baseline?baselineNs:observed&&baselineNs!==null?observed.ratio*baselineNs:null;
      return {route,quote:q,costNs,objectiveNs:costNs===null?null:costNs+(q.evictedUtilityNs??0),evidence:observed?.id};
    });
    const measured=rows.filter(r=>r.quote.feasible&&r.costNs!==null).sort((a,b)=>a.objectiveNs-b.objectiveNs||a.quote.bytes-b.quote.bytes||a.route.id.localeCompare(b.route.id));
    const ordinary=rows.find(r=>r.route===baseline&&r.quote.feasible);
    // An unmeasured alternative is not a speed claim. It can still
    // supply an exact memory-feasible execution when the baseline cannot.
    const fallback=rows.filter(r=>r.quote.feasible).sort((a,b)=>(a.quote.evictedUtilityNs??0)-(b.quote.evictedUtilityNs??0)||a.quote.bytes-b.quote.bytes);
    let selected=measured[0]??ordinary??fallback[0];
    // If an actual comparison disproved raw parity of the ordinary
    // route, never use an unqualified fallback for this same case.
    if(!allowed(batch,baseline)){
      const q=quote(reference,batch.cases.length),r={route:reference,quote:q,costNs:null,objectiveNs:null};
      rows.push(r);selected=q.feasible?r:undefined;
    }
    return {selected,baselineNs,rows};
  }
  function report(batch,ranking){
    return {schema,semanticHash:model.semanticHash,caseKey:batch.key,requests:batch.cases.length,uniqueRequests:batch.uniqueRequests,
      inputRecurrence:batch.pattern,numericClass:batch.exceptional,selected:ranking.selected?.route.name??null,
      selection:ranking.selected?.evidence?"validated-whole-batch":ranking.selected?.route===baseline?"baseline":ranking.selected?.route===reference?"semantic-reference":ranking.selected?"memory-fallback":"unavailable",
      baselineNs:ranking.baselineNs,knowledgeErrors,routes:ranking.rows.map(r=>({name:r.route.name,id:r.route.id,
        arenaBytes:r.route.arenaBytes,retentionBytes:r.route.retentionBytes,workspace:r.quote,
        costNs:r.costNs,objectiveNs:r.objectiveNs,evidence:r.evidence??null})),rejected:[...rejected]};
  }
  function run(cases){
    checkEnvironment();const length=validateBatch(cases),lease=reserveNativeWorkspace(resources,"tensor-batch-input",snapshotBytes(length));
    if(lease.status!=="reserved")_r14_1_fail("batch input admission: "+lease.reason);
    try{
      const batch=admit(cases);lease.shrink(batch.inputBytes);
      const ranking=rank(batch),selected=ranking.selected;
      if(!selected)_r14_1_fail("no admitted tensor batch route");
      const actual=execute(selected.route,batch,{allowance:selected.quote.evictedUtilityNs??Infinity});
      if(actual.status!=="executed")_r14_1_fail("batch workspace admission: "+actual.reason);
      return {...report(batch,ranking),results:actual.results,measurement:actual.receipt,metrics:{...actual.metrics,
        admittedInputBytes:batch.inputBytes,inputSnapshotBytesAvoided:snapshotBytes(length)-batch.inputBytes}};
    }finally{lease.release();}
  }
  async function tune(cases,validationCases,{fresh=false,work=workCoordinator}={}){
    const researchStart=performance.now();
    checkEnvironment();const length=validateBatch(cases);
    if(validateBatch(validationCases)!==length)_r14_1_fail("validation batch length differs");
    // Snapshot both datasets before yielding to CPU admission. Optional
    // research may defer rather than displace a measured useful cache.
    const extent=bytes(2*snapshotBytes(length)+2*demand.outputBytes*length),
      lease=reserveNativeWorkspace(resources,"tensor-batch-trial-inputs",extent,{maxEvictedUtilityNs:0});
    if(lease.status!=="reserved")return {status:"deferred",reason:lease.reason,workspace:lease.quote};
    try{
      const batch=admit(cases),validation=admit(validationCases);
      lease.shrink(bytes(batch.inputBytes+validation.inputBytes+2*demand.outputBytes*length));
      if(batch.key!==validation.key||batch.content===validation.content)_r14_1_fail("expected distinct validation values with matching recurrence");
      const attempt=await work.tryCompute(()=>{
        checkEnvironment();
        const results=[],available=eligible(batch).slice(1),receipts=lookupMany(available.map(route=>context(batch,route))),
          pending=available.filter((route,i)=>{
          const saved=receipts[i];
          if(!fresh&&allowed(batch,route)&&saved&&!saved.expired){results.push({route:route.name,status:"reused",id:saved.id,decision:saved.decision});return false;}
          return true;
        });
        if(!pending.length)return {status:"reused",trials:results,selection:report(batch,rank(batch))};
        // Independent unoptimized reference on both supplied batches.
        const expected=execute(reference,batch,{optional:true}),heldOut=execute(reference,validation,{optional:true});
        if(expected.status!=="executed"||heldOut.status!=="executed")return {status:"deferred",reason:"reference-workspace",trials:results};
        let checkedValues=0,measurements=0;
        const trial=(route,data,ref)=>{
          let r;
          try{r=execute(route,data,{optional:true});}
          catch(error){return {reason:"execution-error",failedRoute:route.name,message:String(error.message??error)};}
          if(r.status!=="executed")return {reason:r.reason??"workspace"};
          for(let i=0;i<r.results.length;i++){
            if(!exact(r.results[i],ref.results[i])){
              remember(disqualified,qualifyKey(batch,route),true);
              return {reason:"raw-f32-mismatch",failedRoute:route.name};
            }
            checkedValues+=Object.values(r.results[i].outputs).reduce((n,o)=>n+o.data.length,0);
          }
          return {receipt:{...r.receipt,mismatches:0}};
        };
        function paired(route,data,ref,rounds){
          const pair=[baseline,route],rows=[[],[]];
          // Warm complete batches separately. Their resources are
          // reclaimed before the next route, including all memo state.
          for(const r of pair){const warm=trial(r,data,ref);if(!warm.receipt)return warm;}
          for(let i=0;i<rounds;i++)for(let j=0;j<2;j++){
            const index=(i+j)%2,r=trial(pair[index],data,ref);
            if(!r.receipt)return r;
            rows[index].push(r.receipt);measurements++;
          }
          return {rows};
        }
        for(const route of pending){
          const ctx=context(batch,route),prior=safeLookup(ctx);
          const fit=[baseline,route].every(r=>{
            const q=quote(r,length);return q.feasible&&(q.evictedUtilityNs??0)===0;
          });
          if(!fit){results.push({route:route.name,status:"deferred",reason:"workspace"});continue;}
          const first=paired(route,batch,expected,samples);
          if(!first.rows){results.push({route:route.name,status:"rejected",reason:first.reason,failedRoute:first.failedRoute,message:first.message});continue;}
          const nominated=rankTensorDispatchTrials(first.rows[0],[{name:route.id,samples:first.rows[1]}],{minGainBps}).selected;
          // Always qualify held-out values, including a slower candidate.
          const second=nominated?paired(route,validation,heldOut,validationSamples):trial(route,validation,heldOut);
          if(nominated?!second.rows:!second.receipt){results.push({route:route.name,status:"rejected",reason:second.reason,failedRoute:second.failedRoute,message:second.message});continue;}
          disqualified.delete(qualifyKey(batch,route));
          disqualified.delete(qualifyKey(batch,baseline));
          const evidence={context:ctx,measurements:first.rows,validation:nominated?{route:route.id,samples:second.rows}:null},
            decision=replayTensorExecutionEvidence(evidence);
          let saved={status:"unrecorded"};
          if(knowledge!==false)try{saved=knowledge.record(evidence,prior?.id);}catch{knowledgeErrors++;saved={status:"store-error"};}
          const localId=saved.id??hashObject(evidence);
          if(saved.status!=="conflict")remember(residentEvidence,tensorExecutionCaseId(ctx),{id:localId,recordedAtMs:Date.now(),decision:structuredClone(decision)});
          results.push({route:route.name,status:saved.status,id:localId,decision});
        }
        return {status:"measured",trials:results,checkedValues,measurements,selection:report(batch,rank(batch))};
      });
      if(!attempt.ran)return {status:"deferred",reason:attempt.reason??"compute-busy"};
      const result=attempt.value,researchMs=performance.now()-researchStart,
        winner=result.selection?.routes.find(r=>r.name===result.selection.selected),
        saving=winner?.objectiveNs!==null&&Number.isFinite(winner?.objectiveNs)&&Number.isFinite(result.selection?.baselineNs)?
          result.selection.baselineNs-winner.objectiveNs:0;
      return {...result,researchMs,breakEvenBatches:result.status==="measured"&&saving>0?Math.ceil(researchMs*1e6/saving):null};
    }finally{lease.release();}
  }
  return Object.freeze({run,tune,describe:()=>({schema,semanticHash:model.semanticHash,environment:env,protocol,
    outputs:[...demand.outputs],inputBytes:demand.inputBytes,outputBytes:demand.outputBytes,
    routes:routes.map(r=>({id:r.id,name:r.name,arenaBytes:r.arenaBytes,retentionBytes:r.retentionBytes})),rejected:[...rejected]})});
}

// Common CLI/MCP boundary. JSON options select only the existing measured
// routes; resource pools, work coordinators and evidence stores are local
// capabilities supplied by the embedding runtime, never by request data.
export async function runNativeTensorBatchRequest(source,request,{resources=nativeResources,
  knowledge=configuredNativeExecutionKnowledge(),work=workCoordinator}={}){
  if(!request||typeof request!=="object"||Array.isArray(request)||!["describe","tune","run"].includes(request.op)||
    Object.keys(request).some(k=>!["op","cases","validationCases","options","fresh"].includes(k)))_r14_1_fail("invalid batch request");
  const options=request.options??{},keys=["outputs","localPlacement","workspaceCapacityBytes","memoBytes","samples","validationSamples","minGainBps"];
  if(!options||typeof options!=="object"||Array.isArray(options)||Object.keys(options).some(k=>!keys.includes(k)))_r14_1_fail("invalid batch options");
  if(options.localPlacement!==undefined){
    const p=options.localPlacement;
    if(!p||typeof p!=="object"||Array.isArray(p)||!p.profile||
      Object.keys(p).some(k=>!["profile","hostCapacityBytes","linearCapacityBytes","workspaceCapacityBytes","maxStates"].includes(k)))_r14_1_fail("invalid batch placement profile");
  }
  if(request.fresh!==undefined&&typeof request.fresh!=="boolean")_r14_1_fail("invalid fresh timing option");
  const portfolio=createNativeTensorBatchPortfolio(source,{...options,resources,knowledge});
  if(request.op==="describe"){
    if(request.cases!==undefined||request.validationCases!==undefined||request.fresh!==undefined)_r14_1_fail("describe does not execute a batch");
    return portfolio.describe();
  }
  if(request.op==="tune")return portfolio.tune(request.cases,request.validationCases,{fresh:request.fresh,work});
  if(request.validationCases!==undefined||request.fresh!==undefined)_r14_1_fail("validation belongs to explicit tuning");
  // Dense kernels are synchronous and use one cooperative CPU lane.
  // Input arrays at this boundary belong to the parsed request.
  const attempt=await work.computeGroup(1,(_granted,permit)=>{
    const result=portfolio.run(request.cases);
    return {...result,results:result.results.map(serializeNativeTensorResult),computeAdmission:permit};
  },{kind:"tensor-batch"});
  return attempt.value;
}

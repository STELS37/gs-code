// MCP is a transport adapter around the same in-process agent API.
import {readFileSync} from "node:fs";
import {createGuidedMcpServer} from "./guided-mcp.mjs";
import {registerEvolutionTools,openConfiguredEvolution} from "./evolution-mcp.mjs";
import {serveZeroDepCompatStdio as serveStdio} from "./zero-dep-mcp.mjs";
import {z} from "./zero-dep-schema.mjs";
import {engine} from "./graph.mjs";
import {createAgentSession,changeSections} from "./agent-session.mjs";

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

export async function serveAgent(manifest,options={}) {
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

// MCP is a transport adapter around the same in-process agent API.
import {readFileSync} from "node:fs";
import {McpServer} from "@modelcontextprotocol/server";
import {serveStdio} from "@modelcontextprotocol/server/stdio";
import * as z from "zod/v4";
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

export function createAgentMcpServer({manifest,analysisEngine=engine}) {
  const session=createAgentSession({engine:analysisEngine,manifest});
  const server=new McpServer({name:"gs-code",version},{
    instructions:"Use gs_status or gs_find to acquire a pinned snapshot. Request context in gs_find to combine search and evidence in one call, or use gs_context and gs_source separately. Edit through your normal coding tools. Call gs_refresh after edits, inspect gs_changes (declaration-impact-after and declaration-impact-before give source-linked symbol witnesses), prioritize catalogued tests using gs_test_plan, and verify independent test outcomes using gs_verify. A static report is not a passing runtime test. Retain the baseline until you explicitly choose to checkpoint."
  });
  function register(name,description,schema,run,{stateful=false}={}) {
    server.registerTool(name,{description,inputSchema:z.strictObject(schema),outputSchema:object,
      annotations:{readOnlyHint:!stateful,destructiveHint:false,idempotentHint:!stateful,openWorldHint:false}},
      async args=>{
        try {
          const result=JSON.parse(JSON.stringify(run(args)));
          return {content:[{type:"text",text:JSON.stringify(result)}],structuredContent:result};
        } catch(error) {
          return {isError:true,content:[{type:"text",text:String(error?.message??error)}]};
        }
      });
  }
  register("gs_status","Get current and baseline snapshot IDs, analysis coverage, session scan count and component reuse statistics.",{},session.status);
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
  register("gs_refresh","Analyze files after edits, retain the original baseline, and return a change summary. Does not edit source.",{
    expectedCurrent:snapshot},session.refresh,{stateful:true});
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
  return server;
}

export function serveAgent(manifest) {
  return serveStdio(()=>createAgentMcpServer({manifest}));
}

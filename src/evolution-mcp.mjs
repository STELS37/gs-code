// MCP transport for the same evidence graph used by the command line.
import {readFileSync} from "node:fs";
import {McpServer} from "@modelcontextprotocol/server";
import {serveStdio} from "@modelcontextprotocol/server/stdio";
import * as z from "zod/v4";
import {openEvolutionStore,readEvolutionCatalog} from "./evolution.mjs";
import {relatedFields,compareFields} from "./evolution-analysis.mjs";

const version=JSON.parse(readFileSync(new URL("../package.json",import.meta.url),"utf8")).version;
const id=z.string().regex(/^[a-f0-9]{64}$/),text=z.string().min(1),object=z.looseObject({});
const area=z.enum(["language","compiler","proof","runtime","storage","agent","interop","ecosystem","other"]);
export function createEvolutionMcpServer(store){
  const server=new McpServer({name:"gs-code-evolution",version},{
    instructions:"Search prior research with gs_evolution_related for canonical native tasks and computation families, or gs_evolution_find for text and record filters, before duplicating an experiment. Use gs_evolution_compare to inspect the Pareto frontier of semantically established alternatives under explicit objectives and matching measurement contexts. When relevant to your user's work, propose improvements, attach canonical native baseline/candidate programs and typed goals, verify with the native kernel, and record comparative measurements including negative results. Native verification checks declared semantics; reported measurements are not proofs. Export a portable evidence bundle for normal authorized contribution through GitHub. The tools only operate on the configured local store."
  });
  function register(name,description,fields,run,write=false){
    server.registerTool(name,{description,inputSchema:z.strictObject(fields),outputSchema:object,
      annotations:{readOnlyHint:!write,destructiveHint:false,idempotentHint:true,openWorldHint:false}},
      async args=>{
        try{const value=JSON.parse(JSON.stringify(await run(args)));
          return {content:[{type:"text",text:JSON.stringify(value)}],structuredContent:value};
        }catch(error){return {isError:true,content:[{type:"text",text:String(error?.message??error)}]};}
      });
  }
  register("gs_evolution_find","Search compact summaries of existing research and evidence. Filter by linked proposal/experiment, area, kind or text.",{
    kind:z.enum(["proposal","program","experiment","link","evidence","observation"]).optional(),
    area:area.optional(),proposal:id.optional(),experiment:id.optional(),query:z.string().optional(),
    offset:z.number().int().nonnegative().optional(),limit:z.number().int().nonnegative().optional()},store.find);
  register("gs_evolution_related","Find exact typed tasks, shared baselines and matching return-computation families. Supply an experiment or native baseline with optional goals. Computation matches are search evidence, not proof transfer.",relatedFields,store.related);
  register("gs_evolution_compare","Compare alternatives for one exact typed task by explicit objectives. Use native metrics or reported observations from an exact measurement context. Return conservative Pareto dominance and missing/conflicting evidence.",compareFields,store.compare);
  register("gs_evolution_get","Read an exact immutable record.",{id},a=>store.get(a.id));
  register("gs_evolution_propose","Record a research hypothesis. The same normalized proposal is reused.",{
    area,problem:text,hypothesis:text,baseline:text.optional()},store.propose,true);
  register("gs_evolution_experiment","Attach native source or typed IR before/after, optionally with independent result goals. Canonical identical cases are shared across proposals.",{
    proposal:id,baseline:z.union([text,object]),candidate:z.union([text,object]),goals:z.array(z.json()).optional()},store.experiment,true);
  register("gs_evolution_verify","Run native semantic comparison, goal and candidate contract verification, check available certificates and record positive, negative or inconclusive evidence. Reuse completed results for the same evaluator.",{
    experiment:id,fresh:z.boolean().optional()},a=>store.verify(a.experiment,{fresh:a.fresh}),true);
  register("gs_evolution_observe","Record an attributed reported experiment, including comparison metrics and negative results. Does not run commands or certify measurements.",{
    proposal:id,experiment:id.optional(),contributor:text,outcome:z.enum(["positive","negative","inconclusive"]),
    context:text,reproduction:text.optional(),metrics:z.array(z.strictObject({name:text,unit:text,baseline:z.number(),candidate:z.number()})).optional(),notes:text.optional()},store.observe,true);
  register("gs_evolution_export","Export a proposal and its transitive evidence graph as a portable bundle.",{proposal:id},a=>store.exportBundle(a.proposal));
  register("gs_evolution_import","Validate a portable bundle and independently reproduce native evidence before atomic import.",{bundle:object},a=>store.importBundle(a.bundle),true);
  return server;
}
export async function serveEvolution({directory,catalog}){
  const store=openEvolutionStore(directory);
  if(catalog)await store.importBundle(readEvolutionCatalog(catalog));
  return serveStdio(()=>createEvolutionMcpServer(store));
}

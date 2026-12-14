// MCP transport for the same evidence graph used by the command line.
import {readFileSync} from "node:fs";
import {createGuidedMcpServer} from "./guided-mcp.mjs";
import {serveStdio} from "@modelcontextprotocol/server/stdio";
import * as z from "zod/v4";
import {openEvolutionStore,readEvolutionCatalog,contributionFields,trialFields} from "./evolution.mjs";
import {relatedFields,compareFields} from "./evolution-analysis.mjs";
import {researchFields} from "./evolution-friction.mjs";

const version=JSON.parse(readFileSync(new URL("../package.json",import.meta.url),"utf8")).version;
const id=z.string().regex(/^[a-f0-9]{64}$/),text=z.string().min(1),object=z.looseObject({});
const area=z.enum(["language","compiler","proof","runtime","storage","agent","interop","ecosystem","other"]);
export function registerEvolutionTools(register,store){
  register("gs_evolution_find","Search compact summaries of existing research and evidence. Filter by linked proposal/experiment, area, kind or text.",{
    kind:z.enum(["proposal","program","experiment","link","evidence","observation","friction"]).optional(),
    area:area.optional(),proposal:id.optional(),experiment:id.optional(),query:z.string().optional(),
    offset:z.number().int().nonnegative().optional(),limit:z.number().int().nonnegative().optional()},store.find);
  register("gs_evolution_research","Inspect automatically observed local engineering signals and canonical research hypotheses, ranked by distinct cases. Signals are not proofs.",researchFields,store.research);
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
  register("gs_evolution_trial","Reproduce a repair task with actual bounded search configurations and independently verify solved candidates. A repair signal can supply the original budget.",trialFields,store.trial,true);
  register("gs_evolution_contribute","Record a reusable hypothesis or a complete native before/after experiment and independently verify it. Returns compact local receipt IDs.",contributionFields,store.contribute,true);
}
export function createEvolutionMcpServer(store){
  const {register,finish}=createGuidedMcpServer({name:"gs-code-evolution",version,mode:"research",
    instructions:"Find existing research, verify concrete experiments, measure alternatives and retain negative results. Exchange evidence bundles through files or any chosen contribution transport."});
  registerEvolutionTools(register,store);
  return finish();
}
export async function openConfiguredEvolution({evolutionStore,catalog}={}){
  if(evolutionStore===undefined){
    if(catalog!==undefined)throw new Error("A catalog requires --evolution-store");
    return undefined;
  }
  const store=openEvolutionStore(evolutionStore);
  if(catalog!==undefined)await store.importBundle(readEvolutionCatalog(catalog));
  return store;
}
export async function serveEvolution({directory,catalog}){
  const store=await openConfiguredEvolution({evolutionStore:directory,catalog});
  return serveStdio(()=>createEvolutionMcpServer(store));
}

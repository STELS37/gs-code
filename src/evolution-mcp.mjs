// MCP transport for the same evidence graph used by the command line.
import {readFileSync} from "node:fs";
import {openConfiguredEvolution} from "./evolution-config.mjs";
export {openConfiguredEvolution,defaultEvolutionDirectory} from "./evolution-config.mjs";
import {createGuidedMcpServer} from "./guided-mcp.mjs";
import {serveZeroDepCompatStdio as serveStdio} from "./zero-dep-mcp.mjs";
import {z} from "./zero-dep-schema.mjs";
import {contributionFields,trialFields,intentFields,intentContextFields,knowledgeReviewFields,retentionFields,knowledgePublicationFields,observationFields} from "./evolution.mjs";
import {relatedFields,compareFields} from "./evolution-analysis.mjs";
import {researchFields} from "./evolution-friction.mjs";
import {agendaFields,advanceFields} from "./evolution-agenda.mjs";
import {qualityFields} from "./evolution-quality.mjs";
import {syncFields} from "./evolution-exchange.mjs";

const version=JSON.parse(readFileSync(new URL("../package.json",import.meta.url),"utf8")).version;
const id=z.string().regex(/^[a-f0-9]{64}$/),text=z.string().min(1),object=z.looseObject({});
const area=z.enum(["language","compiler","proof","runtime","storage","agent","interop","ecosystem","other"]);
export function registerEvolutionTools(register,store){
  register("gs_evolution_find","Search compact summaries of existing research and evidence. Filter by linked proposal/experiment, area, kind, timing type or text.",{
    kind:z.enum(["proposal","program","experiment","link","evidence","observation","friction","timing","intent","review","learned"]).optional(),
    timingType:z.enum(["arithmetic","machine","verification"]).optional(),
    area:area.optional(),proposal:id.optional(),experiment:id.optional(),query:z.string().optional(),includeInactive:z.boolean().optional(),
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
    area,problem:text,hypothesis:text,baseline:text.optional()},store.propose,true);
  register("gs_evolution_experiment","Attach native source or typed IR before/after, optionally with independent result goals. Canonical identical cases are shared across proposals.",{
    proposal:id,baseline:z.union([text,object]),candidate:z.union([text,object]),goals:z.array(z.json()).optional()},store.experiment,true);
  register("gs_evolution_verify","Run native semantic comparison, goal and candidate contract verification, check available certificates and record positive, negative or inconclusive evidence. Reuse completed results for the same evaluator.",{
    experiment:id,fresh:z.boolean().optional()},a=>store.verify(a.experiment,{fresh:a.fresh}),true);
  register("gs_evolution_observe","Record attributed results. Optional native measurement scope names an exact evaluator and experiment for comparison against independently derived deterministic metrics; arbitrary reproduction text is not executed.",observationFields,store.observe,true);
  register("gs_evolution_export","Export a proposal or intent and its transitive evidence graph, or a standalone learned mathematical transformation, as a portable bundle.",{proposal:id},a=>store.exportBundle(a.proposal));
  register("gs_evolution_import","Validate a portable bundle and independently reproduce native evidence and universal mathematical identities before atomic import. Explicit recall can restore selected physically forgotten portable records.",{bundle:object,recall:z.array(id).optional()},a=>store.importBundle(a.bundle,{recall:a.recall}),true);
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

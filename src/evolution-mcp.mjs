import {existsSync} from "node:fs";
import {fileURLToPath} from "node:url";
import {defaultEvolutionDirectory} from "./native-local-paths.mjs";
import {openEvolutionStore} from "./evolution.mjs";
// MCP transport for the same evidence graph used by the command line.
import {readFileSync} from "node:fs";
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

// Consolidated R5: evolution-config.mjs
// Transport-independent configuration for the existing shared Evolution graph.
// This is the same implementation used by native CLI and the optional MCP
// adapter: no second research store, catalogue, polling loop or proof authority.

export {defaultEvolutionDirectory};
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


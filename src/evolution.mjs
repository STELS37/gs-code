import {hostname,cpus} from "node:os";
// A portable evidence graph for collaborative research. Immutable facts share
// content identities; native experiments are re-derived, not trusted receipts.
import {canonical,hashObject} from "./snapshot.mjs";
import {openNativeJournal,NativeJournalConflict,ensureDirectory,publishFile} from "./native-journal.mjs";
import {nativeObjectPageSize} from "./native-journal-object-pages.mjs";
import {createNativeWorkCoordinator} from "./native-work.mjs";
import {nativeResources,quoteNativeWorkspace,reserveNativeWorkspace} from "./native-resources.mjs";
import {compileNative,validateNativeProgram,nativeDependencies} from "./native-language.mjs";
import {nativeGraphSchema,exportNativeProgramGraph,nativeFunctionObject} from "./native-program-codec.mjs";
import {compileNativeTask,nativeTaskGoalViews} from "./native-proof.mjs";
import {nativeArithmeticTuningTarget,nativeArithmeticTuningTargets} from "./native-codegen.mjs";
import {assertProgram,evaluateEvolutionExperiment,evolutionEvidenceBody,evolutionMetric as metric} from "./evolution-evaluator.mjs";
import {evaluatorIdentity,evaluatorScope} from "./evolution-evaluator-identity.mjs";
import {createEvolutionAnalysis} from "./evolution-analysis.mjs";
import {execFileSync} from "node:child_process";
import {fileURLToPath} from "node:url";
import {createEvolutionRepairLookup,proofLead} from "./evolution-reuse.mjs";
import {certifyNativeRewrite,createNativeRewriteSet} from "./native-rewrite.mjs";
import {createNativeEditSession} from "./native-edit-session.mjs";
import {acceptedTransitionAlternatives} from "./evolution-parametric.mjs";
import {algorithmSchema,acceptedAlgorithmAlternatives,verifyAlgorithmRecipe,restorationSchema,acceptedRestorationTargets,restorationAlternatives,verifyRestorationRecipe,restorationClauseKeys,matchesAcceptedRestoration,restorationCoordinateIndex,restorationSemanticIndex} from "./evolution-algorithm.mjs";
import {componentRecipeSchema,acceptedComponentAlternatives,verifyComponentRecipe} from "./evolution-component.mjs";
import {portablePatternRoot} from "./evolution-composition.mjs";
import {arithmeticTimingBody,arithmeticTimingContext,prepareArithmeticTiming,benchmarkArithmetic,reusableArithmeticTiming} from "./native-arithmetic-feedback.mjs";
import {machineTimingBody,machineTimingContextFor,benchmarkMachine,applyMachineTimingFeedback,createMachineEconomyIndex} from "./native-machine-feedback.mjs";
import {machineFunction} from "./native-machine-domain.mjs";
import {createArithmeticEconomyIndex,forecastArithmeticTuning,selectOptimizationPortfolio,arithmeticTimingWorkspace} from "./native-arithmetic-economy.mjs";
import {normalizeArithmeticProfile} from "./native-arithmetic-cost.mjs";
import {buildCommunityAssessment,selectCommunityAgenda,advanceFields,researchAreas} from "./evolution-agenda.mjs";
import {observationMeasurement,nativeMeasurementScope,nativeMetricValues,selectKnowledgeQuality} from "./evolution-quality.mjs";
import {frictionEvent,frictionBody,frictionIdentity,researchDescription,summarizeResearch,researchCase} from "./evolution-friction.mjs";
import {readFileSync,readdirSync} from "node:fs";
import path from "node:path";
import {z} from "./zero-dep-schema.mjs";

const evZeroLibcElf=fileURLToPath(new URL("../selfhost-pure-gs/src-clusters/snapshot-fragment-zero-libc/gs_snapshot_fragment.elf",import.meta.url));
export function createEvolutionRewriteLookup({experiments,summary,read,readProgram,evidenceFor,evaluatorIdentity}){
  const eligible=[],cache=new Map(),noRules=Object.freeze([]);
  let position=0,version=-1,selected;
  function derive(ex){
    if(cache.has(ex.id))return cache.get(ex.id);
    const batches=new Map(),before=readProgram(read(ex.baseline,batches)),after=readProgram(read(ex.candidate,batches));
    const byName=new Map(after.functions.map(fn=>[fn.name,fn])),rules=[];
    for(const fn of before.functions){
      const next=byName.get(fn.name);
      if(!next||fn.semanticHash===next.semanticHash)continue;
      const rule=certifyNativeRewrite(fn,next);
      if(rule)rules.push(rule);
    }
    const value=rules.length?Object.freeze(rules):noRules;
    cache.set(ex.id,value);return value;
  }
  return Object.freeze({snapshot(revision){
    if(revision===version)return selected;
    while(position<experiments.length){
      const key=experiments[position++],ex=summary(key);
      if(!ex.goals?.length)eligible.push(key);
    }
    const entries=[];let evaluator;
    for(const key of eligible){
      const ex=summary(key),lead=proofLead(evidenceFor(key),evaluator??=evaluatorIdentity());
      if(!lead)continue;
      for(const rule of derive(ex))entries.push({rule,experiment:key,evidence:lead.evidence});
    }
    const next=createNativeRewriteSet(entries);
    if(next?.identity!==selected?.identity)selected=next;
    version=revision;return selected;
  }});
}
const trialPositive=z.number().int().min(1).max(Number.MAX_SAFE_INTEGER);
const evTrialFields={maxCandidates:trialPositive,maxSites:trialPositive,maxIterations:trialPositive.max(64),maxTopologySteps:trialPositive,constructiveSites:trialPositive.optional()};
const repairBudgetInput=z.strictObject(Object.fromEntries(Object.entries(evTrialFields).map(([k,v])=>[k,v.optional()])));
const trialFullBudget=z.strictObject(evTrialFields);
const repairStrategies=z.array(repairBudgetInput).min(1);
function normalizeRepairBudget(input={}){
  const b=repairBudgetInput.parse(input),maxCandidates=b.maxCandidates??128;
  const out=trialFullBudget.parse({maxCandidates,maxSites:b.maxSites??1,maxIterations:b.maxIterations??12,
    maxTopologySteps:b.maxTopologySteps??maxCandidates*128,
    ...(b.constructiveSites===undefined?{}:{constructiveSites:b.constructiveSites})});
  if(execFileSync(evZeroLibcElf,["trial-budget",String(out.maxCandidates),String(out.maxSites),String(out.maxIterations),String(out.maxTopologySteps)],{encoding:"utf8",env:{PATH:""}}).trim()!=="OK")
    throw new Error("Invalid repair budget");
  return out;
}
const trialDoubled=n=>Math.min(Number.MAX_SAFE_INTEGER,n*2);
function trialBudgets(signal,requested){
  if(!signal)return [...new Map((requested??[{}, {maxSites:2}]).map(normalizeRepairBudget).map(b=>[hashObject(b),b])).values()];
  if(signal.stage!=="repair")throw new Error("A repair trial requires a repair-stage signal");
  const f=signal.facts;
  if(["candidateBudget","siteBudget","iterationBudget","topologyBudget"].some(k=>f[k]===undefined))
    throw new Error("Signal does not contain a complete repair budget");
  const first=normalizeRepairBudget({maxCandidates:f.candidateBudget,maxSites:f.siteBudget,
    maxIterations:f.iterationBudget,maxTopologySteps:f.topologyBudget,
    ...(f.constructiveSiteBudget===undefined?{}:{constructiveSites:f.constructiveSiteBudget})});
  let alternative={...first};
  if(signal.code==="topology-budget")alternative.maxTopologySteps=Math.max(trialDoubled(first.maxTopologySteps),Math.min(Number.MAX_SAFE_INTEGER,first.maxCandidates*128));
  else if(signal.code==="candidate-budget")alternative.maxCandidates=trialDoubled(first.maxCandidates);
  else if(signal.code==="repair-space-miss"||signal.code==="occurrence-deferred"||signal.code==="goal-body-deferred")
    alternative.maxSites=Math.min(Number.MAX_SAFE_INTEGER,first.maxSites+1);
  else{alternative.maxSites=Math.max(first.maxSites,2);alternative.maxIterations=Math.min(64,first.maxIterations*2);}
  if(alternative.constructiveSites!==undefined)alternative.constructiveSites=Math.max(alternative.constructiveSites,alternative.maxSites);
  return [...new Map([first,...(requested??[alternative]).map(normalizeRepairBudget)].map(b=>[hashObject(b),b])).values()];
}
const trialMetricKeys=["solved","candidates","verified","screened","nativeChecks","externalChecks","topologySteps","samples"];
const trialSummarize=r=>({status:r.status,candidates:r.candidatesTried,verified:r.verified,screened:r.screened,
  nativeChecks:r.nativeChecked,externalChecks:r.externalChecked,topologySteps:r.joint?.topologySteps??0,samples:r.sampleCount});
async function runRepairTrial({store,program,task,proposal,signal,strategies,evaluator}){
  if(signal&&researchCase({baseline:program.semanticHash,goals:task})!==signal.body.caseHash)
    throw new Error("Repair signal does not match the canonical baseline and task");
  const budgets=trialBudgets(signal?.body,strategies);
  const wire=program.schema===nativeGraphSchema?exportNativeProgramGraph(program):program;
  const anchor=await store.contribute({proposal,baseline:wire,candidate:wire,goals:task.goals});
  const definition={schema:"gs-code/repair-trial-v1",experiment:anchor.experiment,strategies:budgets,solver:"native"};
  const trial=hashObject([definition,evaluator]),context="GS native repair trial "+trial+" evaluator "+evaluator,
    reproduction=JSON.stringify(canonical(definition)),runs=[];
  for(const budget of budgets){
    const session=await createNativeEditSession({program,solver:"native",proofSpace:false});
    try{
      const result=await session.repair({expectedRevision:0,goals:task.goals,...budget,limit:0});
      const report=trialSummarize(result);
      let contribution=anchor;
      if(result.status==="solution"){
        const {program:candidate}=await session.export({expectedRevision:0,id:result.preview.id,format:"ir"});
        contribution=await store.contribute({proposal:anchor.proposal,baseline:wire,candidate,goals:task.goals});
      }
      const solved=Number(["solution","already-achieved"].includes(result.status)&&contribution.status==="positive");
      runs.push({budget,...report,solved,experiment:contribution.experiment,evidence:contribution.evidence,semanticVerdict:contribution.status});
    }finally{await session.close();}
  }
  const first=runs[0];
  for(const run of runs){
    const outcome=run.solved?"positive":run.status==="conflicting-goals"||["solution","already-achieved"].includes(run.status)&&run.semanticVerdict==="negative"?"negative":"inconclusive";
    const observation=store.observe({proposal:anchor.proposal,experiment:run.experiment,contributor:"gs-code/native-repair-trial",outcome,context,reproduction,
      metrics:trialMetricKeys.map(k=>({name:"repair-"+k,unit:k==="solved"?"boolean":"count",baseline:first[k],candidate:run[k]})),
      notes:JSON.stringify(canonical({budget:run.budget,status:run.status,semanticVerdict:run.semanticVerdict}))});
    run.observation=observation.record.id;
  }
  return {schema:"gs-code/repair-trial-result-v1",trial,proposal:anchor.proposal,experiment:anchor.experiment,evaluator,
    ...(signal?{signal:signal.id,sourceEvaluator:signal.body.evaluator}:{}),definition,runs,
    scope:"Actual fresh native-only repair sessions on one typed task. Budgets are different search configurations, not new repair algorithms. Candidate proof is independent; work counters are locally measured observations. Portable peers can rerun the definition."};
}

export const recordSchema="gs-code/evolution-record-v1",bundleSchema="gs-code/evolution-bundle-v1";
const identity=hashObject(["gs-code/evolution-journal-v1"]);
const id=z.string().regex(/^[a-f0-9]{64}$/);
const text=z.string().trim().min(1),json=z.json();
const area=z.enum(researchAreas);
const proposal=z.strictObject({area,problem:text,hypothesis:text,baseline:text.optional()});
export const contributionProposal=z.union([id,proposal]);
const programInput=z.union([text,z.looseObject({})]);
export const contributionFields={proposal:contributionProposal,baseline:programInput.optional(),candidate:programInput.optional(),goals:z.array(json).optional()};
export const trialSelectionFields={proposal:contributionProposal.optional(),signal:id.optional(),strategies:repairStrategies.optional()};
export const trialFields={...trialSelectionFields,experiment:id.optional(),intent:id.optional(),baseline:programInput.optional(),goals:z.array(json).min(1).optional()};
export const observationFields={proposal:id,experiment:id.optional(),contributor:text,
  outcome:z.enum(["positive","negative","inconclusive"]),context:text,reproduction:text.optional(),
  metrics:z.array(metric).default([]),notes:text.optional(),measurementScope:nativeMeasurementScope.optional()};
const observation=z.strictObject(observationFields).refine(b=>!b.measurementScope||b.experiment&&b.metrics.length,
  "Native measurement scope requires an exact experiment and metrics");
const program=z.strictObject({program:json});
const experiment=z.strictObject({baseline:id,candidate:id,goals:z.array(json).optional()});
const link=z.strictObject({proposal:id,experiment:id});
// Intent is an attributed engineering choice, not a proof result. Its subject
// is the actual canonical program record, not a mutable filename or revision.
const componentName=text, intentCategory=z.enum(["goal","decision"]);
const intentReference=z.strictObject({kind:z.enum(["proposal","observation","evidence"]),id});
const intentDetails={component:componentName,functionName:text.optional(),category:intentCategory,
  objective:text,rationale:text,provenance:text.optional(),contributor:text.optional(),alternatives:z.array(text).default([]),
  evidence:z.array(intentReference).default([]),supersedes:z.array(id).default([])};
const intentTask=z.strictObject({schema:z.literal("gs-code/native-task-definition-v1"),baseline:id,
  goalsHash:id,goals:z.array(json).min(1)});
const intent=z.strictObject({...intentDetails,program:id,task:intentTask.optional()});
export const intentFields={...intentDetails,program:programInput,goals:z.array(json).min(1).optional()};
export const intentContextFields={component:componentName,semanticHash:id.optional(),program:programInput.optional(),functionName:text.optional(),
  includeHistory:z.boolean().optional(),includeInactive:z.boolean().optional(),offset:z.number().int().nonnegative().optional(),limit:z.number().int().nonnegative().optional()};
const learnedRecipe=z.union([z.strictObject({schema:z.literal("gs-code/evolution-parametric-transition-v1"),
  identity:id,signature:id,pattern:json,template:json,parameters:z.number().int().nonnegative(),root:text}),
  z.strictObject({schema:z.literal(algorithmSchema),identity:id,signature:id,inputTypes:z.array(text),resultType:text,
    relative:z.boolean(),pattern:json,template:json,parameters:z.literal(0),root:text}),
  z.strictObject({schema:z.literal(restorationSchema),identity:id,signature:id,inputTypes:z.array(text),resultType:text,
    relative:z.literal(true),pattern:json,admission:json,template:json,parameters:z.literal(0),root:text}),
  z.strictObject({schema:z.literal(componentRecipeSchema),identity:id,signature:id,inputTypes:z.array(text),resultType:text,
    relative:z.literal(false),pattern:json,component:z.strictObject({entry:text,identity:id,program:json,functions:z.number().int().positive()}),
    parameters:z.literal(0),root:text})]);
const reviewable=z.enum(["intent","proposal","experiment","observation","evidence","learned"]);
export const knowledgeReviewFields={target:id,state:z.enum(["active","questioned","discarded"]),reason:text,contributor:text.optional()};
const review=z.strictObject({...knowledgeReviewFields,targetKind:reviewable,previous:id.optional()});
const schemas={proposal,program,experiment,link,evidence:evolutionEvidenceBody,observation,friction:frictionBody,timing:z.union([arithmeticTimingBody,machineTimingBody,verificationTimingBody]),intent,review,learned:learnedRecipe};
export const portableEvolutionKind=kind=>kind!=="friction"&&kind!=="timing"&&kind!=="review";
export const exchangeEvolutionKind=(kind,scope="research")=>scope==="knowledge"?kind==="learned":portableEvolutionKind(kind);
export const knowledgePublicationFields={directory:text,records:z.array(id).optional()};
const kinds=Object.keys(schemas);
const envelope=z.strictObject({schema:z.literal(recordSchema),id,kind:z.enum(kinds),body:json});
const bundleShape=z.strictObject({schema:z.literal(bundleSchema),records:z.array(envelope)});
const journalBatchShape=bundleShape.extend({recalled:z.array(id).optional()});
const retentionSchema="gs-code/evolution-retention-v1";
const forgottenIdentity=z.strictObject({id,kind:z.enum(kinds),experiment:id.optional(),evaluator:id.optional()});
const retentionShape=z.strictObject({schema:z.literal(retentionSchema),records:z.array(envelope),
  forgotten:z.array(forgottenIdentity),suppressed:z.array(id)});
export const retentionFields={apply:z.boolean().optional()};
const enc=x=>JSON.stringify(canonical(x));
const equal=(a,b)=>enc(a)===enc(b);
const fail=msg=>{throw new Error("GS evolution: "+msg);};
const own=(o,k)=>Object.hasOwn(o,k);
function make(kind,body){
  const value=schemas[kind].parse(body);
  if(kind==="intent"){
    value.alternatives=[...new Set(value.alternatives)].sort();
    value.supersedes=[...new Set(value.supersedes)].sort();
    value.evidence=[...new Map(value.evidence.map(r=>[r.kind+":"+r.id,r])).values()]
      .sort((a,b)=>a.kind.localeCompare(b.kind)||a.id.localeCompare(b.id));
  }
  const base={schema:recordSchema,kind,body:value};
  return {...base,id:hashObject(base)};
}
export function validateEvolutionRecord(raw){
  return validate(raw);
}
function validate(raw){
  const record=envelope.parse(raw),normalized=make(record.kind,record.body);
  if(!equal(record,normalized))fail("invalid record identity or noncanonical body "+record.id);
  return normalized;
}
const recordOrder={proposal:0,program:0,experiment:1,link:2,evidence:2,observation:3,friction:3,timing:3,learned:3,intent:4,review:5};
function ordered(records){
  const sorted=[...records].sort((a,b)=>recordOrder[a.kind]-recordOrder[b.kind]||a.id.localeCompare(b.id));
  // A batch may contain both an intent and its successor in arbitrary ID
  // order. Keep all other legacy ordering unchanged and visit predecessor
  // references first. Iterative traversal avoids stack growth on long histories.
  const pending=new Map(sorted.filter(r=>r.kind==="intent").map(r=>[r.id,r]));
  if(!pending.size)return sorted;
  const out=sorted.filter(r=>r.kind!=="intent"),done=new Set(),visiting=new Set();
  for(const r of pending.values()){
    if(done.has(r.id))continue;
    const stack=[[r,false]];
    while(stack.length){
      const [item,exit]=stack.pop();
      if(done.has(item.id))continue;
      if(exit){visiting.delete(item.id);done.add(item.id);out.push(item);continue;}
      if(visiting.has(item.id))fail("cyclic intent history");
      visiting.add(item.id);stack.push([item,true]);
      for(const key of [...item.body.supersedes].reverse()){
        const previous=pending.get(key);
        if(previous&&!done.has(key))stack.push([previous,false]);
      }
    }
  }
  return out;
}
function summary({id,kind,body}){
  if(kind==="program")return {id,kind,semanticHash:body.program.semanticHash};
  if(kind==="learned")return {id,kind,identity:body.identity,signature:body.signature,root:body.root,parameters:body.parameters,...(body.schema===restorationSchema?{}:{patternRoot:portablePatternRoot(body)}),
    ...(body.schema===restorationSchema?{restoration:true,nodes:body.template.nodes.length,clauses:restorationClauseKeys(body),coordinate:restorationCoordinateIndex(body),semantic:restorationSemanticIndex(body)}:body.schema===algorithmSchema?{algorithm:true,nodes:body.template.nodes.length}:body.schema===componentRecipeSchema?
      {component:true,declarations:body.component.functions}:{})};
  if(kind==="evidence")return {id,kind,experiment:body.experiment,evaluator:body.evaluator,
    verdict:body.report.verdict,nativeMetrics:nativeMetricValues(body)};
  if(kind==="observation")return {id,kind,proposal:body.proposal,experiment:body.experiment,
    contributor:body.contributor,outcome:body.outcome,metricCount:body.metrics.length,reproducible:body.reproduction!==undefined,
    ...(body.metrics.length&&(body.reproduction||body.measurementScope)?{measurement:observationMeasurement(body)}:{})};
  if(kind==="timing"){
    if(body.schema==="gs-code/machine-timing-v1"){
      const {artifact,...receipt}=body;
      return {id,kind,timingType:"machine",...receipt,bytes:artifact.bytes};
    }
    return {id,kind,timingType:body.schema===verificationTimingSchema?"verification":"arithmetic",...body};
  }
  return {id,kind,...body};
}
export function evolutionReferences(record){return references(record);}
function references(record){
  const b=record.body;
  switch(record.kind){
    case "review":return [[b.target,b.targetKind],...(b.previous?[[b.previous,"review"]]:[])];
    case "intent":return [[b.program,"program"],...b.evidence.map(r=>[r.id,r.kind]),...b.supersedes.map(key=>[key,"intent"])];
    case "experiment":return [[b.baseline,"program"],[b.candidate,"program"]];
    case "link":return [[b.proposal,"proposal"],[b.experiment,"experiment"]];
    case "evidence":return [[b.experiment,"experiment"]];
    case "timing":return b.schema===verificationTimingSchema?[[b.experiment,"experiment"],[b.evidence,"evidence"]]:[];
    case "friction":return [[b.proposal,"proposal"]];
    case "observation":return [[b.proposal,"proposal"],...(b.experiment?[[b.experiment,"experiment"]]:[])];
    default:return [];
  }
}
function typedProgram(input){
  return typeof input==="string"?compileNative(input):validateNativeProgram(input);
}
function programRecord(input){
  const program=typedProgram(input);
  return make("program",{program:program.schema===nativeGraphSchema?exportNativeProgramGraph(program):program});
}
function normalizedGoals(before,goals){
  if(goals===undefined)return undefined;
  const task=compileNativeTask(before,goals);
  return task.goals;
}
async function derive(record,get){
  const evaluator=evaluatorIdentity(),finish=verificationTimer();
  const receipt=make("evidence",{experiment:record.id,evaluator,report:await evaluateEvolutionExperiment(record,get)});
  const {wallNs,cpuNs}=finish();
  return {record:receipt,timing:make("timing",verificationMeasurement(receipt,wallNs,cpuNs))};
}
function validateReferences(record,get){
  for(const [key,kind] of references(record))if(get(key)?.kind!==kind)fail("missing "+kind+" "+key);
  if(record.kind==="program")assertProgram(record);
  if(isVerificationTiming(record)){
    const b=record.body,evidence=get(b.evidence);
    if(evidence.body.experiment!==b.experiment||evidence.body.evaluator!==b.evaluator||evidenceBytes(evidence)!==b.evidenceBytes)
      fail("verification cost does not match its evidence");
  }
  if(record.kind==="review"&&record.body.previous&&get(record.body.previous).body.target!==record.body.target)
    fail("review predecessor belongs to a different record");
  if(record.kind==="intent"){
    const b=record.body,p=assertProgram(get(b.program));
    if(b.functionName!==undefined&&!p.functions.some(f=>f.name===b.functionName))
      fail("intent subject function is absent from its program");
    if(b.task){
      const task=compileNativeTask(p,b.task.goals);
      if(!equal(b.task,task))fail("intent task does not match canonical subject and goals");
    }
    for(const key of b.supersedes){
      const previous=get(key).body;
      if(previous.category!==b.category||b.category!=="goal"&&(previous.component!==b.component||previous.functionName!==b.functionName))
        fail("intent predecessor belongs to a different subject or category");
    }
  }
  if(record.kind==="friction"&&record.body.proposal!==make("proposal",researchDescription(record.body.code).proposal).id)
    fail("research signal does not match its canonical proposal");
  if(record.kind==="experiment"){
    const before=assertProgram(get(record.body.baseline));
    const goals=record.body.goals;
    if(goals!==undefined){
      const task=compileNativeTask(before,goals);
      if(!equal(goals,task.goals)){
        // A newer compiler may compact a historical canonical typed tree.
        // Keep its immutable record identity and validate its typed content.
        const views=nativeTaskGoalViews(before,task);
        if(goals.length!==views.length||goals.some((g,i)=>{
          if(equal(g,task.goals[i]))return false;
          if(own(g,"graph"))return true;
          const {function:name,domain,when,ensures}=views[i];
          return !equal(g,{function:name,domain,when,ensures});
        }))fail("noncanonical experiment goals");
      }
    }
  }
}
export function openEvolutionStore(directory,{resources=nativeResources,coordination}={}){
  const journal=openNativeJournal(directory,{kind:"evolution",identity,initial:{schema:bundleSchema},
    retainedPrefixSchema:retentionSchema,objectPages:true});
  journal.takeGenesisPayload();
  const coordinator=createNativeWorkCoordinator(directory,coordination);
  let head=journal.genesis;
  const index=new Map(),byKind=new Map(kinds.map(k=>[k,new Set()]));
  const experiments=[],learned=[],byExperiment=new Map(),frictionCases=new Map(),timings=new Map();
  const intentsByComponent=new Map(),intentSuccessors=new Map(),reviews=new Map();
  const forgotten=new Map(),suppressed=new Set(),forgottenEvidence=new Map();
  let retentionHead,ordinal=0,suppressionOrdinal=0;
  const disposition=key=>forgotten.has(key)?"forgotten":reviews.get(key)?.state??"active";
  const active=key=>disposition(key)==="active";
  const activeSummary=s=>active(s.id)&&(!s.experiment||active(s.experiment))&&
    (!["link","friction"].includes(s.kind)||active(s.proposal))&&
    (s.kind!=="intent"||intentSelected(s.id))&&s.kind!=="review";
  const activeReceipts=(key,kind)=>{
    if(!active(key))return [];
    const rows=byExperiment.get(key)?.get(kind)??[];
    return reviews.size||forgotten.size?rows.filter(s=>active(s.id)):rows;
  };
  let timingEconomy=createArithmeticEconomyIndex(),machineEconomy=createMachineEconomyIndex();
  let portableInventory,mirrorInventory,knowledgeInventory,knowledgeMirrorInventory,rewriteVersion=0,timingSnapshot;
  let analysis,repairLookup,rewriteLookup;
  function resetRetainedState(snapshot){
    index.clear();for(const keys of byKind.values())keys.clear();
    experiments.length=0;learned.length=0;byExperiment.clear();frictionCases.clear();timings.clear();
    intentsByComponent.clear();intentSuccessors.clear();reviews.clear();
    forgotten.clear();forgottenEvidence.clear();suppressed.clear();
    for(const item of snapshot.forgotten){
      if(forgotten.has(item.id))fail("duplicate forgotten identity");
      forgotten.set(item.id,item);
      if(item.kind==="evidence"&&item.experiment&&item.evaluator){
        if(!forgottenEvidence.has(item.experiment))forgottenEvidence.set(item.experiment,new Set());
        forgottenEvidence.get(item.experiment).add(item.evaluator);
      }
    }
    for(const key of snapshot.suppressed)suppressed.add(key);
    ordinal=0;portableInventory=mirrorInventory=knowledgeInventory=knowledgeMirrorInventory=undefined;
    coveredPeerRoots.clear();coveredKnowledgeRoots.clear();
    timingEconomy=createArithmeticEconomyIndex();machineEconomy=createMachineEconomyIndex();timingSnapshot=undefined;rewriteVersion++;
    agendaRevision=-1;agendaItems=[];qualityFindings=[];intentIssues=new Map();resetLookups();
  }
  const coveredPeerRoots=new Map(),coveredKnowledgeRoots=new Map();
  function indexBatch(entry){
    const snapshot=entry.payload.schema===retentionSchema?retentionShape.parse(entry.payload):undefined;
    const batch=snapshot??journalBatchShape.parse(entry.payload),records=batch.records;
    if(snapshot)resetRetainedState(snapshot);
    else if(batch.recalled?.length){
      coveredPeerRoots.clear();
      const keys=new Set(records.map(r=>r.id));
      for(const key of batch.recalled){
        const mark=forgotten.get(key);
        if(!mark||!keys.has(key))fail("invalid knowledge recall "+key);
        forgotten.delete(key);
        if(mark.experiment&&mark.evaluator){
          const remaining=[...forgotten.values()].some(r=>r.experiment===mark.experiment&&r.evaluator===mark.evaluator);
          if(!remaining)forgottenEvidence.get(mark.experiment)?.delete(mark.evaluator);
        }
      }
    }
    for(const [position,record] of records.entries()){
      const r=validate(record);
      if(index.has(r.id)||forgotten.has(r.id))fail("duplicate or forgotten journal record "+r.id);
      const s=summary(r);
      index.set(r.id,{sequence:entry.revision,position,count:records.length,ordinal:ordinal++,summary:s});
      byKind.get(r.kind).add(r.id);
      if(r.kind==="review"){
        if(reviews.get(s.target)?.id!==s.previous)fail("inconsistent local review history");
        reviews.set(s.target,s);if(s.targetKind==="evidence"||s.targetKind==="experiment")rewriteVersion++;
      }
      if(r.kind==="intent"){
        if(!intentsByComponent.has(s.component))intentsByComponent.set(s.component,new Set());
        intentsByComponent.get(s.component).add(r.id);
        for(const predecessor of s.supersedes){
          if(!intentSuccessors.has(predecessor))intentSuccessors.set(predecessor,new Set());
          intentSuccessors.get(predecessor).add(r.id);
        }
      }
      if(portableEvolutionKind(r.kind)){portableInventory?.add(r.id);mirrorInventory?.add(r.id);}
      if(r.kind==="timing"){
        timings.set(r.body.key,r.id);
        if(!isVerificationTiming(r)){
          timingSnapshot=undefined;
          if(r.body.schema==="gs-code/machine-timing-v1")machineEconomy.add(r);else timingEconomy.add(r);
        }
      }
      if(r.kind==="learned"){learned.push(r.id);knowledgeInventory?.add(r.id);knowledgeMirrorInventory?.add(r.id);}
      if(r.kind==="experiment"){
        experiments.push(r.id);
        if(!s.goals?.length)rewriteVersion++;
      }
      if(r.kind==="evidence"&&!index.get(s.experiment)?.summary.goals?.length)rewriteVersion++;
      if(r.kind==="friction"){
        const key=frictionIdentity(r.body);
        if(frictionCases.has(key))fail("duplicate local research case "+key);
        frictionCases.set(key,r.id);
      }
      if(s.experiment){
        if(!byExperiment.has(s.experiment))byExperiment.set(s.experiment,new Map());
        const refs=byExperiment.get(s.experiment);
        if(!refs.has(r.kind))refs.set(r.kind,[]);
        refs.get(r.kind).push(s);
      }
    }
    head=journal.cursor(entry);
    if(snapshot){
      for(const record of records)for(const [key,kind] of references(record))
        if(index.get(key)?.summary.kind!==kind)fail("retention snapshot missing dependency "+key);
      if([...suppressed].some(key=>index.get(key)?.summary.kind!=="intent"))fail("invalid retained goal selection");
      suppressionOrdinal=ordinal-1;retentionHead=head;
    }
  }
  function refresh(){
    let changed=false;
    for(;;){
      if(journal.checkpointRevision()>(retentionHead?.revision??0)){
        const base=journal.latestCheckpoint();
        if(!base)fail("retention anchor disappeared");
        indexBatch(base.entry);changed=true;
      }
      for(let entry=journal.next(head);entry;entry=journal.next(head)){indexBatch(entry);changed=true;}
      if(journal.checkpointRevision()>(retentionHead?.revision??0))continue;
      break;
    }
    if(changed)journal.sync();
  }
  function read(key,batches){
    for(;;){
      const item=index.get(key);
      if(!item)return undefined;
      let record;
      try{
        if(item.count>=nativeObjectPageSize*2){
          const pageKey=item.sequence+":"+Math.floor(item.position/nativeObjectPageSize);
          let page=batches?.get(pageKey);
          if(page===undefined){page=journal.readObjectPage(item.sequence,item.position,item.count);batches?.set(pageKey,page);}
          if(page)record=page.objects[item.position-page.start];
        }
        if(!record){
          let records=batches?.get(item.sequence);
          if(!records){records=journal.read(item.sequence)?.payload.records;if(records)batches?.set(item.sequence,records);}
          record=records?.[item.position];
        }
      }catch(error){
        if(error.code!=="ENOENT")throw error;
      }
      if(record?.id===key)return validate(record);
      if(journal.checkpointRevision()>item.sequence){refresh();continue;}
      fail("missing journal record "+key);
    }
  }
  function required(key,kind){
    id.parse(key);refresh();
    if(forgotten.has(key))fail("forgotten record "+key);
    const record=read(key);
    if(!record||kind&&record.kind!==kind)fail("unknown "+(kind??"record")+" "+key);
    return record;
  }
  function withoutForgotten(records,recall=new Set()){
    const omitted=new Set(),accepted=[];
    for(const r of records){
      if(forgotten.has(r.id)&&!recall.has(r.id)||references(r).some(([key])=>forgotten.has(key)&&!recall.has(key)||omitted.has(key)))omitted.add(r.id);
      else accepted.push(r);
    }
    return {accepted,omitted};
  }
  function append(records,{frictionKey,skipForgotten=false,recall=new Set()}={}){
    const batch=ordered(records);
    for(let attempt=0;attempt<16;attempt++){
      refresh();const expected=head;
      if(frictionKey&&frictionCases.has(frictionKey))return {inserted:0,reused:batch.length,revision:head.revision};
      const seen=new Map(),pending=[],batches=new Map();
      const {accepted,omitted}=withoutForgotten(batch,recall);
      if([...recall].some(key=>omitted.has(key)))fail("recalled knowledge requires a complete surviving dependency graph");
      if(omitted.size&&!skipForgotten)fail("record or dependency was physically forgotten: "+[...omitted][0]);
      for(const record of accepted){
        const r=validate(record),old=seen.get(r.id)??read(r.id,batches);
        if(isVerificationTiming(r)&&timings.has(r.body.key))continue;
        if(old){if(!equal(old,r))fail("conflicting content identity");continue;}
        validateReferences(r,key=>seen.get(key)??read(key,batches));
        if(r.kind==="review"&&reviews.get(r.body.target)?.id!==r.body.previous)
          fail("knowledge review changed concurrently; read the current disposition and reconsider");
        seen.set(r.id,r);pending.push(r);
      }
      if(head!==expected)continue;
      if(!pending.length)return {inserted:0,reused:accepted.length,revision:head.revision,...(omitted.size?{skippedForgotten:omitted.size}:{})};
      let entry;
      try{
        const recalled=pending.filter(r=>recall.has(r.id)&&forgotten.has(r.id)).map(r=>r.id);
        entry=journal.append(expected,{schema:bundleSchema,records:pending,...(recalled.length?{recalled}:{})});
      }
      catch(error){if(error instanceof NativeJournalConflict)continue;throw error;}
      indexBatch(entry);
      const localCosts=pending.filter(isVerificationTiming).length;
      return {inserted:pending.length-localCosts,reused:accepted.length-pending.length,revision:head.revision,
        ...(localCosts?{localCostReceipts:localCosts}:{}),...(omitted.size?{skippedForgotten:omitted.size}:{})};
    }
    fail("concurrent writes require retry");
  }
  function list({kind,timingType,area:filterArea,proposal:proposalId,experiment:experimentId,query,includeInactive=false,offset=0,limit=32}={}){
    z.boolean().parse(includeInactive);
    z.number().int().nonnegative().parse(offset);z.number().int().nonnegative().parse(limit);
    if(kind!==undefined)z.enum(kinds).parse(kind);
    if(timingType!==undefined){
      z.enum(["arithmetic","machine","verification"]).parse(timingType);
      if(kind!==undefined&&kind!=="timing")fail("timingType requires timing records");
      kind="timing";
    }
    if(filterArea!==undefined)area.parse(filterArea);
    if(proposalId!==undefined)id.parse(proposalId);
    if(experimentId!==undefined)id.parse(experimentId);
    if(query!==undefined)z.string().parse(query);
    refresh();
    const linked=new Set();
    if(proposalId)for(const kind of ["link","observation"])for(const key of byKind.get(kind)){
      const r=index.get(key).summary;if((includeInactive||activeSummary(r))&&r.proposal===proposalId&&r.experiment)linked.add(r.experiment);
    }
    const items=[];let total=0;
    for(const key of kind?byKind.get(kind):index.keys()){
      const s=index.get(key).summary;
      if(!includeInactive&&kind!=="review"&&!activeSummary(s))continue;
      if(timingType!==undefined&&s.timingType!==timingType||filterArea!==undefined&&s.area!==filterArea||experimentId&&s.id!==experimentId&&s.experiment!==experimentId||
        proposalId&&s.id!==proposalId&&s.proposal!==proposalId&&!linked.has(s.id)&&!linked.has(s.experiment)||
        query!==undefined&&!JSON.stringify(s).toLowerCase().includes(query.toLowerCase()))continue;
      if(total++>=offset&&items.length<limit){
        const row=s.kind==="evidence"?{...s,verification:s.evaluator===evaluatorIdentity()?"current-evaluator":"historical-report"}:s;
        items.push(structuredClone(includeInactive?{...row,disposition:disposition(s.id),
          ...(s.kind==="intent"?{selection:intentSelected(s.id)?"selected":"superseded"}:{}),
          ...(s.experiment&&!active(s.experiment)?{experimentDisposition:disposition(s.experiment)}:{}),
          ...(reviews.has(s.id)?{review:reviews.get(s.id).id}:{})}:row));
      }
    }
    return {items,total,offset,remaining:Math.max(0,total-offset-items.length),revision:head.revision};
  }
  const evidenceFor=key=>activeReceipts(key,"evidence");
  const observationsFor=key=>activeReceipts(key,"observation");
  const linksFor=key=>[...activeReceipts(key,"link"),...observationsFor(key)].map(s=>s.proposal).filter(active);
  function currentEvidence(experimentId,{includeInconclusive=false}={}){
    const current=evidenceFor(experimentId).filter(s=>s.evaluator===evaluatorIdentity());
    const conclusive=current.filter(s=>s.verdict!=="inconclusive");
    // Do not silently select a favorable result if a historical replay of
    // the same evaluator has produced conflicting conclusive outcomes.
    if(new Set(conclusive.map(s=>s.verdict)).size>1)return undefined;
    const selected=conclusive[0]??(includeInconclusive?current[0]:undefined);
    return selected?read(selected.id):undefined;
  }
  function resetLookups(){
  analysis=createEvolutionAnalysis({read,experiments,evidenceFor,observationsFor,linksFor,evaluatorIdentity,isActiveExperiment:active,readProgram:assertProgram,
    prepare(source,goals){
      const record=programRecord(source),program=assertProgram(record);
      return {baseline:record.id,program,goals:normalizedGoals(program,goals)};
    }});
  repairLookup=createEvolutionRepairLookup({experiments,learned,learnedActive:active,catalogRevision:()=>head.revision,summary:key=>index.get(key)?.summary,read,
    readProgram:assertProgram,evidenceFor,evaluatorIdentity});
  rewriteLookup=createEvolutionRewriteLookup({experiments,summary:key=>index.get(key)?.summary,read,
    readProgram:assertProgram,evidenceFor,evaluatorIdentity});
  }
  resetLookups();
  // Local semantic lookup only. Neither private task content nor the
  // ordinary repair path causes network synchronization or publication.
  function repairCandidates(input){refresh();return repairLookup.lookup(input);}
  // Called after a native publication. The abstract identity is checked
  // independently; no program record, task record or experiment replay is
  // required. Repeated completion of the same rule has one durable ID.
  async function certifyLearned(body,{evidenceVerifier,onReuse}={}){
    return body.schema===restorationSchema?verifyRestorationRecipe(body,{resources,evidenceVerifier,onReuse}):
      body.schema===algorithmSchema?verifyAlgorithmRecipe(body,{resources}):
      body.schema===componentRecipeSchema?verifyComponentRecipe(body,{resources}):repairLookup.certifyTransition(body);
  }
  async function learnAccepted({origins,candidate,evidenceVerifier}){
    refresh();
    const after=typedProgram(candidate),selected=new Set(),rejected=new Set(),derived=new Map();
    let checks=0,inserted=0,proofReused=0;
    for(const origin of origins){
      const before=typedProgram(origin.baseline),task=compileNativeTask(before,origin.goals);
      function* alternativesForTask(){
        yield* acceptedTransitionAlternatives(before,after,task.goals);
        yield* acceptedAlgorithmAlternatives(before,after,task.goals);
        yield* acceptedComponentAlternatives(before,after,task.goals);

        for(const target of acceptedRestorationTargets(before,after,task.goals)){
          // Look up the already proved relation before constructing
          // another witness, even if the new source body is different.
          const known=repairLookup.restorationRecipes(target,{includeInactive:true}).next().value;
          if(known){selected.add(known.id);continue;}
          // Prefer the actual accepted composition to a fresh synthesis.
          // Publication verifies any new universal fact independently.
          let work=4096;
          const step=(n=1)=>(work-=n)>=0;
          const compositions=[];
          for(const lead of repairLookup.restorationCompositions(target,{step})){
            if(!matchesAcceptedRestoration(lead.recipe,target))continue;
            compositions.push(lead);
            // The accepted body already fixes the selected order.
            // A fresh constructive proof remains the fallback if this
            // universal candidate cannot be established.
            break;
          }
          function rememberComposition({recipe,sources,clauses}){
            const id=make("learned",recipe).id;
            derived.set(id,{record:id,sources,clauses});return recipe;
          }
          if(compositions.length){
            yield (function*(){
              for(const lead of compositions)yield rememberComposition(lead);
              yield* restorationAlternatives(target);
            })();
            continue;
          }
          // Independent transported laws already have durable evidence.
          // Newly combined clauses on one coordinate, however, may
          // interfere: certify the compact coordinate relation rather
          // than assuming the universal theorem or storing the full ABI.
          let transported;
          for(const lead of repairLookup.transportedRestorations(target,{step,includeInactive:true})){
            if(matchesAcceptedRestoration(lead.recipe,target,{compact:true})){transported=lead;break;}
          }
          if(transported){
            for(const id of transported.directSources)selected.add(id);
            for(const lead of transported.compositions)yield (function*(){
              yield rememberComposition(lead);
              if(lead.admittedRecipe)yield rememberComposition({...lead,recipe:lead.admittedRecipe});
            })();
            // A fresh independent coordinate is not yet knowledge. Check
            // its universal restoration and preservation before adding
            // just that law to the journal, rather than the receiving ABI.
            for(const lead of transported.generated??[])yield [lead.recipe,...(lead.admittedRecipe?[lead.admittedRecipe]:[])];
            continue;
          }
          yield restorationAlternatives(target);
        }
      }
      for(const alternatives of alternativesForTask()){
        for(const body of alternatives){
          const record=make("learned",body),key=record.id;
          if(selected.has(key))break;
          if(rejected.has(key)||forgotten.has(key))continue;
          // Fast path for an already published identity. Only a missing
          // identity claims work; unrelated rules can proceed concurrently.
          if(!index.has(key)){
            const established=await coordinator.exclusive("batch",["evolution-learned",key],async()=>{
              refresh();
              if(index.has(key))return true;
              if(forgotten.has(key))return false;
              checks++;
              if(!await certifyLearned(body,{evidenceVerifier,onReuse:()=>proofReused++}))return false;
              inserted+=append([record]).inserted;
              return true;
            });
            if(!established){rejected.add(key);continue;}
          }
          selected.add(key);break;
        }
      }
    }
    if(!selected.size)return {status:"no-recipe",checks};
    return {status:inserted?"recorded":"reused",records:[...selected].sort(),checks,...(proofReused?{proofReused}:{}),
      inserted,reused:selected.size-inserted,revision:head.revision,
      inactive:[...selected].filter(id=>!active(id)).sort(),
      ...([...selected].some(id=>derived.has(id))?{compositions:[...selected].filter(id=>derived.has(id)).map(id=>derived.get(id))}:{})};
  }
  function optimizationRules(){refresh();return rewriteLookup.snapshot(rewriteVersion);}
  // The immutable latest receipt per context is derived from local
  // measurements. No portable record can assert that it ran here.
  function arithmeticFeedback(){
    refresh();
    if(!timings.size)return;
    if(!timingSnapshot){
      const snapshot=new Map(timings),cache=new Map();
      timingSnapshot=key=>{
        const id=snapshot.get(key);if(!id)return;
        if(cache.has(id)){
          const record=cache.get(id);cache.delete(id);cache.set(id,record);return record;
        }
        const record=read(id);
        const freeze=v=>{if(v&&typeof v==="object"){for(const c of Object.values(v))freeze(c);Object.freeze(v);}return v;};
        freeze(record);
        if(cache.size>=256)cache.delete(cache.keys().next().value);
        cache.set(id,record);return record;
      };
    }
    return timingSnapshot;
  }
  // Attach a pinned fragment projection to the same immutable timing
  // snapshot. New receipts cannot mutate the policy seen by a caller.
  function machineFeedback(){
    const lookup=arithmeticFeedback();
    if(lookup&&!lookup.fragments)Object.defineProperty(lookup,"fragments",{value:machineEconomy.fragmentSnapshot()});
    return lookup;
  }
  async function tuneMachine({program,functionName,rewrites,fresh=false,proofCacheDir,resourcePool=resources,resourceWork=coordinator,expectedCalls}){
    const p=typedProgram(program),options={rewrites,proofCacheDir},context=machineTimingContextFor(p,functionName,options);
    if(!context)return {status:"not-applicable",reason:"Requires the native x86-64 timing environment"};
    if(expectedCalls!==undefined&&(!Number.isSafeInteger(expectedCalls)||expectedCalls<0))
      fail("expectedCalls must be a nonnegative safe integer");
    const economics=record=>{
      const b=record.body,base=b.measurements.find(m=>m.plan===b.incumbent),
        selected=b.measurements.find(m=>m.plan===b.selected),
        // Conservative paired ratio and lower-quartile baseline time.
        saving=BigInt(base.lowerPs)*BigInt(Math.max(0,10000-Math.max(selected.upperRatioBps,selected.confirmationUpperRatioBps)))/10000n,
        cost=BigInt(Math.ceil(b.elapsedMs*1000000000));
      return {observedSavingPsPerCall:String(saving),measuredTuningCostPs:String(cost),
        ...(saving?{breakEvenCalls:String((cost+saving-1n)/saving)}:{}),
        ...(expectedCalls!==undefined?{expectedCalls,estimatedNetPs:String(saving*BigInt(expectedCalls)-cost)}:{})};
    };
    const known=()=>{
      if(fresh)return;
      const key=timings.get(context.key),record=key?read(key):undefined;
      if(record&&applyMachineTimingFeedback(p,functionName,machineFunction(p,functionName),options,()=>record))
        return {status:"measured",reused:true,record,revision:head.revision,function:functionName,economics:economics(record)};
    };
    const run=async()=>{
      refresh();
      const prior=known();if(prior)return prior;
      if(expectedCalls===0)return {status:"deferred",reason:"no-expected-executions",function:functionName};
      // Estimate compiler/harness scratch plus verified artifacts; the
      // shared coordinator accounts for CPU and other active work.
      const bytes=64*1024*1024,workspace=quoteNativeWorkspace(resourcePool,bytes);
      if(!workspace.feasible)return {status:"deferred",reason:"workspace-capacity",workspace,function:functionName};
      const attempt=await resourceWork.tryCompute(()=>{
        refresh();
        const prior=known();if(prior)return prior;
        const quote=quoteNativeWorkspace(resourcePool,bytes);
        if(!quote.feasible)return {status:"deferred",reason:"workspace-capacity",workspace:quote,function:functionName};
        const lease=reserveNativeWorkspace(resourcePool,"optimization-workspace",bytes,{maxEvictedUtilityNs:quote.evictedUtilityNs});
        if(lease.status!=="reserved")return {status:"deferred",reason:lease.reason,workspace:lease.quote,function:functionName};
        let result;
        try{result=benchmarkMachine(p,functionName,{...options,machineEconomy:fresh?undefined:machineEconomy.lookup,
          machineRecipes:fresh?undefined:machineEconomy.replay,machineFragments:fresh?undefined:machineEconomy.fragment});}
        finally{lease.release();}
        if(!result.body)return {...result,function:functionName};
        const record=make("timing",result.body),saved=append([record]);
        return {status:"measured",...saved,record,reused:false,function:functionName,workspace:lease.quote,economics:economics(record)};
      });
      return attempt.ran?attempt.value:{status:"deferred",reason:attempt.reason,function:functionName};
    };
    return coordinator.exclusive("batch",["machine-timing-runtime",context.environment],run);
  }
  function knownArithmeticTiming(fn,profile,rewrites,context,{fresh,samples,repeats}){
    if(!context||fresh)return;
    const known=timings.get(context.key),previous=known?read(known):undefined;
    if(previous&&previous.body.samples>=(samples??0)&&previous.body.repeats>=(repeats??0)&&
        reusableArithmeticTiming(fn,profile,rewrites,previous))return previous;
  }
  function checkTimingBudget(budgetMs){
    if(budgetMs!==undefined&&(!Number.isSafeInteger(budgetMs)||budgetMs<0))fail("budgetMs must be a nonnegative safe integer");
  }
  async function tuneArithmetic({program,functionName,arithmeticProfile,rewrites,fresh=false,samples,repeats,expectedCalls,planOnly=false,budgetMs,resourcePool=resources,resourceWork=coordinator}){
    const start=performance.now();
    const {program:p,functionName:target}=nativeArithmeticTuningTarget(typedProgram(program),functionName);
    const fn=p.functions.find(f=>f.name===target);
    const profile=normalizeArithmeticProfile(arithmeticProfile),context=arithmeticTimingContext(fn,profile,rewrites);
    if(!context)return {status:"not-applicable",reason:"Requires a configured arithmetic profile and total integer-ring body"};
    if(expectedCalls!==undefined&&(!Number.isSafeInteger(expectedCalls)||expectedCalls<0))
      fail("expectedCalls must be a nonnegative safe integer");
    checkTimingBudget(budgetMs);
    const run=async()=>{
      refresh();
      const previous=knownArithmeticTiming(fn,profile,rewrites,context,{fresh,samples,repeats});
      if(previous)return {
        status:"measured",reused:true,record:previous,revision:head.revision,function:functionName,implementation:target};
      const prepared=prepareArithmeticTiming(fn,profile,rewrites,{samples,repeats});
      if(prepared.status!=="prepared")return {...prepared,function:functionName,implementation:target};
      const bytes=arithmeticTimingWorkspace(prepared),economic=planOnly||expectedCalls!==undefined||budgetMs!==undefined;
      const describe=()=>{
        const workspace=quoteNativeWorkspace(resourcePool,bytes);
        let forecast=economic?forecastArithmeticTuning(prepared,profile,{expectedCalls,lookup:timingEconomy.lookup,workspace}):undefined;
        // Both preparation and waiting for coordination consume the
        // allowance. Memory opportunity cost is not wall-clock time.
        const available=budgetMs===undefined?undefined:planOnly?budgetMs:
          Math.max(0,Math.floor(budgetMs-(performance.now()-start)));
        if(forecast?.status==="admitted"&&available!==undefined&&BigInt(forecast.estimatedTuningPs)>BigInt(available)*1000000000n)
          forecast={...forecast,status:"deferred",reason:"estimated-cost-exceeds-budget",budgetMs:available};
        return {workspace,forecast};
      };
      const initial=describe();
      const deferred=(reason,info=initial)=>({status:planOnly?"forecast":"deferred",reason,...info,
        function:functionName,implementation:target,revision:head.revision});
      if(planOnly||initial.forecast?.status==="deferred"||!initial.workspace.feasible)
        return deferred(initial.forecast?.reason??"workspace-capacity");
      // Do not acquire the workspace until a shared CPU permit has been
      // granted. Other tasks can keep their caches while this one waits.
      const attempt=await resourceWork.tryCompute(()=>{
        refresh();
        const current=knownArithmeticTiming(fn,profile,rewrites,context,{fresh,samples,repeats});
        if(current)return {status:"measured",reused:true,record:current,revision:head.revision,
          function:functionName,implementation:target};
        const info=describe();
        if(info.forecast?.status==="deferred"||!info.workspace.feasible)
          return deferred(info.forecast?.reason??"workspace-capacity",info);
        const lease=reserveNativeWorkspace(resourcePool,"optimization-workspace",bytes,
          {maxEvictedUtilityNs:info.workspace.evictedUtilityNs});
        if(lease.status!=="reserved")return deferred(lease.reason,{...info,workspace:lease.quote});
        let result;
        try{result=benchmarkArithmetic(p,target,profile,rewrites,{samples,repeats});}
        finally{lease.release();}
        if(!result.body)return {...result,function:functionName,implementation:target};
        const record=make("timing",result.body);
        const saved=append([record]);
        return {status:"measured",...saved,record,reused:false,function:functionName,implementation:target,
          workspace:lease.quote,...(info.forecast?{forecast:info.forecast}:{})};
      });
      return attempt.ran?attempt.value:deferred(attempt.reason);
    };
    // Preview does not benchmark or reserve the timing resource.
    return planOnly?run():coordinator.exclusive("batch",["arithmetic-timing-runtime",context.environment],run);
  }
  // The caller supplies expected executions of emitted implementations,
  // not inferred source-level call counts. Resolve shared implementations
  // before ranking, then coalesce equal positional executable spaces.
  async function tuneArithmeticPortfolio({program,workload,budgetMs,arithmeticProfile,rewrites,
      fresh=false,samples,repeats,planOnly=false,resourcePool=resources,resourceWork=coordinator}){
    const start=performance.now(),profile=normalizeArithmeticProfile(arithmeticProfile);
    checkTimingBudget(budgetMs);
    if(budgetMs===undefined||!profile)fail("Portfolio requires budgetMs and an arithmetic profile");
    if(!Array.isArray(workload)||!workload.length)fail("Expected a nonempty timing workload");
    const calls=new Map();
    for(const entry of workload){
      if(!entry||typeof entry.function!=="string"||!Number.isSafeInteger(entry.expectedCalls)||entry.expectedCalls<0||
          calls.has(entry.function))fail("Expected distinct functions and nonnegative safe integer execution forecasts");
      calls.set(entry.function,entry.expectedCalls);
    }
    const {program:p,targets}=nativeArithmeticTuningTargets(typedProgram(program),[...calls.keys()]);
    const functions=new Map(p.functions.map(fn=>[fn.name,fn])),byImplementation=new Map(),groups=new Map();
    const sum=(a,b)=>{const n=a+b;if(!Number.isSafeInteger(n))fail("Combined execution forecast exceeds safe integer range");return n;};
    for(const target of targets){
      const n=calls.get(target.function),found=byImplementation.get(target.implementation);
      if(found){found.functions.push(target.function);found.expectedCalls=sum(found.expectedCalls,n);}
      else byImplementation.set(target.implementation,{functions:[target.function],implementations:[target.implementation],
        expectedCalls:n,fn:functions.get(target.implementation)});
    }
    for(const g of byImplementation.values()){
      const context=arithmeticTimingContext(g.fn,profile,rewrites),
        prepared=prepareArithmeticTiming(g.fn,profile,rewrites,{samples,repeats});
      const key=prepared.status==="prepared"?hashObject([context.key,prepared.incumbent,
        prepared.rows.map(r=>[r.id,r.policies])]):hashObject(["arithmetic-implementation",g.fn.name]);
      const old=groups.get(key);
      if(old){old.functions.push(...g.functions);old.implementations.push(...g.implementations);old.expectedCalls=sum(old.expectedCalls,g.expectedCalls);}
      else groups.set(key,{...g,key,context,prepared});
    }
    const pending=new Set(groups.keys()),reports=new Map(),methods=new Set(),execution=[];
    const report=(g,fields)=>({key:g.key,functions:g.functions,implementations:g.implementations,
      expectedCalls:g.expectedCalls,...fields});
    const remaining=()=>planOnly?budgetMs:Math.max(0,Math.floor(budgetMs-(performance.now()-start)));
    function rank(budget){
      refresh();const opportunities=[];
      for(const key of pending){
        const g=groups.get(key),previous=knownArithmeticTiming(g.fn,profile,rewrites,g.context,{fresh,samples,repeats});
        if(previous){
          reports.set(key,report(g,{status:"reused",receipt:previous.id,outcome:previous.body.outcome}));
          pending.delete(key);continue;
        }
        if(g.prepared.status!=="prepared"){
          reports.set(key,report(g,{status:g.prepared.status,reason:g.prepared.reason}));
          pending.delete(key);continue;
        }
        const workspace=quoteNativeWorkspace(resourcePool,arithmeticTimingWorkspace(g.prepared));
        const forecast=forecastArithmeticTuning(g.prepared,profile,{expectedCalls:g.expectedCalls,lookup:timingEconomy.lookup,workspace});
        reports.set(key,report(g,{status:"deferred",reason:forecast.reason,forecast}));
        if(forecast.status==="admitted"){
          const cost=BigInt(forecast.estimatedTuningPs),benefit=BigInt(forecast.estimatedSavingPsPerCall)*BigInt(g.expectedCalls);
          opportunities.push({key,cost,benefit,opportunityCost:BigInt(forecast.estimatedDisplacedUtilityPs)});
          reports.set(key,report(g,{status:"deferred",reason:BigInt(forecast.estimatedNetPs)===0n?"no-positive-net-gain":"portfolio-budget",forecast}));
        }
      }
      const selection=selectOptimizationPortfolio(opportunities,BigInt(budget)*1000000000n);
      methods.add(selection.method);return selection;
    }
    let selection=rank(remaining());
    const initial={selected:selection.selected,estimatedTuningPs:selection.cost.toString(),estimatedNetPs:selection.net.toString()};
    if(planOnly){
      for(const key of selection.selected)reports.set(key,{...reports.get(key),status:"planned",reason:"estimated-payback"});
    }else while(selection.selected.length){
      const key=selection.selected[0],g=groups.get(key);
      const budget=remaining();
      const result=await tuneArithmetic({program,functionName:g.functions[0],arithmeticProfile:profile,rewrites,
        fresh,samples,repeats,expectedCalls:g.expectedCalls,budgetMs:budget,resourcePool,resourceWork});
      const {record,forecast,status,reused,reason}=result;
      reports.set(key,report(g,{status:reused?"reused":status,...(reason||forecast?.reason?{reason:reason??forecast.reason}:{}),
        ...(forecast?{forecast}:{}),...(record?{receipt:record.id,outcome:record.body.outcome,
          ...(!reused?{measurementMs:record.body.elapsedMs}:{})}:{})}));
      pending.delete(key);execution.push(key);
      // Subsequent decisions see newly measured related computations
      // and the actual remaining wall-clock allowance.
      selection=rank(remaining());
    }
    const elapsedMs=performance.now()-start;
    return {status:planOnly?"forecast":"completed",schema:"gs-code/arithmetic-tuning-portfolio-v1",
      budgetMs,elapsedMs,...(!planOnly?{budgetOverrunMs:Math.max(0,elapsedMs-budgetMs)}:{}),
      initial,methods:[...methods],execution,groups:[...reports.values()],revision:head.revision,
      scope:"Expected execution counts refer to emitted bodies. A soft wall-clock tuning allowance admits estimated experiments; a running measurement can exceed its estimate. Forecasts never establish semantic equality."};
  }
  function verificationCosts(experiment){
    return (byExperiment.get(experiment)?.get("timing")??[]).filter(r=>r.schema===verificationTimingSchema);
  }
  function priorCost(record){
    const key=timings.get(verificationCostKey(record.id));
    return key?index.get(key)?.summary:undefined;
  }
  const inFlight=new Map();
  async function verify(experimentId,{fresh=false}={}){
    const finish=verificationTimer();
    const reuse=(record,mode)=>{
      const cost=priorCost(record),observed=finish();
      return {record,inserted:0,revision:head.revision,reused:true,
        economics:{mode,...observed,...(cost?{receipt:cost.id,priorEvaluationNs:cost.wallNs,
          evidenceBytes:cost.evidenceBytes}:{}),scope:"Observed request cost; prior evaluation cost is historical, not a guaranteed saving."}};
    };
    const ex=required(experimentId,"experiment"),key=ex.id+":"+evaluatorIdentity();
    if(!fresh){
      const known=currentEvidence(ex.id);
      if(known)return reuse(known,"receipt-reuse");
      if(inFlight.has(key)){const result=await inFlight.get(key);return {...result,...reuse(result.record,"shared-inflight")};}
    }
    const work=coordinator.exclusive("batch",["evolution",key],async()=>{
      refresh();
      const known=!fresh&&currentEvidence(ex.id);
      if(known)return reuse(known,"receipt-reuse");
      const {record,timing}=await derive(ex,read),{inserted,revision,localCostReceipts}=append([record,timing],{skipForgotten:true});
      const observed=timing.body,stored=priorCost(record);
      return {record,inserted,revision,reused:false,
        economics:{mode:"evaluated",wallNs:observed.wallNs,cpuNs:observed.cpuNs,evidenceBytes:observed.evidenceBytes,
          ...(stored?{receipt:stored.id}:{}),storedCostReceipts:localCostReceipts??0},
        ...(!active(record.id)?{disposition:disposition(record.id)}:{}),
        ...(!active(ex.id)?{experimentDisposition:disposition(ex.id)}:{})};
    });
    if(!fresh)inFlight.set(key,work);
    try{return await work;}finally{if(inFlight.get(key)===work)inFlight.delete(key);}
  }
  // The agenda is a projection of the same journal, invalidated only by
  // newly committed records. A repeated guide query never rebuilds it.
  let agendaRevision=-1,agendaItems=[],qualityFindings=[],intentIssues=new Map();
  function communityItems({refreshStore=true}={}){
    if(refreshStore)refresh();
    if(agendaRevision!==head.revision){
      const evaluator=evaluatorIdentity();
      const assessment=buildCommunityAssessment((function*(){for(const r of index.values())if(activeSummary(r.summary))yield r.summary;})(),evaluator,
        {hasInactiveEvidence:key=>forgottenEvidence.get(key)?.has(evaluator)||(byExperiment.get(key)?.get("evidence")??[]).some(s=>s.evaluator===evaluator&&!active(s.id))});
      agendaItems=assessment.items;qualityFindings=assessment.findings;intentIssues=new Map();
      for(const finding of qualityFindings){
        const subjects=finding.kind==="parallel-goals"?finding.intents:
          ["inactive-support","historical-support","disputed-support","unsupported-decision"].includes(finding.kind)?[finding.subject]:[];
        for(const key of subjects){
          if(!intentIssues.has(key))intentIssues.set(key,[]);
          intentIssues.get(key).push({id:finding.id,kind:finding.kind});
        }
      }
      agendaRevision=head.revision;
    }
    return agendaItems;
  }
  function agenda(input={}){
    const items=communityItems(),evaluator=evaluatorIdentity();
    const result=selectCommunityAgenda(items,evaluator,head.revision,input);
    if(!input.economics)return result;
    const selected=items.filter(w=>(input.areas===undefined||w.areas.some(a=>input.areas.includes(a)))&&
      (input.actions===undefined||input.actions.includes(w.action)));
    return {...result,economics:verificationPortfolio(selected,input.economics,verificationCosts,evaluator)};
  }
  function quality(input={}){
    communityItems();
    const result=selectKnowledgeQuality(qualityFindings,evaluatorIdentity(),head.revision,input);
    if(!input.evaluatorScope)return result;
    return {...result,evaluatorScope:evaluatorScope()};
  }
  async function advance(input={}){
    const {work,areas,economics}=z.strictObject(advanceFields).parse(input);
    const pending=communityItems().filter(w=>areas===undefined||w.areas.some(a=>areas.includes(a)));
    const selected=work===undefined?undefined:pending.find(w=>w.id===work);
    if(work&&!selected)return {status:"not-pending",work,revision:head.revision};
    if(selected&&!selected.automatic)return {status:"agent-research",work:structuredClone(selected),revision:head.revision};
    const plan=!selected&&economics?verificationPortfolio(pending,economics,verificationCosts,evaluatorIdentity()):undefined;
    const choices=plan?[...plan.selected,...(plan.exploration?[plan.exploration]:[])]:undefined;
    const candidates=selected?[selected]:choices?choices.map(key=>pending.find(w=>w.id===key)):pending.filter(w=>w.automatic);
    let busy=0,resolved=0;
    for(const candidate of candidates){
      // A second process may already own the exact semantic work. A
      // nonblocking claim lets this caller advance a different gap.
      const claimed=await coordinator.tryExclusive("batch",["evolution-agenda",candidate.id],async()=>{
        const current=communityItems().find(w=>w.id===candidate.id);
        if(!current)return {status:"resolved-by-peer",work:candidate.id,revision:head.revision};
        const result=await verify(current.experiment);
        return {status:"verified",work:current.id,experiment:current.experiment,proposal:current.proposal,
          evidence:result.record.id,verdict:result.record.body.report.verdict,reusedEvidence:result.reused,
          economics:result.economics,revision:result.revision};
      });
      if(!claimed.ran){busy++;continue;}
      if(!work&&claimed.value.status==="resolved-by-peer"){resolved++;continue;}
      return {...claimed.value,...(plan?{plan}:{}),...(busy?{busySkipped:busy}:{}),...(resolved?{resolvedByPeers:resolved}:{})};
    }
    const next=communityItems().find(w=>!w.automatic&&(areas===undefined||w.areas.some(a=>areas.includes(a))));
    return {status:busy?"busy":resolved?"resolved-by-peer":plan&&pending.some(w=>w.automatic)?"not-selected-by-economics":"no-automatic-work",revision:head.revision,
      ...(plan?{plan}:{}),
      ...(work?{work}:{}),...(busy?{busy}:{}),...(resolved?{resolvedByPeers:resolved}:{}),...(next?{next:structuredClone(next)}:{})};
  }
  async function sync(input){
    const {syncFields,pullEvolution}=await import("./evolution-exchange.mjs");
    const {peer,mirror,scope="research"}=z.strictObject(syncFields).parse(input);
    // Serialize pulls from the same source in a shared local journal.
    // Other peers may still progress concurrently; the journal deduplicates.
    return coordinator.exclusive("batch",["evolution-peer-sync",peer,mirror??null,scope],async()=>{
      refresh();
      const stored=function*(){
        if(scope==="knowledge"){yield* learned;return;}
        for(const [key,v] of index)if(portableEvolutionKind(v.summary.kind))yield key;
      };
      const withForgotten=function*(){
        yield* stored();for(const item of forgotten.values())if(exchangeEvolutionKind(item.kind,scope))yield item.id;
      };
      let knowledge;
      if(scope==="knowledge")knowledge=mirror!==undefined?
        knowledgeMirrorInventory??=createEvolutionInventory(stored()):
        knowledgeInventory??=createEvolutionInventory(withForgotten());
      else knowledge=mirror!==undefined?mirrorInventory??=createEvolutionInventory(stored()):
        portableInventory??=createEvolutionInventory(withForgotten());
      const result=await pullEvolution({peer,mirror,knowledge,scope,read:key=>required(key),
        importBundle,coveredRoots:scope==="knowledge"?coveredKnowledgeRoots:coveredPeerRoots});
      refresh();
      return {...result,revision:head.revision};
    });
  }
  async function seedCatalog(directory){
    const bundle=readEvolutionCatalog(directory);
    const key=hashObject(bundle.records.map(r=>r.id));
    return coordinator.exclusive("batch",["evolution-community-catalog",key,evaluatorIdentity()],()=>importBundle(bundle));
  }
  function exportBundle(proposalId){
    const root=required(proposalId);
    if(root.kind==="learned")return {schema:bundleSchema,records:[root]};
    if(root.kind==="intent"){
      const selected=new Set(),todo=[root.id],batches=new Map();
      while(todo.length){
        const key=todo.pop();if(selected.has(key))continue;selected.add(key);
        for(const [dep] of references(read(key,batches)))todo.push(dep);
      }
      return {schema:bundleSchema,records:ordered([...selected].map(key=>read(key,batches)))};
    }
    if(root.kind!=="proposal")fail("expected a proposal, intent or learned record");
    const selected=new Set([proposalId]),experiments=new Set();
    for(const key of byKind.get("link")){
      const s=index.get(key).summary;
      if(s.proposal===proposalId){selected.add(key);experiments.add(s.experiment);}
    }
    for(const key of byKind.get("observation")){
      const s=index.get(key).summary;
      if(s.proposal===proposalId){selected.add(key);if(s.experiment)experiments.add(s.experiment);}
    }
    for(const key of experiments){
      selected.add(key);const r=read(key);
      selected.add(r.body.baseline);selected.add(r.body.candidate);
    }
    for(const key of byKind.get("evidence"))if(experiments.has(index.get(key).summary.experiment))selected.add(key);
    const batches=new Map();
    return {schema:bundleSchema,records:ordered([...selected].map(key=>read(key,batches)))};
  }
  function publishKnowledge(input){
    const {directory,records}=z.strictObject(knowledgePublicationFields).parse(input);
    refresh();
    const selected=records===undefined?[...byKind.get("learned")]:[...new Set(records)];
    const bundle={schema:bundleSchema,records:[]},batches=new Map();
    for(const key of selected){
      const item=index.get(key);
      if(item?.summary.kind!=="learned"){
        if(forgotten.get(key)?.kind==="learned")continue;
        fail("expected learned record "+key);
      }
      if(active(key))bundle.records.push(read(key,batches));
    }
    const result=writeEvolutionCatalog(directory,bundle);
    return {...result,selected:bundle.records.length,revision:head.revision};
  }
  async function importBundle(input,{recall=[]}={}){
    let records=ordered(bundleShape.parse(input).records.map(validate));
    // Local observations are derived from this runtime, not accepted as
    // self-reported instrumentation from a portable research bundle.
    if(records.some(r=>!portableEvolutionKind(r.kind)))fail("local research signals are not portable evidence records");
    refresh();
    const requested=new Set(z.array(id).parse(recall)),available=new Set(records.map(r=>r.id));
    for(const key of requested)if(!available.has(key))fail("recall requires the original record "+key);
    const selected=withoutForgotten(records,requested);records=selected.accepted;
    if([...requested].some(key=>selected.omitted.has(key)))fail("recalled knowledge requires a complete surviving dependency graph");
    const incoming=new Map(),checks=new Map(),reproductions=[],batches=new Map(),costs=[];
    let knowledgeChecked=0;
    const get=key=>incoming.get(key)??read(key,batches);
    for(const r of records){
      const old=get(r.id);
      if(old&&!equal(old,r))fail("conflicting record "+r.id);
      if(!old)validateReferences(r,get);
      if(!old&&r.kind==="learned"){
        // A portable rule is its own mathematical claim. It has no source
        // experiment dependencies and no trusted publisher or evaluator.
        if(!await certifyLearned(r.body))fail("learned transformation did not reproduce "+r.id);
        knowledgeChecked++;
      }
      if(r.kind==="evidence"){
        let local=checks.get(r.body.experiment)??currentEvidence(r.body.experiment,{includeInconclusive:true});
        if(old&&local)continue;
        if(!local){
          const measured=await derive(get(r.body.experiment),get);
          local=measured.record;checks.set(r.body.experiment,local);costs.push(measured.timing);
        }
        const matched=equal(local.body.report,r.body.report);
        if(!matched&&r.body.evaluator===local.body.evaluator)fail("native evidence did not reproduce "+r.id);
        // A historical engine may emit different code or discover new proofs.
        // Preserve its report as provenance, never as current verification.
        reproductions.push({source:r.id,local:local.id,matched,sourceVerdict:r.body.report.verdict,
          localVerdict:local.body.report.verdict});
      }
      incoming.set(r.id,r);
    }
    // The current evaluator's receipt is always derived locally. Historical
    // reports are distinguishable by evaluator identity, even after export.
    const all=new Map(records.map(r=>[r.id,r]));
    for(const local of checks.values())all.set(local.id,local);
    for(const cost of costs)all.set(cost.id,cost);
    const result=append([...all.values()],{skipForgotten:true,recall:requested}),skipped=selected.omitted.size+(result.skippedForgotten??0);
    return {...result,reproductions,...(knowledgeChecked?{knowledgeChecked}:{}),...(skipped?{skippedForgotten:skipped}:{})};
  }
  function experimentRecords(proposalId,baseline,candidate,goals){
    const a=programRecord(baseline),b=programRecord(candidate);
    const g=normalizedGoals(assertProgram(a),goals);
    const record=make("experiment",{baseline:a.id,candidate:b.id,...(g?{goals:g}:{})});
    const association=make("link",{proposal:proposalId,experiment:record.id});
    return {record,association,records:[a,b,record,association]};
  }
  async function contribute(input){
    const {proposal:selection,baseline,candidate,goals}=z.strictObject(contributionFields).parse(input);
    if((baseline===undefined)!==(candidate===undefined)||goals!==undefined&&baseline===undefined)
      fail("contribution requires both baseline and candidate, or neither");
    const proposalRecord=typeof selection==="string"?required(selection,"proposal"):make("proposal",selection);
    if(baseline===undefined)return {proposal:proposalRecord.id,status:"hypothesis",...append([proposalRecord]),...(!active(proposalRecord.id)?{proposalDisposition:disposition(proposalRecord.id)}:{})};
    const ex=experimentRecords(proposalRecord.id,baseline,candidate,goals);
    const saved=append([proposalRecord,...ex.records]);
    const verified=await verify(ex.record.id);
    return {proposal:proposalRecord.id,experiment:ex.record.id,association:ex.association.id,
      evidence:verified.record.id,status:verified.record.body.report.verdict,
      metrics:verified.record.body.report.metrics,revision:verified.revision,
      inserted:saved.inserted+verified.inserted,reusedEvidence:verified.reused,
      ...(!active(proposalRecord.id)?{proposalDisposition:disposition(proposalRecord.id)}:{}),
      ...(verified.disposition?{evidenceDisposition:verified.disposition}:{}),...(verified.experimentDisposition?{experimentDisposition:verified.experimentDisposition}:{})};
  }
  function observe(input){const record=make("observation",input);return {record,...append([record]),...(!active(record.id)?{disposition:disposition(record.id)}:{})};}
  function recordIntent(input){
    const {program:source,goals,...details}=z.strictObject(intentFields).parse(input);
    const program=programRecord(source);
    const task=goals===undefined?undefined:compileNativeTask(assertProgram(program),goals);
    const record=make("intent",{...details,program:program.id,...(task?{task}:{})});
    return {record,...append([program,record]),...(!active(record.id)?{disposition:disposition(record.id)}:{})};
  }
  function intentSelected(key){
    const successors=intentSuccessors.get(key);
    if(!successors?.size&&!suppressed.has(key))return true;
    const last=reviews.get(key);
    if(last?.state!=="active")return false;
    const order=index.get(last.id).ordinal;
    if(suppressed.has(key)&&order<=suppressionOrdinal)return false;
    for(const successor of successors??[])if(index.get(successor).ordinal>=order)return false;
    return true;
  }
  function retentionPlan(){
    const expected=head,batches=new Map(),records=[...index.keys()].map(key=>read(key,batches));
    if(head!==expected||records.some(r=>!r))return undefined;
    const byId=new Map(records.map(r=>[r.id,r])),discarded=new Set(records.filter(r=>disposition(r.id)==="discarded").map(r=>r.id));
    const candidates=new Set(discarded);
    for(const r of records){
      const b=r.body;
      if(r.kind==="review"&&discarded.has(b.target)||
        ["link","friction"].includes(r.kind)&&discarded.has(b.proposal)||
        ["link","evidence","observation"].includes(r.kind)&&discarded.has(b.experiment)||
        isVerificationTiming(r)&&(discarded.has(b.experiment)||discarded.has(b.evidence)))candidates.add(r.id);
    }
    // A program object is collectible only if it was retained by a
    // collectible record and no surviving knowledge requires it.
    for(const key of [...candidates])for(const [dep,kind] of references(byId.get(key)))
      if(kind==="program")candidates.add(dep);
    const retained=new Set(),todo=records.filter(r=>!candidates.has(r.id)).map(r=>r.id);
    function close(){
      while(todo.length){
        const key=todo.pop();if(retained.has(key))continue;
        const r=byId.get(key);if(!r)fail("retention plan missing dependency "+key);
        retained.add(key);
        for(const [dep] of references(r))if(!retained.has(dep))todo.push(dep);
      }
    }
    close();
    // Local cost receipts are subordinate to surviving evidence. They
    // never retain a discarded proof by themselves.
    for(const r of records)if(isVerificationTiming(r)&&retained.has(r.body.evidence))todo.push(r.id);
    close();
    // An explicitly discarded record may still be referenced by live
    // knowledge. Keep its disposition and review chain while it is needed.
    for(const r of records)if(r.kind==="review"&&retained.has(r.body.target))todo.push(r.id);
    close();
    const remaining=records.filter(r=>retained.has(r.id)),removed=records.filter(r=>!retained.has(r.id));
    const marks=new Map(forgotten);
    for(const r of removed)if(discarded.has(r.id)){
      const {kind,id}=r, b=r.body;
      marks.set(id,{id,kind,...(kind==="evidence"?{experiment:b.experiment,evaluator:b.evaluator}:{})});
    }
    const snapshot=retentionShape.parse({schema:retentionSchema,records:remaining,
      forgotten:[...marks.values()].sort((a,b)=>a.id.localeCompare(b.id)),
      suppressed:remaining.filter(r=>r.kind==="intent"&&!intentSelected(r.id)).map(r=>r.id).sort()});
    return {snapshot,removed:removed.length,discarded:removed.filter(r=>discarded.has(r.id)).length,
      retained:remaining.length,referencedDiscarded:[...discarded].filter(key=>retained.has(key)).sort(),
      forgotten:marks.size};
  }
  function retentionStorage(){
    const commits=journal.storage(head.revision),checkpoints=journal.checkpointStorage();
    return {...commits,checkpointFiles:checkpoints.files,
      storedBytes:commits.storedBytes+checkpoints.storedBytes,allocatedBytes:commits.allocatedBytes+checkpoints.allocatedBytes};
  }
  function retainKnowledge(input={}){
    const {apply=false}=z.strictObject(retentionFields).parse(input);
    for(let attempt=0;attempt<16;attempt++){
      refresh();
      const expected=head,plan=retentionPlan();
      if(!plan||head!==expected)continue;
      const {snapshot,...counts}=plan,before=retentionStorage();
      if(!apply)return {status:"planned",revision:head.revision,...counts,before};
      if(!plan.removed){
        // Resume maintenance if a crash occurred after the replacement
        // commit or checkpoint but before physical retirement.
        const retired=retentionHead?journal.retirePrefix(retentionHead):undefined;
        return {status:retired?.removed?"reclaimed":"unchanged",revision:head.revision,...counts,
          ...(retired?{retired}:{}),before,after:retentionStorage()};
      }
      let entry;
      try{entry=journal.append(expected,snapshot);}
      catch(error){if(error instanceof NativeJournalConflict)continue;throw error;}
      indexBatch(entry);
      const retired=journal.retirePrefix(retentionHead),after=retentionStorage();
      return {status:"reclaimed",revision:head.revision,...counts,retired,before,after};
    }
    fail("concurrent retention requires retry");
  }
  function reviewKnowledge(input){
    const details=z.strictObject(knowledgeReviewFields).parse(input);
    const target=required(details.target),targetKind=reviewable.parse(target.kind),prior=reviews.get(target.id);
    if(prior&&prior.state===details.state&&prior.reason===details.reason&&prior.contributor===details.contributor&&
      (targetKind!=="intent"||details.state!=="active"||intentSelected(target.id)))
      return {record:read(prior.id),inserted:0,reused:1,revision:head.revision,disposition:prior.state};
    const record=make("review",{...details,targetKind,...(prior?{previous:prior.id}:{})});
    return {record,...append([record]),disposition:details.state};
  }
  // Canonical function objects are independent of v0/v1 wire encoding.
  // Include every transitive declaration, not just the return expression.
  function closureIndex(program){
    const functions=new Map(program.functions.map(f=>[f.name,f])),hashes=new Map();
    function visit(name){
      if(hashes.has(name))return hashes.get(name);
      const fn=functions.get(name);if(!fn)return undefined;
      const hash=hashObject(["gs-code/intent-declaration-closure-v1",nativeFunctionObject(fn,{graph:true}),
        nativeDependencies(fn).sort().map(dep=>[dep,visit(dep)])]);
      hashes.set(name,hash);return hash;
    }
    return {visit};
  }
  function intentContext(input){
    const {component,semanticHash:requestedHash,program:currentInput,functionName,includeHistory=false,includeInactive=false,offset=0,limit=32}=
      z.strictObject(intentContextFields).parse(input);
    const current=currentInput===undefined?undefined:typedProgram(currentInput);
    if(current&&requestedHash&&current.semanticHash!==requestedHash)fail("intent context program identity mismatch");
    const semanticHash=current?.semanticHash??requestedHash,currentIndex=current&&closureIndex(current);
    refresh();
    const rows=[],origins=new Map();
    for(const key of intentsByComponent.get(component)??[]){
      const s=index.get(key).summary,state=disposition(key);
      if(!includeInactive&&state!=="active")continue;
      if(functionName!==undefined&&s.functionName!==undefined&&s.functionName!==functionName)continue;
      const programHash=index.get(s.program).summary.semanticHash;
      let applicability=semanticHash===undefined?"unresolved":programHash===semanticHash?"exact":"historical",scope;
      if(applicability==="historical"&&currentIndex&&s.functionName!==undefined){
        let origin=origins.get(s.program);
        if(!origin){origin=closureIndex(assertProgram(read(s.program)));origins.set(s.program,origin);}
        const roots=[...new Set([s.functionName,...(s.task?.goals??[]).map(g=>g.function)])].sort();
        const changed=roots.filter(name=>origin.visit(name)!==currentIndex.visit(name));
        if(!changed.length)applicability="scope-preserved";
        scope={roots,changed,method:"canonical-transitive-declaration-identity"};
      }
      const successors=[...(intentSuccessors.get(key)??[])].sort();
      const selected=intentSelected(key);
      if(!includeHistory&&(applicability==="historical"||!selected))continue;
      rows.push({...s,semanticHash:programHash,applicability,disposition:state,selection:selected?"selected":"superseded",history:successors.length||suppressed.has(key)?"superseded":"head",successors,
        ...(scope?{scope}:{}),...(reviews.has(key)?{review:reviews.get(key).id}:{})});
    }
    const rank=r=>Number(r.disposition!=="active")*8+Number(r.applicability==="historical")*4+Number(r.selection==="superseded")*2+Number(r.applicability==="scope-preserved");
    rows.sort((a,b)=>rank(a)-rank(b)||a.id.localeCompare(b.id));
    if(rows.length)communityItems({refreshStore:false});
    const items=rows.slice(offset,offset+limit).map(r=>{
      const live=r.evidence.filter(ref=>activeSummary(index.get(ref.id).summary)),issues=intentIssues.get(r.id)??[];
      const reviewNeeded=live.length!==r.evidence.length||issues.some(x=>x.kind==="disputed-support"||x.kind==="historical-support");
      return {...r,interpretation:"advisory",
        ...(reviewNeeded?{support:"review-needed",inactiveEvidence:r.evidence.length-live.length}:{}),
        ...(issues.length?{quality:structuredClone(issues.slice(0,8)),qualityCount:issues.length}:{}),
        evidence:(includeInactive?r.evidence:live).map(ref=>{
          const s=index.get(ref.id).summary;
          return {...ref,disposition:disposition(s.id),applicability:"original-record",...(s.experiment&&!active(s.experiment)?{experimentDisposition:disposition(s.experiment)}:{}),
            ...(s.kind==="evidence"?{verdict:s.verdict,verification:s.evaluator===evaluatorIdentity()?"current-evaluator":"historical-report"}:
              s.kind==="observation"?{outcome:s.outcome,verification:"reported-measurement"}:{verification:"hypothesis"})};
        })};
    });
    return {schema:"gs-code/intent-context-v1",component,...(semanticHash?{semanticHash}:{}),
      total:rows.length,offset,remaining:Math.max(0,rows.length-offset-items.length),items,revision:head.revision,
      scope:"Exact or preserved declaration identity is applicability, not correctness or authority. Rationale is advisory. Typed goals keep their original baseline; linked evidence retains its original scope. Local review changes the working view, not executable permissions."};
  }
  async function trial(input){
    const {proposal,signal,experiment,intent:intentId,baseline,goals,strategies}=z.strictObject(trialFields).parse(input);
    if((proposal===undefined)===(signal===undefined))fail("supply exactly one proposal or repair signal");
    if([experiment,intentId,baseline].filter(x=>x!==undefined).length!==1||baseline===undefined&&goals!==undefined)
      fail("supply an existing task experiment, executable intent, or a baseline with typed goals");
    let program,definition;
    if(experiment!==undefined){
      const record=required(experiment,"experiment");
      program=assertProgram(required(record.body.baseline,"program"));
      definition=record.body.goals;
    }else if(intentId!==undefined){
      const record=required(intentId,"intent");
      program=assertProgram(required(record.body.program,"program"));
      definition=record.body.task?.goals;
    }else{program=typedProgram(baseline);definition=goals;}
    if(!definition?.length)fail("repair trial requires a mathematical task");
    const task=compileNativeTask(program,definition),source=signal===undefined?undefined:required(signal,"friction");
    const result=await runRepairTrial({store:{contribute,observe},program,task,proposal:source?.body.proposal??proposal,
      signal:source,strategies,evaluator:evaluatorIdentity()});
    return intentId===undefined?result:{...result,intent:intentId,...(!active(intentId)?{intentDisposition:disposition(intentId)}:{})};
  }
  return Object.freeze({
    propose(input){const record=make("proposal",input);return {record,...append([record]),...(!active(record.id)?{disposition:disposition(record.id)}:{})};},
    experiment({proposal:proposalId,baseline,candidate,goals}){
      required(proposalId,"proposal");
      const ex=experimentRecords(proposalId,baseline,candidate,goals);
      return {record:ex.record,association:ex.association.id,...append(ex.records)};
    },
    contribute,trial,observe,recordIntent,intentContext,reviewKnowledge,retainKnowledge,agenda,quality,advance,seedCatalog,sync,publishKnowledge,repairCandidates,learnAccepted,optimizationRules,arithmeticFeedback,machineFeedback,tuneMachine,tuneArithmetic,tuneArithmeticPortfolio,
    resourceStats(){return {coordination:coordinator.stats(),...(resources===false?{}:{resources:resources.stats()})};},
    recordFriction(input){
      const event=frictionEvent.parse(input),proposal=make("proposal",researchDescription(event.code).proposal);
      const record=make("friction",{...event,proposal:proposal.id,evaluator:evaluatorIdentity()});
      const key=frictionIdentity(record.body);
      const result=append([proposal,record],{frictionKey:key,skipForgotten:true});
      if(result.skippedForgotten)return {...result,status:"forgotten"};
      // First observation wins atomically, even when a peer records the
      // same case with different work counters. Retain the existing fact.
      return {record:read(frictionCases.get(key)),proposal:proposal.id,...result};
    },
    research(input={}){
      refresh();
      const records=(function*(){for(const id of byKind.get("friction"))if(active(index.get(id).summary.proposal))yield {id,body:index.get(id).summary};})();
      return {...summarizeResearch(records,evaluatorIdentity(),input),revision:head.revision};
    },
    get:key=>required(key),find:list,verify,exportBundle,importBundle,
    related(input){refresh();return {...analysis.related(input),revision:head.revision};},
    compare(input){refresh();return {...analysis.compare(input),revision:head.revision};}
  });
}
// Public Git catalogs are record files, not growing replicated bundles. Merge
// independently authored contributions by content ID and replay before trust.
export function readEvolutionCatalog(directory){
  const records=readdirSync(directory,{withFileTypes:true}).filter(e=>e.name.endsWith(".json")).map(e=>{
    if(!e.isFile()||!/^[a-f0-9]{64}\.json$/.test(e.name))fail("invalid catalog record path "+e.name);
    const record=validate(JSON.parse(readFileSync(path.join(directory,e.name),"utf8")));
    if(e.name!==record.id+".json")fail("catalog filename does not match record identity");
    if(!portableEvolutionKind(record.kind))fail("local research signals are not portable evidence records");
    return record;
  });
  return {schema:bundleSchema,records:ordered(records)};
}
export function writeEvolutionCatalog(directory,bundle){
  const records=ordered(bundleShape.parse(bundle).records.map(validate));
  if(records.some(r=>!portableEvolutionKind(r.kind)))fail("local research signals are not portable evidence records");
  directory=path.resolve(directory);
  ensureDirectory(directory);
  let inserted=0;
  for(const record of records){
    const file=path.join(directory,record.id+".json");
    let existing;
    try{existing=readFileSync(file,"utf8");}catch(e){if(e.code!=="ENOENT")throw e;}
    if(existing===undefined&&publishFile(directory,file,record)){inserted++;continue;}
    if(!equal(validate(JSON.parse(existing??readFileSync(file,"utf8"))),record))fail("conflicting catalog record "+record.id);
  }
  return {inserted,reused:records.length-inserted};
}

// Consolidated R5: evolution-economy.mjs & evolution-inventory.mjs
// Local economic observations are not portable mathematical evidence.
// One cost receipt per exact evidence/runtime context, no write on a cache hit.
const _eeId=z.string().regex(/^[a-f0-9]{64}$/),_eeNat=z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER);
export const verificationTimingSchema="gs-code/verification-timing-v1";
let environment;
export function verificationEnvironment(){
  return environment??=hashObject(["gs-code/verification-environment-v1",hostname(),cpus()[0]?.model??"",
    process.platform,process.arch,process.versions.node,process.versions.v8]);
}
export const verificationCostKey=(evidence,environment=verificationEnvironment())=>
  hashObject([verificationTimingSchema,evidence,environment]);
export const verificationTimingBody=z.strictObject({schema:z.literal(verificationTimingSchema),
  key:_eeId,environment:_eeId,evaluator:_eeId,experiment:_eeId,evidence:_eeId,wallNs:_eeNat,cpuNs:_eeNat,evidenceBytes:_eeNat})
  .refine(b=>b.key===verificationCostKey(b.evidence,b.environment),"Inconsistent verification cost context");
export const isVerificationTiming=r=>r.kind==="timing"&&r.body.schema===verificationTimingSchema;
export const evidenceBytes=record=>Buffer.byteLength(JSON.stringify(canonical(record)));
export function verificationMeasurement(record,wallNs,cpuNs){
  const environment=verificationEnvironment();
  return verificationTimingBody.parse({schema:verificationTimingSchema,key:verificationCostKey(record.id,environment),
    environment,evaluator:record.body.evaluator,experiment:record.body.experiment,evidence:record.id,
    wallNs,cpuNs,evidenceBytes:evidenceBytes(record)});
}
export function verificationTimer(){
  const start=process.hrtime.bigint(),cpu=process.cpuUsage();
  return ()=>{const usage=process.cpuUsage(cpu);return {wallNs:Number(process.hrtime.bigint()-start),
    cpuNs:(usage.user+usage.system)*1000};};
}
export const economicRequest=z.strictObject({budgetMs:_eeNat,valuePerCaseMs:_eeNat,exploreUnmeasured:z.boolean().optional()});
export function verificationPortfolio(items,request,observations,evaluator){
  const {budgetMs,valuePerCaseMs,exploreUnmeasured=true}=economicRequest.parse(request),
    budget=BigInt(budgetMs)*1000000n,value=BigInt(valuePerCaseMs)*1000000n,environment=verificationEnvironment(),
    candidates=[],unknown=[],rows=[];
  for(const work of items){
    if(!work.automatic)continue;
    const samples=observations(work.experiment).filter(r=>r.environment===environment);
    if(!samples.length){unknown.push(work.id);continue;}
    // Exact experiment on this host; an older evaluator is explicitly a
    // forecast, not a current measured runtime or a guarantee.
    const cost=BigInt(samples.reduce((max,r)=>Math.max(max,r.wallNs),1)),cases=Math.max(1,work.localCases);
    const benefit=value*BigInt(cases);
    candidates.push({key:work.id,cost,benefit});
    rows.push({work:work.id,experiment:work.experiment,caseCount:cases,estimatedCostNs:String(cost),
      assignedBenefitNs:String(benefit),samples:samples.length,
      basis:samples.some(r=>r.evaluator===evaluator)?"same-evaluator":"historical-evaluator"});
  }
  const selected=selectOptimizationPortfolio(candidates,budget);
  return {schema:"gs-code/verification-economy-v1",budgetMs,valuePerCaseMs,method:selected.method,
    selected:selected.selected,estimatedCostNs:String(selected.cost),estimatedNetNs:String(selected.net),
    measuredCandidates:rows,unmeasured:unknown,
    ...(exploreUnmeasured&&budget>0n&&!selected.selected.length&&unknown.length?{exploration:unknown[0]}:{}),
    scope:"Soft wall-time forecast for exact experiments from local measurements. Case value is supplied by the caller, not inferred truth or correctness. Unmeasured candidates remain eligible for explicit work or exploration; a running verification may exceed its estimate."};
}

// Canonical radix Merkle set. Persistent path copying keeps a published
// root stable while later records are added; unchanged nodes share hashes.
export const inventorySchema="gs-code/evolution-inventory-v1";
const _eiWidth=64,leafSize=32,hex="0123456789abcdef";
const validId=x=>typeof x==="string"&&/^[0-9a-f]{64}$/.test(x);
const validPrefix=x=>typeof x==="string"&&/^[0-9a-f]{0,64}$/.test(x);
const digest=(prefix,kind,data)=>hashObject([inventorySchema,prefix,kind,data]);
function leaf(prefix,ids){
  const keys=[...ids].sort();
  return {prefix,count:keys.length,hash:digest(prefix,"leaf",keys),ids:keys};
}
function branch(prefix,children){
  return {prefix,count:children.reduce((n,c)=>n+c.count,0),
    hash:digest(prefix,"branch",children.map(c=>[c.prefix,c.count,c.hash])),children};
}
const header=({prefix,count,hash})=>({prefix,count,hash});
function build(ids,prefix){
  if(ids.length<=leafSize)return {count:ids.length,ids:new Set(ids)};
  const groups=new Map();
  for(const id of ids){
    const k=id[prefix.length];
    if(!groups.has(k))groups.set(k,[]);
    groups.get(k).push(id);
  }
  return {count:ids.length,children:new Map([...groups].map(([k,keys])=>[k,build(keys,prefix+k)]))};
}
function insert(node,id,prefix){
  if(!node.children){
    if(node.ids.has(id))return node;
    return build([...node.ids,id],prefix);
  }
  const k=id[prefix.length],old=node.children.get(k),child=old?insert(old,id,prefix+k):build([id],prefix+k);
  if(old===child)return node;
  const children=new Map(node.children);children.set(k,child);
  return {count:node.count+1,children};
}
function describe(node,prefix){
  if(node.cached)return node.cached;
  if(!node.children)return node.cached=leaf(prefix,node.ids);
  const children=[];
  for(const k of hex){
    const child=node.children.get(k);
    if(child)children.push(header(describe(child,prefix+k)));
  }
  return node.cached=branch(prefix,children);
}
function locate(root,prefix){
  if(!validPrefix(prefix))throw new Error("Invalid evolution inventory prefix");
  let n=root,p="";
  for(const digit of prefix){
    if(!n.children)return leaf(prefix,[...n.ids].filter(id=>id.startsWith(prefix)));
    n=n.children.get(digit);p+=digit;
    if(!n)return leaf(prefix,[]);
  }
  return describe(n,p);
}
function contains(root,id){
  if(!validId(id))return false;
  let n=root,i=0;
  while(n.children){n=n.children.get(id[i++]);if(!n)return false;}
  return n.ids.has(id);
}
function snapshot(root){
  return Object.freeze({has:id=>contains(root,id),node:(prefix="")=>structuredClone(locate(root,prefix)),
    summary:(prefix="")=>header(locate(root,prefix)),size:root.count});
}
export function createEvolutionInventory(ids=[]){
  const keys=[...new Set(ids)];
  if(!keys.every(validId))throw new Error("Invalid evolution inventory identity");
  let root=build(keys,"");
  return Object.freeze({
    add(id){
      if(!validId(id))throw new Error("Invalid evolution inventory identity");
      const next=insert(root,id,"");
      if(next===root)return false;
      root=next;return true;
    },
    has:id=>contains(root,id),node:(prefix="")=>structuredClone(locate(root,prefix)),
    summary:(prefix="")=>header(locate(root,prefix)),
    snapshot:()=>snapshot(root),get size(){return root.count;}
  });
}
export function verifyInventorySummary(value,expected={}){
  const fail=()=>{throw new Error("Invalid evolution inventory summary");};
  if(!value||typeof value!=="object"||Array.isArray(value)||
     Object.keys(value).sort().join(",")!=="count,hash,prefix"||!validPrefix(value.prefix)||
     !validId(value.hash)||!Number.isSafeInteger(value.count)||value.count<0)fail();
  const {prefix,count,hash}=value;
  if(expected.prefix!==undefined&&prefix!==expected.prefix||
     expected.count!==undefined&&count!==expected.count||
     expected.hash!==undefined&&hash!==expected.hash)fail();
  return {prefix,count,hash};
}
// Each child commits to the prefix, count and hash. Only validated leaf
// identities are requested; a received descriptor cannot name arbitrary paths.
export function verifyInventoryNode(value,expected={}){
  const fail=()=>{throw new Error("Invalid evolution inventory node");};
  if(!value||typeof value!=="object")fail();
  const {prefix,count,hash}=verifyInventorySummary(header(value),expected);
  let actual;
  if(Array.isArray(value.ids)){
    if(Object.keys(value).sort().join(",")!=="count,hash,ids,prefix"||
       count!==value.ids.length||count>leafSize)fail();
    let previous="";
    for(const id of value.ids){
      if(!validId(id)||!id.startsWith(prefix)||id<=previous)fail();
      previous=id;
    }
    actual=leaf(prefix,value.ids);
  }else if(Array.isArray(value.children)){
    if(Object.keys(value).sort().join(",")!=="children,count,hash,prefix"||
       count<=leafSize||prefix.length>=_eiWidth||value.children.length<1||value.children.length>16)fail();
    let previous="";
    for(const c of value.children){
      verifyInventorySummary(c);
      if(!c.prefix.startsWith(prefix)||c.prefix.length!==prefix.length+1||
        c.prefix<=previous||c.count<1)fail();
      previous=c.prefix;
    }
    actual=branch(prefix,value.children);
  }else fail();
  if(actual.hash!==hash||actual.count!==count)fail();
  return actual;
}
export function inventoryIdentity(value){
  if(!validId(value))throw new Error("Invalid evolution content identity");
  return value;
}


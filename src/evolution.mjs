import path from "node:path";
import net from "node:net";
import { nativeFunctionTotal, nativeNodeIdentity, compileNative, validateNativeProgram, nativeDependencies, nativeExactGoalResults, nativeIntegerResultBound } from "./native-language.mjs";
import { isNativeInvocation, isNativeType, nativeRecordFields } from "./native-values.mjs";
import { decodeNativeExpressionGraph, encodeNativeExpressionGraph, mapNativeExpressionGraph, nativeExpressionGraphHash, shareNativeExpressionRoots, shareEncodedNativeExpressionGraph, verifyNativeExpressionGraphHash, nativeExpressionObjectHash, nativeExpressionTransport, nativeExpressionGraphStats, nativeExpressionReferenceStats, evaluateNativeGraph, unpackNativeExpressionGraph } from "./native-expression-graph.mjs";
import { createNativeVerifier, verifyNativeRelationCertificate, compileNativeTask, nativeTaskGoalViews, verifyNativeCertificate, reuseEstablishedNativeContracts, interfaceConjuncts, normalizeNativeTotalObservation, semanticInterfaceView } from "./native-proof.mjs";
import { createNativeIntegerBasis, isNativeArithmeticRegion, integerSquareRoot } from "./native-polynomial.mjs";
import { createNativeUtilityQueue, nativeResources, quoteNativeWorkspace, reserveNativeWorkspace } from "./native-resources.mjs";
import { hostname, cpus, availableParallelism, homedir } from "node:os";
import { canonical, hashObject } from "./snapshot.mjs";
import { openNativeJournal, NativeJournalConflict, ensureDirectory, publishFile, nativeObjectPageSize } from "./native-journal.mjs";
import { nativeGraphSchema, exportNativeProgramGraph, nativeFunctionObject, isNativeProgramGraph } from "./native-program-codec.mjs";
import { nativeArithmeticTuningTarget, nativeArithmeticTuningTargets, compileNativeModule } from "./native-codegen.mjs";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { createNativeEditSession } from "./native-edit-session.mjs";
import { machineTimingBody, machineTimingContextFor, benchmarkMachine, applyMachineTimingFeedback, createMachineEconomyIndex } from "./native-machine.mjs";
import { machineFunction } from "./native-machine-domain.mjs";
import { readFileSync, readdirSync, existsSync, statSync, realpathSync } from "node:fs";
import { z } from "./zero-dep-schema.mjs";
import { nativeComputationIndex } from "./native-computation.mjs";
import { createServer } from "node:http";
import { isBuiltin } from "node:module";
import { nativeConstructiveResults } from "./native-constructive.mjs";
import { cachedDataVersionTag } from "node:v8";
import { performance } from "node:perf_hooks";
import { nativeFunctions as costModel } from "../scripts/legacy-archive/generated/native-optimization.mjs";
import { createHash } from "node:crypto";
import { setTimeout as delay } from "node:timers/promises";

// A portable evidence graph for collaborative research. Immutable facts share
// content identities; native experiments are re-derived, not trusted receipts.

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
const envelope=z.strictObject({schema:z.literal(recordSchema),id,kind:z.enum(_r6_2_kinds),body:json});
const bundleShape=z.strictObject({schema:z.literal(bundleSchema),records:z.array(envelope)});
const journalBatchShape=bundleShape.extend({recalled:z.array(id).optional()});
const retentionSchema="gs-code/evolution-retention-v1";
const forgottenIdentity=z.strictObject({id,kind:z.enum(_r6_2_kinds),experiment:id.optional(),evaluator:id.optional()});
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
    const {syncFields,pullEvolution}=await import("./evolution.mjs");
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
const _r13_digest=(prefix,kind,data)=>hashObject([inventorySchema,prefix,kind,data]);
function leaf(prefix,ids){
  const keys=[...ids].sort();
  return {prefix,count:keys.length,hash:_r13_digest(prefix,"leaf",keys),ids:keys};
}
function branch(prefix,children){
  return {prefix,count:children.reduce((n,c)=>n+c.count,0),
    hash:_r13_digest(prefix,"branch",children.map(c=>[c.prefix,c.count,c.hash])),children};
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


// Consolidated R6: evolution-quality.mjs
// Derived evidence quality, not an independent truth store. Compare only
// comparable declared subjects; neither popularity nor recency proves a claim.
const _r6_0_id=z.string().regex(/^[a-f0-9]{64}$/),natural=z.number().int().nonnegative();
const _r6_2_kinds=["semantic-conflict","evaluator-disagreement","historical-evidence","measurement-disagreement",
  "native-metric-disagreement","inactive-support","historical-support","disputed-support","unsupported-decision","parallel-goals"];
export const qualityFields={kinds:z.array(z.enum(kinds)).optional(),subject:id.optional(),
  offset:natural.optional(),limit:natural.optional(),referenceLimit:natural.optional(),evaluatorScope:z.boolean().optional()};
const _r6_0_schema=z.strictObject(qualityFields);
const unique=items=>[...new Set(items)].sort();
export function assessSemanticEvidence(receipts,evaluator){
  const current=receipts.filter(r=>r.evaluator===evaluator),historical=receipts.filter(r=>r.evaluator!==evaluator);
  const conclusive=unique(current.filter(r=>r.verdict!=="inconclusive").map(r=>r.verdict));
  const status=conclusive.length>1?"conflict":conclusive[0]??(current.length?"inconclusive":"missing");
  const divergent=status==="positive"||status==="negative"?
    historical.filter(r=>r.verdict!=="inconclusive"&&r.verdict!==status):[];
  return {status,current,historical,divergent};
}
// Compact scope and direction only. Actual values and reproduction text
// remain in the original observation; no executable command is inferred.
export const nativeMeasurementScope=z.strictObject({kind:z.literal("native-evaluator"),evaluator:id});
export function observationMeasurement(body){
  if(!body.metrics.length||!body.reproduction&&!body.measurementScope)return undefined;
  const scope=body.measurementScope,
    reportedContext=body.reproduction?hashObject(["gs-code/measurement-context-v1",body.context,body.reproduction]):undefined,
    nativeContext=scope?hashObject(["gs-code/native-metric-context-v1",scope]):undefined;
  const metrics=body.metrics.flatMap(m=>{
    const exact=scope&&deterministicMetric(m),context=exact?nativeContext:reportedContext;
    if(!context)return [];
    return [{name:m.name,unit:m.unit,context,direction:m.candidate>m.baseline?"increase":m.candidate<m.baseline?"decrease":"equal",
      ...(exact?{baseline:m.baseline,candidate:m.candidate}:{})}];
  });
  return {...(scope?{scope}:{}),metrics};
}
// Only deterministic metrics of the actual evaluator are eligible for
// exact value adjudication. Do not apply equality to timing observations.
const deterministicMetric=m=>m.name==="emitted-js-size"&&m.unit==="bytes";
export const nativeMetricValues=body=>body.report.metrics.filter(deterministicMetric);
export function nativeMeasurementDisagreements(reports,evidence,evaluator){
  const receipts=new Map(),findings=[];
  for(const r of evidence)if(r.evaluator===evaluator){
    for(const m of r.nativeMetrics??[]){
      const _r6_0_key=hashObject([r.experiment,m.name,m.unit]);
      if(!receipts.has(key))receipts.set(key,[]);
      receipts.get(key).push({id:r.id,baseline:m.baseline,candidate:m.candidate});
    }
  }
  for(const r of reports){
    if(r.measurement?.scope?.evaluator!==evaluator)continue;
    for(const m of r.measurement.metrics){
      if(!deterministicMetric(m))continue;
      const _r6_0_key=hashObject([r.experiment,m.name,m.unit]),known=receipts.get(key)??[];
      if(!known.length||known.some(k=>k.baseline!==known[0].baseline||k.candidate!==known[0].candidate))continue;
      const actual={baseline:known[0].baseline,candidate:known[0].candidate};
      if(m.baseline===actual.baseline&&m.candidate===actual.candidate)continue;
      findings.push({key:hashObject([key,r.id,m.baseline,m.candidate]),observation:r.id,
        name:m.name,unit:m.unit,reported:{baseline:m.baseline,candidate:m.candidate},actual,
        receipts:unique(known.map(k=>k.id))});
    }
  }
  return findings.sort((a,b)=>a.key.localeCompare(b.key));
}
export function measurementDisagreements(reports){
  const groups=new Map();
  for(const report of reports){
    if(!report.measurement)continue;
    for(const m of report.measurement.metrics){
      const _r6_0_key=hashObject(["gs-code/measurement-comparison-v1",m.context,m.name,m.unit]);
      if(!groups.has(key))groups.set(key,{key,context:m.context,name:m.name,unit:m.unit,
        increase:new Set(),decrease:new Set()});
      const group=groups.get(key);
      if(m.direction==="increase"||m.direction==="decrease")group[m.direction].add(report.id);
    }
  }
  return [...groups.values()].filter(g=>g.increase.size&&g.decrease.size)
    .sort((a,b)=>a.key.localeCompare(b.key)).map(g=>{
      const {increase,decrease,...scope}=g;
      return {...scope,increase:unique(increase),decrease:unique(decrease)};
    });
}
export function qualityFinding(kind,subject,records,details={}){
  return {id:hashObject(["gs-code/knowledge-quality-v1",kind,subject,details.key??null]),
    kind,subject,records:unique(records),...details};
}
export function selectKnowledgeQuality(findings,evaluator,revision,input={}){
  const {kinds,subject,offset=0,limit=16,referenceLimit=16}=schema.parse(input);
  const selected=findings.filter(f=>(!kinds||kinds.includes(f.kind))&&
    (!subject||subject===f.subject||f.records.includes(subject)||f.experiments?.includes(subject)||f.intents?.includes(subject)||f.proposals?.includes(subject)));
  const byKind={};
  for(const f of selected)byKind[f.kind]=(byKind[f.kind]??0)+1;
  const items=selected.slice(offset,offset+limit).map(f=>{
    const row={...f};
    for(const _r6_0_key of ["records","experiments","proposals","intents","historical","receipts","increase","decrease","issues"]){
      if(Array.isArray(row[key])&&row[key].length>referenceLimit){
        row[key+"Count"]=row[key].length;row[key]=row[key].slice(0,referenceLimit);
      }
    }
    return structuredClone(row);
  });
  return {schema:"gs-code/knowledge-quality-v1",evaluator,revision,total:selected.length,byKind,offset,
    remaining:Math.max(0,selected.length-offset-items.length),items,
    scope:"Derived review opportunities, not truth scores. Current mathematical receipts, historical receipts, and reported measurements have distinct evidence scopes. Matching declared contexts do not establish identical physical workloads. Parallel goals are alternatives, not proven contradictions. No review disposition or permissions are changed."};
}

// Consolidated R6: evolution-component.mjs
// Portable declaration recipes share the ordinary component codec, native
// proof kernel and evolution journal. Unlike expression recipes, they
// retain named invocation dependencies (e.g. an iterate step function).

export const componentRecipeSchema="gs-code/evolution-component-v1";
const identityOf=r=>hashObject([componentRecipeSchema,r.signature,r.pattern,r.component.identity]);
const rootOf=pattern=>"algorithm:"+hashObject(pattern);

// Ordinary total calls already have a compact closed-expression path.
// Keep declaration recipes for components that need named steps or
// preserve partial-call semantics rather than duplicate existing rules.
const declarationNeeds=new WeakMap();
function needsDeclarations(program,index,entry){
  let cached=declarationNeeds.get(program);
  if(!cached){cached=new Map();declarationNeeds.set(program,cached);}
  if(cached.has(entry))return cached.get(entry);
  const functions=index.functions,seen=new Set(),pending=[entry];
  const vertices=new Set();
  while(pending.length){
    const name=pending.pop();
    if(seen.has(name))continue;
    seen.add(name);
    if(cached.has(name)){
      if(cached.get(name)){cached.set(entry,true);return true;}
      continue;
    }
    const fn=functions.get(name),stack=[fn.body];
    while(stack.length){
      const node=stack.pop();
      if(vertices.has(node))continue;
      vertices.add(node);
      if(isNativeInvocation(node)&&(node.op!=="call"||!nativeFunctionTotal(program,node.callee))){
        cached.set(entry,true);return true;
      }
      if(node.args)stack.push(...node.args);
    }
    pending.push(...nativeDependencies(fn));
  }
  for(const name of seen)cached.set(name,false);
  return false;
}
function forward(fn){
  const body=fn.body;
  return body.op==="call"&&body.args.length===fn.parameters.length&&
    body.args.every((arg,i)=>arg.op==="var"&&arg.name===fn.parameters[i].name)?body.callee:undefined;
}
export function* acceptedComponentAlternatives(before,after,goals){
  const previous=nativeComponentIndex(before),next=nativeComponentIndex(after),byName=new Map();
  for(const goal of goals){
    if(!byName.has(goal.function))byName.set(goal.function,[]);
    byName.get(goal.function).push(goal);
  }
  for(const [name,list] of byName){
    const a=previous.functions.get(name),b=next.functions.get(name);
    if(!a||!b||transitionSignature(a)!==transitionSignature(b))continue;
    const targets=algorithmGoalTransitions(list,a).filter(target=>!target.relative);
    if(!targets.length||!needsDeclarations(after,next,name)||previous.get(name).identity===next.get(name).identity)continue;
    // A previously linked wrapper should not create a new recipe at
    // each acceptance. Try its innermost exact argument forwarder first.
    // If a wider domain is not proved, retain the wrapper as an alternative.
    const entries=[name];
    while(forward(next.functions.get(entries.at(-1)))){
      const child=forward(next.functions.get(entries.at(-1)));
      if(transitionSignature(next.functions.get(child))!==transitionSignature(b))break;
      entries.push(child);
    }
    const components=entries.reverse().map(entry=>exportNativeComponent(after,entry));
    for(const target of targets){
      yield components.map(component=>{
        const recipe={schema:componentRecipeSchema,signature:transitionSignature(a),inputTypes:a.parameters.map(p=>p.type),
          resultType:a.resultType,relative:false,parameters:0,pattern:target.pattern,root:target.root,component};
        return {...recipe,identity:identityOf(recipe)};
      });
    }
  }
}

function decodeRecipe(recipe){
  try{
    if(recipe?.schema!==componentRecipeSchema||recipe.relative!==false||recipe.parameters!==0||
      !Array.isArray(recipe.inputTypes)||recipe.inputTypes.some(t=>!isNativeType(t))||
      !isNativeType(recipe.resultType)||recipe.signature!==hashObject([recipe.inputTypes,recipe.resultType])||
      recipe.root!==rootOf(recipe.pattern)||recipe.identity!==identityOf(recipe))return;
    const program=validateNativeProgram(recipe.component.program);
    const fn=program.functions.find(f=>f.name===recipe.component.entry);
    if(!fn||transitionSignature(fn)!==recipe.signature||
      hashObject(exportNativeComponent(program,fn.name))!==hashObject(recipe.component))return;
    const bindings=new Map(recipe.inputTypes.map((type,i)=>["$"+i,type]));
    if(recipe.pattern?.roots?.length!==1)return;
    const [pattern]=decodeNativeExpressionGraph(recipe.pattern,bindings);
    if(pattern.type!==recipe.resultType||hashObject(encodeNativeExpressionGraph([pattern]))!==hashObject(recipe.pattern))return;
    return {program,fn,pattern};
  }catch{return;}
}
export function validComponentRecipe(recipe){return Boolean(decodeRecipe(recipe));}

export async function verifyComponentRecipe(recipe,{resources}={}){
  const decoded=decodeRecipe(recipe);if(!decoded)return false;
  const {program,fn,pattern}=decoded;
  // Prove the independently supplied specification on the declared
  // entry domain. Keep the complete canonical dependency graph, and
  // never treat the source task's evidence as a proof for this domain.
  const [body]=mapNativeExpressionGraph([pattern],(node,args)=>node.op==="var"?
    {...node,name:fn.parameters[Number(node.name.slice(1))].name}:args===undefined?node:{...node,args});
  const baseline=validateNativeProgram({schema:nativeGraphSchema,functions:program.functions.map(f=>f!==fn?f:{
    name:fn.name,parameters:fn.parameters,resultType:fn.resultType,requires:fn.requires,ensures:[],body})});
  const verifier=await createNativeVerifier({solver:"native",proofSpace:false,...(resources?{resources}:{})});
  try{
    const contracts=await verifier.checkProgram(program);
    if(contracts.functions.some(f=>!["proven","unchecked"].includes(f.status)))return false;
    const goal=fn.name+"=before.result",selector={kind:"goal",goal};
    if((await verifier.verifyGoals(baseline,program,[goal])).status!=="proven")return false;
    const evidence=await verifier.relationCertificate(baseline,program,selector);
    return evidence.status!=="available"||
      verifyNativeRelationCertificate(baseline,program,selector,evidence.certificate).status==="verified";
  }finally{await verifier.close();}
}

export function instantiateComponentRecipe(recipe,program,fn,target){
  if(target.relative||recipe.signature!==transitionSignature(fn)||recipe.root!==target.root||
    hashObject(recipe.pattern)!==hashObject(target.pattern)||!validComponentRecipe(recipe))return;
  return {operation:{kind:"link-component",target:{function:fn.name,section:"body",path:[]},
    expectedNode:nativeNodeIdentity(program,fn.body),component:recipe.component.program,entry:recipe.component.entry,
    arguments:fn.parameters.map(p=>({op:"var",type:p.type,name:p.name}))},
    role:recipe.identity,relative:false,algorithm:{identity:recipe.identity,component:recipe.component.identity,
      declarations:recipe.component.functions,specification:recipe.root}};
}

// Consolidated R6: evolution-friction.mjs
// Typed, local research observations from native engineering operations.
// These are leads for experiments, not proofs that the proposed improvement works.

const _r6_2_hash=z.string().regex(/^[a-f0-9]{64}$/);
const count=z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER);
const descriptions={
  "contract-undecided":{
    area:"proof",problem:"Native contract verification returned unknown.",
    hypothesis:"Extend or improve the proof fragment used by unresolved contract obligations.",
    metrics:["established obligations","external solver calls","verification time"]},
  "behavior-undecided":{
    area:"proof",problem:"Native behavior comparison returned unknown.",
    hypothesis:"Improve relational reasoning or canonical computation identities for unresolved behavioral equivalence.",
    metrics:["established relations","external solver calls","verification time"]},
  "goal-undecided":{
    area:"proof",problem:"Independent typed task verification returned unknown.",
    hypothesis:"Improve typed result-goal reasoning or counterexample generation on the unresolved obligation fragment.",
    metrics:["established goals","concrete counterexamples","verification time"]},
  "candidate-budget":{
    area:"agent",problem:"Repair exhausted its candidate search budget.",
    hypothesis:"Compare semantic candidate ordering and direct goal construction against the current bounded search.",
    metrics:["solved tasks","candidates tried","fully verified candidates","agent tokens"]},
  "topology-budget":{
    area:"agent",problem:"Joint repair exhausted its topology search budget.",
    hypothesis:"Use dependency and constraint structure to reduce the joint repair topology search.",
    metrics:["solved tasks","topology steps","fully verified candidates"]},
  "occurrence-deferred":{
    area:"compiler",problem:"Repair deferred occurrence-specific edits in shared expressions.",
    hypothesis:"Represent occurrence-sensitive repair over shared expression graphs without expanding repeated subtrees.",
    metrics:["solved tasks","visited expression occurrences","peak memory"]},
  "goal-body-deferred":{
    area:"compiler",problem:"Repair deferred goal-derived program expression materialization.",
    hypothesis:"Construct goal-derived bodies directly in the canonical shared program graph.",
    metrics:["solved tasks","materialized nodes","peak memory"]},
  "iteration-budget":{
    area:"agent",problem:"Literal synthesis exhausted its iteration budget.",
    hypothesis:"Improve counterexample-guided constraints or construct exact literal solutions more directly.",
    metrics:["solved tasks","synthesis iterations","verification time"]},
  "repair-space-miss":{
    area:"agent",problem:"No repair was found in the explicitly explored search space.",
    hypothesis:"Compare additional typed repair constructions or joint edit spaces on the same bounded tasks.",
    metrics:["solved tasks","candidates tried","agent tokens"]},
  "repair-undecided":{
    area:"agent",problem:"Repair returned not-established.",
    hypothesis:"Identify unresolved repair obligations and compare more precise screening and verification strategies.",
    metrics:["solved tasks","unresolved candidates","verification time"]},
  "synthesis-undecided":{
    area:"agent",problem:"Literal synthesis returned not-established.",
    hypothesis:"Identify which necessary constraints or subsequent verification obligations remain unresolved.",
    metrics:["solved tasks","unresolved constraints","synthesis iterations"]},
  "repair-search-work":{
    area:"agent",problem:"Successful repair required multiple candidate attempts.",
    hypothesis:"Compare direct construction and candidate ranking to reduce actual search work without losing solved tasks.",
    metrics:["candidates tried","solved tasks","fully verified candidates","agent tokens"]},
  "synthesis-iteration-work":{
    area:"agent",problem:"Successful literal synthesis required multiple iterations.",
    hypothesis:"Reduce counterexample-guided iteration count while preserving exact goal and behavior verification.",
    metrics:["synthesis iterations","solved tasks","verification time"]}
};
export const frictionCodes=Object.freeze(Object.keys(descriptions));
export const frictionStages=Object.freeze(["initial-check","preview","repair","synthesis","merge","refresh"]);
export const frictionFacts=z.strictObject(Object.fromEntries([
  "unknown","obligations","candidates","screened","verified","unresolved","iterations","samples",
  "nativeChecked","externalChecked","candidateBudget","iterationBudget","siteBudget","constructiveSiteBudget","topologyBudget",
  "deferredGoalBodies","deferredSharedOccurrences"
].map(key=>[key,count.optional()])));
export const frictionEvent=z.strictObject({
  stage:z.enum(frictionStages),code:z.enum(frictionCodes),caseHash:hash,facts:frictionFacts
});
export const frictionBody=frictionEvent.extend({proposal:hash,evaluator:hash});
export const researchFields={
  code:z.enum(frictionCodes).optional(),currentOnly:z.boolean().optional(),
  offset:count.optional(),limit:count.optional()
};
const researchRequest=z.strictObject(researchFields);
export function researchDescription(code){
  const d=descriptions[code];
  if(!d)throw new Error("Unknown research signal");
  const {metrics,...proposal}=d;
  return {proposal,metrics:[...metrics]};
}
export const frictionIdentity=body=>hashObject(["gs-code/research-signal-v1",body.evaluator,body.stage,body.code,body.caseHash]);
export const researchCase=({baseline,goals,candidate})=>hashObject(["gs-code/research-case-v1",baseline,
  goals===undefined?["candidate",candidate??baseline]:["task",evolutionTaskKey(baseline,goals.goals)]]);
// Only compact typed counters cross the observer boundary. No source,
// arguments, names, counterexamples or arbitrary diagnostic strings.
export function createNativeResearchCapture(sink){
  if(sink===undefined)return undefined;
  if(typeof sink.recordFriction!=="function"||typeof sink.research!=="function")
    throw new Error("Expected evolution research store");
  const stats={observed:0,recorded:0,reused:0,errors:0};
  const seen=new Set();
  function emit(stage,code,context,facts){
    stats.observed++;
    try{
      const caseHash=researchCase(context),key=hashObject([stage,code,caseHash]);
      if(seen.has(key)){stats.reused++;return;}
      const result=sink.recordFriction(frictionEvent.parse({stage,code,caseHash,facts}));
      if(result.inserted)stats.recorded++;else stats.reused++;
      seen.add(key);
    }catch{
      // Research is advisory. A storage failure must not invalidate a
      // mathematical result or a committed revision. Expose it explicitly.
      stats.errors++;
    }
  }
  return Object.freeze({
    emit(stage,code,context,facts={}){emit(stage,code,context,facts);},
    proofs(stage,context,{contracts,behavior,goals}={}){
      for(const [code,rows] of [["contract-undecided",contracts?.functions],["behavior-undecided",behavior?.functions],
        ["goal-undecided",goals?.goals]]){
        if(!Array.isArray(rows))continue;
        let unknown=0;
        for(const r of rows)if((r.status??r.after)==="unknown")unknown++;
        if(unknown)emit(stage,code,context,{unknown,obligations:rows.length});
      }
    },
    counts:()=>({...stats}),
    status(request={}){
      return {capture:{...stats},...sink.research(request)};
    }
  });
}
// Derived aggregation, not a persistent second database. Each task is counted
// once per signal family even if multiple stages or retries observed it.
export function summarizeResearch(records,evaluator,request={}){
  const {code,currentOnly=false,offset=0,limit=32}=researchRequest.parse(request);
  const groups=new Map(),allCases=new Set(),currentCases=new Set();
  let signals=0;
  for(const _r6_2_record of records){
    const b=record.body,current=b.evaluator===evaluator;
    if(code!==undefined&&b.code!==code||currentOnly&&!current)continue;
    signals++;allCases.add(b.caseHash);if(current)currentCases.add(b.caseHash);
    if(!groups.has(b.code))groups.set(b.code,{code:b.code,proposal:b.proposal,signals:0,
      cases:new Set(),current:new Set(),evaluators:new Set(),stages:new Set(),example:record.id,
      ...(current?{currentExample:record.id}:{})});
    const g=groups.get(b.code);
    g.signals++;g.cases.add(b.caseHash);g.evaluators.add(b.evaluator);g.stages.add(b.stage);
    if(current){g.current.add(b.caseHash);g.currentExample??=record.id;}
  }
  const leads=[...groups.values()].map(g=>{
    const d=researchDescription(g.code);
    return {code:g.code,proposal:g.proposal,area:d.proposal.area,problem:d.proposal.problem,
      hypothesis:d.proposal.hypothesis,suggestedMetrics:d.metrics,
      distinctCases:g.cases.size,currentCases:g.current.size,signals:g.signals,
      evaluatorCount:g.evaluators.size,stages:[...g.stages].sort(),
      example:g.currentExample??g.example};
  }).sort((a,b)=>b.currentCases-a.currentCases||b.distinctCases-a.distinctCases||a.code.localeCompare(b.code));
  const items=leads.slice(offset,offset+limit);
  return {schema:"gs-code/research-leads-v1",evaluator,signals,distinctCases:allCases.size,currentCases:currentCases.size,
    total:leads.length,offset,remaining:Math.max(0,leads.length-offset-items.length),items,
    scope:"Observed local engineering signals grouped by distinct hashed cases. Frequency is not severity, proof of a defect, or evidence that a suggested hypothesis works."};
}

// Consolidated R6: evolution-parametric.mjs
// Parametric recipes are derived, not assumed from one successful example.
// Abstract equal integer constants in a learned exact result relation and
// its implementation, then establish the entire symbolic identity using the
// same exact integer polynomial kernel as the compiler. A coincidental
// equality for the original constants cannot certify this recipe.

const _r6_3_schema="gs-code/evolution-parametric-transition-v1",prefix="$parameter";
const exhausted=Symbol("parametric polynomial work");
// compare reused from host module
const _r6_3_identityOf=({signature,pattern,template})=>hashObject([schema,signature,pattern,template]);

// The proof concerns the abstract return computation, for every integer
// value of the base, positional arguments and all independent parameters.
// Contracts, definedness of the receiving computation and collateral
// behavior remain obligations of the ordinary local program verifier.
export function verifyParametricTransition(recipe){
  if(recipe?.schema!==schema||recipe.identity!==_r6_3_identityOf(recipe))return false;
  // Received identities are untrusted typed graphs, not internal shared
  // expression objects. Validate node shape, edges, arity and canonical
  // integer literals before asking the polynomial kernel.
  let pattern,body;
  try{
    const bindings=new Map();
    for(const graph of [recipe.pattern,recipe.template]){
      if(graph?.roots?.length!==1||!Array.isArray(graph.nodes))return false;
      for(const node of graph.nodes)if(node.op==="var")bindings.set(node.name,"int");
    }
    [pattern]=decodeNativeExpressionGraph(recipe.pattern,bindings);
    [body]=decodeNativeExpressionGraph(recipe.template,bindings);
  }catch{return false;}
  if(!isRingTransition(pattern)||!isRingTransition(body)||
    recipe.root!==undefined&&recipe.root!==transitionRoot(pattern)||
    hashObject(encodeNativeExpressionGraph([pattern]))!==hashObject(recipe.pattern)||
    hashObject(encodeNativeExpressionGraph([body]))!==hashObject(recipe.template))return false;
  const names=new Set(),slots=new Set(),used=new Set();
  mapNativeExpressionGraph([pattern],node=>{
    if(node.op==="var"){names.add(node.name);if(node.name.startsWith(prefix))slots.add(node.name);}
  });
  mapNativeExpressionGraph([body],node=>{
    if(node.op==="var"){names.add(node.name);if(node.name.startsWith(prefix))used.add(node.name);}
  });
  if((slots.size>0&&!used.size)||[...used].some(name=>!slots.has(name))||
    slots.size!==recipe.parameters||[...slots].some((_,i)=>!slots.has(prefix+i))||
    [...names].some(name=>name!=="$base"&&!/^\$\d+$/.test(name)&&!slots.has(name)))return false;
  let work=0;
  const tick=(n=1)=>{if(!Number.isSafeInteger(n)||n<0||(work+=n)>100000)throw exhausted;};
  try{
    const basis=createNativeIntegerBasis([...names].sort(compare),tick);
    return basis.normalForm(pattern)===basis.normalForm(body);
  }catch(error){if(error===exhausted||error instanceof RangeError)return false;throw error;}
}

function* parametricTransitionAlternatives(generalized,{includeFixed=false}={}){
  for(const role of generalized?.roles??[]){
    if(!role.relative||!role.template)continue;
    const [body]=shareEncodedNativeExpressionGraph(role.template);
    if(!isRingTransition(body))continue;
    for(const relation of role.transitions??[]){
      const [pattern]=shareEncodedNativeExpressionGraph(relation.graph);
      if(!isRingTransition(pattern))continue;
      // Topological canonical order, independent of the literal's spelling
      // or magnitude. Equal source values bind to the same parameter.
      const slots=new Map();
      for(const node of relation.graph.nodes)if(node.op==="literal"&&node.type==="int"&&!slots.has(node.value))
        slots.set(node.value,prefix+slots.size);
      if(!slots.size&&!includeFixed)continue;
      const abstract=root=>mapNativeExpressionGraph([root],(node,args)=>
        node.op==="literal"&&node.type==="int"&&slots.has(node.value)?
          {op:"var",type:"int",name:slots.get(node.value)}:
          args===undefined?node:{...node,args})[0];
      const value={schema,signature:role.signature,pattern:encodeNativeExpressionGraph([abstract(pattern)]),
        template:encodeNativeExpressionGraph([abstract(body)]),parameters:slots.size};
      value.identity=_r6_3_identityOf(value);
      const provenance={sourceRole:role.role,sourceRelation:relation.identity,root:relation.root};
      const alternatives=[{...value,...provenance}];
      if(includeFixed&&slots.size){
        // A fixed relation can still be universally valid in the base
        // and arguments even when abstracting equal literals is invalid.
        const fixed={schema,signature:role.signature,pattern:relation.graph,template:role.template,parameters:0};
        fixed.identity=_r6_3_identityOf(fixed);
        alternatives.push({...fixed,...provenance});
      }
      yield alternatives;
    }
  }
}
export function compileParametricTransitions(generalized,certify=verifyParametricTransition,options={}){
  const results=[];
  for(const alternatives of parametricTransitionAlternatives(generalized,options)){
    const selected=alternatives.find(recipe=>certify(recipe));
    if(selected)results.push(selected);
  }
  return results;
}

// The durable learned value contains only the abstract mathematical
// transformation. Neither project identity, concrete program nor source
// task provenance enters its content identity.
export function learnedTransitionBody(recipe){
  const {schema,identity,signature,pattern,template,parameters}=recipe;
  return {schema,identity,signature,pattern,template,parameters,
    root:transitionRoot(shareEncodedNativeExpressionGraph(pattern)[0])};
}
export function* acceptedTransitionAlternatives(before,after,goals){
  const old=new Map(before.functions.map(fn=>[fn.name,fn])),next=new Map(after.functions.map(fn=>[fn.name,fn]));
  const groups=new Map();
  for(const goal of goals){
    if(!groups.has(goal.function))groups.set(goal.function,[]);
    groups.get(goal.function).push(goal);
  }
  for(const [name,list] of groups){
    const a=old.get(name),b=next.get(name);
    if(!a||!b||transitionSignature(a)!==transitionSignature(b)||
      a.parameters.some((p,i)=>p.name!==b.parameters[i].name)||
      nativeExpressionObjectHash(a.body)===nativeExpressionObjectHash(b.body))continue;
    // Only the goal role is relevant. Its captured base is abstracted
    // by the existing generalizer; residual invocations cannot enter an
    // integer-ring identity. Unrelated committed edits are not copied.
    const generalized=compileGeneralizedRecipe({functions:[a]},{functions:[b]},list,
      {operations:[{target:{function:name,section:"body",path:[]}}]});
    for(const alternatives of parametricTransitionAlternatives(generalized,{includeFixed:true}))
      yield alternatives.map(learnedTransitionBody);
  }
}

// Match the pattern DAG to a receiving exact relation without expanding
// its occurrences. Each typed parameter can bind an arbitrary pure
// integer-ring expression, not just another integer literal. Repeated
// occurrences must bind identically; no fitting against sample values.
function bindParameters(pattern,target){
  const pending=[[pattern,target]],seen=new Map(),bindings=new Map();
  let work=0;
  while(pending.length){
    if(++work>100000)return;
    const [a,b]=pending.pop();
    if(a.type!==b.type)return;
    if(a.op==="var"&&a.name.startsWith(prefix)){
      const _r6_3_hash=nativeExpressionObjectHash(b),prior=bindings.get(a.name);
      if(prior&&prior.hash!==hash)return;
      bindings.set(a.name,{root:b,hash});continue;
    }
    let targets=seen.get(a);
    if(!targets)seen.set(a,targets=new Set());
    if(targets.has(b))continue;
    targets.add(b);
    if(a.op!==b.op||a.name!==b.name||a.value!==b.value||(a.args?.length??0)!==(b.args?.length??0))return;
    for(let i=0;i<(a.args?.length??0);i++)pending.push([a.args[i],b.args[i]]);
  }
  return bindings;
}
export function instantiateParametricTransition(recipe,program,fn,target){
  if(recipe.signature!==transitionSignature(fn)||recipe.root!==target.root)return;
  const [root]=shareEncodedNativeExpressionGraph(target.graph);
  if(!isRingTransition(root))return;
  const [pattern]=shareEncodedNativeExpressionGraph(recipe.pattern),
    bindings=bindParameters(pattern,root);
  if(!bindings||bindings.size!==recipe.parameters)return;
  const [body]=mapNativeExpressionGraph(shareEncodedNativeExpressionGraph(recipe.template),(node,args)=>
    node.op==="var"&&node.name.startsWith(prefix)?bindings.get(node.name).root:
      args===undefined?node:{...node,args});
  const bound=encodeNativeExpressionGraph([body]);
  const result=instantiateChainedRecipe({template:bound,signature:recipe.signature,role:recipe.identity,relative:true},program,fn);
  if(!result)return;
  return {...result,parametric:{identity:recipe.identity,
    ...(recipe.sourceRole?{sourceRole:recipe.sourceRole,sourceRelation:recipe.sourceRelation}:{}),
    parameters:recipe.parameters,proof:"integer-ring",binding:hashObject([...bindings].sort(([a],[b])=>compare(a,b)).map(([name,value])=>[name,value.hash]))}};
}

// Consolidated R6: evolution-generalize.mjs
// Generalized research candidates are derived from verified experiments.
// The placeholders live only in a recipe, never in an executable program.
// Instantiation produces ordinary local edits; the native repair verifier
// remains responsible for goals, contracts and all unintended behavior.

const _r6_4_schema="gs-code/evolution-body-recipe-v1",baseSlot=transitionBase;
const _r6_4_unique=values=>[...new Set(values)].sort();
function groups(goals){
  const result=new Map();
  for(const goal of goals){
    if(!result.has(goal.function))result.set(goal.function,[]);
    result.get(goal.function).push(goal);
  }
  return result;
}
function bindings(fn,prefix=""){
  return new Map(fn.parameters.map((p,i)=>[prefix+p.name,"$"+i]));
}
function rename(roots,names){
  return mapNativeExpressionGraph(roots,(e,args)=>{
    if(e.op==="var")return {...e,name:names(e.name)};
    return args===undefined?e:{...e,args};
  });
}
function goalIdentity(goal,names){
  const roots=goal.graph?shareEncodedNativeExpressionGraph(goal.graph):[goal.when,...goal.ensures];
  const [guard,...post]=rename(roots,names);
  return hashObject([goal.domain,nativeExpressionGraphHash([guard]),
    _r6_4_unique(post.map(e=>nativeExpressionGraphHash([e])))]);
}
// This coarse index forgets function names and argument spelling, but keeps
// types, literal values, guards, operators and the grouping of obligations.
// It can have false positives, which exact positional matching resolves.
// Computing it does not read any baseline or candidate program records.
export function generalizedGoalIndex(goals,{families=true}={}){
  const erase=name=>name.startsWith("arg.")?"$arg":name;
  const roles=[...groups(goals)].map(([name,list])=>({name,goals:list,
    ...(families?{family:hashObject(_r6_4_unique(list.map(g=>goalIdentity(g,erase))))}:{})}));
  roles.sort((a,b)=>compare(a.name,b.name));
  return {family:families?hashObject(["gs-code/evolution-goal-family-v1",roles.map(r=>r.family).sort()]):undefined,roles};
}
export const generalizedGoalFamily=goals=>generalizedGoalIndex(goals).family;
function goalProfile(fn,list){
  const slots=bindings(fn,"arg.");
  return hashObject([fn.parameters.map(p=>p.type),fn.resultType,
    _r6_4_unique(list.map(g=>goalIdentity(g,name=>slots.get(name)??name)))]);
}
function bodyShape(fn){
  const slots=bindings(fn);
  return nativeExpressionGraphHash(rename([fn.body],name=>slots.get(name)??name));
}
// Abstract every structurally identical occurrence of the old return
// computation. This is structural anti-unification, not algebraic matching.
// Calls in a captured old body can be replaced by the local body; residual
// calls have no independent callee binding in this recipe representation.
function abstractBody(before,after){
  const slots=bindings(before),oldHash=nativeExpressionObjectHash(before.body);
  const [result]=mapNativeExpressionGraph([after.body],(node,children)=>{
    const _r6_4_hash=hashObject(nativeExpressionObject(node,children?.map(c=>c.hash)));
    if(hash===oldHash)return {hash,expr:{op:"var",type:node.type,name:baseSlot}};
    if(isNativeInvocation(node)||children?.some(c=>!c.expr))return {hash};
    if(node.op==="var"){
      const name=slots.get(node.name);
      return {hash,...(name===undefined?{}:{expr:{...node,name}})};
    }
    return {hash,expr:children===undefined?node:{...node,args:children.map(c=>c.expr)}};
  });
  if(!result.expr)return;
  const graph=encodeNativeExpressionGraph([result.expr]);
  return {graph,relative:graph.nodes.some(n=>n.op==="var"&&n.name===baseSlot)};
}
// The existing exact-patch compiler has already checked declaration and
// contract compatibility in the source experiment. Generalize only its
// goal-directed body replacements; edits to other roles need a richer
// dependency binding representation. Source names do not enter the recipe
// identity. Different source tasks can derive the same transformation.
export function compileGeneralizedRecipe(before,after,goals,exactPatch){
  if(!exactPatch)return;
  const old=new Map(before.functions.map(f=>[f.name,f])),next=new Map(after.functions.map(f=>[f.name,f]));
  const task=groups(goals),changed=new Set(exactPatch.operations.map(op=>op.target.function));
  if([...changed].some(name=>!task.has(name)))return;
  const roles=[];
  for(const [name,list] of task){
    const a=old.get(name),b=next.get(name);
    if(!a||!b)return;
    const profile=goalProfile(a,list);
    const template=changed.has(name)?abstractBody(a,b):null;
    if(changed.has(name)&&!template)return;
    const relative=template?.relative??false,shape=relative?null:bodyShape(a);
    // Relative recipes are independent of the original return expression;
    // absolute replacements retain its normalized structural identity.
    const role=hashObject([profile,shape,template?.graph??null]);
    roles.push({profile,shape,role,relative,template:template?.graph??null,
      ...(relative?{signature:transitionSignature(a),transitions:relativeGoalTransitions(list,a)}:{})});
  }
  roles.sort((a,b)=>compare(a.profile,b.profile)||Number(a.relative)-Number(b.relative)||
    compare(a.role,b.role));
  return {schema,identity:hashObject([schema,roles.map(r=>r.role)]),roles,sites:changed.size};
}
function instantiate(template,fn){
  const slots=new Map(fn.parameters.map((p,i)=>["$"+i,p]));
  const [root]=mapNativeExpressionGraph(shareEncodedNativeExpressionGraph(template),(e,args)=>{
    if(e.op==="var"){
      if(e.name===baseSlot){
        if(fn.body.type!==e.type)throw new Error("GS generalized recipe result type mismatch");
        return fn.body;
      }
      const p=slots.get(e.name);
      if(!p||p.type!==e.type)throw new Error("GS generalized recipe parameter type mismatch");
      return {...e,name:p.name};
    }
    return args===undefined?e:{...e,args};
  });
  return root;
}
function roleOperation(role,program,fn){
  if(!role.template)return;
  const expr=instantiate(role.template,fn);
  if(nativeExpressionObjectHash(expr)===nativeExpressionObjectHash(fn.body))return;
  return {kind:"replace-expression",target:{function:fn.name,section:"body",path:[]},
    expectedNode:nativeNodeIdentity(program,fn.body),
    expression:program.schema===nativeGraphSchema?nativeExpressionTransport(expr):expr};
}
// Compose the positional templates before substituting the receiving body.
// This retains a canonical reusable transformation rather than copying
// the local body through each intermediate step.
export function compileChainedRecipe(chain,fn,method="structural"){
  const signature=transitionSignature(fn);
  let body={op:"var",type:fn.resultType,name:baseSlot};
  const parameters=fn.parameters.map((p,i)=>({...p,name:"$"+i}));
  for(const {role} of chain){
    if(!role.relative||role.signature!==signature)return;
    body=instantiate(role.template,{parameters,body});
  }
  const template=encodeNativeExpressionGraph([body]);
  return {template,signature,role:hashObject(["gs-code/evolution-chain-recipe-v1",signature,template]),
    relative:true,method,chain:chain.map(({role,origin,relation})=>({role:role.role,origin,relation}))};
}
export function instantiateChainedRecipe(recipe,program,fn){
  if(recipe.signature!==transitionSignature(fn))return;
  const operation=roleOperation(recipe,program,fn);
  if(!operation)return;
  const {template,signature,...provenance}=recipe;
  return {operation,...provenance};
}
// A fragment of a previously verified joint experiment is just a candidate
// for one role. Its source proof may depend on the other source roles.
export function createGeneralizedRoleMatcher(program,fn,goals){
  const profile=goalProfile(fn,goals);
  let shape;
  return role=>{
    if(!role.template||role.profile!==profile||
       !role.relative&&(shape??=bodyShape(fn))!==role.shape)return;
    const operation=roleOperation(role,program,fn);
    if(operation)return {operation,role:role.role,relative:role.relative};
  };
}
// Strict roles are allocated first because they require a body match.
// Relative roles use a canonical ordering of the remaining functions with
// the exact same positional goal profile, independent of the source body.
// The resulting binding is a candidate, never a proof of applicability.
export function instantiateGeneralizedRecipe(recipe,program,goals,maxSites){
  if(!recipe||recipe.schema!==schema||recipe.sites>maxSites)return;
  const byName=new Map(program.functions.map(f=>[f.name,f])),local=new Map(),
    strict=new Set(recipe.roles.filter(r=>!r.relative).map(r=>r.profile));
  const task=groups(goals);
  if(task.size!==recipe.roles.length)return;
  for(const [name,list] of task){
    const fn=byName.get(name);if(!fn)return;
    const _r6_4_key=goalProfile(fn,list);
    if(!local.has(key))local.set(key,[]);
    local.get(key).push({fn,shape:strict.has(key)?bodyShape(fn):null});
  }
  for(const choices of local.values())choices.sort((a,b)=>compare(a.fn.name,b.fn.name));
  const operations=[];let relativeBodies=0;
  for(const role of recipe.roles){
    const choices=local.get(role.profile);
    if(!choices?.length)return;
    const i=role.relative?0:choices.findIndex(c=>c.shape===role.shape);
    if(i<0)return;
    const [{fn}]=choices.splice(i,1);
    const operation=roleOperation(role,program,fn);
    if(!operation)continue;
    if(role.relative)relativeBodies++;
    operations.push(operation);
  }
  if(!operations.length||[...local.values()].some(choices=>choices.length))return;
  operations.sort((a,b)=>compare(a.target.function,b.target.function));
  return {operations,patch:hashObject(operations),transformation:recipe.identity,relativeBodies};
}

// Consolidated R6: evolution-composition.mjs
// Compose independently established portable identities inside a canonical
// typed goal DAG. The search never needs the source programs or experiments.
// A result is a proposed implementation; the receiving edit verifier still
// establishes its complete task, contracts and collateral behavior.

const parameter=/^\$parameter\d+$/,base="$base",ringSchema="gs-code/evolution-parametric-transition-v1";
const _r6_dup_2375_exhausted=Symbol("portable composition work");
const componentSlot=/^gs_portable_component_([a-f0-9]{64})$/;
const componentSymbol=id=>"gs_portable_component_"+id;
const componentReference=n=>n.op==="call"?componentSlot.exec(n.callee)?.[1]:undefined;
export function portablePatternRoot(recipe){
  const graph=recipe.pattern,node=graph?.nodes?.[graph.roots?.[0]];
  return node&&transitionRoot(node);
}
function variable(rule,node){
  return node.op==="var"&&(node.name===base||rule.schema===ringSchema&&parameter.test(node.name)||
    rule.schema===componentRecipeSchema&&/^\$\d+$/.test(node.name));
}
function substitute(id,rule,pattern,template,target,tick,fields){
  const pending=[[pattern,target]],seen=new Map(),bindings=new Map();
  while(pending.length){
    tick();
    const [a,b]=pending.pop();
    if(a.type!==b.type)return;
    if(variable(rule,a)){
      const prior=bindings.get(a.name);
      if(prior!==undefined&&prior!==b)return;
      bindings.set(a.name,b);continue;
    }
    let matches=seen.get(a);
    if(!matches)seen.set(a,matches=new Set());
    if(matches.has(b))continue;
    matches.add(b);
    const ac=a.args,bc=b.args;
    const _r6_5_key=node=>{
      let value=fields.get(node);
      if(value===undefined){const {args,...data}=node;value=hashObject(data);fields.set(node,value);}
      return value;
    };
    if((ac?.length??0)!==(bc?.length??0)||key(a)!==key(b))return;
    for(let i=0;i<(ac?.length??0);i++)pending.push([ac[i],bc[i]]);
  }
  let result;
  if(rule.schema===componentRecipeSchema){
    // Every argument of the declaration must be constructively bound.
    // The local verifier, not the shape match, checks its precondition.
    const args=rule.inputTypes.map((type,i)=>bindings.get("$"+i));
    if(args.some((arg,i)=>arg?.type!==rule.inputTypes[i]))return;
    result={op:"call",type:rule.resultType,callee:componentSymbol(id),args};
  }else [result]=mapNativeExpressionGraph([template],(n,args)=>{
    tick();
    if(variable(rule,n))return bindings.get(n.name);
    if(args?.some(a=>a===undefined))return;
    return args===undefined?n:{...n,args};
  });
  if(result)return {root:shareNativeExpressionRoots([result])[0],
    binding:hashObject([...bindings].sort(([a],[b])=>compare(a,b)).map(([name,node])=>[name,nativeExpressionObjectHash(node)]))};
}
function vertices(root,tick){
  const nodes=[];
  mapNativeExpressionGraph([root],node=>{tick();nodes.push(node);return node;});
  return nodes;
}
function replace(root,target,value,tick){
  return shareNativeExpressionRoots(mapNativeExpressionGraph([root],(node,args)=>{
    tick();
    return node===target?value:args===undefined||args.every((a,i)=>a===node.args[i])?node:{...node,args};
  }))[0];
}
// A canonical vertex replacement changes all equivalent occurrences at
// once. The frontier contains distinct semantic graph identities rather
// than permutations of independent changes. The existing topology and
// iteration budgets charge matching, candidate construction and traversal.
// Graph size ranks candidates for search, not measured execution speed.
export function* composePortableRecipes(goal,fn,available,{step=()=>true,maxIterations=12}={}){
  if(maxIterations<2)return;
  const signature=transitionSignature(fn),[initial]=shareNativeExpressionRoots([goal]),
    queue=createNativeUtilityQueue(),states=new Map(),visited=new Map(),decoded=new Map(),
    matches=new WeakMap(),fields=new WeakMap(),found=new Map(),buckets=new Map();
  let initialSize=0,goalIdentity;
  const tick=(n=1)=>{if(!step(n))throw exhausted;};
  const slots=new Map(fn.parameters.map((p,i)=>["$"+i,p.type]));slots.set(base,fn.resultType);
  function rulesFor(shape){
    if(!buckets.has(shape))buckets.set(shape,available(shape));
    return buckets.get(shape);
  }
  function state(root,tail,depth){
    const _r6_5_key=nativeExpressionObjectHash(root);
    // A shorter path has more remaining search capacity. It may replace a
    // previously queued route, but an identical graph is emitted only once.
    if(visited.has(key)&&visited.get(key)<=depth)return;
    const graph=encodeNativeExpressionGraph([root]);tick(graph.nodes.length);
    // Only canonical positional inputs may enter a receiving body.
    if(graph.nodes.some(n=>n.op==="var"&&slots.get(n.name)!==n.type))return;
    visited.set(key,depth);
    const next={root,graph,key,tail,depth};
    states.set(key,next);queue.set(key,graph.nodes.length);
    if(depth>0)found.set(key,next);
    return next;
  }
  function candidate(s){
    const chain=[];
    for(let p=s.tail;p;p=p.previous)chain.push(p.entry);
    chain.reverse();
    const components=[...new Set(s.graph.nodes.map(componentReference).filter(Boolean))].sort(compare);
    return {template:s.graph,signature,relative:s.graph.nodes.some(n=>n.op==="var"&&n.name===base),
      ...(components.length?{components}:{}),
      role:hashObject(["gs-code/evolution-portable-composition-v1",signature,goalIdentity,s.graph]),
      method:"portable-dag",chain,composition:{goal:goalIdentity,nodesBefore:initialSize,nodesAfter:s.graph.nodes.length,steps:chain.length}};
  }
  const yielded=new Set();
  try{
    const start=state(initial,undefined,0);
    if(!start)return;
    initialSize=start.graph.nodes.length;goalIdentity=start.key;
    while(queue.size){
      tick();
      const {key}=queue.pop(),current=states.get(key);states.delete(key);
      if(current.depth>=2&&!yielded.has(key)){
        yielded.add(key);yield candidate(current);
      }
      if(current.depth>=maxIterations)continue;
      const nodes=vertices(current.root,tick);
      // Prefer inner vertices before their enclosing computations, allowing
      // several independent or nested rules to cooperate in one graph.
      for(const node of nodes){
        let known=matches.get(node);
        if(!known){known=new Map();matches.set(node,known);}
        for(const {id,recipe} of rulesFor(transitionRoot(node))){
          tick();
          if(recipe.schema!==componentRecipeSchema&&recipe.signature!==signature)continue;
          let roots=decoded.get(id);
          if(!roots){
            const [pattern]=shareEncodedNativeExpressionGraph(recipe.pattern),
              [template]=recipe.schema===componentRecipeSchema?[]:shareEncodedNativeExpressionGraph(recipe.template);
            roots=[pattern,template];decoded.set(id,roots);
          }
          if(!known.has(id))known.set(id,substitute(id,recipe,...roots,node,tick,fields)??null);
          const result=known.get(id);
          if(!result||result.root===node)continue;
          const root=replace(current.root,node,result.root,tick);
          if(root===current.root)continue;
          const entry={role:recipe.identity,origin:{learned:id},relation:result.binding,
            vertex:nativeExpressionObjectHash(node),replacement:nativeExpressionObjectHash(result.root)};
          state(root,{entry,previous:current.tail},current.depth+1);
        }
      }
    }
  }catch(error){if(error!==exhausted)throw error;}
  // Budget exhaustion must not discard a completed composition that
  // is already in the frontier. Single-step alternatives are retained
  // as fallbacks, since a different local contract can reject a larger
  // composition even when each abstract identity was established.
  const remaining=[...found.values()].filter(s=>!yielded.has(s.key));
  remaining.sort((a,b)=>Number(b.depth>=2)-Number(a.depth>=2)||
    a.graph.nodes.length-b.graph.nodes.length||a.depth-b.depth||compare(a.key,b.key));
  for(const s of remaining)yield candidate(s);
}
// Materialize selected component references jointly. The linker is the
// ordinary native declaration-closure linker, so shared dependencies and
// already present components retain their canonical identities. No
// synthetic helper wrapper or duplicate source program is needed.
export function materializePortableComponents(program,fragments,readRecipe,reservedCallers=[]){
  const selected=fragments.filter(f=>f.componentRecipe);
  if(!selected.length)return fragments.map(f=>f.operation);
  // A partial composition may subsequently synthesize the remaining
  // receiving bodies. Do not link a learned helper to such a mutable
  // declaration merely because its current computation matches.
  const callers=[...new Set([...fragments.map(f=>f.operation.target.function),...reservedCallers])],
    functions=new Map(program.functions.map(f=>[f.name,f]));
  const ids=[...new Set(selected.flatMap(f=>f.componentRecipe.components))].sort(compare),
    symbols=new Map(),additions=[];
  let draft=program;
  for(const _r6_5_id of ids){
    const recipe=readRecipe(id);
    if(!recipe||recipe.schema!==componentRecipeSchema)return;
    const linked=linkNativeComponent(draft,recipe.component.program,recipe.component.entry,{callers});
    symbols.set(id,linked.entry);
    if(linked.declarations.length){
      additions.push(...linked.declarations.map(declarationOperation));
      draft=validateNativeProgram({schema:program.schema,functions:[...draft.functions,...linked.declarations]},{prior:draft});
    }
  }
  const operations=[];
  for(const f of fragments){
    if(!f.componentRecipe){operations.push(f.operation);continue;}
    const recipe=f.componentRecipe,fn=functions.get(f.operation.target.function);
    if(!fn)return;
    // Resolve only symbolic calls in the abstract graph, before the
    // actual baseline body is substituted. Local names cannot be mistaken
    // for a portable component reference.
    const [root]=mapNativeExpressionGraph(shareEncodedNativeExpressionGraph(recipe.template),(n,args)=>{
      const _r6_5_id=componentReference(n);
      return id?{...n,callee:symbols.get(id),args}:args===undefined?n:{...n,args};
    });
    const bound=instantiateChainedRecipe({...recipe,template:encodeNativeExpressionGraph([root])},program,fn);
    if(!bound)return;
    operations.push(bound.operation);
  }
  return [...additions,...operations];
}


// --- merged from src/evolution-chain.mjs (R7) ---
// Factor an exact result relation by learned, typed one-hole transitions.
// The relation graph is a search key; the implementation comes from the
// source experiment's body recipe and is verified in the receiving program.

export const transitionBase="$base";
export const transitionSignature=fn=>hashObject([fn.parameters.map(p=>p.type),fn.resultType]);
const isBase=e=>e.op==="var"&&e.name===transitionBase;
export const transitionRoot=e=>e.op+":"+e.type+":"+(e.args?.length??0);
function exactRoots(goals){
  const out=[];
  for(const goal of goals){
    if(goal.domain!=="baseline")continue;
    const [guard,...post]=goal.graph?shareEncodedNativeExpressionGraph(goal.graph):[goal.when,...goal.ensures];
    if(guard.op!=="literal"||guard.value!==true)continue;
    for(const predicate of post)out.push(...nativeExactGoalResults(predicate));
  }
  return out;
}
function containsBefore(root){
  return mapNativeExpressionGraph([root],(e,children)=>
    e.op==="var"&&e.name==="before.result"||Boolean(children?.some(Boolean)))[0];
}
export function transitionFamilies(goals){
  const roots=exactRoots(goals).filter(e=>e.args?.length&&containsBefore(e));
  const keys=new Set(roots.map(transitionRoot));
  if(roots.some(isRingTransition))keys.add("integer-ring");
  return [...keys].sort();
}
export function relativeGoalTransitions(goals,fn){
  const names=new Map(fn.parameters.map((p,i)=>["arg."+p.name,"$"+i]));
  names.set("before.result",transitionBase);
  const result=new Map();
  for(const root of exactRoots(goals)){
    if(root.type!==fn.resultType||!root.args?.length||!containsBefore(root))continue;
    const [normalized]=mapNativeExpressionGraph([root],(e,args)=>{
      if(e.op==="var")return {...e,name:names.get(e.name)??e.name};
      return args===undefined?e:{...e,args};
    });
    const graph=encodeNativeExpressionGraph([normalized]),identity=hashObject(graph);
    result.set(identity,{identity,root:transitionRoot(normalized),graph});
  }
  return [...result.values()].sort((a,b)=>a.identity.localeCompare(b.identity));
}
// Longest path from the distinguished input. A real chain of two or more
// non-identity transitions cannot have a shorter path.
function depthIndex(root){
  const depths=new Map();
  mapNativeExpressionGraph([root],(e,args)=>{
    const depth=isBase(e)?0:(args??[]).reduce((d,n)=>n<0?d:Math.max(d,n+1),-1);
    depths.set(e,depth);return depth;
  });
  return depths;
}
export const transitionDepth=root=>depthIndex(root).get(root);
function sameFields(a,b){
  const {args:aa,...af}=a,{args:ba,...bf}=b;
  return (aa?.length??0)===(ba?.length??0)&&hashObject(af)===hashObject(bf);
}
// Structural matching over graph vertices, not expanded occurrences.
// Multiple references to the hole must bind to the same typed subgraph.
export function matchTransition(pattern,target,step=()=>true){
  if(isBase(pattern))return;
  const pairs=[[pattern,target]],seen=new Map();let binding,bindingHash;
  while(pairs.length){
    const [a,b]=pairs.pop();
    if(!step())return;
    if(a.type!==b.type)return;
    if(isBase(a)){
      const hash=nativeExpressionObjectHash(b);
      if(binding!==undefined&&hash!==bindingHash)return;
      binding=b;bindingHash=hash;continue;
    }
    let targets=seen.get(a);
    if(!targets)seen.set(a,targets=new Set());
    if(targets.has(b))continue;
    targets.add(b);
    if(!sameFields(a,b))return;
    for(let i=0;i<(a.args?.length??0);i++)pairs.push([a.args[i],b.args[i]]);
  }
  return binding;
}
// Each backward edge strictly reduces the goal graph to an existing
// descendant. Enumerate shortest chains first, sharing edge discovery
// across repeated subgoals, without generating forward permutations.
export function* factorTransitions(root,available,{step=()=>true,maxIterations=12}={}){
  if(maxIterations<2)return;
  const depths=depthIndex(root);
  if(depths.get(root)<2)return;
  const edges=new Map(),queue=[{root,depth:0,next:null}];
  for(let i=0;i<queue.length;i++){
    if(!step())return;
    const state=queue[i];
    if(isBase(state.root)){
      if(state.depth<2)continue;
      const chain=[];
      for(let p=state;p.next;p=p.next)chain.push(p.rule);
      yield chain;continue;
    }
    if(state.depth>=maxIterations)continue;
    const key=nativeExpressionObjectHash(state.root);
    let incoming=edges.get(key);
    if(!incoming){
      incoming=[];
      for(const rule of available(transitionRoot(state.root))){
        if(!step())return;
        const prefix=matchTransition(rule.pattern,state.root,step);
        if(prefix&&depths.get(prefix)>=0)incoming.push({prefix,rule});
      }
      edges.set(key,incoming);
    }
    for(const {prefix,rule} of incoming){
      if(!step())return;
      queue.push({root:prefix,depth:state.depth+1,next:state,rule});
    }
  }
}

// The same integer polynomial kernel used by the native compiler
// establishes equality of relative recipes for arbitrary base results and
// positional integer arguments. Unlike a source-specific proof, this
// identity is independent of the original function's contracts or body.
const ringOps=new Set(["neg","add","sub","mul"]);
export function isRingTransition(root){
  return mapNativeExpressionGraph([root],(e,args)=>e.type==="int"&&(
    e.op==="var"||e.op==="literal"||ringOps.has(e.op)&&args.every(Boolean)))[0];
}
const termKey=powers=>powers.join(",");
const compare=(a,b)=>a<b?-1:a>b?1:0;
function affine(scale,offset){
  const ordered=offset.filter(t=>t.coefficient!==0n).sort((a,b)=>compare(termKey(a.powers),termKey(b.powers)));
  return {scale,offset:ordered,key:scale+";"+ordered.map(t=>termKey(t.powers)+"="+t.coefficient).join(";")};
}
const identityAffine=affine(1n,[]);
export function affineTransition(root,fn,step=()=>true){
  if(!isRingTransition(root))return;
  const names=[transitionBase,...fn.parameters.map((p,i)=>"$"+i)];
  const allowed=new Set([transitionBase,...fn.parameters.flatMap((p,i)=>p.type==="int"?["$"+i]:[])]);
  let valid=true;
  mapNativeExpressionGraph([root],e=>{if(e.op==="var"&&!allowed.has(e.name))valid=false;});
  if(!valid)return;
  const tick=(n=1)=>{if(!step(n))throw exhausted;};
  try{
    const basis=createNativeIntegerBasis(names,tick),terms=basis.terms(basis.normalForm(root));
    let scale=0n;const offset=[];
    for(const term of terms){
      tick();
      if(term.powers[0]===0){
        if(term.powers.length!==2||term.powers[1]!==1)return;
        scale=term.coefficient;
      }else offset.push(term);
    }
    if(scale===0n)return; // no inverse in the integer-affine monoid
    const result=affine(scale,offset);
    return result;
  }catch(error){
    if(error===exhausted||error instanceof RangeError)return;
    throw error;
  }
}
function coefficientWork(n){return 1+Math.ceil((n<0n?-n:n).toString(2).length/64);}
// Find P such that suffix(P(B)) equals the requested map, using exact
// coefficient division. No rounding, sampling or rational approximation.
function affinePrefix(goal,suffix,step){
  const a=suffix.scale;
  if(!step(coefficientWork(goal.scale)+coefficientWork(a))||goal.scale%a!==0n)return;
  const terms=new Map();
  for(const [sign,offset] of [[1n,goal.offset],[-1n,suffix.offset]])for(const {powers,coefficient} of offset){
    if(!step(powers.length+coefficientWork(coefficient)))return;
    const key=termKey(powers),old=terms.get(key);
    terms.set(key,{powers,coefficient:(old?.coefficient??0n)+sign*coefficient});
  }
  const offset=[];
  for(const term of terms.values()){
    if(!step(coefficientWork(term.coefficient)+coefficientWork(a))||term.coefficient%a!==0n)return;
    offset.push({powers:term.powers,coefficient:term.coefficient/a});
  }
  return affine(goal.scale/a,offset);
}
// Backward factorization over canonical affine relations. Reuse an
// inversion result for a repeated state, keep ordered alternative
// implementations, and avoid cycles along each path. The existing
// topology/iteration budgets bound exploration of the infinite monoid.
export function* factorAffineTransitions(goal,rules,{step=()=>true,maxIterations=12}={}){
  if(!goal||goal.key===identityAffine.key)return;
  const edges=new Map(),queue=[{goal,depth:0,next:null}];
  for(let i=0;i<queue.length;i++){
    if(!step())return;
    const state=queue[i];
    if(state.goal.key===identityAffine.key){
      const chain=[];
      for(let p=state;p.next;p=p.next)chain.push(p.rule);
      yield chain;continue;
    }
    if(state.depth>=maxIterations)continue;
    let incoming=edges.get(state.goal.key);
    if(!incoming){
      incoming=[];
      for(const rule of rules){
        const prefix=affinePrefix(state.goal,rule.affine,step);
        if(prefix&&prefix.key!==state.goal.key)incoming.push({prefix,rule});
      }
      edges.set(state.goal.key,incoming);
    }
    for(const {prefix,rule} of incoming){
      if(!step())return;
      let cycle=false;
      for(let p=state;p;p=p.next)if(p.goal.key===prefix.key){cycle=true;break;}
      if(!cycle)queue.push({goal:prefix,depth:state.depth+1,next:state,rule});
    }
  }
}

// --- merged from src/evolution-analysis.mjs (R7) ---
// Derived research indexes. No new durable records or text embeddings are
// needed: semantic lookup uses the compiler's existing computation identities.

const r7_anaId=z.string().regex(/^[a-f0-9]{64}$/),r7_anaText=z.string().trim().min(1);
const queryFields={
  experiment:r7_anaId.optional(),
  baseline:z.union([r7_anaText,z.looseObject({})]).optional(),
  goals:z.array(z.json()).optional()
};
const page={offset:z.number().int().nonnegative().optional(),limit:z.number().int().nonnegative().optional()};
const objective=z.strictObject({
  name:r7_anaText,unit:r7_anaText,direction:z.enum(["min","max"]),
  source:z.enum(["native","reported"]).default("native"),
  scale:z.enum(["ratio","absolute"]).default("ratio")
});
export const relatedFields={...queryFields,...page};
export const compareFields={...queryFields,...page,
  objectives:z.array(objective).min(1),
  measurement:z.strictObject({context:r7_anaText,reproduction:r7_anaText}).optional()
};
const relatedSchema=z.strictObject(relatedFields),compareSchema=z.strictObject(compareFields);
const r7_anaFail=message=>{throw new Error("GS evolution analysis: "+message);};
const sorted=values=>[...values].sort();
// unique reused from host module
const add=(map,key,value)=>{
  if(key===undefined)return;
  if(!map.has(key))map.set(key,new Set());
  map.get(key).add(value);
};
// A task is a conjunction of typed goal obligations. Normalize the order
// and duplicates both between goals and inside each goal. Use the compiler's
// graph hash so compact and historical tree encodings share identities.
// Do not split goals: their collective definedness conditions may differ.
function goalKey(goal){
  const [when,...ensures]=goal.graph?shareEncodedNativeExpressionGraph(goal.graph):[goal.when,...goal.ensures];
  return hashObject([goal.function,goal.domain,nativeExpressionGraphHash([when]),
    unique(ensures.map(e=>nativeExpressionGraphHash([e])))]);
}
export const evolutionTaskKey=(baseline,goals)=>hashObject([
  "gs-code/evolution-task-v1",baseline,unique((goals??[]).map(goalKey))
]);
function profile(program){
  const computations=nativeComputationIndex(program),keys=[];
  for(const fn of program.functions){
    const value=computations.get(fn.name);
    if(value?.key)keys.push(value.key);
  }
  const complete=keys.length>0&&keys.length===program.functions.length;
  // This multiset describes return computation only, independent of names.
  // It is a search relation, not equality of contracts, interfaces or costs.
  return {keys:unique(keys),covered:keys.length,functions:program.functions.length,
    family:complete?hashObject(["gs-code/evolution-computation-family-v1",sorted(keys)]):undefined};
}
function paginate(items,{offset=0,limit=32}){
  const page=items.slice(offset,offset+limit);
  return {items:page,total:items.length,offset,remaining:Math.max(0,items.length-offset-page.length)};
}
function relationStatus(evidence,evaluator){
  const current=evidence.filter(e=>e.evaluator===evaluator);
  const conclusive=new Set(current.map(e=>e.verdict).filter(v=>v!=="inconclusive"));
  const status=conclusive.size>1?"conflicting":conclusive.size===1?[...conclusive][0]:
    current.length?"inconclusive":evidence.length?"historical":"unverified";
  return {status,current:current.length,historical:evidence.length-current.length};
}
function metricValue(metric,scale){
  if(scale==="absolute")return Number.isFinite(metric.candidate)?metric.candidate:undefined;
  if(metric.baseline<=0||metric.candidate<0)return undefined;
  const ratio=metric.candidate/metric.baseline;
  return Number.isFinite(ratio)?ratio:undefined;
}
function interval(objective,samples){
  if(!samples.length)return {objective,status:"missing",samples:0};
  let low=Infinity,high=-Infinity,baseLow=Infinity,baseHigh=-Infinity;
  for(const {metric} of samples){
    const value=metricValue(metric,objective.scale);
    if(value===undefined)return {objective,status:"invalid-scale",samples:samples.length};
    low=Math.min(low,value);high=Math.max(high,value);
    const base=objective.scale==="ratio"?1:metric.baseline;
    baseLow=Math.min(baseLow,base);baseHigh=Math.max(baseHigh,base);
  }
  return {objective,status:"measured",range:[low,high],baselineRange:[baseLow,baseHigh],
    samples:samples.length,records:unique(samples.map(s=>s.id))};
}
function costRange(range,direction){
  return direction==="min"?range:[-range[1],-range[0]];
}
// Strong (interval) Pareto dominance: even the worst measured value of A
// is no worse than the best of B in all objectives, and strictly better in
// at least one. Overlapping ranges do not justify a dominance claim.
function dominates(a,b){
  let strict=false;
  for(let i=0;i<a.length;i++){
    const x=costRange(a[i].range,a[i].objective.direction),y=costRange(b[i].range,b[i].objective.direction);
    if(x[1]>y[0])return false;
    if(x[1]<y[0])strict=true;
  }
  return strict;
}
function compareBaseline(metrics){
  const baseline=metrics.map(m=>({...m,range:m.baselineRange}));
  if(dominates(metrics,baseline))return "improves";
  if(dominates(baseline,metrics))return "worse";
  if(metrics.every((m,i)=>m.range[0]===m.range[1]&&m.range[0]===baseline[i].range[0]&&
    baseline[i].range[0]===baseline[i].range[1]))return "equal";
  let better=false,worse=false;
  for(const m of metrics){
    const x=costRange(m.range,m.objective.direction),b=costRange(m.baselineRange,m.objective.direction);
    if(x[1]<b[0])better=true;
    if(x[0]>b[1])worse=true;
  }
  return better&&worse?"tradeoff":"uncertain";
}
export function createEvolutionAnalysis({read,experiments,linksFor,evidenceFor,observationsFor,evaluatorIdentity,prepare,isActiveExperiment=()=>true,readProgram=r=>r.body.program}){
  const cases=new Map(),profiles=new Map(),byTask=new Map(),byBaseline=new Map(),byFamily=new Map(),byComputation=new Map();
  let cursor=0;
  function storedProfile(key,batches){
    if(!profiles.has(key))profiles.set(key,profile(readProgram(read(key,batches))));
    return profiles.get(key);
  }
  function synchronize(){
    // experiments is append-only. Index only newly committed experiments,
    // and compute each baseline's semantic profile once per open store.
    const batches=new Map();
    while(cursor<experiments.length){
      const key=experiments[cursor],record=read(key,batches),{baseline,candidate,goals}=record.body;
      const p=storedProfile(baseline,batches),task=evolutionTaskKey(baseline,goals);
      const alternative=hashObject(["gs-code/evolution-alternative-v1",task,candidate]);
      cases.set(key,{id:key,baseline,candidate,task,alternative,profile:p});
      add(byTask,task,key);add(byBaseline,baseline,key);add(byFamily,p.family,key);
      for(const computation of p.keys)add(byComputation,computation,key);
      cursor++;
    }
  }
  function resolve(input){
    if((input.experiment===undefined)===(input.baseline===undefined)||input.experiment&&input.goals!==undefined)
      r7_anaFail("supply exactly one experiment or a baseline with optional goals");
    synchronize();
    if(input.experiment){
      const c=cases.get(input.experiment);
      if(!c)r7_anaFail("unknown experiment "+input.experiment);
      return {...c};
    }
    const {baseline,program,goals}=prepare(input.baseline,input.goals);
    const task=evolutionTaskKey(baseline,goals);
    return {baseline,task,profile:profiles.get(baseline)??profile(program)};
  }
  function evidenceState(key){
    return relationStatus(evidenceFor(key),evaluatorIdentity());
  }
  function describe(c){
    return {experiment:c.id,baseline:c.baseline,candidate:c.candidate,task:c.task,alternative:c.alternative,
      proposals:unique(linksFor(c.id)),evidence:evidenceState(c.id)};
  }
  function related(raw){
    const input=relatedSchema.parse(raw),query=resolve(input),found=new Set();
    for(const set of [byTask.get(query.task),byBaseline.get(query.baseline),byFamily.get(query.profile.family),
      ...query.profile.keys.map(k=>byComputation.get(k))]){
      for(const key of set??[])found.add(key);
    }
    const qkeys=new Set(query.profile.keys),items=[];
    const ranks={"exact-task":0,"same-baseline":1,"computation-family":2,"shared-computation":3};
    for(const key of found){
      if(!isActiveExperiment(key))continue;
      const c=cases.get(key);
      const shared=c.profile.keys.filter(k=>qkeys.has(k)).length;
      const relation=c.task===query.task?"exact-task":c.baseline===query.baseline?"same-baseline":
        query.profile.family&&c.profile.family===query.profile.family?"computation-family":"shared-computation";
      items.push({...describe(c),relation,sharedComputations:shared,
        baselineFunctions:c.profile.functions,knownComputations:c.profile.covered});
    }
    items.sort((a,b)=>ranks[a.relation]-ranks[b.relation]||b.sharedComputations-a.sharedComputations||
      a.experiment.localeCompare(b.experiment));
    return {task:query.task,baseline:query.baseline,baselineFunctions:query.profile.functions,
      knownComputations:query.profile.covered,...paginate(items,input),
      scope:"Exact tasks share one canonical baseline and conjunction of typed goals. Computation matches are search evidence only, not transferable proof or performance equivalence."};
  }
  function compare(raw){
    const input=compareSchema.parse(raw),query=resolve(input);
    const objectiveKeys=input.objectives.map(o=>hashObject([o.source,o.name,o.unit]));
    if(new Set(objectiveKeys).size!==objectiveKeys.length)r7_anaFail("duplicate objective");
    if(input.objectives.some(o=>o.source==="reported")&&!input.measurement)
      r7_anaFail("reported metrics require an exact measurement context and reproduction");
    const evaluator=evaluatorIdentity(),items=[],groups=new Map(),batches=new Map();
    for(const key of byTask.get(query.task)??[]){
      if(!isActiveExperiment(key))continue;
      const c=cases.get(key);
      if(!groups.has(c.alternative))groups.set(c.alternative,[]);
      groups.get(c.alternative).push(key);
    }
    for(const keys of groups.values()){
      const members=sorted(keys),c=cases.get(members[0]);
      const evidence=members.flatMap(evidenceFor),observations=members.flatMap(observationsFor);
      const item={...describe(c),experiments:members,proposals:unique(members.flatMap(linksFor)),
        evidence:relationStatus(evidence,evaluator)};
      if(item.evidence.status!=="positive"){
        items.push({...item,assessment:"not-semantically-established"});continue;
      }
      const native=evidence.filter(e=>e.evaluator===evaluator&&e.verdict==="positive")
        .map(e=>({id:e.id,metrics:read(e.id,batches).body.report.metrics}));
      const reported=input.objectives.some(o=>o.source==="reported")?observations.map(e=>read(e.id,batches))
        .filter(r=>r.body.context===input.measurement.context&&r.body.reproduction===input.measurement.reproduction)
        .map(r=>({id:r.id,metrics:r.body.metrics})):[];
      const metrics=input.objectives.map(o=>{
        const samples=[];
        for(const entry of o.source==="native"?native:reported)
          for(const metric of entry.metrics)if(metric.name===o.name&&metric.unit===o.unit)samples.push({id:entry.id,metric});
        return interval(o,samples);
      });
      const complete=metrics.every(m=>m.status==="measured");
      items.push({...item,assessment:complete?"comparable":"incomplete-metrics",metrics,
        ...(complete?{baselineRelation:compareBaseline(metrics)}:{})});
    }
    const comparable=items.filter(i=>i.assessment==="comparable");
    // A dominator's worst-cost vector is lexicographically earlier than
    // its target's (with at least one strict component). Dominance is
    // transitive, so compare only against the preceding nondominated set.
    // This avoids a full pairwise matrix on catalogs with a small frontier.
    const ranked=comparable.map(item=>({item,worst:item.metrics.map(m=>costRange(m.range,m.objective.direction)[1])}));
    ranked.sort((a,b)=>{
      for(let i=0;i<a.worst.length;i++){
        if(a.worst[i]!==b.worst[i])return a.worst[i]<b.worst[i]?-1:1;
      }
      return a.item.alternative.localeCompare(b.item.alternative);
    });
    const frontier=[];
    for(const {item:a} of ranked){
      const dominator=frontier.find(b=>dominates(b.metrics,a.metrics));
      a.pareto=dominator?"dominated":"frontier";
      if(dominator)a.dominatedBy=dominator.alternative;
      else frontier.push(a);
    }
    const order={comparable:0,"incomplete-metrics":1,"not-semantically-established":2};
    items.sort((a,b)=>order[a.assessment]-order[b.assessment]||
      Number(b.pareto==="frontier")-Number(a.pareto==="frontier")||a.experiment.localeCompare(b.experiment));
    return {task:query.task,baseline:query.baseline,objectives:input.objectives,
      ...(input.measurement?{measurement:input.measurement}:{}),comparable:comparable.length,
      experiments:[...groups.values()].reduce((n,keys)=>n+keys.length,0),
      paretoFrontier:sorted(frontier.map(i=>i.alternative)),...paginate(items,input),
      scope:"Exact task and current semantic-positive evidence only. Native metrics are derived; reported metrics are attributed claims matched by context and reproduction. Dominance is conservative over recorded ranges, not statistical confidence or automatic selection."};
  }
  return Object.freeze({related,compare});
}

// --- merged from src/evolution-exchange.mjs (R7) ---
// Transport-independent, selective, pull-only replication of published
// evidence. The private evolution journal is never exposed as a peer.

export const evolutionPeerSchema="gs-code/evolution-peer-v1";
const version=evolutionPeerSchema,batchSize=64,pinnedRoots=8;
// Select a cold bulk scan only for a small enough working set. Larger
// catalogs continue through bounded dependency-closed Merkle batches.
const scanRecords=2048,scanBytes=16*1024*1024;
const maxMessageBytes=64*1024*1024;
const r7_exId=z.string().regex(/^[0-9a-f]{64}$/),r7_exPrefix=z.string().regex(/^[0-9a-f]{0,64}$/);
const batch=z.strictObject({root:r7_exId,ids:z.array(r7_exId).min(1).max(batchSize)});
const scanInput=z.strictObject({root:r7_exId,after:r7_exId.optional()});
const nodeInput=z.strictObject({root:r7_exId,r7_exPrefix});
export const syncFields={peer:z.string().min(1),mirror:z.string().min(1).optional(),scope:z.enum(["research","knowledge"]).optional()};
const bytes=value=>Buffer.byteLength(JSON.stringify(canonical(value)));
const error=message=>{throw new Error("GS evolution exchange: "+message);};
export class EvolutionSnapshotChanged extends Error{
  constructor(){super("GS evolution exchange: catalog snapshot changed; retry pull");this.name="EvolutionSnapshotChanged";}
}
function identities(directory){
  if(!existsSync(directory))return [];
  return readdirSync(directory,{withFileTypes:true}).filter(e=>e.name.endsWith(".json")).map(e=>{
    if(!e.isFile()||! /^[0-9a-f]{64}\.json$/.test(e.name))error("invalid catalog filename");
    return e.name.slice(0,-5);
  }).sort();
}
export function createCatalogPeer(directory){
  directory=path.resolve(directory);
  if(!existsSync(directory))error("catalog directory does not exist");
  let inventory,keys=[];
  const snapshots=new Map();
  function root(){
    const next=identities(directory);
    // Most synchronizations are append-only. Reuse cached subtree hashes.
    if(!inventory)inventory=createEvolutionInventory(next);
    else{
      const set=new Set(next);
      if(keys.some(k=>!set.has(k)))inventory=createEvolutionInventory(next);
      else for(const k of next)if(!inventory.has(k))inventory.add(k);
    }
    keys=next;
    const node=inventory.summary(),hash=node.hash;
    // Recent immutable roots remain readable during concurrent publication.
    snapshots.delete(hash);snapshots.set(hash,{inventory:inventory.snapshot(),keys:next});
    while(snapshots.size>pinnedRoots)snapshots.delete(snapshots.keys().next().value);
    return {schema:version,inventory:inventorySchema,root:node};
  }
  function pinned(hash){
    const snapshot=snapshots.get(hash);
    if(!snapshot)throw new EvolutionSnapshotChanged();
    return snapshot;
  }
  function recordsFor(known,ids){
    return {schema:bundleSchema,records:ids.map(r7_exId=>{
        if(!known.has(r7_exId))error("record absent from pinned catalog");
        let raw;
        try{raw=readFileSync(path.join(directory,r7_exId+".json"),"utf8");}
        catch(e){if(e.code==="ENOENT")throw new EvolutionSnapshotChanged();throw e;}
        const r=validateEvolutionRecord(JSON.parse(raw));
        if(r.id!==id||!portableEvolutionKind(r.kind))error("invalid portable catalog record");
        return r;
      })};
  }
  return Object.freeze({
    root,
    node(input){const {root,r7_exPrefix}=nodeInput.parse(input);return pinned(root).inventory.node(r7_exPrefix);},
    records(input){
      const {root,ids}=batch.parse(input),known=pinned(root).inventory;
      if(new Set(ids).size!==ids.length)error("duplicate requested record");
      return recordsFor(known,ids);
    },
    scan(input){
      const {root,after}=scanInput.parse(input),snapshot=pinned(root),keys=snapshot.keys;
      let lo=0,hi=keys.length;
      if(after!==undefined)while(lo<hi){
        const mid=Math.floor((lo+hi)/2);
        if(keys[mid]<=after)lo=mid+1;else hi=mid;
      }
      const page=keys.slice(lo,lo+batchSize);
      return recordsFor(snapshot.inventory,page);
    }
  });
}
async function readBody(stream){
  const chunks=[];let total=0;
  for await(const chunk of stream){
    const buffer=Buffer.from(chunk);
    total+=buffer.length;
    if(total>maxMessageBytes)error("peer message exceeds transport capacity");
    chunks.push(buffer);
  }
  return JSON.parse(Buffer.concat(chunks,total).toString("utf8"));
}
// Serves only a selected catalog, never source directories, arbitrary files
// or the local journal. No remote write/execute endpoint is exposed.
export function createEvolutionPeerServer(directory){
  const peer=createCatalogPeer(directory);
  return createServer(async(req,res)=>{
    function send(status,value){
      const data=JSON.stringify(value);
      res.writeHead(status,{"content-type":"application/json; charset=utf-8","content-length":Buffer.byteLength(data),
        "cache-control":"no-store"});
      res.end(data);
    }
    try{
      const url=new URL(req.url,"http://localhost");
      if(req.method==="GET"&&url.pathname==="/v1/root")send(200,peer.root());
      else if(req.method==="GET"&&url.pathname==="/v1/node")
        send(200,peer.node({root:url.searchParams.get("root"),prefix:url.searchParams.get("r7_exPrefix")}));
      else if(req.method==="POST"&&url.pathname==="/v1/records")
        send(200,peer.records(await readBody(req)));
      else if(req.method==="GET"&&url.pathname==="/v1/scan")
        send(200,peer.scan({root:url.searchParams.get("root"),...(url.searchParams.has("after")?{after:url.searchParams.get("after")}:{})}));
      else send(404,{error:"Unknown GS exchange operation"});
    }catch(e){send(e instanceof EvolutionSnapshotChanged?409:400,{error:String(e.message)});}
  });
}
export function openEvolutionPeer(address){
  if(!/^https?:\/\//i.test(address))return createCatalogPeer(address);
  const url=new URL(address);
  if(url.username||url.password||url.search||url.hash)error("use a peer base URL");
  url.pathname=url.pathname.replace(/\/+$/,"")+"/";
  async function request(endpoint,body){
    const target=new URL(endpoint,url);
    const reply=await fetch(target,{method:body===undefined?"GET":"POST",redirect:"error",
      ...(body===undefined?{}:{headers:{"content-type":"application/json"},body:JSON.stringify(body)}),
      signal:AbortSignal.timeout(30000)});
    if(!reply.ok){
      await reply.body?.cancel();
      if(reply.status===409)throw new EvolutionSnapshotChanged();
      error("peer returned HTTP "+reply.status);
    }
    return readBody(reply.body);
  }
  return {root:()=>request("v1/root"),
    node:({root,r7_exPrefix})=>request("v1/node?"+new URLSearchParams({root,r7_exPrefix})),
    records:input=>request("v1/records",input),
    scan:({root,after})=>request("v1/scan?"+new URLSearchParams({root,...(after?{after}:{})}))};
}
function validateBatch(value,ids,scope){
  if(value?.schema!==bundleSchema||!Array.isArray(value.records)||value.records.length!==ids.length)
    error("invalid peer record batch");
  const expected=new Set(ids),result=[];
  for(const item of value.records){
    const record=validateEvolutionRecord(item);
    if(!exchangeEvolutionKind(record.kind,scope)||!expected.delete(record.id))error("unexpected peer record");
    result.push(record);
  }
  if(expected.size)error("missing peer record");
  return result;
}
// The store supplies a local-only membership index. Only the source's
// published prefixes and identities are sent to the peer. Local knowledge
// never appears in requests. Missing dependency closures are fetched in
// bounded batches and verified by the existing import transaction.
export async function pullEvolution({peer,knowledge,importBundle,read,mirror,coveredRoots,scope="research"}){
  const source=typeof peer==="string"?openEvolutionPeer(peer):peer;
  // A preexisting mirror is not evidence that the private store has
  // imported it. Compare only identities present in both places.
  const mirrorIndex=mirror===undefined?undefined:createEvolutionInventory(
    identities(path.resolve(mirror)).filter(r7_exId=>knowledge.has(r7_exId)));
  const advertised=await source.root();
  if(advertised?.schema!==version||advertised.inventory!==inventorySchema)error("unsupported exchange protocol");
  const root=verifyInventorySummary(advertised.root,{prefix:""});
  const view=mirrorIndex??knowledge;
  const stats={root:root.hash,sourceRecords:root.count,nodesReceived:0,recordsReceived:0,
    reusedLocal:0,inserted:0,skippedForgotten:0,mirrored:0,receiptsCompared:0,divergentReceipts:0,knowledgeChecked:0,batches:0,
    descriptorBytes:bytes(advertised),recordBytes:0,requestBodyBytes:0,requests:1,skippedSubtrees:0};
  const pending=new Set(),descriptors=new Map();
  const result=()=>({schema:"gs-code/evolution-sync-result-v1",...stats,
    ...(scope==="knowledge"?{selection:"knowledge"}:{}),
    scope:"Reconciled a selected published catalog. Warm Merkle pulls transfer missing identities; a near-empty receiver can use a verified bulk scan. Native evidence is independently checked; reported measurements remain observations. Byte counters cover JSON response bodies and record-request JSON, excluding HTTP headers. Optional mirror contains selected published records, not the private journal."});
  function covered(){
    const h=view.summary();
    return h.hash===root.hash&&h.count===root.count||!mirrorIndex&&coveredRoots?.get(root.hash)===root.count;
  }
  if(covered()){stats.skippedSubtrees++;return {...result(),strategy:"covered"};}
  // For a near-empty receiver, a sequential page scan avoids transferring
  // Merkle leaf identities twice. A complete scan is verified against the
  // advertised root before any of its records become durable.
  if(source.scan&&root.count>=batchSize&&root.count<=scanRecords&&knowledge.size<=root.count/16&&(!mirrorIndex||mirrorIndex.size<=root.count/16)){
    const received=new Map(),scanInventory=createEvolutionInventory();
    let after,tooLarge=false;
    while(received.size<root.count){
      const reply=await source.scan({root:root.hash,...(after===undefined?{}:{after})});
      stats.requests++;stats.recordBytes+=bytes(reply);
      if(reply?.schema!==bundleSchema||!Array.isArray(reply.records)||!reply.records.length||reply.records.length>batchSize)
        error("invalid peer scan page");
      for(const raw of reply.records){
        const record=validateEvolutionRecord(raw);
        if(!exchangeEvolutionKind(record.kind,scope)||after!==undefined&&record.id<=after)
          error("invalid or unordered peer scan record");
        after=record.id;scanInventory.add(record.id);received.set(record.id,record);
      }
      stats.recordsReceived+=reply.records.length;
      if(received.size>root.count)error("peer scan exceeds advertised count");
      if(stats.recordBytes>scanBytes){tooLarge=true;break;}
    }
    if(!tooLarge){
      const summary=scanInventory.summary();
      if(summary.hash!==root.hash||summary.count!==root.count)error("peer scan did not match advertised root");
      // A selected mirror must contain a closed published graph, not
      // implicitly acquire dependencies from unrelated local knowledge.
      if(mirrorIndex)for(const r of received.values())for(const [dep] of evolutionReferences(r))
        if(!received.has(dep)&&!mirrorIndex.has(dep))error("dependency absent from advertised catalog");
      const missing=[...received.values()].filter(r=>!knowledge.has(r.id));
      if(missing.length){
        const receipt=await importBundle({schema:bundleSchema,records:missing});
        stats.batches++;stats.inserted+=receipt.inserted;stats.skippedForgotten+=receipt.skippedForgotten??0;stats.receiptsCompared+=receipt.reproductions.length;
        stats.divergentReceipts+=receipt.reproductions.filter(r=>!r.matched).length;
        stats.knowledgeChecked+=receipt.knowledgeChecked??0;
      }
      if(mirrorIndex){
        const publication={schema:bundleSchema,records:[...received.values()]};
        const saved=writeEvolutionCatalog(mirror,publication);stats.mirrored=saved.inserted;
      }
      rememberRoot();
      return {...result(),strategy:"scan"};
    }
    stats.scanFallback=true;
  }
  async function getNode(expected){
    const known=descriptors.get(expected.prefix);
    if(known)return verifyInventoryNode(known,expected);
    const received=await source.node({root:root.hash,prefix:expected.prefix});
    const child=verifyInventoryNode(received,expected);
    descriptors.set(child.prefix,child);
    stats.nodesReceived++;stats.requests++;stats.descriptorBytes+=bytes(received);
    return child;
  }
  async function ensurePublished(key){
    let node=await getNode(root);
    while(!node.ids){
      const next=node.children.find(c=>key.startsWith(c.prefix));
      if(!next)error("dependency absent from advertised catalog");
      node=await getNode(next);
    }
    if(!node.ids.includes(key))error("dependency absent from advertised catalog");
  }
  async function importMissing(wanted){
    const all=new Map(),todo=new Set(wanted);
    // Retrieve each reachable record at most once in this batch. The
    // dependency graph is validated by importBundle, including record kind.
    while(todo.size){
      const fetchIds=[];
      for(const key of todo){
        todo.delete(key);
        if(all.has(key)||mirrorIndex?.has(key)&&knowledge.has(key))continue;
        if(!knowledge.has(key)||mirrorIndex)await ensurePublished(key);
        if(knowledge.has(key)){
          if(!mirrorIndex)continue;
          const record=read(key);
          if(record?.id!==key||!exchangeEvolutionKind(record.kind,scope))error("invalid local portable record");
          all.set(key,record);stats.reusedLocal++;
          for(const [dep] of evolutionReferences(record))if(!mirrorIndex.has(dep))todo.add(dep);
        }else{
          fetchIds.push(key);
          if(fetchIds.length===batchSize)break;
        }
      }
      if(!fetchIds.length)continue;
      const request={root:root.hash,ids:fetchIds};
      const reply=await source.records(request);
      stats.requests++;stats.requestBodyBytes+=bytes(request);
      const records=validateBatch(reply,fetchIds,scope);
      stats.recordsReceived+=records.length;stats.recordBytes+=bytes(reply);
      for(const record of records){
        all.set(record.id,record);
        for(const [dep] of evolutionReferences(record))
          if(!all.has(dep)&&(!knowledge.has(dep)||mirrorIndex&&!mirrorIndex.has(dep)))todo.add(dep);
      }
    }
    if(!all.size)return;
    const bundle={schema:bundleSchema,records:[...all.values()]};
    const receipt=await importBundle(bundle);
    stats.batches++;stats.inserted+=receipt.inserted;stats.skippedForgotten+=receipt.skippedForgotten??0;
    stats.receiptsCompared+=receipt.reproductions.length;
    stats.divergentReceipts+=receipt.reproductions.filter(r=>!r.matched).length;
    stats.knowledgeChecked+=receipt.knowledgeChecked??0;
    if(mirrorIndex){
      const result=writeEvolutionCatalog(mirror,bundle);
      stats.mirrored+=result.inserted;
      for(const r of all.values())mirrorIndex.add(r.id);
    }
  }
  async function flush(){
    if(!pending.size)return;
    const wanted=[...pending].filter(r7_exId=>!view.has(r7_exId));
    pending.clear();
    if(wanted.length)await importMissing(wanted);
  }
  async function visit(node){
    const local=view.summary(node.prefix);
    if(local.hash===node.hash&&local.count===node.count){stats.skippedSubtrees++;return;}
    if(node.ids){
      for(const id of node.ids)if(!view.has(r7_exId)){
        pending.add(inventoryIdentity(r7_exId));
        if(pending.size>=batchSize)await flush();
      }
    }else for(const expected of node.children){
      const local=view.summary(expected.prefix);
      if(local.hash===expected.hash&&local.count===expected.count){stats.skippedSubtrees++;continue;}
      await visit(await getNode(expected));
    }
  }
  await visit(await getNode(root));await flush();
  rememberRoot();
  return {...result(),strategy:"merkle"};
  // Only a completely reconciled root can be cached as covered. Local
  // knowledge grows monotonically; mirrors may be changed independently.
  function rememberRoot(){
    if(coveredRoots){
      coveredRoots.delete(root.hash);coveredRoots.set(root.hash,root.count);
      while(coveredRoots.size>256)coveredRoots.delete(coveredRoots.keys().next().value);
    }
  }
}

// --- merged from src/evolution-evaluator-identity.mjs (R9) ---
// Scoped invalidation of the exact executable evidence evaluator.
// Provenance-only computed resource reads in the proof cache and arithmetic
// timing code do not run with the evaluator's native/no-disk/no-feedback
// configuration. Other opaque resource loads conservatively include the
// tree until their input dependencies are established.
let scope;
export const evaluatorIndexPath=new URL("./generated/evolution-evaluator-index.json",import.meta.url);
export function buildEvaluatorScope({previous}={}){
  const root=fileURLToPath(new URL("./",import.meta.url)),lock=fileURLToPath(new URL("../package-lock.json",import.meta.url));
  const graph=nativeModuleClosure({root,entries:["evolution-evaluator.mjs"],lock,previous,derivedIndexes:["generated/evolution-evaluator-index.json"],
    provenanceReaders:[
      {module:"native-proof-cache.mjs",function:"fingerprint"},
      {module:"native-arithmetic-feedback.mjs",function:"localEnvironment"}
    ]});
  return {...graph,identity:hashObject(["gs-code/evolution-evaluator-v2",graph.identity])};
}
export function evaluatorScope(){
  if(scope)return scope;
  let previous;
  try{previous=JSON.parse(readFileSync(evaluatorIndexPath,"utf8"));}
  catch(error){if(error.code!=="ENOENT"&&!(error instanceof SyntaxError))throw error;}
  const {index,...graph}=buildEvaluatorScope({previous});
  scope=Object.freeze(Object.fromEntries(Object.entries(graph).map(([key,value])=>[key,Array.isArray(value)?Object.freeze(value):value])));
  return scope;
}
export const evaluatorIdentity=()=>evaluatorScope().identity;

// --- merged from src/evolution-evaluator.mjs (R9) ---
// Exact native evaluator semantics. Research storage, scheduling and UI are
// deliberately outside this executable dependency graph.

const _evId=z.string().regex(/^[a-f0-9]{64}$/),_evText=z.string().trim().min(1),_evJson=z.json();
export const evolutionMetric=z.strictObject({name:_evText,unit:_evText,baseline:z.number().finite(),candidate:z.number().finite()});
const _evMetric=evolutionMetric;
const _evEqual=(a,b)=>JSON.stringify(canonical(a))===JSON.stringify(canonical(b));
const _evFail=msg=>{throw new Error("GS evolution: "+msg);};
const _evOwn=(o,k)=>Object.hasOwn(o,k);
const _evVerdict=z.enum(["positive","negative","inconclusive"]);
export const evolutionEvidenceBody=z.strictObject({experiment:_evId,evaluator:_evId,report:z.strictObject({
  verdict:_evVerdict,behavior:z.strictObject({status:_evText,identical:z.number().int().nonnegative(),
    functions:z.array(_evJson),unexpectedChanges:z.number().int().nonnegative(),unresolved:z.number().int().nonnegative()}),
  goals:z.strictObject({status:_evText,goals:z.array(_evJson)}).optional(),
  contracts:z.strictObject({status:_evText,functions:z.array(_evJson)}),
  certificates:z.array(_evJson),metrics:z.array(_evMetric),scope:_evText})});
export function assertProgram(record){
  const p=validateNativeProgram(record.body.program);
  const wire=isNativeProgramGraph(record.body.program)?exportNativeProgramGraph(p):p;
  if(!_evEqual(wire,record.body.program))_evFail("program is not canonical");
  return p;
}
function _evRow(value){
  const result={};
  for(const k of ["name","function","goal","goalHash","status","counterexample"])
    if(_evOwn(value,k))result[k]=value[k];
  return result;
}
export async function evaluateEvolutionExperiment(record,get){
  const {baseline,candidate,goals}=record.body;
  const before=assertProgram(get(baseline)),after=assertProgram(get(candidate));
  const intended=goals?[...new Set(goals.map(g=>g.function))]:[];
  const verifier=await createNativeVerifier({solver:"native",proofSpace:false});
  try{
    const behavior=await verifier.compareBehavior(before,after,{intendedChanges:intended});
    const task=goals?await verifier.verifyGoals(before,after,goals):undefined;
    const contracts=await verifier.checkProgram(after);
    const certificates=[];
    for(const f of behavior.functions){
      if(f.status!=="preserved"||!f.certificateAvailable)continue;
      const selector={kind:"behavior",function:f.name};
      const result=await verifier.relationCertificate(before,after,selector);
      if(result.status!=="available")continue;
      const checked=verifyNativeRelationCertificate(before,after,selector,result.certificate);
      if(checked.status!=="verified")_evFail("independent certificate check failed for "+f.name);
      certificates.push({kind:"behavior",function:f.name,certificate:result.certificate});
    }
    for(let i=0;i<(task?.goals.length??0);i++){
      if(task.goals[i].status!=="proven"||!task.goals[i].certificateAvailable)continue;
      const selector={kind:"goal",goal:goals[i]};
      const result=await verifier.relationCertificate(before,after,selector);
      if(result.status!=="available")continue;
      if(verifyNativeRelationCertificate(before,after,selector,result.certificate).status!=="verified")
        _evFail("independent goal certificate check failed");
      certificates.push({kind:"goal",index:i,certificate:result.certificate});
    }
    for(const f of contracts.functions){
      if(f.status!=="proven"||!f.certificateAvailable)continue;
      const result=await verifier.certificate(after,f.name);
      if(result.status!=="available")continue;
      if(verifyNativeCertificate(after,f.name,result.certificate).status!=="verified")
        _evFail("independent contract certificate check failed for "+f.name);
      certificates.push({kind:"contract",function:f.name,certificate:result.certificate});
    }
    const unexpected=behavior.functions.filter(f=>!intended.includes(f.name)&&["changed","interface-changed"].includes(f.status));
    // A goal does not authorize arbitrary unproved collateral behavior.
    const unresolved=behavior.functions.filter(f=>["unknown","unreachable"].includes(f.status));
    const contractFailed=contracts.functions.some(f=>f.status==="failed");
    const contractUnknown=contracts.functions.some(f=>["unknown","unreachable"].includes(f.status));
    const verdict=unexpected.length||task?.status==="failed"||contractFailed?"negative":
      unresolved.length||task&&task.status!=="proven"||contractUnknown?"inconclusive":"positive";
    const report={verdict,behavior:{status:behavior.status,identical:behavior.identical,
      functions:behavior.functions.map(_evRow),unexpectedChanges:unexpected.length,unresolved:unresolved.length},
      ...(task?{goals:{status:task.status,goals:task.goals.map(_evRow)}}:{}),contracts:{status:contracts.status,functions:contracts.functions.map(_evRow)},certificates,
      metrics:[{name:"emitted-js-size",unit:"bytes",
        baseline:Buffer.byteLength(compileNativeModule(before).source),
        candidate:Buffer.byteLength(compileNativeModule(after).source)}],
      scope:"Native return values and definedness on baseline-defined inputs, explicit typed result goals when supplied and candidate declared contracts. Positive refers to semantic checks, not measured performance or whole-application correctness."};
    return report;
  }finally{await verifier.close();}
}

// --- Merged from src/evolution.mjs (GS-CODE-RETIRE-ROOT-MJS-MASS-CLUSTER-R12) ---
// A derived community agenda over the existing immutable evidence graph.
// Work identities name semantic gaps, not individual agents or retries.
// No second queue, database, external coordinator or per-agent log.

const _r12g1_id=z.string().regex(/^[a-f0-9]{64}$/),_r12g1_count=z.number().int().nonnegative();
export const researchAreas=["language","compiler","proof","runtime","storage","agent","interop","ecosystem","other"];
const actionNames=["verify","reassess-evidence","resolve-conflict","investigate-proof","explore-alternative","reconcile-measurements","measure","reproduce-report","design-experiment"];
const areaFilter=z.array(z.enum(researchAreas)).optional();
export const agendaFields={areas:areaFilter,actions:z.array(z.enum(actionNames)).optional(),offset:_r12g1_count.optional(),limit:_r12g1_count.optional(),economics:economicRequest.optional()};
export const advanceFields={work:_r12g1_id.optional(),areas:areaFilter,economics:economicRequest.optional()};
const agendaRequest=z.strictObject(agendaFields);
const _r12g1_unique=values=>[...new Set(values)].sort();
const _r12g1_add=(map,key,value)=>{if(!map.has(key))map.set(key,[]);map.get(key).push(value);};
const hints={
  "reassess-evidence":"Reconsider the locally reviewed result or reproduce it explicitly with fresh evidence.",
  verify:"Independently derive the current evaluator's semantic evidence for this exact candidate.",
  "resolve-conflict":"Investigate inconsistent conclusive receipts. Reproduce the discrepancy before treating either result as established.",
  "investigate-proof":"Identify unresolved obligations and develop a stronger proof or counterexample; repeating the same evaluator is not new evidence.",
  "explore-alternative":"Use the recorded negative result or unproved target to construct a different candidate and test the same mathematical task.",
  "reconcile-measurements":"Reproduce the disputed metric with a controlled common workload; retain both results and investigate the differing assumptions.",
  measure:"Measure an established candidate under a reproducible comparable workload, including the resource tradeoffs that matter.",
  "reproduce-report":"Independently reproduce the reported experiment or develop a runnable native example. Report the actual result, including divergence.",
  "design-experiment":"Turn the hypothesis into a minimal reproducible experiment, independent correctness criterion and comparison baseline."
};
export function buildCommunityAssessment(records,evaluator,{hasInactiveEvidence=()=>false}={}){
  const proposals=new Map(),experiments=new Map(),evidence=new Map(),observations=new Map(),links=new Map(),
    proposalReports=new Map(),signals=new Map(),groups=new Map(),covered=new Set(),items=[],findings=[],intents=[],activeRecords=new Set();
  for(const r of records){
    activeRecords.add(r.id);
    if(r.kind==="intent")intents.push(r);
    if(r.kind==="proposal")proposals.set(r.id,r);
    else if(r.kind==="experiment")experiments.set(r.id,r);
    else if(r.kind==="evidence")_r12g1_add(evidence,r.experiment,r);
    else if(r.kind==="link")_r12g1_add(links,r.experiment,r.proposal);
    else if(r.kind==="observation"){
      _r12g1_add(proposalReports,r.proposal,r);
      if(r.experiment){_r12g1_add(observations,r.experiment,r);_r12g1_add(links,r.experiment,r.proposal);}
    }else if(r.kind==="friction")_r12g1_add(signals,r.proposal,r);
  }
  const cases=new Map();
  for(const [proposal,rows] of signals){
    cases.set(proposal,{current:new Set(rows.filter(r=>r.evaluator===evaluator).map(r=>r.caseHash)).size,
      total:new Set(rows.map(r=>r.caseHash)).size});
  }
  for(const r of experiments.values()){
    const task=evolutionTaskKey(r.baseline,r.goals),alternative=hashObject(["gs-code/evolution-alternative-v1",task,r.candidate]);
    if(!groups.has(alternative))groups.set(alternative,{alternative,task,members:[]});
    groups.get(alternative).members.push(r.id);
  }
  const establishedTasks=new Set();
  for(const group of groups.values()){
    group.proposals=_r12g1_unique(group.members.flatMap(k=>links.get(k)??[])).filter(k=>proposals.has(k));
    for(const k of group.proposals)covered.add(k);
    group.evidence=group.members.flatMap(k=>evidence.get(k)??[]);
    group.reports=group.members.flatMap(k=>observations.get(k)??[]);
    const assessment=assessSemanticEvidence(group.evidence,evaluator);
    group.current=assessment.current;group.verdict=assessment.status;
    const common={task:group.task,experiments:_r12g1_unique(group.members),proposals:group.proposals};
    if(group.verdict==="conflict")findings.push(qualityFinding("semantic-conflict",group.alternative,
      assessment.current.filter(r=>r.verdict!=="inconclusive").map(r=>r.id),{...common,
        next:"Independently investigate conflicting conclusive receipts for the same typed alternative."}));
    if(assessment.divergent.length)findings.push(qualityFinding("evaluator-disagreement",group.alternative,
      [...assessment.current.filter(r=>r.verdict===group.verdict),...assessment.divergent].map(r=>r.id),
      {...common,currentVerdict:group.verdict,historical:_r12g1_unique(assessment.divergent.map(r=>r.id)),
        next:"Inspect the changed proof obligations or counterexamples. Historical verdicts do not override a current result."}));
    if(assessment.historical.length&&["missing","inconclusive"].includes(assessment.status))
      findings.push(qualityFinding("historical-evidence",group.alternative,assessment.historical.map(r=>r.id),
        {...common,next:assessment.status==="missing"?"Re-derive current semantic evidence for this exact alternative.":
          "Current replay is inconclusive; seek a stronger proof or counterexample instead of relying on the historical verdict."}));
    group.measurementIssues=measurementDisagreements(group.reports);
    group.nativeMeasurementIssues=nativeMeasurementDisagreements(group.reports,group.evidence,evaluator);
    for(const issue of group.nativeMeasurementIssues)findings.push(qualityFinding("native-metric-disagreement",group.alternative,
      [issue.observation,...issue.receipts],{...common,...issue,
        next:"The reported deterministic metric differs from the current independently computed value. Review or correct the observation; keep semantic validity separate."}));
    for(const issue of group.measurementIssues)findings.push(qualityFinding("measurement-disagreement",group.alternative,
      [...issue.increase,...issue.decrease],{...common,...issue,next:hints["reconcile-measurements"]}));
    if(group.verdict==="positive")establishedTasks.add(group.task);
  }
  function work(action,key,proposalIds,extra={}){
    if(!proposalIds.length)return;
    const sorted=[...proposalIds].sort((a,b)=>(cases.get(b)?.current??0)-(cases.get(a)?.current??0)||
      (cases.get(b)?.total??0)-(cases.get(a)?.total??0)||a.localeCompare(b)),p=proposals.get(sorted[0]);
    const localCases=sorted.reduce((n,k)=>Math.max(n,cases.get(k)?.current??0),0);
    items.push({id:hashObject(["gs-code/community-work-v1",evaluator,action,key]),action,automatic:action==="verify",
      proposal:p.id,area:p.area,areas:_r12g1_unique(sorted.map(k=>proposals.get(k).area)),linkedProposals:sorted.length,
      problem:p.problem,hypothesis:p.hypothesis,localCases,...extra,next:hints[action]});
  }
  for(const group of groups.values()){
    if(!group.proposals.length)continue;
    const members=[...group.members].sort(),experiment=members[0];
    const e=group.current.length?group.current:group.evidence;
    const refs=_r12g1_unique(e.map(r=>r.id));
    const base={experiment,task:group.task,alternative:group.alternative,equivalentExperiments:members.length,
      semanticStatus:group.verdict,receipts:refs.slice(0,4),receiptCount:refs.length};
    let action;
    if(group.verdict==="missing")action=members.some(hasInactiveEvidence)?"reassess-evidence":"verify";
    else if(group.verdict==="conflict")action="resolve-conflict";
    else if(group.verdict==="inconclusive")action="investigate-proof";
    else if(group.verdict==="negative"){
      if(!establishedTasks.has(group.task))action="explore-alternative";
    }else if(group.measurementIssues.length||group.nativeMeasurementIssues.length)action="reconcile-measurements";
    else if(!group.reports.some(r=>r.reproducible&&r.metricCount>0&&r.outcome!=="inconclusive"))action="measure";
    if(action)work(action,group.alternative,group.proposals,{...base,reportedMeasurements:group.reports.filter(r=>r.metricCount>0).length,
      ...(group.measurementIssues.length||group.nativeMeasurementIssues.length?{measurementDisagreements:group.measurementIssues.length,nativeMetricDisagreements:group.nativeMeasurementIssues.length}:{})});
  }
  for(const p of proposals.values()){
    if(covered.has(p.id))continue;
    const reports=(proposalReports.get(p.id)??[]).sort((a,b)=>Number(b.reproducible)-Number(a.reproducible)||
      b.metricCount-a.metricCount||a.id.localeCompare(b.id));
    if(reports.length)work("reproduce-report",p.id,[p.id],{observation:reports[0].id,reportedObservations:reports.length});
    else work("design-experiment",p.id,[p.id],{});
  }
  const issuesByRecord=new Map(),historicalByRecord=new Map(),goalGroups=new Map();
  for(const finding of findings){
    const keys=finding.kind==="native-metric-disagreement"?[finding.observation]:
      finding.kind==="evaluator-disagreement"?finding.historical:finding.records;
    for(const key of keys)_r12g1_add(finding.kind==="historical-evidence"?historicalByRecord:issuesByRecord,key,finding.id);
  }
  for(const intent of intents){
    const refs=intent.evidence??[],inactive=refs.filter(ref=>!activeRecords.has(ref.id)).map(ref=>ref.id);
    const issues=_r12g1_unique(refs.flatMap(ref=>issuesByRecord.get(ref.id)??[]));
    if(inactive.length)findings.push(qualityFinding("inactive-support",intent.id,inactive,
      {next:"Reconsider this rationale using its surviving evidence or new experiments."}));
    const historical=refs.filter(ref=>historicalByRecord.has(ref.id));
    if(historical.length)findings.push(qualityFinding("historical-support",intent.id,historical.map(ref=>ref.id),
      {issues:_r12g1_unique(historical.flatMap(ref=>historicalByRecord.get(ref.id))),
        next:"The linked proof has not been reproduced by the current evaluator; verify its exact alternative."}));
    if(issues.length)findings.push(qualityFinding("disputed-support",intent.id,refs.filter(ref=>issuesByRecord.has(ref.id)).map(ref=>ref.id),
      {issues,next:"Review the linked evidence disagreement before relying on this rationale."}));
    if(intent.category==="decision"&&!refs.length)findings.push(qualityFinding("unsupported-decision",intent.id,[],
      {next:"Treat the rationale as an attributed engineering opinion; seek evidence when the decision matters."}));
    if(intent.category==="goal"){
      const key=hashObject(["gs-code/parallel-goals-v1",intent.component,intent.program,intent.functionName??null]);
      _r12g1_add(goalGroups,key,intent);
    }
  }
  for(const [key,rows] of goalGroups){
    if(new Set(rows.map(r=>r.task?.goalsHash??r.objective)).size<2)continue;
    const ids=_r12g1_unique(rows.map(r=>r.id));
    findings.push(qualityFinding("parallel-goals",key,ids,{intents:ids,component:rows[0].component,
      next:"Compare independently selected objectives. They may be complementary, alternatives or incompatible; do not infer priority from record counts."}));
  }
  const rank=new Map(actionNames.map((a,i)=>[a,i]));
  items.sort((a,b)=>Number(b.automatic)-Number(a.automatic)||b.localCases-a.localCases||
    rank.get(a.action)-rank.get(b.action)||a.id.localeCompare(b.id));
  const distinct=[...new Map(findings.map(f=>[f.id,f])).values()];
  distinct.sort((a,b)=>a.kind.localeCompare(b.kind)||a.id.localeCompare(b.id));
  return {items,findings:distinct};
}
export function buildCommunityAgenda(records,evaluator,options){
  return buildCommunityAssessment(records,evaluator,options).items;
}
export function selectCommunityAgenda(items,evaluator,revision,input={}){
  const {areas,actions,offset=0,limit=8}=agendaRequest.parse(input);
  const selected=items.filter(w=>(areas===undefined||w.areas.some(a=>areas.includes(a)))&&
    (actions===undefined||actions.includes(w.action)));
  const byArea={},byAction={};
  for(const item of selected){
    byArea[item.area]=(byArea[item.area]??0)+1;
    byAction[item.action]=(byAction[item.action]??0)+1;
  }
  return {schema:"gs-code/community-agenda-v1",evaluator,revision,total:selected.length,
    automatic:selected.filter(w=>w.automatic).length,byArea,byAction,offset,
    remaining:Math.max(0,selected.length-offset-limit),items:structuredClone(selected.slice(offset,offset+limit)),
    scope:"Derived from the local and imported evidence graph. Work is grouped by canonical typed alternative; suggestions are research gaps, not proof of defects or global ownership."};
}

// --- Merged from src/evolution.mjs (GS-CODE-RETIRE-ROOT-MJS-MASS-CLUSTER-R13) ---
// Canonical local module dependency identity. The graph is derived from
// the actual host syntax, not an independently maintained source manifest.
// Runtime data passed to a function belongs to that function's input key.
// Zero external dependencies: uses built-in JS/TS lexical scanner instead of TypeScript.

const script=/\.(?:mjs|cjs|js|mts|cts|ts)$/;
const source=/\.(?:mjs|cjs|js|mts|cts|ts|gs|py|json|wasm|c|h)$/;
const _r13g1_sorted=values=>[...values].sort();

const CONTROL_WORDS=new Set([
  "if","else","for","while","do","switch","case","default","catch","finally",
  "with","try","return","throw","typeof","void","delete","await","yield",
  "new","super","in","instanceof","of","as","is","extends","implements",
  "import","export","function","class","let","const","var","debugger","break","continue"
]);

const REGEX_PREV_KEYWORDS=new Set([
  "return","throw","case","delete","void","typeof","yield","await","in",
  "instanceof","of","new","else","do","export","default"
]);

function isIdentStart(c){
  return (c>=65&&c<=90)||(c>=97&&c<=122)||c===95||c===36||c>=128;
}
function isIdentPart(c){
  return isIdentStart(c)||(c>=48&&c<=57);
}
function isWs(c){
  return c===32||c===9||c===10||c===13||c===11||c===12||c===0xfeff||c===0xa0;
}

function unescapeString(raw,quote){
  if(!raw.includes("\\"))return raw;
  let out="";
  for(let i=0;i<raw.length;i++){
    const ch=raw[i];
    if(ch!=="\\"){out+=ch;continue;}
    if(i+1>=raw.length)break;
    const next=raw[++i];
    if(next==="n")out+="\n";
    else if(next==="r")out+="\r";
    else if(next==="t")out+="\t";
    else if(next==="b")out+="\b";
    else if(next==="f")out+="\f";
    else if(next==="v")out+="\v";
    else if(next==="0")out+="\0";
    else if(next==="\n"||next==="\r"){
      if(next==="\r"&&raw[i+1]==="\n")i++;
    }else if(next==="x"&&i+2<raw.length){
      const hex=raw.slice(i+1,i+3);
      const code=parseInt(hex,16);
      if(!Number.isNaN(code)){out+=String.fromCharCode(code);i+=2;}else out+=next;
    }else if(next==="u"){
      if(raw[i+1]==="{"){
        const end=raw.indexOf("}",i+2);
        if(end!==-1){
          const code=parseInt(raw.slice(i+2,end),16);
          if(!Number.isNaN(code)){out+=String.fromCodePoint(code);i=end;}else out+=next;
        }else out+=next;
      }else if(i+4<raw.length){
        const hex=raw.slice(i+1,i+5);
        const code=parseInt(hex,16);
        if(!Number.isNaN(code)){out+=String.fromCharCode(code);i+=4;}else out+=next;
      }else out+=next;
    }else if(next===quote||next==="\\"||next==="'"||next==="\""||next==="`"){
      out+=next;
    }else{
      out+=next;
    }
  }
  return out;
}

function canStartRegex(prev){
  if(!prev)return true;
  if(prev.type==="ident")return REGEX_PREV_KEYWORDS.has(prev.value);
  if(prev.type==="str"||prev.type==="tpl"||prev.type==="num"||prev.type==="regex")return false;
  if(prev.type==="punct"){
    const v=prev.value;
    if(v===")"||v==="]"||v==="++"||v==="--")return false;
    return true;
  }
  return true;
}

function tokenizeModule(text,name){
  const tokens=[];
  const n=text.length;
  let i=0;
  let lineStart=true;
  const tplBraceStack=[];

  if(n>=2&&text[0]==="#"&&text[1]==="!"){
    while(i<n&&text[i]!=="\n"&&text[i]!=="\r")i++;
  }

  while(i<n){
    const c=text.charCodeAt(i);
    if(isWs(c)){
      if(c===10||c===13)lineStart=true;
      i++;
      continue;
    }
    // Single-line comment
    if(c===47&&text.charCodeAt(i+1)===47){
      i+=2;
      while(i<n&&text.charCodeAt(i)!==10&&text.charCodeAt(i)!==13)i++;
      continue;
    }
    // Block comment
    if(c===47&&text.charCodeAt(i+1)===42){
      i+=2;
      const start=i;
      let closed=false;
      while(i+1<n){
        if(text.charCodeAt(i)===42&&text.charCodeAt(i+1)===47){i+=2;closed=true;break;}
        i++;
      }
      if(!closed)throw Error("Native module identity: invalid source "+name);
      void start;
      continue;
    }
    // String literal
    if(c===34||c===39){
      const quote=text[i++];
      const start=i;
      let closed=false;
      while(i<n){
        const ch=text.charCodeAt(i);
        if(ch===92){i+=2;continue;}
        if(text[i]===quote){closed=true;break;}
        if(ch===10||ch===13)throw Error("Native module identity: invalid source "+name);
        i++;
      }
      if(!closed)throw Error("Native module identity: invalid source "+name);
      const raw=text.slice(start,i++);
      tokens.push({type:"str",value:unescapeString(raw,quote),lineStart});
      lineStart=false;
      continue;
    }
    // Template literal
    if(c===96){
      i++;
      const start=i;
      let hasExpr=false;
      let closed=false;
      while(i<n){
        const ch=text.charCodeAt(i);
        if(ch===92){i+=2;continue;}
        if(ch===36&&text.charCodeAt(i+1)===123){
          const raw=text.slice(start,i);
          tokens.push({type:"tpl_head",value:raw,lineStart});
          tplBraceStack.push(1);
          i+=2;
          hasExpr=true;
          lineStart=false;
          break;
        }
        if(ch===96){closed=true;break;}
        i++;
      }
      if(hasExpr)continue;
      if(!closed)throw Error("Native module identity: invalid source "+name);
      const raw=text.slice(start,i++);
      tokens.push({type:"tpl",value:unescapeString(raw,"`"),lineStart});
      lineStart=false;
      continue;
    }
    // Template expression closing brace
    if(c===125&&tplBraceStack.length>0){
      const depth=tplBraceStack[tplBraceStack.length-1]-1;
      if(depth===0){
        tplBraceStack.pop();
        i++;
        const start=i;
        let hasExpr=false;
        let closed=false;
        while(i<n){
          const ch=text.charCodeAt(i);
          if(ch===92){i+=2;continue;}
          if(ch===36&&text.charCodeAt(i+1)===123){
            tokens.push({type:"tpl_mid",value:text.slice(start,i),lineStart:false});
            tplBraceStack.push(1);
            i+=2;
            hasExpr=true;
            break;
          }
          if(ch===96){closed=true;break;}
          i++;
        }
        if(hasExpr)continue;
        if(!closed)throw Error("Native module identity: invalid source "+name);
        tokens.push({type:"tpl_tail",value:text.slice(start,i++),lineStart:false});
        lineStart=false;
        continue;
      }else{
        tplBraceStack[tplBraceStack.length-1]=depth;
      }
    }else if(c===123&&tplBraceStack.length>0){
      tplBraceStack[tplBraceStack.length-1]++;
    }
    // Regex literal vs division
    if(c===47&&canStartRegex(tokens[tokens.length-1])){
      let j=i+1;
      let inClass=false;
      let valid=false;
      while(j<n){
        const ch=text.charCodeAt(j);
        if(ch===10||ch===13)break;
        if(ch===92){j+=2;continue;}
        if(ch===91)inClass=true;
        else if(ch===93)inClass=false;
        else if(ch===47&&!inClass){valid=true;j++;break;}
        j++;
      }
      if(valid){
        while(j<n&&isIdentPart(text.charCodeAt(j)))j++;
        tokens.push({type:"regex",value:text.slice(i,j),lineStart});
        i=j;
        lineStart=false;
        continue;
      }
    }
    // Identifier / keyword
    if(isIdentStart(c)){
      const start=i++;
      while(i<n&&isIdentPart(text.charCodeAt(i)))i++;
      tokens.push({type:"ident",value:text.slice(start,i),lineStart});
      lineStart=false;
      continue;
    }
    // Number
    if(c>=48&&c<=57){
      const start=i++;
      while(i<n){
        const ch=text.charCodeAt(i);
        if((ch>=48&&ch<=57)||(ch>=65&&ch<=90)||(ch>=97&&ch<=122)||ch===95)i++;
        else if(ch===46&&text.charCodeAt(i+1)!==46)i++;
        else break;
      }
      tokens.push({type:"num",value:text.slice(start,i),lineStart});
      lineStart=false;
      continue;
    }
    // Multi-char punctuation needed for regex/call/spread/arrow accuracy
    const two=text.slice(i,i+2);
    const three=text.slice(i,i+3);
    if(three==="..."||three==="==="||three==="!=="||three===">>>"){
      tokens.push({type:"punct",value:three,lineStart});
      i+=3;
      lineStart=false;
      continue;
    }
    if(two==="=>"||two==="?."||two==="++"||two==="--"||two==="&&"||two==="||"||two==="??"||
       two==="=="||two==="!="||two==="<="||two===">="||two==="+="||two==="-="||two==="*="||
       two==="/="||two==="%="||two==="<<"||two===">>"){
      tokens.push({type:"punct",value:two,lineStart});
      i+=2;
      lineStart=false;
      continue;
    }
    tokens.push({type:"punct",value:text[i++],lineStart});
    lineStart=false;
  }
  if(tplBraceStack.length>0)throw Error("Native module identity: invalid source "+name);
  return tokens;
}

const isStringToken=t=>t&&(t.type==="str"||t.type==="tpl");
const isDotLike=t=>t&&t.type==="punct"&&(t.value==="."||t.value==="?.");

export function scanModuleSource(text,name){
  const tokens=tokenizeModule(text,name);
  const imports=new Set(),assets=new Set(),externals=new Set(),readers=new Set();
  let opaque=false;

  function recordSpecifier(tok){
    if(!isStringToken(tok)){opaque=true;return;}
    const spec=tok.value;
    if(spec.startsWith(".")){imports.add(spec);return;}
    if(isBuiltin(spec))return;
    if(spec.startsWith("/")||spec.startsWith("file:")||spec.startsWith("#")){opaque=true;return;}
    externals.add(spec);
  }

  function nearestNamedFunction(stack){
    for(let k=stack.length-1;k>=0;k--){
      if(stack[k].fnName)return stack[k].fnName;
    }
    return "<anonymous>";
  }

  // Track brace blocks and nearest named enclosing function
  const braceStack=[];
  let pendingFnName=null;
  let parenDepth=0;

  for(let i=0;i<tokens.length;i++){
    const t=tokens[i];
    const prev=tokens[i-1];

    // Track paren depth so destructured parameter `{...}` does not consume `pendingFnName`
    if(t.type==="punct"&&t.value==="(")parenDepth++;
    else if(t.type==="punct"&&t.value===")"&&parenDepth>0)parenDepth--;

    // Brace tracking for enclosing function name
    if(t.type==="punct"&&t.value==="{"){
      if(parenDepth===0){
        braceStack.push({fnName:pendingFnName});
        pendingFnName=null;
      }else{
        braceStack.push({fnName:null});
      }
    }else if(t.type==="punct"&&t.value==="}"){
      if(braceStack.length>0)braceStack.pop();
      else throw Error("Native module identity: invalid source "+name);
      if(parenDepth===0)pendingFnName=null;
    }

    // Track getters/setters/object/class method shorthand: `name(...) {`
    if(parenDepth===0&&t.type==="ident"&&!CONTROL_WORDS.has(t.value)&&!isDotLike(prev)&&
       tokens[i+1]?.type==="punct"&&tokens[i+1].value==="("&&
       (prev?.type==="punct"&&(prev.value==="{"||prev.value===","||prev.value===";")||
        prev?.type==="ident"&&(prev.value==="get"||prev.value==="set"||prev.value==="async"||prev.value==="static"))){
      let k=i+2,pd=1;
      while(k<tokens.length&&pd>0){
        if(tokens[k].type==="punct"&&tokens[k].value==="(")pd++;
        else if(tokens[k].type==="punct"&&tokens[k].value===")")pd--;
        k++;
      }
      if(tokens[k]?.type==="punct"&&tokens[k].value==="{"){
        pendingFnName=t.value;
      }
    }

    // Track named function declarations / expressions: `function name(`
    if(t.type==="ident"&&t.value==="function"&&!isDotLike(prev)){
      let j=i+1;
      if(tokens[j]?.type==="punct"&&tokens[j].value==="*")j++;
      if(tokens[j]?.type==="ident"&&tokens[j+1]?.type==="punct"&&tokens[j+1].value==="("){
        pendingFnName=tokens[j].value;
      }else if(tokens[j]?.type==="punct"&&(tokens[j].value==="("||tokens[j].value==="<")){
        // Check `const name = function(` or `name: function(`
        if(prev?.type==="punct"&&(prev.value==="="||prev.value===":")){
          const nameTok=tokens[i-2];
          if(nameTok?.type==="ident"&&!CONTROL_WORDS.has(nameTok.value))pendingFnName=nameTok.value;
        }else if(prev?.type==="ident"&&prev.value==="async"&&tokens[i-2]?.type==="punct"&&(tokens[i-2].value==="="||tokens[i-2].value===":")){
          const nameTok=tokens[i-3];
          if(nameTok?.type==="ident"&&!CONTROL_WORDS.has(nameTok.value))pendingFnName=nameTok.value;
        }
      }
    }

    // Arrow functions have no `.name` node in TS AST, matching original scanner parity.

    // Static import declaration: `import ... from "spec"` or `import "spec"`
    if(t.type==="ident"&&t.value==="import"&&!isDotLike(prev)){
      const next=tokens[i+1];
      // Dynamic import(`spec`)
      if(next?.type==="punct"&&next.value==="("){
        const arg=tokens[i+2];
        const after=tokens[i+3];
        if(isStringToken(arg)&&after?.type==="punct"&&(after.value===")"||after.value===",")){
          recordSpecifier(arg);
        }else{
          opaque=true;
        }
        continue;
      }
      // `import.meta`
      if(next?.type==="punct"&&next.value===".")continue;
      // Side-effect `import "spec"`
      if(isStringToken(next)){
        recordSpecifier(next);
        i+=1;
        continue;
      }
      // `import ... from "spec"` (skip balanced `{ ... }` so we don't hit keywords inside)
      let j=i+1;
      let bDepth=0;
      let foundFrom=false;
      while(j<tokens.length){
        const tok=tokens[j];
        if(tok.type==="punct"&&tok.value==="{")bDepth++;
        else if(tok.type==="punct"&&tok.value==="}"){if(bDepth>0)bDepth--;else break;}
        else if(bDepth===0&&tok.type==="punct"&&tok.value===";")break;
        else if(bDepth===0&&tok.type==="ident"&&tok.value==="from"&&isStringToken(tokens[j+1])){
          recordSpecifier(tokens[j+1]);
          i=j+1;
          foundFrom=true;
          break;
        }else if(bDepth===0&&tok.type==="ident"&&tok.value==="from"){
          opaque=true;
          foundFrom=true;
          break;
        }
        j++;
      }
      void foundFrom;
      continue;
    }

    // Static export re-export: `export { ... } from "spec"` / `export * from "spec"` / `export type { ... } from "spec"`
    if(t.type==="ident"&&t.value==="export"&&!isDotLike(prev)){
      const next=tokens[i+1];
      if(!next)continue;
      const isStar=next.type==="punct"&&next.value==="*";
      const isBrace=next.type==="punct"&&next.value==="{";
      const isTypeBrace=next.type==="ident"&&next.value==="type"&&tokens[i+2]?.type==="punct"&&tokens[i+2].value==="{";
      const isTypeStar=next.type==="ident"&&next.value==="type"&&tokens[i+2]?.type==="punct"&&tokens[i+2].value==="*";
      if(isStar||isBrace||isTypeBrace||isTypeStar){
        let j=i+1;
        let bDepth=0;
        while(j<tokens.length){
          const tok=tokens[j];
          if(tok.type==="punct"&&tok.value==="{")bDepth++;
          else if(tok.type==="punct"&&tok.value==="}"){
            if(bDepth>0){
              bDepth--;
              if(bDepth===0){
                if(tokens[j+1]?.type==="ident"&&tokens[j+1].value==="from"){
                  recordSpecifier(tokens[j+2]);
                  i=j+2;
                }
                break;
              }
            }else break;
          }else if(bDepth===0&&tok.type==="punct"&&tok.value===";")break;
          else if(bDepth===0&&tok.type==="ident"&&tok.value==="from"){
            recordSpecifier(tokens[j+1]);
            i=j+1;
            break;
          }
          j++;
        }
      }
      continue;
    }

    // `require(...)` and `require.resolve(...)`
    if(t.type==="ident"&&t.value==="require"&&!isDotLike(prev)&&
       !(prev?.type==="ident"&&(prev.value==="function"||prev.value==="class"))){
      const next=tokens[i+1];
      if(next?.type==="punct"&&next.value==="("){
        const arg=tokens[i+2];
        const after=tokens[i+3];
        if(isStringToken(arg)&&after?.type==="punct"&&(after.value===")"||after.value===",")){
          recordSpecifier(arg);
        }else{
          opaque=true;
        }
        continue;
      }
      if(next?.type==="punct"&&next.value==="."&&tokens[i+2]?.type==="ident"&&tokens[i+2].value==="resolve"&&
         tokens[i+3]?.type==="punct"&&tokens[i+3].value==="("){
        const arg=tokens[i+4];
        const after=tokens[i+5];
        if(isStringToken(arg)&&after?.type==="punct"&&(after.value===")"||after.value===",")){
          recordSpecifier(arg);
        }else{
          opaque=true;
        }
        continue;
      }
    }

    // `new URL(arg, import.meta.url)`
    if(t.type==="ident"&&t.value==="new"&&!isDotLike(prev)&&
       tokens[i+1]?.type==="ident"&&tokens[i+1].value==="URL"&&
       tokens[i+2]?.type==="punct"&&tokens[i+2].value==="("){
      // Find top-level comma separating arg1 and arg2
      let j=i+3;
      let pDepth=1,bDepth=0,brDepth=0;
      let commaIdx=-1;
      while(j<tokens.length&&pDepth>0){
        const tok=tokens[j];
        if(tok.type==="punct"){
          if(tok.value==="(")pDepth++;
          else if(tok.value===")")pDepth--;
          else if(tok.value==="{")bDepth++;
          else if(tok.value==="}")bDepth--;
          else if(tok.value==="[")brDepth++;
          else if(tok.value==="]")brDepth--;
          else if(tok.value===","&&pDepth===1&&bDepth===0&&brDepth===0){
            if(commaIdx===-1)commaIdx=j;
            else{commaIdx=-2;break;}
          }
        }
        j++;
      }
      const closeIdx=j-1;
      if(commaIdx>0&&closeIdx===commaIdx+6&&
         tokens[commaIdx+1]?.type==="ident"&&tokens[commaIdx+1].value==="import"&&
         tokens[commaIdx+2]?.type==="punct"&&tokens[commaIdx+2].value==="."&&
         tokens[commaIdx+3]?.type==="ident"&&tokens[commaIdx+3].value==="meta"&&
         tokens[commaIdx+4]?.type==="punct"&&tokens[commaIdx+4].value==="."&&
         tokens[commaIdx+5]?.type==="ident"&&tokens[commaIdx+5].value==="url"){
        if(commaIdx===i+4&&isStringToken(tokens[i+3])){
          if(tokens[i+3].value.startsWith("."))assets.add(tokens[i+3].value);
        }else if(!(commaIdx===i+4&&isStringToken(tokens[i+3]))){
          readers.add(nearestNamedFunction(braceStack));
        }
      }
    }
  }

  if(braceStack.length!==0)throw Error("Native module identity: invalid source "+name);
  return {imports:_r13g1_sorted(imports),assets:_r13g1_sorted(assets),packages:_r13g1_sorted(externals),opaque,readers:_r13g1_sorted(readers)};
}

export function nativeModuleClosure({root,entries,lock,resources=[],previous,provenanceReaders=[],derivedIndexes=[]}){
  const base=path.resolve(root),files=new Map(),scanned=new Set(),nodes=new Map(),
    packages=new Set(),opaqueImports=[],computedResources=[],opaqueResources=[];
  const known=new Map((previous?.schema==="gs-code/native-module-index-v2"&&Array.isArray(previous.nodes)?previous.nodes.filter(n=>n&&typeof n.name==="string"):[]).map(n=>[n.name,n]));
  let parsed=0,reused=0;
  const provenance=new Set(provenanceReaders.map(r=>r.module+":"+r.function));
  const metadata=new Set(derivedIndexes.map(name=>path.resolve(base,name)));
  const relative=file=>path.relative(base,file).split(path.sep).join("/");
  function include(file,asModule=false){
    file=path.resolve(file);
    const name=relative(file);
    if(name===".."||name.startsWith("../")||path.isAbsolute(name))throw Error("Native module identity: input outside source root");
    let bytes;
    if(!files.has(name)){bytes=readFileSync(file);files.set(name,digest(bytes));}
    if(!asModule||!script.test(file)||scanned.has(name))return;
    scanned.add(name);
    const prior=known.get(name);
    let node;
    if(prior?.digest===files.get(name)&&["imports","assets","packages","readers"].every(k=>Array.isArray(prior[k])&&prior[k].every(x=>typeof x==="string"))&&typeof prior.opaque==="boolean"){
      node=prior;reused++;
    }else{
      parsed++;
      const found=scanModuleSource((bytes??readFileSync(file)).toString("utf8"),name);
      node={name,digest:files.get(name),imports:found.imports,assets:found.assets,
        packages:found.packages,opaque:found.opaque,readers:found.readers};
    }
    nodes.set(name,node);
    if(node.opaque)opaqueImports.push(name);
    for(const reader of node.readers){
      computedResources.push(name+":"+reader);
      if(!provenance.has(name+":"+reader))opaqueResources.push(name+":"+reader);
    }
    for(const spec of node.packages)packages.add(spec);
    for(const spec of node.imports)include(path.resolve(path.dirname(file),spec),true);
    for(const spec of node.assets){
      const target=path.resolve(path.dirname(file),spec);
      if(statSync(target).isFile())include(target,script.test(target));
    }
  }
  for(const entry of entries)include(path.resolve(base,entry),true);
  for(const resource of resources)include(path.resolve(base,resource),script.test(resource));
  // A nonliteral module import cannot be resolved statically. Preserve
  // conservative invalidation for that source tree instead of guessing.
  if(opaqueImports.length||opaqueResources.length){
    function walk(dir){
      for(const e of readdirSync(dir,{withFileTypes:true})){
        const file=path.join(dir,e.name);
        if(e.isDirectory())walk(file);
        else if(e.isFile()&&source.test(e.name)&&!metadata.has(file))include(file);
      }
    }
    walk(base);
  }
  const dependencies=_r13g1_sorted(files.keys()).map(name=>[name,files.get(name)]),
    lockDigest=lock===undefined?undefined:(existsSync(lock)?digest(readFileSync(lock)):"none");
  return {identity:hashObject(["gs-code/native-module-closure-v1",dependencies,lockDigest,
      process.versions.node,process.versions.v8]),
    files:dependencies.map(([name])=>name),packages:_r13g1_sorted(packages),
    mode:opaqueImports.length||opaqueResources.length?"conservative-tree":"module-closure",
    opaqueImports:_r13g1_sorted(new Set(opaqueImports)),computedResources:_r13g1_sorted(new Set(computedResources)),
    opaqueResources:_r13g1_sorted(new Set(opaqueResources)),parsed,reused,
    index:{schema:"gs-code/native-module-index-v2",nodes:_r13g1_sorted(nodes.keys()).map(key=>nodes.get(key))}};
}

// --- Merged from src/evolution-algorithm.mjs (GS-CODE-RETIRE-ROOT-MJS-MASS-CLUSTER-R14) ---
// Closed algorithm graphs reuse the existing learned record space. A
// source call graph contributes a shared typed computation, not names or
// source declarations. Total ordinary calls can be substituted without
// losing eager argument definedness. Receiving edits remain body edits.

export const algorithmSchema="gs-code/evolution-algorithm-v1";
const _r14_0_baseSlot="$base",_r14_0_compare=(a,b)=>a<b?-1:a>b?1:0;
const graphRoot=pattern=>"algorithm:"+hashObject(pattern);
const _r14_0_identityOf=r=>hashObject([algorithmSchema,r.signature,r.relative,r.pattern,r.template]);
const signatureOf=r=>hashObject([r.inputTypes,r.resultType]);
const namesOf=fn=>new Map(fn.parameters.map((p,i)=>["arg."+p.name,"$"+i]));
function relative(root){
  return mapNativeExpressionGraph([root],(n,args)=>n.op==="var"&&n.name===_r14_0_baseSlot||Boolean(args?.some(Boolean)))[0];
}
export function algorithmGoalTransitions(goals,fn){
  const names=namesOf(fn);names.set("before.result",_r14_0_baseSlot);
  const result=new Map();
  for(const goal of goals){
    const [guard,...post]=goal.graph?shareEncodedNativeExpressionGraph(goal.graph):[goal.when,...goal.ensures];
    if(guard.op!=="literal"||guard.value!==true)continue;
    for(const predicate of post)for(const root of nativeExactGoalResults(predicate)){
      if(root.type!==fn.resultType||!root.args?.length)continue;
      const [normalized]=mapNativeExpressionGraph([root],(n,args)=>n.op==="var"?{...n,name:names.get(n.name)}:
        args===undefined?n:{...n,args});
      const pattern=encodeNativeExpressionGraph([normalized]),key=graphRoot(pattern);
      result.set(key,{root:key,pattern,relative:relative(normalized)});
    }
  }
  return [...result.values()].sort((a,b)=>_r14_0_compare(a.root,b.root));
}

// Expand a closed acyclic call graph by positional substitution. The memo
// shares repeated invocations with identical actual DAG roots; expansion
// never enumerates repeated expression paths. The source function's old
// body is a distinguished input only when the exact goal uses it.
function stableBaseDependencies(fn,old,next){
  const seen=new Set(),pending=nativeDependencies(fn);
  while(pending.length){
    const name=pending.pop();
    if(seen.has(name))continue;
    seen.add(name);
    const previous=old.get(name),current=next.get(name);
    if(!previous||previous.semanticHash!==current?.semanticHash)return false;
    pending.push(...nativeDependencies(previous));
  }
  return true;
}
function closeBody(before,after,program,usesBase,old,functions){
  const memo=new Map();
  const oldHash=usesBase&&stableBaseDependencies(before,old,functions)?nativeExpressionObjectHash(before.body):undefined;
  let work=0,expanded=0;
  const exhausted=Symbol("algorithm closure work");
  const tick=()=>{if(++work>100000)throw exhausted;};
  function expand(root,env){
    return mapNativeExpressionGraph([root],(node,args)=>{
      tick();

      if(node.op==="var")return env.get(node.name);
      if(args?.some(a=>a===undefined))return;
      if(isNativeInvocation(node)){
        // Iteration carries a named step declaration and cannot be erased
        // by ordinary substitution. Retain the existing native semantics.
        if(node.op!=="call"||!nativeFunctionTotal(program,node.callee))return;
        const fn=functions.get(node.callee);
        if(!fn)return;
        const key=hashObject([node.callee,args.map(nativeExpressionObjectHash)]);
        if(memo.has(key))return memo.get(key);
        const body=expand(fn.body,new Map(fn.parameters.map((p,i)=>[p.name,args[i]])));
        const shared=body?shareNativeExpressionRoots([body])[0]:undefined;
        memo.set(key,shared);expanded++;
        return shared;
      }
      return args===undefined?node:{...node,args};
    })[0];
  }
  try{
    const env=new Map(after.parameters.map((p,i)=>[p.name,{op:"var",type:p.type,name:"$"+i}]));
    // Capture the historical result before expanding dependencies: a
    // callee inside the captured subgraph is not part of the new recipe.
    const base={op:"var",type:before.resultType,name:_r14_0_baseSlot};
    env.set(_r14_0_baseSlot,base);
    const [template]=oldHash===undefined?[after.body]:mapNativeExpressionGraph([after.body],(node,args)=>
      nativeExpressionObjectHash(node)===oldHash?base:args===undefined?node:{...node,args});
    const root=expand(template,env);
    return root?{root,expanded}:undefined;
  }catch(error){if(error===exhausted||error instanceof RangeError)return;throw error;}
}
export function* acceptedAlgorithmAlternatives(before,after,goals){
  const old=new Map(before.functions.map(f=>[f.name,f])),next=new Map(after.functions.map(f=>[f.name,f])),groups=new Map();
  for(const goal of goals){
    if(!groups.has(goal.function))groups.set(goal.function,[]);
    groups.get(goal.function).push(goal);
  }
  for(const [name,list] of groups){
    const a=old.get(name),b=next.get(name);
    if(!a||!b||transitionSignature(a)!==transitionSignature(b)||
      nativeExpressionObjectHash(a.body)===nativeExpressionObjectHash(b.body))continue;
    const closures=new Map();
    for(const target of algorithmGoalTransitions(list,a)){
      if(!closures.has(target.relative))closures.set(target.relative,closeBody(a,b,after,target.relative,old,next));
      const closed=closures.get(target.relative);
      if(!closed)continue;
      const [pattern]=shareEncodedNativeExpressionGraph(target.pattern);
      // Preserve the smaller, stronger polynomial abstraction for the
      // already supported relative ring transformations. A genuine call
      // closure or non-ring computation adds a new algorithmic capability.
      if(!closed.expanded&&isRingTransition(pattern))continue;
      if(!closed.expanded&&relative(closed.root)!==target.relative)continue;
      const recipe={schema:algorithmSchema,signature:transitionSignature(a),inputTypes:a.parameters.map(p=>p.type),
        resultType:a.resultType,relative:target.relative,pattern:target.pattern,
        template:encodeNativeExpressionGraph([closed.root]),parameters:0,root:target.root};
      recipe.identity=_r14_0_identityOf(recipe);
      yield [recipe];
    }
  }
}

// Decode exactly the canonical typed relation and implementation before
// making a synthetic proof obligation. Signatures and derived metadata
// are checked, even if a record's outer content hash is valid.
function _r14_0_decodeRecipe(recipe){
  try{
    if(recipe?.schema!==algorithmSchema||!Array.isArray(recipe.inputTypes)||
      recipe.inputTypes.some(t=>!isNativeType(t))||!isNativeType(recipe.resultType)||
      typeof recipe.relative!=="boolean"||recipe.parameters!==0||
      recipe.signature!==signatureOf(recipe)||recipe.identity!==_r14_0_identityOf(recipe)||
      recipe.root!==graphRoot(recipe.pattern))return;
    const bindings=new Map(recipe.inputTypes.map((type,i)=>["$"+i,type]));
    if(recipe.relative)bindings.set(_r14_0_baseSlot,recipe.resultType);
    const roots=[recipe.pattern,recipe.template].map(graph=>{
      if(graph?.roots?.length!==1)throw new Error("Expected a single algorithm root");
      const [node]=decodeNativeExpressionGraph(graph,bindings);
      if(node.type!==recipe.resultType||hashObject(encodeNativeExpressionGraph([node]))!==hashObject(graph))
        throw new Error("Noncanonical algorithm graph");
      return node;
    });
    if(relative(roots[0])!==recipe.relative)return;
    return roots;
  }catch{return;}
}
export function validAlgorithmRecipe(recipe){return Boolean(_r14_0_decodeRecipe(recipe));}

export async function verifyAlgorithmRecipe(recipe,{resources}={}){
  const roots=_r14_0_decodeRecipe(recipe);if(!roots)return false;
  const parameters=recipe.inputTypes.map((type,i)=>({name:"p"+i,type}));
  if(recipe.relative)parameters.push({name:"base",type:recipe.resultType});
  const names=new Map(recipe.inputTypes.map((_,i)=>["$"+i,"p"+i]));names.set(_r14_0_baseSlot,"base");
  const programs=roots.map(root=>{
    const [body]=mapNativeExpressionGraph([root],(node,args)=>node.op==="var"?{...node,name:names.get(node.name)}:
      args===undefined?node:{...node,args});
    return validateNativeProgram({schema:nativeGraphSchema,functions:[{name:"algorithm",parameters,resultType:recipe.resultType,
      requires:[],ensures:[],body}]});
  });
  const verifier=await createNativeVerifier({solver:"native",proofSpace:false,...(resources?{resources}:{})});
  try{
    const goal="algorithm=before.result",selector={kind:"goal",goal};
    const report=await verifier.verifyGoals(programs[0],programs[1],[goal]);
    if(report.status!=="proven")return false;
    // When the ordinary native verifier emits a portable proof, replay
    // it independently as well. Other constructive native proofs retain
    // the same established status used by the rest of GS.
    const certificate=await verifier.relationCertificate(programs[0],programs[1],selector);
    return certificate.status!=="available"||
      verifyNativeRelationCertificate(programs[0],programs[1],selector,certificate.certificate).status==="verified";
  }finally{await verifier.close();}
}

export function instantiateAlgorithmRecipe(recipe,program,fn,target){
  if(recipe.signature!==transitionSignature(fn)||recipe.root!==target.root||recipe.relative!==target.relative||
    hashObject(recipe.pattern)!==hashObject(target.pattern))return;
  const roots=_r14_0_decodeRecipe(recipe);if(!roots)return;
  const slots=new Map(fn.parameters.map((p,i)=>["$"+i,p.name]));
  const [body]=mapNativeExpressionGraph([roots[1]],(node,args)=>{
    if(node.op==="var")return node.name===_r14_0_baseSlot?fn.body:{...node,name:slots.get(node.name)};
    return args===undefined?node:{...node,args};
  });
  if(nativeExpressionObjectHash(body)===nativeExpressionObjectHash(fn.body))return;
  return {operation:{kind:"replace-expression",target:{function:fn.name,section:"body",path:[]},
    expectedNode:nativeNodeIdentity(program,fn.body),expression:program.schema===nativeGraphSchema?nativeExpressionTransport(body):body},
    role:recipe.identity,relative:recipe.relative,algorithm:{identity:recipe.identity,nodes:recipe.template.nodes.length,
      specification:recipe.root}};
}

// A relational restoration is a universal retraction onto a declared
// result relation. Its base coordinate is an arbitrary *defined* old
// value, not a source expression or a particular example. It shares the
// learned journal, independent admission proof and receiving repair path
// with exact algorithm identities.
export const restorationSchema="gs-code/evolution-restoration-v1";
const resultSlot="$result",truth={op:"literal",type:"bool",value:true};
const _r14_0_variable=(name,type)=>({op:"var",type,name});
const conjunction=terms=>{
  if(!terms.length)return truth;
  while(terms.length>1){
    const next=[];
    for(let i=0;i<terms.length;i+=2)next.push(i+1<terms.length?
      {op:"and",type:"bool",args:[terms[i],terms[i+1]]}:terms[i]);
    terms=next;
  }
  return terms[0];
};
const rewriteNames=(roots,names)=>mapNativeExpressionGraph(roots,(n,args)=>n.op==="var"?
  {...n,name:names.get(n.name)??n.name}:args===undefined?n:{...n,args});
const normalizedGraph=terms=>encodeNativeExpressionGraph(interfaceConjuncts(terms));
const sameTerms=(a,b)=>hashObject(normalizedGraph(a))===hashObject(normalizedGraph(b))||
  semanticView(a).key===semanticView(b).key;
const restorationRoot=pattern=>"restoration:"+hashObject(pattern);
// Derived identities are intentionally not part of learned record hashes.
// Immutable typed arrays own their memoized semantic projection.
const semanticViews=new WeakMap();
function semanticView(terms){
  const cached=semanticViews.get(terms);if(cached)return cached;
  const view=semanticInterfaceView(terms);
  if(Object.isFrozen(terms))semanticViews.set(terms,view);
  return view;
}
export const restorationSemanticKey=target=>semanticView(target.posts).key;
export const restorationSemanticTaskKey=target=>hashObject([target.signature,restorationSemanticKey(target),semanticView(target.requires).key]);
export const restorationSemanticClauses=target=>semanticView(target.posts).terms.map(nativeExpressionObjectHash);
function semanticAdmission(required,available){
  const syntactic=new Set(available.map(nativeExpressionObjectHash));
  if(required.every(e=>syntactic.has(nativeExpressionObjectHash(e))))return true;
  const current=semanticView(available),needed=semanticView(required),
    admitted=new Set(current.terms.map(nativeExpressionObjectHash));
  if(needed.terms.every(e=>admitted.has(nativeExpressionObjectHash(e))))return true;
  // A conjunction is unchanged when the added predicate is already a
  // consequence in the exact normalized fragment. No heuristic model
  // or satisfiability result is used to assert implication.
  return semanticInterfaceView([...current.terms,...needed.terms]).key===current.key;
}
const restorationIdentity=r=>hashObject([restorationSchema,r.signature,r.pattern,r.admission,r.template]);
function preservation(posts,resultType,before=_r14_0_baseSlot,after=resultSlot){
  const old=conjunction(rewriteNames(posts,new Map([[resultSlot,before]])));
  return {op:"or",type:"bool",args:[{op:"not",type:"bool",args:[old]},
    {op:"eq",type:"bool",args:[_r14_0_variable(before,resultType),_r14_0_variable(after,resultType)]}]};
}
// Recognize the ordinary pair of restoration and preservation goals,
// modulo exactly the same conjunction normalization used by composition.
// A restoration request is independent of the source body and receiving
// function name. Retain the full typed contract and task predicate graphs
// in this *syntactic* cache key. Semantic matching remains a separate
// operation; a cached negative recognition cannot hide a different task.
export function restorationRequestKey(fn,goals){
  return hashObject(["gs-code/restoration-request-v1",fn.parameters,fn.resultType,
    fn.requires.map(nativeExpressionObjectHash),fn.ensures.map(nativeExpressionObjectHash),
    goals.map(g=>[g.domain,g.graph??[nativeExpressionObjectHash(g.when),...g.ensures.map(nativeExpressionObjectHash)]])]);
}
export function restorationTarget(fn,goals){
  if(!fn.ensures.length||!goals.some(g=>g.domain==="inputs"))return;
  const names=new Map(fn.parameters.map((p,i)=>[p.name,"$"+i]));names.set("result",resultSlot);
  let callable=false;
  mapNativeExpressionGraph([...fn.requires,...fn.ensures],n=>{callable||=isNativeInvocation(n);});
  if(callable)return;
  const requires=interfaceConjuncts(rewriteNames(fn.requires,names)),posts=interfaceConjuncts(rewriteNames(fn.ensures,names));
  if(!posts.length)return;
  const coordinates=namesOf(fn);coordinates.set("after.result","$after");coordinates.set("before.result","$before");
  const normalized=goals.map(g=>{
    const [when,...ensures]=rewriteNames(g.graph?shareEncodedNativeExpressionGraph(g.graph):[g.when,...g.ensures],coordinates);
    return {domain:g.domain,when,ensures};
  });
  const repair=normalized.some(g=>g.domain==="inputs"&&sameTerms([g.when],requires)&&
    sameTerms(rewriteNames(g.ensures,new Map([["$after",resultSlot]])),posts));
  // The preservation implication is source-order-sensitive syntactically
  // inside its disjunction. Compare the historical original conjunction;
  // its mathematical projection is canonical only at the interface.
  const originalPosts=rewriteNames(fn.ensures,names);
  const preserve=normalized.some(g=>g.domain==="baseline"&&sameTerms([g.when],[])&&
    (sameTerms(g.ensures,[preservation(posts,fn.resultType,"$before","$after")])||
      sameTerms(g.ensures,[preservation(originalPosts,fn.resultType,"$before","$after")])));
  if(!repair||!preserve)return;
  const pattern=encodeNativeExpressionGraph(posts);
  return {signature:transitionSignature(fn),inputTypes:fn.parameters.map(p=>p.type),resultType:fn.resultType,
    root:restorationRoot(pattern),pattern,requires:Object.freeze(requires),posts:Object.freeze(posts)};
}
export function* acceptedRestorationTargets(before,after,goals){
  const next=new Map(after.functions.map(f=>[f.name,f])),groups=new Map();
  for(const goal of goals){
    if(!groups.has(goal.function))groups.set(goal.function,[]);
    groups.get(goal.function).push(goal);
  }
  for(const fn of before.functions){
    const current=next.get(fn.name),list=groups.get(fn.name);
    if(!current||!list||transitionSignature(fn)!==transitionSignature(current)||
      nativeExpressionObjectHash(fn.body)===nativeExpressionObjectHash(current.body))continue;
    const target=restorationTarget(fn,list);
    if(target)yield {...target,sourceFunction:fn,acceptedBodyHash:nativeExpressionObjectHash(current.body)};
  }
}
export function* restorationAlternatives(target){
  const baseline=_r14_0_variable(_r14_0_baseSlot,target.resultType);
  const rows=[{guard:truth,predicates:target.posts}],seen=new Set();
  // Prefer a proof with no admission dependence, then the original
  // admission. Both are checked over every value of the old result.
  for(const body of nativeConstructiveResults({baseline,rows,resultName:resultSlot,isolate:nativeIntegerResultBound,force:true})){
    const template=encodeNativeExpressionGraph([body]);
    for(const requires of [[],target.requires]){
      const admission=encodeNativeExpressionGraph([conjunction(requires)]);
      const recipe={schema:restorationSchema,signature:target.signature,inputTypes:target.inputTypes,
        resultType:target.resultType,relative:true,pattern:target.pattern,admission,template,parameters:0,root:target.root};
      recipe.identity=restorationIdentity(recipe);
      if(seen.has(recipe.identity))continue;
      seen.add(recipe.identity);yield recipe;
    }
  }
}
const residentRestorations=new WeakMap();
function decodeRestoration(recipe){
  const retained=residentRestorations.get(recipe);
  if(retained)return retained;
  try{
    if(recipe?.schema!==restorationSchema||!Array.isArray(recipe.inputTypes)||
      recipe.inputTypes.some(t=>!isNativeType(t))||!isNativeType(recipe.resultType)||
      recipe.relative!==true||recipe.parameters!==0||recipe.signature!==signatureOf(recipe)||
      recipe.identity!==restorationIdentity(recipe)||recipe.root!==restorationRoot(recipe.pattern))return;
    const bindings=new Map(recipe.inputTypes.map((type,i)=>["$"+i,type]));
    const posts=decodeNativeExpressionGraph(recipe.pattern,new Map([...bindings,[resultSlot,recipe.resultType]]));
    const guard=decodeNativeExpressionGraph(recipe.admission,bindings);
    const body=decodeNativeExpressionGraph(recipe.template,new Map([...bindings,[_r14_0_baseSlot,recipe.resultType]]));
    if(!posts.length||posts.some(e=>e.type!=="bool")||guard.length!==1||guard[0].type!=="bool"||
      body.length!==1||body[0].type!==recipe.resultType||
      hashObject(normalizedGraph(posts))!==hashObject(recipe.pattern)||
      hashObject(encodeNativeExpressionGraph(guard))!==hashObject(recipe.admission)||
      hashObject(encodeNativeExpressionGraph(body))!==hashObject(recipe.template))return;
    const requires=interfaceConjuncts(guard);
    if(hashObject(encodeNativeExpressionGraph([conjunction(requires)]))!==hashObject(recipe.admission))return;
    return {posts:Object.freeze(posts),requires:Object.freeze(requires),body:body[0]};
  }catch{return;}
}
export function validRestorationRecipe(recipe){return Boolean(decodeRestoration(recipe));}
// The existing size-bounded recipe cache owns this immutable value.
// Its typed DAG projection follows that lifetime through a weak key;
// arbitrary mutable imports still receive a full validation.
export function prepareRestorationRecipe(recipe){
  const retained=structuredClone(recipe),decoded=decodeRestoration(retained);
  if(!decoded)return;
  const freeze=value=>{
    if(value&&typeof value==="object"){
      for(const child of Object.values(value))freeze(child);
      Object.freeze(value);
    }
    return value;
  };
  freeze(retained);
  residentRestorations.set(retained,decoded);
  return retained;
}
function applicableRestoration(recipe,target){
  if(recipe.signature!==target.signature)return;
  const decoded=decodeRestoration(recipe);if(!decoded)return;
  const exact=recipe.root===target.root&&hashObject(recipe.pattern)===hashObject(target.pattern);
  if(!exact&&semanticView(decoded.posts).key!==semanticView(target.posts).key)return;
  if(semanticAdmission(decoded.requires,target.requires))return decoded;
}
export function restorationApplicable(recipe,target){return Boolean(applicableRestoration(recipe,target));}
// The canonical interface clauses are the inverted index of this
// relation, not individual source program paths.
export function restorationSemanticIndex(recipe){
  const view=semanticInterfaceView(shareEncodedNativeExpressionGraph(recipe.pattern));
  return {key:view.key,clauses:view.terms.map(nativeExpressionObjectHash)};
}
export function restorationClauseKeys(recipe){return shareEncodedNativeExpressionGraph(recipe.pattern).map(nativeExpressionObjectHash);}
// Compose projections over the same typed coordinates. Coverage is a
// search heuristic: even complete coverage does not establish that a
// later projection preserves a previous guarantee. Every emitted
// candidate must still pass the receiving proof, and any durable
// composite is independently certified as a universal retraction.
export function* composeRestorationRecipes(target,available,{step=()=>true,maxIterations=12}={}){
  if(maxIterations<2)return;
  const posts=semanticView(target.posts).terms;
  if(posts.length<2)return;
  const wanted=new Map(posts.map((term,i)=>[nativeExpressionObjectHash(term),1n<<BigInt(i)])),
    all=(1n<<BigInt(wanted.size))-1n;
  const fragments=[],seen=new Set();
  for(const {id,recipe} of available){
    if(!step())return;
    const instance=id+":"+recipe.identity;
    if(seen.has(instance)||recipe.signature!==target.signature)continue;
    seen.add(instance);
    const decoded=decodeRestoration(recipe);
    if(!decoded||!semanticAdmission(decoded.requires,target.requires))continue;
    const keys=semanticView(decoded.posts).terms.map(nativeExpressionObjectHash);
    if(!keys.every(key=>wanted.has(key)))continue;
    const mask=keys.reduce((m,k)=>m|wanted.get(k),0n);
    if(!mask||mask===all)continue;
    fragments.push({id,mask,keys,body:decoded.body,requires:decoded.requires,cost:recipe.template.nodes.length});
  }
  if(fragments.reduce((m,f)=>m|f.mask,0n)!==all)return;
  const size=bits=>{let count=0;while(bits){bits&=bits-1n;count++;}return count;};
  const exhausted=Symbol("restoration composition effort");
  const charge=(n=1)=>{if(!step(n))throw exhausted;};
  const outputs=new Set();
  // Enumerate only paths that add a missing clause. The first candidate
  // greedily uses the broadest cheap fragment; alternate orders remain
  // available lazily if the verifier finds interference.
  function* search(mask,body,requires,chain){
    charge();
    if(mask===all){
      const raw=encodeNativeExpressionGraph([body]),templates=[raw];
      // Independent product updates often create nested intermediate
      // constructors. Reuse the verifier's exact structural observation
      // normalizer to remove them, not a separate projection algebra.
      let compaction;
      if(raw.nodes.some(n=>["record","field","ints","ints_get","ints_set","ints_len","ints_concat"].includes(n.op))&&step(raw.nodes.length)){
        const compact=encodeNativeExpressionGraph([normalizeNativeTotalObservation(body,{maxWork:512})]);
        const before=nativeExpressionGraphStats(raw),after=nativeExpressionGraphStats(compact);
        if(after.nodes<=before.nodes&&after.expandedNodes<=before.expandedNodes&&
          (after.nodes<before.nodes||after.expandedNodes<before.expandedNodes||after.graphBytes<before.graphBytes)){
          templates.unshift(compact);
          compaction={beforeNodes:before.nodes,afterNodes:after.nodes,beforeOccurrences:before.expandedNodes,
            afterOccurrences:after.expandedNodes,beforeBytes:before.graphBytes,afterBytes:after.graphBytes};
        }
      }
      const admission=encodeNativeExpressionGraph([conjunction(interfaceConjuncts(requires))]);
      for(const template of templates){
        const recipe={schema:restorationSchema,signature:target.signature,inputTypes:target.inputTypes,
          resultType:target.resultType,relative:true,pattern:target.pattern,admission,template,parameters:0,root:target.root};
        recipe.identity=restorationIdentity(recipe);
        if(!outputs.has(recipe.identity)){
          outputs.add(recipe.identity);
          yield {recipe,sources:chain.map(f=>f.id),clauses:wanted.size,
            ...(template!==raw&&compaction?{compaction}:{})};
        }
      }
      return;
    }
    if(chain.length>=maxIterations)return;
    const eligible=[];
    for(const f of fragments){
      charge();
      const added=size(f.mask&~mask);
      if(added)eligible.push({f,added});
    }
    eligible.sort((a,b)=>b.added-a.added||a.f.cost-b.f.cost||_r14_0_compare(a.f.id,b.f.id));
    for(const {f} of eligible){
      const [next]=shareNativeExpressionRoots(mapNativeExpressionGraph([f.body],(node,args)=>{
        charge();
        return node.op==="var"&&node.name===_r14_0_baseSlot?body:args===undefined?node:{...node,args};
      }));
      yield* search(mask|f.mask,next,[...requires,...f.requires],[...chain,f]);
    }
  }
  try{yield* search(0n,_r14_0_variable(_r14_0_baseSlot,target.resultType),[],[]);}
  catch(error){if(error!==exhausted)throw error;}
}
// A coordinate is a typed leaf of a product, or an entire non-product
// value. Field names and enclosing products are local wiring, not part
// of a portable mathematical law. Do not confuse a whole record with
// one of its fields or abstract a computed expression as a free input.
function restorationCoordinate(node){
  const path=[],type=node.type;
  if(nativeRecordFields(type))return;
  let root=node;
  while(root.op==="field"){
    const name=root.args?.[1];
    if(name?.op!=="literal"||name.type!=="text"||typeof name.value!=="string"||path.length>=32)return;
    path.unshift(name.value);root=root.args[0];
  }
  if(root.op!=="var")return;
  return {name:root.name,path,type,key:JSON.stringify([root.name,path,type]),expression:node};
}
function coordinateObservations(roots){
  const seen=new Set(),coordinates=new Map(),pending=[...roots];
  while(pending.length){
    const n=pending.pop();
    if(seen.has(n))continue;
    seen.add(n);
    if(seen.size>512||isNativeInvocation(n))return;
    const coordinate=restorationCoordinate(n);
    if(coordinate){coordinates.set(coordinate.key,coordinate);continue;}
    // A record-valued variable consumed as a whole is not a leaf.
    if(n.op==="var")return;
    pending.push(...(n.args??[]));
  }
  return [...coordinates.values()];
}
function coordinateRewrite(roots,bindings){
  // Map children in postorder, but match the original observation,
  // not the rebuilt field path whose root may already be substituted.
  return mapNativeExpressionGraph(roots,(node,args)=>{
    const coordinate=restorationCoordinate(node),replacement=coordinate&&bindings.get(coordinate.key);
    return replacement??(args===undefined?node:{...node,args});
  });
}
const coordinateKey=(name,path,type)=>JSON.stringify([name,path,type]);
function viewForCoordinates(terms,requires,result){
  const observed=coordinateObservations(terms);
  if(!observed)return;
  const inputs=observed.filter(c=>c.name!==resultSlot);
  if(inputs.length>16||observed.some(c=>c.name===resultSlot?c.key!==result.key:!/^\$\d+$/.test(c.name)))return;
  // Canonical order depends on each coordinate's occurrence in the
  // mathematical relation, not its original argument position or path.
  // Equal fingerprints are symmetric candidates; exact relation hashes
  // and the receiving verifier still determine applicability.
  const common=new Map([[result.key,_r14_0_variable(resultSlot,result.type)],
    ...inputs.map(c=>[c.key,_r14_0_variable("$coordinate",c.type)])]);
  const ranked=inputs.map(c=>{
    if(inputs.length===1)return {coordinate:c,rank:""};
    const selected=new Map(common);selected.set(c.key,_r14_0_variable("$selected",c.type));
    return {coordinate:c,rank:semanticInterfaceView(coordinateRewrite(terms,selected)).key};
  }).sort((a,b)=>_r14_0_compare(a.rank,b.rank)||_r14_0_compare(a.coordinate.type,b.coordinate.type)||_r14_0_compare(a.coordinate.key,b.coordinate.key));
  const slots=ranked.map(x=>x.coordinate);
  const bindings=new Map([[result.key,_r14_0_variable(resultSlot,result.type)],
    ...slots.map((c,i)=>[c.key,_r14_0_variable("$"+i,c.type)])]);
  const posts=semanticInterfaceView(coordinateRewrite(terms,bindings)).terms;
  const admission=[];
  let completeAdmission=true;
  for(const term of requires){
    const coords=coordinateObservations([term]);
    if(!coords||coords.some(c=>c.name===resultSlot||!bindings.has(c.key))){completeAdmission=false;continue;}
    admission.push(...coordinateRewrite([term],bindings));
  }
  const inputTypes=slots.map(c=>c.type),pattern=encodeNativeExpressionGraph(posts);
  return {signature:hashObject([inputTypes,result.type]),inputTypes,resultType:result.type,
    root:restorationRoot(pattern),pattern,posts:Object.freeze(posts),
    requires:Object.freeze(semanticInterfaceView(admission).terms),
    slots,result,bindings,completeAdmission};
}
// Independent result coordinates are a product of obligations. A
// coupled observation is deliberately not split into unrelated laws.
export function restorationCoordinateViews(target){
  if(target.posts.length>128||target.requires.length>128)return;
  const posts=semanticView(target.posts).terms,requires=semanticView(target.requires).terms;
  if(!coordinateObservations(posts))return;
  const groups=new Map();
  for(const term of posts){
    const observed=coordinateObservations([term]);
    if(!observed)return;
    const outputs=observed.filter(c=>c.name===resultSlot);
    if(outputs.length!==1)return;
    const result=outputs[0];
    if(!groups.has(result.key))groups.set(result.key,{result,terms:[]});
    groups.get(result.key).terms.push(term);
  }
  const views=[];
  for(const {result,terms} of groups.values()){
    const view=viewForCoordinates(terms,requires,result);
    if(!view)return;
    views.push(view);
  }
  return views.sort((a,b)=>_r14_0_compare(a.result.key,b.result.key));
}
function projectedRecipeTarget(recipe,decoded){
  const views=restorationCoordinateViews({posts:decoded.posts,requires:decoded.requires});
  return views?.length===1&&views[0].completeAdmission?views[0]:undefined;
}
export function restorationCoordinateIndex(recipe){
  const posts=shareEncodedNativeExpressionGraph(recipe.pattern);
  const requires=interfaceConjuncts(shareEncodedNativeExpressionGraph(recipe.admission));
  const view=projectedRecipeTarget(recipe,{posts,requires});
  return view?view.signature+":"+restorationSemanticKey(view):undefined;
}
const label=value=>({op:"literal",type:"text",value});
function coordinateRead(root,path){
  let value=root;
  for(const name of path){
    const field=nativeRecordFields(value.type)?.find(f=>f.name===name);
    if(!field)return;
    value={op:"field",type:field.type,args:[value,label(name)]};
  }
  return value;
}
// Project a verified universal law, not a sample from its former
// implementation. Its output and every original admission predicate
// must depend only on the retained input leaves and selected old result.
export function projectRestorationRecipe(recipe){
  const decoded=decodeRestoration(recipe);if(!decoded)return;
  const view=projectedRecipeTarget(recipe,decoded);if(!view)return;
  const projected=coordinateRead(decoded.body,view.result.path);if(!projected)return;
  const body=normalizeNativeTotalObservation(projected,{maxWork:512});
  const observations=coordinateObservations([body]);if(!observations)return;
  const bindings=new Map(view.bindings);
  const old=coordinateKey(_r14_0_baseSlot,view.result.path,view.result.type);
  bindings.set(old,_r14_0_variable(_r14_0_baseSlot,view.result.type));
  if(observations.some(c=>c.name===resultSlot||!bindings.has(c.key)))return;
  const template=encodeNativeExpressionGraph(coordinateRewrite([body],bindings));
  const admission=encodeNativeExpressionGraph([conjunction(view.requires)]);
  const projectedRecipe={schema:restorationSchema,signature:view.signature,inputTypes:view.inputTypes,
    resultType:view.resultType,relative:true,pattern:view.pattern,admission,template,parameters:0,root:view.root};
  projectedRecipe.identity=restorationIdentity(projectedRecipe);
  return prepareRestorationRecipe(projectedRecipe);
}
function coordinateChanges(selected){
  const root={children:new Map()};
  for(const [path,value] of selected){
    let branch=root;
    for(const field of path){
      if(!branch.children.has(field))branch.children.set(field,{children:new Map()});
      branch=branch.children.get(field);
    }
    branch.value=value;
  }
  return root;
}
function rebuildCoordinates(root,changes){
  if(changes?.value)return changes.value;
  const fields=nativeRecordFields(root.type);
  if(!fields||!changes?.children.size)return root;
  return {op:"record",type:root.type,args:fields.flatMap(({name,type})=>
    [label(name),rebuildCoordinates({op:"field",type,args:[root,label(name)]},changes.children.get(name))])};
}
// Lift a known subrelation into the coordinate space of a larger
// conjunction. A positional slot is renamed, never equated with another
// slot, and the subrelation's admission remains part of its evidence.
function liftCoordinateRecipe(recipe,sub,view){
  const decoded=applicableRestoration(recipe,sub);if(!decoded)return;
  const names=new Map(sub.slots.map((c,i)=>["$"+i,c.name]));
  if(sub.slots.some(c=>c.path.length||!/^\$\d+$/.test(c.name)))return;
  const pattern=normalizedGraph(rewriteNames(decoded.posts,names)),
    admission=encodeNativeExpressionGraph([conjunction(interfaceConjuncts(rewriteNames(decoded.requires,names)))]),
    template=encodeNativeExpressionGraph(rewriteNames([decoded.body],names));
  const lifted={schema:restorationSchema,signature:view.signature,inputTypes:view.inputTypes,resultType:view.resultType,
    relative:true,pattern,admission,template,parameters:0,root:restorationRoot(pattern)};
  lifted.identity=restorationIdentity(lifted);
  return lifted;
}
function* coordinateAlternatives(view,lookup,{step,maxIterations}){
  yield* lookup(view);
  if(semanticView(view.posts).terms.length<2||maxIterations<2)return;
  // Subrelations can have different input support. First lift each
  // independently established atom into the complete coordinate space;
  // then use the ordinary composition search, including alternate orders.
  function* available(){
    for(const term of view.posts){
      if(!step())return;
      const sub=restorationCoordinateViews({posts:[term],requires:view.requires})?.[0];
      if(!sub)continue;
      for(const {id,recipe} of lookup(sub,true)){
        if(!step())return;
        const lifted=liftCoordinateRecipe(recipe,sub,view);
        if(lifted)yield {id,recipe:lifted};
      }
    }
  }
  for(const lead of composeRestorationRecipes(view,available(),{step,maxIterations})){
    // Individually feasible bounds may have a nonempty intersection
    // only under an additional receiver admission predicate. Try the
    // unconditionally composed theorem first, then the projected
    // receiving admission, never the whole concrete function ABI.
    const admission=encodeNativeExpressionGraph([conjunction(view.requires)]);
    let admittedRecipe;
    if(hashObject(admission)!==hashObject(lead.recipe.admission)){
      admittedRecipe={...lead.recipe,admission};
      admittedRecipe.identity=restorationIdentity(admittedRecipe);
    }
    yield {...lead,composition:{...lead,...(admittedRecipe?{admittedRecipe}:{})}};
  }
}
// Rewire independently applicable leaf laws into the original result
// product. The original base and all untouched fields remain shared.
// No new persistent specialization is required for the receiving ABI.
export function* transportRestorationRecipes(target,lookup,{step=()=>true,maxIterations=12,complete=false}={}){
  const views=restorationCoordinateViews(target);if(!views?.length)return;
  // Materialize the first available alternative for each independent
  // coordinate. Only construct missing coordinates if at least one
  // actual learned law is available; a wholly new task belongs to the
  // ordinary constructive path. Replay alternatives within this search
  // without decoding the same source graph for each sibling choice.
  const families=new Map();
  const rows=views.map(view=>{
    const key=restorationSemanticTaskKey(view);
    if(families.has(key))return families.get(key);
    const iterator=coordinateAlternatives(view,lookup,{step,maxIterations});
    const first=iterator.next(),row={view,iterator,items:first.done?[]:[first.value],done:first.done};
    families.set(key,row);return row;
  });
  if(!rows.some(row=>row.items.length)||(!complete&&rows.some(row=>row.done)))return;
  // Equal missing coordinates share a single abstract constructor,
  // regardless of the number of fields receiving that mathematical law.
  for(const row of families.values())if(row.done){
    const {view}=row;
    function* construct(){
      for(const recipe of restorationAlternatives(view)){
        if(!step())return;
        const admission=encodeNativeExpressionGraph([conjunction(view.requires)]);
        let admittedRecipe;
        if(hashObject(admission)!==hashObject(recipe.admission)){
          admittedRecipe={...recipe,admission};
          admittedRecipe.identity=restorationIdentity(admittedRecipe);
        }
        yield {recipe,generated:{recipe,...(admittedRecipe?{admittedRecipe}:{})}};
      }
    }
    row.iterator=construct();row.done=false;
  }
  function* alternatives(row){
    for(let i=0;;i++){
      if(i===row.items.length&&!row.done){
        const next=row.iterator.next();
        row.done=next.done;
        if(!row.done)row.items.push(next.value);
      }
      if(i>=row.items.length)return;
      yield row.items[i];
    }
  }
  const base=_r14_0_variable(_r14_0_baseSlot,target.resultType),outputs=new Set(),selected=[];
  function* search(index){
    if(!step())return;
    if(index===views.length){
      const changes=[],requires=[];
      for(const {view,recipe,id} of selected){
        const decoded=applicableRestoration(recipe,view);if(!decoded)return;
        const slots=new Map(view.slots.map((c,i)=>["$"+i,c.expression]));
        slots.set(_r14_0_baseSlot,coordinateRead(base,view.result.path));
        const [value]=mapNativeExpressionGraph([decoded.body],(n,args)=>n.op==="var"?
          slots.get(n.name):args===undefined?n:{...n,args});
        changes.push([view.result.path,value]);
        requires.push(...mapNativeExpressionGraph(decoded.requires,(n,args)=>n.op==="var"?
          slots.get(n.name):args===undefined?n:{...n,args}));
      }
      const body=normalizeNativeTotalObservation(rebuildCoordinates(base,coordinateChanges(changes)),{maxWork:512});
      const template=encodeNativeExpressionGraph([body]),
        admission=encodeNativeExpressionGraph([conjunction(interfaceConjuncts(requires))]);
      const recipe={schema:restorationSchema,signature:target.signature,inputTypes:target.inputTypes,resultType:target.resultType,
        relative:true,pattern:target.pattern,admission,template,parameters:0,root:target.root};
      recipe.identity=restorationIdentity(recipe);
      if(outputs.has(recipe.identity))return;
      outputs.add(recipe.identity);
      const directSources=[...new Set(selected.filter(x=>!x.composition&&!x.generated).map(x=>x.id))],
        compositions=selected.filter(x=>x.composition).map(x=>x.composition),
        generatedCoordinates=selected.filter(x=>x.generated),
        generated=[...new Map(generatedCoordinates.map(x=>[x.generated.recipe.identity,x.generated])).values()];
      yield {recipe,directSources,compositions,generated,
        sources:[...new Set(selected.filter(x=>!x.generated).flatMap(x=>x.sources??[x.id]))],
        transport:{coordinates:views.length,inputCoordinates:views.reduce((n,v)=>n+v.slots.length,0),
          receivingInputs:target.inputTypes.length,
          ...(generated.length?{generatedCoordinates:generatedCoordinates.length,generatedLaws:generated.length,
            reusedCoordinates:views.length-generatedCoordinates.length}:{}),
          ...(compositions.length?{composedCoordinates:compositions.length,steps:compositions.reduce((n,c)=>n+c.sources.length,0)}:{})}};
      return;
    }
    const view=views[index];
    for(const lead of alternatives(rows[index])){
      if(!step())return;
      if(!applicableRestoration(lead.recipe,view))continue;
      selected.push({...lead,view});
      yield* search(index+1);selected.pop();
    }
  }
  yield* search(0);
}
export async function verifyRestorationRecipe(recipe,{resources,evidenceVerifier,onReuse}={}){
  const decoded=decodeRestoration(recipe);if(!decoded)return false;
  const parameters=recipe.inputTypes.map((type,i)=>({name:"p"+i,type}));
  parameters.push({name:"base",type:recipe.resultType});
  const names=new Map(recipe.inputTypes.map((_,i)=>["$"+i,"p"+i]));
  names.set(_r14_0_baseSlot,"base");names.set(resultSlot,"result");
  const program=validateNativeProgram({schema:nativeGraphSchema,functions:[{name:"restore",parameters,
    resultType:recipe.resultType,requires:rewriteNames(decoded.requires,names),
    ensures:rewriteNames([...decoded.posts,preservation(decoded.posts,recipe.resultType)],names),
    body:rewriteNames([decoded.body],names)[0]}]});
  if(await reuseEstablishedNativeContracts(evidenceVerifier,program)){
    onReuse?.();return true;
  }
  const verifier=await createNativeVerifier({solver:"native",proofSpace:false,...(resources?{resources}:{})});
  try{return (await verifier.checkProgram(program)).status==="proven";}finally{await verifier.close();}
}
function restorationBody(recipe,fn,target,{compact=false}={}){
  const decoded=applicableRestoration(recipe,target);if(!decoded)return;
  const slots=new Map(fn.parameters.map((p,i)=>["$"+i,p.name]));
  const body=mapNativeExpressionGraph([decoded.body],(n,args)=>n.op==="var"?
    n.name===_r14_0_baseSlot?fn.body:{...n,name:slots.get(n.name)}:args===undefined?n:{...n,args})[0];
  // The abstract product may have become a concrete constructor after
  // substituting the receiver's body. Reuse the exact total-observation
  // normalizer once more, but never erase a partial call's admission.
  if(compact){
    let partial=false;
    mapNativeExpressionGraph([body],n=>{partial||=isNativeInvocation(n);});
    if(!partial){
      const reduced=normalizeNativeTotalObservation(body,{maxWork:512});
      if(reduced!==body){
        const before=nativeExpressionGraphStats(encodeNativeExpressionGraph([body])),
          after=nativeExpressionGraphStats(encodeNativeExpressionGraph([reduced]));
        if(after.nodes<=before.nodes&&after.expandedNodes<=before.expandedNodes&&
          (after.nodes<before.nodes||after.expandedNodes<before.expandedNodes))return reduced;
      }
    }
  }
  return body;
}
// Publication knows the actual accepted implementation. Reconstruct the
// matching abstract witness rather than recertifying alternative orders
// that were already rejected during local search.
export function matchesAcceptedRestoration(recipe,target,options){
  if(!target.sourceFunction)return false;
  const body=restorationBody(recipe,target.sourceFunction,target,options);
  return !!body&&nativeExpressionObjectHash(body)===target.acceptedBodyHash;
}
export function instantiateRestorationRecipe(recipe,program,fn,target,options){
  const body=restorationBody(recipe,fn,target,options);
  if(!body||nativeExpressionObjectHash(body)===nativeExpressionObjectHash(fn.body))return;
  return {kind:"replace-expression",target:{function:fn.name,section:"body",path:[]},
    expectedNode:nativeNodeIdentity(program,fn.body),expression:program.schema===nativeGraphSchema?nativeExpressionTransport(body):body};
}

// --- Merged from src/evolution-reuse.mjs (GS-CODE-RETIRE-ROOT-MJS-MASS-CLUSTER-R14) ---
// Derived reuse of research solutions as typed body replacements. A
// published proof is search evidence here, never authority to change a
// different program: the ordinary edit verifier checks the local candidate.

const taskKey=goals=>evolutionTaskKey("repair-goal-conjunction",goals);
function interfaceKey(program,fn){
  return hashObject([fn.name,fn.parameters,fn.resultType,
    fn.requires.map(e=>nativeNodeIdentity(program,e)),
    fn.ensures.map(e=>nativeNodeIdentity(program,e))]);
}
function compilePatch(before,after,goals){
  if(before.schema!==after.schema||before.functions.length!==after.functions.length)return;
  const old=new Map(before.functions.map(f=>[f.name,f])),next=new Map(after.functions.map(f=>[f.name,f]));
  const required=new Map(),operations=[];
  for(const name of new Set(goals.map(g=>g.function))){
    const f=old.get(name);if(!f)return;required.set(name,f.semanticHash);
  }
  for(const [name,a] of old){
    const b=next.get(name);
    if(!b)return;
    if(a.semanticHash===b.semanticHash)continue;
    if(interfaceKey(before,a)!==interfaceKey(after,b))return;
    const expectedNode=nativeNodeIdentity(before,a.body);
    if(expectedNode===nativeNodeIdentity(after,b.body))continue;
    required.set(name,a.semanticHash);
    operations.push({kind:"replace-expression",target:{function:name,section:"body",path:[]},
      expectedNode,expression:before.schema===nativeGraphSchema?nativeExpressionTransport(b.body):b.body});
  }
  if(!operations.length)return;
  operations.sort((a,b)=>a.target.function<b.target.function?-1:a.target.function>b.target.function?1:0);
  return {schema:before.schema,required:[...required],operations,patch:hashObject(operations)};
}
function applicable(recipe,program,local,maxSites){
  return recipe&&recipe.schema===program.schema&&recipe.operations.length<=maxSites&&
    recipe.required.every(([name,hash])=>local.get(name)===hash);
}
export function proofLead(evidence,evaluator){
  const current=evidence.filter(e=>e.evaluator===evaluator);
  const relevant=current.length?current:evidence;
  const outcomes=new Set(relevant.filter(e=>e.verdict!=="inconclusive").map(e=>e.verdict));
  if(outcomes.size!==1||!outcomes.has("positive"))return;
  const selected=relevant.filter(e=>e.verdict==="positive").sort((a,b)=>a.id.localeCompare(b.id))[0];
  return {evidence:selected.id,proofEvaluator:selected.evaluator,current:current.length>0};
}
// Alternatives are materialized only when a ranked combination needs them.
function lazyAlternatives(iterator,limit){
  const items=[];let done=false;
  return {at(index){
    while(!done&&items.length<=index&&items.length<limit){
      const next=iterator.next();if(next.done)done=true;else items.push(next.value);
    }
    return items[index];
  }};
}
// Breadth-first by the sum of local alternative ranks. Nondecreasing
// dimensions give every tuple a unique parent, with no Cartesian matrix.
function* rankedCombinations(rows){
  if(rows.some(row=>!row.at(0)))return;
  const queue=[{parent:null,dimension:0}];
  for(let i=0;i<queue.length;i++){
    const node=queue[i],indices=rows.map(()=>0);
    for(let p=node;p.parent;p=p.parent)indices[p.dimension]++;
    // Resolve a rank only when its tuple is consumed. A successful
    // second candidate should not have to derive alternatives for all
    // of its untouched siblings. An exhausted dimension prunes its
    // descendants; the order of valid tuples is unchanged.
    const selection=[];
    for(let j=0;j<rows.length;j++){
      const value=rows[j].at(indices[j]);if(!value)break;
      selection.push(value);
    }
    if(selection.length!==rows.length)continue;
    yield selection;
    for(let j=node.dimension;j<rows.length;j++)queue.push({parent:node,dimension:j});
  }
}
function composeFragments(fragments,program,readRecipe,reservedCallers){
  const operations=materializePortableComponents(program,fragments,readRecipe,reservedCallers);
  if(!operations)return;
  const sources=new Map(),learnedSources=new Map(),chains=[],parametric=[],algorithms=[],restorationCompositions=[],restorationTransports=[];
  for(const f of fragments){
    const name=f.operation.target.function;
    const steps=f.chain??(f.origins?.map(origin=>({role:f.role,origin}))??[{role:f.role,origin:f.origin}]);
    if(f.restorationComposition)restorationCompositions.push({function:name,...f.restorationComposition});
    if(f.restorationTransport)restorationTransports.push({function:name,...f.restorationTransport});
    if(f.chain)chains.push({function:name,transformation:f.role,length:steps.length,method:f.method,
      ...(f.composition?{composition:f.composition}:{})});
    if(f.parametric)parametric.push({function:name,...f.parametric});
    if(f.algorithm)algorithms.push({function:name,...f.algorithm});
    for(const [step,entry] of steps.entries()){
      const {experiment,evidence,proofEvaluator,current,sourceTask,learned}=entry.origin;
      if(learned){
        if(!learnedSources.has(learned))learnedSources.set(learned,{record:learned,roles:[]});
        learnedSources.get(learned).roles.push({function:name,transformation:entry.role,
          ...(f.chain?{step,relation:entry.relation,...(entry.vertex?{vertex:entry.vertex,replacement:entry.replacement}:{})}:f.restorationComposition?{step}:{})});
        continue;
      }
      if(!sources.has(experiment))sources.set(experiment,{experiment,evidence,proofEvaluator,current,sourceTask,roles:[]});
      sources.get(experiment).roles.push({function:name,transformation:entry.role,
        ...(f.chain?{step,relation:entry.relation}:{}),...(f.parametric?{parametric:f.parametric}:{})});
    }
  }
  return {operations,patch:hashObject(operations),
    transformation:hashObject(["gs-code/evolution-composition-v1",fragments.map(f=>f.role).sort()]),
    relativeBodies:fragments.filter(f=>f.relative).length,
    ...(chains.length?{chains}:{}),...(parametric.length?{parametric}:{}),...(algorithms.length?{algorithms}:{}),
    ...(restorationCompositions.length?{restorationCompositions}:{}),...(restorationTransports.length?{restorationTransports}:{}),
    sources:[...sources.values()].sort((a,b)=>a.experiment.localeCompare(b.experiment)),
    ...(learnedSources.size?{learnedSources:[...learnedSources.values()].sort((a,b)=>a.record.localeCompare(b.record))}:{})};
}
// Lazily index only experiments with typed goals. Retain sparse immutable
// recipes rather than reparsing whole programs on each lookup. The cache is
// bounded by serialized size and entry count, and never persisted.
export function createEvolutionRepairLookup({experiments,summary,read,readProgram,evidenceFor,evaluatorIdentity,
  learned=[],learnedActive=()=>true,catalogRevision,cacheBytes=4*1024*1024,cacheEntries=256}){
  const byGoal=new Map(),byFamily=new Map(),byRole=new Map(),byTransition=new Map(),recipes=new Map();
  const byLearned=new Map(),byPortableRoot=new Map(),byComponentRoot=new Map(),byRestorationClause=new Map(),byRestorationCoordinate=new Map(),byRestorationSemantic=new Map();let learnedPosition=0;
  let position=0,familyPosition=0,transitionPosition=0,residentBytes=0;
  function synchronizeLearned(){
    while(learnedPosition<learned.length){
      const id=learned[learnedPosition++],s=summary(id),key=s.signature+":"+s.root;
      if(!byLearned.has(key))byLearned.set(key,[]);
      byLearned.get(key).push(id);
      // Relation projections are not equality rewrites in an algorithm chain.
      if(s.restoration){
        const semantic=s.semantic??restorationSemanticIndex(read(id).body);
        const semanticKey=s.signature+":"+semantic.key;
        if(!byRestorationSemantic.has(semanticKey))byRestorationSemantic.set(semanticKey,[]);
        byRestorationSemantic.get(semanticKey).push(id);
        const coordinate=s.coordinate;
        if(coordinate){
          if(!byRestorationCoordinate.has(coordinate))byRestorationCoordinate.set(coordinate,[]);
          byRestorationCoordinate.get(coordinate).push(id);
        }
        for(const clause of semantic.clauses){
          const key=s.signature+":"+clause;
          if(!byRestorationClause.has(key))byRestorationClause.set(key,[]);
          byRestorationClause.get(key).push(id);
        }
        continue;
      }
      const root=s.patternRoot??(s.algorithm||s.component?portablePatternRoot(read(id).body):s.root);
      if(root){
        const index=s.component?byComponentRoot:byPortableRoot,shape=s.component?root:s.signature+":"+root;
        if(!index.has(shape))index.set(shape,[]);
        index.get(shape).push(id);
      }
    }
  }
  function synchronize(){
    while(position<experiments.length){
      const key=experiments[position],ex=summary(key);
      if(ex.goals?.length){
        const task=taskKey(ex.goals);
        if(!byGoal.has(task))byGoal.set(task,[]);
        byGoal.get(task).push({key,sourceTask:evolutionTaskKey(ex.baseline,ex.goals)});
      }
      position++;
    }
  }
  // Build the more general index on demand, only after exact reuse fails.
  // It still indexes the compact goal summaries, not complete programs.
  function synchronizeFamilies(){
    while(familyPosition<experiments.length){
      const key=experiments[familyPosition],ex=summary(key);
      if(ex.goals?.length){
        const {family,roles}=generalizedGoalIndex(ex.goals);
        const entry={key,sourceTask:evolutionTaskKey(ex.baseline,ex.goals)};
        if(!byFamily.has(family))byFamily.set(family,[]);
        byFamily.get(family).push(entry);
        for(const role of new Set(roles.map(r=>r.family))){
          if(!byRole.has(role))byRole.set(role,[]);
          byRole.get(role).push(entry);
        }
      }
      familyPosition++;
    }
  }
  // Only build this index when a receiving task has a multi-step relation.
  // Like the other indexes, it contains summaries, not copied programs.
  function synchronizeTransitions(){
    while(transitionPosition<experiments.length){
      const key=experiments[transitionPosition],ex=summary(key);
      if(ex.goals?.length){
        const roots=transitionFamilies(ex.goals);
        if(roots.length){
          const entry={key,sourceTask:evolutionTaskKey(ex.baseline,ex.goals)};
          for(const root of roots){
            if(!byTransition.has(root))byTransition.set(root,[]);
            byTransition.get(root).push(entry);
          }
        }
      }
      transitionPosition++;
    }
  }
  function cachedRecipe(cacheKey,build){
    const known=recipes.get(cacheKey);
    if(known){recipes.delete(cacheKey);recipes.set(cacheKey,known);return known.value;}
    return retainRecipe(cacheKey,build());
  }
  function retainRecipe(cacheKey,value){
    const prior=recipes.get(cacheKey);
    if(prior){residentBytes-=prior.size;recipes.delete(cacheKey);}
    // Negative structural matches are cheap to cache as well.
    const size=value?Buffer.byteLength(JSON.stringify(value)):1;
    if(size<=cacheBytes&&cacheEntries>0){
      while(recipes.size&&(residentBytes+size>cacheBytes||recipes.size>=cacheEntries)){
        const key=recipes.keys().next().value;residentBytes-=recipes.get(key).size;recipes.delete(key);
      }
      recipes.set(cacheKey,{value,size});residentBytes+=size;
    }
    return value;
  }
  function certifyTransition(recipe){
    // Include derived binding metadata in the cache identity as well as
    // the mathematical graphs. A malformed record cannot borrow a check.
    // A complete portable record already carries its derived root. Check
    // its untrusted graph through the typed decoder, never share it first.
    if(recipe.root!==undefined)return cachedRecipe("universal:"+hashObject({
      schema:recipe.schema,identity:recipe.identity,signature:recipe.signature,pattern:recipe.pattern,
      template:recipe.template,parameters:recipe.parameters,root:recipe.root}),()=>verifyParametricTransition(recipe));
    const canonical=learnedTransitionBody(recipe);
    return cachedRecipe("universal:"+hashObject(canonical),()=>verifyParametricTransition(canonical));
  }
  function localRecipe(id){
    return cachedRecipe("learned:"+id,()=>{
      const recipe=read(id).body;
      // Algorithm records were independently established on admission
      // to the verified journal. Decode their immutable typed graph for
      // matching; the receiving program is still proved before repair.
      if(recipe.schema===restorationSchema)return prepareRestorationRecipe(recipe);
      return (recipe.schema===algorithmSchema?validAlgorithmRecipe(recipe):recipe.schema===componentRecipeSchema?
        validComponentRecipe(recipe):certifyTransition(recipe))?recipe:undefined;
    });
  }
  function* restorationRecipes(target,{includeInactive=false}={}){
    synchronizeLearned();
    const seen=new Set();
    // Exact identity remains the cheapest route. Only a miss needs the
    // semantic relation key. All learned IDs and review states are intact.
    function* matches(ids){
      for(const id of ids??[]){
        if(seen.has(id))continue;seen.add(id);
        if(!includeInactive&&!learnedActive(id))continue;
        const recipe=localRecipe(id);
        if(recipe?.schema===restorationSchema&&restorationApplicable(recipe,target))yield {id,recipe};
      }
    }
    yield* matches(byLearned.get(target.signature+":"+target.root));
    yield* matches(byRestorationSemantic.get(target.signature+":"+restorationSemanticKey(target)));
  }
  function* restorationCompositions(target,{step=()=>true,maxIterations=12}={}){
    if(maxIterations<2)return;
    const clauses=restorationSemanticClauses(target);
    if(clauses.length<2)return;
    synchronizeLearned();
    const key="restoration-compose:"+restorationSemanticTaskKey(target);
    // Derived leads are disposable candidates, never proofs. Retain them
    // in the existing recipe LRU and consult the current review state
    // of every source on every demand, including warm cache hits.
    let retained=cachedRecipe(key,()=>[]).filter(lead=>lead.sources.every(id=>learnedActive(id)));
    const seen=new Set();
    for(const lead of retained){
      if(lead.sources.length>maxIterations)continue;
      seen.add(lead.recipe.identity);
      yield lead;
    }
    function* available(){
      const seen=new Set();
      for(const clause of clauses){
        for(const id of byRestorationClause.get(target.signature+":"+clause)??[]){
          if(!step())return;
          if(seen.has(id)||!learnedActive(id))continue;
          seen.add(id);
          const recipe=localRecipe(id);
          if(recipe?.schema===restorationSchema)yield {id,recipe};
        }
      }
    }
    for(const lead of composeRestorationRecipes(target,available(),{step,maxIterations})){
      if(seen.has(lead.recipe.identity))continue;
      const recipe=prepareRestorationRecipe(lead.recipe);
      if(!recipe)continue;
      const candidate=Object.freeze({...lead,recipe,sources:Object.freeze([...lead.sources])});
      retained=retainRecipe(key,[...retained.filter(x=>x.recipe.identity!==recipe.identity).slice(-3),candidate]);
      seen.add(recipe.identity);
      yield candidate;
    }
  }
  function* transportedRestorations(target,{step=()=>true,includeInactive=false,maxIterations=12}={}){
    synchronizeLearned();
    const key="restoration-transport:"+restorationSemanticTaskKey(target);
    const applicable=lead=>(!lead.generated?.length||lead.learnedPosition===learnedPosition)&&
      lead.compositions.every(c=>c.sources.length<=maxIterations&&c.sources.every(id=>learnedActive(id)))&&
      lead.directSources.every(id=>includeInactive||learnedActive(id));
    let retained=cachedRecipe(key,()=>[]),seen=new Set();
    for(const lead of retained){
      if(!applicable(lead))continue;
      seen.add(lead.recipe.identity);yield lead;
    }
    function* lookup(view,activeOnly=false){
      for(const id of byRestorationCoordinate.get(view.signature+":"+restorationSemanticKey(view))??[]){
        if(!step())return;
        if((activeOnly||!includeInactive)&&!learnedActive(id))continue;
        const projected=cachedRecipe("restoration-coordinate:"+id,()=>{
          const recipe=localRecipe(id);
          return recipe&&projectRestorationRecipe(recipe);
        });
        if(projected&&restorationApplicable(projected,view))yield {id,recipe:projected};
      }
    }
    for(const lead of transportRestorationRecipes(target,lookup,{step,maxIterations,complete:true})){
      if(seen.has(lead.recipe.identity))continue;
      const recipe=prepareRestorationRecipe(lead.recipe);
      if(!recipe)continue;
      const candidate={...lead,recipe,learnedPosition};
      // This is a disposable typed wiring plan. Its mathematical sources
      // remain subject to review and the receiving proof on every use.
      retained=retainRecipe(key,[...retained.filter(x=>x.recipe.identity!==recipe.identity).slice(-3),candidate]);
      seen.add(recipe.identity);yield candidate;
    }
  }
  function recipeFor(ex,generalized=false){
    const kind=generalized==="parametric"?"parametric":generalized?"general":"exact";
    return cachedRecipe(kind+":"+ex.id,()=>{
      if(kind==="parametric")return compileParametricTransitions(recipeFor(ex,true),certifyTransition);
      const batches=new Map();
      const before=readProgram(read(ex.baseline,batches)),after=readProgram(read(ex.candidate,batches));
      const exact=compilePatch(before,after,ex.goals);
      return generalized?compileGeneralizedRecipe(before,after,ex.goals,exact):exact;
    });
  }
  function* lookup({program,goals,maxSites,limit=4,requiredFunctions,completeComponents,
    maxTopologySteps=limit*128,maxIterations=12}){
    if(limit===0||(!experiments.length&&!learned.length))return;
    synchronize();
    const task=taskKey(goals);let evaluator;
    const patches=new Set(),generalizedRedundant=new Set(),whole=new Map(),
      local=new Map(program.functions.map(f=>[f.name,f.semanticHash]));
    let yielded=0;
    function matches(indexed){
      const found=[];
      for(const {key,sourceTask} of indexed??[]){
        const ex=summary(key),lead=proofLead(evidenceFor(key),evaluator??=evaluatorIdentity());
        if(!lead)continue;
        const exact=summary(ex.baseline)?.semanticHash===program.semanticHash;
        found.push({ex,lead,exact,sourceTask});
      }
      found.sort((a,b)=>Number(b.exact)-Number(a.exact)||Number(b.lead.current)-Number(a.lead.current)||
        a.ex.id.localeCompare(b.ex.id));
      return found;
    }
    for(const {ex,lead,exact,sourceTask} of matches(byGoal.get(task))){
      if(yielded>=limit)return;
      const recipe=recipeFor(ex);
      if(!recipe||recipe.operations.length>maxSites){generalizedRedundant.add(ex.id);continue;}
      if(!applicable(recipe,program,local,maxSites))continue;
      generalizedRedundant.add(ex.id);
      whole.set(ex.id,new Set(recipe.operations.map(op=>op.target.function)));
      if(patches.has(recipe.patch))continue;
      patches.add(recipe.patch);yielded++;
      yield {goalConjunction:task,sourceTask,experiment:ex.id,candidate:ex.candidate,patch:recipe.patch,
        match:exact?"exact-task":"contextual",...lead,operations:structuredClone(recipe.operations)};
    }
    if(yielded>=limit)return;
    synchronizeFamilies();
    const {family,roles}=generalizedGoalIndex(goals,{families:experiments.length>0});
    for(const {ex,lead,sourceTask} of matches(byFamily.get(family))){
      if(yielded>=limit)return;
      // A source without a body patch, an over-budget patch, or an
      // applicable exact patch cannot improve this generalized search.
      if(generalizedRedundant.has(ex.id))continue;
      const recipe=recipeFor(ex,true);
      const candidate=instantiateGeneralizedRecipe(recipe,program,goals,maxSites);
      if(!candidate)continue;
      whole.set(ex.id,new Set(candidate.operations.map(op=>op.target.function)));
      if(patches.has(candidate.patch))continue;
      patches.add(candidate.patch);yielded++;
      yield {goalConjunction:task,sourceTask,experiment:ex.id,candidate:ex.candidate,
        match:"generalized",...lead,...candidate,operations:structuredClone(candidate.operations)};
    }
    if(yielded>=limit)return;
    // A new conjunction need not have been solved as a whole before.
    // Bind independently learned fragments to its unresolved goal roles.
    // Proven baseline roles are still part of the final verifier task.
    const required=new Set(requiredFunctions??roles.map(r=>r.name));
    const targets=roles.filter(r=>required.has(r.name));
    if(!targets.length)return;
    const byName=new Map(program.functions.map(f=>[f.name,f]));
    // A single repaired dependency can satisfy many failing consumers.
    // Index restoration templates by the typed relation before requiring
    // one learned fragment per goal. Reachability is only a search lead.
    const restorations=new Map(),restorationAlternatives=new Map();
    if(learned.length)synchronizeLearned();
    const transitionKnowledge=experiments.length>0||byPortableRoot.size>0||byComponentRoot.size>0;
    let restorationWork=0,chainWork=0,restorationTruncated=false;
    const catalog=catalogRevision?.(),restorationEconomy={recognized:0,requestHits:0,negativeHits:0};
    const restorationStep=(n=1)=>{
      if(!Number.isSafeInteger(n)||n<0||n>maxTopologySteps-restorationWork-chainWork){
        restorationTruncated=true;restorationWork=maxTopologySteps-chainWork;return false;
      }
      restorationWork+=n;return true;
    };
    function* restorationLeads(relation){
      // Identical recognized interfaces share the same lazy stream.
      // The exact path must not pay for a semantic quotient before it
      // even looks at the direct index. Semantic alternatives retain
      // their own canonical memo keys in the existing recipe cache.
      const key=hashObject([relation.signature,relation.root,relation.requires.map(nativeExpressionObjectHash)]);
      if(!restorationAlternatives.has(key)){
        const derive=function*(){
          // A completed unsuccessful lookup is a disposable search fact,
          // not a mathematical impossibility. The journal revision binds
          // both learned additions and review/forget operations. Never
          // remember a search cut short by the shared topology budget.
          const missKey=catalog===undefined?undefined:"restoration-miss:"+hashObject([key,catalog,maxIterations]);
          if(missKey&&recipes.has(missKey)&&catalogRevision()===catalog){
            cachedRecipe(missKey,()=>true);restorationEconomy.negativeHits++;return;
          }
          let found=false;
          for(const leads of [restorationRecipes(relation),
            restorationCompositions(relation,{step:restorationStep,maxIterations}),
            transportedRestorations(relation,{step:restorationStep,maxIterations})])
            for(const lead of leads){found=true;yield lead;}
          if(!found&&!restorationTruncated&&missKey&&catalogRevision()===catalog)retainRecipe(missKey,true);
        };
        restorationAlternatives.set(key,lazyAlternatives(derive(),limit));
      }
      const alternatives=restorationAlternatives.get(key);
      for(let i=0;i<limit;i++){
        const lead=alternatives.at(i);if(!lead)return;
        yield lead;
      }
    }
    function restorationFor(target){
      if(!restorations.has(target.name)){
        const fn=byName.get(target.name);
        // Restoration recognition depends on the typed interface and
        // the actual goal expressions, never on the receiving body or
        // declaration name. Cache negative as well as positive matches.
        // Include original parameter spelling and exact goal encoding:
        // a coarse role family cannot authorize a positional binding.
        const key=fn&&"restoration-target:"+restorationRequestKey(fn,target.goals);
        if(key){
          if(recipes.has(key))restorationEconomy.requestHits++;
          else restorationEconomy.recognized++;
        }
        restorations.set(target.name,key&&cachedRecipe(key,()=>restorationTarget(fn,target.goals)));
      }
      return restorations.get(target.name);
    }
    if(learned.length){
      // A common failed dependency must be reachable from every failed
      // goal, including the first. Visit only that ancestor cone before
      // decoding any relation; most consumer goals need no lookup at all.
      const dependencies=new Map(),ancestors=new Set(),pending=[targets[0].name];
      const children=name=>{
        if(!dependencies.has(name))dependencies.set(name,nativeDependencies(byName.get(name)));
        return dependencies.get(name);
      };
      while(pending.length){
        const name=pending.pop();
        if(ancestors.has(name))continue;
        ancestors.add(name);pending.push(...children(name));
      }
      const possible=targets.filter(t=>ancestors.has(t.name));
      if(possible.length){
        const consumers=new Map();
        for(const fn of program.functions)for(const dep of children(fn.name)){
          if(!consumers.has(dep))consumers.set(dep,[]);
          consumers.get(dep).push(fn.name);
        }
        function covers(name){
          const queue=[name],seen=new Set(queue);
          for(let i=0;i<queue.length;i++)for(const next of consumers.get(queue[i])??[]){
            if(!seen.has(next)){seen.add(next);queue.push(next);}
          }
          return targets.every(t=>seen.has(t.name));
        }
        for(const target of possible){
          const name=target.name;
          if(!covers(name))continue;
          const relation=restorationFor(target);
          if(!relation)continue;
          for(const {id,recipe,sources,clauses,compaction,transport} of restorationLeads(relation)){
            const operation=instantiateRestorationRecipe(recipe,program,byName.get(name),relation,{compact:Boolean(transport)});
            if(!operation)continue;
            const operations=[operation],patch=hashObject(operations);
            if(patches.has(patch))continue;
            patches.add(patch);yielded++;
            yield {goalConjunction:task,match:transport?"restoration-transport":sources?"restoration-composition":"restoration",
              learnedSources:(sources??[id]).map(record=>({record})),patch,operations:structuredClone(operations),
              restorationEconomy:{...restorationEconomy,searchWork:restorationWork},
              ...(transport?{restorationTransport:{...transport,searchWork:restorationWork}}:sources?{restorationComposition:{identity:recipe.identity,clauses,steps:sources.length,searchWork:restorationWork,...(compaction?{compaction}:{})}}:{})};
            if(yielded>=limit)return;
          }
        }
      }
    }
    if(targets.length>maxSites&&!completeComponents)return;
    const roleMatches=new Map(),chainGoals=new Map(),affineGoals=new Map(),
      parametricGoals=new Map(),algorithmGoals=new Map(),transitionPrepared=new Set();
    function prepareTransitions(target){
      if(!transitionKnowledge||transitionPrepared.has(target.name))return;
      transitionPrepared.add(target.name);
      const fn=byName.get(target.name);if(!fn)return;
      const relations=relativeGoalTransitions(target.goals,fn);
      if(learned.length){
        const algorithms=algorithmGoalTransitions(target.goals,fn);
        if(algorithms.length)algorithmGoals.set(target.name,algorithms);
      }
      const ring=relations.filter(t=>isRingTransition(shareEncodedNativeExpressionGraph(t.graph)[0]));
      if(ring.length)parametricGoals.set(target.name,ring);
      if(maxIterations<2||maxTopologySteps<=0)return;
      const roots=relations.map(t=>shareEncodedNativeExpressionGraph(t.graph)[0]);
      const structural=roots.filter(root=>transitionDepth(root)>=2),arithmetic=roots.filter(isRingTransition);
      if(structural.length)chainGoals.set(target.name,structural);
      if(arithmetic.length)affineGoals.set(target.name,arithmetic);
    }
    const step=(n=1)=>{
      if(!Number.isSafeInteger(n)||n<0||n>maxTopologySteps-restorationWork-chainWork){chainWork=maxTopologySteps-restorationWork;return false;}
      chainWork+=n;return true;
    };
    const transitionMatches=new Map(),transitionRules=new Map(),affineRules=new Map(),chainRecipes=new Map(),affineTargets=new Map();
    let derivedRecipes=0;
    const portableCompositions=new Map();
    function* portableRecipes(root,fn,signature){
      const key=signature+":"+nativeExpressionObjectHash(root);
      if(!portableCompositions.has(key)){
        synchronizeLearned();
        const available=root=>{
          const result=[];
          for(const id of [...(byPortableRoot.get(signature+":"+root)??[]),...(byComponentRoot.get(root)??[])]){
            if(!step())break;
            if(!learnedActive(id))continue;
            const recipe=localRecipe(id);
            if(recipe)result.push({id,recipe});
          }
          return result;
        };
        function* derive(){
          for(const recipe of composePortableRecipes(root,fn,available,{step,maxIterations})){
            derivedRecipes++;yield recipe;
          }
        }
        portableCompositions.set(key,lazyAlternatives(derive(),limit));
      }
      const alternatives=portableCompositions.get(key);
      for(let i=0;i<limit;i++){
        const recipe=alternatives.at(i);if(!recipe)return;
        // A suspended candidate may have been reviewed between requests.
        if(recipe.chain.every(s=>learnedActive(s.origin.learned)))yield recipe;
      }
    }
    function* learnedTransitions(root,signature){
      if(chainWork+restorationWork>=maxTopologySteps)return;
      synchronizeTransitions();
      let indexed=transitionMatches.get(root);
      if(!indexed){indexed=matches(byTransition.get(root));transitionMatches.set(root,indexed);}
      const seen=new Set();
      for(const {ex,lead,sourceTask} of indexed){
        if(!step())return;
        const recipe=recipeFor(ex,true);
        for(const role of recipe?.roles??[]){
          if(!role.relative||role.signature!==signature)continue;
          for(const relation of role.transitions??[]){
            if(!step())return;
            if(root!=="integer-ring"&&relation.root!==root)continue;
            const key=role.role+":"+relation.identity;
            if(seen.has(key))continue;
            const pattern=shareEncodedNativeExpressionGraph(relation.graph)[0];
            if(root==="integer-ring"&&!isRingTransition(pattern))continue;
            seen.add(key);
            yield {role,relation:relation.identity,pattern,origin:{experiment:ex.id,sourceTask,...lead}};
          }
        }
      }
    }
    function rulesFor(root,signature){
      const key=root+":"+signature;
      if(!transitionRules.has(key))transitionRules.set(key,[...learnedTransitions(root,signature)]);
      return transitionRules.get(key);
    }
    function universalAffineRules(fn,signature){
      if(affineRules.has(signature))return affineRules.get(signature);
      const rules=[];
      for(const rule of rulesFor("integer-ring",signature)){
        const relation=affineTransition(rule.pattern,fn,step);
        if(!relation)continue;
        const [body]=shareEncodedNativeExpressionGraph(rule.role.template);
        const implementation=affineTransition(body,fn,step);
        if(implementation?.key===relation.key)rules.push({...rule,affine:relation});
      }
      affineRules.set(signature,rules);return rules;
    }
    // Identical positional tasks share their derived abstract recipe even
    // when the receiving functions have unrelated bodies. Preserve lazy
    // alternatives, so a successful first combination does no extra search.
    function* recipesForChain(root,fn,signature,method){
      const structuralKey=signature+":"+nativeExpressionObjectHash(root);
      let goal,key=method+":"+structuralKey;
      if(method==="integer-affine"){
        if(!affineTargets.has(structuralKey))affineTargets.set(structuralKey,affineTransition(root,fn,step));
        goal=affineTargets.get(structuralKey);
        if(!goal)return;
        key=method+":"+signature+":"+goal.key;
      }
      if(!chainRecipes.has(key)){
        function* derive(){
          let chains;
          if(method==="structural")chains=factorTransitions(root,k=>rulesFor(k,signature),{step,maxIterations});
          else chains=factorAffineTransitions(goal,universalAffineRules(fn,signature),{step,maxIterations});
          const seen=new Set();
          for(const chain of chains){
            const recipe=compileChainedRecipe(chain,fn,method);
            if(!recipe||seen.has(recipe.role))continue;
            seen.add(recipe.role);derivedRecipes++;yield recipe;
          }
        }
        chainRecipes.set(key,lazyAlternatives(derive(),limit));
      }
      const alternatives=chainRecipes.get(key);
      for(let i=0;i<limit;i++){
        const recipe=alternatives.at(i);if(!recipe)return;
        yield recipe;
      }
    }
    // With one already emitted complete source and a unique family for
    // each role, composing those same roles cannot yield another patch.
    // Skip the redundant decoding, not any genuinely new combinations.
    if(!learned.length&&experiments.length)for(const target of targets)prepareTransitions(target);
    if(!learned.length&&!chainGoals.size&&targets.length===roles.length&&new Set(roles.map(r=>r.family)).size===roles.length){
      const sources=new Set();
      for(const r of targets)for(const entry of byRole.get(r.family)??[])sources.add(entry.key);
      if(sources.size===1){
        const coverage=whole.get(sources.values().next().value);
        if(coverage?.size===targets.length&&targets.every(r=>coverage.has(r.name)))return;
      }
    }
    function* fragments(target){
      const fn=byName.get(target.name);if(!fn)return;
      const seen=new Set();let direct=false,match;
      let indexed=roleMatches.get(target.family);
      if(!indexed){indexed=matches(byRole.get(target.family));roleMatches.set(target.family,indexed);}
      for(const {ex,lead,sourceTask} of indexed){
        const recipe=recipeFor(ex,true);
        for(const role of recipe?.roles??[]){
          const candidate=(match??=createGeneralizedRoleMatcher(program,fn,target.goals))(role);
          if(!candidate)continue;
          const key=hashObject(candidate.operation);
          if(seen.has(key))continue;
          seen.add(key);direct=true;
          yield {...candidate,origin:{experiment:ex.id,sourceTask,...lead}};
        }
      }
      const signature=transitionSignature(fn);
      // A completed local task may already have established a universal
      // identity. Fetch its compact recipe directly, without reading an
      // experiment's program pair or running transformation search.
      if(learned.length){
        synchronizeLearned();
        const restoration=restorationFor(target);
        if(restoration)for(const {id,recipe,sources,clauses,compaction,transport} of restorationLeads(restoration)){
          const operation=instantiateRestorationRecipe(recipe,program,fn,restoration,{compact:Boolean(transport)});
          if(!operation)continue;
          const key=hashObject(operation);
          if(seen.has(key))continue;
          seen.add(key);direct=true;
          yield {operation,role:recipe.identity,relative:true,
            ...(sources?{...(transport?{restorationTransport:transport}:{restorationComposition:{identity:recipe.identity,clauses,steps:sources.length,...(compaction?{compaction}:{})}}),origins:sources.map(learned=>({learned}))}:{origin:{learned:id}})};
        }
        prepareTransitions(target);
        for(const relation of algorithmGoals.get(target.name)??[]){
          for(const id of byLearned.get(signature+":"+relation.root)??[]){
            if(!learnedActive(id))continue;
            const recipe=localRecipe(id);
            if(!recipe||![algorithmSchema,componentRecipeSchema].includes(recipe.schema))continue;
            const candidate=recipe.schema===componentRecipeSchema?instantiateComponentRecipe(recipe,program,fn,relation):
              instantiateAlgorithmRecipe(recipe,program,fn,relation);
            if(!candidate)continue;
            const key=hashObject(candidate.operation);
            if(seen.has(key))continue;
            seen.add(key);direct=true;
            yield {...candidate,origin:{learned:id}};
          }
        }
        for(const relation of parametricGoals.get(target.name)??[]){
          for(const id of byLearned.get(signature+":"+relation.root)??[]){
            if(!learnedActive(id))continue;
            const recipe=localRecipe(id);
            if(!recipe)continue;
            const candidate=instantiateParametricTransition(recipe,program,fn,relation);
            if(!candidate)continue;
            const key=hashObject(candidate.operation);
            if(seen.has(key))continue;
            seen.add(key);direct=true;
            yield {...candidate,origin:{learned:id}};
          }
        }
      }
      prepareTransitions(target);
      // No equality-transform source can match a restoration-only
      // catalog. In a mixed catalog, derive transition demand only after
      // the exact relational path has actually been consumed.
      if(!transitionKnowledge)return;
      // Compose portable mathematical and algorithmic rules within the
      // same goal, without loading source experiments. The exact direct
      // match remains the cheapest first candidate.
      if(learned.length&&maxIterations>=2&&chainWork+restorationWork<maxTopologySteps){
        const roots=new Map();
        for(const relation of algorithmGoals.get(target.name)??[]){
          const [root]=shareEncodedNativeExpressionGraph(relation.pattern);
          roots.set(nativeExpressionObjectHash(root),root);
        }
        for(const relation of parametricGoals.get(target.name)??[]){
          const [root]=shareEncodedNativeExpressionGraph(relation.graph);
          roots.set(nativeExpressionObjectHash(root),root);
        }
        for(const root of roots.values()){
          for(const recipe of portableRecipes(root,fn,signature)){
            const candidate=instantiateChainedRecipe(recipe,program,fn);
            if(!candidate)continue;
            const key=hashObject(candidate.operation);
            if(seen.has(key))continue;
            seen.add(key);yield recipe.components?{...candidate,componentRecipe:recipe}:candidate;
          }
        }
      }
      for(const root of chainGoals.get(target.name)??[]){
        for(const recipe of recipesForChain(root,fn,signature,"structural")){
          const candidate=instantiateChainedRecipe(recipe,program,fn);
          if(!candidate)continue;
          const key=hashObject(candidate.operation);
          if(seen.has(key))continue;
          seen.add(key);yield candidate;
        }
      }
      // For a flat affine target without a direct fragment, or after
      // structural factorization, search its algebraic equivalence class.
      // A source-dependent relation is not a universal affine rule:
      // normalize the actual implementation independently as well.
      if(direct&&!chainGoals.has(target.name))return;
      for(const root of affineGoals.get(target.name)??[]){
        for(const recipe of recipesForChain(root,fn,signature,"integer-affine")){
          const candidate=instantiateChainedRecipe(recipe,program,fn);
          if(!candidate)continue;
          const key=hashObject(candidate.operation);
          if(seen.has(key))continue;
          seen.add(key);yield candidate;
        }
      }
      // A new literal or coefficient expression can instantiate a
      // previously established universal return transformation. Reuse the
      // existing transition index and bounded derived-recipe cache; this
      // is direct pattern matching rather than another chain search.
      for(const relation of parametricGoals.get(target.name)??[]){
        synchronizeTransitions();
        let indexed=transitionMatches.get(relation.root);
        if(!indexed){indexed=matches(byTransition.get(relation.root));transitionMatches.set(relation.root,indexed);}
        const identities=new Set();
        for(const {ex,lead,sourceTask} of indexed){
          for(const recipe of recipeFor(ex,"parametric")){
            if(recipe.signature!==signature||recipe.root!==relation.root||identities.has(recipe.identity))continue;
            identities.add(recipe.identity);
            const candidate=instantiateParametricTransition(recipe,program,fn,relation);
            if(!candidate)continue;
            const key=hashObject(candidate.operation);
            if(seen.has(key))continue;
            seen.add(key);yield {...candidate,origin:{experiment:ex.id,sourceTask,...lead}};
          }
        }
      }
    }
    const rows=targets.map(target=>lazyAlternatives(fragments(target),limit));
    // A missing row is not a reason to discard every learned component.
    // The local constructive frontier completes only missing roles.
    const available=completeComponents?rows.filter(row=>row.at(0)):rows;
    const partial=available.length!==rows.length;
    if(!available.length||available.length>maxSites)return;
    for(const selection of rankedCombinations(available)){
      // A target count is not a site count: one changed dependency may
      // cover several missing observations. Bound attempted mixed
      // combinations by the existing topology budget instead.
      if(partial&&!step())return;
      let candidate=composeFragments(selection,program,id=>learnedActive(id)?localRecipe(id):undefined,
        partial?targets.map(target=>target.name):undefined);
      if(!candidate)continue;
      if(partial){
        const completion=completeComponents(candidate.operations,maxSites);
        if(!completion)continue;
        const {operations,generatedFunctions,reusedFunctions}=completion;
        candidate={...candidate,operations,patch:hashObject(operations),
          completion:{generatedFunctions,reusedFunctions,missingRoles:rows.length-available.length}};
      }
      while(!patches.has(candidate.patch)){
        patches.add(candidate.patch);yielded++;
        const feedback=yield {goalConjunction:task,match:partial?"hybrid-composition":candidate.restorationTransports?"restoration-transport":candidate.restorationCompositions?"restoration-composition":candidate.chains?"chained":candidate.algorithms?"algorithm":candidate.parametric?"parametric":"composed",...candidate,
          ...(candidate.chains?{chainSearchSteps:chainWork,chainRecipesDerived:derivedRecipes}:{}),
          ...(restorationEconomy.recognized||restorationEconomy.requestHits?{restorationEconomy:{...restorationEconomy,searchWork:restorationWork}}:{}),
          ...(candidate.restorationCompositions||candidate.restorationTransports?{restorationSearchWork:restorationWork}:{}),operations:structuredClone(candidate.operations)};
        if(yielded>=limit)return;
        if(!partial||!feedback?.unmet?.length||!step())break;
        // Reachable callers are initially left intact. If the actual
        // screen or goal proof rejects one, construct just that missing
        // projection and retain the previous candidate's components.
        const completion=completeComponents(candidate.operations,maxSites,feedback.unmet);
        if(!completion?.generatedFunctions.length)break;
        const {operations,generatedFunctions}=completion;
        candidate={...candidate,operations,patch:hashObject(operations),completion:{
          ...candidate.completion,generatedFunctions:[...candidate.completion.generatedFunctions,...generatedFunctions]}};
      }
    }
  }
  return Object.freeze({lookup,certifyTransition,restorationRecipes,restorationCompositions,transportedRestorations});
}

// --- Merged from src/native-arithmetic-cost.mjs (GS-CODE-RETIRE-ROOT-MJS-MASS-CLUSTER-R14) ---
// Cost profiles are measurements and workload assumptions, never proof
// premises. All ranked alternatives still originate in the exact ring
// planner. Profile identity includes both calibration and policy.

export const arithmeticProfileSchema="gs-code/arithmetic-cost-profile-v1";
const positive=z.number().int().min(1).max(1000000000000);
const width=z.number().int().min(1).max(1048576);
const row=z.array(positive).min(2).max(24);
export const arithmeticProfileFields=z.strictObject({
  schema:z.literal(arithmeticProfileSchema),target:z.literal("javascript-bigint"),
  runtime:z.strictObject({engine:z.literal("v8"),node:z.string(),v8:z.string(),arch:z.string(),platform:z.string(),cpu:z.string().optional()}),
  limbBits:z.union([z.literal(32),z.literal(64)]),
  widths:z.array(width).min(2).max(24),
  costs:z.strictObject({add:row,sub:row,neg:row,square:row,multiply:z.array(row).min(2).max(24)}),
  defaultBits:width,memoryWeight:z.number().int().min(0).max(1000000000).default(0),
  peakMemoryWeight:z.number().int().min(0).max(1000000000).default(0),
  minGainBps:z.number().int().min(0).max(9999).default(1000)
});
const profiles=new WeakSet(),interned=new Map(),models=new WeakMap();
function freeze(x){
  if(x&&typeof x==="object"){for(const child of Object.values(x))freeze(child);Object.freeze(x);}
  return x;
}
export function normalizeArithmeticProfile(input){
  if(input===undefined)return;
  if(profiles.has(input))return input;
  const profile=arithmeticProfileFields.parse(input),n=profile.widths.length;
  if(profile.widths.some((v,i)=>i>0&&v<=profile.widths[i-1])||
     ["add","sub","neg","square"].some(op=>profile.costs[op].length!==n)||
     profile.costs.multiply.length!==n||profile.costs.multiply.some(r=>r.length!==n))
    throw new Error("Invalid arithmetic cost table dimensions");
  // Multiplication is commutative in the cost model. A calibration may
  // have measured the two operand orders separately; normalize them.
  const m=profile.costs.multiply;
  for(let i=0;i<n;i++)for(let j=i+1;j<n;j++)m[i][j]=m[j][i]=Math.round((m[i][j]+m[j][i])/2);
  const identity=hashObject(profile);
  if(interned.has(identity)){
    const value=interned.get(identity);interned.delete(identity);interned.set(identity,value);return value;
  }
  const value=freeze({...profile,identity});profiles.add(value);
  if(interned.size>=16)interned.delete(interned.keys().next().value);
  interned.set(identity,value);return value;
}
const magnitudeBits=value=>Math.max(1,(value<0n?-value:value).toString(2).length);
const estimateWidthLimit=2**30;
const capWidth=n=>Math.min(estimateWidthLimit,Math.max(1,n));
function position(widths,bits){
  const n=widths.length;
  if(bits<=widths[0])return [0,0,0,1];
  if(bits>=widths[n-1])return [n-1,n-1,0,bits/widths[n-1]];
  let hi=1;while(widths[hi]<bits)hi++;
  const lo=hi-1;
  return [lo,hi,(bits-widths[lo])/(widths[hi]-widths[lo]),1];
}
const lerp=(a,b,t)=>a+(b-a)*t;
function model(profile,inputs){
  const {widths,costs,limbBits,memoryWeight,peakMemoryWeight,minGainBps}=profile;
  const widthsByName=new Map(inputs.map(p=>[p.name,p.bits])),nodes=new WeakMap(),measurements=[new WeakMap(),new WeakMap()];
  const charge=(value)=>BigInt(Math.max(1,Math.round(Math.min(1e24,value))));
  function linear(op,bits){
    const [lo,hi,t,extra]=position(widths,bits);
    return charge(lerp(costs[op][lo],costs[op][hi],t)*extra*(op==="square"?extra:1));
  }
  function product(a,b){
    const [i,j,x,s]=position(widths,a),[k,l,y,t]=position(widths,b),m=costs.multiply;
    return charge(lerp(lerp(m[i][k],m[j][k],x),lerp(m[i][l],m[j][l],x),y)*s*t);
  }
  function squareOperands(node){
    const [x,y]=node.args;
    return x===y||x.op==="var"&&y.op==="var"&&x.name===y.name||
      x.op==="literal"&&y.op==="literal"&&BigInt(x.value)===BigInt(y.value);
  }
  function own(node,children){
    if(nodes.has(node))return nodes.get(node);
    let bits,work=0n,payload=0n;
    if(node.op==="var")bits=widthsByName.get(node.name)??profile.defaultBits;
    else if(node.op==="literal")bits=capWidth(magnitudeBits(BigInt(node.value)));
    else{
      const [a,b]=children,op=node.op;
      if(op==="neg"){bits=a.bits;work=linear("neg",a.bits);}
      else if(op==="add"||op==="sub"){
        bits=capWidth(Math.max(a.bits,b.bits)+1);
        work=linear(op,Math.max(a.bits,b.bits));
      }else if(op==="mul"){
        bits=capWidth(a.bits+b.bits);
        work=squareOperands(node)?linear("square",Math.max(a.bits,b.bits)):product(a.bits,b.bits);
      }else throw new Error("Arithmetic profile received non-ring operation "+op);
      payload=BigInt(Math.ceil(bits/limbBits)*(limbBits/8));
    }
    const value={bits,work,payload};nodes.set(node,value);return value;
  }
  // The ordinary source expression is evaluated by occurrence; an
  // extracted plan evaluates its interned DAG vertices once. In both
  // cases calculate exact aggregate counts without expanding the graph.
  function measure(root,{shared=false,tick=()=>{}}={}){
    const cache=measurements[Number(shared)];
    if(cache.has(root)){tick();return cache.get(root);}
    let work=0n,payload=0n,peak=0n;
    const uses=new Map(),order=[];
    const max=(a,b)=>a>b?a:b;
    const value=mapNativeExpressionGraph([root],(node,children)=>{
      tick();
      const v=own(node,children??[]);
      if(shared){
        work+=v.work;payload+=v.payload;order.push([node,v]);
        for(const child of node.args??[])uses.set(child,(uses.get(child)??0)+1);
        return v;
      }
      let held=0n,localPeak=0n;
      for(const c of children??[]){
        localPeak=max(localPeak,held+c.peak);held+=c.resultPayload;
      }
      localPeak=max(localPeak,held+v.payload);
      return {bits:v.bits,work:v.work+(children??[]).reduce((n,c)=>n+c.work,0n),
        payload:v.payload+(children??[]).reduce((n,c)=>n+c.payload,0n),
        peak:localPeak,resultPayload:v.payload};
    })[0];
    if(!shared){work=value.work;payload=value.payload;peak=value.peak;}
    else{
      // Abstract liveness of the canonical dependency-ordered DAG.
      // This counts numerical payload only, not engine objects or GC.
      let live=0n;
      for(const [node,v] of order){
        tick();live+=v.payload;peak=max(peak,live);
        for(const child of node.args??[]){
          const left=uses.get(child)-1;uses.set(child,left);
          if(left===0)live-=nodes.get(child).payload;
        }
      }
    }
    const result=Object.freeze({work,payload,peak,
      rank:work+BigInt(memoryWeight)*payload+BigInt(peakMemoryWeight)*peak,resultBits:value.bits});
    if(Object.isFrozen(root))cache.set(root,result);
    return result;
  }
  // Transferable cost footprint, not a semantic identity. Erase names
  // and literal values while keeping exact estimated widths, numerical
  // operation kinds, dependency topology, alias pattern and evaluation
  // multiplicity. Equal cost footprints are only empirical search leads.
  function timingShape(root,{shared=false}={}){
    const estimate=measure(root,{shared});
    const aliases=new Map(),footprints=[];
    const indices=mapNativeExpressionGraph([root],(node,children)=>{
      const {bits}=nodes.get(node);
      let row;
      if(node.op==="var"){
        const key="v:"+node.name;
        if(!aliases.has(key))aliases.set(key,aliases.size);
        row=["var",bits,aliases.get(key)];
      }else if(node.op==="literal"){
        const key="l:"+BigInt(node.value);
        if(!aliases.has(key))aliases.set(key,aliases.size);
        const k=BigInt(node.value);
        row=["literal",bits,k===0n?"zero":k===1n?"one":k===-1n?"minus-one":k<0n?"negative":"positive",aliases.get(key)];
      }else row=[node.op==="mul"&&squareOperands(node)?"square":node.op,bits,...children];
      footprints.push(row);return footprints.length-1;
    });
    return hashObject(["gs-code/arithmetic-cost-footprint-v1",footprints,indices,
      estimate.work.toString(),estimate.payload.toString(),estimate.peak.toString()]);
  }
  function describe(before,after){
    const encode=v=>({workPs:v.work.toString(),temporaryPayloadBytes:v.payload.toString(),
      peakLivePayloadBytes:v.peak.toString(),objective:v.rank.toString(),resultBits:v.resultBits});
    return freeze({profile:profile.identity,target:profile.target,inputs,defaultBits:profile.defaultBits,
      memoryWeight,peakMemoryWeight,minGainBps,before:encode(before),after:encode(after)});
  }
  return Object.freeze({profile,measure,describe,timingShape,
    improves:(candidate,baseline)=>candidate.rank<baseline.rank&&
      candidate.rank*10000n<=baseline.rank*BigInt(10000-minGainBps)});
}
// Bounds only inform cost selection. Preconditions themselves are costed
// without assuming that the precondition has already succeeded.
export function nativeArithmeticCostModel(fn,profile,{admitted=true}={}){
  if(!profile)return;
  if(!models.has(profile))models.set(profile,new WeakMap());
  const byFunction=models.get(profile);
  let pair=byFunction.get(fn);
  if(!pair){pair=new Map();byFunction.set(fn,pair);}
  if(pair.has(admitted))return pair.get(admitted);
  const {box,empty}=admitted?nativeIntegerBox(fn):{box:new Map(),empty:false};
  const inputs=Object.freeze(fn.parameters.filter(p=>p.type==="int").map(p=>{
    const [lo,hi]=box.get(p.name)??[];
    const bounded=!empty&&lo!==undefined&&hi!==undefined;
    const minimum=empty?1:lo!==undefined&&lo>0n?magnitudeBits(lo):
      hi!==undefined&&hi<0n?magnitudeBits(hi):1;
    return Object.freeze({name:p.name,bits:bounded?capWidth(Math.max(magnitudeBits(lo),magnitudeBits(hi))):
      capWidth(Math.max(profile.defaultBits,minimum)),
      source:bounded?"contract-bound":minimum>profile.defaultBits?"contract-minimum":"workload-assumption"});
  }));
  const result=model(profile,inputs);pair.set(admitted,result);return result;
}

// --- merged from src/native-integer-box.mjs (R10) ---
// Conservative integer argument boxes shared by cost estimation and
// machine range admission. Each extracted bound follows from a required
// conjunct. Missing bounds remain undefined; no synthetic ABI is imposed.
const min=(a,b)=>a===undefined||b<a?b:a;
const max=(a,b)=>a===undefined||b>a?b:a;
function literal(e){
  if(e.type!=="int")return;
  if(e.op==="literal")return BigInt(e.value);
  if(e.op==="neg"&&e.args[0].op==="literal")return -BigInt(e.args[0].value);
}
export function nativeIntegerBox(fn,initial=[undefined,undefined]){
  const box=new Map(fn.parameters.filter(p=>p.type==="int").map(p=>[p.name,[...initial]]));
  const seen=new Set(),pending=[...fn.requires];let extracted=0,complete=true;
  while(pending.length){
    const e=pending.pop();
    if(seen.has(e))continue;seen.add(e);
    if(e.op==="and"){pending.push(...e.args);continue;}
    if(e.op==="literal"&&e.type==="bool"&&e.value===true)continue;
    if(!["lt","lte","gt","gte","eq"].includes(e.op)){complete=false;continue;}
    let [a,b]=e.args,op=e.op,k=literal(b);
    if(a.op!=="var"||k===undefined){
      [a,b]=[b,a];k=literal(b);op=({lt:"gt",lte:"gte",gt:"lt",gte:"lte",eq:"eq"})[op];
    }
    if(a.op!=="var"||k===undefined||!box.has(a.name)){complete=false;continue;}
    const [lo,hi]=box.get(a.name);
    box.set(a.name,[op==="gt"?max(lo,k+1n):op==="gte"||op==="eq"?max(lo,k):lo,
      op==="lt"?min(hi,k-1n):op==="lte"||op==="eq"?min(hi,k):hi]);extracted++;
  }
  return {box,extracted,complete,empty:[...box.values()].some(([lo,hi])=>lo!==undefined&&hi!==undefined&&lo>hi)};
}

// --- Merged from src/native-arithmetic-economy.mjs (GS-CODE-RETIRE-ROOT-MJS-MASS-CLUSTER-R14) ---
// Amortized admission for empirical arithmetic optimization. Related
// timing receipts are workload-local performance observations, not
// proof transfer. Only a fresh exact comparison selects executable code.

function pairKey(context,workload,from,to){
  return hashObject(["gs-code/arithmetic-cost-pair-v1",context.environment,context.profile,workload,from,to]);
}
function pairs(record){
  const r=record.body;
  if(!r.workload||r.distribution!=="contract-box")return [];
  const base=r.measurements.find(m=>m.plan===r.incumbent);
  if(!base?.shape)return [];
  // Identical footprint alternatives in one receipt count as one case.
  // Keep the least favorable paired ratio, not the fastest observation.
  const result=new Map();
  for(const m of r.measurements){
    if(m.plan===base.plan||!m.shape)continue;
    const key=pairKey(r,r.workload,base.shape,m.shape),old=result.get(key);
    if(old&&old.upperRatioBps>=m.upperRatioBps)continue;
    result.set(key,{context:r.key,computation:r.computation,receipt:record.id,
      lowerPs:base.lowerPs,upperRatioBps:m.upperRatioBps,elapsedMs:r.elapsedMs,
      samples:r.samples,repeats:r.repeats,candidates:r.measurements.length});
  }
  return [...result];
}
// Rebuildable projection of the existing journal. Replacing a context
// removes its old pair observations. Repeated measurements or rule-set
// changes never multiply the number of distinct computation examples.
export function createArithmeticEconomyIndex(){
  return createTimingFamilyIndex(pairs,pairKey);
}
// The same replaceable projection supports any verified executable cost
// family. A fresh receipt replaces its context; distinct computations,
// not repeated trials or compiler rule snapshots, count as corroboration.
export function createTimingFamilyIndex(pairs,pairKey,merge=(a,b)=>b.upperRatioBps>a.upperRatioBps?b:a){
  const families=new Map(),contexts=new Map();
  function add(record){
    const context=record.body.key;
    for(const key of contexts.get(context)??[]){
      const family=families.get(key);family.delete(context);
      if(!family.size)families.delete(key);
    }
    const keys=[];
    for(const [key,value] of pairs(record)){
      if(!families.has(key))families.set(key,new Map());
      families.get(key).set(context,value);keys.push(key);
    }
    if(keys.length)contexts.set(context,keys);else contexts.delete(context);
  }
  function lookup(context,workload,from,to){
    const family=families.get(pairKey(context,workload,from,to));
    if(!family)return;
    const unique=new Map();
    for(const item of family.values()){
      if(item.computation===context.computation)continue;
      const old=unique.get(item.computation);
      // Multiple rule snapshots can contain the same case. Retain a
      // conservative observation for that computation, without counting
      // it repeatedly as independent corroboration.
      unique.set(item.computation,old?merge(old,item):item);
    }
    if(!unique.size)return;
    return [...unique.values()];
  }
  return Object.freeze({add,lookup});
}
const _r14_3_max=(a,b)=>a>b?a:b;
const _r14_3_min=(a,b)=>a<b?a:b;
const ceil=(a,b)=>(a+b-1n)/b;
const psPerMs=1000000000n;
const toPs=ms=>BigInt(Math.ceil(ms*1e9));
function estimateTrial(data){
  // Each run warms and verifies candidates, then executes repeated batches
  // with an approximately 1 ms target. The measured elapsed cost from
  // related work can supersede this primitive-based forecast.
  const {rows,samples,repeats}=data;
  let total=5000000000n;
  for(const row of rows){
    const batch=row.estimate.work*BigInt(samples);
    total+=batch*8n+_r14_3_max(batch,psPerMs)*BigInt(repeats);
  }
  return total;
}
// Account the sampled numerical data and a temporary evaluation region
// using the same widths and DAG payload estimates as plan extraction.
// Object/array overheads are explicit approximations, not a JS heap cap.
export function arithmeticTimingWorkspace(data){
  if(data.status!=="prepared")return 0;
  const argumentBytes=data.work.inputs.reduce((n,p)=>n+24+Math.ceil(p.bits/8),0);
  const samples=BigInt(data.samples)*BigInt(32+argumentBytes);
  let peak=0n,metadata=0n;
  for(const row of data.rows){
    peak=_r14_3_max(peak,row.estimate.peak+BigInt(Math.ceil(row.estimate.resultBits/8)));
    metadata+=BigInt(row.source.length*2+1024);
  }
  return Number(_r14_3_min(BigInt(Number.MAX_SAFE_INTEGER),samples+peak+metadata+4096n));
}
export function forecastArithmeticTuning(data,profile,{expectedCalls,lookup,workspace}={}){
  if(data.status!=="prepared")return data;
  if(expectedCalls!==undefined&&(!Number.isSafeInteger(expectedCalls)||expectedCalls<0))
    throw new Error("Expected a nonnegative safe integer execution forecast");
  const base=data.rows.find(r=>r.id===data.incumbent),threshold=BigInt(profile.minGainBps);
  const modeledTrial=estimateTrial(data);
  let measuredTrial=0n,covered=0,best=0n,preferred,relatedCases=0;
  const alternatives=[];
  for(const row of data.rows){
    if(row===base)continue;
    const related=data.work.distribution==="contract-box"?lookup?.(data.context,data.work.identity,base.shape,row.shape):undefined;
    let saving=0n,source="model-opportunity",support=0,upperRatioBps,examples=[];
    if(related?.length){
      support=related.length;relatedCases=Math.max(relatedCases,support);covered++;
      let lower=BigInt(related[0].lowerPs)+BigInt(base.penalty),upper=0;
      for(const r of related){
        lower=_r14_3_min(lower,BigInt(r.lowerPs)+BigInt(base.penalty));
        upper=Math.max(upper,r.upperRatioBps);
        // Scale observed experiment time for the new sample/repeat counts.
        // Never extrapolate a smaller trial cost from less measurement work.
        const scaled=ceil(toPs(r.elapsedMs)*BigInt(Math.max(r.samples,data.samples))*
          BigInt(Math.max(r.repeats,data.repeats))*BigInt(Math.max(r.candidates,data.rows.length)),
          BigInt(r.samples)*BigInt(r.repeats)*BigInt(r.candidates));
        measuredTrial=_r14_3_max(measuredTrial,scaled);
      }
      source=support===1?"related-lead":"related-corroborated";upperRatioBps=upper;
      if(BigInt(upper)<=10000n-threshold){
        saving=lower*(10000n-BigInt(upper))/10000n;
        // One related case is an exploration lead, not corroboration.
        if(support===1)saving/=2n;
      }
      examples=related.slice(0,4).map(r=>r.receipt);
    }else{
      // Optimistic exploration opportunity: allow the alternative to be
      // twice as cheap as the primitive model predicts. This explicit
      // heuristic does not pretend to be a measured expected speedup.
      const optimistic=row.estimate.rank/2n;
      if(optimistic<base.estimate.rank&&optimistic*10000n<=base.estimate.rank*(10000n-threshold))
        saving=base.estimate.rank-optimistic;
    }
    alternatives.push({plan:row.id,policy:row.mode,source,support,estimatedSavingPs:saving.toString(),
      ...(upperRatioBps!==undefined?{upperRatioBps,examples}:{})});
    if(saving>best){best=saving;preferred=row.id;}
  }
  // A miscalibrated primitive table must not veto its own correction
  // by continuing to overprice the experiment after complete empirical
  // pair coverage. Retain a margin on the related elapsed forecast.
  // With partial coverage, the unmeasured work still has a model cost.
  const empiricalTrial=ceil(measuredTrial*5n,4n);
  const complete=covered===data.rows.length-1;
  const cost=complete?_r14_3_max(5000000000n,empiricalTrial):_r14_3_max(modeledTrial,empiricalTrial);
  // Cache eviction is a lifecycle opportunity cost, not elapsed trial
  // time. Keep the two dimensions separate for the wall-clock portfolio.
  const displaced=BigInt(Math.ceil((workspace?.evictedUtilityNs??0)*1000)),
    lifecycle=cost+displaced;
  const breakEven=best>0n?ceil(lifecycle,best):undefined,
    benefit=expectedCalls===undefined?undefined:best*BigInt(expectedCalls);
  const admitted=workspace?.feasible!==false&&best>0n&&(benefit===undefined||benefit>=lifecycle);
  return {status:admitted?"admitted":"deferred",key:data.context.key,
    reason:workspace?.feasible===false?"workspace-capacity":best===0n?"no-estimated-gain":admitted?"estimated-payback":
      benefit>=cost?"workspace-opportunity-cost":"estimated-cost-exceeds-gain",
    candidates:data.rows.length,incumbent:data.incumbent,...(preferred?{preferred}:{}),
    estimatedTuningPs:cost.toString(),modeledTuningPs:modeledTrial.toString(),
    estimatedLifecycleCostPs:lifecycle.toString(),estimatedDisplacedUtilityPs:displaced.toString(),
    ...(workspace?{workspace}:{}),
    tuningCostSource:complete?"related-elapsed":covered?"mixed":"primitive-model",
    estimatedSavingPsPerCall:best.toString(),
    ...(breakEven!==undefined?{breakEvenCalls:breakEven.toString()}:{}),
    ...(benefit!==undefined?{expectedCalls,estimatedNetPs:(benefit-lifecycle).toString()}:{}),
    relatedCases,alternatives,scope:"Heuristic workload-local objective forecast, not a measured speed guarantee or semantic proof. Only exact local timing selects a replacement."};
}

// Budgeted lifecycle utility selection. Costs and benefits are exact
// integer objective units. A sparse Pareto frontier avoids a table
// indexed by a potentially enormous time budget. If the frontier grows
// too large, compare a bounded density schedule and the best singleton
// instead of spending the optimization budget on planning it.
export function selectOptimizationPortfolio(items,budget,{maxStates=2048,maxWork=200000}={}){
  const eligible=items.filter(r=>r.cost>0n&&r.cost<=budget)
    .map(r=>({...r,net:r.benefit-r.cost-(r.opportunityCost??0n)})).filter(r=>r.net>0n);
  const compare=(a,b)=>{
    const x=a.net*b.cost,y=b.net*a.cost;
    return x>y?-1:x<y?1:a.net>b.net?-1:a.net<b.net?1:a.key.localeCompare(b.key);
  };
  eligible.sort(compare);
  const empty={cost:0n,net:0n,tail:undefined};
  const better=(a,b)=>a.net>b.net||a.net===b.net&&a.cost<b.cost?a:b;
  const extend=(state,item)=>({cost:state.cost+item.cost,net:state.net+item.net,tail:{item,previous:state.tail}});
  let frontier=[empty],best=empty,method="exact-frontier",work=0;
  for(const item of eligible){
    work+=frontier.length;
    if(work>maxWork){method="bounded-density";break;}
    // Both sequences are already ordered by total cost. Merge them,
    // retaining only states with strictly increasing net utility.
    const added=[];
    for(const state of frontier){
      if(state.cost+item.cost>budget)break;
      added.push(extend(state,item));
    }
    const merged=[];let i=0,j=0,net=-1n;
    while(i<frontier.length||j<added.length){
      let next;
      if(j===added.length||i<frontier.length&&frontier[i].cost<added[j].cost)next=frontier[i++];
      else if(i===frontier.length||added[j].cost<frontier[i].cost)next=added[j++];
      else next=better(frontier[i++],added[j++]);
      if(next.net>net){merged.push(next);net=next.net;best=better(best,next);}
    }
    frontier=merged;
    if(frontier.length>maxStates){method="bounded-density";break;}
  }
  if(method==="bounded-density"){
    let greedy=empty,single=empty;
    for(const item of eligible){
      if(greedy.cost+item.cost<=budget)greedy=extend(greedy,item);
      single=better(single,extend(empty,item));
    }
    best=better(best,better(greedy,single));
  }
  const selected=[];
  for(let link=best.tail;link;link=link.previous)selected.push(link.item);
  selected.sort(compare);
  return {method,selected:selected.map(r=>r.key),cost:best.cost,net:best.net};
}

// --- Merged from src/native-arithmetic-feedback.mjs (GS-CODE-RETIRE-ROOT-MJS-MASS-CLUSTER-R14) ---
// Local, whole-region performance feedback. A timing receipt selects a
// compiler-generated plan identity; it never supplies executable text or
// a semantic equality. Benchmarking is explicit, ordinary lookup is lazy.

const _r14_4_id=z.string().regex(/^[a-f0-9]{64}$/),ps=z.number().int().min(1).max(Number.MAX_SAFE_INTEGER);
const policy=z.enum(["raw","ordinary","learned","calibrated","calibrated-ordinary"]);
const measurement=z.strictObject({plan:_r14_4_id,policies:z.array(policy).min(1).max(5),medianPs:ps,
  lowerPs:ps,upperPs:ps,medianRatioBps:ps,upperRatioBps:ps,payload:z.string().regex(/^\d+$/),
  peak:z.string().regex(/^\d+$/),shape:_r14_4_id.optional(),predictedPs:z.string().regex(/^\d+$/).optional()});
export const arithmeticTimingBody=z.strictObject({
  key:_r14_4_id,environment:_r14_4_id,profile:_r14_4_id,computation:_r14_4_id,incumbent:_r14_4_id,selected:_r14_4_id,policy,
  samples:z.number().int().min(32).max(1024),repeats:z.number().int().min(5).max(31),
  distribution:z.enum(["contract-box","necessary-box"]),workload:_r14_4_id.optional(),
  measurements:z.array(measurement).min(2).max(5),
  outcome:z.enum(["improved","retained"]),elapsedMs:z.number().finite().nonnegative()
}).superRefine((r,c)=>{
  const ids=new Set(r.measurements.map(m=>m.plan)),selected=r.measurements.find(m=>m.plan===r.selected);
  if(ids.size!==r.measurements.length||!ids.has(r.incumbent)||!selected?.policies.includes(r.policy)||
      (r.selected!==r.incumbent)!==(r.outcome==="improved")||
      r.measurements.some(m=>m.lowerPs>m.medianPs||m.medianPs>m.upperPs||
        (r.workload!==undefined)!==(m.shape!==undefined)||(r.workload!==undefined)!==(m.predictedPs!==undefined)))
    c.addIssue({code:"custom",message:"Inconsistent local arithmetic timing receipt"});
});
let _r14_4_environment;
function localEnvironment(){
  if(!_r14_4_environment){
    const files=["native-arithmetic-feedback.mjs","native-arithmetic-opt.mjs","native-arithmetic-cost.mjs",
      "native-integer-box.mjs","native-polynomial.mjs","native-quadratic.mjs","native-expression-graph.mjs",
      "native-rewrite.mjs","native-codegen.mjs","native-collection-opt.mjs","native-append.mjs","native-language.mjs","native-arithmetic-economy.mjs","../scripts/legacy-archive/generated/native-optimization.mjs"];
    _r14_4_environment=hashObject(["gs-code/arithmetic-timing-environment-v1",hostname(),cpus()[0]?.model??"",
      process.platform,process.arch,process.versions.node,process.versions.v8,cachedDataVersionTag(),
      files.map(file=>[file,digest(readFileSync(new URL(file,import.meta.url)))])]);
  }
  return _r14_4_environment;
}
const shapes=new WeakMap(),contexts=new WeakMap(),applications=new WeakMap();
function computation(fn){
  if(shapes.has(fn))return shapes.get(fn);
  let result;
  if(fn.resultType==="int"&&fn.parameters.every(p=>p.type==="int")&&isNativeArithmeticRegion(fn.body)){
    const names=new Map(fn.parameters.map((p,i)=>[p.name,"$"+i]));
    const roots=mapNativeExpressionGraph([fn.body,...fn.requires],(e,args)=>{
      if(e.op==="var"&&names.has(e.name))return {...e,name:names.get(e.name)};
      return args===undefined?e:{...e,args};
    });
    result=hashObject(["gs-code/positional-arithmetic-region-v1",fn.parameters.length,encodeNativeExpressionGraph(roots)]);
  }
  shapes.set(fn,result);return result;
}
export function arithmeticTimingContext(fn,profile,rewrites){
  if(!profile)return;
  const shape=computation(fn);
  if(!shape)return;
  // Cache only one immutable context per function/profile/rule snapshot.
  let byProfile=contexts.get(fn);
  if(!byProfile){byProfile=new WeakMap();contexts.set(fn,byProfile);}
  let byRules=byProfile.get(profile);
  if(!byRules){byRules=new Map();byProfile.set(profile,byRules);}
  const ruleIdentity=nativeRewriteIdentity(rewrites);
  // Rule provenance may acquire more receipts. Only the actual rule
  // identities affect the available plan space.
  if(byRules.has(ruleIdentity))return byRules.get(ruleIdentity);
  const env=localEnvironment(),rules=ruleIdentity?rewrites.rules.map(r=>r.rule).sort():[];
  const result=Object.freeze({environment:env,profile:profile.identity,computation:shape,
    key:hashObject(["gs-code/arithmetic-timing-v1",env,profile.identity,shape,rules])});
  if(byRules.size>=8)byRules.delete(byRules.keys().next().value);
  byRules.set(ruleIdentity,result);return result;
}
function policyPlan(fn,profile,rewrites,mode){
  if(mode==="raw")return;
  return nativeFunctionArithmeticPlan(fn,
    mode==="ordinary"||mode==="calibrated-ordinary"?undefined:rewrites,
    mode==="calibrated"||mode==="calibrated-ordinary"?profile:undefined);
}
function regionSource(fn,plan){
  const names=new Map(fn.parameters.map((p,i)=>[p.name,"p"+i]));
  const rendered=renderNativeArithmetic(plan??{root:fn.body,shared:[]},names);
  return "("+[...names.values()].join(",")+")=>{"+rendered.declarations.join("")+"return "+rendered.expression+";}";
}
function candidate(fn,profile,rewrites,mode){
  const arithmetic=policyPlan(fn,profile,rewrites,mode),plan=arithmetic?.get(fn.body);
  const source=regionSource(fn,plan);
  return {mode,arithmetic,plan,source,id:hashObject(["gs-code/arithmetic-executable-v1",source])};
}
// The record is advisory and must match a plan regenerated by the
// current compiler. It can never inject a body, source string or plan.
export function applyArithmeticFeedback(fn,arithmetic,profile,rewrites,lookup){
  if(!lookup||!profile)return;
  const context=arithmeticTimingContext(fn,profile,rewrites);
  if(!context)return;
  const receipt=lookup(context.key);
  if(!receipt||receipt.body.environment!==context.environment||receipt.body.profile!==context.profile||
      receipt.body.computation!==context.computation)return;
  const record=receipt.body;
  // A pinned journal snapshot returns immutable receipts. A repeated
  // compilation can reuse the exact validated application, rather than
  // render and hash both executable plans again. Mutable external lookup
  // results still take the full validation path.
  const cacheable=Object.isFrozen(receipt)&&Object.isFrozen(record);
  const cached=cacheable?applications.get(context):undefined;
  if(cached?.receipt===receipt&&cached.arithmetic===arithmetic)return cached.result;
  // Check the exact current incumbent, including sharing schedule.
  // Limit raw render work for very large compact expressions.
  if(nativeExpressionReferenceStats([fn.body]).occurrences>8192)return;
  if(hashObject(["gs-code/arithmetic-executable-v1",regionSource(fn,arithmetic?.get(fn.body))])!==record.incumbent)return;
  let plan=arithmetic;
  if(record.outcome==="improved"){
    const selected=candidate(fn,profile,rewrites,record.policy);
    if(selected.id!==record.selected)return;
    const isBody=r=>r.section==="body"&&r.path.length===0;
    const changes=Object.freeze([...(arithmetic?.changes??[]).filter(r=>!isBody(r)),
      ...(selected.arithmetic?.changes??[]).filter(isBody)]);
    plan=Object.freeze({get:e=>e===fn.body?selected.plan:arithmetic?.get(e),changes});
  }
  const result=Object.freeze({plan,selection:Object.freeze({function:fn.name,receipt:receipt.id,key:context.key,
    outcome:record.outcome,policy:record.policy,distribution:record.distribution,incumbent:record.incumbent,selected:record.selected,
    measurements:Object.freeze(record.measurements.map(({plan,medianPs,medianRatioBps,upperRatioBps})=>
      Object.freeze({plan,medianPs,medianRatioBps,upperRatioBps})))})});
  if(cacheable)applications.set(context,{receipt,arithmetic,result});
  return result;
}
// The same positional source can occasionally cause a different planner
// tie order after renaming. Never reuse a stale executable selection.
export function reusableArithmeticTiming(fn,profile,rewrites,receipt){
  return !!applyArithmeticFeedback(fn,policyPlan(fn,profile,rewrites,"calibrated"),profile,rewrites,
    key=>key===receipt.body.key?receipt:undefined);
}
const quantile=(values,q)=>[...values].sort((a,b)=>a-b)[Math.floor((values.length-1)*q)];
const median=values=>quantile(values,0.5);
const boundedPs=n=>Math.max(1,Math.min(Number.MAX_SAFE_INTEGER,Math.round(n)));
// A paired upper-quartile ratio, not merely a difference of independent
// medians, must clear the profile's improvement threshold. Include the
// same modeled memory penalties used by the compiler.
export function selectMeasuredArithmetic(rows,incumbent,minGainBps){
  const base=rows.find(r=>r.id===incumbent);
  if(!base)throw new Error("Missing incumbent timing");
  const ranked=rows.map(r=>{
    const ratios=r.times.map((n,i)=>(n+r.penalty)/(base.times[i]+base.penalty)*10000);
    return {entry:r,ratio:median(ratios),upper:quantile(ratios,0.75)};
  });
  const eligible=ranked.filter(r=>r.entry.id!==incumbent&&r.upper<=10000-minGainBps&&r.ratio<10000);
  eligible.sort((a,b)=>a.ratio-b.ratio||a.upper-b.upper||a.entry.id.localeCompare(b.entry.id));
  return {selected:eligible[0]?.entry??base,ranked};
}
function workload(fn,model,samples){
  const bounds=nativeIntegerBox(fn);
  if(bounds.empty)return;
  const estimate=model.measure(fn.body),inputs=model.describe(estimate,estimate).inputs;
  if(estimate.resultBits>131072||inputs.some(p=>p.bits>16384)||
      samples*inputs.reduce((n,p)=>n+p.bits,0)>64*1024*1024)return;
  const distribution=bounds.complete?"contract-box":"necessary-box";
  // Use the exact positional argument box and width assumptions, rather
  // than assuming two equally wide but differently distributed workloads
  // are interchangeable. Residual predicates remain a source of uncertainty.
  const identity=hashObject(["gs-code/arithmetic-workload-v1",distribution,
    inputs.map(({name,bits,source})=>[bits,source,...bounds.box.get(name).map(v=>v===undefined?null:v.toString())])]);
  return {bounds,inputs,distribution,identity};
}
function generatedInputs({bounds,inputs},samples){
  let state=0x4382bd9f7a39e7d5n;
  function word(){
    state=BigInt.asUintN(64,state^(state<<13n));state^=state>>7n;
    state=BigInt.asUintN(64,state^(state<<17n));return state;
  }
  function bits(n){let x=0n;for(let i=0;i<n;i+=64)x=x<<64n|word();return BigInt.asUintN(n,x);}
  const values=Array.from({length:samples},()=>inputs.map(({name,bits:n,source})=>{
    const [lo,hi]=bounds.box.get(name),limit=(1n<<BigInt(n))-1n;
    const l=lo??-limit,h=hi??limit;
    if(l>h)return l;
    if(source==="contract-bound")return l+bits(n+2)%(h-l+1n);
    // Full-width magnitudes for the declared unbounded workload,
    // intersected with any one-sided contract bound.
    let v=bits(n)|1n<<BigInt(n-1);
    if(word()&1n)v=-v;
    if(v<l||v>h){
      const lower=l>0n?l:l< -limit?-limit:l,upper=h<0n?h:h>limit?limit:h;
      if(lower>upper)return l>limit?l:h;
      v=lower+bits(n+2)%(upper-lower+1n);
    }
    return v;
  }));
  return values;
}
// Discovery and measurement share the exact same candidate set. Admission
// can inspect this immutable preparation without generating sample inputs
// or executing any candidate.
export function prepareArithmeticTiming(fn,profile,rewrites,{samples=128,repeats=11}={}){
  z.number().int().min(32).max(1024).parse(samples);
  z.number().int().min(5).max(31).parse(repeats);
  const context=arithmeticTimingContext(fn,profile,rewrites);
  if(!context)return {status:"not-applicable",reason:"Requires a configured arithmetic profile and a total integer-ring body"};
  const stats=nativeExpressionReferenceStats([fn.body]);
  if(stats.uniqueNodes>256||stats.occurrences>8192)
    return {status:"not-applicable",reason:"Graph exceeds this tuning run's evaluation budget"};
  const model=nativeArithmeticCostModel(fn,profile),work=workload(fn,model,samples);
  if(!work)return {status:"not-applicable",reason:"Operand or intermediate magnitude exceeds this tuning run's work budget, or the input box is empty"};
  const unique=new Map();
  let incumbent;
  for(const mode of ["calibrated","ordinary","learned","calibrated-ordinary","raw"]){
    const c=candidate(fn,profile,rewrites,mode);
    if(mode==="calibrated")incumbent=c.id;
    if(unique.has(c.id)){unique.get(c.id).policies.push(mode);continue;}
    const estimate=model.measure(c.plan?.root??fn.body,{shared:!!c.plan});
    if(estimate.resultBits>131072)continue;
    const penalty=Number(BigInt(profile.memoryWeight)*estimate.payload+BigInt(profile.peakMemoryWeight)*estimate.peak);
    const shape=model.timingShape(c.plan?.root??fn.body,{shared:!!c.plan});
    unique.set(c.id,{...c,policies:[mode],estimate,penalty,shape});
  }
  if(unique.size<2||!unique.has(incumbent))return {status:"no-alternatives",key:context.key,candidates:unique.size};
  return {status:"prepared",context,work,incumbent,rows:[...unique.values()],samples,repeats};
}
export function benchmarkArithmetic(input,functionName,profileInput,rewrites,{samples=128,repeats=11}={}){
  const start=performance.now(),profile=normalizeArithmeticProfile(profileInput);
  const fn=validateNativeProgram(input).functions.find(f=>f.name===functionName);
  if(!fn)throw new Error("Unknown tuning function "+functionName);
  const data=prepareArithmeticTiming(fn,profile,rewrites,{samples,repeats});
  if(data.status!=="prepared")return data;
  const {context,work,incumbent}=data,inputs=generatedInputs(work,samples);
  const rows=data.rows.map(c=>({...c,
    // The candidate is generated by the validated integer-ring renderer.
    run:Function('"use strict";return '+c.source)(),times:[]}));
  let expected=0n;
  for(const args of inputs){
    const value=evaluateNativeGraph([fn.body],new Map(fn.parameters.map((p,i)=>[p.name,args[i]])))[0];
    expected^=value;
    for(const row of rows)if(row.run(...args)!==value)throw new Error("Generated arithmetic candidate disagrees with the independent evaluator");
  }
  function execute(row,loops){
    let checksum=0n;
    const start=performance.now();
    for(let i=0;i<loops;i++){
      checksum=0n;
      for(const args of inputs)checksum^=row.run(...args);
    }
    const elapsed=performance.now()-start;
    if(checksum!==expected)throw new Error("Arithmetic tuning checksum mismatch");
    return boundedPs(elapsed*1e9/(loops*inputs.length));
  }
  for(const row of rows)for(let i=0;i<5;i++)execute(row,1);
  const probe=Math.max(...rows.map(row=>execute(row,1)));
  const loops=Math.max(1,Math.min(64,Math.floor(1000000000/(probe*inputs.length))));
  for(let i=0;i<repeats;i++)for(let j=0;j<rows.length;j++){
    const row=rows[(i+j)%rows.length];row.times.push(execute(row,loops));
  }
  const {selected,ranked}=selectMeasuredArithmetic(rows,incumbent,profile.minGainBps);
  const body=arithmeticTimingBody.parse({...context,incumbent,selected:selected.id,policy:selected.mode,
    outcome:selected.id===incumbent?"retained":"improved",samples,repeats,distribution:work.distribution,workload:work.identity,elapsedMs:performance.now()-start,
    measurements:ranked.map(({entry,ratio,upper})=>({plan:entry.id,policies:entry.policies,
      medianPs:median(entry.times),lowerPs:quantile(entry.times,0.25),upperPs:quantile(entry.times,0.75),
      medianRatioBps:boundedPs(ratio),upperRatioBps:boundedPs(upper),
      payload:entry.estimate.payload.toString(),peak:entry.estimate.peak.toString(),
      shape:entry.shape,predictedPs:entry.estimate.work.toString()}))});
  return {status:"measured",body};
}

// --- Merged from src/native-arithmetic-opt.mjs (GS-CODE-RETIRE-ROOT-MJS-MASS-CLUSTER-R14) ---
// Cost-directed lowering of total integer regions. Canonical source IR
// stays intact; the execution plan shares the verifier's polynomial theory.
const simpleCost=Number(costModel.arithmetic_cost(1n,0n,0n,0n));
const weights={add:simpleCost,sub:simpleCost,neg:simpleCost,mul:Number(costModel.arithmetic_cost(0n,1n,0n,0n))};
const bindingCost=Number(costModel.arithmetic_cost(0n,0n,1n,0n));
const callCost=Number(costModel.arithmetic_cost(0n,0n,0n,1n));
const operation=op=>Object.hasOwn(weights,op);
class BudgetExhausted extends Error {}
// Rule snapshots are immutable cache contexts; a new catalog identity
// cannot return an execution plan compiled under a different rule set.
const _r14_5_contexts=new WeakMap(),context=()=>({plans:new WeakMap(),functionPlans:new WeakMap(),
  summaries:new WeakMap(),programPlans:new WeakMap(),globalPlans:new WeakMap()});
const ordinary=context(),profileContexts=new WeakMap();
function planContext(rewrites,profile){
  if(profile){
    if(!profileContexts.has(profile))profileContexts.set(profile,{ordinary:context(),rewrites:new WeakMap()});
    const c=profileContexts.get(profile);
    if(!nativeRewriteIdentity(rewrites))return c.ordinary;
    if(!c.rewrites.has(rewrites))c.rewrites.set(rewrites,context());
    return c.rewrites.get(rewrites);
  }
  if(!nativeRewriteIdentity(rewrites))return ordinary;
  if(!_r14_5_contexts.has(rewrites))_r14_5_contexts.set(rewrites,context());
  return _r14_5_contexts.get(rewrites);
}
export {isNativeArithmeticRegion};
function graphCost(root,tick=()=>{}){
  const seen=new Set(),uses=new Map(),order=[];
  let arithmetic=0,operations=0;
  function visit(n){
    uses.set(n,(uses.get(n)??0)+1);
    if(seen.has(n))return;
    seen.add(n);tick();
    for(const a of n.args??[])visit(a);
    if(operation(n.op)){arithmetic+=weights[n.op];operations++;order.push(n);}
  }
  visit(root);
  const shared=order.filter(n=>uses.get(n)>1);
  return {cost:arithmetic+shared.length*bindingCost,operations,shared};
}
function buildPlan(expression,resolveCall,rewrites,model,baselineShared=false){
  let work=0,serial=0,reusedTemplates=0;
  const tick=(n=1)=>{work+=n;if(work>20000)throw new BudgetExhausted();};
  const charge=n=>tick(1+Math.ceil((n<0n?-n:n).toString(2).length/64));
  const nodes=new Map(),variables=new Set();
  function intern(key,body){
    if(!nodes.has(key))nodes.set(key,Object.freeze({id:++serial,...body}));
    return nodes.get(key);
  }
  const lit=value=>{charge(value);return intern("i:"+value,{op:"literal",value});};
  const variable=name=>{variables.add(name);return intern("v:"+name,{op:"var",name});};
  const value=n=>n.op==="literal"?n.value:undefined;
  function make(op,a,b){
    tick();
    const x=value(a),y=b===undefined?undefined:value(b);
    if(op==="neg"){
      if(x!==undefined)return lit(-x);
      if(a.op==="neg")return a.args[0];
    }else if(x!==undefined&&y!==undefined){
      charge(x);charge(y);
      return lit(op==="add"?x+y:op==="sub"?x-y:x*y);
    }else if(op==="add"){
      if(x===0n)return b;if(y===0n)return a;
    }else if(op==="sub"){
      if(a===b)return lit(0n);if(y===0n)return a;
      if(x===0n)return make("neg",b);
    }else if(op==="mul"){
      if(x===0n||y===0n)return lit(0n);
      if(x===1n)return b;if(y===1n)return a;
      if(x===-1n)return make("neg",b);if(y===-1n)return make("neg",a);
    }
    if((op==="add"||op==="mul")&&a.id>b.id)[a,b]=[b,a];
    const args=Object.freeze(b===undefined?[a]:[a,b]);
    const depth=1+Math.max(...args.map(n=>n.depth??0));
    if(depth>384)throw new BudgetExhausted();
    return intern(op+":"+args.map(n=>n.id).join(":"),{op,args,depth});
  }
  // A global candidate is compared with locally optimized arguments and
  // direct operations, plus a conservative dispatch estimate. Callee body
  // costs are deliberately omitted: this discourages indiscriminate inlining.
  // The baseline is a count of occurrences, not a traversal of them.
  // Accumulate exact BigInt costs over the DAG once. A node referenced
  // twice contributes twice to the expanded baseline but is visited once.
  const baselines=new Map();
  function baseline(e){
    if(baselines.has(e))return baselines.get(e);
    tick();
    let result;
    if(resolveCall&&isNativeArithmeticRegion(e)){
      const local=planNativeArithmetic(e,rewrites);
      if(local)result=[BigInt(local.afterCost),BigInt(local.afterOperations),0n];
    }
    if(!result){
      result=e.op==="call"?[BigInt(callCost),0n,1n]:operation(e.op)?[BigInt(weights[e.op]),1n,0n]:[0n,0n,0n];
      for(const child of e.args??[]){
        const cost=baseline(child);
        for(let i=0;i<3;i++)result[i]+=cost[i];
      }
    }
    baselines.set(e,result);return result;
  }
  const [originalCost,originalOperations,originalCalls]=baseline(expression);
  const instances=new Map(),inheritedRules=new Map();
  function instantiate(root,env){
    // A previously established callee plan is a compact, immutable
    // arithmetic template. Substitute the arguments into its DAG once.
    const memo=new Map();
    function visit(n){
      if(memo.has(n))return memo.get(n);
      tick();
      const result=n.op==="literal"?lit(n.value):n.op==="var"?env.get(n.name):
        make(n.op,...n.args.map(visit));
      memo.set(n,result);return result;
    }
    return visit(root);
  }
  const rootBindings=new Map();
  const lowered=new WeakMap();
  function lower(e,env=rootBindings,depth=0){
    // A shared source node may only reuse its value under the same
    // argument substitution. Each callee instance owns its bindings.
    let memo=lowered.get(env);
    if(!memo){memo=new Map();lowered.set(env,memo);}
    if(memo.has(e))return memo.get(e);
    tick();
    let result;
    if(e.op==="literal")result=lit(BigInt(e.value));
    else if(e.op==="var")result=env===rootBindings?variable(e.name):env.get(e.name);
    else if(e.op==="call"){
      if(!resolveCall||depth>=128)throw new BudgetExhausted();
      const resolved=resolveCall(e.callee);
      if(!resolved)throw new Error("Ineligible arithmetic invocation");
      const {fn,plan}=resolved;
      const args=e.args.map(a=>lower(a,env,depth));
      let instancesOf=instances.get(fn);
      if(!instancesOf){instancesOf=new Map();instances.set(fn,instancesOf);}
      const key=args.map(a=>a.id).join(",");
      if(instancesOf.has(key))result=instancesOf.get(key);
      else{
        const bindings=new Map(fn.parameters.map((p,i)=>[p.name,args[i]]));
        result=plan?(reusedTemplates++,instantiate(plan.root,bindings)):lower(fn.body,bindings,depth+1);
        for(const info of plan?.researchRules??[])inheritedRules.set(info.rule,info);
        instancesOf.set(key,result);
      }
    }else result=make(e.op,...e.args.map(a=>lower(a,env,depth)));
    memo.set(e,result);return result;
  }
  const original=lower(expression);
  const estimateBefore=model?.measure(expression,{shared:baselineShared,tick});
  const scores=model?new WeakMap():undefined;
  function scoreGraph(root,chargeWork=()=>{}){
    if(scores?.has(root)){chargeWork();return scores.get(root);}
    const score=graphCost(root,chargeWork);
    if(model){score.estimate=model.measure(root,{shared:true,tick:chargeWork});scores.set(root,score);}
    return score;
  }
  const rank=s=>model?s.estimate.rank:s.cost;
  let best=original,score=scoreGraph(best),method="total-region-dag",researchRules=[...inheritedRules.values()];
  function consider(candidate,label,rules=researchRules,proposed=scoreGraph(candidate)){
    if(rank(proposed)<rank(score)){best=candidate;score=proposed;method=label;researchRules=rules;}
  }
  if(score.cost!==0&&(model||originalCost>=4)){
    // Exact sparse normalization is a second candidate, not an obligatory
    // expansion. The cheap factored DAG remains available on exhaustion.
    try{
      const names=[...variables].sort(),basis=createNativeIntegerBasis(names,tick);
      const normal=basis.normalForm(original),terms=basis.terms(normal);
      // Multivariate Horner extraction groups terms on one variable at a
      // time. Prefer repeated variables; try the opposite order as well.
      // Powers use a shared squaring DAG rather than repeated multiplication.
      function power(v,n){
        tick();
        if(n===0)return lit(1n);if(n===1)return v;
        const half=power(v,Math.floor(n/2)),square=make("mul",half,half);
        return n%2?make("mul",square,v):square;
      }
      function horner(ts,reverse){
        tick(ts.length+1);
        if(!ts.length)return lit(0n);
        const counts=new Map();
        for(const t of ts)for(let i=0;i<t.powers.length;i+=2){
          tick();const id=t.powers[i];
          counts.set(id,(counts.get(id)??0)+1);
        }
        if(!counts.size)return lit(ts.reduce((sum,t)=>sum+t.coefficient,0n));
        const index=[...counts].sort((a,b)=>b[1]-a[1]||(reverse?b[0]-a[0]:a[0]-b[0]))[0][0];
        const grouped=new Map();
        for(const t of ts){
          const powers=[];let exponent=0;
          for(let i=0;i<t.powers.length;i+=2){
            if(t.powers[i]===index)exponent=t.powers[i+1];
            else powers.push(t.powers[i],t.powers[i+1]);
          }
          if(!grouped.has(exponent))grouped.set(exponent,[]);
          grouped.get(exponent).push({powers,coefficient:t.coefficient});
        }
        const exponents=[...grouped.keys()].sort((a,b)=>b-a),v=variable(names[index]);
        let previous=exponents[0],result=horner(grouped.get(previous),reverse);
        for(const exponent of exponents.slice(1)){
          result=make("add",make("mul",result,power(v,previous-exponent)),horner(grouped.get(exponent),reverse));
          previous=exponent;
        }
        return previous?make("mul",result,power(v,previous)):result;
      }
      function checkCandidate(candidate,label){
        // Same canonical normal form establishes exact ring equality. No
        // search or approximate samples participate in accepting a plan.
        if(candidate){
          const proposed=scoreGraph(candidate,model?tick:undefined);
          if(rank(proposed)<rank(score)&&basis.normalForm(candidate)===normal)
            consider(candidate,label,researchRules,proposed);
        }
      }
      function squareCandidate(){
        const coefficients=new Map(terms.map(t=>[t.powers.join(","),t.coefficient]));
        let factor=0n,pivot=-1;
        const abs=x=>x<0n?-x:x;
        const gcd=(a,b)=>{
          b=abs(b);
          while(b){charge(a);charge(b);[a,b]=[b,a%b];}
          return a;
        };
        for(const {powers,coefficient} of terms){
          tick(powers.length+1);
          const degree=powers.filter((_,i)=>i%2).reduce((a,b)=>a+b,0);
          if(degree>2)return;
          if(degree===2){
            factor=gcd(factor,coefficient);
            if(powers.length===2&&powers[1]===2)pivot=powers[0];
          }
        }
        if(pivot<0||factor===0n)return;
        const diagonal=coefficients.get(pivot+",2");
        if(diagonal<0n)factor=-factor;
        const root=integerSquareRoot(diagonal/factor,tick);
        if(root===0n||root*root!==diagonal/factor)return;
        const divisor=2n*factor*root;
        const linear=[];
        for(let i=0;i<names.length;i++){
          let coefficient;
          if(i===pivot)coefficient=root;
          else{
            const pair=i<pivot?[i,1,pivot,1]:[pivot,1,i,1];
            const cross=coefficients.get(pair.join(","))??0n;
            if(cross%divisor!==0n)return;
            coefficient=cross/divisor;
          }
          if(coefficient!==0n)linear.push(make("mul",lit(coefficient),variable(names[i])));
        }
        const offset=coefficients.get(pivot+",1")??0n;
        if(offset%divisor!==0n)return;
        const bias=offset/divisor;
        let form=lit(bias);
        for(const term of linear)form=make("add",form,term);
        charge(factor);charge(bias);
        const remainder=(coefficients.get("")??0n)-factor*bias*bias;
        return make("add",make("mul",lit(factor),make("mul",form,form)),lit(remainder));
      }
      checkCandidate(squareCandidate(),"polynomial-square");
      for(const reverse of [false,true])checkCandidate(horner(terms,reverse),"polynomial-horner");
    }catch(error){if(!(error instanceof BudgetExhausted))throw error;}
  }
  // Collective laws supply an additional candidate, not a replacement
  // for the built-in polynomial search. A separate work allowance keeps
  // exhausted learned matching from losing an already available plan.
  if(nativeRewriteIdentity(rewrites)&&score.cost>0){
    work=0;
    try{
      function rewrite(root,used){
        return mapNativeExpressionGraph([root],(n,args)=>{
          tick();
          let selected=args===undefined?n:make(n.op,...args);
          if(!operation(selected.op))return selected;
          const applicable=nativeRewritesFor(rewrites,selected);
          if(!applicable.length)return selected;
          let local=rank(scoreGraph(selected,tick));
          // Only strict cost improvements are adopted at a vertex. No
          // cycles or speculative equal-cost rewrite expansion.
          for(const {rule,info} of applicable){
            for(const bindings of matchNativeRewrite(rule,selected,tick)){
              const candidate=mapNativeExpressionGraph([rule.rhs],(e,children)=>{
                tick();
                return e.op==="literal"?lit(BigInt(e.value)):e.op==="var"?bindings.get(e.name):
                  make(e.op,...children);
              })[0];
              const cost=rank(scoreGraph(candidate,tick));
              if(cost<local){
                selected=candidate;local=cost;used.set(info.rule,info);break;
              }
            }
          }
          return selected;
        })[0];
      }
      for(const initial of new Set([original,best])){
        let root=initial,previous=rank(scoreGraph(root,tick));
        const used=new Map(inheritedRules);
        if(initial===best)for(const info of researchRules)used.set(info.rule,info);
        while(previous>0){
          const candidate=rewrite(root,used),proposed=scoreGraph(candidate,tick);
          if(rank(proposed)>=previous)break;
          consider(candidate,"research-polynomial",[...used.values()],proposed);
          root=candidate;previous=rank(proposed);
        }
      }
    }catch(error){if(!(error instanceof BudgetExhausted))throw error;}
  }
  // No-cost increase for this static arithmetic cost model. Never change
  // the source representation, or force an expensive algebraic candidate.
  if(model?!model.improves(score.estimate,estimateBefore):score.cost>=originalCost)return undefined;
  const count=(name,n)=>n<=BigInt(Number.MAX_SAFE_INTEGER)?{[name]:Number(n)}:
    {[name]:Number.MAX_SAFE_INTEGER,[name+"Exact"]:n.toString()};
  return Object.freeze({root:best,shared:Object.freeze(score.shared),method,
    ...(model?{arithmeticEstimate:model.describe(estimateBefore,score.estimate)}:{}),
    ...(researchRules.length?{researchRules:Object.freeze(researchRules.sort((a,b)=>a.rule.localeCompare(b.rule)))}:{}),
    ...count("beforeCost",originalCost),afterCost:score.cost,...count("beforeOperations",originalOperations),afterOperations:score.operations,
    ...(resolveCall?{...count("beforeCalls",originalCalls),afterCalls:0,instantiatedCalls:[...instances.values()].reduce((n,m)=>n+m.size,0),reusedTemplates}:{})});
}
export function planNativeArithmetic(expression,rewrites,model){
  if(!isNativeArithmeticRegion(expression)||!operation(expression.op))return undefined;
  const {plans}=planContext(rewrites,model);
  if(plans.has(expression))return plans.get(expression);
  let result;
  try{result=buildPlan(expression,undefined,rewrites,model);}catch(error){
    if(!(error instanceof BudgetExhausted))throw error;
    // A profile does not make a failed estimate evidence of a benefit.
    if(model)result=planNativeArithmetic(expression,rewrites);
  }
  plans.set(expression,result);return result;
}

// Compile a function's maximal eligible regions once. Both executable
// lowering and the agent report consume the same immutable plan.
function functionPlan(fn,classify,resolveCall,rewrites,profile){
  const selected=new Map(),changes=[];
  function visit(e,section,path){
    const model=profile?nativeArithmeticCostModel(fn,profile,{admitted:section==="body"}):undefined;
    if(isNativeArithmeticRegion(e)){
      record(e,section,path,planNativeArithmetic(e,rewrites,model));
      return;
    }
    if(resolveCall&&classify(e)){
      let plan;
      try{plan=buildPlan(e,resolveCall,model?undefined:rewrites);}catch(error){if(!(error instanceof BudgetExhausted))throw error;}
      if(plan){
        // The existing call-dispatch selection stays intact. Re-rank
        // the now-pure inlined graph without charging its shared vertices
        // twice; the estimate is explicitly scoped to that lowered graph.
        if(model){
          try{
            const refined=buildPlan(plan.root,undefined,rewrites,model,true);
            if(refined)plan=Object.freeze({...plan,root:refined.root,shared:refined.shared,
              afterCost:refined.afterCost,afterOperations:refined.afterOperations,method:refined.method,
              researchRules:Object.freeze([...new Map([...(plan.researchRules??[]),...(refined.researchRules??[])].map(r=>[r.rule,r])).values()]),
              arithmeticEstimate:Object.freeze({...refined.arithmeticEstimate,scope:"inlined-region"})});
          }catch(error){if(!(error instanceof BudgetExhausted))throw error;}
        }
        record(e,section,path,plan);return;
      }
    }
    for(let i=0;i<(e.args?.length??0);i++)visit(e.args[i],section,[...path,i]);
  }
  function record(e,section,path,plan){
    if(!plan)return;
    selected.set(e,plan);
    changes.push(Object.freeze({function:fn.name,section,path:Object.freeze(path),method:plan.method,
      beforeCost:plan.beforeCost,afterCost:plan.afterCost,
      beforeOperations:plan.beforeOperations,afterOperations:plan.afterOperations,
      ...(plan.researchRules?.length?{researchRules:plan.researchRules}:{}),
      ...(plan.arithmeticEstimate?{arithmeticEstimate:plan.arithmeticEstimate}:{}),
      ...(plan.beforeCostExact===undefined?{}:{beforeCostExact:plan.beforeCostExact}),
      ...(plan.beforeOperationsExact===undefined?{}:{beforeOperationsExact:plan.beforeOperationsExact}),
      ...(plan.beforeCalls===undefined?{}:{beforeCalls:plan.beforeCalls,afterCalls:0,instantiatedCalls:plan.instantiatedCalls,reusedTemplates:plan.reusedTemplates,
        ...(plan.beforeCallsExact===undefined?{}:{beforeCallsExact:plan.beforeCallsExact})})}));
  }
  fn.requires.forEach((e,i)=>visit(e,"requires",[i]));
  visit(fn.body,"body",[]);
  return Object.freeze({get:e=>selected.get(e),changes:Object.freeze(changes)});
}
export function nativeFunctionArithmeticPlan(fn,rewrites,profile){
  const {functionPlans}=planContext(rewrites,profile);
  if(!functionPlans.has(fn))functionPlans.set(fn,functionPlan(fn,undefined,undefined,rewrites,profile));
  return functionPlans.get(fn);
}

// A summary depends on the compiler-owned function and its direct child
// summaries, not the current whole-program hash. Editing a callee therefore
// invalidates affected callers transitively, while unrelated plans survive.
export function nativeProgramArithmeticPlans(program,rewrites,profile){
  const {programPlans,summaries,globalPlans}=planContext(rewrites,profile);
  if(programPlans.has(program))return programPlans.get(program);
  const byName=new Map(program.functions.map(f=>[f.name,f])),current=new Map();
  function summarize(name){
    if(current.has(name))return current.get(name);
    const fn=byName.get(name),deps=nativeDependencies(fn).map(summarize);
    const old=summaries.get(fn);
    if(old&&old.deps.length===deps.length&&deps.every((d,i)=>d===old.deps[i])){
      current.set(name,old);return old;
    }
    const callable=new Map(deps.filter(d=>d.total).map(d=>[d.fn.name,d.fn]));
    const cache=new WeakMap();
    function classify(e){
      if(cache.has(e))return cache.get(e);
      const total=isNativeArithmeticRegion(e)||e.type==="int"&&
        (operation(e.op)||e.op==="call"&&callable.has(e.callee))&&e.args.every(classify);
      cache.set(e,total);return total;
    }
    const total=fn.resultType==="int"&&!fn.requires.length&&fn.parameters.every(p=>p.type==="int")&&classify(fn.body);
    const result={fn,deps,total,classify,callable};
    summaries.set(fn,result);current.set(name,result);return result;
  }
  function prepare(summary){
    // Evaluate dependencies in postorder rather than recursively asking
    // every call site to recompile the same transitive callee.
    const pending=[[summary,false]];
    while(pending.length){
      const [s,ready]=pending.pop();
      if(globalPlans.has(s))continue;
      if(!s.callable.size){globalPlans.set(s,nativeFunctionArithmeticPlan(s.fn,rewrites,profile));continue;}
      if(!ready){
        pending.push([s,true]);
        for(const d of s.deps)if(d.total&&!globalPlans.has(d))pending.push([d,false]);
        continue;
      }
      const resolve=name=>{
        const d=summarize(name);
        if(!d.total)return undefined;
        // Keep the ordinary global arithmetic candidate as the starting
        // template, even if a learned callee plan has a different shape.
        // The same learned rules are considered after inlining, against
        // the optimized local-argument baseline and ordinary candidates.
        const plan=nativeRewriteIdentity(rewrites)||profile?nativeProgramArithmeticPlans(program).get(d.fn):globalPlans.get(d);
        // Every transitively total callee is a dependency of one of the
        // already prepared direct callees. Fall back to its body if its
        // executable plan retained the original root.
        return {fn:d.fn,plan:plan?.get(d.fn.body)};
      };
      globalPlans.set(s,functionPlan(s.fn,s.classify,resolve,rewrites,profile));
    }
    return globalPlans.get(summary);
  }
  const result=Object.freeze({get:fn=>prepare(summarize(fn.name))});
  programPlans.set(program,result);return result;
}

// Emit only the selected pure region. Shared expressions are evaluated once
// in topological order. Nested conditional branches keep their own region.
export function renderNativeArithmetic(plan,names){
  const shared=new Map(plan.shared.map((n,i)=>[n,"t"+i]));
  const operator={add:"+",sub:"-",mul:"*"};
  function expression(n,definition=false){
    if(!definition&&shared.has(n))return shared.get(n);
    if(n.op==="literal")return "("+n.value+"n)";
    if(n.op==="var")return names.get(n.name);
    if(n.op==="neg")return "(-"+expression(n.args[0])+")";
    return "("+expression(n.args[0])+operator[n.op]+expression(n.args[1])+")";
  }
  const declarations=plan.shared.map(n=>"const "+shared.get(n)+"="+expression(n,true)+";");
  return {declarations,expression:expression(plan.root)};
}

// --- Merged from src/native-arithmetic-opt.mjs (GS-CODE-RETIRE-ROOT-MJS-MASS-CLUSTER-R11) ---
// Independently certified integer-ring rewrite patterns for the native
// arithmetic planner. A source experiment may prove equality only on its
// own contracts; the abstract rule must instead hold for all bindings.

const schema="gs-code/native-ring-rewrite-v1",certified=new WeakSet(),sets=new WeakMap();
class Exhausted extends Error {}
const commutative=op=>op==="add"||op==="mul";
const _r11g1_operation=op=>op==="add"||op==="sub"||op==="mul"||op==="neg";
const key=node=>node.op+":"+(node.args?.length??0);

// Parameter positions identify source bindings, but placeholder numbering
// follows the left-hand pattern, independently of names and unused inputs.
export function certifyNativeRewrite(before,after){
  if(before.resultType!=="int"||after.resultType!=="int"||
     before.parameters.length!==after.parameters.length||
     before.parameters.some((p,i)=>p.type!==after.parameters[i].type)||
     !_r11g1_operation(before.body.op)||!isNativeArithmeticRegion(before.body)||
     !isNativeArithmeticRegion(after.body))return;
  const slots=new Map(before.parameters.map((p,i)=>[p.name,i])),
    other=new Map(after.parameters.map((p,i)=>[p.name,i])),roles=new Map();
  let valid=true,work=0;
  const tick=(n=1)=>{if((work+=n)>20000)throw new Exhausted();};
  function normalize(root,bindings,declare){
    return mapNativeExpressionGraph([root],(e,args)=>{
      tick();
      if(e.op==="var"){
        const position=bindings.get(e.name);
        if(position===undefined){valid=false;return e;}
        if(!roles.has(position)){
          if(!declare){valid=false;return e;}
          roles.set(position,"$"+roles.size);
        }
        return {...e,name:roles.get(position)};
      }
      return args===undefined?e:{...e,args};
    })[0];
  }
  try{
    const [lhs,rhs]=shareNativeExpressionRoots([normalize(before.body,slots,true),normalize(after.body,other,false)]);
    if(!valid||nativeExpressionObjectHash(lhs)===nativeExpressionObjectHash(rhs))return;
    const names=[...roles.values()],basis=createNativeIntegerBasis(names,tick);
    const normal=basis.normalForm(lhs);
    if(basis.normalForm(rhs)!==normal)return;
    const graph=encodeNativeExpressionGraph([lhs,rhs]);
    const rule=Object.freeze({id:hashObject([schema,graph]),lhs,rhs,
      proof:hashObject([schema,names.length,basis.terms(normal).map(t=>[t.powers,t.coefficient.toString()])])});
    certified.add(rule);return rule;
  }catch(error){if(!(error instanceof Exhausted||error instanceof RangeError))throw error;}
}
// The set pins the exact accepted laws and source receipts for one
// compilation. Only locally certified rule objects enter the index.
export function createNativeRewriteSet(entries){
  const unique=new Map();
  for(const {rule,experiment,evidence} of entries){
    if(!certified.has(rule))throw new Error("Uncertified native rewrite");
    const origin=Object.freeze({experiment,evidence});
    const known=unique.get(rule.id);
    if(known){
      if(!known.origins.some(o=>o.experiment===experiment&&o.evidence===evidence))known.origins.push(origin);
    }else unique.set(rule.id,{rule,origins:[origin]});
  }
  const index=new Map(),descriptions=[];
  for(const {rule,origins} of [...unique.values()].sort((a,b)=>a.rule.id.localeCompare(b.rule.id))){
    origins.sort((a,b)=>String(a.experiment).localeCompare(String(b.experiment))||String(a.evidence).localeCompare(String(b.evidence)));
    const info=Object.freeze({rule:rule.id,proof:rule.proof,origins:Object.freeze(origins)});
    const entry=Object.freeze({rule,info}),bucket=key(rule.lhs);
    if(!index.has(bucket))index.set(bucket,[]);
    index.get(bucket).push(entry);descriptions.push(info);
  }
  if(!descriptions.length)return undefined;
  const result=Object.freeze({schema,identity:hashObject([schema,descriptions]),count:descriptions.length,
    rules:Object.freeze(descriptions)});
  for(const bucket of index.values())Object.freeze(bucket);
  sets.set(result,index);return result;
}
export const nativeRewriteIdentity=set=>sets.has(set)?set.identity:undefined;
export const nativeRewritesFor=(set,node)=>sets.get(set)?.get(key(node))??[];
// The planner's nodes are already structurally interned. Matching a
// repeated hole therefore uses object identity, not a tree expansion.
// Match both orders of commutative nodes, with the planner's work budget
// charging the actual branch copies and compared DAG pairs.
export function* matchNativeRewrite(rule,target,tick){
  if(!certified.has(rule))return;
  const branches=[{pending:[[rule.lhs,target]],matched:new Map(),bindings:new Map()}];
  while(branches.length){
    const {pending,matched,bindings}=branches.pop();
    let valid=true;
    while(pending.length){
      tick();
      const [pattern,node]=pending.pop();
      if(matched.has(pattern)){if(matched.get(pattern)!==node){valid=false;break;}continue;}
      matched.set(pattern,node);
      if(pattern.op==="var"){bindings.set(pattern.name,node);continue;}
      if(pattern.op!==node.op){valid=false;break;}
      if(pattern.op==="literal"){
        if(BigInt(pattern.value)!==BigInt(node.value)){valid=false;break;}
        continue;
      }
      if(pattern.args.length!==node.args?.length){valid=false;break;}
      if(commutative(pattern.op)&&pattern.args[0]!==pattern.args[1]&&node.args[0]!==node.args[1]){
        tick(pending.length+matched.size+bindings.size+1);
        branches.push({pending:[...pending,[pattern.args[1],node.args[0]],[pattern.args[0],node.args[1]]],
          matched:new Map(matched),bindings:new Map(bindings)});
      }
      for(let i=pattern.args.length-1;i>=0;i--)pending.push([pattern.args[i],node.args[i]]);
    }
    if(valid)yield bindings;
  }
}

// --- Merged from src/native-components.mjs (GS-CODE-RETIRE-ROOT-MJS-MASS-CLUSTER-R14) ---
// Components are compiler-owned declaration closures. Their identity
// forgets source spelling but preserves types, contracts and every
// transitive invocation (including named iteration steps).

const _r14_6_schema="gs-code/native-component-v1";
const _r14_6_compare=(a,b)=>a<b?-1:a>b?1:0;
const indexes=new WeakMap(),summaries=new WeakMap();
const _r14_6_interfaceKey=fn=>JSON.stringify([fn.parameters.map(p=>p.type),fn.resultType,fn.requires.length,fn.ensures.length]);
export function nativeComponentIndex(input){
  const program=validateNativeProgram(input);
  if(indexes.has(program))return indexes.get(program);
  const functions=new Map(program.functions.map(f=>[f.name,f])),entries=new Map();
  function get(name){
    if(entries.has(name))return entries.get(name);
    const fn=functions.get(name);
    if(!fn)throw new Error("Unknown component function "+name);
    const children=nativeDependencies(fn).map(n=>[n,get(n)]);
    const deps=new Map(children.map(([n,child])=>[n,child.identity]));
    // Alpha identity is a reusable semantic component; a compiled plan
    // additionally binds exact declaration names and current revisions.
    // A rename-equivalent child may disappear from the executable table.
    const bindingIdentity=hashObject(["gs-code/native-component-bindings-v1",fn.semanticHash,
      children.map(([n,child])=>[n,child.bindingIdentity]).sort(([a],[b])=>_r14_6_compare(a,b))]);
    const previous=summaries.get(fn);
    if(previous&&previous.deps.size===deps.size&&[...deps].every(([n,id])=>previous.deps.get(n)===id)){
      const entry=previous.bindingIdentity===bindingIdentity?previous:{...previous,bindingIdentity};
      entries.set(name,entry);summaries.set(fn,entry);return entry;
    }
    const slots=new Map(fn.parameters.map((p,i)=>[p.name,"$"+i]));
    const roots=mapNativeExpressionGraph([fn.body,...fn.requires,...fn.ensures],(e,args)=>{
      if(e.op==="var")return {...e,name:slots.get(e.name)??e.name};
      if(isNativeInvocation(e))return {...e,callee:deps.get(e.callee),args};
      return args===undefined?e:{...e,args};
    });
    const identity=hashObject([_r14_6_schema,fn.parameters.map(p=>p.type),fn.resultType,fn.requires.length,
      roots.map(nativeExpressionObjectHash)]);
    const entry={identity,bindingIdentity,fn,deps,roots};
    entries.set(name,entry);summaries.set(fn,entry);return entry;
  }
  // Build identity buckets only for requested interfaces, and reuse them
  // for independent previews over the same immutable program.
  let interfaces;const matching=new Map();
  function candidates(identity,fn){
    if(!interfaces){
      interfaces=new Map();
      for(const [name,local] of functions){
        const key=_r14_6_interfaceKey(local);
        if(!interfaces.has(key))interfaces.set(key,[]);
        interfaces.get(key).push(name);
      }
    }
    const key=_r14_6_interfaceKey(fn);
    if(!matching.has(key)){
      const group=new Map();
      for(const name of (interfaces.get(key)??[]).slice().sort(_r14_6_compare)){
        const id=get(name).identity;
        if(!group.has(id))group.set(id,[]);
        group.get(id).push(name);
      }
      matching.set(key,group);
    }
    return matching.get(key).get(identity)??[];
  }
  const index={get,functions,candidates};
  indexes.set(program,index);return index;
}

// One multi-root graph transports a declaration without expanding shared
// body/contract vertices or introducing a second program representation.
export function nativeDeclaration(fn){
  return {parameters:fn.parameters.map(p=>({...p})),resultType:fn.resultType,
    requiresCount:fn.requires.length,graph:encodeNativeExpressionGraph([fn.body,...fn.requires,...fn.ensures])};
}
export function decodeNativeDeclaration(name,declaration){
  if(!declaration||typeof declaration!=="object"||Array.isArray(declaration)||
    Object.keys(declaration).sort().join(",")!=="graph,parameters,requiresCount,resultType"||
    !Array.isArray(declaration.parameters)||!Number.isSafeInteger(declaration.requiresCount)||declaration.requiresCount<0)
    throw new Error("Invalid native declaration");
  const [body,...clauses]=unpackNativeExpressionGraph(declaration.graph);
  if(!body||declaration.requiresCount>clauses.length)throw new Error("Invalid declaration roots");
  return {name,parameters:declaration.parameters,resultType:declaration.resultType,body,
    requires:clauses.slice(0,declaration.requiresCount),ensures:clauses.slice(declaration.requiresCount)};
}
export const declarationOperation=fn=>({kind:"declare-function",target:{function:fn.name,section:"declaration",path:[]},
  declaration:nativeDeclaration(fn)});

// Select the reachable closure, not all declarations of the supplied
// program. Reuse exact alpha-normalized component identities, including
// contract and dependency identities; no approximate semantic aliasing.
// Exclude existing declarations which would make the receiving caller
// recursive. The final ordinary program validator also checks all edges.
function planNativeComponent(localInput,componentInput,entryName,{caller,callers=[]}={}){
  const local=localInput===undefined?undefined:validateNativeProgram(localInput),
    component=typeof componentInput==="string"?compileNative(componentInput,{schema:nativeGraphSchema}):validateNativeProgram(componentInput);
  const incoming=nativeComponentIndex(component),existing=local?nativeComponentIndex(local):{functions:new Map(),candidates:()=>[]};
  incoming.get(entryName);
  const forbidden=new Map(),byIdentity=new Map(),occupied=new Set(existing.functions.keys()),changed=new Set([caller,...callers]);
  function dependsOnCaller(name){
    if(forbidden.has(name))return forbidden.get(name);
    const yes=changed.has(name)||nativeDependencies(existing.functions.get(name)).some(dep=>dependsOnCaller(dep));
    forbidden.set(name,yes);return yes;
  }
  const bound=new Map(),declarations=[],bindings=[];
  function bind(name){
    if(bound.has(name))return bound.get(name);
    const {identity,fn,deps,roots}=incoming.get(name);
    let selected=byIdentity.get(identity)??existing.candidates(identity,fn).find(name=>!dependsOnCaller(name)),
      reused=selected!==undefined;
    if(reused)byIdentity.set(identity,selected);
    if(!reused){
      const calleeNames=new Map();
      for(const [dep,key] of [...deps].sort(([a,x],[b,y])=>_r14_6_compare(x,y)||_r14_6_compare(a,b)))calleeNames.set(key,bind(dep));
      // Components use stable names derived from the entire declaration
      // identity, not the training project or its local parameter names.
      selected="gs_component_"+identity.slice(0,24);
      while(occupied.has(selected))selected+="_";
      occupied.add(selected);
      const callees=new Set(calleeNames.values()),slots=new Map();
      const parameters=fn.parameters.map((p,i)=>{
        let name="gs_arg_"+i;while(callees.has(name))name+="_";
        slots.set("$"+i,name);return {name,type:p.type};
      });
      const [body,...clauses]=mapNativeExpressionGraph(roots,(e,args)=>{
        if(e.op==="var")return {...e,name:slots.get(e.name)??e.name};
        if(isNativeInvocation(e))return {...e,callee:calleeNames.get(e.callee),args};
        return args===undefined?e:{...e,args};
      });
      const declaration={name:selected,parameters,resultType:fn.resultType,body,
        requires:clauses.slice(0,fn.requires.length),ensures:clauses.slice(fn.requires.length)};
      declarations.push(declaration);
      byIdentity.set(identity,selected);
    }
    bound.set(name,selected);
    bindings.push({source:name,name:selected,identity,reused});
    return selected;
  }
  const entry=bind(entryName);
  return {entry,identity:incoming.get(entryName).identity,bindings,declarations};
}
export function linkNativeComponent(local,component,entry,options){
  return planNativeComponent(validateNativeProgram(local),component,entry,options);
}
export function exportNativeComponent(program,name){
  const {entry,identity,declarations}=planNativeComponent(undefined,program,name);
  const closure=validateNativeProgram({schema:nativeGraphSchema,functions:declarations});
  return {entry,identity,program:exportNativeProgramGraph(closure),functions:declarations.length};
}

// --- Merged from src/native-work.mjs (GS-CODE-RETIRE-ROOT-MJS-MASS-CLUSTER-R14) ---
// Local work coalescing without a daemon, database or persistent lock files.
// The kernel owns Linux abstract sockets / Windows named pipes and closes
// them on process death. Claims are scheduling hints, never proof evidence.

const localClaims=new Map();
const digest=value=>createHash("sha256").update(JSON.stringify(value)).digest("hex");
const user=process.getuid?.()??homedir();
const mode=process.platform==="linux"?"abstract-ipc":process.platform==="win32"?"named-pipe":"process";
const address=key=>process.platform==="linux"?"\0gs-code-work-v1-"+key:"\\\\.\\pipe\\gs-code-work-v1-"+key;
const busy=error=>error?.code==="EADDRINUSE"||error?.code==="EEXIST";
function integer(value,name,min){
  if(!Number.isSafeInteger(value)||value<min)throw new Error("Invalid native work "+name);
  return value;
}
function localClaim(key){
  if(localClaims.has(key))return undefined;
  let release;
  const done=new Promise(resolve=>{release=resolve;});
  localClaims.set(key,done);
  return ()=>{if(localClaims.get(key)===done){localClaims.delete(key);release();}};
}
async function kernelClaim(key){
  const peers=new Set();
  let releasing=false;
  const server=net.createServer(socket=>{
    socket.on("error",()=>{});
    if(releasing){socket.destroy();return;}
    peers.add(socket);socket.once("close",()=>peers.delete(socket));
    // No request body, authentication token or proof is exchanged.
    // Destroy unexpected input; a legitimate waiter only waits for EOF.
    socket.on("data",()=>socket.destroy());
  });
  const acquired=await new Promise((resolve,reject)=>{
    const failed=error=>{server.removeListener("listening",ready);if(busy(error))resolve(false);else reject(error);};
    const ready=()=>{server.removeListener("error",failed);server.on("error",()=>{});resolve(true);};
    server.once("error",failed);server.once("listening",ready);
    server.listen({path:address(key),exclusive:true});
  });
  if(!acquired)return undefined;
  return async()=>{
    if(releasing)return;
    releasing=true;
    await new Promise(resolve=>{
      server.close(()=>resolve());
      for(const peer of peers)peer.destroy();
    });
  };
}
function waitPeer(key,ms){
  if(ms<=0)return Promise.resolve();
  if(mode==="process"){
    const owner=localClaims.get(key);
    if(!owner)return Promise.resolve();
    return new Promise(resolve=>{
      const timer=setTimeout(resolve,ms);
      owner.then(()=>{clearTimeout(timer);resolve();});
    });
  }
  return new Promise(resolve=>{
    let socket,timer,done=false;
    function finish(){
      if(done)return;
      done=true;clearTimeout(timer);socket?.destroy();resolve();
    }
    try{
      socket=net.createConnection({path:address(key)});
      socket.once("error",finish);socket.once("end",finish);socket.once("close",finish);
      timer=setTimeout(finish,ms);
    }catch{finish();}
  });
}
const defaultSlots=Math.max(1,availableParallelism());
export function createNativeWorkCoordinator(directory,options={}){
  const enabled=options!==false;
  if(enabled&&(!options||typeof options!=="object"||Array.isArray(options)))throw new Error("Invalid native work options");
  const slots=enabled?integer(options.maxConcurrent??defaultSlots,"maxConcurrent",1):1;
  const ioSlots=enabled?integer(options.maxConcurrentIO??Math.min(4,defaultSlots),"maxConcurrentIO",1):1;
  const waitMs=enabled?integer(options.waitMs??30000,"waitMs",0):0;
  let domain,domainError=false;
  if(enabled&&directory!==undefined){
    try{domain=digest(["gs-code/work-domain-v1",user,realpathSync(directory)]);}
    catch{domainError=true;}
  }
  // Preserve the established solver slot identities. Proof searches,
  // timing trials and ordered workers share this CPU permit domain even
  // across independent project caches. Cooperating agents use the same
  // slot settings. Claims are resource hints, not semantic evidence.
  const cpuDomain=digest(["gs-code/solver-cpu-v1",user]);
  // Speculative disk reads share an independent local storage namespace.
  // They never wait while holding CPU or memory resources.
  const ioDomain=digest(["gs-code/storage-io-v1",user]);
  const counters={claims:0,waits:0,waitMs:0,bypasses:0,errors:Number(domainError),solverClaims:0,solverWaits:0,ioClaims:0,publicationClaims:0,batchClaims:0,obligationClaims:0,nativeGroupClaims:0,formulaClaims:0,repairClaims:0,deferred:0};
  const lanes={
    cpu:{domain:cpuDomain,slots,claim:"solver",round:process.pid%slots,active:0,peak:0,kinds:Object.create(null)},
    io:{domain:ioDomain,slots:ioSlots,claim:"io",round:process.pid%ioSlots,active:0,peak:0,kinds:Object.create(null)}
  };
  function permitKeys(lane){
    const start=lane.round;lane.round=(start+1)%lane.slots;
    return Array.from({length:lane.slots},(_,i)=>digest([lane.domain,(start+i)%lane.slots]));
  }
  function kindStats(lane,kind){
    if(typeof kind!=="string"||!kind)throw new Error("Invalid work resource kind");
    return lane.kinds[kind]??={runs:0,deferred:0,requestedPermits:0,grantedPermits:0,elapsedMs:0,permitMs:0};
  }
  async function acquire(keys,kind,immediate=false){
    const start=performance.now(),deadline=start+waitMs;
    let waited=false,release;
    try{
      for(;;){
        for(const key of keys){
          release=mode==="process"?localClaim(key):await kernelClaim(key);
          if(release){
            counters.claims++;counters[kind+"Claims"]++;
            return {key,release};
          }
        }
        if(immediate){counters.deferred++;return null;}
        if(!waited){waited=true;counters.waits++;if(kind==="solver")counters.solverWaits++;}
        const remaining=deadline-performance.now();
        if(remaining<=0){counters.bypasses++;return undefined;}
        // A permit can be released at any slot. Probe all of them after a
        // short sleep, or after the selected owner signals completion.
        await waitPeer(keys[0],Math.min(remaining,keys.length>1?25:1000));
        // A disappearing owner and another contender can race the connect.
        // Yield rather than spinning when the address no longer exists.
        if(performance.now()<deadline)await delay(1);
      }
    }catch{
      counters.errors++;counters.bypasses++;return undefined;
    }finally{if(waited)counters.waitMs+=performance.now()-start;}
  }
  async function releaseClaim(release){
    if(release)try{await release.release();}catch{counters.errors++;}
  }
  async function run(keys,kind,fn){
    if(!enabled||!keys.length)return fn();
    const release=await acquire(keys,kind);
    try{return await fn();}finally{await releaseClaim(release);}
  }
  async function permitGroup(lane,count,fn,{kind="execution",optional=false}={}){
    integer(count,"requested permits",1);
    const stat=kindStats(lane,kind);
    stat.requestedPermits+=count;
    if(!enabled){
      stat.runs++;stat.grantedPermits+=count;
      return {ran:true,value:await fn(count,{requested:count,granted:count,coordinated:false})};
    }
    const keys=permitKeys(lane),claims=[];
    const first=await acquire(keys,lane.claim,optional);
    if(first)claims.push(first);
    else if(optional){stat.deferred++;return {ran:false,reason:lane===lanes.cpu?"compute-busy":"io-busy"};}
    // Acquire additional permits without waiting while holding the
    // first. Two competing groups can never deadlock waiting for each
    // other's partially acquired worker sets.
    try{
      if(first){
        keys.splice(keys.indexOf(first.key),1);
        while(claims.length<Math.min(count,lane.slots)&&keys.length){
          const next=await acquire(keys,lane.claim,true);
          if(!next)break;
          claims.push(next);keys.splice(keys.indexOf(next.key),1);
        }
      }
      const granted=claims.length||1,start=performance.now();
      lane.active+=claims.length;lane.peak=Math.max(lane.peak,lane.active);
      stat.runs++;stat.grantedPermits+=claims.length;
      try{return {ran:true,value:await fn(granted,{requested:count,granted:claims.length,coordinated:!!first})};}
      finally{
        const elapsed=performance.now()-start;
        stat.elapsedMs+=elapsed;stat.permitMs+=elapsed*claims.length;
        lane.active-=claims.length;
      }
    }finally{await Promise.all(claims.map(releaseClaim));}
  }
  const computeGroup=(count,fn,options)=>permitGroup(lanes.cpu,count,fn,options);
  const copyStats=lane=>Object.fromEntries(Object.entries(lane.kinds).map(([k,v])=>[k,{...v}]));
  return Object.freeze({
    exclusive(kind,key,fn){
      if(!["batch","obligation","publication","nativeGroup","formula","repair"].includes(kind))throw new Error("Unknown native work kind");
      return run(domain===undefined?[]:[digest([domain,kind,key])],kind,fn);
    },
    async tryExclusive(kind,key,fn){
      if(!["batch","obligation","publication","nativeGroup","formula","repair"].includes(kind))throw new Error("Unknown native work kind");
      if(!enabled||domain===undefined)return {ran:true,value:await fn(false)};
      const release=await acquire([digest([domain,kind,key])],kind,true);
      if(release===null)return {ran:false};
      try{return {ran:true,value:await fn(!!release)};}
      finally{await releaseClaim(release);}
    },
    async compute(fn){return (await computeGroup(1,()=>fn(),{kind:"proof"})).value;},
    computeGroup,
    tryCompute(fn){return computeGroup(1,fn,{kind:"optimization",optional:true});},
    tryIOGroup(count,fn,{kind="prefetch"}={}){return permitGroup(lanes.io,count,fn,{kind,optional:true});},
    stats(){return {enabled,mode:enabled?mode:"disabled",sharedCache:domain!==undefined,maxConcurrent:slots,maxConcurrentIO:ioSlots,waitBudgetMs:waitMs,...counters,
      activePermits:lanes.cpu.active,peakPermits:lanes.cpu.peak,computeKinds:copyStats(lanes.cpu),
      activeIOPermits:lanes.io.active,peakIOPermits:lanes.io.peak,ioKinds:copyStats(lanes.io)};}
  });
}

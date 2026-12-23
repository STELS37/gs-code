// Typed, local research observations from native engineering operations.
// These are leads for experiments, not proofs that the proposed improvement works.
import {z} from "./zero-dep-schema.mjs";
import {hashObject} from "./snapshot.mjs";
import {evolutionTaskKey} from "./evolution-analysis.mjs";

const hash=z.string().regex(/^[a-f0-9]{64}$/);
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
  for(const record of records){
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

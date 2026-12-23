// Deterministic local repair trials. The existing edit engine does the
// work; the evolution verifier independently checks every solved candidate.
// Work counters are measured observations, not a proof of search optimality.
import {z} from "./zero-dep-schema.mjs";
import {hashObject,canonical} from "./snapshot.mjs";
import {createNativeEditSession} from "./native-edit-session.mjs";
import {researchCase} from "./evolution-friction.mjs";
import {exportNativeProgramGraph,nativeGraphSchema} from "./native-program-codec.mjs";

const positive=z.number().int().min(1).max(Number.MAX_SAFE_INTEGER);
const fields={maxCandidates:positive,maxSites:positive,maxIterations:positive.max(64),maxTopologySteps:positive,
  constructiveSites:positive.optional()};
export const repairBudgetInput=z.strictObject(Object.fromEntries(Object.entries(fields).map(([k,v])=>[k,v.optional()])));
const fullBudget=z.strictObject(fields);
export const repairStrategies=z.array(repairBudgetInput).min(1);
export function normalizeRepairBudget(input={}){
  const b=repairBudgetInput.parse(input),maxCandidates=b.maxCandidates??128;
  return fullBudget.parse({maxCandidates,maxSites:b.maxSites??1,maxIterations:b.maxIterations??12,
    maxTopologySteps:b.maxTopologySteps??maxCandidates*128,
    ...(b.constructiveSites===undefined?{}:{constructiveSites:b.constructiveSites})});
}
function doubled(n){return Math.min(Number.MAX_SAFE_INTEGER,n*2);}
export function trialBudgets(signal,requested){
  if(!signal)return [...new Map((requested??[{}, {maxSites:2}]).map(normalizeRepairBudget).map(b=>[hashObject(b),b])).values()];
  if(signal.stage!=="repair")throw new Error("A repair trial requires a repair-stage signal");
  const f=signal.facts;
  if(["candidateBudget","siteBudget","iterationBudget","topologyBudget"].some(k=>f[k]===undefined))
    throw new Error("Signal does not contain a complete repair budget");
  const first=normalizeRepairBudget({maxCandidates:f.candidateBudget,maxSites:f.siteBudget,
    maxIterations:f.iterationBudget,maxTopologySteps:f.topologyBudget,
    ...(f.constructiveSiteBudget===undefined?{}:{constructiveSites:f.constructiveSiteBudget})});
  let alternative={...first};
  if(signal.code==="topology-budget")alternative.maxTopologySteps=Math.max(doubled(first.maxTopologySteps),
    Math.min(Number.MAX_SAFE_INTEGER,first.maxCandidates*128));
  else if(signal.code==="candidate-budget")alternative.maxCandidates=doubled(first.maxCandidates);
  else if(signal.code==="repair-space-miss"||signal.code==="occurrence-deferred"||signal.code==="goal-body-deferred")
    alternative.maxSites=Math.min(Number.MAX_SAFE_INTEGER,first.maxSites+1);
  else{
    alternative.maxSites=Math.max(first.maxSites,2);
    alternative.maxIterations=Math.min(64,first.maxIterations*2);
  }
  if(alternative.constructiveSites!==undefined)
    alternative.constructiveSites=Math.max(alternative.constructiveSites,alternative.maxSites);
  const candidates=[first,...(requested??[alternative]).map(normalizeRepairBudget)];
  return [...new Map(candidates.map(b=>[hashObject(b),b])).values()];
}
const metricKeys=["solved","candidates","verified","screened","nativeChecks","externalChecks","topologySteps","samples"];
const summarize=r=>({status:r.status,candidates:r.candidatesTried,verified:r.verified,screened:r.screened,
  nativeChecks:r.nativeChecked,externalChecks:r.externalChecked,topologySteps:r.joint?.topologySteps??0,samples:r.sampleCount});
export async function runRepairTrial({store,program,task,proposal,signal,strategies,evaluator}){
  if(signal&&researchCase({baseline:program.semanticHash,goals:task})!==signal.body.caseHash)
    throw new Error("Repair signal does not match the canonical baseline and task");
  const budgets=trialBudgets(signal?.body,strategies);
  // The unchanged program is the durable task anchor, even when its goals
  // are false. Negative and unresolved searches remain reproducible.
  const wire=program.schema===nativeGraphSchema?exportNativeProgramGraph(program):program;
  const anchor=await store.contribute({proposal,baseline:wire,candidate:wire,goals:task.goals});
  const definition={schema:"gs-code/repair-trial-v1",experiment:anchor.experiment,strategies:budgets,solver:"native"};
  const trial=hashObject([definition,evaluator]),context="GS native repair trial "+trial+" evaluator "+evaluator,
    reproduction=JSON.stringify(canonical(definition)),runs=[];
  for(const budget of budgets){
    const session=await createNativeEditSession({program,solver:"native",proofSpace:false});
    try{
      const result=await session.repair({expectedRevision:0,goals:task.goals,...budget,limit:0});
      const report=summarize(result);
      let contribution=anchor;
      if(result.status==="solution"){
        const {program:candidate}=await session.export({expectedRevision:0,id:result.preview.id,format:"ir"});
        contribution=await store.contribute({proposal:anchor.proposal,baseline:wire,candidate,goals:task.goals});
      }
      const solved=Number(["solution","already-achieved"].includes(result.status)&&contribution.status==="positive");
      const run={budget,...report,solved,experiment:contribution.experiment,evidence:contribution.evidence,
        semanticVerdict:contribution.status};
      runs.push(run);
    }finally{await session.close();}
  }
  const first=runs[0];
  for(const run of runs){
    const outcome=run.solved?"positive":run.status==="conflicting-goals"||
      ["solution","already-achieved"].includes(run.status)&&run.semanticVerdict==="negative"?"negative":"inconclusive";
    const observation=store.observe({proposal:anchor.proposal,experiment:run.experiment,
      contributor:"gs-code/native-repair-trial",outcome,context,reproduction,
      metrics:metricKeys.map(k=>({name:"repair-"+k,unit:k==="solved"?"boolean":"count",baseline:first[k],candidate:run[k]})),
      notes:JSON.stringify(canonical({budget:run.budget,status:run.status,semanticVerdict:run.semanticVerdict}))});
    run.observation=observation.record.id;
  }
  return {schema:"gs-code/repair-trial-result-v1",trial,proposal:anchor.proposal,experiment:anchor.experiment,evaluator,
    ...(signal?{signal:signal.id,sourceEvaluator:signal.body.evaluator}:{}),definition,runs,
    scope:"Actual fresh native-only repair sessions on one typed task. Budgets are different search configurations, not new repair algorithms. Candidate proof is independent; work counters are locally measured observations. Portable peers can rerun the definition."};
}

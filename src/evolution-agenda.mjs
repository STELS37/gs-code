// A derived community agenda over the existing immutable evidence graph.
// Work identities name semantic gaps, not individual agents or retries.
// No second queue, database, external coordinator or per-agent log.
import {z} from "./zero-dep-schema.mjs";
import {hashObject} from "./snapshot.mjs";
import {evolutionTaskKey} from "./evolution.mjs";
const _eeNat=z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER);
const economicRequest=z.strictObject({tokens:_eeNat.optional(),usdMicros:_eeNat.optional(),ms:_eeNat.optional()});
import {assessSemanticEvidence,measurementDisagreements,nativeMeasurementDisagreements,qualityFinding} from "./evolution.mjs";

const id=z.string().regex(/^[a-f0-9]{64}$/),count=z.number().int().nonnegative();
export const researchAreas=["language","compiler","proof","runtime","storage","agent","interop","ecosystem","other"];
const actionNames=["verify","reassess-evidence","resolve-conflict","investigate-proof","explore-alternative","reconcile-measurements","measure","reproduce-report","design-experiment"];
const areaFilter=z.array(z.enum(researchAreas)).optional();
export const agendaFields={areas:areaFilter,actions:z.array(z.enum(actionNames)).optional(),offset:count.optional(),limit:count.optional(),economics:economicRequest.optional()};
export const advanceFields={work:id.optional(),areas:areaFilter,economics:economicRequest.optional()};
const agendaRequest=z.strictObject(agendaFields);
const unique=values=>[...new Set(values)].sort();
const add=(map,key,value)=>{if(!map.has(key))map.set(key,[]);map.get(key).push(value);};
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
    else if(r.kind==="evidence")add(evidence,r.experiment,r);
    else if(r.kind==="link")add(links,r.experiment,r.proposal);
    else if(r.kind==="observation"){
      add(proposalReports,r.proposal,r);
      if(r.experiment){add(observations,r.experiment,r);add(links,r.experiment,r.proposal);}
    }else if(r.kind==="friction")add(signals,r.proposal,r);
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
    group.proposals=unique(group.members.flatMap(k=>links.get(k)??[])).filter(k=>proposals.has(k));
    for(const k of group.proposals)covered.add(k);
    group.evidence=group.members.flatMap(k=>evidence.get(k)??[]);
    group.reports=group.members.flatMap(k=>observations.get(k)??[]);
    const assessment=assessSemanticEvidence(group.evidence,evaluator);
    group.current=assessment.current;group.verdict=assessment.status;
    const common={task:group.task,experiments:unique(group.members),proposals:group.proposals};
    if(group.verdict==="conflict")findings.push(qualityFinding("semantic-conflict",group.alternative,
      assessment.current.filter(r=>r.verdict!=="inconclusive").map(r=>r.id),{...common,
        next:"Independently investigate conflicting conclusive receipts for the same typed alternative."}));
    if(assessment.divergent.length)findings.push(qualityFinding("evaluator-disagreement",group.alternative,
      [...assessment.current.filter(r=>r.verdict===group.verdict),...assessment.divergent].map(r=>r.id),
      {...common,currentVerdict:group.verdict,historical:unique(assessment.divergent.map(r=>r.id)),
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
      proposal:p.id,area:p.area,areas:unique(sorted.map(k=>proposals.get(k).area)),linkedProposals:sorted.length,
      problem:p.problem,hypothesis:p.hypothesis,localCases,...extra,next:hints[action]});
  }
  for(const group of groups.values()){
    if(!group.proposals.length)continue;
    const members=[...group.members].sort(),experiment=members[0];
    const e=group.current.length?group.current:group.evidence;
    const refs=unique(e.map(r=>r.id));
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
    for(const key of keys)add(finding.kind==="historical-evidence"?historicalByRecord:issuesByRecord,key,finding.id);
  }
  for(const intent of intents){
    const refs=intent.evidence??[],inactive=refs.filter(ref=>!activeRecords.has(ref.id)).map(ref=>ref.id);
    const issues=unique(refs.flatMap(ref=>issuesByRecord.get(ref.id)??[]));
    if(inactive.length)findings.push(qualityFinding("inactive-support",intent.id,inactive,
      {next:"Reconsider this rationale using its surviving evidence or new experiments."}));
    const historical=refs.filter(ref=>historicalByRecord.has(ref.id));
    if(historical.length)findings.push(qualityFinding("historical-support",intent.id,historical.map(ref=>ref.id),
      {issues:unique(historical.flatMap(ref=>historicalByRecord.get(ref.id))),
        next:"The linked proof has not been reproduced by the current evaluator; verify its exact alternative."}));
    if(issues.length)findings.push(qualityFinding("disputed-support",intent.id,refs.filter(ref=>issuesByRecord.has(ref.id)).map(ref=>ref.id),
      {issues,next:"Review the linked evidence disagreement before relying on this rationale."}));
    if(intent.category==="decision"&&!refs.length)findings.push(qualityFinding("unsupported-decision",intent.id,[],
      {next:"Treat the rationale as an attributed engineering opinion; seek evidence when the decision matters."}));
    if(intent.category==="goal"){
      const key=hashObject(["gs-code/parallel-goals-v1",intent.component,intent.program,intent.functionName??null]);
      add(goalGroups,key,intent);
    }
  }
  for(const [key,rows] of goalGroups){
    if(new Set(rows.map(r=>r.task?.goalsHash??r.objective)).size<2)continue;
    const ids=unique(rows.map(r=>r.id));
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

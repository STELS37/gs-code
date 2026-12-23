// Derived evidence quality, not an independent truth store. Compare only
// comparable declared subjects; neither popularity nor recency proves a claim.
import {hashObject} from "./snapshot.mjs";
import {z} from "./zero-dep-schema.mjs";
const id=z.string().regex(/^[a-f0-9]{64}$/),natural=z.number().int().nonnegative();
const kinds=["semantic-conflict","evaluator-disagreement","historical-evidence","measurement-disagreement",
  "native-metric-disagreement","inactive-support","historical-support","disputed-support","unsupported-decision","parallel-goals"];
export const qualityFields={kinds:z.array(z.enum(kinds)).optional(),subject:id.optional(),
  offset:natural.optional(),limit:natural.optional(),referenceLimit:natural.optional(),evaluatorScope:z.boolean().optional()};
const schema=z.strictObject(qualityFields);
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
      const key=hashObject([r.experiment,m.name,m.unit]);
      if(!receipts.has(key))receipts.set(key,[]);
      receipts.get(key).push({id:r.id,baseline:m.baseline,candidate:m.candidate});
    }
  }
  for(const r of reports){
    if(r.measurement?.scope?.evaluator!==evaluator)continue;
    for(const m of r.measurement.metrics){
      if(!deterministicMetric(m))continue;
      const key=hashObject([r.experiment,m.name,m.unit]),known=receipts.get(key)??[];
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
      const key=hashObject(["gs-code/measurement-comparison-v1",m.context,m.name,m.unit]);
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
    for(const key of ["records","experiments","proposals","intents","historical","receipts","increase","decrease","issues"]){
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

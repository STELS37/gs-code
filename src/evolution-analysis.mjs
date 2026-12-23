// Derived research indexes. No new durable records or text embeddings are
// needed: semantic lookup uses the compiler's existing computation identities.
import {z} from "./zero-dep-schema.mjs";
import {hashObject} from "./snapshot.mjs";
import {nativeComputationIndex} from "./native-computation.mjs";
import {nativeExpressionGraphHash,shareEncodedNativeExpressionGraph} from "./native-expression-graph.mjs";

const id=z.string().regex(/^[a-f0-9]{64}$/),text=z.string().trim().min(1);
const queryFields={
  experiment:id.optional(),
  baseline:z.union([text,z.looseObject({})]).optional(),
  goals:z.array(z.json()).optional()
};
const page={offset:z.number().int().nonnegative().optional(),limit:z.number().int().nonnegative().optional()};
const objective=z.strictObject({
  name:text,unit:text,direction:z.enum(["min","max"]),
  source:z.enum(["native","reported"]).default("native"),
  scale:z.enum(["ratio","absolute"]).default("ratio")
});
export const relatedFields={...queryFields,...page};
export const compareFields={...queryFields,...page,
  objectives:z.array(objective).min(1),
  measurement:z.strictObject({context:text,reproduction:text}).optional()
};
const relatedSchema=z.strictObject(relatedFields),compareSchema=z.strictObject(compareFields);
const fail=message=>{throw new Error("GS evolution analysis: "+message);};
const sorted=values=>[...values].sort();
const unique=values=>sorted(new Set(values));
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
      fail("supply exactly one experiment or a baseline with optional goals");
    synchronize();
    if(input.experiment){
      const c=cases.get(input.experiment);
      if(!c)fail("unknown experiment "+input.experiment);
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
    if(new Set(objectiveKeys).size!==objectiveKeys.length)fail("duplicate objective");
    if(input.objectives.some(o=>o.source==="reported")&&!input.measurement)
      fail("reported metrics require an exact measurement context and reproduction");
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

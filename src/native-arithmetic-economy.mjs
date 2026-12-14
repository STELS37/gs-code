// Amortized admission for empirical arithmetic optimization. Related
// timing receipts are workload-local performance observations, not
// proof transfer. Only a fresh exact comparison selects executable code.
import {hashObject} from "./snapshot.mjs";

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
const max=(a,b)=>a>b?a:b;
const min=(a,b)=>a<b?a:b;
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
    total+=batch*8n+max(batch,psPerMs)*BigInt(repeats);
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
    peak=max(peak,row.estimate.peak+BigInt(Math.ceil(row.estimate.resultBits/8)));
    metadata+=BigInt(row.source.length*2+1024);
  }
  return Number(min(BigInt(Number.MAX_SAFE_INTEGER),samples+peak+metadata+4096n));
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
        lower=min(lower,BigInt(r.lowerPs)+BigInt(base.penalty));
        upper=Math.max(upper,r.upperRatioBps);
        // Scale observed experiment time for the new sample/repeat counts.
        // Never extrapolate a smaller trial cost from less measurement work.
        const scaled=ceil(toPs(r.elapsedMs)*BigInt(Math.max(r.samples,data.samples))*
          BigInt(Math.max(r.repeats,data.repeats))*BigInt(Math.max(r.candidates,data.rows.length)),
          BigInt(r.samples)*BigInt(r.repeats)*BigInt(r.candidates));
        measuredTrial=max(measuredTrial,scaled);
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
  const cost=complete?max(5000000000n,empiricalTrial):max(modeledTrial,empiricalTrial);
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

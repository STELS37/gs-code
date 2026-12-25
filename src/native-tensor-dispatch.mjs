import { availableParallelism, cpus } from 'node:os';
import { readFileSync, statSync } from 'node:fs';
import { hashObject } from './snapshot.mjs';

// Measured physical kernel choices. A cost receipt is never a proof or
// authority to install a backend: only existing, semantically admitted
// kernels can be selected by this table.

export const tensorDispatchSchema="gs-code/native-tensor-dispatch-v1";
const cpuModes=Object.freeze(["cpu-scalar","cpu-avx2","cpu-avx512"]);
const formats=new Set(["fp16","bf16","int8","int4","ggml-f32","ggml-f16","ggml-q8_0","ggml-q4_k","ggml-iq4_nl","ggml-bf16"]);
const fail=m=>{throw Error("GS tensor dispatch profile: "+m);};
const size=n=>Number.isSafeInteger(n)&&n>=0;
const positive=n=>size(n)&&n>0;
const time=n=>Number.isFinite(n)&&n>=0;
const objectives=["latency","cpu-time"];
let cachedHost;
export function tensorDispatchHost(caps){
  const dynamic={platform:process.platform,arch:process.arch,node:process.versions.node,v8:process.versions.v8,
    cpu:cachedHost??=(cpus()[0]?.model??"unknown"),parallelism:availableParallelism(),buildId:caps.buildId??null,
    supported:caps.supported.filter(x=>cpuModes.includes(x)),
    omp:["OMP_DYNAMIC","OMP_THREAD_LIMIT","OMP_PROC_BIND","OMP_PLACES","OMP_WAIT_POLICY","GOMP_SPINCOUNT","GOMP_CPU_AFFINITY"].map(k=>[k,process.env[k]??null])};
  return {identity:hashObject(dynamic),...dynamic};
}
export function tensorDispatchKey(op,m,k,n,format,group=0,payloadBytes=0){
  return op==="packed"?JSON.stringify([op,m,k,n,format,group,payloadBytes]):JSON.stringify([op,m,k,n]);
}
function validateKey(key){
  if(typeof key!=="string"||key.length>512)fail("invalid operation identity");
  let a;try{a=JSON.parse(key);}catch{fail("invalid operation identity");}
  if(!Array.isArray(a)||!["packed","matmul","accumulate","scores","delta"].includes(a[0])||
     a.length!==(a[0]==="packed"?7:4)||!a.slice(1,4).every(positive)||
     a[0]==="packed"&&(!formats.has(a[4])||!size(a[5])||!positive(a[6]))||
     JSON.stringify(a)!==key)fail("invalid operation extent");
  return a;
}
const profiles=new WeakSet(),indexes=new WeakMap();
function freeze(x){if(x&&typeof x==="object"){for(const v of Object.values(x))freeze(v);Object.freeze(x);}return x;}
export function normalizeTensorDispatchProfile(input){
  if(profiles.has(input))return input;
  if(!input||input.schema!==tensorDispatchSchema||!input.host||typeof input.host.identity!=="string"||
     !Array.isArray(input.host.supported)||!positive(input.host.parallelism)||!Array.isArray(input.cases)||input.cases.length>4096)
    fail("invalid schema");
  const {identity,...host}=input.host;
  if(hashObject(host)!==identity||host.supported.some(m=>!cpuModes.includes(m))||new Set(host.supported).size!==host.supported.length)
    fail("invalid host identity");
  const index=new Map(),cases=[];
  for(const entry of input.cases){
    const shape=validateKey(entry?.key);
    if(index.has(entry.key)||!Array.isArray(entry.choices)||!entry.choices.length||entry.choices.length>64)fail("invalid measured choices");
    const seen=new Set(),choices=[];
    for(const c of entry.choices){
      if(!c||!host.supported.includes(c.backend)||!positive(c.threads)||c.threads>host.parallelism||
         (shape[0]!=="packed"||!shape[4].startsWith("ggml-"))&&c.threads!==1||
         !time(c.wallNs)||c.wallNs===0||!time(c.cpuNs)||!positive(c.samples)||c.samples<3)fail("invalid measured cost");
      const k=c.backend+":"+c.threads;if(seen.has(k))fail("duplicate measured choice");seen.add(k);
      choices.push({backend:c.backend,threads:c.threads,wallNs:c.wallNs,cpuNs:c.cpuNs,samples:c.samples});
    }
    choices.sort((a,b)=>a.backend.localeCompare(b.backend)||a.threads-b.threads);
    const record={key:entry.key,choices};cases.push(record);index.set(record.key,record);
  }
  cases.sort((a,b)=>a.key.localeCompare(b.key));
  const profile={schema:tensorDispatchSchema,host:structuredClone(input.host),cases};
  const profileId=hashObject(profile);
  if(input.identity!==undefined&&input.identity!==profileId)fail("profile identity mismatch");
  const value=freeze({...profile,identity:profileId});
  profiles.add(value);indexes.set(value,index);return value;
}
export function createTensorDispatchProfile(caps,cases){
  return normalizeTensorDispatchProfile({schema:tensorDispatchSchema,host:tensorDispatchHost(caps),cases});
}
// Exact shape lookup and a constrained objective. Missing or foreign
// measurements simply retain the existing backend heuristic.
export function createTensorDispatchPolicy(input,caps,{objective="latency",minGainBps=500}={}){
  if(!objectives.includes(objective)||!size(minGainBps)||minGainBps>=10000)fail("invalid objective");
  const profile=normalizeTensorDispatchProfile(input),host=tensorDispatchHost(caps),
    compatible=profile.host.identity===host.identity,index=indexes.get(profile),metric=objective==="latency"?"wallNs":"cpuNs";
  const describe=()=>({identity:profile.identity,objective,compatible,reason:compatible?"matched-host":"different-host",cases:profile.cases.length,minGainBps});
  function choose(key,fallback,maxThreads){
    if(!compatible)return;
    const entry=index.get(key);if(!entry)return;
    const choices=entry.choices.filter(c=>caps.supported.includes(c.backend)&&c.threads<=maxThreads);
    if(!choices.length)return;
    let best=choices[0];
    for(const c of choices)if(c[metric]<best[metric]||c[metric]===best[metric]&&(c.wallNs<best.wallNs||c.wallNs===best.wallNs&&c.threads<best.threads))best=c;
    const base=choices.find(c=>c.backend===fallback.backend&&c.threads===fallback.threads);
    // Measured near-ties do not justify changing the established route.
    if(base&&best[metric]>=base[metric]*(1-minGainBps/10000))best=base;
    return {backend:best.backend,threads:best.threads,wallNs:best.wallNs,cpuNs:best.cpuNs};
  }
  // Lazy derivation from the same canonical measurements. Predicted
  // shapes do not enter choose(): they nominate a local experiment,
  // and only its measured receipt may become an exact dispatch case.
  let groups;
  const fitted=new Map(),routeKey=c=>JSON.stringify([c.backend,c.threads]);
  function collect(){
    if(groups)return groups;
    groups=new Map();
    for(const entry of profile.cases){
      const footprint=nativeTensorCostFootprint(JSON.parse(entry.key));
      if(!footprint)continue;
      let group=groups.get(footprint.regime);
      if(!group)groups.set(footprint.regime,group=new Map());
      for(const c of entry.choices){
        const id=routeKey(c);let row=group.get(id);
        if(!row)group.set(id,row={backend:c.backend,threads:c.threads,observations:[]});
        row.observations.push({...footprint,ns:c[metric]});
      }
    }
    return groups;
  }
  function forecast(key,fallback,maxThreads=host.parallelism){
    if(!fallback||!cpuModes.includes(fallback.backend)||!positive(fallback.threads)||!positive(maxThreads))
      fail("invalid forecast route");
    const shape=validateKey(key),footprint=nativeTensorCostFootprint(shape),
      common={schema:"gs-code/native-tensor-cost-forecast-v1",profile:profile.identity,objective,key};
    if(!compatible)return {...common,status:"different-host",estimates:[]};
    const allowed=c=>caps.supported.includes(c.backend)&&c.threads<=maxThreads&&
      (shape[0]!=="packed"||!shape[4].startsWith("ggml-")?c.threads===1:c.threads<=Math.max(1,Math.floor(shape[3]/32)));
    const entry=index.get(key);
    if(entry){
      const estimates=entry.choices.filter(allowed).map(c=>({backend:c.backend,threads:c.threads,
        ns:c[metric],lowerNs:c[metric],upperNs:c[metric],measured:true}));
      const limit=shape[0]==="packed"&&shape[4].startsWith("ggml-")?Math.min(maxThreads,Math.max(1,Math.floor(shape[3]/32))):1;
      return {...common,status:"measured",estimates,selected:choose(key,fallback,limit)??null};
    }
    if(!footprint)return {...common,status:"unsupported-operation",estimates:[]};
    const group=collect().get(footprint.regime),estimates=[];
    for(const [id,row] of group??[]){
      if(!allowed(row))continue;
      const cacheKey=JSON.stringify([footprint.regime,id]);
      if(!fitted.has(cacheKey)){
        // A zero CPU-time sample is below timer resolution, not free
        // computation. Ambiguous same-shape storage receipts cannot fit
        // a single physical law; retain exact lookup for those cases.
        const unique=new Set(row.observations.map(x=>JSON.stringify(x.shape)));
        fitted.set(cacheKey,row.observations.some(x=>x.ns<=0)||unique.size!==row.observations.length?null:
          fitNativePhysicalCost(row.observations)??null);
      }
      const model=fitted.get(cacheKey),estimate=model?.estimate(footprint);
      if(estimate)estimates.push({backend:row.backend,threads:row.threads,...estimate,
        model:model.describe()});
    }
    estimates.sort((a,b)=>a.ns-b.ns||routeKey(a).localeCompare(routeKey(b)));
    const baseline=estimates.find(c=>routeKey(c)===routeKey(fallback)),best=estimates[0],
      nominee=baseline&&best&&routeKey(best)!==routeKey(baseline)&&best.ns<baseline.ns*(1-minGainBps/10000)?best:undefined;
    return {...common,status:estimates.length?"estimated":"insufficient-support",footprint,estimates,
      ...(baseline?{baseline:{backend:baseline.backend,threads:baseline.threads,ns:baseline.ns}}:{}),
      nomination:nominee?{backend:nominee.backend,threads:nominee.threads,
        predictedGainBps:Math.round(10000*(1-nominee.ns/baseline.ns)),
        uncertainty:nominee.upperNs<baseline.lowerNs?"separated":"overlapping"}:null,
      scope:"Empirical local interpolation; nominate for independent exact numerical and cost validation"};
  }
  return Object.freeze({choose,forecast,describe});
}
let loaded;
export function configuredTensorDispatchPolicy(caps){
  const path=process.env.GS_CODE_TENSOR_DISPATCH_PROFILE,objective=process.env.GS_CODE_TENSOR_OBJECTIVE??"latency";
  if(!path)return;
  const host=tensorDispatchHost(caps),key=JSON.stringify([path,objective,host.identity]);
  if(loaded?.key===key)return loaded.policy;
  // This is an explicitly selected local measurement artifact. Read once
  // per process/path/objective/host, not in the hot kernel path.
  if(statSync(path).size>8*1024*1024)fail("profile exceeds 8 MiB");
  const policy=createTensorDispatchPolicy(JSON.parse(readFileSync(path,"utf8")),caps,{objective});
  loaded={key,policy};return policy;
}

// Whole-workload receipts guard against independent-kernel misranking.
// Paired runs rotate their execution order outside this deterministic
// selector. A median improvement and a strict majority of paired gains
// are both required; no timing evidence is a numerical proof.
function rankExecutionCostTrials(baseline,trials,{objective="latency",minGainBps=500}={},requireParity=false){
  if(!objectives.includes(objective)||!size(minGainBps)||minGainBps>=10000)fail("invalid trial objective");
  const metric=objective==="latency"?"wallNs":"cpuNs";
  const valid=s=>s&&time(s.wallNs)&&s.wallNs>0&&time(s.cpuNs)&&(!requireParity||s.mismatches===0)&&
    (s.work===undefined||positive(s.work));
  if(!Array.isArray(baseline)||baseline.length<3||!baseline.every(valid)||!Array.isArray(trials))fail("invalid baseline receipts");
  const median=xs=>xs.slice().sort((a,b)=>a-b)[Math.floor(xs.length/2)];
  const base=median(baseline.map(s=>s[metric])),seen=new Set(),reports=[];
  for(const trial of trials){
    if(typeof trial?.name!=="string"||seen.has(trial.name)||!Array.isArray(trial.samples)||trial.samples.length!==baseline.length||
       !trial.samples.every(valid))fail("invalid candidate receipts");
    seen.add(trial.name);
    const cost=median(trial.samples.map(s=>s[metric])),wins=trial.samples.filter((s,i)=>s[metric]<baseline[i][metric]).length;
    const comparable=trial.samples.every((s,i)=>s.work===baseline[i].work);
    reports.push({name:trial.name,cost,baseline:base,wins,samples:baseline.length,
      ...(!comparable?{comparable:false}:{}),
      accepted:comparable&&cost<base*(1-minGainBps/10000)&&wins>baseline.length/2});
  }
  reports.sort((a,b)=>a.cost-b.cost||a.name.localeCompare(b.name));
  return {objective,minGainBps,selected:reports.find(r=>r.accepted)?.name??null,reports};
}

export function rankTensorDispatchTrials(baseline,trials,options){
  return rankExecutionCostTrials(baseline,trials,options,true);
}

export function tensorCostTrialName(route){
  if(!route||!cpuModes.includes(route.backend)||!positive(route.threads))fail("invalid physical trial route");
  return route.backend+":"+route.threads;
}
// Predictions can postpone obviously expensive candidates, but never
// remove unknown routes or the ordinary incumbent. The returned frontier
// is a research plan, not a dispatch profile or a proof of optimality.
export function planTensorForecastTrials(forecast,routes,fallback,{minGainBps=500}={}){
  if(!Array.isArray(routes)||!routes.length||!size(minGainBps)||minGainBps>=10000||
    !objectives.includes(forecast?.objective)||!Array.isArray(forecast.estimates))fail("invalid forecast trial plan");
  const names=routes.map(tensorCostTrialName),baseline=tensorCostTrialName(fallback);
  if(new Set(names).size!==names.length||!names.includes(baseline))fail("invalid forecast candidates");
  const estimates=new Map(),margin=1-minGainBps/10000;
  if(forecast.status==="estimated")for(const e of forecast.estimates){
    const name=tensorCostTrialName(e);
    if(!names.includes(name))continue;
    if(estimates.has(name)||![e.ns,e.lowerNs,e.upperNs].every(n=>time(n)&&n>0)||
      e.lowerNs>e.ns||e.upperNs<e.ns)fail("invalid forecast interval");
    estimates.set(name,{name,ns:e.ns,lowerNs:e.lowerNs,upperNs:e.upperNs});
  }
  const bestUpper=Math.min(Infinity,...[...estimates.values()].map(e=>e.upperNs)),
    kept=new Set(names.filter(n=>n===baseline||!estimates.has(n)||estimates.get(n).lowerNs*margin<=bestUpper));
  // Even a predicted incumbent advantage is tested against a challenger.
  if(kept.size===1&&names.length>1){
    const next=names.filter(n=>n!==baseline).sort((a,b)=>
      (estimates.get(a)?.lowerNs??0)-(estimates.get(b)?.lowerNs??0)||a.localeCompare(b))[0];
    kept.add(next);
  }
  const ordered=routes.map((r,i)=>({backend:r.backend,threads:r.threads,name:names[i]}));
  return freeze({schema:"gs-code/native-tensor-forecast-trials-v1",objective:forecast.objective,minGainBps,baseline,
    routes:ordered.filter(r=>kept.has(r.name)),deferred:ordered.filter(r=>!kept.has(r.name)),
    estimates:[...estimates.values()]});
}
// Reuse the established rotated-pair ranker. A violated optimistic bound
// or a slow/noisy local incumbent reopens the complete search. These
// bounds are empirical, so an admitted frontier is still a cost choice,
// not a transferable claim that every skipped route is slower.
export function assessTensorForecastTrials(plan,trials){
  const {objective,minGainBps,baseline,routes,deferred,estimates}=plan;
  if(!Array.isArray(trials)||!Array.isArray(routes)||!Array.isArray(deferred))fail("invalid forecast trial receipts");
  const byName=new Map(trials.map(t=>[t.name,t]));
  if(byName.size!==trials.length||trials.length!==routes.length||routes.some(r=>!byName.has(r.name)))
    return {status:"expand",reason:"incomplete-local-routes"};
  const base=byName.get(baseline),ranking=rankTensorDispatchTrials(base.samples,trials.filter(t=>t.name!==baseline),{objective,minGainBps}),
    selected=ranking.selected??baseline,metric=objective==="latency"?"wallNs":"cpuNs";
  if(!deferred.length)return {status:"complete",selected,ranking};
  const indexed=new Map(estimates.map(e=>[e.name,e]));
  for(const t of trials){
    const e=indexed.get(t.name);
    if(e){
      const median=t.samples.map(s=>s[metric]).sort((a,b)=>a-b)[Math.floor(t.samples.length/2)];
      if(median<e.lowerNs)return {status:"expand",reason:"optimistic-bound-violated",selected,ranking};
    }
  }
  const localUpper=Math.max(...byName.get(selected).samples.map(s=>s[metric])),
    deferredLower=Math.min(...deferred.map(r=>indexed.get(r.name).lowerNs)),
    qualified=localUpper<deferredLower*(1-minGainBps/10000);
  return {status:qualified?"qualified":"expand",...(!qualified?{reason:"local-cost-overlaps-deferred-routes"}:{}),
    selected,ranking,localUpperNs:localUpper,deferredLowerNs:deferredLower};
}

// Incremental search compares alternatives only with the baseline
// measured in the same rotated cohort. Relative ratios can nominate a
// winner across cohorts with different absolute costs; a final local
// pair must still confirm the nomination. No earlier trial is replayed.
export function rankTensorDispatchCohorts(cohorts,{baseline,objective="latency",minGainBps=500}={}){
  if(typeof baseline!=="string"||!Array.isArray(cohorts)||!cohorts.length)fail("invalid forecast cohorts");
  const seen=new Set(),reports=[],candidates=[];
  for(const trials of cohorts){
    if(!Array.isArray(trials)||trials.filter(t=>t.name===baseline).length!==1)fail("missing cohort baseline");
    const alternatives=trials.filter(t=>t.name!==baseline);
    for(const t of alternatives){
      if(seen.has(t.name))fail("duplicate cohort alternative");
      seen.add(t.name);
    }
    const ranking=rankTensorDispatchTrials(trials.find(t=>t.name===baseline).samples,alternatives,{objective,minGainBps});
    reports.push(ranking);
    for(const r of ranking.reports)if(r.accepted&&r.baseline>0)candidates.push({...r,ratio:r.cost/r.baseline});
  }
  candidates.sort((a,b)=>a.ratio-b.ratio||a.name.localeCompare(b.name));
  return {selected:candidates[0]?.name??baseline,candidates,cohorts:reports};
}

// Online whole-step feedback. This is an economic selector over existing
// exact execution routes, not a new kernel, proof, or speculative rerun.
// Cases retain only a bounded number of timing receipts. Each observation
// comes from one successful real request.
// Durable evidence stores measured samples, not a caller-supplied choice.
// Replay uses exactly the ranking function used by live execution.
export function tensorExecutionCaseId(context){
  return hashObject(["gs-code/execution-cost-case-v1",context]);
}
const costId=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x);
function validAffinity(c){
  return c.family===undefined&&c.subject===undefined||costId(c.family)&&costId(c.subject);
}
// A family is a physical-cost premise, never a numerical equivalence.
export function tensorExecutionFamilyId(c){
  if(!validAffinity(c))fail("invalid execution cost family");
  return c.family===undefined?undefined:hashObject(["gs-code/execution-cost-family-v1",c.family,c.choices,c.objective,c.samples,c.validationSamples,c.minGainBps]);
}
function candidateReceipt(r){
  return {route:r.name,costNs:r.cost,wins:r.wins,samples:r.samples,accepted:r.accepted,...(r.comparable===false?{comparable:false}:{})};
}
function validatePair(c,v,route){
  if(!v||v.route!==route||!Array.isArray(v.samples)||v.samples.length!==2||
    v.samples.some(a=>!Array.isArray(a)||a.length!==c.validationSamples))fail("incomplete durable execution validation");
  return rankExecutionCostTrials(v.samples[0],[{name:v.route,samples:v.samples[1]}],{objective:c.objective,minGainBps:c.minGainBps});
}
export function replayTensorExecutionEvidence(body){
  const c=body?.context;
  if(!c||typeof c.key!=="string"||!Array.isArray(c.choices)||c.choices.length<2||
    c.choices.some(x=>typeof x!=="string")||new Set(c.choices).size!==c.choices.length||
    !objectives.includes(c.objective)||!positive(c.samples)||c.samples<3||
    !positive(c.validationSamples)||c.validationSamples<3||!size(c.minGainBps)||c.minGainBps>=10000||!validAffinity(c))
    fail("invalid durable execution evidence");
  const baseline=c.choices[0],options={objective:c.objective,minGainBps:c.minGainBps};
  let guidance;
  if(body.guidance!==undefined){
    const g=body.guidance;
    if(!c.family||!g||g.route===baseline||!c.choices.includes(g.route)||!Array.isArray(g.sources)||
      !g.sources.length||g.sources.length>8||!g.sources.every(costId)||new Set(g.sources).size!==g.sources.length)
      fail("invalid related execution evidence");
    const checked=validatePair(c,g,g.route),v=checked.reports[0];
    guidance={route:g.route,sources:[...g.sources],outcome:checked.selected?"accepted":"rejected",validation:v};
    if(body.measurements===null){
      if(!checked.selected||body.validation!==null)fail("unvalidated related execution route");
      return {baseline,baselineNs:v.baseline,candidates:[candidateReceipt(v)],nominated:g.route,
        stage:"validated",selected:g.route,validation:v,guidance};
    }
    if(checked.selected)fail("unexpected full exploration after accepted guidance");
  }
  if(!Array.isArray(body.measurements)||body.measurements.length!==c.choices.length||
    body.measurements.some(a=>!Array.isArray(a)||a.length!==c.samples))fail("invalid durable execution evidence");
  const ranked=rankExecutionCostTrials(body.measurements[0],c.choices.slice(1).map((name,i)=>({name,samples:body.measurements[i+1]})),options),
    common={baseline,baselineNs:ranked.reports[0].baseline,candidates:ranked.reports.map(candidateReceipt),...(guidance?{guidance}:{})};
  if(!ranked.selected){
    if(body.validation!==null)fail("unexpected durable validation");
    return {...common,stage:"baseline",selected:baseline};
  }
  const checked=validatePair(c,body.validation,ranked.selected);
  return {...common,nominated:ranked.selected,stage:checked.selected?"validated":"rejected",
    selected:checked.selected??baseline,validation:checked.reports[0]};
}

export function createTensorExecutionFeedback({maxCases=32,samples=3,validationSamples=3,recheckEvery=32,minGainBps=500,knowledge}={}){
  if(!positive(maxCases)||!positive(samples)||samples<3||!positive(validationSamples)||validationSamples<3||!positive(recheckEvery)||!size(minGainBps)||minGainBps>=10000)
    fail("invalid online feedback configuration");
  const cases=new Map(),pending=new WeakMap();
  let requests=0,explorations=0,decisions=0,evictions=0,knowledgeHits=0,knowledgeWrites=0,knowledgeErrors=0,knowledgeConflicts=0,
    guided=0,guidedAccepted=0,guidedRejected=0;
  function durableContext(key,choices,objective,affinity={}){
    if(!validAffinity(affinity))fail("invalid execution cost family");
    return {key,choices:[...choices],objective,samples,validationSamples,minGainBps,
      ...(affinity.family?{family:affinity.family,subject:affinity.subject}:{})};
  }
  function guide(entry){
    if(!knowledge?.related||!entry.context.family||entry.choices.length<2||entry.knowledgeId)return;
    try{
      const hint=knowledge.related(entry.context);
      if(!hint)return;
      if(hint.route===entry.baseline||!entry.choices.includes(hint.route)||!Array.isArray(hint.sources)||
        !hint.sources.length||hint.sources.length>8||!hint.sources.every(costId)||new Set(hint.sources).size!==hint.sources.length)
        fail("invalid related execution nomination");
      entry.guide={route:hint.route,sources:[...hint.sources],warm:0,position:0,samples:[[],[]]};
      guided++;
    }catch{knowledgeErrors++;}
  }
  function reuse(entry,context){
    if(!knowledge||entry.choices.length<2)return;
    try{
      const saved=knowledge.lookup(context);
      if(!saved||saved.id===entry.knowledgeId&&Boolean(saved.expired)===Boolean(entry.knowledgeExpired))return;
      // Replay is performed by the store; never permit a foreign route
      // to enter an execution case. In-flight tickets become stale.
      if(!entry.choices.includes(saved.decision.selected))fail("foreign durable route");
      entry.knowledgeId=saved.id;entry.knowledgeRevision=saved.revision;entry.knowledgeExpired=Boolean(saved.expired);
      entry.selected=saved.expired?entry.baseline:saved.decision.selected;
      entry.decision=saved.expired?null:freeze(structuredClone(saved.decision));
      entry.warm=saved.expired?0:entry.choices.length;
      entry.position=saved.expired?0:entry.choices.length*samples;
      entry.guide=null;entry.rejectedGuide=null;entry.guidedComplete=!saved.expired&&saved.decision.guidance?.outcome==="accepted";
      if(entry.guidedComplete)entry.position=0;
      entry.nomination=null;entry.validation=null;entry.validationPosition=0;entry.settled=0;entry.serial++;
      entry.samples=Object.fromEntries(entry.choices.map(c=>[c,[]]));
      if(!saved.expired)knowledgeHits++;
    }catch{knowledgeErrors++;}
  }
  function retain(entry,validation,acceptedGuide){
    if(!knowledge)return;
    try{
      const evidence={context:entry.context,measurements:acceptedGuide?null:entry.choices.map(c=>entry.samples[c]),validation,
        ...((acceptedGuide??entry.rejectedGuide)?{guidance:acceptedGuide??entry.rejectedGuide}:{})};
      // The same replayed decision is exposed live and after restart.
      if(evidence.guidance)entry.decision=freeze(replayTensorExecutionEvidence(evidence));
      const saved=knowledge.record(evidence,entry.knowledgeId);
      if(saved.status==="stored"||saved.status==="reused"){
        entry.knowledgeId=saved.id;entry.knowledgeRevision=saved.revision;entry.knowledgeExpired=false;
        if(saved.status==="stored")knowledgeWrites++;
      }else if(saved.status==="conflict")knowledgeConflicts++;
    }catch{knowledgeErrors++;}
  }
  function acquire(key,choices,objective,affinity){
    if(typeof key!=="string"||!Array.isArray(choices)||!choices.length||choices.some(c=>typeof c!=="string")||
      new Set(choices).size!==choices.length||!objectives.includes(objective))fail("invalid online execution choices");
    const context=durableContext(key,choices,objective,affinity),identity=JSON.stringify(context);
    let entry=cases.get(identity);
    const fresh=!entry;
    if(fresh){
      entry={key,context,choices:[...choices],objective,baseline:choices[0],selected:choices[0],
        warm:0,position:0,settled:0,epoch:0,serial:0,requests:0,explorations:0,
        samples:Object.fromEntries(choices.map(c=>[c,[]])),nomination:null,validationPosition:0,validation:null,decision:null};
      if(cases.size>=maxCases){cases.delete(cases.keys().next().value);evictions++;}
    }
    // Refresh a local case on demand: another process may have completed
    // its experiment since this model was opened.
    reuse(entry,context);
    if(fresh&&!entry.knowledgeId)guide(entry);
    cases.delete(identity);cases.set(identity,entry);
    const count=choices.length;
    let phase="steady",route=entry.selected;
    if(count>1){
      if(entry.guide){
        const g=entry.guide,pair=[entry.baseline,g.route];
        if(g.warm<2){phase="guided-warmup";route=pair[g.warm];}
        else{phase="guided-validate";route=pair[(Math.floor(g.position/2)+g.position%2)%2];}
      }else if(entry.warm<count){phase="warmup";route=choices[entry.warm];}
      else if(!entry.guidedComplete&&entry.position<count*samples){
        phase="measure";
        const round=Math.floor(entry.position/count),offset=entry.position%count;
        route=choices[(round+offset)%count];
      }else if(entry.nomination&&entry.validationPosition<2*validationSamples){
        phase="validate";
        const pair=[entry.baseline,entry.nomination],round=Math.floor(entry.validationPosition/2),offset=entry.validationPosition%2;
        route=pair[(round+offset)%2];
      }
    }
    const ticket=Object.freeze({route,phase,epoch:entry.epoch,objective,
      ...(entry.guide?{guidance:freeze({route:entry.guide.route,sources:[...entry.guide.sources]})}:{})});
    pending.set(ticket,{identity,entry,serial:entry.serial});return ticket;
  }
  function decide(entry){
    // Share the cost ranking with offline dispatch calibration, but do
    // not invent per-request parity receipts for a live observation.
    const ranked=rankExecutionCostTrials(entry.samples[entry.baseline],
      entry.choices.filter(name=>name!==entry.baseline).map(name=>({name,samples:entry.samples[name]})),
      {objective:entry.objective,minGainBps});
    entry.nomination=ranked.selected;
    const candidates=ranked.reports.map(r=>({route:r.name,costNs:r.cost,wins:r.wins,samples:r.samples,accepted:r.accepted,...(r.comparable===false?{comparable:false}:{})}));
    if(entry.nomination){
      entry.validation=Object.fromEntries([entry.baseline,entry.nomination].map(c=>[c,[]]));
      entry.validationPosition=0;
      entry.decision=freeze({stage:"nominated",baseline:entry.baseline,baselineNs:ranked.reports[0].baseline,
        nominated:entry.nomination,selected:entry.selected,candidates});
    }else{
      entry.selected=entry.baseline;
      entry.decision=freeze({stage:"baseline",baseline:entry.baseline,baselineNs:ranked.reports[0].baseline,
        selected:entry.selected,candidates});
      decisions++;retain(entry,null);
    }
  }
  function validate(entry){
    const nominated=entry.nomination,ranked=rankExecutionCostTrials(entry.validation[entry.baseline],
      [{name:nominated,samples:entry.validation[nominated]}],{objective:entry.objective,minGainBps});
    entry.selected=ranked.selected??entry.baseline;
    entry.decision=freeze({...entry.decision,stage:ranked.selected?"validated":"rejected",
      selected:entry.selected,validation:ranked.reports[0]});
    retain(entry,{route:nominated,samples:[entry.validation[entry.baseline],entry.validation[nominated]]});
    entry.nomination=null;entry.validation=null;decisions++;
  }
  function observe(ticket,receipt){
    const p=pending.get(ticket);pending.delete(ticket);
    if(!p)fail("unknown online execution observation");
    if(!receipt||!time(receipt.wallNs)||!time(receipt.cpuNs)||receipt.wallNs<=0||receipt.work!==undefined&&!positive(receipt.work))fail("invalid online execution receipt");
    // A completed computation must not become an apparent failed
    // transaction because a nested demand changed or evicted its case.
    if(cases.get(p.identity)!==p.entry||p.serial!==p.entry.serial)
      return {...ticket,selected:p.entry.selected,...receipt,discarded:"stale-case"};
    const e=p.entry;e.serial++;e.requests++;requests++;
    let decision;
    if(ticket.phase!=="steady"){explorations++;e.explorations++;}
    if(ticket.phase==="guided-warmup")e.guide.warm++;
    else if(ticket.phase==="guided-validate"){
      const g=e.guide;
      g.samples[ticket.route===e.baseline?0:1].push({wallNs:receipt.wallNs,cpuNs:receipt.cpuNs,work:receipt.work});g.position++;
      if(g.position===2*validationSamples){
        const guidance={route:g.route,sources:g.sources,samples:g.samples},
          checked=validatePair(e.context,guidance,g.route);
        e.guide=null;
        if(checked.selected){
          e.selected=g.route;e.warm=e.choices.length;e.guidedComplete=true;e.settled=0;
          e.decision=freeze(replayTensorExecutionEvidence({context:e.context,measurements:null,validation:null,guidance}));
          guidedAccepted++;decisions++;retain(e,null,guidance);decision=e.decision;
        }else{
          // The new workload did not confirm the related observation.
          // Retain this negative evidence with the ordinary experiment.
          e.rejectedGuide=guidance;guidedRejected++;
          e.warm=0;e.position=0;
          decision=freeze({stage:"guidance-rejected",selected:e.baseline,
            guidance:{route:g.route,sources:g.sources,outcome:"rejected",validation:checked.reports[0]}});
        }
      }
    }else if(ticket.phase==="warmup")e.warm++;
    else if(ticket.phase==="measure"){
      e.samples[ticket.route].push({wallNs:receipt.wallNs,cpuNs:receipt.cpuNs,work:receipt.work});e.position++;
      if(e.position===e.choices.length*samples){decide(e);e.settled=0;decision=e.decision;}
    }else if(ticket.phase==="validate"){
      e.validation[ticket.route].push({wallNs:receipt.wallNs,cpuNs:receipt.cpuNs,work:receipt.work});e.validationPosition++;
      if(e.validationPosition===2*validationSamples){validate(e);e.settled=0;decision=e.decision;}
    }else if(e.choices.length>1&&++e.settled===recheckEvery){
      e.position=0;e.epoch++;e.settled=0;e.nomination=null;e.validation=null;e.validationPosition=0;
      e.guidedComplete=false;e.rejectedGuide=null;
      e.samples=Object.fromEntries(e.choices.map(c=>[c,[]]));
    }
    return {route:ticket.route,phase:ticket.phase,epoch:ticket.epoch,objective:e.objective,
      selected:e.selected,wallNs:receipt.wallNs,cpuNs:receipt.cpuNs,...(ticket.guidance?{guidance:ticket.guidance}:{}),
      ...(decision?{decision}:{}),...(e.knowledgeId?{knowledge:{id:e.knowledgeId,revision:e.knowledgeRevision}}:{})};
  }
  function describe(){
    return {schema:"gs-code/native-execution-feedback-v1",maxCases,samples,validationSamples,recheckEvery,minGainBps,requests,explorations,decisions,evictions,
      ...(knowledge?{knowledge:{hits:knowledgeHits,writes:knowledgeWrites,errors:knowledgeErrors,conflicts:knowledgeConflicts,guided,guidedAccepted,guidedRejected}}:{}),
      cases:[...cases.values()].map(e=>({key:e.key,choices:[...e.choices],objective:e.objective,selected:e.selected,
        epoch:e.epoch,requests:e.requests,explorations:e.explorations,measuredSamples:e.position,validationSamples:e.validationPosition,
        decision:e.decision?structuredClone(e.decision):null,...(e.context.family?{family:e.context.family,subject:e.context.subject}:{}),...(e.knowledgeId?{knowledge:{id:e.knowledgeId,revision:e.knowledgeRevision}}:{})}))};
  }
  return Object.freeze({acquire,observe,describe});
}

// --- Merged from src/native-tensor-dispatch.mjs (GS-CODE-RETIRE-ROOT-MJS-MASS-CLUSTER-R13) ---
// Placement of immutable values in physical memory domains. A kernel
// can access several domains (e.g. host and mapped linear memory).
// Distinct domains require an explicit whole-value transfer. This module
// plans existing ordered operations; it never grants device capabilities.
const _r13g1_fail=m=>{throw Error("GS device placement: "+m);};
const _r13g1_size=n=>Number.isSafeInteger(n)&&n>=0;
const cost=n=>Number.isFinite(n)&&n>=0;
const name=s=>typeof s==="string"&&s.length>0;
function transferCost(link,bytes){
  if(link.extents.has(bytes))return link.extents.get(bytes);
  if(!link.estimated.has(bytes))link.estimated.set(bytes,
    link.costModel?.estimate({shape:[bytes],work:0,bytes})?.upperNs??(link.latencyNs+link.nsPerByte*bytes));
  return link.estimated.get(bytes);
}
const key=(...xs)=>JSON.stringify(xs);
const add=(a,b)=>{const n=a+b;if(!Number.isSafeInteger(n))_r13g1_fail("byte extent overflow");return n;};
function normalize(input){
  if(!input||!name(input.numericPolicy)||!Array.isArray(input.domains)||!Array.isArray(input.engines)||
     !Array.isArray(input.links)||!Array.isArray(input.inputs)||!Array.isArray(input.operations)||!Array.isArray(input.outputs))_r13g1_fail("invalid problem");
  const domains=new Map(),engines=new Map(),links=new Map(),values=new Map(),last=new Map();
  for(const d of input.domains){
    if(!name(d.id)||domains.has(d.id)||!_r13g1_size(d.capacityBytes)||!_r13g1_size(d.pinnedBytes??0)||(d.pinnedBytes??0)>d.capacityBytes)_r13g1_fail("invalid domain");
    domains.set(d.id,{id:d.id,capacityBytes:d.capacityBytes,pinnedBytes:d.pinnedBytes??0});
  }
  for(const e of input.engines){
    if(!name(e.id)||engines.has(e.id)||typeof e.available!=="boolean"||!name(e.numericPolicy)||
       !domains.has(e.outputDomain)||!Array.isArray(e.readDomains)||!e.readDomains.length||
       new Set(e.readDomains).size!==e.readDomains.length||e.readDomains.some(d=>!domains.has(d)))_r13g1_fail("invalid engine");
    engines.set(e.id,{...e,readDomains:[...e.readDomains]});
  }
  for(const l of input.links){
    if(!domains.has(l.from)||!domains.has(l.to)||l.from===l.to||!cost(l.latencyNs)||!cost(l.nsPerByte)||links.has(key(l.from,l.to)))_r13g1_fail("invalid transfer link");
    const extents=new Map();
    if(l.extents!==undefined){
      if(!Array.isArray(l.extents))_r13g1_fail("invalid measured transfer extents");
      for(const e of l.extents){
        if(!_r13g1_size(e.bytes)||!e.bytes||!cost(e.ns)||extents.has(e.bytes))_r13g1_fail("invalid measured transfer extent");
        extents.set(e.bytes,e.ns);
      }
    }
    const costModel=extents.size>=6&&[...extents.values()].every(ns=>ns>0)?
      fitNativePhysicalCost([...extents].map(([bytes,ns])=>({shape:[bytes],work:0,bytes,ns}))):undefined;
    links.set(key(l.from,l.to),{...l,extents,costModel,estimated:new Map()});
  }
  const define=(id,bytes)=>{if(!name(id)||values.has(id)||!_r13g1_size(bytes)||bytes===0)_r13g1_fail("invalid value");values.set(id,bytes);};
  for(const v of input.inputs){define(v.id,v.bytes);if(!domains.has(v.domain))_r13g1_fail("invalid input domain");last.set(v.id,-1);}
  for(let i=0;i<input.operations.length;i++){
    const op=input.operations[i];
    if(!Array.isArray(op.args)||op.args.some(a=>!values.has(a))||!Array.isArray(op.choices)||!op.choices.length)_r13g1_fail("invalid operation dependencies");
    const ids=new Set();
    for(const c of op.choices){
      if(!engines.has(c.engine)||ids.has(c.engine)||!cost(c.computeNs)||!_r13g1_size(c.scratchBytes??0))_r13g1_fail("invalid kernel cost");
      ids.add(c.engine);
    }
    for(const a of op.args)last.set(a,i);
    define(op.id,op.bytes);last.set(op.id,i);
  }
  for(const o of input.outputs){
    if(!values.has(o.id)||!domains.has(o.domain))_r13g1_fail("invalid export");last.set(o.id,input.operations.length);
  }
  return {input,domains,engines,links,values,last};
}
function empty(p){
  const memory=new Map([...p.domains].map(([d,v])=>[d,v.pinnedBytes]));
  return {resident:new Map(),memory,peak:new Map(memory),ns:0,copyBytes:0,copyNs:0,computeNs:0,tail:null};
}
function clone(s){
  return {...s,resident:new Map([...s.resident].map(([v,ds])=>[v,new Set(ds)])),memory:new Map(s.memory),peak:new Map(s.peak)};
}
function reserve(p,s,d,bytes){
  const n=add(s.memory.get(d),bytes);
  if(n>p.domains.get(d).capacityBytes)return false;
  s.memory.set(d,n);s.peak.set(d,Math.max(s.peak.get(d),n));return true;
}
function release(s,d,bytes){s.memory.set(d,s.memory.get(d)-bytes);}
function put(p,s,id,d){
  if(s.resident.get(id)?.has(d))return false;
  if(!reserve(p,s,d,p.values.get(id)))return false;
  if(!s.resident.has(id))s.resident.set(id,new Set());
  s.resident.get(id).add(d);
  s.trace?.push({kind:"allocate",id,domain:d,bytes:p.values.get(id)});
  return true;
}
function drop(p,s,id,d){
  const ds=s.resident.get(id);if(!ds?.delete(d))_r13g1_fail("release of absent value");
  release(s,d,p.values.get(id));if(!ds.size)s.resident.delete(id);
  s.trace?.push({kind:"release",id,domain:d});
}
function copy(p,s,id,from,to){
  const l=p.links.get(key(from,to)),bytes=p.values.get(id);
  if(!l||!s.resident.get(id)?.has(from)||!put(p,s,id,to))return false;
  const ns=transferCost(l,bytes);
  if(!cost(ns))_r13g1_fail("transfer cost overflow");
  s.copyBytes=add(s.copyBytes,bytes);s.copyNs+=ns;s.ns+=ns;if(!cost(s.ns))_r13g1_fail("total cost overflow");
  s.trace?.push({kind:"copy",id,from,to,bytes});
  return true;
}
function initial(p,trace){
  const s=empty(p);s.trace=trace;
  for(const v of p.input.inputs){
    if(!put(p,s,v.id,v.domain))_r13g1_fail("initial memory capacity");
    trace?.push({kind:"input",id:v.id,domain:v.domain});
  }
  for(const [id,ds] of s.resident)if(p.last.get(id)<0)for(const d of [...ds])drop(p,s,id,d);
  return s;
}
function pruneDead(p,s,i){
  for(const [id,ds] of s.resident)if(p.last.get(id)<=i)for(const d of [...ds])drop(p,s,id,d);
}
function access(p,s,id,domains){
  const current=s.resident.get(id);if(!current)return;
  if(domains.some(d=>current.has(d)))return {id,domain:domains.find(d=>current.has(d))};
  const candidates=[];
  for(const from of current)for(const to of domains){
    const l=p.links.get(key(from,to)),bytes=p.values.get(id);
    if(l&&s.memory.get(to)+bytes<=p.domains.get(to).capacityBytes)candidates.push({from,to,ns:transferCost(l,bytes)});
  }
  candidates.sort((a,b)=>a.ns-b.ns||a.to.localeCompare(b.to)||a.from.localeCompare(b.from));
  const c=candidates[0];if(!c||!copy(p,s,id,c.from,c.to))return;
  return {id,domain:c.to,from:c.from};
}
function step(p,base,i,choice,retain){
  const op=p.input.operations[i],engine=p.engines.get(choice.engine);
  if(!engine.available||engine.numericPolicy!==p.input.numericPolicy)return;
  const s=clone(base),reads=[],copies=[];
  for(const id of op.args){
    const r=access(p,s,id,engine.readDomains);if(!r)return;
    reads.push({id,domain:r.domain});if(r.from!==undefined)copies.push({id,from:r.from,to:r.domain});
  }
  const d=engine.outputDomain,scratch=choice.scratchBytes??0;
  if(!reserve(p,s,d,scratch)||!put(p,s,op.id,d))return;
  release(s,d,scratch);s.computeNs+=choice.computeNs;s.ns+=choice.computeNs;if(!cost(s.ns))_r13g1_fail("total cost overflow");
  pruneDead(p,s,i);
  const releases=[];
  if(!retain)for(const c of copies)if(s.resident.get(c.id)?.size>1){
    drop(p,s,c.id,c.to);releases.push({id:c.id,domain:c.to});
  }
  s.tail={action:{id:op.id,engine:engine.id,reads,copies,releases},previous:s.tail};return s;
}
function stateKey(s,physical=false){
  const resident=[...s.resident].sort(([a],[b])=>a.localeCompare(b)).map(([v,ds])=>[v,[...ds].sort()]);
  // A physical consumer can distinguish otherwise equivalent live
  // frontiers by their accumulated arena demand. Keep those alternatives
  // within the same bounded search, instead of losing a smaller layout
  // simply because a faster route reached the same final values.
  return physical?key(resident,[...s.peak]):key(resident);
}
function finish(p,base){
  const s=clone(base),exports=[];
  for(const o of p.input.outputs){
    const r=access(p,s,o.id,[o.domain]);if(!r)return;
    exports.push({id:o.id,domain:o.domain,...(r.from===undefined?{}:{from:r.from})});
  }
  const actions=[];for(let t=s.tail;t;t=t.previous)actions.push(t.action);actions.reverse();
  return {actions,exports,estimatedNs:s.ns,computeNs:s.computeNs,transferNs:s.copyNs,transferBytes:s.copyBytes,peakBytes:Object.fromEntries(s.peak)};
}
// Fixed topological order, direct links, retained or transient new replicas.
// Equivalent resident frontiers are coalesced. A bounded beam keeps planning
// independent of tensor payload size; a failed search is not infeasibility.
export function planNativeDevicePlacement(input,{maxStates=128,evaluate}={}){
  if(!Number.isSafeInteger(maxStates)||maxStates<1||maxStates>4096)_r13g1_fail("invalid search budget");
  if(evaluate!==undefined&&typeof evaluate!=="function")_r13g1_fail("invalid physical evaluation");
  const p=normalize(input);let states=[initial(p)],pruned=0,expanded=0;
  for(let i=0;i<input.operations.length;i++){
    const next=new Map();
    for(const s of states)for(const c of input.operations[i].choices)for(const retain of [true,false]){
      expanded++;const n=step(p,s,i,c,retain);if(!n)continue;
      const k=stateKey(n,evaluate!==undefined),old=next.get(k);
      if(!old||n.ns<old.ns||n.ns===old.ns&&n.copyBytes<old.copyBytes)next.set(k,n);
    }
    states=[...next.values()].sort((a,b)=>a.ns-b.ns||a.copyBytes-b.copyBytes);
    if(states.length>maxStates){pruned+=states.length-maxStates;states.length=maxStates;}
    if(!states.length)break;
  }
  const candidates=states.map(s=>finish(p,s)).filter(Boolean).sort((a,b)=>a.estimatedNs-b.estimatedNs||a.transferBytes-b.transferBytes);
  let selected,objective=Infinity,penaltyNs=0,evaluated=0,rejected=0;
  for(const candidate of candidates){
    // A nonnegative physical penalty cannot make a later, more costly
    // candidate beat an already established objective.
    if(candidate.estimatedNs>objective)break;
    const penalty=evaluate===undefined?0:evaluate(candidate,input);
    evaluated++;
    if(penalty===undefined){rejected++;continue;}
    if(!cost(penalty)||!cost(candidate.estimatedNs+penalty))_r13g1_fail("invalid physical penalty");
    const rank=candidate.estimatedNs+penalty;
    if(!selected||rank<objective||rank===objective&&candidate.transferBytes<selected.transferBytes){
      selected=candidate;objective=rank;penaltyNs=penalty;
    }
  }
  const selection=evaluate===undefined?{}:{physicalSelection:{evaluated,rejected,objectiveNs:selected?objective:null,penaltyNs:selected?penaltyNs:null}};
  if(!selected)return {status:"no-plan-found",expanded,pruned,maxStates,...selection};
  return {status:"planned",...selected,expanded,pruned,maxStates,...selection,evidence:verifyNativeDevicePlacement(input,selected)};
}
// Independent replay of the chosen routes, full-copy extents, live
// replicas, permitted reads and capacity. Costs do not certify a kernel's
// implementation: engine availability and numeric policy are premises.
export function verifyNativeDevicePlacement(input,plan){return replayPlacement(input,plan);}
// A verified event stream is the bridge from symbolic residency to
// physical address allocation. No second last-use algorithm in the runner.
export function traceNativeDevicePlacement(input,plan){
  const events=[],evidence=replayPlacement(input,plan,events);
  return {evidence,events};
}
function replayPlacement(input,plan,trace){
  const p=normalize(input),s=initial(p,trace);
  if(!Array.isArray(plan?.actions)||plan.actions.length!==input.operations.length||!Array.isArray(plan.exports)||plan.exports.length!==input.outputs.length)_r13g1_fail("invalid schedule coverage");
  for(let i=0;i<input.operations.length;i++){
    const op=input.operations[i],a=plan.actions[i],choice=op.choices.find(c=>c.engine===a?.engine),e=p.engines.get(a?.engine);
    if(!choice||!e.available||e.numericPolicy!==input.numericPolicy||a.id!==op.id||!Array.isArray(a.reads)||a.reads.length!==op.args.length||!Array.isArray(a.copies)||!Array.isArray(a.releases))_r13g1_fail("invalid kernel route");
    for(const c of a.copies){
      if(!op.args.includes(c.id)||!e.readDomains.includes(c.to)||!copy(p,s,c.id,c.from,c.to))_r13g1_fail("invalid copy or memory capacity");
    }
    for(let j=0;j<op.args.length;j++){
      const r=a.reads[j];if(r.id!==op.args[j]||!e.readDomains.includes(r.domain)||!s.resident.get(r.id)?.has(r.domain))_r13g1_fail("unavailable operand");
    }
    const scratch=choice.scratchBytes??0;
    if(!reserve(p,s,e.outputDomain,scratch))_r13g1_fail("kernel memory capacity");
    if(scratch)trace?.push({kind:"scratch-begin",id:op.id,domain:e.outputDomain,bytes:scratch});
    if(!put(p,s,op.id,e.outputDomain))_r13g1_fail("kernel memory capacity");
    trace?.push({kind:"kernel",id:op.id,domain:e.outputDomain,engine:e.id,reads:a.reads.map(r=>({...r}))});
    release(s,e.outputDomain,scratch);
    if(scratch)trace?.push({kind:"scratch-end",id:op.id,domain:e.outputDomain});
    s.ns+=choice.computeNs;s.computeNs+=choice.computeNs;if(!cost(s.ns))_r13g1_fail("total cost overflow");
    pruneDead(p,s,i);
    for(const r of a.releases){
      if((s.resident.get(r.id)?.size??0)<2)_r13g1_fail("release of last live copy");
      drop(p,s,r.id,r.domain);
    }
  }
  for(let i=0;i<input.outputs.length;i++){
    const o=input.outputs[i],a=plan.exports[i];
    if(a?.id!==o.id||a.domain!==o.domain)_r13g1_fail("invalid export");
    if(a.from!==undefined&&!copy(p,s,o.id,a.from,o.domain))_r13g1_fail("invalid export transfer");
    if(!s.resident.get(o.id)?.has(o.domain))_r13g1_fail("unavailable export");
    trace?.push({kind:"export",id:o.id,domain:o.domain,index:i});
  }
  const peakBytes=Object.fromEntries(s.peak);
  for(const [k,v] of Object.entries({estimatedNs:s.ns,computeNs:s.computeNs,transferNs:s.copyNs,transferBytes:s.copyBytes}))
    if(plan[k]!==v)_r13g1_fail("cost receipt mismatch "+k);
  if(hashObject(plan.peakBytes)!==hashObject(peakBytes))_r13g1_fail("peak receipt mismatch");
  return {status:"verified",proof:"ordered-immutable-residency-v1",operations:input.operations.length,
    transferBytes:s.copyBytes,peakBytes,placementHash:hashObject({input,actions:plan.actions,exports:plan.exports})};
}

// --- Merged from src/native-tensor-dispatch.mjs (GS-CODE-RETIRE-ROOT-MJS-MASS-CLUSTER-R12) ---
// Calibrated physical costs are estimates, not semantic proofs or device
// capabilities. The same nonnegative law represents launch, computation
// and data movement without assuming a particular processor or ISA.
const _r12g1_fail=m=>{throw Error("GS physical cost: "+m);};
const finite=n=>typeof n==="number"&&Number.isFinite(n)&&n>=0;
const extent=n=>Number.isSafeInteger(n)&&n>=0;
const median=a=>a.slice().sort((x,y)=>x-y)[Math.floor(a.length/2)];
const dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0);
function solve(a,b){
  const n=b.length,m=a.map((row,i)=>[...row,b[i]]),
    scale=Math.max(...a.flat().map(Math.abs));
  if(!scale||!Number.isFinite(scale))return;
  for(let i=0;i<n;i++){
    let pivot=i;
    for(let j=i+1;j<n;j++)if(Math.abs(m[j][i])>Math.abs(m[pivot][i]))pivot=j;
    if(Math.abs(m[pivot][i])<=scale*1e-12)return;
    [m[i],m[pivot]]=[m[pivot],m[i]];
    const div=m[i][i];for(let j=i;j<=n;j++)m[i][j]/=div;
    for(let j=0;j<n;j++)if(j!==i){
      const x=m[j][i];for(let k=i;k<=n;k++)m[j][k]-=x*m[i][k];
    }
  }
  return m.map(row=>row[n]);
}
// Enumerate the seven nonempty active sets of a three-variable NNLS
// problem. Relative-error weighting keeps the largest tensors from
// drowning out launch costs. Normalization and pivot checks handle
// constant axes and collinear arithmetic/byte features.
function fit(rows){
  const scales=[1,Math.max(1,median(rows.map(r=>r.work))),Math.max(1,median(rows.map(r=>r.bytes)))],
    unit=median(rows.map(r=>r.ns)),xs=rows.map(r=>[1,r.work/scales[1],r.bytes/scales[2]]),
    ys=rows.map(r=>r.ns/unit);
  let best;
  for(let mask=1;mask<8;mask++){
    const ids=[0,1,2].filter(i=>mask&(1<<i)),n=ids.length,
      a=Array.from({length:n},()=>Array(n).fill(0)),b=Array(n).fill(0);
    for(let r=0;r<rows.length;r++){
      const x=ids.map(i=>xs[r][i]/ys[r]);
      for(let i=0;i<n;i++){b[i]+=x[i];for(let j=0;j<n;j++)a[i][j]+=x[i]*x[j];}
    }
    const v=solve(a,b);
    if(!v||v.some(x=>!finite(x)))continue;
    const coeff=[0,0,0];ids.forEach((i,j)=>coeff[i]=v[j]);
    const error=xs.reduce((s,x,i)=>s+(dot(x,coeff)/ys[i]-1)**2,0)/rows.length;
    if(!Number.isFinite(error))continue;
    if(!best||error<best.error-1e-12)best={error,coeff,scales,unit};
  }
  if(!best)return;
  const weights=best.coeff.map((x,i)=>x*best.unit/best.scales[i]);
  if(weights.some(x=>!finite(x)))return;
  return weights;
}
const predict=(weights,row)=>dot(weights,[1,row.work,row.bytes]);
function comparable(row){
  return row&&extent(row.work)&&extent(row.bytes)&&Array.isArray(row.shape)&&row.shape.length>0&&
    row.shape.every(n=>Number.isSafeInteger(n)&&n>0);
}
// Inputs are distinct calibrated physical shapes with positive measured
// costs. Leave-one-shape-out errors are empirical uncertainty, not a
// distribution-free or worst-case timing guarantee. No model is emitted
// for insufficient, unstable, or unsupported observations.
export function fitNativePhysicalCost(observations,{minShapes=6,maxShapes=48,maxErrorFactor=3}={}){
  if(!Array.isArray(observations)||!Number.isSafeInteger(minShapes)||minShapes<4||
    !Number.isSafeInteger(maxShapes)||maxShapes<minShapes||maxShapes>128||
    !finite(maxErrorFactor)||maxErrorFactor<1)_r12g1_fail("invalid fit configuration");
  if(!observations.length)return;
  const dims=observations[0]?.shape?.length,seen=new Set(),rows=[];
  for(const r of observations){
    if(!comparable(r)||r.shape.length!==dims||!finite(r.ns)||r.ns<=0)_r12g1_fail("invalid observation");
    const key=JSON.stringify(r.shape);
    if(seen.has(key))_r12g1_fail("duplicate observation shape");
    seen.add(key);rows.push({shape:[...r.shape],work:r.work,bytes:r.bytes,ns:r.ns});
  }
  if(rows.length<minShapes)return;
  rows.sort((a,b)=>a.work-b.work||a.bytes-b.bytes||JSON.stringify(a.shape).localeCompare(JSON.stringify(b.shape)));
  const selected=rows.length<=maxShapes?rows:Array.from({length:maxShapes},(_,i)=>rows[Math.floor(i*(rows.length-1)/(maxShapes-1))]),
    weights=fit(selected);
  if(!weights)return;
  const residuals=[];
  for(const row of selected){
    const local=fit(selected.filter(r=>r!==row));
    if(!local)return;
    const ns=predict(local,row);
    if(!Number.isFinite(ns)||ns<=0)return;
    residuals.push(Math.max(ns/row.ns,row.ns/ns));
  }
  const training=new Set(selected);
  for(const row of rows)if(!training.has(row)){
    const ns=predict(weights,row);
    if(!Number.isFinite(ns)||ns<=0)return;
    residuals.push(Math.max(ns/row.ns,row.ns/ns));
  }
  // Also include residuals of the final fit. LOO may use a different
  // active set; a full-data fit is not necessarily uniformly better.
  for(const row of selected){
    const ns=predict(weights,row);
    if(!Number.isFinite(ns)||ns<=0)return;
    residuals.push(Math.max(ns/row.ns,row.ns/ns));
  }
  const errorFactor=residuals.reduce((n,r)=>Math.max(n,r),1.05);
  if(errorFactor>maxErrorFactor)return;
  const axes=Array.from({length:dims},(_,i)=>[
    Math.min(...selected.map(r=>r.shape[i])),Math.max(...selected.map(r=>r.shape[i]))]),
    physical=[[Math.min(...selected.map(r=>r.work)),Math.max(...selected.map(r=>r.work))],
      [Math.min(...selected.map(r=>r.bytes)),Math.max(...selected.map(r=>r.bytes))]],
    intensity=selected.every(r=>r.bytes>0)?[Math.min(...selected.map(r=>r.work/r.bytes)),Math.max(...selected.map(r=>r.work/r.bytes))]:undefined;
  const description={schema:"gs-code/native-physical-cost-v1",
    coefficients:{launchNs:weights[0],nsPerWork:weights[1],nsPerByte:weights[2]},
    observations:rows.length,fittedShapes:selected.length,errorFactor,axes,physical,...(intensity?{intensity}:{}),
    medianErrorFactor:median(residuals)};
  function estimate(row){
    if(!comparable(row)||row.shape.length!==dims)_r12g1_fail("invalid forecast footprint");
    if(row.shape.some((x,i)=>x<axes[i][0]||x>axes[i][1])||
      [row.work,row.bytes].some((x,i)=>x<physical[i][0]||x>physical[i][1])||
      intensity&&(!row.bytes||row.work/row.bytes<intensity[0]*(1-1e-12)||row.work/row.bytes>intensity[1]*(1+1e-12)))return;
    // An axis-aligned extent alone can cover large unobserved corners.
    // Require a nearby measured geometry as well (factor two per axis).
    if(!selected.some(r=>r.shape.every((x,i)=>Math.max(x/row.shape[i],row.shape[i]/x)<=2)))return;
    const ns=predict(weights,row);
    if(!Number.isFinite(ns)||ns<=0||!Number.isFinite(ns*errorFactor))return;
    return {ns,lowerNs:ns/errorFactor,upperNs:ns*errorFactor,errorFactor};
  }
  return Object.freeze({describe:()=>structuredClone(description),estimate});
}

// Passive evidence from real completed executions. Keep only recent
// measurements of bounded geometry, never programs, values or payloads.
// The fitted law is the same physical cost model used by device placement.
// A rejected or unsupported forecast has no effect on semantic execution.
const passiveCostModels=new WeakMap(),passiveShapes=12,passiveRepeats=3;
const passiveKey=r=>JSON.stringify([r.shape,r.work,r.bytes]);
export function recordNativePhysicalCostFeedback(prior,footprint,ns,retainedBytes){
  if(!comparable(footprint)||footprint.shape.length>8||!finite(ns)||ns<=0||
    retainedBytes!==undefined&&!extent(retainedBytes))return prior;
  const key=passiveKey(footprint),rows=(prior?.rows??[]).filter(r=>r.key!==key),
    previous=prior?.rows.find(r=>r.key===key),
    measurements=Object.freeze([...(previous?.measurements??[]),Object.freeze({ns,retainedBytes})].slice(-passiveRepeats)),
    row=Object.freeze({key,shape:Object.freeze(footprint.shape.slice()),work:footprint.work,bytes:footprint.bytes,measurements});
  rows.push(row);
  const retired=rows.length>passiveShapes;
  if(retired)rows.shift();
  const observations=(prior?.observations??0)+1,
    profile=Object.freeze({rows:Object.freeze(rows),observations});
  let model=prior&&passiveCostModels.get(prior);
  const prediction=model?.estimate(footprint),
    stable=r=>Math.max(...r.measurements.map(m=>m.ns))<=3*Math.min(...r.measurements.map(m=>m.ns)),
    stableWindow=rows.every(stable);
  if(retired||!stableWindow||prediction&&(ns<prediction.lowerNs*.8||ns>prediction.upperNs*1.25))model=undefined;
  // Refitting is bounded and amortized. Do not repeatedly fit an
  // unstable regime between scheduled observations.
  if(stableWindow&&rows.length>=6&&(prior?.rows.length<6||observations%4===0)){
    const unique=new Set(rows.map(r=>JSON.stringify(r.shape)));
    model=unique.size===rows.length?fitNativePhysicalCost(rows.map(r=>({
      shape:r.shape,work:r.work,bytes:r.bytes,ns:median(r.measurements.map(m=>m.ns))
    })),{maxShapes:passiveShapes}):undefined;
  }
  if(model)passiveCostModels.set(profile,model);
  return profile;
}
export function forecastNativePhysicalCostFeedback(profile,footprint){
  if(!profile||!comparable(footprint))return;
  const row=profile.rows.find(r=>r.key===passiveKey(footprint));
  if(row?.measurements.length===passiveRepeats){
    const times=row.measurements.map(m=>m.ns),lo=Math.min(...times),hi=Math.max(...times);
    if(hi>lo*3)return;
    const memory=row.measurements.map(m=>m.retainedBytes);
    return {ns:median(times),lowerNs:lo*.85,upperNs:hi*1.15,measured:true,
      ...(memory.every(extent)?{retainedBytes:median(memory)}:{})};
  }
  const estimated=passiveCostModels.get(profile)?.estimate(footprint);
  return estimated?{...estimated,measured:false}:undefined;
}
// This is a conservative accounting estimate for the small numeric
// profile and its optional fitted model, including duplicate fit rows.
export function nativePhysicalCostFeedbackBytes(profile){
  if(!profile)return 0;
  return 512+profile.rows.reduce((n,r)=>n+384+2*r.key.length+32*r.shape.length+64*r.measurements.length,0)+
    (passiveCostModels.has(profile)?4096+profile.rows.length*256:0);
}
// Cost feedback can overturn a structural choice only with separated
// empirical intervals on both alternatives. Missing measurements are
// not treated as zero cost. No alternative is run to obtain evidence.
export function chooseNativePhysicalCostFeedback(baseline,alternatives){
  if(!baseline.forecast)return baseline;
  let best=baseline;
  for(const candidate of alternatives){
    if(candidate===baseline||!candidate.forecast)continue;
    if(candidate.forecast.upperNs<baseline.forecast.lowerNs*.9&&
      candidate.forecast.upperNs<best.forecast.upperNs)best=candidate;
  }
  return best;
}

// Logical operand extent, not a claim of physical cache traffic. Fit
// coefficients absorb local vector width, memory hierarchy and thread
// overhead. Keep kernel/format and alignment regimes separate.
export function nativeTensorCostFootprint(shape){
  if(!Array.isArray(shape)||!["packed","matmul","accumulate"].includes(shape[0]))return;
  const [op,m,k,n,format,group,payload]=shape;
  const work=m*k*n,bytes=4*(m*k+m*n)+(op==="packed"?payload:4*k*n)+(op==="accumulate"?4*m*n:0);
  if(![m,k,n].every(x=>extent(x)&&x>0)||!extent(work)||!extent(bytes)||!work||!bytes)return;
  const regime=JSON.stringify([op,format??null,group??0,m===1?"decode":m<=16?"short":"wide",
    k%32===0,k%256===0,n%8===0,n%32===0]);
  return {regime,shape:[m,k,n],work,bytes};
}

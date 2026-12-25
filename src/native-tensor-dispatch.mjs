// Measured physical kernel choices. A cost receipt is never a proof or
// authority to install a backend: only existing, semantically admitted
// kernels can be selected by this table.
import {availableParallelism,cpus} from "node:os";
import {readFileSync,statSync} from "node:fs";
import {hashObject} from "./snapshot.mjs";
import {fitNativePhysicalCost,nativeTensorCostFootprint} from "./native-device-placement.mjs";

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

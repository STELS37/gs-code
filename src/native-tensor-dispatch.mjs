// Measured physical kernel choices. A cost receipt is never a proof or
// authority to install a backend: only existing, semantically admitted
// kernels can be selected by this table.
import {availableParallelism,cpus} from "node:os";
import {readFileSync,statSync} from "node:fs";
import {hashObject} from "./snapshot.mjs";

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
  return Object.freeze({choose,describe});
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

// Online whole-step feedback. This is an economic selector over existing
// exact execution routes, not a new kernel, proof, or speculative rerun.
// Cases retain only a bounded number of timing receipts. Each observation
// comes from one successful real request.
// Durable evidence stores measured samples, not a caller-supplied choice.
// Replay uses exactly the ranking function used by live execution.
export function tensorExecutionCaseId(context){
  return hashObject(["gs-code/execution-cost-case-v1",context]);
}
export function replayTensorExecutionEvidence(body){
  const c=body?.context;
  if(!c||typeof c.key!=="string"||!Array.isArray(c.choices)||c.choices.length<2||
    c.choices.some(x=>typeof x!=="string")||new Set(c.choices).size!==c.choices.length||
    !objectives.includes(c.objective)||!positive(c.samples)||c.samples<3||
    !positive(c.validationSamples)||c.validationSamples<3||!size(c.minGainBps)||c.minGainBps>=10000||
    !Array.isArray(body.measurements)||body.measurements.length!==c.choices.length||
    body.measurements.some(a=>!Array.isArray(a)||a.length!==c.samples))fail("invalid durable execution evidence");
  const baseline=c.choices[0],options={objective:c.objective,minGainBps:c.minGainBps},
    ranked=rankExecutionCostTrials(body.measurements[0],c.choices.slice(1).map((name,i)=>({name,samples:body.measurements[i+1]})),options),
    candidates=ranked.reports.map(r=>({route:r.name,costNs:r.cost,wins:r.wins,samples:r.samples,accepted:r.accepted,...(r.comparable===false?{comparable:false}:{})})),
    common={baseline,baselineNs:ranked.reports[0].baseline,candidates};
  if(!ranked.selected){
    if(body.validation!==null)fail("unexpected durable validation");
    return {...common,stage:"baseline",selected:baseline};
  }
  const v=body.validation;
  if(!v||v.route!==ranked.selected||!Array.isArray(v.samples)||v.samples.length!==2||
    v.samples.some(a=>!Array.isArray(a)||a.length!==c.validationSamples))fail("incomplete durable execution validation");
  const checked=rankExecutionCostTrials(v.samples[0],[{name:v.route,samples:v.samples[1]}],options);
  return {...common,nominated:v.route,stage:checked.selected?"validated":"rejected",
    selected:checked.selected??baseline,validation:checked.reports[0]};
}

export function createTensorExecutionFeedback({maxCases=32,samples=3,validationSamples=3,recheckEvery=32,minGainBps=500,knowledge}={}){
  if(!positive(maxCases)||!positive(samples)||samples<3||!positive(validationSamples)||validationSamples<3||!positive(recheckEvery)||!size(minGainBps)||minGainBps>=10000)
    fail("invalid online feedback configuration");
  const cases=new Map(),pending=new WeakMap();
  let requests=0,explorations=0,decisions=0,evictions=0,knowledgeHits=0,knowledgeWrites=0,knowledgeErrors=0,knowledgeConflicts=0;
  function durableContext(key,choices,objective){return {key,choices:[...choices],objective,samples,validationSamples,minGainBps};}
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
      entry.nomination=null;entry.validation=null;entry.validationPosition=0;entry.settled=0;entry.serial++;
      entry.samples=Object.fromEntries(entry.choices.map(c=>[c,[]]));
      if(!saved.expired)knowledgeHits++;
    }catch{knowledgeErrors++;}
  }
  function retain(entry,validation){
    if(!knowledge)return;
    try{
      const context=durableContext(entry.key,entry.choices,entry.objective),
        evidence={context,measurements:entry.choices.map(c=>entry.samples[c]),validation};
      const saved=knowledge.record(evidence,entry.knowledgeId);
      if(saved.status==="stored"||saved.status==="reused"){
        entry.knowledgeId=saved.id;entry.knowledgeRevision=saved.revision;entry.knowledgeExpired=false;
        if(saved.status==="stored")knowledgeWrites++;
      }else if(saved.status==="conflict")knowledgeConflicts++;
    }catch{knowledgeErrors++;}
  }
  function acquire(key,choices,objective){
    if(typeof key!=="string"||!Array.isArray(choices)||!choices.length||choices.some(c=>typeof c!=="string")||
      new Set(choices).size!==choices.length||!objectives.includes(objective))fail("invalid online execution choices");
    const identity=JSON.stringify([key,choices,objective]);
    let entry=cases.get(identity);
    if(!entry){
      entry={key,choices:[...choices],objective,baseline:choices[0],selected:choices[0],
        warm:0,position:0,settled:0,epoch:0,serial:0,requests:0,explorations:0,
        samples:Object.fromEntries(choices.map(c=>[c,[]])),nomination:null,validationPosition:0,validation:null,decision:null};
      if(cases.size>=maxCases){cases.delete(cases.keys().next().value);evictions++;}
    }
    // Refresh a local case on demand: another process may have completed
    // its experiment since this model was opened.
    reuse(entry,durableContext(key,choices,objective));
    cases.delete(identity);cases.set(identity,entry);
    const count=choices.length;
    let phase="steady",route=entry.selected;
    if(count>1){
      if(entry.warm<count){phase="warmup";route=choices[entry.warm];}
      else if(entry.position<count*samples){
        phase="measure";
        const round=Math.floor(entry.position/count),offset=entry.position%count;
        route=choices[(round+offset)%count];
      }else if(entry.nomination&&entry.validationPosition<2*validationSamples){
        phase="validate";
        const pair=[entry.baseline,entry.nomination],round=Math.floor(entry.validationPosition/2),offset=entry.validationPosition%2;
        route=pair[(round+offset)%2];
      }
    }
    const ticket=Object.freeze({route,phase,epoch:entry.epoch,objective});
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
    if(ticket.phase==="warmup")e.warm++;
    else if(ticket.phase==="measure"){
      e.samples[ticket.route].push({wallNs:receipt.wallNs,cpuNs:receipt.cpuNs,work:receipt.work});e.position++;
      if(e.position===e.choices.length*samples){decide(e);e.settled=0;decision=e.decision;}
    }else if(ticket.phase==="validate"){
      e.validation[ticket.route].push({wallNs:receipt.wallNs,cpuNs:receipt.cpuNs,work:receipt.work});e.validationPosition++;
      if(e.validationPosition===2*validationSamples){validate(e);e.settled=0;decision=e.decision;}
    }else if(e.choices.length>1&&++e.settled===recheckEvery){
      e.position=0;e.epoch++;e.settled=0;e.nomination=null;e.validation=null;e.validationPosition=0;
      e.samples=Object.fromEntries(e.choices.map(c=>[c,[]]));
    }
    return {route:ticket.route,phase:ticket.phase,epoch:ticket.epoch,objective:e.objective,
      selected:e.selected,wallNs:receipt.wallNs,cpuNs:receipt.cpuNs,
      ...(decision?{decision}:{}),...(e.knowledgeId?{knowledge:{id:e.knowledgeId,revision:e.knowledgeRevision}}:{})};
  }
  function describe(){
    return {schema:"gs-code/native-execution-feedback-v1",maxCases,samples,validationSamples,recheckEvery,minGainBps,requests,explorations,decisions,evictions,
      ...(knowledge?{knowledge:{hits:knowledgeHits,writes:knowledgeWrites,errors:knowledgeErrors,conflicts:knowledgeConflicts}}:{}),
      cases:[...cases.values()].map(e=>({key:e.key,choices:[...e.choices],objective:e.objective,selected:e.selected,
        epoch:e.epoch,requests:e.requests,explorations:e.explorations,measuredSamples:e.position,validationSamples:e.validationPosition,
        decision:e.decision?structuredClone(e.decision):null,...(e.knowledgeId?{knowledge:{id:e.knowledgeId,revision:e.knowledgeRevision}}:{})}))};
  }
  return Object.freeze({acquire,observe,describe});
}

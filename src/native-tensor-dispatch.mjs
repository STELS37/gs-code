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
export function rankTensorDispatchTrials(baseline,trials,{objective="latency",minGainBps=500}={}){
  if(!objectives.includes(objective)||!size(minGainBps)||minGainBps>=10000)fail("invalid trial objective");
  const metric=objective==="latency"?"wallNs":"cpuNs";
  const valid=s=>s&&time(s.wallNs)&&s.wallNs>0&&time(s.cpuNs)&&s.mismatches===0;
  if(!Array.isArray(baseline)||baseline.length<3||!baseline.every(valid)||!Array.isArray(trials))fail("invalid baseline receipts");
  const median=xs=>xs.slice().sort((a,b)=>a-b)[Math.floor(xs.length/2)];
  const base=median(baseline.map(s=>s[metric])),seen=new Set(),reports=[];
  for(const trial of trials){
    if(typeof trial?.name!=="string"||seen.has(trial.name)||!Array.isArray(trial.samples)||trial.samples.length!==baseline.length||
       !trial.samples.every(valid))fail("invalid candidate receipts");
    seen.add(trial.name);
    const cost=median(trial.samples.map(s=>s[metric])),wins=trial.samples.filter((s,i)=>s[metric]<baseline[i][metric]).length;
    reports.push({name:trial.name,cost,baseline:base,wins,samples:baseline.length,
      accepted:cost<base*(1-minGainBps/10000)&&wins>baseline.length/2});
  }
  reports.sort((a,b)=>a.cost-b.cost||a.name.localeCompare(b.name));
  return {objective,minGainBps,selected:reports.find(r=>r.accepted)?.name??null,reports};
}

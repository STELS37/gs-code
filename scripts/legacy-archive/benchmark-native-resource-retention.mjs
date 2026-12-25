// Same tensor work, budget and reservation semantics; compare measured
// utility retention against recency, including a change in request mix.
// node scripts/benchmark-native-resource-retention.mjs wasm-simd 7
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {createNativeResourcePool} from "../src/native-resources.mjs";
import {compileNativeTensor,createNativeTensorParameter,prepareNativeTensorExecution,planNativeTensorPreparedExecution} from "../src/native-tensor.mjs";
import {tensorBackendCapabilities} from "../src/native-tensor-backend.mjs";
const caps=tensorBackendCapabilities(),backend=process.argv[2]??(caps.portable.available?"wasm-simd":"js"),rounds=Number(process.argv[3]??7);
if(!caps.supported.includes(backend)||!Number.isSafeInteger(rounds)||rounds<1)throw Error("Usage: [available backend] [rounds]");
const sizes=[1,4,8,12,16,20,24,28,32],hot=[1,4,8],cold=sizes.slice(3);
const weights=createNativeTensorParameter([64,128],Float32Array.from({length:8192},(_,i)=>Math.sin(i*1.17)*.1));
const graphs=new Map(sizes.map(n=>[n,compileNativeTensor("input x:f32("+n+",64);input w:f32(64,128);output y=relu(matmul(x,w));")]));
const inputs=new Map(sizes.map(n=>[n,{x:Float32Array.from({length:n*64},(_,i)=>Math.cos(i*.71))}]));
const bindings={w:weights},plans=sizes.map(n=>({rows:n,bytes:planNativeTensorPreparedExecution(graphs.get(n),bindings,{backend}).reservedArenaBytes}));
const maxBytes=plans.slice(0,3).reduce((n,p)=>n+p.bytes,0);
const repeat=(xs,n)=>Array.from({length:n},()=>xs).flat();
const cases=[
  {name:"changing-phases",warm:repeat(hot,12),trace:[...repeat(cold,4).flatMap(n=>[n,...hot,...hot]),...repeat([12,16,20],60),...repeat(cold,4).flatMap(n=>[n,12,16,20,12,16,20])]},
  {name:"decode-shapes-with-varied-prefill",warm:repeat(hot,12),trace:repeat(cold,3).flatMap(n=>[n,...hot,...hot])},
  {name:"changed-popular-shapes",warm:repeat(hot,12),trace:repeat([12,16,20,12,16,20,1],14)},
  {name:"uniform-cyclic-shapes",warm:repeat(sizes,3),trace:repeat(sizes,12)}
];
function measure(policy,workload){
  const resources=createNativeResourcePool({maxBytes,policy}),executions=new Map(sizes.map(n=>[n,prepareNativeTensorExecution(graphs.get(n),bindings,{backend,resources})]));
  for(const n of workload.warm)executions.get(n).run(inputs.get(n));
  const before=new Map(sizes.map(n=>[n,executions.get(n).describe().workspace])),initial=resources.stats(),hash=createHash("sha256");
  let elapsedMs=0;
  for(const n of workload.trace){
    const started=performance.now(),r=executions.get(n).run(inputs.get(n));
    elapsedMs+=performance.now()-started;
    const d=r.outputs.y.data;hash.update(Buffer.from(d.buffer,d.byteOffset,d.byteLength));
  }
  const stats=resources.stats(),perShape=sizes.map(n=>{
    const d=executions.get(n).describe().workspace,p=before.get(n);
    return {rows:n,rebuilds:d.builds-p.builds,reclaims:d.reclaims-p.reclaims,estimatedAvoidedNs:d.estimatedAvoidedNs-p.estimatedAvoidedNs,resident:d.resident};
  });
  assert.ok(stats.estimatedBytes<=maxBytes);assert.equal(stats.pinnedBytes,0);
  const result={elapsedMs,digest:hash.digest("hex"),rebuilds:perShape.reduce((s,p)=>s+p.rebuilds,0),
    reclaims:stats.reclaims-initial.reclaims,retainedBytes:stats.estimatedBytes,
    peakAccountedBytes:stats.peakAccountedBytes,evictedUtilityNs:stats.evictedUtilityNs-initial.evictedUtilityNs,
    ...(stats.feedback?{selectedPolicy:stats.selectedPolicy,feedback:stats.feedback}:{}),perShape};
  resources.setBudget(0);return result;
}
const median=xs=>{const sorted=[...xs].sort((a,b)=>a-b),m=sorted.length>>1;return sorted.length%2?sorted[m]:(sorted[m-1]+sorted[m])/2;};
const reports=[];
for(const workload of cases){
  const policies=["lru","adaptive","auto"],samples=Object.fromEntries(policies.map(p=>[p,[]]));let digest;
  for(let i=0;i<=rounds;i++)for(const policy of policies.map((_,j)=>policies[(i+j)%policies.length])){
    const result=measure(policy,workload);digest??=result.digest;assert.equal(result.digest,digest);
    if(i)samples[policy].push(result);
  }
  const summary=xs=>({medianMs:median(xs.map(x=>x.elapsedMs)),medianRebuilds:median(xs.map(x=>x.rebuilds)),
    medianReclaims:median(xs.map(x=>x.reclaims)),maxRetainedBytes:Math.max(...xs.map(x=>x.retainedBytes)),
    maxAccountedBytes:Math.max(...xs.map(x=>x.peakAccountedBytes)),
    rebuildRange:[Math.min(...xs.map(x=>x.rebuilds)),Math.max(...xs.map(x=>x.rebuilds))],
    ...(xs[0].feedback?{medianSwitches:median(xs.map(x=>x.feedback.switches)),medianSamples:median(xs.map(x=>x.feedback.samples)),
      selectedPolicies:xs.map(x=>x.selectedPolicy),maxMetadataEntries:Math.max(...xs.map(x=>x.feedback.metadataEntries))}:{}),example:xs[0]});
  reports.push({name:workload.name,requests:workload.trace.length,exactOutputDigest:digest,lru:summary(samples.lru),adaptive:summary(samples.adaptive),auto:summary(samples.auto)});
}
// Control experiment isolates the resource scheduler from all tensor kernels,
// memory allocations and I/O. Strong handles hold each client until completion.
function control(policy,contended){
  const pool=createNativeResourcePool({policy,maxBytes:contended?192:576}),resident=new Set();
  const handles=Array.from({length:9},(_,i)=>pool.register("control",()=>{resident.delete(i);return 0;},{atomic:true,retainHistory:true}));
  const trace=Array.from({length:14},(_,i)=>i%7===0?3+Math.floor(i/7)%6:(i%7-1)%3);
  const iterations=70000;
  const started=performance.now();
  for(let i=0;i<iterations;i++){
    const j=trace[i%trace.length],c=handles[j];c.begin();
    if(!resident.has(j)){c.reserve(64);resident.add(j);}
    c.observe(j<3?40000:1000);c.end();
  }
  const nsPerRequest=(performance.now()-started)*1e6/iterations,stats=pool.stats();
  for(const c of handles)c.close();
  return {nsPerRequest,feedback:stats.feedback};
}
const controls=[];
for(const contended of [false,true]){
  const policies=["lru","adaptive","auto"],samples=Object.fromEntries(policies.map(p=>[p,[]]));
  for(let i=0;i<=rounds;i++)for(const policy of policies.map((_,j)=>policies[(i+j)%policies.length])){
    const result=control(policy,contended);
    if(i)samples[policy].push(result);
  }
  controls.push({contended,medianNsPerRequest:Object.fromEntries(policies.map(p=>[p,median(samples[p].map(s=>s.nsPerRequest))])),
    autoMetadataEntries:Math.max(...samples.auto.map(s=>s.feedback.metadataEntries))});
}
console.log(JSON.stringify({schema:"gs-code/native-resource-retention-benchmark-v1",backend,rounds,maxBytes,plans,reports,controls,
  scope:"Synthetic exact projection requests through actual prepared executors; latency excludes output hashing and initial preparation/warmup. Soft cache capacity, not process RSS or full-model throughput."},null,2));

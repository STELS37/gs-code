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
    peakAccountedBytes:stats.peakAccountedBytes,evictedUtilityNs:stats.evictedUtilityNs-initial.evictedUtilityNs,perShape};
  resources.setBudget(0);return result;
}
const median=xs=>{const sorted=[...xs].sort((a,b)=>a-b),m=sorted.length>>1;return sorted.length%2?sorted[m]:(sorted[m-1]+sorted[m])/2;};
const reports=[];
for(const workload of cases){
  const samples={lru:[],adaptive:[]};let digest;
  for(let i=0;i<=rounds;i++)for(const policy of i%2?["adaptive","lru"]:["lru","adaptive"]){
    const result=measure(policy,workload);digest??=result.digest;assert.equal(result.digest,digest);
    if(i)samples[policy].push(result);
  }
  const summary=xs=>({medianMs:median(xs.map(x=>x.elapsedMs)),medianRebuilds:median(xs.map(x=>x.rebuilds)),
    medianReclaims:median(xs.map(x=>x.reclaims)),maxRetainedBytes:Math.max(...xs.map(x=>x.retainedBytes)),
    maxAccountedBytes:Math.max(...xs.map(x=>x.peakAccountedBytes)),
    rebuildRange:[Math.min(...xs.map(x=>x.rebuilds)),Math.max(...xs.map(x=>x.rebuilds))],
    example:xs[0]});
  reports.push({name:workload.name,requests:workload.trace.length,exactOutputDigest:digest,lru:summary(samples.lru),adaptive:summary(samples.adaptive)});
}
console.log(JSON.stringify({schema:"gs-code/native-resource-retention-benchmark-v1",backend,rounds,maxBytes,plans,reports,
  scope:"Synthetic exact projection requests through actual prepared executors; latency excludes output hashing and initial preparation/warmup. Soft cache capacity, not process RSS or full-model throughput."},null,2));

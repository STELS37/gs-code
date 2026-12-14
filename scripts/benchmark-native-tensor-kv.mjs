// Compare repeated materialized history bindings with a resident paged cache.
// Compilation, input generation and cache prefill are outside decode timing.
import assert from "node:assert/strict";
import {performance} from "node:perf_hooks";
import {compileNativeTensor,runNativeTensor} from "../src/native-tensor.mjs";
import {createNativeTensorKVCache,describeNativeTensorKVCaches,serializeNativeTensorKVResult} from "../src/native-tensor-kv.mjs";
const [prefix=512,steps=128,d=64,pageTokens=64,rounds=5,branches=8]=process.argv.slice(2).map(Number);
if(![prefix,steps,d,pageTokens,rounds,branches].every(n=>Number.isSafeInteger(n)&&n>0))throw new Error("Expected positive integer arguments");
const config={kvHeads:1,keyWidth:d,valueWidth:d,pageTokens};
let seed=0x81a5;
const data=n=>Float32Array.from({length:n},()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return (seed/2**32-.5)*2;});
const k=data((prefix+steps)*d),v=data((prefix+steps)*d),q=data(steps*d),scale=Math.fround(1/Math.sqrt(d));
const models=Array.from({length:steps},(_,i)=>{
  const n=prefix+i+1;
  return compileNativeTensor("input q:f32(1,"+d+");input k:f32("+n+","+d+");input v:f32("+n+","+d+");input s:f32();output y=attention(q,k,v,s);");
});
function dense(){
  let ms=0,historyCopyBytes=0;const outputs=[];
  for(let i=0;i<steps;i++){
    const n=prefix+i+1,start=performance.now();
    const result=runNativeTensor(models[i],{q:q.subarray(i*d,(i+1)*d),k:k.subarray(0,n*d),v:v.subarray(0,n*d),s:[scale]},{fuseAttention:true});
    ms+=performance.now()-start;historyCopyBytes+=n*d*8;
    outputs.push(result.outputs.y.data);
  }
  return {ms,historyCopyBytes,outputs};
}
function resident(){
  const cache=createNativeTensorKVCache(config);
  cache.append(k.subarray(0,prefix*d),v.subarray(0,prefix*d));
  let ms=0;const outputs=[];
  for(let i=0;i<steps;i++){
    const n=prefix+i,start=performance.now();
    cache.append(k.subarray(n*d,(n+1)*d),v.subarray(n*d,(n+1)*d));
    const result=serializeNativeTensorKVResult(cache.attend(q.subarray(i*d,(i+1)*d),{scale,causal:false}));
    ms+=performance.now()-start;outputs.push(result.data);
    assert.equal(result.metrics.denseContextMaterializedBytes,0);
  }
  return {ms,historyCopyBytes:cache.describe().appendedBytes-prefix*d*8,cache:cache.describe(),outputs};
}
const expected=dense(),warm=resident();
assert.deepEqual(warm.outputs,expected.outputs);
const times={dense:[],resident:[]};
let last;
for(let i=0;i<rounds;i++){
  for(const [name,run] of (i%2?[["resident",resident],["dense",dense]]:[["dense",dense],["resident",resident]])){
    const result=run();assert.deepEqual(result.outputs,expected.outputs);
    times[name].push(result.ms);if(name==="resident")last=result;
  }
}
const median=a=>[...a].sort((a,b)=>a-b)[Math.floor(a.length/2)];
const root=createNativeTensorKVCache(config);root.append(k.subarray(0,prefix*d),v.subarray(0,prefix*d));
const forks=Array.from({length:branches},()=>root.fork());
for(let i=0;i<branches;i++)forks[i].append(data(d),data(d));
const group=describeNativeTensorKVCaches([root,...forks]);
console.log(JSON.stringify({scope:"ordered f32, one head, repeated dense bindings vs process-resident pages; logical byte accounting, not RSS; decode only, output serialization included",prefix,steps,width:d,pageTokens,rounds,
  equal:true,outputElements:steps*d,
  dense:{medianMs:median(times.dense),historyCopyBytes:expected.historyCopyBytes},
  resident:{medianMs:median(times.resident),newTokenCopyBytes:last.historyCopyBytes,cache:last.cache},
  copyReduction:expected.historyCopyBytes/last.historyCopyBytes,
  speedup:median(times.dense)/median(times.resident),
  sharedPrefixes:{branches,...group,compression:group.unsharedReservedBytes/group.reservedBytes}},null,2));

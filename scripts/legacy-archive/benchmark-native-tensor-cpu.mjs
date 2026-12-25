// Identical semantic graph and physical schedule, varying only kernel backend.
// Repeated runs are compared exactly with the JS reference outside the timer.
import assert from "node:assert/strict";
import {performance} from "node:perf_hooks";
import {compileNativeTensor,runNativeTensor} from "../src/native-tensor.mjs";
import {tensorBackendCapabilities} from "../src/native-tensor-backend.mjs";
const n=Number(process.argv[2]??256),d=Number(process.argv[3]??64),rounds=Number(process.argv[4]??7);
if(![n,d,rounds].every(x=>Number.isSafeInteger(x)&&x>0))throw new Error("positive dimensions and rounds required");
let seed=0x5eeda;
const data=n=>Float32Array.from({length:n},()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return (seed/4294967296-.5)*2;});
const cases=[
  {name:"matmul",source:`input a:f32(${n},${d});input b:f32(${d},${n});output y=matmul(a,b);`,input:{a:data(n*d),b:data(d*n)},options:{fuseAttention:false}},
  {name:"streaming-causal-attention",source:`input q:f32(${n},${d});input k:f32(${n},${d});input v:f32(${n},${d});input s:f32();input o:f32();output y=causal_attention(q,k,v,s,o);`,input:{q:data(n*d),k:data(n*d),v:data(n*d),s:[Math.fround(1/Math.sqrt(d))],o:[0]},options:{fuseAttention:true}}
];
const caps=tensorBackendCapabilities(),backends=[...caps.supported,"auto"],reports=[];
const median=values=>[...values].sort((a,b)=>a-b)[Math.floor(values.length/2)];
for(const c of cases){
  const model=compileNativeTensor(c.source);
  const run=backend=>runNativeTensor(model,c.input,{...c.options,backend});
  const ref=run("js");
  for(let i=0;i<3;i++)for(const backend of backends)assert.deepEqual(run(backend).outputs,ref.outputs);
  const times=Object.fromEntries(backends.map(b=>[b,[]])),metrics={};
  for(let r=0;r<rounds;r++)for(const backend of (r%2?[...backends].reverse():backends)){
    const start=performance.now(),result=run(backend);times[backend].push(performance.now()-start);
    assert.deepEqual(result.outputs,ref.outputs);metrics[backend]=result.metrics;
  }
  const results=Object.fromEntries(backends.map(b=>[b,{medianMs:median(times[b]),speedup:median(times.js)/median(times[b]),hardware:metrics[b].hardware,peakLiveBytes:metrics[b].peakLiveBytes}]));
  reports.push({name:c.name,semanticHash:model.semanticHash,n,d,rounds,equal:true,results});
}
console.log(JSON.stringify({scope:"same GS semantic graph and schedule, end-to-end CPU wall time including output serialization; not an external BLAS comparison",caps,reports},null,2));

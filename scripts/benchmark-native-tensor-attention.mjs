// A/B comparison on the same canonical graph. Not a comparison to optimized
// external BLAS/FlashAttention implementations. Warmup and alternating order.
import assert from "node:assert/strict";
import {performance} from "node:perf_hooks";
import {compileNativeTensor,runNativeTensor} from "../src/native-tensor.mjs";
const widths=(process.argv[2]??"32,128,512").split(",").map(Number);
const d=Number(process.argv[3]??64),rounds=Number(process.argv[4]??5);
let seed=Number(process.argv[5]??12099);
const initialSeed=seed;
if(![...widths,d,rounds].every(x=>Number.isSafeInteger(x)&&x>0)||!Number.isSafeInteger(seed))throw new Error("expected positive dimensions and rounds, integer seed");
const values=n=>Float32Array.from({length:n},()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return (seed/4294967296-.5)*2;});
const median=xs=>[...xs].sort((a,b)=>a-b)[Math.floor(xs.length/2)];
const modes={baseline:{reuseBuffers:false,fuseAttention:false,backend:"js"},reuse:{fuseAttention:false,backend:"js"},adaptive:{backend:"js"},candidate:{reuseBuffers:true,fuseAttention:true,backend:"js"}};
const reports=[];
for(const n of widths){
  const shape="("+n+","+d+")";
  const source="input q:f32"+shape+";input k:f32"+shape+";input v:f32"+shape+";input scale:f32();input offset:f32();output y=causal_attention(q,k,v,scale,offset);";
  const model=compileNativeTensor(source);
  const input={q:values(n*d),k:values(n*d),v:values(n*d),scale:[Math.fround(1/Math.sqrt(d))],offset:[0]};
  const expected=runNativeTensor(model,input,modes.baseline).outputs;
  for(let i=0;i<3;i++)for(const options of Object.values(modes)){
    const result=runNativeTensor(model,input,options);assert.deepEqual(result.outputs,expected);
  }
  const samples=Object.fromEntries(Object.keys(modes).map(name=>[name,[]])),metrics={};
  for(let r=0;r<rounds;r++){
    const names=Object.keys(modes);if(r%2)names.reverse();
    for(const name of names){
      const start=performance.now(),result=runNativeTensor(model,input,modes[name]);
      samples[name].push(performance.now()-start);
      assert.deepEqual(result.outputs,expected);metrics[name]=result.metrics;
    }
  }
  assert.equal(metrics.candidate.fusedAttention,1);
  const measured=Object.fromEntries(Object.keys(modes).map(name=>[name,{medianMs:median(samples[name]),...metrics[name]}]));
  reports.push({sequence:n,width:d,elements:n*d,mismatches:0,equal:true,semanticHash:model.semanticHash,...measured,
    peakRatio:measured.baseline.peakLiveBytes/measured.candidate.peakLiveBytes,
    allocationRatio:measured.baseline.allocatedBytes/measured.candidate.allocatedBytes,
    latencyRatio:measured.baseline.medianMs/measured.candidate.medianMs});
}
console.log(JSON.stringify({scope:"CPU reference vs GS fused row attention, causal mask; wall time includes output serialization, logical buffers not process RSS",rounds,seed:initialSeed,environment:{node:process.version,arch:process.arch,platform:process.platform},reports},null,2));

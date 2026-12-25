// Compare the same f32 graph using the original and explicitly converted weights.
// A direct packed result must exactly match the corresponding dense decoded
// values. Error versus the original is a different, empirical measurement.
import assert from "node:assert/strict";
import {performance} from "node:perf_hooks";
import {compileNativeTensor,runNativeTensor} from "../src/native-tensor.mjs";
import {packedTensorFormats,packNativeTensorWeights,decodeNativeTensorWeights} from "../src/native-tensor-packed.mjs";
const k=Number(process.argv[2]??1024),n=Number(process.argv[3]??2048),m=Number(process.argv[4]??1),rounds=Number(process.argv[5]??7);
if(![k,n,m,rounds].every(x=>Number.isSafeInteger(x)&&x>0))throw Error("positive dimensions and rounds required");
let seed=0x712ab;
const data=(length,scale)=>Float32Array.from({length},()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return (seed/4294967296-.5)*2*scale;});
const a=data(m*k,1),source=data(k*n,1/Math.sqrt(k));
const model=compileNativeTensor(`input a:f32(${m},${k});input w:f32(${k},${n});output y=matmul(a,w);`);
const input={a,w:source},run=(w,options={})=>runNativeTensor(model,{a,w},options);
const baseline=run(source),denseExpected=baseline.outputs.y.data;
const median=xs=>[...xs].sort((a,b)=>a-b)[Math.floor(xs.length/2)];
function errors(reference,candidate){
  let max=0,sum=0,norm=0;
  for(let i=0;i<reference.length;i++){const delta=candidate[i]-reference[i];max=Math.max(max,Math.abs(delta));sum+=delta*delta;norm+=reference[i]**2;}
  return {maxAbsoluteError:max,rmse:Math.sqrt(sum/reference.length),relativeL2Error:norm?Math.sqrt(sum/norm):0};
}
function measure(fn,expected){
  const r=fn();assert.deepEqual(r.outputs.y.data,expected);
  const times=[];
  for(let i=0;i<rounds;i++){const t=performance.now(),v=fn();times.push(performance.now()-t);assert.deepEqual(v.outputs.y.data,expected);}
  return {medianMs:median(times),metrics:r.metrics};
}
const dense=measure(()=>run(source),denseExpected),formats=[];
for(const format of packedTensorFormats){
  const t=performance.now(),w=packNativeTensorWeights(source,{shape:[k,n],format,...(format.startsWith("int")?{groupSize:64}:{})}),packMs=performance.now()-t;
  const unpacked=decodeNativeTensorWeights(w),reference=run(unpacked,{backend:"js",reuseBuffers:false}),expected=reference.outputs.y.data;
  const direct=measure(()=>run(w),expected);
  assert.equal(direct.metrics.packedWeights.materializedInputs,0);
  assert.equal(direct.metrics.packedWeights.directInputs,1);
  const materialized=measure(()=>run(w,{directPackedWeights:false}),expected);
  formats.push({format,storageBytes:w.storageBytes,denseWeightBytes:w.denseBytes,compression:w.denseBytes/w.storageBytes,packMs,weightError:w.calibration,
    outputError:errors(denseExpected,expected),equalToDecoded:true,
    directMs:direct.medianMs,materializedMs:materialized.medianMs,
    directPeakWorkingSetBytes:direct.metrics.packedWeights.peakWorkingSetBytes,materializedPeakWorkingSetBytes:materialized.metrics.packedWeights.peakWorkingSetBytes,
    directOwnedBytes:direct.metrics.peakLiveBytes,backend:direct.metrics.hardware});
}
console.log(JSON.stringify({scope:"synthetic matrix projection, finite random weights; empirical output errors, same decoded f32 arithmetic; logical buffer accounting, not RSS or real-model quality",dimensions:{m,k,n},rounds,
  dense:{medianMs:dense.medianMs,weightBytes:source.byteLength,ownedPeakBytes:dense.metrics.peakLiveBytes,hardware:dense.metrics.hardware},formats},null,2));

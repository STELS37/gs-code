// Real-weight incremental recurrence benchmark. Synthetic hidden rows are
// independent of a tokenizer or other hybrid model components.
import assert from "node:assert/strict";
import {performance} from "node:perf_hooks";
import {nativeResources} from "../src/native-resources.mjs";
import {openNativeGGUFQwen4} from "../src/native-tensor-qwen4.mjs";
const [path,rowsText="3",roundsText="5",capacityText=String(64*1024*1024),backend="auto",...flags]=process.argv.slice(2);
const rows=Number(rowsText),rounds=Number(roundsText),capacityBytes=Number(capacityText);
if(!path||![rows,rounds,capacityBytes].every(Number.isSafeInteger)||rows<2||rounds<1||capacityBytes<0||flags.some(x=>x!=="--verify-all"))
  throw Error("Usage: <qwen4.gguf> <rows>=2+ <rounds> <cache bytes> [backend] [--verify-all]");
nativeResources.setBudget(nativeResources.budget()+capacityBytes);
const model=openNativeGGUFQwen4(path,{capacityBytes});
try{
  const d=model.describe(),h=d.hiddenSize,first=d.recurrent.layers[0],x=Float32Array.from({length:rows*h},(_,i)=>Math.fround(Math.sin((i%h)*.03+Math.floor(i/h)*.11)*.3));
  const run=(layer,backend,split=false)=>{
    const session=model.recurrentSession(layer),start=performance.now();let data,metrics;
    if(split){
      data=new Float32Array(x.length);
      for(let i=0;i<rows;i++){const r=session.step(x.subarray(i*h,(i+1)*h),{backend});data.set(r.data,i*h);metrics=r.metrics;}
    }else{const r=session.step(x,{backend});data=r.data;metrics=r.metrics;}
    const ms=performance.now()-start;
    return {session,data,metrics,ms};
  };
  const equal=(a,b)=>{
    assert.deepEqual(a.data,b.data);
    const s=a.session.exportState(),t=b.session.exportState();
    assert.deepEqual(s.matrix,t.matrix);assert.deepEqual(s.history,t.history);assert.equal(s.length,t.length);
  };
  const cold=run(first,backend),reference=run(first,"js"),split=run(first,backend,true);
  equal(cold,reference);equal(cold,split);
  const warm=[],scalar=[];
  for(let i=0;i<rounds;i++)for(const mode of i%2?[false,true]:[true,false]){
    const r=run(first,mode?backend:"js");equal(r,reference);(mode?warm:scalar).push(r.ms);
  }
  const session=model.recurrentSession(first),prefix=x.subarray(0,h);session.step(prefix,{backend});
  const checkpoint=session.fork(),shared=model.describeRecurrentSessions([session,checkpoint]),t=performance.now(),continued=session.step(x.subarray(h,2*h),{backend}),decodeMs=performance.now()-t;
  const alternative=checkpoint.fork();assert.deepEqual(continued.data,alternative.step(x.subarray(h,2*h),{backend}).data);
  session.restore(checkpoint);assert.deepEqual(session.step(x.subarray(h,2*h),{backend}).data,continued.data);
  const median=xs=>{const a=[...xs].sort((a,b)=>a-b),i=Math.floor(a.length/2);return a.length%2?a[i]:(a[i-1]+a[i])/2;};
  const concise=m=>{const {projection,outputProjection,...metrics}=m;return metrics;};
  let sweep;
  if(flags.includes("--verify-all")){
    model.clear();let comparedOutputs=0,comparedMatrixValues=0,comparedHistoryValues=0,primaryReadBytes=0,referenceReadBytes=0;
    const start=performance.now();
    for(const layer of d.recurrent.layers){
      const a=run(layer,backend),b=run(layer,"js");equal(a,b);
      comparedOutputs+=a.data.length;comparedMatrixValues+=d.recurrent.config.stateSize;comparedHistoryValues+=d.recurrent.config.historySize;
      primaryReadBytes+=a.metrics.placement.readBytes;referenceReadBytes+=b.metrics.placement.readBytes;
    }
    sweep={layers:d.recurrent.layers.length,comparedOutputs,comparedMatrixValues,comparedHistoryValues,primaryReadBytes,referenceReadBytes,ms:performance.now()-start};
  }
  console.log(JSON.stringify({scope:"Original Qwen4 weights, independent recurrent layers on synthetic hidden rows, not end-to-end generation",
    config:d.recurrent.config,recurrentLayers:d.recurrent.layers.length,totalStateBytes:d.recurrent.totalStateBytes,rows,rounds,
    cold:{ms:cold.ms,metrics:concise(cold.metrics)},warm:{medianMs:median(warm),trials:warm},reference:{medianMs:median(scalar),trials:scalar},
    split:{ms:split.ms,exact:true},decode:{ms:decodeMs,metrics:concise(continued.metrics)},shared,allExact:true,
    comparedPerLayer:{outputValues:rows*h,matrixValues:d.recurrent.config.stateSize,historyValues:d.recurrent.config.historySize},...(sweep?{sweep}:{}),
    cache:model.describe().cache},null,2));
}finally{model.close();}

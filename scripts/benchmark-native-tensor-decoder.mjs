// Compare resident incremental decode against complete causal replay using
// the same compiled model, weights, arithmetic and CPU backend. This is not
// a benchmark of a pretrained language model or external inference engine.
import assert from "node:assert/strict";
import {performance} from "node:perf_hooks";
import {compileNativeTensorDecoder,nativeTensorDecoderParameterShapes,createNativeTensorDecoderSession,describeNativeTensorDecoderSessions} from "../src/native-tensor-decoder.mjs";
const [prefix=128,steps=16,hiddenSize=128,layerCount=2,rounds=5,branches=8]=process.argv.slice(2).map(Number);
if(![prefix,steps,hiddenSize,layerCount,rounds,branches].every(n=>Number.isSafeInteger(n)&&n>0)||hiddenSize%8)throw Error("positive dimensions and hidden size divisible by eight required");
const config={hiddenSize,queryHeads:4,kvHeads:2,headWidth:hiddenSize/4,intermediateSize:hiddenSize*2,pageTokens:32};
let seed=0x5eeb19;
const values=(n,scale=1)=>Float32Array.from({length:n},()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return (seed/2**32-.5)*2*scale;});
const shapes=nativeTensorDecoderParameterShapes(config);
const layers=Array.from({length:layerCount},()=>Object.fromEntries(Object.entries(shapes).map(([name,shape])=>{
  const n=shape.reduce((a,b)=>a*b,1);
  return [name,name.endsWith("Norm")?Float32Array.from(values(n,.1),x=>1+x):values(n,.2/Math.sqrt(shape[0]))];
})));
const model=compileNativeTensorDecoder({config,layers}),x=values((prefix+steps)*hiddenSize),backend="auto";
const totals=()=>({evaluatedLayerRows:0,qkvScalarProducts:0,postScalarProducts:0,scoreProducts:0,valueProducts:0,parameterCopyBytes:0});
function accumulate(t,m){for(const k of Object.keys(t))t[k]+=m[k];}
function run(incremental){
  const session=incremental?createNativeTensorDecoderSession(model):undefined;
  if(session)session.step(x.subarray(0,prefix*hiddenSize),{backend});
  const outputs=[],counts=totals(),start=performance.now();
  for(let i=0;i<steps;i++){
    const end=(prefix+i+1)*hiddenSize;
    const target=session??createNativeTensorDecoderSession(model);
    const result=target.step(x.subarray(incremental?end-hiddenSize:0,end),{backend});
    outputs.push(...result.data.subarray(result.data.length-hiddenSize));accumulate(counts,result.metrics);
  }
  return {ms:performance.now()-start,counts,outputs};
}
const warmA=run(false),warmB=run(true);assert.deepEqual(warmA.outputs,warmB.outputs);
const baseline=[],candidate=[];
for(let i=0;i<rounds;i++){
  let a,b;if(i%2){b=run(true);a=run(false);}else{a=run(false);b=run(true);}
  assert.deepEqual(a.outputs,b.outputs);assert.deepEqual(a.outputs,warmA.outputs);
  baseline.push(a);candidate.push(b);
}
const median=xs=>[...xs].sort((a,b)=>a-b)[Math.floor(xs.length/2)];
const a=median(baseline.map(r=>r.ms)),b=median(candidate.map(r=>r.ms));
const root=createNativeTensorDecoderSession(model);root.step(x.subarray(0,prefix*hiddenSize),{backend});
const forks=Array.from({length:branches},()=>root.fork());
for(const fork of forks)fork.step(values(hiddenSize),{backend});
console.log(JSON.stringify({scope:"synthetic multi-layer Transformer hidden-state decoder; same resident weights and arithmetic, prefill excluded from incremental timing, full-prefix recomputation included in baseline; not language-model tokens/s or RSS",
  config,prefix,steps,layerCount,rounds,exactOutputs:steps*hiddenSize,equal:true,parameterBytes:model.parameterBytes,
  baseline:{medianMs:a,...baseline[0].counts},incremental:{medianMs:b,...candidate[0].counts},speedup:a/b,
  projectionReduction:baseline[0].counts.qkvScalarProducts/candidate[0].counts.qkvScalarProducts,
  branchSharing:describeNativeTensorDecoderSessions([root,...forks])},null,2));

// Explicit local placement qualification on a dense graph, not a GPU
// simulation. Compare the same real WASM kernels with mapped and copied
// intermediates, then compare the calibrated route with established plans.
import assert from "node:assert/strict";
import {performance} from "node:perf_hooks";
import {compileNativeTensor,runNativeTensor,prepareNativeTensorExecution,prepareNativeTensorLocalPlacement,
  calibrateNativeTensorLocalPlacement} from "../src/native-tensor.mjs";
import {tensorBackendCapabilities} from "../src/native-tensor-backend.mjs";

const rows=Number(process.argv[2]??1024),width=Number(process.argv[3]??64),rounds=Number(process.argv[4]??20);
if(![rows,width,rounds].every(x=>Number.isSafeInteger(x)&&x>0)||rounds<3)throw Error("Usage: [rows] [width] [rounds >= 3]");
const caps=tensorBackendCapabilities(),wasm=caps.supported.includes("wasm-simd");
if(!wasm)throw Error("WASM SIMD unavailable");
const model=compileNativeTensor("input x:f32("+rows+","+width+");input w:f32("+width+","+width+");input v:f32("+width+","+width+");let a=matmul(x,w);let b=relu(a);let c=matmul(b,v);output y=relu(c);"),
  bindings=seed=>Object.fromEntries(model.inputs.map((n,j)=>[n.name,Float32Array.from({length:n.shape.reduce((a,b)=>a*b,1)},(_,i)=>Math.fround(Math.sin(i*.17+seed+j)*.125))])),
  links=[{from:"host",to:"linear",latencyNs:0,nsPerByte:1},{from:"linear",to:"host",latencyNs:0,nsPerByte:1}],
  bits=a=>Buffer.from(a.buffer,a.byteOffset,a.byteLength),
  median=xs=>xs.slice().sort((a,b)=>a-b)[Math.floor(xs.length/2)],
  timed=fn=>{const start=performance.now(),value=fn();return {value,ms:performance.now()-start};};
function costs(mapped){
  let relu=0;
  return Object.fromEntries(model.graph.nodes.flatMap((n,id)=>{
    if(n.op==="tensor-input")return [];
    const engine=n.op==="matmul"?"wasm-simd":++relu===1&&mapped?"js@linear":"js";
    return [[id,[{engine,computeNs:1}]]];
  }));
}
const calibration=timed(()=>calibrateNativeTensorLocalPlacement(model,bindings(1),{samples:7,resources:false})),
  preparations={
    measured:timed(()=>prepareNativeTensorLocalPlacement(model,{profile:calibration.value,resources:false})),
    mapped:timed(()=>prepareNativeTensorLocalPlacement(model,{kernelCosts:costs(true),links,resources:false})),
    separated:timed(()=>prepareNativeTensorLocalPlacement(model,{kernelCosts:costs(false),links,resources:false})),
    ordinary:timed(()=>prepareNativeTensorExecution(model,{}, {backend:"auto",resources:false})),
    hybrid:timed(()=>prepareNativeTensorExecution(model,{}, {backend:caps.supported.includes("wasm-hybrid")?"wasm-hybrid":"wasm-simd",resources:false}))
  },
  names=Object.keys(preparations),records=Object.fromEntries(names.map(n=>[n,[]]));
let checkedValues=0;
function runCase(seed,record){
  const input=bindings(seed),reference=runNativeTensor(model,input,{backend:"js",reuseBuffers:false,outputFormat:"f32"});
  const order=names.map((_,i)=>names[(i+seed)%names.length]);
  for(const name of order){
    const trial=timed(()=>preparations[name].value.run(input,{outputFormat:"f32"})),r=trial.value;
    assert.ok(bits(r.outputs.y.data).equals(bits(reference.outputs.y.data)),name+" seed "+seed);
    checkedValues+=r.outputs.y.data.length;
    if(record)records[name].push({wallMs:trial.ms,metrics:r.metrics});
  }
}
runCase(2,false);runCase(3,false);
for(let i=0;i<rounds;i++)runCase(i+100,true);
const summary=Object.fromEntries(names.map(n=>{
  const samples=records[n],m=samples[0].metrics,p=m.devicePlacement,plan=p?preparations[n].value.describe():null;
  return [n,{prepareMs:preparations[n].ms,medianMs:median(samples.map(s=>s.wallMs)),
    ...(p?{transferBytes:p.transferBytes,arenaBytes:p.arenaBytes,workspaceBytes:p.workspaceBytes,
      actions:plan.actions.map(a=>a.engine),estimatedNs:plan.estimatedNs,placementHash:p.placementHash}:
      {backend:m.hardware.backend,peakLiveBytes:m.peakLiveBytes,prepared:m.prepared})}];
}));
assert.equal(summary.separated.transferBytes-summary.mapped.transferBytes,rows*width*4);
console.log(JSON.stringify({rows,width,rounds,checkedValues,calibrationMs:calibration.ms,
  calibrationCheckedValues:calibration.value.checkedValues,measuredKernels:calibration.value.measuredKernels,
  profileIdentity:calibration.value.identity,summary,
  scope:"Actual local dense host and WASM execution. Independent held-out input values, raw FP32 parity, rotated whole-run order; no GPU, network, or physical RSS inference. Forced route comparison isolates an intermediate transfer; measured route compared with existing prepared optimizers. Preparation and calibration reported separately."},null,2));

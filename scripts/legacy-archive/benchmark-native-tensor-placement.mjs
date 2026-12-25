// Compare actual steady-state parameter placement in independent processes:
// node --expose-gc scripts/benchmark-native-tensor-placement.mjs 1048576 auto
// node --expose-gc scripts/benchmark-native-tensor-placement.mjs 1048576 replicated
import assert from "node:assert/strict";
import {compileNativeTensor,createNativeTensorParameter,acquireNativeTensorWasmResidency,planNativeTensorWasmResidency,prepareNativeTensorExecution,describeNativeTensorParameterStorage,runNativeTensor} from "../src/native-tensor.mjs";
import {tensorBackendCapabilities} from "../src/native-tensor-backend.mjs";
const rows=Number(process.argv[2]??1048576),storage=process.argv[3]??"auto",width=4;
if(!Number.isSafeInteger(rows)||rows<1||rows>2**24||!["auto","replicated"].includes(storage))throw Error("Usage: [rows] [auto|replicated]");
if(!global.gc)throw Error("Run with node --expose-gc to measure released ArrayBuffers");
const caps=tensorBackendCapabilities();
if(!caps.portable.available)throw Error("WASM SIMD unavailable");
const collect=()=>{for(let i=0;i<4;i++)global.gc();return process.memoryUsage();};
const graph=compileNativeTensor(`input w:f32(${rows},${width});input i:f32(1);output y=gather_rows(w,i);`);
const baseline=collect();
const w=(()=>{
  const source=new Float32Array(rows*width);
  source.set([1,2,3,4],source.length-width);
  return createNativeTensorParameter([rows,width],source);
})();
const cpu=prepareNativeTensorExecution(graph,{w},{backend:"js"}),inputs={i:[rows-1]};
const reference=cpu.run(inputs).outputs;
const original=describeNativeTensorParameterStorage([w]),host=collect();
const plan=planNativeTensorWasmResidency([w],{storage});
const started=performance.now(),{residency:pool,placement}=acquireNativeTensorWasmResidency([w],{storage}),placementMs=performance.now()-started;
assert.deepEqual(placement,plan);
const placed=describeNativeTensorParameterStorage([w]),after=collect();
const wasm=prepareNativeTensorExecution(graph,{w},{backend:"wasm-simd",wasmResidency:pool});
assert.deepEqual(cpu.run(inputs).outputs,reference);
assert.deepEqual(wasm.run(inputs).outputs,reference);
for(const backend of caps.supported)if(backend!=="wasm-simd"){
  assert.deepEqual(runNativeTensor(graph,{w,...inputs},{backend,outputFormat:"f32"}).outputs,reference);
}
const residency=pool.describe(),physicalPayloadBytes=placed.canonicalPayloadBytes+residency.replicaParameterBytes;
console.log(JSON.stringify({schema:"gs-code/native-tensor-placement-benchmark-v1",requestedStorage:storage,rows,width,
  original,placed,residency,placement,physicalPayloadBytes,placementMs,
  arrayBuffers:{baseline:baseline.arrayBuffers,host:host.arrayBuffers,placed:after.arrayBuffers,released:host.arrayBuffers-after.arrayBuffers},
  external:{baseline:baseline.external,host:host.external,placed:after.external},
  verified:Array.from(reference.y.data),backends:caps.supported,
  scope:"Immutable payload and V8 ArrayBuffer/external counters after forced GC; WASM linear memory is reported separately. Not process RSS, not a GPU transfer benchmark."},null,2));

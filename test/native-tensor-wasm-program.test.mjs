import test from "node:test";
import assert from "node:assert/strict";
import {compileNativeTensor,createNativeTensorParameter,prepareNativeTensorExecution,runNativeTensor} from "../src/native-tensor.mjs";
import {nativeTensorSimdCapability} from "../src/native-tensor-backend.mjs";
import {packNativeTensorWeights} from "../src/native-tensor-packed.mjs";
const skip=!nativeTensorSimdCapability().available,backend="wasm-simd";
const f=Math.fround;
let seed=0x325af;
const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed;};
function runBoth(model,parameters,bindings,options={}){
  const compiled=prepareNativeTensorExecution(model,parameters,{backend,outputFormat:"json",...options});
  const host=prepareNativeTensorExecution(model,parameters,{backend,outputFormat:"json",...options,compileWasm:false});
  const a=compiled.run(bindings),b=host.run(bindings);
  assert.deepEqual(a.outputs,b.outputs);
  assert.deepEqual(a.metrics.hardware.dispatch,b.metrics.hardware.dispatch);
  assert.equal(a.metrics.matmulScalarProducts,b.metrics.matmulScalarProducts);
  assert.equal(a.metrics.allocatedBytes,b.metrics.allocatedBytes);
  assert.equal(a.metrics.prepared.layoutHash,b.metrics.prepared.layoutHash);
  assert.equal(b.metrics.prepared.wasmProgram,undefined);
  return {compiled,host,result:a,program:a.metrics.prepared.wasmProgram};
}
test("generated SIMD pointwise loops match ordered FP32 for vector tails, scalar broadcast and nontrivial broadcast",{skip},()=>{
  const model=compileNativeTensor("input x:f32(3,7);input y:f32(1,7);input z:f32(3,1);input a:f32();output r=relu(x);output b=add(x,a);output c=sub(a,x);output d=mul(x,x);output e=div(x,a);output broadcast=mul(add(x,y),z);");
  const exceptional=[0,-0,Infinity,-Infinity,NaN,2**-149,-(2**-149),3.4028234663852886e38,-3.4028234663852886e38];
  for(let trial=0;trial<20;trial++){
    const x=Array.from({length:21},(_,i)=>i<exceptional.length?exceptional[i]:f((random()/2**32-.5)*200)),y=x.slice(0,7),z=x.slice(8,11),a=[trial%2?-0:.25];
    const {program,result}=runBoth(model,{}, {x,y,z,a});
    assert.ok(program.nativeOperations>=7);assert.equal(program.hostOperations,0);
    assert.ok(program.simdElementwiseElements>=20*5);
    assert.ok(program.scalarElementwiseElements>=21*2);
    const reference=runNativeTensor(model,{x,y,z,a},{backend:"js"});
    assert.deepEqual(result.outputs,reference.outputs);
  }
});
test("native generated reductions, normalization, RoPE and exact host exponentials",{skip},()=>{
  const model=compileNativeTensor("input x:f32(3,8);input w:f32(4);input e:f32();input cos:f32(3,2);input sin:f32(3,2);let n=rmsnorm_heads(x,w,e);let q=rotary(n,cos,sin);let k=rotary_interleaved(n,cos,sin);output t=transpose(q);output s=sum(q);output p=softmax(k);output a=silu(k);");
  const w=createNativeTensorParameter([4],[1,.5,2,-1]),cos=Array.from({length:6},(_,i)=>f(Math.cos(i))),sin=Array.from({length:6},(_,i)=>f(Math.sin(i)));
  for(const exceptional of [false,true]){
    const x=Array.from({length:24},()=>f((random()/2**32-.5)*10));if(exceptional){x[0]=NaN;x[11]=Infinity;x[23]=-0;}
    const inputs={x,e:[1e-5],cos,sin};
    const {compiled,host,result,program}=runBoth(model,{w},inputs);
    assert.equal(program.hostOperations,0);assert.equal(program.hostExpCalls,48);
    assert.equal(program.nativeOperations,7);
    assert.deepEqual(result.outputs,runNativeTensor(model,{...inputs,w},{backend:"js"}).outputs);
    for(const e of [[0],[-1],[Infinity],[NaN]]){
      assert.throws(()=>compiled.run({...inputs,e}),/epsilon/);
      assert.throws(()=>host.run({...inputs,e}),/epsilon/);
    }
    assert.deepEqual(compiled.run(inputs).outputs,result.outputs);
  }
});
test("mixed native and host operations preserve compact weights, late inputs and output demand",{skip},()=>{
  const model=compileNativeTensor("input x:f32(2,5);input w:f32(5,7);input z:f32(2,7);input offset:f32();let projected=matmul(x,w);let b=relu(add(projected,z));output y=causal_mask(b,offset);output a=projected;");
  const w=packNativeTensorWeights(Array.from({length:35},()=>f((random()/2**32-.5)*3)),{shape:[5,7],format:"int4",groupSize:8});
  const inputs={x:Array.from({length:10},(_,i)=>i/4),z:Array.from({length:14},(_,i)=>i-7),offset:[1]};
  const {compiled,program,result}=runBoth(model,{w},inputs);
  assert.equal(program.hostOperations,2);assert.equal(program.nativeOperations,2);
  assert.equal(result.metrics.packedWeights.directInputs,1);
  assert.throws(()=>compiled.run({...inputs,offset:[1.5]}),/offset/);
  assert.deepEqual(compiled.run(inputs).outputs,result.outputs);
  const demand=runBoth(model,{w},{x:inputs.x},{outputs:["a"]});
  assert.equal(demand.program,undefined);assert.deepEqual(demand.result.outputs.a,result.outputs.a);
});
test("large physical offsets, shared modules and tied row-layout projection",{skip},()=>{
  const model=compileNativeTensor("input x:f32(2,65);input w:f32(100,65);input z:f32(2,100);output y=add(matmul_rows(x,w),z);");
  const x=Array.from({length:130},(_,i)=>f(Math.sin(i))),z=Array.from({length:200},(_,i)=>f(Math.cos(i)));
  const params1={w:createNativeTensorParameter([100,65],Array.from({length:6500},(_,i)=>f(Math.sin(i))))},
    params2={w:createNativeTensorParameter([100,65],Array.from({length:6500},(_,i)=>f(Math.cos(i))))};
  const a=runBoth(model,params1,{x,z}),b=runBoth(model,params2,{x,z});
  assert.equal(a.program.moduleHash,b.program.moduleHash);assert.equal(a.program.scoreCalls,2);
  assert.equal(a.program.hostOperations,0);assert.ok(a.compiled.describe().arenaBytes>26000);
  assert.notDeepEqual(a.result.outputs,b.result.outputs);
  assert.deepEqual(a.compiled.run({x,z}).outputs,a.result.outputs);
});

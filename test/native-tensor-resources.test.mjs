import test from "node:test";
import assert from "node:assert/strict";
import {createNativeResourcePool,nativeResources} from "../src/native-resources.mjs";
import {compileNativeTensor,createNativeTensorParameter,prepareNativeTensorExecution,describeNativeTensorPreparedExecutions,createNativeTensorWasmResidency,describeNativeTensorParameterStorage} from "../src/native-tensor.mjs";
import {createNativeTensorMemo} from "../src/native-tensor-decoder.mjs";
import {tensorBackendCapabilities} from "../src/native-tensor-backend.mjs";
import {compileNativeLanguageModel,createNativeLanguageModelSession,describeNativeLanguageModelParameterStorage} from "../src/native-language-model.mjs";
import {nativeTensorDecoderParameterShapes} from "../src/native-tensor-decoder.mjs";
const caps=tensorBackendCapabilities();
const f=Math.fround,values=n=>Float32Array.from({length:n},(_,i)=>f(Math.sin(i)*.25));
test("standalone tensor arenas share one pool reservation and reconstruct evicted CPU and WASM instances",()=>{
  const model=compileNativeTensor("input x:f32(4,16);input w:f32(16,32);output y=relu(matmul(x,w));");
  const w=createNativeTensorParameter([16,32],values(512)),other=createNativeTensorParameter([16,32],values(512).map(x=>-x)),x=values(64);
  for(const backend of caps.supported){
    const pool=createNativeResourcePool({maxBytes:1024*1024}),opts={backend,resources:pool};
    const a=prepareNativeTensorExecution(model,{w},opts),b=prepareNativeTensorExecution(model,{w:other},opts);
    const result=a.run({x}),expected=b.run({x}),before=a.describe(),account=pool.stats();
    assert.equal(account.kinds["tensor-prepared-arena"].clients,1);
    assert.equal(account.estimatedBytes,before.reservedArenaBytes);
    assert.equal(describeNativeTensorPreparedExecutions([a,b]).residentArenaBytes,account.estimatedBytes);
    pool.setBudget(0);
    assert.equal(pool.stats().estimatedBytes,0);
    assert.equal(a.describe().workspace.resident,false);
    assert.equal(a.describe().workspace.residentBytes,0);
    assert.equal(describeNativeTensorPreparedExecutions([a,b]).residentArenaBytes,0);
    assert.equal(a.describe().layoutEvidence.layoutHash,before.layoutEvidence.layoutHash);
    assert.deepEqual(a.run({x}).outputs,result.outputs);
    assert.deepEqual(b.run({x}).outputs,expected.outputs);
    assert.equal(a.describe().workspace.builds,before.workspace.builds+2);
    assert.equal(a.describe().workspace.reclaims,before.workspace.reclaims+3);
    assert.equal(pool.stats().estimatedBytes,0);
    assert.equal(a.describe().workspace.compiledModules,before.workspace.compiledModules);
    if(backend==="wasm-simd")assert.equal(a.describe().wasmProgram.moduleHash,before.wasmProgram.moduleHash);
    assert.equal(describeNativeTensorParameterStorage([w,other]).canonicalPayloadBytes,4096);
    pool.setBudget(1024*1024);a.run({x});
    assert.equal(a.describe().workspace.resident,true);
  }
});
test("active arena remains pinned through reentrant resource pressure, including failed input validation",()=>{
  for(const backend of caps.supported){
    const pool=createNativeResourcePool({maxBytes:1024*1024});
    const model=compileNativeTensor("input x:f32(16);output y=relu(x);"),a=prepareNativeTensorExecution(model,{}, {backend,resources:pool});
    const expected=a.run({x:values(16)}).outputs;
    const b=prepareNativeTensorExecution("input x:f32(32);output y=relu(x);",{},{backend,resources:pool});
    const result=a.run({get x(){
      const pressure=pool.setBudget(0);
      assert.equal(pressure.pinnedBytes,a.describe().reservedArenaBytes);
      assert.equal(a.describe().workspace.resident,true);
      assert.equal(b.describe().workspace.resident,false);
      assert.throws(()=>a.run({x:values(16)}),/reentrant/);
      return values(16);
    }});
    assert.deepEqual(result.outputs,expected);assert.equal(pool.stats().estimatedBytes,0);
    assert.throws(()=>a.run({get x(){throw Error("input failure");}}),/input failure/);
    assert.equal(pool.stats().pinnedBytes,0);assert.equal(pool.stats().estimatedBytes,0);
    assert.deepEqual(a.run({x:values(16)}).outputs,expected);
  }
});
test("resource pressure reclaims standalone scratch without moving primary WASM weights", {skip:!caps.portable.available},()=>{
  const pool=createNativeResourcePool({maxBytes:0}),w=createNativeTensorParameter([16,16],values(256)),region=createNativeTensorWasmResidency([w]);
  const model=compileNativeTensor("input x:f32(1,16);input w:f32(16,16);output y=matmul(x,w);");
  const host=prepareNativeTensorExecution(model,{w},{backend:"js",resources:pool}),device=prepareNativeTensorExecution(model,{w},{backend:"wasm-simd",wasmResidency:region,resources:pool});
  const input={x:values(16)},expected=host.run(input).outputs;
  const before=region.describe();
  assert.deepEqual(device.run(input).outputs,expected);
  assert.equal(device.describe().workspace.resident,true);
  assert.equal(host.describe().workspace.resident,false);
  assert.equal(pool.stats().estimatedBytes,0);assert.deepEqual(region.describe(),before);
  assert.equal(describeNativeTensorParameterStorage([w]).hostDenseBytes,0);
  assert.deepEqual(host.run(input).outputs,expected);
});
test("memo and workspaces compete for the same reconstructible cache budget",()=>{
  const pool=createNativeResourcePool({maxBytes:1024*1024}),memo=createNativeTensorMemo({resources:pool,maxBytes:65536}),
    w=createNativeTensorParameter([16,32],values(512));
  const a=prepareNativeTensorExecution("input x:f32(4,16);input w:f32(16,32);output y=matmul(x,w);",{w},{backend:"js",resources:pool});
  const input={x:values(64)},first=a.run(input,{memo}),second=a.run(input,{memo});
  assert.deepEqual(second.outputs,first.outputs);assert.ok(second.metrics.memo.hits>0);
  assert.ok(pool.stats().kinds["tensor-computation-memo"].estimatedBytes>0);
  pool.setBudget(0);
  assert.equal(pool.stats().estimatedBytes,0);assert.equal(a.describe().workspace.resident,false);
  assert.deepEqual(a.run(input,{memo}).outputs,first.outputs);
  assert.equal(pool.stats().estimatedBytes,0);memo.close();
});
test("scoped model admission reclaims unrelated disposable clients without changing configured pool budget or KV state",()=>{
  const config={hiddenSize:8,intermediateSize:16,queryHeads:2,kvHeads:1,headWidth:4,pageTokens:4,vocabSize:32,maxSequenceLength:24};
  const layers=Array.from({length:2},()=>Object.fromEntries(Object.entries(nativeTensorDecoderParameterShapes(config)).map(([name,shape])=>[name,values(shape.reduce((a,b)=>a*b,1))])));
  const model=compileNativeLanguageModel({config,layers,embedding:values(config.vocabSize*config.hiddenSize),finalNorm:new Float32Array(config.hiddenSize).fill(1)});
  const a=createNativeLanguageModelSession(model),b=createNativeLanguageModelSession(model),initial=[1,4,6],next=[7];
  const expected=b.step(initial,{backend:"js"});b.step(next,{backend:"js"});
  const before=nativeResources.stats(),disposable=nativeResources.register("test-unrelated",()=>0);
  try{
    disposable.update(1024*1024);
    const plan=a.plan({tokens:initial.length,backend:"js"}).selected;
    const budget=plan.peakBytes,weights=describeNativeLanguageModelParameterStorage(model);
    const result=a.step(initial,{backend:"js",memoryBudgetBytes:budget});
    assert.deepEqual(result.data,expected.data);
    assert.equal(nativeResources.stats().maxBytes,before.maxBytes);
    assert.ok(result.metrics.resourcePressure.reclaimedBytes>=1024*1024);
    assert.ok(result.metrics.resourcePressure.afterBytes<=result.metrics.resourcePressure.cacheBudgetBytes);
    assert.equal(nativeResources.stats().kinds["test-unrelated"].estimatedBytes,0);
    assert.deepEqual(describeNativeLanguageModelParameterStorage(model),weights);
    assert.deepEqual(a.step(next,{backend:"js"}).data,createNativeLanguageModelSession(model).step([...initial,...next],{backend:"js"}).data);
    assert.equal(a.describe().length,4);
    const pinned=nativeResources.register("test-pinned",()=>0);
    pinned.begin();pinned.update(4096);
    try{
      const request=a.plan({tokens:1,backend:"js"}).selected;
      assert.equal(request.resources.pinnedBytes,4096);
      assert.throws(()=>a.step([8],{backend:"js",memoryBudgetBytes:request.peakBytes-1}),e=>e.code==="GS_MODEL_MEMORY_BUDGET");
      assert.equal(a.describe().length,4);
    }finally{pinned.end();pinned.close();}
  }finally{disposable.close();}
});

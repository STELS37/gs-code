import test from "node:test";
import assert from "node:assert/strict";
import {compileNativeTensor,createNativeTensorParameter,createNativeTensorWasmResidency,acquireNativeTensorWasmResidency,planNativeTensorWasmResidency,prepareNativeTensorExecution,describeNativeTensorPreparedExecutions,describeNativeTensorParameterStorage,runNativeTensor} from "../src/native-tensor.mjs";
import {nativeTensorSimdCapability} from "../src/native-tensor-simd.mjs";
import {tensorBackendCapabilities,isTensorLinearBackend} from "../src/native-tensor-backend.mjs";
import {packNativeTensorWeights} from "../src/native-tensor-packed.mjs";
import {compileNativeTensorDecoder,nativeTensorDecoderParameterShapes,createNativeTensorDecoderSession} from "../src/native-tensor-decoder.mjs";
import {compileNativeLanguageModel,createNativeLanguageModelSession,describeNativeLanguageModelSessions,describeNativeLanguageModelParameterStorage,generateNativeLanguageTokens} from "../src/native-language-model.mjs";
const skip=!nativeTensorSimdCapability().available,backend="wasm-simd",resident={backend,execution:"prepared-resident"},normal={backend,execution:"prepared"};
const f=Math.fround;
test("content-addressed WASM parameters relocate one compiled graph without per-call copies",{skip},()=>{
  const model=compileNativeTensor("input a:f32(1,2);input w:f32(2,2);output y=relu(matmul(a,w));output original=w;");
  const p=createNativeTensorParameter([2,2],[1,2,3,4]),same=createNativeTensorParameter([2,2],[1,2,3,4]),q=createNativeTensorParameter([2,2],[-2,3,1,-1]);
  const pool=createNativeTensorWasmResidency([q,p,same]),opts={backend,wasmResidency:pool};
  assert.deepEqual(pool.describe(),createNativeTensorWasmResidency([p,q]).describe());
  assert.equal(pool.describe().deviceParameterBytes,32);
  assert.equal(pool.describe().uniqueParameters,2);
  const a=prepareNativeTensorExecution(model,{w:p},opts),b=prepareNativeTensorExecution(model,{w:q},opts),
    host=prepareNativeTensorExecution(model,{w:same},{...opts,compileWasm:false});
  assert.equal(a.describe().wasmProgram.moduleHash,b.describe().wasmProgram.moduleHash);
  assert.equal(a.describe().wasmProgram.inputLoads,1);
  assert.equal(a.describe().wasmProgram.residentInputs,1);
  for(let i=0;i<9;i++){
    const x=[i-4,2-i],expected=runNativeTensor(model,{a:x,w:p},{backend,outputFormat:"f32"});
    const result=a.run({a:x});
    assert.deepEqual(result.outputs,expected.outputs);
    assert.deepEqual(host.run({a:x}).outputs,expected.outputs);
    assert.deepEqual(b.run({a:x}).outputs,runNativeTensor(model,{a:x,w:q},{backend,outputFormat:"f32"}).outputs);
    assert.equal(result.metrics.residentParameters.parameterCopyBytes,0);
    assert.equal(result.metrics.residentParameters.parameterOutputCopyBytes,16);
    result.outputs.original.data.fill(99);result.outputs.y.data.fill(-77);
  }
  assert.deepEqual([...a.run({a:[1,2]}).outputs.original.data],[1,2,3,4]);
  const out=prepareNativeTensorExecution("input w:f32(2,2);output y=relu(w);",{w:p},opts).run({});
  assert.equal(out.metrics.inPlaceReuses,0);
  assert.equal(out.metrics.residentParameters.parameterCopyBytes,0);
  assert.throws(()=>prepareNativeTensorExecution(model,{w:createNativeTensorParameter([2,2],[0,0,0,0])},opts),/absent from WASM residency/);
  assert.throws(()=>prepareNativeTensorExecution(model,{w:p},{...opts,backend:"js"}),/wasm-simd/);
});
test("CPU schedules prepared before migration resolve one canonical backing after migration and memory growth",{skip},()=>{
  const model=compileNativeTensor("input w:f32(2,2);input x:f32(1,2);output y=matmul(x,w);output original=w;");
  const w=createNativeTensorParameter([2,2],[1,2,3,4]),alias=createNativeTensorParameter([2,2],[1,2,3,4]);
  const hostBackends=tensorBackendCapabilities().supported.filter(b=>!isTensorLinearBackend(b));
  const cpu=hostBackends.map(backend=>prepareNativeTensorExecution(model,{w},{backend}));
  const before=describeNativeTensorParameterStorage([w,alias]);
  assert.equal(before.hostDenseBytes,32);
  const inputs={x:[1,2]},expected=cpu[0].run(inputs).outputs;
  const plan=planNativeTensorWasmResidency([w,alias]);
  assert.equal(plan.decision,"shared");assert.equal(plan.parameterUploadBytes,16);
  assert.deepEqual(describeNativeTensorParameterStorage([w,alias]),before);
  const {residency:pool,placement}=acquireNativeTensorWasmResidency([w,alias]),primary=describeNativeTensorParameterStorage([w,alias]);
  assert.deepEqual(placement,plan);
  assert.equal(pool.describe().storageMode,"shared");assert.equal(pool.describe().replicaParameterBytes,0);
  assert.equal(primary.hostDenseBytes,0);assert.equal(primary.wasmDenseBytes,16);
  assert.equal(primary.canonicalPayloadBytes,16);assert.equal(primary.wasmAllocations,1);
  assert.equal(primary.deduplicatedBytes,16);
  const wasm=prepareNativeTensorExecution(model,{w:alias},{backend,wasmResidency:pool});
  for(const execution of [...cpu,wasm])assert.deepEqual(execution.run(inputs).outputs,expected);
  const wide=prepareNativeTensorExecution("input x:f32(70000);output y=relu(x);",{},{backend,wasmResidency:pool});
  assert.equal(wide.run({x:new Float32Array(70000)}).outputs.y.data.length,70000);
  for(const [i,execution] of cpu.entries()){
    assert.deepEqual(execution.run(inputs).outputs,expected);
    assert.deepEqual(runNativeTensor(model,{...inputs,w},{backend:hostBackends[i],outputFormat:"f32"}).outputs,expected);
  }
  assert.deepEqual(wasm.run(inputs).outputs,expected);
  assert.deepEqual(describeNativeTensorParameterStorage([w,alias]).canonicalPayloadBytes,16);
  const newAlias=createNativeTensorParameter([2,2],[1,2,3,4]);
  const reused=acquireNativeTensorWasmResidency([w,newAlias]);
  assert.equal(reused.residency,pool);assert.equal(reused.placement.decision,"reuse");
  assert.equal(reused.placement.parameterUploadBytes,0);assert.equal(reused.placement.additionalReservedBytes,0);
  assert.equal(describeNativeTensorParameterStorage([w,alias,newAlias]).canonicalPayloadBytes,16);
  // A host callback must not detach a live borrowed WASM view or relocate
  // the source of an in-flight operation.
  const bigger="input x:f32(1000000);output y=relu(x);";
  assert.throws(()=>cpu[0].run({get x(){prepareNativeTensorExecution(bigger,{},{backend,wasmResidency:pool});return [1,2];}}),/active tensor read/);
  assert.throws(()=>runNativeTensor(model,{w,get x(){createNativeTensorWasmResidency([w]);return [1,2];}},{backend:"js"}),/reentrant WASM parameter placement/);
  assert.deepEqual(cpu[0].run(inputs).outputs,expected);
});
test("overlapping incompatible pools retain primary locations and report replicas explicitly",{skip},()=>{
  const a=createNativeTensorParameter([2],[1,2]),b=createNativeTensorParameter([2],[3,4]),c=createNativeTensorParameter([2],[5,6]);
  const first=createNativeTensorWasmResidency([a,b]),before=describeNativeTensorParameterStorage([a,b,c]);
  assert.equal(createNativeTensorWasmResidency([a]),first);
  const candidate=planNativeTensorWasmResidency([a,c]);
  assert.equal(candidate.decision,"replicated");assert.equal(candidate.replicaParameterBytes,16);
  const {residency:overlapping,placement}=acquireNativeTensorWasmResidency([a,c]);
  assert.deepEqual(placement,candidate);
  assert.equal(overlapping.describe().storageMode,"replicated");assert.equal(overlapping.describe().replicaParameterBytes,16);
  assert.deepEqual(describeNativeTensorParameterStorage([a,b,c]),before);
  const explicit=createNativeTensorWasmResidency([b],{storage:"replicated"});
  assert.equal(explicit.describe().sharedParameterBytes,0);assert.equal(explicit.describe().replicaParameterBytes,8);
  const graph="input a:f32(2);input b:f32(2);output y=add(a,b);";
  const x=prepareNativeTensorExecution(graph,{a,b},{backend,wasmResidency:first}),y=prepareNativeTensorExecution(graph,{a,b:c},{backend,wasmResidency:overlapping});
  assert.deepEqual([...x.run({}).outputs.y.data],[4,6]);assert.deepEqual([...y.run({}).outputs.y.data],[6,8]);
  assert.deepEqual([...x.run({}).outputs.y.data],[4,6]);
});
test("shared linear memory can grow for a larger graph and refresh older views without exposing weights",{skip},()=>{
  const w=createNativeTensorParameter([2,2],[1,2,3,4]),s=createNativeTensorParameter([],[2]),pool=createNativeTensorWasmResidency([w,s]);
  const opts={backend,wasmResidency:pool},small=prepareNativeTensorExecution("input a:f32(1,2);input w:f32(2,2);output y=matmul(a,w);",{w},opts);
  const first=small.run({a:[1,2]}),before=pool.describe();
  const wide=prepareNativeTensorExecution("input x:f32(40000);input s:f32();output y=mul(x,s);",{s},opts);
  const x=Float32Array.from({length:40000},(_,i)=>i-20000),y=wide.run({x});
  assert.equal(y.outputs.y.data[0],-40000);assert.equal(y.outputs.y.data.at(-1),39998);
  assert.ok(pool.describe().reservedBytes>before.reservedBytes);
  assert.equal(pool.describe().layoutHash,before.layoutHash);
  assert.deepEqual(small.run({a:[1,2]}).outputs,first.outputs);
  assert.deepEqual([...first.outputs.y.data],[7,10]);
  const storage=describeNativeTensorPreparedExecutions([small,wide]);
  assert.equal(storage.uniqueArenas,1);assert.equal(storage.uniqueWorkspaces,2);
  assert.equal(storage.reservedArenaBytes,pool.describe().reservedBytes);
  assert.throws(()=>small.run({get a(){wide.run({x});return [1,2];}}),/reentrant/);
  assert.throws(()=>small.run({get a(){prepareNativeTensorExecution("input t:f32(1);output y=relu(t);",{},opts);return [1,2];}}),/reentrant/);
  assert.deepEqual(small.run({a:[1,2]}).outputs,first.outputs);
});
test("compact weight bindings stay compact in a mixed resident execution",{skip},()=>{
  const source="input x:f32(2,4);input w:f32(4,3);input b:f32(3);let projected=matmul(x,w);output y=relu(add(projected,b));";
  const w=packNativeTensorWeights(Array.from({length:12},(_,i)=>f(Math.sin(i))),{shape:[4,3],format:"int4",groupSize:4}),
    b=createNativeTensorParameter([3],[1,2,3]),pool=createNativeTensorWasmResidency([w,b]),x=[1,2,3,4,-1,-2,-3,-4];
  assert.equal(pool.describe().deviceParameterBytes,12);
  for(const directPackedWeights of [true,false]){
    const e=prepareNativeTensorExecution(source,{w,b},{backend,wasmResidency:pool,directPackedWeights,outputFormat:"json"});
    const result=e.run({x}),reference=runNativeTensor(source,{x,w,b},{backend,directPackedWeights});
    assert.deepEqual(result.outputs,reference.outputs);
    assert.equal(result.metrics.packedWeights.directInputs,directPackedWeights?1:0);
    assert.equal(result.metrics.residentParameters.parameterCopyBytes,0);
    assert.equal(result.metrics.prepared.wasmProgram.residentInputs,1);
  }
});
const cfg={hiddenSize:8,queryHeads:2,kvHeads:1,headWidth:4,intermediateSize:12,pageTokens:3,qkNorm:true,vocabSize:16,maxSequenceLength:40};
let seed=0x43812;
const data=n=>Array.from({length:n},()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return f((seed/2**32-.5)*.8);});
function fixture(packed=false){
  const layers=Array.from({length:3},()=>Object.fromEntries(Object.entries(nativeTensorDecoderParameterShapes(cfg)).map(([name,shape])=>{
    const a=data(shape.reduce((n,d)=>n*d,1));
    return [name,shape.length===1?a.map(x=>f(1+x)):packed?packNativeTensorWeights(a,{shape,format:"int8",groupSize:8}):a];
  })));
  return {config:cfg,layers,embedding:data(cfg.vocabSize*cfg.hiddenSize),finalNorm:data(cfg.hiddenSize).map(x=>f(1+x))};
}
test("model-wide pool shares tied parameters, shapes and contexts with exact token logits",{skip},()=>{
  for(const packed of [false,true]){
    const model=compileNativeLanguageModel(fixture(packed)),a=createNativeLanguageModelSession(model),b=createNativeLanguageModelSession(model);
    const input=[1,3,6,8,9],ref=b.step(input,{...normal,logits:"all"}),first=a.step(input,{...resident,logits:"all"});
    assert.deepEqual(first.data,ref.data);
    assert.equal(first.metrics.parameterCopyBytes,0);
    assert.ok(ref.metrics.parameterCopyBytes>0);
    assert.equal(first.metrics.parameterUploadBytes,first.metrics.residency.deviceParameterBytes);
    assert.equal(first.metrics.parameterPlacement.decision,"shared");
    if(packed)assert.ok(first.metrics.residency.deviceParameterBytes<model.parameterBytes);
    else assert.equal(first.metrics.residency.deviceParameterBytes,model.parameterBytes+4);
    assert.equal(first.metrics.decoder.preparedStorage.uniqueArenas,1);
    const storage=describeNativeLanguageModelParameterStorage(model);
    assert.equal(storage.hostDenseBytes,0);assert.equal(storage.replicaParameterBytes,0);
    assert.equal(storage.canonicalPayloadBytes,model.parameterBytes+4);
    assert.equal(storage.physicalPayloadBytes,storage.canonicalPayloadBytes);
    assert.equal(first.metrics.decoder.preparedStorage.uniqueWorkspaces,2);
    const fork=a.fork(),oracle=b.fork();
    for(const [session,reference,tokens] of [[a,b,[12]],[fork,oracle,[4,5]],[a,b,[7]],[fork,oracle,[11]]]){
      const r=session.step(tokens,resident),expected=reference.step(tokens,normal);
      assert.deepEqual(r.data,expected.data);
      assert.equal(r.metrics.parameterCopyBytes,0);assert.equal(r.metrics.parameterUploadBytes,0);
      assert.equal(r.metrics.residency.identity,first.metrics.residency.identity);
    }
    const sharing=describeNativeLanguageModelSessions([a,fork,b]);
    assert.equal(sharing.wasmResidencies.length,1);
    assert.equal(sharing.wasmResidencies[0].identity,first.metrics.residency.identity);
    assert.equal(sharing.parameterBytes,model.parameterBytes);
    fork.truncate(3);oracle.truncate(3);
    assert.deepEqual(fork.step([14],resident).data,oracle.step([14],normal).data);
    // Alternate execution backends on the same resident prefix.
    assert.deepEqual(a.step([9],{backend:"js",execution:"dynamic"}).data,b.step([9],normal).data);
    const r=generateNativeLanguageTokens(model,[1,4],{...resident,maxNewTokens:4,stopTokens:[]}),
      baseline=generateNativeLanguageTokens(model,[1,4],{...normal,maxNewTokens:4,stopTokens:[]});
    assert.deepEqual(r.generatedTokens,baseline.generatedTokens);assert.equal(r.metrics.decodeParameterCopyBytes,0);
    assert.equal(r.metrics.parameterUploadBytes,0);assert.ok(baseline.metrics.decodeParameterCopyBytes>0);
  }
});
test("standalone decoder allocates one resident pool lazily and reuses it after a fork",{skip},()=>{
  const {config,layers}=fixture(),model=compileNativeTensorDecoder({config,layers}),a=createNativeTensorDecoderSession(model),b=createNativeTensorDecoderSession(model),x=data(24);
  const first=a.step(x,resident);assert.deepEqual(first.data,b.step(x,normal).data);
  assert.equal(first.metrics.parameterUploadBytes,first.metrics.residency.deviceParameterBytes);
  const fork=a.fork(),ref=b.fork(),y=data(8),next=fork.step(y,resident);
  assert.deepEqual(next.data,ref.step(y,normal).data);assert.equal(next.metrics.parameterUploadBytes,0);
  assert.equal(next.metrics.parameterCopyBytes,0);assert.equal(next.metrics.residency.identity,first.metrics.residency.identity);
});
test("independently compiled models with the same parameter handles reuse the primary pool without a second upload",{skip},()=>{
  const source=fixture(),layers=source.layers.map(layer=>Object.fromEntries(Object.entries(nativeTensorDecoderParameterShapes(cfg)).map(([name,shape])=>[name,createNativeTensorParameter(shape,layer[name])]))),
    embedding=createNativeTensorParameter([cfg.vocabSize,cfg.hiddenSize],source.embedding),
    finalNorm=createNativeTensorParameter([cfg.hiddenSize],source.finalNorm);
  const bindings={config:cfg,layers,embedding,finalNorm},a=compileNativeLanguageModel(bindings),b=compileNativeLanguageModel(bindings);
  const sa=createNativeLanguageModelSession(a),sb=createNativeLanguageModelSession(b),tokens=[1,4,5];
  const first=sa.step(tokens,resident),second=sb.step(tokens,resident);
  assert.deepEqual(second.data,first.data);
  assert.equal(second.metrics.parameterPlacement.decision,"reuse");
  assert.equal(second.metrics.parameterUploadBytes,0);
  const storage=describeNativeLanguageModelSessions([sa,sb]);
  assert.equal(storage.wasmResidencies.length,1);
  assert.equal(storage.parameterStorage.hostDenseBytes,0);
  assert.equal(storage.parameterStorage.canonicalPayloadBytes,a.parameterBytes+4);
  assert.equal(storage.parameterStorage.primaryRegions,1);
  assert.equal(describeNativeLanguageModelParameterStorage(b).replicaParameterBytes,0);
});

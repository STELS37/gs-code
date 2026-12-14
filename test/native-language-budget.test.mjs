import test from "node:test";
import assert from "node:assert/strict";
import {compileNativeTensor,createNativeTensorParameter,planNativeTensorPreparedExecution,prepareNativeTensorExecution,createNativeTensorWasmResidency} from "../src/native-tensor.mjs";
import {packNativeTensorWeights} from "../src/native-tensor-packed.mjs";
import {tensorBackendCapabilities} from "../src/native-tensor-backend.mjs";
import {compileNativeLanguageModel,createNativeLanguageModelSession,describeNativeLanguageModelSessions,describeNativeLanguageModelParameterStorage,planNativeLanguageModelStep,generateNativeLanguageTokens} from "../src/native-language-model.mjs";
import {nativeTensorDecoderParameterShapes} from "../src/native-tensor-decoder.mjs";
const caps=tensorBackendCapabilities(),f=Math.fround;
const config={hiddenSize:16,intermediateSize:48,queryHeads:4,kvHeads:2,headWidth:4,pageTokens:16,vocabSize:64,maxSequenceLength:160,qkNorm:true};
let seed=293;
const data=n=>Array.from({length:n},()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return f((seed/2**32-.5)*.4);});
function fixture(packed=false,executionKnowledge=false){
  const layers=Array.from({length:3},()=>Object.fromEntries(Object.entries(nativeTensorDecoderParameterShapes(config)).map(([name,shape])=>{
    const a=data(shape.reduce((n,d)=>n*d,1));
    return [name,shape.length===1?a.map(x=>f(1+x)):packed?packNativeTensorWeights(a,{shape,format:"int8",groupSize:8}):a];
  })));
  return compileNativeLanguageModel({config,layers,embedding:data(config.vocabSize*config.hiddenSize),finalNorm:data(config.hiddenSize).map(x=>f(1+x)),executionKnowledge});
}
test("tensor preflight uses actual prepared lifetime layout and physical binding classes",()=>{
  const graph=compileNativeTensor("input x:f32(4,8);input w:f32(8,16);input b:f32(16);let z=add(matmul(x,w),b);output a=z;output alias=z;");
  const w=createNativeTensorParameter([8,16],data(128)),b=createNativeTensorParameter([16],data(16));
  for(const weights of [w,packNativeTensorWeights(data(128),{shape:[8,16],format:"int4",groupSize:8})]){
    for(const backend of caps.supported){
      const bindings={w:weights,b},plan=planNativeTensorPreparedExecution(graph,bindings,{backend});
      const prepared=prepareNativeTensorExecution(graph,bindings,{backend}),result=prepared.run({x:data(32)});
      assert.equal(plan.arenaBytes,prepared.describe().arenaBytes);
      assert.equal(plan.reservedArenaBytes,prepared.describe().reservedArenaBytes);
      assert.equal(plan.outputBytes,result.metrics.prepared.outputCopyBytes);
      assert.equal(plan.parameterCopyBytes,result.metrics.residentParameters.parameterCopyBytes);
    }
  }
  if(caps.portable.available){
    const options={backend:"wasm-simd"},predicted=planNativeTensorPreparedExecution(graph,{w,b},{...options,predictResidency:true});
    const residency=createNativeTensorWasmResidency([w,b]),actual=prepareNativeTensorExecution(graph,{w,b},{...options,wasmResidency:residency});
    assert.equal(actual.describe().arenaBytes,predicted.arenaBytes);
    assert.equal(predicted.parameterCopyBytes,0);
  }
  assert.throws(()=>planNativeTensorPreparedExecution(graph,{w:data(128),b},{backend:"js"}),/immutable parameter handles/);
});
test("model preflight does not migrate parameters or advance a context and predicts selected arena sizes",()=>{
  for(const packed of [false,true]){
    const model=fixture(packed),s=createNativeLanguageModelSession(model),before=s.describe(),primary=describeNativeLanguageModelParameterStorage(model);
    const request={tokens:7,backend:"js",execution:"prepared",logits:"all"};
    const plan=s.plan(request);
    assert.deepEqual(s.describe(),before);assert.deepEqual(describeNativeLanguageModelParameterStorage(model),primary);
    const chosen=plan.selected;
    assert.ok(chosen.peakBytes>model.parameterBytes);
    assert.equal(chosen.kv.resultReservedBytes,3*8*config.kvHeads*config.headWidth*config.pageTokens);
    const tokens=[1,4,8,12,19,6,3];
    assert.throws(()=>s.step(tokens,{...request,memoryBudgetBytes:chosen.peakBytes-1}),e=>e.code==="GS_MODEL_MEMORY_BUDGET"&&e.plan.selected===null);
    assert.deepEqual(s.describe(),before);
    assert.deepEqual(describeNativeLanguageModelParameterStorage(model),primary);
    const result=s.step(tokens,{...request,memoryBudgetBytes:chosen.peakBytes});
    assert.equal(result.metrics.memoryPlan.peakBytes,chosen.peakBytes);
    assert.equal(result.metrics.decoder.preparedStorage.reservedArenaBytes+result.metrics.embedding.prepared.reservedArenaBytes+result.metrics.head.prepared.reservedArenaBytes,chosen.bytes.separateArenaBytes);
    assert.equal(result.metrics.decoder.cache.reservedBytes,chosen.kv.resultReservedBytes);
    assert.deepEqual(result.data,createNativeLanguageModelSession(model).step(tokens,{backend:"js",logits:"all"}).data);
    assert.ok(s.plan({tokens:3,backend:"js",logits:"all"}).selected.peakBytes>s.plan({tokens:3,backend:"js",logits:"last"}).selected.peakBytes);
  }
});
test("shared KV pages are counted once, staging allows a divergent tail copy",()=>{
  const model=fixture(),a=createNativeLanguageModelSession(model);
  a.step([1,2,3,4,5],{backend:"js"});
  const b=a.fork(),initial=describeNativeLanguageModelSessions([a,b]).cache.reservedBytes;
  assert.equal(initial,a.describe().cache.reservedBytes);
  a.step([6],{backend:"js"});
  const plan=b.plan({tokens:1,backend:"js",existingKVBytes:initial}),chosen=plan.selected;
  assert.equal(chosen.kv.tailCopyBytes,initial);
  assert.equal(chosen.bytes.peakKVBytes,initial*2);
  const result=b.step([7],{backend:"js",memoryBudgetBytes:chosen.peakBytes,existingKVBytes:initial});
  assert.equal(describeNativeLanguageModelSessions([a,b]).cache.reservedBytes,initial*2);
  assert.equal(result.metrics.memoryPlan.bytes.peakKVBytes,initial*2);
  assert.equal(a.describe().length,6);assert.equal(b.describe().length,6);
});
test("resident preflight charges cold migration and then existing page-rounded memory without another upload",{skip:!caps.portable.available},()=>{
  const model=fixture(),s=createNativeLanguageModelSession(model),request={tokens:3,execution:"prepared-resident",backend:"wasm-simd"};
  const before=describeNativeLanguageModelParameterStorage(model),cold=s.plan(request).selected;
  assert.equal(cold.placement.decision,"shared");
  assert.equal(cold.bytes.coldPlacementPeakBytes,before.hostDenseBytes+cold.placement.regionReservedBytes);
  assert.throws(()=>s.step([1,5,9],{...request,memoryBudgetBytes:cold.peakBytes-1}),e=>e.code==="GS_MODEL_MEMORY_BUDGET");
  assert.equal(describeNativeLanguageModelParameterStorage(model).hostDenseBytes,before.hostDenseBytes);
  const result=s.step([1,5,9],{...request,memoryBudgetBytes:cold.peakBytes});
  assert.equal(result.metrics.residency.reservedBytes,cold.bytes.parameterAndRegionBytes);
  assert.equal(result.metrics.parameterUploadBytes,cold.placement.parameterUploadBytes);
  assert.equal(result.metrics.parameterCopyBytes,0);
  const warm=s.plan({...request,tokens:1}).selected;
  assert.equal(warm.placement.decision,"existing");assert.equal(warm.placement.parameterUploadBytes,0);
  assert.ok(warm.peakBytes<cold.peakBytes);
  assert.equal(s.step([10],{...request,memoryBudgetBytes:warm.peakBytes}).metrics.parameterUploadBytes,0);
});
test("budgeted prefill splits a prompt, keeps exact generation and can stop at the memory horizon",()=>{
  const model=fixture(),prompt=Array.from({length:96},(_,i)=>(i*7+1)%config.vocabSize);
  const full=planNativeLanguageModelStep(model,{tokens:96,backend:"js"}).selected;
  const halves=[planNativeLanguageModelStep(model,{tokens:48,backend:"js"}).selected,
    planNativeLanguageModelStep(model,{tokens:48,contextLength:48,backend:"js"}).selected,
    planNativeLanguageModelStep(model,{tokens:1,contextLength:104,backend:"js"}).selected];
  const budget=Math.max(...halves.map(x=>x.peakBytes));
  assert.ok(budget<full.peakBytes);
  const options={backend:"js",maxNewTokens:8,stopTokens:[]},reference=generateNativeLanguageTokens(model,prompt,options);
  const bounded=generateNativeLanguageTokens(model,prompt,{...options,memoryBudgetBytes:budget});
  assert.deepEqual(bounded.generatedTokens,reference.generatedTokens);
  assert.equal(bounded.metrics.prefillChunks,2);assert.ok(bounded.metrics.maxPlannedBytes<=budget);
  const one=planNativeLanguageModelStep(model,{tokens:1,backend:"js"}).selected;
  const short=generateNativeLanguageTokens(model,[1],{...options,memoryBudgetBytes:one.peakBytes});
  assert.equal(short.reason,"memory-budget");assert.equal(short.generatedTokens.length,1);
  assert.throws(()=>generateNativeLanguageTokens(model,[1],{...options,memoryBudgetBytes:0}),e=>e.code==="GS_MODEL_MEMORY_BUDGET");
});

test("measured model dispatch learns from committed requests and only uses budget-feasible routes",async()=>{
  const {describeNativeLanguageExecutionFeedback,createNativeLanguagePrefixCache}=await import("../src/native-language-model.mjs");
  for(const packed of [false,true]){
    const model=fixture(packed),caps=tensorBackendCapabilities(),oracle=createNativeLanguageModelSession(model).step([1,2],{backend:"js"});
    const initial=describeNativeLanguageExecutionFeedback(model);
    const plan=planNativeLanguageModelStep(model,{tokens:2,backend:"auto-measured"});
    assert.ok(plan.candidates.length>=1);
    assert.equal(describeNativeLanguageExecutionFeedback(model).requests,initial.requests);
    const budget=Math.min(...plan.candidates.map(p=>p.peakBytes));
    const rejected=createNativeLanguageModelSession(model);
    assert.throws(()=>rejected.step([1,2],{backend:"auto-measured",memoryBudgetBytes:0}),/no execution plan fits/);
    assert.equal(rejected.describe().length,0);
    assert.equal(describeNativeLanguageExecutionFeedback(model).requests,initial.requests);
    const bounded=createNativeLanguageModelSession(model).step([1,2],{backend:"auto-measured",memoryBudgetBytes:budget});
    assert.deepEqual(bounded.data,oracle.data);
    assert.equal(bounded.metrics.executionFeedback.route,bounded.metrics.memoryPlan.backend);
    assert.ok(bounded.metrics.memoryPlan.peakBytes<=budget);
    for(let i=0;i<26;i++){
      const session=createNativeLanguageModelSession(model),r=session.step([1,2],{backend:"auto-measured"});
      assert.deepEqual(r.data,oracle.data);
      assert.ok(["auto",...caps.supported].includes(r.metrics.executionFeedback.route));
      assert.equal(session.describe().length,2);
      assert.equal(r.revision,1);
    }
    const learned=describeNativeLanguageExecutionFeedback(model);
    assert.equal(learned.requests,27);
    if(plan.candidates.length>1)assert.ok(learned.decisions>=1);
    const explicit=createNativeLanguageModelSession(model).step([1,2],{backend:"js"});
    assert.equal(explicit.metrics.executionFeedback,undefined);
    assert.equal(describeNativeLanguageExecutionFeedback(model).requests,27);
    const cache=createNativeLanguagePrefixCache(model);
    const first=cache.prefill([1,2],{backend:"auto-measured"});
    const hit=cache.prefill([1,2],{backend:"auto-measured"});
    assert.equal(hit.cache.exactHit,true);
    assert.deepEqual(first.result.data,hit.result.data);
    assert.equal(describeNativeLanguageExecutionFeedback(model).requests,28);
    const generated=generateNativeLanguageTokens(model,[1,2],{backend:"auto-measured",maxNewTokens:3,stopTokens:[]});
    const reference=generateNativeLanguageTokens(model,[1,2],{backend:"js",maxNewTokens:3,stopTokens:[]});
    assert.deepEqual(generated.generatedTokens,reference.generatedTokens);
    assert.equal(generated.metrics.executionFeedback.requests,1);
    assert.equal(generated.metrics.executionFeedback.scope,"generation");
    assert.equal(generated.metrics.executionFeedback.executedSteps,3);
  }
});

test("whole generation admission bounds every decode context and keeps one eligible route",async()=>{
  const {planNativeLanguageMeasuredGeneration,describeNativeLanguageExecutionFeedback}=await import("../src/native-language-model.mjs");
  const {nativeDecoderKVWorkingSet}=await import("../src/native-language-budget.mjs");
  const model=fixture(),tokens=7,maxNewTokens=28,externalKVBytes=12345,
    initial=describeNativeLanguageModelParameterStorage(model),options={tokens,maxNewTokens,externalKVBytes,memoryBudgetBytes:Number.MAX_SAFE_INTEGER};
  const admission=planNativeLanguageMeasuredGeneration(model,options);
  assert.equal(admission.strategy,"coherent");assert.ok(admission.eligible.length);
  assert.deepEqual(describeNativeLanguageModelParameterStorage(model),initial);
  assert.equal(describeNativeLanguageExecutionFeedback(model).requests,0);
  for(const candidate of admission.candidates.filter(c=>c.available)){
    for(let length=tokens;length<tokens+maxNewTokens-1;length++){
      const existingKVBytes=externalKVBytes+nativeDecoderKVWorkingSet(model.config,model.layerCount,length,1).currentReservedBytes;
      const plan=planNativeLanguageModelStep(model,{backend:candidate.backend,execution:candidate.execution,tokens:1,contextLength:length,existingKVBytes});
      assert.ok(plan.selected.peakBytes<=candidate.lastDecodePeakBytes);
    }
  }
  const budget=Math.min(...admission.candidates.filter(c=>c.available).map(c=>c.peakBytes)),
    prompt=Array.from({length:tokens},(_,i)=>i+1),
    reference=generateNativeLanguageTokens(model,prompt,{backend:"js",maxNewTokens,stopTokens:[]});
  const measured=generateNativeLanguageTokens(model,prompt,{backend:"auto-measured",maxNewTokens,stopTokens:[],memoryBudgetBytes:budget,externalKVBytes});
  assert.deepEqual(measured.generatedTokens,reference.generatedTokens);
  assert.equal(measured.metrics.generationAdmission.strategy,"coherent");
  assert.equal(measured.metrics.executionFeedback.scope,"generation");
  assert.equal(measured.metrics.executionFeedback.requests,1);
  assert.ok(measured.metrics.generationAdmission.eligible.includes(measured.metrics.executionFeedback.last.route));
  assert.equal(Object.keys(measured.metrics.executionFeedback.routes).length,1);
  assert.equal(measured.metrics.prefillChunks,1);
  assert.ok(measured.metrics.maxPlannedBytes<=budget);
});
test("whole generation admission falls back to the existing incremental chunk planner",async()=>{
  const {planNativeLanguageMeasuredGeneration}=await import("../src/native-language-model.mjs");
  const model=fixture(),prompt=Array.from({length:96},(_,i)=>(i*7+1)%config.vocabSize),
    options={execution:"prepared",maxNewTokens:8,stopTokens:[]};
  const half=[planNativeLanguageModelStep(model,{backend:"auto",execution:"prepared",tokens:48}).selected,
    planNativeLanguageModelStep(model,{backend:"auto",execution:"prepared",tokens:48,contextLength:48}).selected,
    planNativeLanguageModelStep(model,{backend:"auto",execution:"prepared",tokens:1,contextLength:104}).selected];
  const budget=Math.max(...half.map(p=>p.peakBytes));
  const plan=planNativeLanguageMeasuredGeneration(model,{tokens:prompt.length,maxNewTokens:8,memoryBudgetBytes:budget});
  assert.equal(plan.strategy,"incremental-admission");assert.equal(plan.eligible.length,0);
  const measured=generateNativeLanguageTokens(model,prompt,{...options,backend:"auto-measured",memoryBudgetBytes:budget});
  const reference=generateNativeLanguageTokens(model,prompt,{...options,backend:"js"});
  assert.deepEqual(measured.generatedTokens,reference.generatedTokens);
  assert.equal(measured.metrics.generationAdmission.strategy,"incremental-admission");
  assert.ok(measured.metrics.prefillChunks>1);
  assert.ok(measured.metrics.maxPlannedBytes<=budget);
  assert.notEqual(measured.metrics.executionFeedback.scope,"generation");
});

test("distinct immutable models share physical cost guidance but not numerical results",async t=>{
  const {openNativeExecutionKnowledge}=await import("../src/native-execution-knowledge.mjs"),
    {mkdtempSync,rmSync}=await import("node:fs"),{tmpdir}=await import("node:os"),{join}=await import("node:path");
  const dir=mkdtempSync(join(tmpdir(),"gs-model-cost-family-"));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const store=openNativeExecutionKnowledge(dir),contexts=[];
  const knowledge={lookup(c){contexts.push(structuredClone(c));return store.lookup(c);},
    related:c=>store.related(c),record:(...args)=>store.record(...args)};
  const a=fixture(false,knowledge),b=fixture(false,knowledge),tokens=[1,2,3];
  assert.notEqual(a.identity,b.identity);
  const expectedA=createNativeLanguageModelSession(a).step(tokens,{backend:"js",logits:"all"}),
    expectedB=createNativeLanguageModelSession(b).step(tokens,{backend:"js",logits:"all"});
  assert.notDeepEqual(expectedA.data,expectedB.data);
  const actualA=createNativeLanguageModelSession(a).step(tokens,{backend:"auto-measured",logits:"all"});
  assert.deepEqual(actualA.data,expectedA.data);
  const donor=contexts[0];
  if(donor.choices.length<2){t.skip("one available numerical route");return;}
  // Synthetic cost premises exercise the selector; all executed
  // numerical outputs below come from the actual distinct models.
  const sample=n=>Array.from({length:3},()=>({wallNs:n,cpuNs:n,work:tokens.length})),
    saved=store.record({context:donor,measurements:donor.choices.map((_,i)=>sample(i===0?100:i===1?60:130)),
      validation:{route:donor.choices[1],samples:[sample(100),sample(65)]}});
  const target=createNativeLanguageModelSession(b).step(tokens,{backend:"auto-measured",logits:"all"});
  const c=contexts.at(-1);
  assert.equal(c.family,donor.family);assert.notEqual(c.subject,donor.subject);assert.notEqual(c.key,donor.key);
  assert.deepEqual(target.data,expectedB.data);
  assert.equal(target.metrics.executionFeedback.phase,"guided-warmup");
  assert.deepEqual(target.metrics.executionFeedback.guidance.sources,[saved.id]);
  assert.equal(target.metrics.executionFeedback.route,donor.choices[0]);
  const candidate=createNativeLanguageModelSession(b).step(tokens,{backend:"auto-measured",logits:"all"});
  assert.equal(candidate.metrics.executionFeedback.route,donor.choices[1]);
  assert.deepEqual(candidate.data,expectedB.data);
  const different=fixture(true,knowledge),result=createNativeLanguageModelSession(different).step(tokens,{backend:"auto-measured",logits:"all"});
  assert.notEqual(contexts.at(-1).family,donor.family);
  assert.ok(!result.metrics.executionFeedback.guidance);
  assert.deepEqual(result.data,createNativeLanguageModelSession(different).step(tokens,{backend:"js",logits:"all"}).data);
});

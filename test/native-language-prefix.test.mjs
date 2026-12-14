import test from "node:test";
import assert from "node:assert/strict";
import {compileNativeLanguageModel,createNativeLanguageModelSession,createNativeLanguagePrefixCache,describeNativeLanguagePrefixStorage,generateNativeLanguageTokens,planNativeLanguageModelStep} from "../src/native-language-model.mjs";
import {nativeTensorDecoderParameterShapes} from "../src/native-tensor-decoder.mjs";
import {tensorBackendCapabilities} from "../src/native-tensor-backend.mjs";
import {packNativeTensorWeights} from "../src/native-tensor-packed.mjs";
const config={hiddenSize:16,intermediateSize:32,queryHeads:4,kvHeads:2,headWidth:4,pageTokens:4,vocabSize:64,maxSequenceLength:64,qkNorm:true};
function fixture({packed=false,seed=631}={}){
  const data=n=>Array.from({length:n},()=>Math.fround(((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/2**32-.5)*.4));
  const layers=Array.from({length:3},()=>Object.fromEntries(Object.entries(nativeTensorDecoderParameterShapes(config)).map(([name,shape])=>{
    const a=data(shape.reduce((n,d)=>n*d,1));
    return [name,shape.length===1?a.map(x=>Math.fround(1+x)):packed?packNativeTensorWeights(a,{shape,format:"int8",groupSize:8}):a];
  })));
  return compileNativeLanguageModel({config,layers,embedding:data(config.vocabSize*config.hiddenSize),finalNorm:data(config.hiddenSize).map(x=>Math.fround(1+x))});
}
const prefix=[1,3,7,11,5,13,17,19,23],long=[...prefix,4,8,12],branch=[...prefix.slice(0,6),28,29,30],short=prefix.slice(0,5);
function bits(a){return new Uint32Array(a.buffer,a.byteOffset,a.length);}
function exact(a,b){assert.deepEqual(bits(a),bits(b));}
test("longest exact common prefix survives divergence, shortening, extension and returned-state mutation",()=>{
  for(const packed of [false,true]){
    const model=fixture({packed});
    for(const backend of tensorBackendCapabilities().supported){
      const cache=createNativeLanguagePrefixCache(model),options={backend},reference=ids=>createNativeLanguageModelSession(model).step(ids,options);
      const first=cache.prefill(prefix,options);assert.equal(first.cache.computedTokens,prefix.length);exact(first.result.data,reference(prefix).data);
      const second=cache.prefill(long,options);assert.equal(second.cache.reusedTokens,prefix.length);assert.equal(second.cache.computedTokens,3);
      exact(second.result.data,reference(long).data);
      // Both retained checkpoints share exactly the same three page objects per layer.
      assert.equal(cache.describe().kvReservedBytes,second.session.describe().cache.reservedBytes);
      const third=cache.prefill(branch,options);assert.equal(third.cache.reusedTokens,6);exact(third.result.data,reference(branch).data);
      const shorter=cache.prefill(short,options);assert.equal(shorter.cache.matchedTokens,short.length);assert.equal(shorter.cache.reusedTokens,short.length-1);assert.equal(shorter.cache.computedTokens,1);exact(shorter.result.data,reference(short).data);
      const hit=cache.prefill(prefix,options);assert.equal(hit.cache.exactHit,true);assert.equal(hit.cache.computedTokens,0);exact(hit.result.data,reference(prefix).data);
      assert.equal(hit.session.describe().evaluatedTokenRows,0);
      hit.result.data.fill(123);hit.session.truncate(2);hit.session.step([55,56],options);
      const again=cache.prefill(prefix,options);exact(again.result.data,reference(prefix).data);
      const cold=createNativeLanguageModelSession(model);cold.step(prefix,options);
      for(const t of [31,37,41])exact(again.session.step([t],options).data,cold.step([t],options).data);
      assert.equal(cache.describe().exactHits,2);assert.ok(cache.describe().reusedTokens>0);
    }
  }
});
test("payload budget and LRU are bounded; page sharing is counted once",()=>{
  const model=fixture(),options={backend:"js"},probe=createNativeLanguagePrefixCache(model);
  const warm=probe.prefill(prefix,options),single=probe.describe().payloadBytes;
  const storage=describeNativeLanguagePrefixStorage(probe,[warm.session]);
  assert.equal(storage.payloadBytes,single);
  const pageGroup=warm.session.describe().cache.reservedBytes/3;
  const cache=createNativeLanguagePrefixCache(model,{capacityBytes:single+pageGroup+64*4+long.length*4,maxEntries:2});
  cache.prefill(prefix,options);cache.prefill(long,options);
  assert.equal(cache.describe().entries,2);assert.ok(cache.describe().payloadBytes<=cache.describe().capacityBytes);
  cache.prefill(prefix,options); // touch prefix, evict long first
  cache.prefill(short,options);
  assert.equal(cache.describe().entries,2);assert.equal(cache.describe().evictions,1);
  assert.equal(cache.prefill(prefix,options).cache.exactHit,true);
  const large=Array.from({length:48},(_,i)=>i%61+1);
  cache.prefill(large,options);
  assert.equal(cache.describe().entries,2);assert.ok(cache.describe().payloadBytes<=cache.describe().capacityBytes);
  assert.equal(cache.clear().payloadBytes,0);
  const tight=createNativeLanguagePrefixCache(model,{capacityBytes:single+64*4+long.length*4,maxEntries:3});
  tight.prefill(prefix,options);tight.prefill(long,options);tight.prefill(short,options);
  assert.equal(tight.describe().entries,1);assert.equal(tight.describe().evictions,2);
  assert.ok(tight.describe().payloadBytes<=tight.describe().capacityBytes);
  const disabled=createNativeLanguagePrefixCache(model,{capacityBytes:0});
  disabled.prefill(prefix,options);assert.equal(disabled.prefill(prefix,options).cache.computedTokens,prefix.length);
  assert.equal(disabled.describe().entries,0);
});
test("model and numerical configuration identities isolate entries; invalid requests do not publish",()=>{
  const a=fixture(),b=fixture({seed:632}),cache=createNativeLanguagePrefixCache(a),options={backend:"js"};
  cache.prefill(prefix,options);const before=cache.describe();
  assert.throws(()=>cache.prefill([64],options),/token ID/);
  assert.throws(()=>cache.prefill(prefix,{backend:"unknown"}),/backend/);
  assert.throws(()=>cache.prefill(prefix,{attentionBackend:"wasm-simd"}),/backend/);
  assert.throws(()=>generateNativeLanguageTokens(b,prefix,{prefixCache:cache}),/incompatible prefix cache model/);
  assert.throws(()=>describeNativeLanguagePrefixStorage(cache,[createNativeLanguageModelSession(b)]),/incompatible/);
  assert.deepEqual(cache.describe(),before);
  assert.equal(cache.prefill(prefix,{backend:"js",execution:"dynamic"}).cache.reusedTokens,0);
  assert.equal(cache.prefill(prefix,options).cache.exactHit,true);
});
test("generation reuses only actual prefix tokens and preserves all generated IDs",()=>{
  const model=fixture(),cache=createNativeLanguagePrefixCache(model),options={backend:"js",maxNewTokens:5,stopTokens:[]};
  for(const ids of [prefix,long,branch,short,prefix]){
    const cold=generateNativeLanguageTokens(model,ids,options),warm=generateNativeLanguageTokens(model,ids,{...options,prefixCache:cache});
    assert.deepEqual(warm.generatedTokens,cold.generatedTokens);assert.equal(warm.reason,cold.reason);
    assert.equal(warm.metrics.computedPrefillTokens+warm.metrics.prefixReuse.reusedTokens,ids.length);
    assert.equal(warm.metrics.logitRows,(warm.metrics.computedPrefillTokens?1:0)+warm.metrics.decodeSteps);
  }
  const conversation=createNativeLanguagePrefixCache(model),g=generateNativeLanguageTokens(model,prefix,{...options,prefixCache:conversation});
  assert.equal(g.metrics.prefixReuse.generatedCheckpointTokens,prefix.length+g.metrics.decodeSteps);
  const followup=[...prefix,...g.generatedTokens,42],continued=conversation.prefill(followup,{backend:"js"});
  assert.equal(continued.cache.reusedTokens,prefix.length+g.metrics.decodeSteps);
  exact(continued.result.data,createNativeLanguageModelSession(model).step(followup,{backend:"js"}).data);
  const before=cache.describe(),budget=planNativeLanguageModelStep(model,{tokens:prefix.length,backend:"js",existingKVBytes:before.payloadBytes}).selected.peakBytes+100000;
  const bounded=generateNativeLanguageTokens(model,prefix,{...options,memoryBudgetBytes:budget,prefixCache:cache});
  assert.deepEqual(bounded.generatedTokens,generateNativeLanguageTokens(model,prefix,options).generatedTokens);
  assert.ok(bounded.metrics.maxPlannedBytes<=budget);assert.equal(bounded.metrics.prefixReuse,undefined);assert.deepEqual(cache.describe(),before);
});

test("coherent measured generation retains one prefix namespace across physical routes and learns only actual work",async()=>{
  const {describeNativeLanguageExecutionFeedback}=await import("../src/native-language-model.mjs");
  const {createNativeTensorMemo}=await import("../src/native-tensor-memo.mjs");
  const model=fixture(),cache=createNativeLanguagePrefixCache(model),memo=createNativeTensorMemo({policy:"adaptive",resources:false,maxBytes:1024*1024}),
    options={backend:"auto-measured",maxNewTokens:3,stopTokens:[],prefixCache:cache,memo};
  try{
    const reference=generateNativeLanguageTokens(model,prefix,{backend:"js",maxNewTokens:3,stopTokens:[]});
    const first=generateNativeLanguageTokens(model,prefix,options);
    assert.deepEqual(first.generatedTokens,reference.generatedTokens);
    assert.equal(first.metrics.computedPrefillTokens,prefix.length);
    assert.equal(first.metrics.executionFeedback.scope,"generation");
    assert.equal(first.metrics.executionFeedback.requests,1);
    const retained=cache.describe(),routes=new Set();
    for(let i=0;i<10;i++){
      const r=generateNativeLanguageTokens(model,prefix,options);
      assert.deepEqual(r.generatedTokens,reference.generatedTokens);
      assert.equal(r.metrics.prefixReuse.exactHit,true);
      assert.equal(r.metrics.computedPrefillTokens,0);
      assert.equal(r.metrics.executionFeedback.scope,"generation");
      assert.equal(r.metrics.executionFeedback.requests,1);
      assert.equal(r.metrics.executionFeedback.executedSteps,2);
      assert.equal(Object.keys(r.metrics.executionFeedback.routes).length,1);
      routes.add(r.metrics.executionFeedback.last.route);
      assert.equal(cache.describe().entries,retained.entries);
      assert.equal(cache.describe().payloadBytes,retained.payloadBytes);
    }
    if(tensorBackendCapabilities().supported.length>1)assert.ok(routes.size>1);
    const count=describeNativeLanguageExecutionFeedback(model).requests;
    const hit=generateNativeLanguageTokens(model,prefix,{...options,maxNewTokens:1});
    assert.equal(hit.metrics.logitRows,0);assert.equal(hit.metrics.prefixReuse.exactHit,true);
    assert.equal(hit.metrics.executionFeedback.last.phase,"reuse");
    assert.equal(hit.metrics.executionFeedback.requests,0);
    assert.deepEqual(hit.generatedTokens,reference.generatedTokens.slice(0,1));
    assert.equal(describeNativeLanguageExecutionFeedback(model).requests,count);
    const direct=cache.prefill(prefix,{backend:"auto-measured"});
    assert.equal(direct.cache.exactHit,true);
    const fixed=cache.prefill(prefix,{backend:"js"});
    assert.equal(fixed.cache.reusedTokens,0);exact(fixed.result.data,direct.result.data);
    const followup=[...prefix,...reference.generatedTokens,42];
    const continued=cache.prefill(followup,{backend:"auto-measured",memo});
    assert.equal(continued.cache.reusedTokens,prefix.length+2);
    exact(continued.result.data,createNativeLanguageModelSession(model).step(followup,{backend:"js"}).data);
    const cases=describeNativeLanguageExecutionFeedback(model).cases.map(c=>JSON.parse(c.key));
    assert.ok(cases.some(c=>c.scope==="generation"&&c.prefix?.reusedTokens===prefix.length&&c.memo?.policy==="adaptive"));
    assert.ok(cases.some(c=>c.scope==="generation"&&c.prefix?.reusedTokens===0));
  }finally{memo.close();}
});

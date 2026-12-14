import test from "node:test";
import assert from "node:assert/strict";
import {runNativeLayerPipeline} from "../src/native-layer-pipeline.mjs";
import {createNativePipelineFeedback,nativePipelineRoutes} from "../src/native-pipeline-feedback.mjs";
import {nativeTensorThreadBudget,withNativeTensorThreadBudget,createTensorBackend,tensorBackendCapabilities} from "../src/native-tensor-backend.mjs";
import {createNativeTensorGGMLWeights,packedNativeTensorMatmul} from "../src/native-tensor-packed.mjs";
import {createNativeResourcePool} from "../src/native-resources.mjs";
import {availableParallelism} from "node:os";
test("lookahead schedules only future stages, awaits their data and drains all batches",async()=>{
  const events=[],open=new Set();
  function* program(){try{for(let i=0;i<4;i++){yield i;events.push("run"+i);}return 42;}finally{events.push("return");}}
  const prefetch=(i,budget)=>{
    assert.deepEqual(budget,{maxBytes:128,maxRequests:3});events.push("start"+i);open.add(i);
    return {requestedReads:1,async wait(){events.push("ready"+i);},async close(){open.delete(i);}};
  };
  const r=await runNativeLayerPipeline(program(),{layerCount:4,prefetch,prefetchBytes:128,prefetchDepth:2,prefetchRequests:3});
  assert.equal(r.result,42);assert.equal(r.peakLookahead,2);assert.equal(open.size,0);
  assert.deepEqual(events,["start1","start2","run0","ready1","start3","run1","ready2","run2","ready3","run3","return"]);
  await assert.rejects(runNativeLayerPipeline(program(),{layerCount:4,prefetch,prefetchBytes:128,prefetchDepth:2,prefetchRequests:3,
    check(){if(open.has(2))throw Error("changed revision");}}),/changed revision/);
  assert.equal(open.size,0);
  const none=await runNativeLayerPipeline(program(),{layerCount:4,prefetch(){throw Error("unexpected staging");},prefetchDepth:0});
  assert.equal(none.result,42);assert.equal(none.peakLookahead,0);
});
test("nested and concurrent thread budgets remain independent across asynchronous boundaries",async()=>{
  assert.equal(nativeTensorThreadBudget(),undefined);
  await Promise.all([1,3].map(n=>withNativeTensorThreadBudget(n,async()=>{
    await Promise.resolve();assert.equal(nativeTensorThreadBudget(),n);
    await withNativeTensorThreadBudget(n+1,async()=>{await Promise.resolve();assert.equal(nativeTensorThreadBudget(),n);});
  })));
  assert.equal(nativeTensorThreadBudget(),undefined);
  assert.throws(()=>withNativeTensorThreadBudget(0,()=>{}),/thread scope/);
});
test("a scoped cap changes actual packed CPU threads but never output bits",{skip:!tensorBackendCapabilities().supported.includes("cpu-avx2")||availableParallelism()<2},()=>{
  const raw=Buffer.alloc(256*1024/32*34);
  for(let i=0;i<raw.length;i+=34){raw.writeUInt16LE(0x3400,i);for(let j=0;j<32;j++)raw.writeInt8((i+j)%127-63,i+j+2);}
  const w=createNativeTensorGGMLWeights(raw,{shape:[256,1024],format:"ggml-q8_0"}),a=Float32Array.from({length:4*256},(_,i)=>Math.fround(Math.sin(i))),
    x=new Float32Array(4096),y=new Float32Array(4096),b=createTensorBackend("cpu-avx2",{threads:2});
  packedNativeTensorMatmul(w,a,x,4,256,1024,b);assert.equal(b.report().maxPackedThreads,2);
  b.resetMetrics();
  withNativeTensorThreadBudget(1,()=>packedNativeTensorMatmul(w,a,y,4,256,1024,b));
  assert.equal(b.report().maxPackedThreads??1,1);
  assert.ok(Buffer.from(x.buffer).equals(Buffer.from(y.buffer)));
});
const scope={layerCount:4,language:true,tokens:5,contextLength:0,backend:"js",logits:"last",tileColumns:8,groupTokens:true,cacheCapacity:0,cachePolicy:"reuse",residentBytes:0};
test("pipeline candidates honor available resources, enclosing caps, and explicit numerical backend",()=>{
  const resources=createNativeResourcePool({maxBytes:64});
  const r=withNativeTensorThreadBudget(1,()=>nativePipelineRoutes({maxBytes:128,maxDepth:7,maxThreads:8},{...scope,resources}));
  assert.equal(r.ceiling,1);assert.equal(r.budget,64);assert.equal(r.routes.length,3);
  assert.ok(r.routes.every(c=>c.prefetchBytes<=64&&c.prefetchDepth<=3&&c.threads===1));
  assert.equal(nativePipelineRoutes({maxBytes:0},{...scope,resources}).routes.length,1);
  assert.throws(()=>nativePipelineRoutes({maxBytes:-1},{...scope,resources}),/route budget/);
});
test("live feedback observes one execution, drops overlapping or failed receipts, and separates budget changes",async()=>{
  const resources=createNativeResourcePool({maxBytes:64}),f=createNativePipelineFeedback({resources});
  let calls=0;const execute=async route=>{calls++;return {metrics:{},value:route.prefetchBytes};};
  for(let i=0;i<12;i++){const r=await f.run(scope,{maxBytes:64},execute);assert.equal(r.value,r.metrics.pipeline.configuration.prefetchBytes);}
  assert.equal(calls,12);assert.equal(f.describe().requests,12);
  const before=f.describe().requests;
  await assert.rejects(f.run(scope,{maxBytes:64},()=>{throw Error("no commit");}),/no commit/);
  assert.equal(f.describe().requests,before);assert.equal(f.describe().active,0);
  let release;const paused=new Promise(r=>{release=r;});
  const a=f.run(scope,{maxBytes:64},async()=>{await paused;return {metrics:{}};});
  const b=await f.run(scope,{maxBytes:64},execute);release();
  assert.equal(b.metrics.pipeline.discarded,"overlapping-model-execution");
  assert.equal((await a).metrics.pipeline.discarded,"overlapping-model-execution");
  assert.equal(f.describe().requests,before);assert.equal(f.describe().active,0);
  resources.setBudget(16);
  const changed=await f.run(scope,{maxBytes:64},execute);
  assert.equal(changed.metrics.pipeline.phase,"warmup");
  assert.ok(changed.metrics.pipeline.candidates.every(r=>r.prefetchBytes<=16));assert.equal(f.describe().cases.length,2);
});

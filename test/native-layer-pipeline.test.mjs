import test from "node:test";
import assert from "node:assert/strict";
import {runNativeLayerPipeline} from "../src/native-layer-pipeline.mjs";
import {createNativePipelineFeedback,nativePipelineRoutes} from "../src/native-pipeline-feedback.mjs";
import {nativeTensorThreadBudget,withNativeTensorThreadBudget,createTensorBackend,tensorBackendCapabilities} from "../src/native-tensor-backend.mjs";
import {createNativeTensorGGMLWeights,packedNativeTensorMatmul} from "../src/native-tensor-packed.mjs";
import {createNativeResourcePool} from "../src/native-resources.mjs";
import {availableParallelism} from "node:os";
import {createNativeWorkCoordinator} from "../src/native-work.mjs";
import {createNativeMatrixPrefetch} from "../src/native-matrix-prefetch.mjs";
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
  const resources=createNativeResourcePool({maxBytes:64}),f=createNativePipelineFeedback({resources,
    work:createNativeWorkCoordinator(undefined,false)});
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

test("pipeline routes spend only free shared memory, without evicting useful resident data",()=>{
  const resources=createNativeResourcePool({maxBytes:64}),resident=resources.register("resident",()=>0);
  resident.update(48);
  try{
    const r=nativePipelineRoutes({maxBytes:128,maxDepth:2},{...scope,resources});
    assert.equal(r.budget,16);assert.ok(r.routes.every(x=>x.prefetchBytes<=16));
    assert.equal(resources.stats().estimatedBytes,48);
  }finally{resident.close();}
});
test("CPU and I/O lanes have independent permits and optional reads release on denial",async()=>{
  const work=createNativeWorkCoordinator(undefined,{maxConcurrent:1,maxConcurrentIO:1,waitMs:1000}),
    pool=createNativeResourcePool({maxBytes:128}),events=[];
  const source={async matrixAsync(name){events.push(name);return {storageBytes:32,name};}};
  const prefetch=createNativeMatrixPrefetch(source,{resources:pool,work});
  const requests=["a","b","c"].map(name=>({name,key:name,bytes:32,slice:[],columns:[0,1]}));
  try{
    const owner=await work.tryIOGroup(1,async()=>{
      const cpu=await work.tryCompute(()=>42);assert.equal(cpu.value,42);
      const denied=prefetch.start(requests,{maxBytes:128});
      await denied.admitted();await denied.wait();
      assert.equal(pool.stats().pinnedBytes,0);
      assert.equal(prefetch.describe().deferredReads,3);
      assert.deepEqual(events,[]);
      await denied.close();
      return true;
    });
    assert.equal(owner.ran,true);
    const batch=prefetch.start(requests,{maxBytes:128});
    await batch.admitted();assert.equal(events[0],"a");
    await batch.wait();
    assert.deepEqual(events,["a","b","c"]);
    assert.equal(prefetch.describe().peakActiveReads,1);
    assert.equal(prefetch.take("b").name,"b");
    await batch.close();
    assert.equal(pool.stats().pinnedBytes,0);
    assert.equal(work.stats().activeIOPermits,0);
    assert.equal(work.stats().activePermits,0);
    assert.equal(work.stats().ioKinds["matrix-prefetch"].deferred,1);
  }finally{await prefetch.close();}
});
test("read-ahead admission precedes synchronous work but does not wait for completion",async()=>{
  const work=createNativeWorkCoordinator(undefined,false),events=[];
  let release;
  const waiting=new Promise(r=>release=r);
  const prefetch=createNativeMatrixPrefetch({async matrixAsync(name){
    events.push("read-"+name);await waiting;events.push("done-"+name);return {storageBytes:16};
  }},{resources:false,work});
  function* runner(){
    yield 0;assert.deepEqual(events,["read-b"]);events.push("compute");release();
    yield 1;assert.deepEqual(events,["read-b","compute","done-b"]);return 9;
  }
  try{
    const result=await runNativeLayerPipeline(runner(),{layerCount:2,
      prefetch:()=>prefetch.start([{name:"b",key:"b",bytes:16,slice:[],columns:[0,1]}]),prefetchBytes:64});
    assert.equal(result.result,9);
    assert.equal(prefetch.describe().stagedBytes,0);
  }finally{release();await prefetch.close();}
});
test("inference receives actual CPU grants and constrained routes are not learned",{skip:availableParallelism()<2||!tensorBackendCapabilities().supported.includes("cpu-avx2")},async()=>{
  const work=createNativeWorkCoordinator(undefined,{maxConcurrent:2,waitMs:1000}),
    f=createNativePipelineFeedback({resources:false,work});
  let ready,release;const started=new Promise(r=>ready=r),held=new Promise(r=>release=r);
  const proof=work.compute(async()=>{ready();await held;});await started;
  try{
    const r=await f.run({...scope,backend:"cpu-avx2"},{maxBytes:0,maxThreads:2},route=>{
      assert.equal(nativeTensorThreadBudget(),1);assert.equal(route.threads,1);
      return {metrics:{},value:7};
    });
    assert.equal(r.value,7);assert.equal(r.metrics.pipeline.permit.granted,1);
    assert.equal(r.metrics.pipeline.discarded,"resource-constrained-route");
    assert.equal(f.describe().requests,0);
  }finally{release();await proof;}
  assert.equal(work.stats().activePermits,0);
});
test("storage deferral does not train the nominal pipeline route",async()=>{
  const f=createNativePipelineFeedback({resources:false,work:createNativeWorkCoordinator(undefined,false)});
  const policy={maxBytes:64,maxThreads:1};
  await f.run(scope,policy,()=>({metrics:{}}));
  const r=await f.run(scope,policy,route=>{
    assert.ok(route.prefetchBytes>0);
    return {metrics:{prefetch:{deferredReads:1}}};
  });
  assert.equal(r.metrics.pipeline.discarded,"storage-admission-deferred");
  assert.equal(f.describe().requests,1);
});

test("obsolete queued prefetch reads are not issued after a demand fallback",async()=>{
  const work=createNativeWorkCoordinator(undefined,{maxConcurrentIO:1}),pool=createNativeResourcePool({maxBytes:64}),
    events=[];
  let release,ready;
  const waiting=new Promise(r=>release=r),started=new Promise(r=>ready=r);
  const prefetch=createNativeMatrixPrefetch({async matrixAsync(name){
    events.push(name);if(name==="a"){ready();await waiting;}return {storageBytes:32};
  }},{resources:pool,work});
  const batch=prefetch.start(["a","b"].map(name=>({name,key:name,bytes:32,slice:[],columns:[0,1]})));
  try{
    await started;assert.equal(prefetch.take("b"),undefined);release();
    await batch.wait();assert.deepEqual(events,["a"]);
    assert.equal(prefetch.describe().cancelledReads,1);assert.equal(prefetch.describe().cancelledBytes,32);
  }finally{release();await batch.close();await prefetch.close();}
  assert.equal(pool.stats().pinnedBytes,0);assert.equal(work.stats().activeIOPermits,0);
});

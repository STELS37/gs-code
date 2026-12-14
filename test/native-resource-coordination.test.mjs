import test from "node:test";
import assert from "node:assert/strict";
import {mkdtempSync,rmSync} from "node:fs";
import {tmpdir,availableParallelism} from "node:os";
import path from "node:path";
import {setTimeout as delay} from "node:timers/promises";
import {createNativeResourcePool} from "../src/native-resources.mjs";
import {createNativeWorkCoordinator} from "../src/native-work.mjs";
import {compileNative,runNativeProgram} from "../src/native-language.mjs";
import {runNativeAffineFold} from "../src/native-fold-parallel.mjs";
import {openEvolutionStore} from "../src/evolution.mjs";
import {selectOptimizationPortfolio,forecastArithmeticTuning,arithmeticTimingWorkspace} from "../src/native-arithmetic-economy.mjs";
import {prepareArithmeticTiming} from "../src/native-arithmetic-feedback.mjs";
import {normalizeArithmeticProfile} from "../src/native-arithmetic-cost.mjs";

function dir(t){
  const root=mkdtempSync(path.join(tmpdir(),"gs-shared-compute-"));t.after(()=>rmSync(root,{recursive:true,force:true}));return root;
}
function cache(pool,name,bytes,utility,{atomic=true,reclaim}={}){
  let live=bytes;
  const handle=pool.register(name,target=>{live=reclaim?reclaim(target):atomic?0:target;return live;},{atomic,retainHistory:true});
  handle.run(()=>{handle.reserve(bytes);handle.observe(utility);});
  return {handle,live:()=>live};
}
test("workspace forecasts account pinned bytes and conservative cache displacement without mutation",()=>{
  const pool=createNativeResourcePool({maxBytes:100,policy:"adaptive",halfLife:1000000});
  const cold=cache(pool,"cold",40,10),hot=cache(pool,"hot",60,100000);
  const before=pool.stats(),quote=pool.quoteWorkspace(35);
  assert.equal(quote.reclaimBytes,40);assert.ok(quote.evictedUtilityNs<20);assert.ok(quote.feasible);
  assert.equal(pool.stats().reclaims,before.reclaims);
  assert.equal(pool.reserveWorkspace("trial",35,{maxEvictedUtilityNs:0}).status,"deferred");
  assert.equal(cold.live(),40);assert.equal(hot.live(),60);
  const lease=pool.reserveWorkspace("trial",35,{maxEvictedUtilityNs:quote.evictedUtilityNs});
  assert.equal(lease.status,"reserved");assert.equal(cold.live(),0);assert.equal(hot.live(),60);
  assert.equal(pool.stats().pinnedBytes,35);
  hot.handle.begin();
  try{
    assert.equal(pool.quoteWorkspace(6).feasible,false);
    assert.equal(pool.reserveWorkspace("second",6).status,"deferred");
    assert.equal(pool.stats().estimatedBytes,95);
  }finally{hot.handle.end();lease.release();lease.release();}
  assert.equal(pool.stats().pinnedBytes,0);assert.equal(pool.stats().estimatedBytes,60);
  cold.handle.close();hot.handle.close();
});
test("failed or oversized reservations release their own accounting and do not spend beyond quoted utility",()=>{
  const pool=createNativeResourcePool({maxBytes:100,policy:"lru"});
  const stubborn=cache(pool,"stubborn",40,0,{atomic:false,reclaim:()=>40});
  const valuable=cache(pool,"valuable",60,100000,{atomic:false,reclaim:()=>0});
  assert.equal(pool.quoteWorkspace(25).evictedUtilityNs,0);
  const denied=pool.reserveWorkspace("trial",25,{maxEvictedUtilityNs:0});
  assert.equal(denied.status,"deferred");assert.equal(denied.reason,"workspace-reclaim-incomplete");
  assert.equal(valuable.live(),60);assert.equal(pool.stats().pinnedBytes,0);
  const quote=pool.quoteWorkspace(70);
  assert.ok(quote.evictedUtilityNs>0);
  const lease=pool.reserveWorkspace("trial",70,{maxEvictedUtilityNs:quote.evictedUtilityNs});
  // This particular client can release the whole 60 bytes, but the
  // other 40 bytes cannot be reclaimed. The reservation must roll back.
  assert.equal(lease.status,"deferred");assert.equal(pool.stats().pinnedBytes,0);
  assert.equal(pool.stats().estimatedBytes,40);
  assert.equal(pool.reserveWorkspace("too-big",101).status,"deferred");
  stubborn.handle.close();valuable.handle.close();
});
test("shared CPU groups adapt to permits already occupied by proof work and release on exception",async()=>{
  const slots=2,a=createNativeWorkCoordinator(undefined,{maxConcurrent:slots}),b=createNativeWorkCoordinator(undefined,{maxConcurrent:slots});
  let release,ready;const held=new Promise(r=>ready=r),hold=new Promise(r=>release=r);
  const owner=a.compute(async()=>{ready();await hold;});
  await held;
  try{
    const group=await b.computeGroup(2,async(count,permit)=>{
      assert.equal(count,1);assert.equal(permit.granted,1);assert.equal(b.stats().activePermits,1);
      const rejected=await a.tryCompute(()=>assert.fail("busy optional work ran"));
      assert.deepEqual(rejected,{ran:false,reason:"compute-busy"});
      return 42;
    },{kind:"fold"});
    assert.equal(group.value,42);
    assert.equal(b.stats().activePermits,0);
    assert.equal(a.stats().computeKinds.optimization.deferred,1);
  }finally{release();await owner;}
  await assert.rejects(b.computeGroup(2,()=>{throw Error("failed group");}),/failed group/);
  assert.equal(b.stats().activePermits,0);
  const full=await a.computeGroup(2,count=>count);
  assert.equal(full.value,2);
  assert.ok(a.stats().computeKinds.proof.permitMs>=0);
});
test("overlapping groups do not hold partial permits while waiting for peers",async()=>{
  const a=createNativeWorkCoordinator(undefined,{maxConcurrent:2}),b=createNativeWorkCoordinator(undefined,{maxConcurrent:2});
  let active=0,peak=0;
  async function task(n){active+=n;peak=Math.max(peak,active);await delay(15);active-=n;return n;}
  const result=await Promise.all([a.computeGroup(2,task),b.computeGroup(2,task)]);
  assert.ok(result.every(r=>r.ran&&r.value>=1));assert.ok(peak<=2);
  assert.equal(active,0);assert.equal(a.stats().activePermits+b.stats().activePermits,0);
});
test("parallel exact folds fall back under memory or compute pressure and preserve measured caches",async()=>{
  const p=compileNative("fn step(a:int,v:int,i:int)->int=3*a+v+i; fn f(x:ints)->int=fold(step,x,7);"),
    args={x:Array.from({length:513},(_,i)=>BigInt(i%11-5))},expected=runNativeProgram(p,"f",args);
  const resources=createNativeResourcePool({maxBytes:1024*1024}),work=createNativeWorkCoordinator(undefined,{maxConcurrent:2});
  const ordinary=await runNativeAffineFold(p,"f",args,{workers:2,resources,work});
  assert.equal(ordinary.result,expected);
  if(availableParallelism()>1){
    assert.equal(ordinary.execution.strategy,"ordered-affine-workers");
    assert.equal(ordinary.execution.permit.granted,2);
    assert.ok(ordinary.execution.workspace.bytes>0);
  }
  assert.equal(resources.stats().pinnedBytes,0);
  assert.equal(work.stats().activePermits,0);
  const hot=cache(resources,"important-proof",1024*1024,1e9);
  try{
    const constrained=await runNativeAffineFold(p,"f",args,{workers:2,resources,work});
    assert.equal(constrained.result,expected);assert.equal(constrained.execution.strategy,"local");
    if(availableParallelism()>1)assert.equal(constrained.execution.parallelDeferred,"workspace-economy");
    assert.equal(hot.live(),1024*1024);
    const pressure=await runNativeAffineFold(p,"f",args,{workers:2,resources:createNativeResourcePool({maxBytes:0}),work});
    assert.equal(pressure.result,expected);assert.equal(pressure.execution.strategy,"local");
  }finally{hot.handle.close();}
  let release,ready;const started=new Promise(r=>ready=r),hold=new Promise(r=>release=r);
  const holder=work.compute(async()=>{ready();await hold;});await started;
  try{
    const constrained=await runNativeAffineFold(p,"f",args,{workers:2,resources,work});
    assert.equal(constrained.result,expected);assert.equal(constrained.execution.strategy,"local");
    if(availableParallelism()>1)assert.equal(constrained.execution.parallelDeferred,"compute-capacity");
  }finally{release();await holder;}
  assert.equal(work.stats().activePermits,0);
  assert.equal(resources.stats().pinnedBytes,0);
});

const profile=normalizeArithmeticProfile({schema:"gs-code/arithmetic-cost-profile-v1",target:"javascript-bigint",
  runtime:{engine:"v8",node:"fixture",v8:"fixture",arch:"x64",platform:"fixture"},limbBits:64,
  widths:[64,8192,16384],costs:{add:[10000,10000,10000],sub:[10000,10000,10000],neg:[10000,10000,10000],
    square:[10000,10000,10000],multiply:Array.from({length:3},()=>[10000000,10000000,10000000])},
  defaultBits:8192,minGainBps:1000});
test("lifecycle utility separately prices time and displaced caches in the portfolio",()=>{
  const items=[{key:"expensive-cache",cost:5n,benefit:100n,opportunityCost:97n},
    {key:"lower-cost",cost:5n,benefit:20n,opportunityCost:3n}];
  const selected=selectOptimizationPortfolio(items,5n);
  assert.deepEqual(selected.selected,["lower-cost"]);assert.equal(selected.net,12n);assert.equal(selected.cost,5n);
});
test("arithmetic trials share memory and CPU admission, reuse evidence before admission and release all permits",async t=>{
  const root=dir(t),pool=createNativeResourcePool({maxBytes:1024*1024,policy:"adaptive"}),
    store=openEvolutionStore(root,{resources:pool,coordination:{maxConcurrent:1}}),
    other=createNativeWorkCoordinator(undefined,{maxConcurrent:1});
  const learned=await store.contribute({proposal:{area:"compiler",problem:"Factor exact difference",hypothesis:"Reduce multiplication"},
    baseline:"fn f(x:int,y:int)->int=x*x-y*y;",candidate:"fn f(x:int,y:int)->int=(x-y)*(x+y);"});
  assert.equal(learned.status,"positive");
  const p=compileNative("fn f(x:int,y:int)->int=x*x-y*y+5;"),rewrites=store.optimizationRules(),
    opts={program:p,functionName:"f",arithmeticProfile:profile,rewrites,samples:32,repeats:5};
  const prepared=prepareArithmeticTiming(p.functions[0],profile,rewrites,{samples:32,repeats:5});
  const bytes=arithmeticTimingWorkspace(prepared);
  assert.ok(bytes>0&&bytes<pool.budget());
  const revision=store.find({limit:0}).revision;
  const preview=await store.tuneArithmetic({...opts,planOnly:true,expectedCalls:1e6});
  assert.equal(preview.status,"forecast");assert.equal(preview.workspace.bytes,bytes);
  const pinned=pool.reserveWorkspace("proof-workspace",pool.budget());
  assert.equal(pinned.status,"reserved");
  try{
    const denied=await store.tuneArithmetic(opts);
    assert.equal(denied.status,"deferred");assert.equal(denied.reason,"workspace-capacity");
  }finally{pinned.release();}
  let release,ready;const started=new Promise(r=>ready=r),hold=new Promise(r=>release=r);
  const holder=other.compute(async()=>{ready();await hold;});await started;
  try{
    const denied=await store.tuneArithmetic(opts);
    assert.equal(denied.status,"deferred");assert.equal(denied.reason,"compute-busy");
    assert.equal(pool.stats().estimatedBytes,0);
  }finally{release();await holder;}
  assert.equal(store.find({limit:0}).revision,revision);
  const measured=await store.tuneArithmetic(opts);
  assert.equal(measured.status,"measured");assert.equal(measured.reused,false);
  assert.equal(pool.stats().pinnedBytes,0);
  assert.equal(store.resourceStats().coordination.activePermits,0);
  const pinnedAgain=pool.reserveWorkspace("proof-workspace",pool.budget());
  try{
    const reused=await store.tuneArithmetic(opts);
    assert.equal(reused.reused,true);assert.equal(reused.record.id,measured.record.id);
  }finally{pinnedAgain.release();}
  assert.equal(store.find({kind:"timing",timingType:"arithmetic"}).total,1);
  // A favorable timing lead can still be unprofitable once evicting
  // resident evidence is priced. This test uses deterministic receipt
  // summaries, not fabricated benchmark measurements.
  const forecast=forecastArithmeticTuning(prepared,profile,{expectedCalls:1e6,
    lookup:()=>[{lowerPs:30000000,upperRatioBps:5000,elapsedMs:100,samples:32,repeats:5,candidates:prepared.rows.length,receipt:"fixture"}]});
  assert.equal(forecast.status,"admitted");
  const expensive=forecastArithmeticTuning(prepared,profile,{expectedCalls:1e6,
    lookup:()=>[{lowerPs:30000000,upperRatioBps:5000,elapsedMs:100,samples:32,repeats:5,candidates:prepared.rows.length,receipt:"fixture"}],
    workspace:{feasible:true,evictedUtilityNs:1e14}});
  assert.equal(expensive.status,"deferred");assert.equal(expensive.reason,"workspace-opportunity-cost");
  assert.equal(expensive.estimatedTuningPs,forecast.estimatedTuningPs);
});

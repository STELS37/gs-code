import test from "node:test";
import assert from "node:assert/strict";
import {mkdtempSync,rmSync,writeFileSync} from "node:fs";
import {tmpdir} from "node:os";
import path from "node:path";
import {fileURLToPath} from "node:url";
import {spawnSync} from "node:child_process";
import {Client} from "../src/zero-dep-mcp-client.mjs";
import {StdioClientTransport} from "../scripts/dev-js-tests/stdio-fixture.mjs";
import {compileNative} from "../src/native-language.mjs";
import {nativeGraphSchema} from "../src/native-program-codec.mjs";
import {compileNativeModule} from "../src/native-codegen.mjs";
import {normalizeArithmeticProfile} from "../src/native-arithmetic-cost.mjs";
import {prepareArithmeticTiming,arithmeticTimingBody} from "../src/native-arithmetic-feedback.mjs";
import {createArithmeticEconomyIndex,forecastArithmeticTuning,selectOptimizationPortfolio} from "../src/native-arithmetic-economy.mjs";
import {openEvolutionStore} from "../src/evolution.mjs";
const graph=s=>compileNative(s,{schema:nativeGraphSchema});
const program=k=>graph("fn f(x:int,y:int)->int=x*x-y*y+"+k+";");
const profile=normalizeArithmeticProfile({schema:"gs-code/arithmetic-cost-profile-v1",target:"javascript-bigint",
  runtime:{engine:"v8",node:"fixture",v8:"fixture",arch:"x64",platform:"fixture"},limbBits:64,
  widths:[64,8192,16384],costs:{add:[10000,10000,10000],sub:[10000,10000,10000],neg:[10000,10000,10000],
    square:[10000,10000,10000],multiply:Array.from({length:3},()=>[10000000,10000000,10000000])},
  defaultBits:8192,minGainBps:1000});
function plainProfile(p){const {identity,...rest}=p;return rest;}
function workspace(t){
  const dir=mkdtempSync(path.join(tmpdir(),"gs-arithmetic-economy-"));t.after(()=>rmSync(dir,{recursive:true,force:true}));return dir;
}
async function learn(store){
  const r=await store.contribute({proposal:{area:"compiler",problem:"Difference of squares",hypothesis:"Factor the exact integer difference"},
    baseline:"fn f(x:int,y:int)->int=x*x-y*y;",candidate:"fn f(x:int,y:int)->int=(x-y)*(x+y);"});
  assert.equal(r.status,"positive");
  return store.optimizationRules();
}
function receipt(data,ratio,id){
  // Deterministic timing fixtures for testing admission algebra and
  // index updates only. End-to-end tests below execute the real plans.
  const {context,work,incumbent,rows}=data;
  return {id,body:{...context,workload:work.identity,distribution:work.distribution,incumbent,
    samples:data.samples,repeats:data.repeats,elapsedMs:100,
    measurements:rows.map(r=>({plan:r.id,shape:r.shape,lowerPs:30000000,
      upperRatioBps:r.id===incumbent?10000:ratio}))}};
}
test("budgeted portfolio maximizes net utility exactly on a sparse frontier",()=>{
  const items=[
    {key:"large",cost:6n,benefit:19n},
    {key:"left",cost:5n,benefit:15n},
    {key:"right",cost:5n,benefit:15n},
    {key:"unprofitable",cost:1n,benefit:1n},
    {key:"oversized",cost:11n,benefit:1000n}
  ];
  const exact=selectOptimizationPortfolio(items,10n);
  assert.equal(exact.method,"exact-frontier");assert.equal(exact.net,20n);
  assert.equal(exact.cost,10n);assert.deepEqual(exact.selected,["left","right"]);
  const bounded=selectOptimizationPortfolio(items,10n,{maxStates:1});
  assert.equal(bounded.method,"bounded-density");assert.ok(bounded.cost<=10n);assert.ok(bounded.net>=13n);
  assert.equal(selectOptimizationPortfolio(items,0n).net,0n);
  let seed=197;
  const next=()=>{seed=(seed*48271)%2147483647;return seed;};
  for(let i=0;i<80;i++){
    const rows=Array.from({length:8},(_,j)=>({key:String(j),cost:BigInt(1+next()%17),benefit:BigInt(next()%40)}));
    const budget=BigInt(next()%60);let max=0n;
    for(let mask=0;mask<256;mask++){
      let cost=0n,net=0n;
      for(let j=0;j<rows.length;j++)if(mask&(1<<j)){cost+=rows[j].cost;net+=rows[j].benefit-rows[j].cost;}
      if(cost<=budget&&net>max)max=net;
    }
    const result=selectOptimizationPortfolio(rows,budget);
    assert.equal(result.net,max);assert.ok(result.cost<=budget);
  }
});
test("cost footprints preserve workload, topology and numerical cost but erase distinct literal values",async t=>{
  const store=openEvolutionStore(workspace(t)),rewrites=await learn(store);
  const a=prepareArithmeticTiming(program(5).functions[0],profile,rewrites);
  const b=prepareArithmeticTiming(program(7).functions[0],profile,rewrites);
  const c=prepareArithmeticTiming(program(8).functions[0],profile,rewrites);
  assert.equal(a.status,"prepared");assert.equal(b.status,"prepared");
  assert.notEqual(a.context.computation,b.context.computation);
  assert.notEqual(a.incumbent,b.incumbent);
  assert.equal(a.work.identity,b.work.identity);
  assert.deepEqual(a.rows.map(r=>r.shape),b.rows.map(r=>r.shape));
  assert.notDeepEqual(a.rows.map(r=>r.shape),c.rows.map(r=>r.shape));
  const bounded=graph("fn f(x:int,y:int)->int requires x>=0=x*x-y*y+7;");
  assert.notEqual(prepareArithmeticTiming(bounded.functions[0],profile,rewrites).work.identity,b.work.identity);
});
test("forecast charges the experiment, counts distinct evidence, and handles contradictory or replaced timing",async t=>{
  const store=openEvolutionStore(workspace(t)),rewrites=await learn(store),index=createArithmeticEconomyIndex();
  const [a,b,c]=[5,6,7].map(k=>prepareArithmeticTiming(program(k).functions[0],profile,rewrites));
  const forecast=(data,calls)=>forecastArithmeticTuning(data,profile,{expectedCalls:calls,lookup:index.lookup});
  assert.equal(forecast(c,1e6).reason,"no-estimated-gain");
  index.add(receipt(a,5000,"first"));
  const lead=forecast(c,1e6);
  assert.equal(lead.relatedCases,1);assert.equal(lead.status,"admitted");
  assert.equal(lead.alternatives[0].source,"related-lead");
  assert.equal(forecast(c,1).status,"deferred");
  index.add(receipt(b,6000,"second"));
  const supported=forecast(c,1e6);
  assert.equal(supported.relatedCases,2);assert.equal(supported.alternatives[0].source,"related-corroborated");
  assert.equal(supported.estimatedSavingPsPerCall,"12000000");
  assert.equal(supported.tuningCostSource,"related-elapsed");
  assert.equal(supported.estimatedTuningPs,"125000000000");
  assert.ok(BigInt(supported.breakEvenCalls)>0n);
  const threshold=Number(supported.breakEvenCalls);
  assert.equal(forecast(c,threshold-1).status,"deferred");
  assert.equal(forecast(c,threshold).status,"admitted");
  // A fresh contradictory case replaces, rather than accumulates, its
  // earlier observation. Same computation is not a second independent case.
  index.add(receipt(b,11000,"second-fresh"));
  assert.equal(forecast(c,1e6).reason,"no-estimated-gain");
  assert.equal(forecast(c,1e6).relatedCases,2);
  index.add(receipt(b,6000,"second-restored"));
  assert.equal(forecast(c,1e6).relatedCases,2);
  assert.equal(forecast(a,1e6).relatedCases,1);
  assert.throws(()=>forecast(c,-1),/nonnegative/);
});
test("real timing receipts guide new computations without selecting code until locally measured",async t=>{
  const root=workspace(t),store=openEvolutionStore(root),rewrites=await learn(store);
  const opts={arithmeticProfile:plainProfile(profile),rewrites,functionName:"f",samples:64,repeats:7};
  const target=program(7),rev=store.find({limit:0}).revision;
  const cold=await store.tuneArithmetic({...opts,program:target,expectedCalls:1e6});
  assert.equal(cold.status,"deferred");assert.equal(cold.forecast.relatedCases,0);
  assert.equal(store.find({limit:0}).revision,rev);
  const a=await store.tuneArithmetic({...opts,program:program(5)});
  const b=await store.tuneArithmetic({...opts,program:program(6)});
  for(const result of [a,b]){
    assert.equal(result.status,"measured");assert.equal(result.reused,false);
    assert.ok(result.record.body.workload);
    assert.ok(result.record.body.measurements.every(m=>m.shape&&m.predictedPs!==undefined));
    const legacy=structuredClone(result.record.body);delete legacy.workload;
    for(const m of legacy.measurements){delete m.shape;delete m.predictedPs;}
    assert.deepEqual(arithmeticTimingBody.parse(legacy),legacy);
  }
  const reopened=openEvolutionStore(root),before=reopened.find({limit:0}).revision;
  const forecast=await reopened.tuneArithmetic({...opts,program:target,planOnly:true,expectedCalls:1e6});
  assert.equal(forecast.status,"forecast");assert.equal(forecast.forecast.relatedCases,2);
  assert.equal(forecast.forecast.alternatives[0].source,"related-corroborated");
  const low=await reopened.tuneArithmetic({...opts,program:target,expectedCalls:0});
  assert.equal(low.status,"deferred");assert.equal(reopened.find({limit:0}).revision,before);
  const options={rewrites,arithmeticProfile:plainProfile(profile),arithmeticFeedback:reopened.arithmeticFeedback()};
  assert.equal(compileNativeModule(target,options).optimization.arithmeticFeedback,undefined);
  // Actual timing can be noisy on shared CI. Verify that forecast admission
  // is respected, without asserting a hardware speed ratio in a unit test.
  const high=await reopened.tuneArithmetic({...opts,program:target,expectedCalls:1e9});
  if(forecast.forecast.estimatedSavingPsPerCall==="0")assert.equal(high.status,"deferred");
  else {
    assert.equal(high.status,"measured");assert.equal(high.reused,false);
    assert.notEqual(high.record.body.computation,a.record.body.computation);
    const reused=await reopened.tuneArithmetic({...opts,program:target,expectedCalls:0});
    assert.equal(reused.reused,true);assert.equal(reused.record.id,high.record.id);
    assert.equal(reopened.find({kind:"timing",timingType:"arithmetic"}).total,3);
  }
  const final=compileNativeModule(target,{...options,arithmeticFeedback:reopened.arithmeticFeedback()});
  const fn=(await import("data:text/javascript,"+encodeURIComponent(final.source))).nativeFunctions.f;
  for(const x of [0n,-9n,1n<<8192n])for(const y of [-7n,1n<<9000n])assert.equal(fn(x,y),x*x-y*y+7n);
});
test("portfolio coalesces shared bodies, reuses existing receipts and respects an estimated global allowance",async t=>{
  const store=openEvolutionStore(workspace(t)),rewrites=await learn(store);
  const p=graph("fn a(x:int,y:int)->int=x*x-y*y+5; fn alias(q:int,r:int)->int=q*q-r*r+5; "+
    "fn b(x:int,y:int)->int=x*x-y*y+6; fn c(x:int,y:int)->int=x*x-y*y+7;");
  const options={program:p,rewrites,arithmeticProfile:plainProfile(profile),samples:32,repeats:5};
  const seed=await store.tuneArithmetic({...options,functionName:"a"});
  assert.equal(seed.status,"measured");
  const workload=[{function:"a",expectedCalls:2},{function:"alias",expectedCalls:3},
    {function:"b",expectedCalls:1e7},{function:"c",expectedCalls:1e9}];
  const before=store.find({limit:0}).revision;
  const preview=await store.tuneArithmeticPortfolio({...options,workload,budgetMs:0,planOnly:true});
  assert.equal(preview.status,"forecast");assert.equal(preview.groups.length,3);
  const shared=preview.groups.find(g=>g.functions.includes("alias"));
  assert.deepEqual(shared.functions,["a","alias"]);assert.equal(shared.expectedCalls,5);
  assert.equal(shared.status,"reused");assert.equal(shared.receipt,seed.record.id);
  assert.deepEqual(preview.initial.selected,[]);
  assert.equal(store.find({limit:0}).revision,before);
  const candidates=preview.groups.filter(g=>g.forecast?.status==="admitted");
  if(candidates.length===2){
    const costs=candidates.map(g=>BigInt(g.forecast.estimatedTuningPs));
    const budgetMs=Number((costs.reduce((a,b)=>a>b?a:b)+999999999n)/1000000000n);
    const plan=await store.tuneArithmeticPortfolio({...options,workload,budgetMs,planOnly:true});
    assert.equal(plan.initial.selected.length,1);
    assert.deepEqual(plan.groups.find(g=>g.status==="planned").functions,["c"]);
  }
  const actual=await store.tuneArithmeticPortfolio({...options,workload,budgetMs:0});
  assert.equal(actual.status,"completed");assert.deepEqual(actual.execution,[]);
  assert.equal(actual.groups.find(g=>g.functions.includes("alias")).status,"reused");
  assert.equal(store.find({limit:0}).revision,before);
  const single=await store.tuneArithmetic({...options,functionName:"b",expectedCalls:1e9,budgetMs:0});
  assert.equal(single.status,"deferred");
  await assert.rejects(store.tuneArithmeticPortfolio({...options,workload:[...workload,workload[0]],budgetMs:0}),/distinct functions/);
});
test("CLI and MCP expose a nonmutating forecast and optional amortized admission",async t=>{
  const dir=workspace(t),storePath=path.join(dir,"research"),store=openEvolutionStore(storePath);
  await learn(store);
  const source=path.join(dir,"f.gs"),costFile=path.join(dir,"profile.json"),workloadFile=path.join(dir,"workload.json");
  writeFileSync(workloadFile,JSON.stringify([{function:"f",expectedCalls:1e6}]));
  writeFileSync(source,"fn f(x:int,y:int)->int=x*x-y*y+7;");
  writeFileSync(costFile,JSON.stringify(plainProfile(profile)));
  const cli=fileURLToPath(new URL("../src/cli.mjs",import.meta.url));
  const result=spawnSync(process.execPath,[cli,"native-optimization",source,"--evolution-store",storePath,
    "--arithmetic-profile",costFile,"--tune","f","--timing-plan","--expected-calls","0"],{encoding:"utf8"});
  assert.equal(result.status,0,result.stderr);
  assert.equal(JSON.parse(result.stdout).timing.status,"forecast");
  assert.equal(store.find({kind:"timing",timingType:"arithmetic"}).total,0);
  const portfolio=spawnSync(process.execPath,[cli,"native-optimization",source,"--evolution-store",storePath,
    "--arithmetic-profile",costFile,"--tune-workload",workloadFile,"--timing-budget-ms","0","--timing-plan"],{encoding:"utf8"});
  assert.equal(portfolio.status,0,portfolio.stderr);
  assert.equal(JSON.parse(portfolio.stdout).timing.schema,"gs-code/arithmetic-tuning-portfolio-v1");
  const client=new Client({name:"arithmetic-economy-test",version:"1.0.0"});
  try{
    await client.connect(new StdioClientTransport({command:process.execPath,args:[
      fileURLToPath(new URL("../src/mcp-stdio.mjs",import.meta.url)),"--native-graph",source,
      "--evolution-store",storePath,"--arithmetic-profile",costFile]}));
    const first=await client.callTool({name:"gs_native_export",arguments:{expectedRevision:0,format:"optimization",function:"f",tune:true,expectedCalls:0,timingPlanOnly:true}});
    assert.notEqual(first.isError,true,JSON.stringify(first));assert.equal(first.structuredContent.timing.status,"forecast");
    const next=await client.callTool({name:"gs_native_export",arguments:{expectedRevision:0,format:"optimization",function:"f",tune:true,expectedCalls:0}});
    assert.notEqual(next.isError,true,JSON.stringify(next));assert.equal(next.structuredContent.timing.status,"deferred");
    assert.equal(next.structuredContent.revision,0);assert.equal(store.find({kind:"timing",timingType:"arithmetic"}).total,0);
    const portfolio=await client.callTool({name:"gs_native_export",arguments:{expectedRevision:0,format:"optimization",tune:true,
      timingWorkload:[{function:"f",expectedCalls:1e6}],timingBudgetMs:0,timingPlanOnly:true}});
    assert.notEqual(portfolio.isError,true,JSON.stringify(portfolio));
    assert.equal(portfolio.structuredContent.timing.schema,"gs-code/arithmetic-tuning-portfolio-v1");
    assert.equal(portfolio.structuredContent.revision,0);
    assert.equal(store.find({kind:"timing",timingType:"arithmetic"}).total,0);
  }finally{await client.close();}
});

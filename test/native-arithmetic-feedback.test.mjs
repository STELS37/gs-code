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
import {compileNativeModule,compileNativeBundle,nativeArithmeticTuningTarget} from "../src/native-codegen.mjs";
import {normalizeArithmeticProfile} from "../src/native-arithmetic-cost.mjs";
import {arithmeticTimingContext,selectMeasuredArithmetic,benchmarkArithmetic} from "../src/native-arithmetic-feedback.mjs";
import {openEvolutionStore,writeEvolutionCatalog,readEvolutionCatalog,portableEvolutionKind} from "../src/evolution.mjs";

const graph=s=>compileNative(s,{schema:nativeGraphSchema});
const before="fn diff(x:int,y:int)->int=x*x-y*y;";
const after="fn diff(x:int,y:int)->int=(x-y)*(x+y);";
const renamed="fn delta(a:int,b:int)->int=a*a-b*b;";
const load=source=>import("data:text/javascript,"+encodeURIComponent(source));
// A deliberately inaccurate fixture establishes that empirical feedback
// can overturn the cost model. It is not a claimed hardware calibration.
function profile(defaultBits=8192){
  return {schema:"gs-code/arithmetic-cost-profile-v1",target:"javascript-bigint",
    runtime:{engine:"v8",node:"fixture",v8:"fixture",arch:"x64",platform:"fixture"},
    limbBits:64,widths:[64,8192,16384],costs:{add:[10000,10000,10000],sub:[10000,10000,10000],
      neg:[10000,10000,10000],square:[10000,10000,10000],
      multiply:Array.from({length:3},()=>[10000000,10000000,10000000])},
    defaultBits,memoryWeight:0,minGainBps:1000};
}
function directory(t){
  const dir=mkdtempSync(path.join(tmpdir(),"gs-arithmetic-feedback-"));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));return dir;
}
async function learn(store){
  const receipt=await store.contribute({proposal:{area:"compiler",problem:"Exact square difference",hypothesis:"Factor two squares into one product"},
    baseline:before,candidate:after});
  assert.equal(receipt.status,"positive");return receipt;
}
const opts=(store,p=profile())=>({arithmeticProfile:p,rewrites:store.optimizationRules(),arithmeticFeedback:store.arithmeticFeedback()});

test("paired measurements require a robust objective gain and preserve the incumbent on noise",()=>{
  const rows=[{id:"baseline",times:[100,100,100,100,100,100,100,100,100],penalty:0},
    {id:"noisy",times:[1,2,3,4,5,120,130,140,150],penalty:0},
    {id:"reliable",times:[65,70,72,68,71,65,69,73,75],penalty:0}];
  assert.equal(selectMeasuredArithmetic(rows,"baseline",1000).selected.id,"reliable");
  assert.equal(selectMeasuredArithmetic(rows.slice(0,2),"baseline",1000).selected.id,"baseline");
  const memory=[{id:"baseline",times:[100,100,100,100,100],penalty:100},
    {id:"faster",times:[50,50,50,50,50],penalty:200},
    {id:"smaller",times:[120,120,120,120,120],penalty:0}];
  assert.equal(selectMeasuredArithmetic(memory,"baseline",1000).selected.id,"smaller");
});
test("timing context is positional, but distinguishes contracts, profiles and available mathematical laws",()=>{
  const p=normalizeArithmeticProfile(profile()),a=graph(before).functions[0],b=graph(renamed).functions[0];
  assert.equal(arithmeticTimingContext(a,p).key,arithmeticTimingContext(b,p).key);
  const bounded=graph("fn diff(x:int,y:int)->int requires x>=0=x*x-y*y;").functions[0];
  assert.notEqual(arithmeticTimingContext(a,p).key,arithmeticTimingContext(bounded,p).key);
  assert.notEqual(arithmeticTimingContext(a,p).key,arithmeticTimingContext(a,normalizeArithmeticProfile(profile(64))).key);
});
test("whole-body measurements are durable, independently checked and reusable across names and sessions",async t=>{
  const dir=directory(t),root=path.join(dir,"research"),store=openEvolutionStore(root),p=graph(before);
  const evidence=await learn(store),options=opts(store),initial=compileNativeModule(p,options);
  assert.equal(initial.optimization.changes.length,0);
  const measured=await store.tuneArithmetic({program:p,functionName:"diff",arithmeticProfile:options.arithmeticProfile,
    rewrites:options.rewrites,samples:128,repeats:11});
  assert.equal(measured.status,"measured");assert.equal(measured.reused,false);
  assert.equal(measured.record.kind,"timing");assert.equal(measured.record.body.measurements.length,2);
  assert.equal(store.find({kind:"timing",timingType:"arithmetic"}).total,1);
  assert.equal(store.find({timingType:"verification"}).total,1);
  assert.equal(store.find({kind:"timing"}).total,2);
  assert.equal(store.find({timingType:"machine"}).total,0);
  assert.equal(store.find({timingType:"arithmetic"}).items[0].timingType,"arithmetic");
  const previous=store.arithmeticFeedback();
  assert.equal(previous,store.arithmeticFeedback());
  const reopened=openEvolutionStore(root),r=graph(renamed),revision=reopened.find({limit:0}).revision;
  const again=await reopened.tuneArithmetic({program:r,functionName:"delta",...opts(reopened)});
  assert.equal(again.reused,true);assert.equal(again.record.id,measured.record.id);
  assert.equal(reopened.find({limit:0}).revision,revision);
  const compiled=compileNativeModule(r,opts(reopened));
  assert.equal(compiled.optimization.arithmeticFeedback[0].receipt,measured.record.id);
  const repeated=compileNativeModule(r,opts(reopened));
  assert.equal(repeated.optimization.arithmeticFeedback[0],compiled.optimization.arithmeticFeedback[0]);
  assert.ok(Object.isFrozen(repeated.optimization.arithmeticFeedback[0].measurements[0]));
  assert.equal(compiled.optimization.arithmeticFeedback[0].outcome,measured.record.body.outcome);
  if(measured.record.body.outcome==="improved")assert.ok(compiled.optimization.changes.some(r=>r.method==="research-polynomial"));
  const fn=(await load(compiled.source)).nativeFunctions.delta;
  for(const x of [0n,-9n,1n<<9000n])for(const y of [1n,-7n,1n<<8192n])assert.equal(fn(x,y),x*x-y*y);
  assert.equal(compiled.optimization.semanticHash,r.semanticHash);
  assert.equal(compileNativeModule(r,opts(reopened,profile(64))).optimization.arithmeticFeedback,undefined);
  assert.equal(compileNativeModule(r,{...opts(reopened),optimize:false}).optimization.arithmeticFeedback,undefined);
  // An inconsistent selected code identity cannot inject executable code.
  const bad=structuredClone(measured.record);bad.body.outcome="improved";bad.body.selected="0".repeat(64);
  assert.equal(compileNativeModule(r,{...opts(reopened),arithmeticFeedback:()=>bad}).optimization.arithmeticFeedback,undefined);
  const bundle=compileNativeBundle([r],opts(reopened));
  assert.equal(bundle.optimization.arithmeticFeedback[0].function,"delta");
  assert.equal(bundle.optimization.arithmeticFeedback[0].programIndex,0);
  // Local measurement provenance cannot be imported or published as a
  // remote claim that a benchmark ran on this host.
  const portable=store.exportBundle(evidence.proposal);
  assert.ok(portable.records.every(r=>portableEvolutionKind(r.kind)));
  assert.ok(!portable.records.some(r=>r.id===measured.record.id));
  const peer=openEvolutionStore(path.join(dir,"peer"));
  await assert.rejects(peer.importBundle({schema:portable.schema,records:[measured.record]}),/local research signals/);
  assert.throws(()=>writeEvolutionCatalog(path.join(dir,"catalog"),{schema:portable.schema,records:[measured.record]}),/local research signals/);
  const catalog=path.join(dir,"published");writeEvolutionCatalog(catalog,portable);
  writeFileSync(path.join(catalog,measured.record.id+".json"),JSON.stringify(measured.record));
  assert.throws(()=>readEvolutionCatalog(catalog),/local research signals/);
  // Fresh measurement is a new immutable snapshot. Ordinary reads never
  // run the timing loop, and old snapshots remain pinned.
  const fresh=await reopened.tuneArithmetic({program:p,functionName:"diff",...opts(reopened),fresh:true,samples:32,repeats:5});
  assert.equal(fresh.status,"measured");assert.equal(fresh.reused,false);
  assert.notEqual(fresh.record.id,measured.record.id);
  assert.equal(previous(measured.record.body.key).id,measured.record.id);
  assert.equal(reopened.arithmeticFeedback()(measured.record.body.key).id,fresh.record.id);
});
test("tuning resolves actual shared implementations and does not execute non-ring programs",async t=>{
  const store=openEvolutionStore(path.join(directory(t),"research"));await learn(store);
  const p=graph("fn f(x:int,y:int)->int=x*x-y*y; fn g(a:int,b:int)->int=a*a-b*b;");
  const target=nativeArithmeticTuningTarget(p,"g");
  const result=await store.tuneArithmetic({program:p,functionName:"g",...opts(store),samples:32,repeats:5});
  assert.equal(result.status,"measured");assert.equal(result.implementation,target.functionName);
  const actual=compileNativeModule(p,opts(store));
  assert.ok(actual.optimization.arithmeticFeedback.some(r=>r.function===target.functionName));
  const nonRing=graph("fn f(x:int)->int=x>=0 ? x : -x;");
  assert.equal(benchmarkArithmetic(nonRing,"f",profile()).status,"not-applicable");
  assert.equal(benchmarkArithmetic(graph("fn f(x:int)->int=x+1;"),"f",profile()).status,"no-alternatives");
  assert.equal(benchmarkArithmetic(graph(before),"diff",profile(65536)).status,"not-applicable");
});
test("CLI and MCP tuning share the existing local journal and preserve program revision",async t=>{
  const dir=directory(t),root=path.join(dir,"research"),source=path.join(dir,"p.gs"),costFile=path.join(dir,"profile.json");
  const store=openEvolutionStore(root);await learn(store);
  writeFileSync(source,before);writeFileSync(costFile,JSON.stringify(profile()));
  const cli=fileURLToPath(new URL("../src/cli.mjs",import.meta.url));
  const run=args=>{
    const r=spawnSync(process.execPath,[cli,...args,"--evolution-store",root,"--arithmetic-profile",costFile],{encoding:"utf8"});
    assert.equal(r.status,0,r.stderr);return r.stdout;
  };
  const first=JSON.parse(run(["native-optimization",source,"--tune","diff"]));
  assert.equal(first.timing.status,"measured");assert.equal(first.timing.reused,false);
  const again=JSON.parse(run(["native-optimization",source]));
  assert.equal(again.arithmeticFeedback[0].receipt,first.timing.record.id);
  const client=new Client({name:"arithmetic-feedback-test",version:"1.0.0"});
  try{
    await client.connect(new StdioClientTransport({command:process.execPath,args:[
      fileURLToPath(new URL("../src/mcp-stdio.mjs",import.meta.url)),"--native-graph",source,"--evolution-store",root,"--arithmetic-profile",costFile]}));
    const reply=await client.callTool({name:"gs_native_export",arguments:{expectedRevision:0,format:"optimization",function:"diff",tune:true}});
    assert.notEqual(reply.isError,true,JSON.stringify(reply));
    assert.equal(reply.structuredContent.revision,0);
    assert.equal(reply.structuredContent.timing.reused,true);
    assert.equal(reply.structuredContent.timing.record.id,first.timing.record.id);
    const normal=await client.callTool({name:"gs_native_export",arguments:{expectedRevision:0,format:"js",function:"diff"}});
    assert.notEqual(normal.isError,true,JSON.stringify(normal));
    const fn=(await load(normal.structuredContent.source)).nativeFunctions.diff;
    assert.equal(fn(100n,10n),9900n);
    const list=await client.callTool({name:"gs_evolution_find",arguments:{kind:"timing",timingType:"arithmetic",limit:1}});
    assert.notEqual(list.isError,true,JSON.stringify(list));assert.equal(list.structuredContent.total,1);
  }finally{await client.close();}
});

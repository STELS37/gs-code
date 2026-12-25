import test from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import {mkdtempSync,rmSync,writeFileSync} from "node:fs";
import {tmpdir} from "node:os";
import {fileURLToPath} from "node:url";
import {spawnSync} from "node:child_process";
import {Client} from "../src/zero-dep-mcp-client.mjs";
import {StdioClientTransport} from "../scripts/dev-js-tests/stdio-fixture.mjs";
import {compileNative,runNativeProgram} from "../src/native-language.mjs";
import {nativeGraphSchema,exportNativeProgramGraph} from "../src/native-program-codec.mjs";
import {compileNativeModule,compileNativeBundle,describeNativeOptimization} from "../src/native-codegen.mjs";
import {compileNativeMachine} from "../src/native-machine.mjs";
import {verifyNativeMachine} from "../src/native-machine-verify.mjs";
import {openEvolutionStore,writeEvolutionCatalog} from "../src/evolution.mjs";
import {createNativeEditSession} from "../src/native-edit-session.mjs";
import {certifyNativeRewrite,createNativeRewriteSet} from "../src/native-rewrite.mjs";
import {createEvolutionRewriteLookup} from "../src/evolution-rewrite.mjs";

const graph=source=>compileNative(source,{schema:nativeGraphSchema});
const wire=source=>exportNativeProgramGraph(graph(source));
const load=source=>import("data:text/javascript,"+encodeURIComponent(source));
const proposal=problem=>({area:"compiler",problem,hypothesis:"Independently certify the abstract integer-ring identity and choose the cheaper executable plan."});
const before="fn f(x:int,y:int)->int = x*x-y*y;";
const after="fn f(x:int,y:int)->int = (x-y)*(x+y);";
const machineSource="fn g(a:int,b:int)->int requires a>=0 && a<=100 && b>=0 && b<=100 = a*a-b*b;";
function workspace(t){
  const dir=mkdtempSync(path.join(tmpdir(),"gs-learned-optimizer-"));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));return dir;
}
async function learn(store,a=before,b=after,problem="Difference of squares",goals){
  return store.contribute({proposal:proposal(problem),baseline:wire(a),candidate:wire(b),...(goals?{goals}:{})});
}
function changed(module,name){return module.optimization.changes.find(r=>r.function===name&&r.method==="research-polynomial");}
test("abstract proof is independent of source contracts, spelling and unused argument positions",()=>{
  const a=graph(before).functions[0],b=graph(after).functions[0],rule=certifyNativeRewrite(a,b);
  assert.ok(rule);assert.match(rule.proof,/^[0-9a-f]{64}$/);
  const renamed=certifyNativeRewrite(graph("fn h(z:bool,p:int,q:int)->int=p*p-q*q;").functions[0],
    graph("fn h(z:bool,a:int,b:int)->int=(a-b)*(a+b);").functions[0]);
  assert.equal(rule.id,renamed.id);assert.equal(rule.proof,renamed.proof);
  const restricted=graph("fn f(x:int)->int requires x==0=x*x;").functions[0],
    coincident=graph("fn f(x:int)->int requires x==0=x;").functions[0];
  assert.equal(certifyNativeRewrite(restricted,coincident),undefined);
  const unbound=graph("fn f(x:int,y:int)->int=x*x+(y-y);").functions[0];
  assert.equal(certifyNativeRewrite(graph("fn f(x:int,y:int)->int=x*x;").functions[0],unbound),undefined);
  assert.throws(()=>createNativeRewriteSet([{rule:{...rule},experiment:"fake",evidence:"fake"}]),/Uncertified/);
});
test("portable research produces a cheaper ordinary compilation and preserves exact results and failure behavior",async t=>{
  const dir=workspace(t),author=openEvolutionStore(path.join(dir,"author")),peer=openEvolutionStore(path.join(dir,"peer"));
  const saved=await learn(author);assert.equal(saved.status,"positive");
  const catalog=path.join(dir,"catalog");writeEvolutionCatalog(catalog,author.exportBundle(saved.proposal));
  const imported=await peer.sync({peer:catalog});assert.equal(imported.divergentReceipts,0);
  const source=`
fn target(a:int,b:int,c:int)->int=(a+c)*(c+a)-(b-c)*(b-c);
fn plain(a:int,b:int)->int=a*a-b*b;
fn not_equal(a:int,b:int,c:int)->int=a*b-c*c;
fn leaf(x:int)->int requires x>=0=x;
fn strict(x:int,y:int)->int=leaf(x)*leaf(x)-y*y;
fn guarded(x:int,y:int)->int=x>=0 ? x*x-y*y : y*y-x*x;
fn use(a:int,b:int)->int=plain(a,b)+7;
`;
  const p=graph(source),ordinary=compileNativeModule(p),rewrites=peer.optimizationRules();
  assert.equal(rewrites.count,1);assert.equal(rewrites.rules[0].origins[0].experiment,saved.experiment);
  assert.equal(peer.optimizationRules(),rewrites);
  const pinned=peer.find({limit:0}).revision;
  const learned=compileNativeModule(p,{rewrites});
  for(const name of ["target","plain","guarded"]){
    const row=changed(learned,name);
    assert.ok(row,name+" "+JSON.stringify(learned.optimization.changes));
    assert.ok(row.afterCost<row.beforeCost);assert.equal(row.researchRules[0].rule,rewrites.rules[0].rule);
  }
  assert.equal(changed(learned,"not_equal"),undefined);
  assert.equal(changed(learned,"strict"),undefined);
  assert.equal(compileNativeModule(p,{rewrites,optimize:false}).source,compileNativeModule(p,{optimize:false}).source);
  const a=await load(ordinary.source),b=await load(learned.source);
  const values=[-11n,-1n,0n,3n,123456789012345678901234567890n];
  for(const x of values)for(const y of values){
    for(const name of ["plain","guarded","use"]){
      assert.equal(a.nativeFunctions[name](x,y),b.nativeFunctions[name](x,y));
      assert.equal(b.nativeFunctions[name](x,y),runNativeProgram(p,name,name==="guarded"?{x:String(x),y:String(y)}:{a:String(x),b:String(y)}));
    }
    for(const z of [-2n,7n])for(const name of ["target","not_equal"]){
      assert.equal(b.nativeFunctions[name](x,y,z),runNativeProgram(p,name,{a:String(x),b:String(y),c:String(z)}));
      assert.equal(a.nativeFunctions[name](x,y,z),b.nativeFunctions[name](x,y,z));
    }
  }
  assert.throws(()=>b.nativeFunctions.strict(-1n,3n),e=>e.callee==="leaf");
  assert.equal(a.semanticHash,p.semanticHash);assert.equal(b.semanticHash,p.semanticHash);
  assert.deepEqual(describeNativeOptimization(p,{rewrites}),learned.optimization);
  assert.equal(peer.find({limit:0}).revision,pinned);
  const bundled=compileNativeBundle([graph(before),graph(machineSource)],{rewrites});
  assert.ok(bundled.source.includes("export const nativePrograms"));
  assert.equal(compileNativeModule(p).source,ordinary.source);
  // A new equivalent contribution is canonicalized to the same rule.
  const second=await learn(peer,"fn h(a:int,b:int)->int=b*b-a*a;",
    "fn h(a:int,b:int)->int=(b-a)*(b+a);","Independent renamed discovery");
  assert.equal(second.status,"positive");
  const updated=peer.optimizationRules();
  assert.equal(updated.count,1);assert.equal(updated.rules[0].origins.length,2);
  assert.notEqual(updated.identity,rewrites.identity);assert.equal(rewrites.rules[0].origins.length,1);
  assert.equal(compileNativeModule(p,{rewrites}).source,learned.source);
});
test("positive source-specific coincidences and negative or task-changing experiments do not become compiler laws",async t=>{
  const store=openEvolutionStore(path.join(workspace(t),"store"));
  const coincident=await learn(store,"fn f(x:int)->int requires x==0=x*x;",
    "fn f(x:int)->int requires x==0=x;","Source-specific coincidence");
  assert.equal(coincident.status,"positive");
  const negative=await learn(store,"fn f(x:int)->int=x+1;","fn f(x:int)->int=x+2;","False linear identity");
  assert.equal(negative.status,"negative");
  const nonlinear=await learn(store,before,"fn f(x:int,y:int)->int=(x-y)*(x-y);","False nonlinear identity");
  assert.notEqual(nonlinear.status,"positive");
  const repair=await learn(store,"fn f(x:int)->int=x+1;","fn f(x:int)->int=x+2;",
    "Changed intended result",["f = before.result+1"]);
  assert.equal(repair.status,"positive");
  assert.equal(store.optimizationRules(),undefined);
  const p=graph(before);
  assert.equal(compileNativeModule(p,{rewrites:{identity:"not certified",rules:[]}}).source,compileNativeModule(p).source);
});
test("evidence updates invalidate a derived snapshot without repeating immutable rule proofs",()=>{
  const a=graph(before),b=graph(after),ex={id:"ex",baseline:"a",candidate:"b"};
  let verdict="positive",reads=0;
  const lookup=createEvolutionRewriteLookup({experiments:["ex"],summary:key=>key==="ex"?ex:undefined,
    read:key=>{reads++;return key==="a"?a:b;},readProgram:p=>p,
    evidenceFor:()=>[{id:"receipt",verdict,evaluator:"current"}],evaluatorIdentity:()=>"current"});
  const first=lookup.snapshot(1);assert.equal(first.count,1);assert.equal(reads,2);
  assert.equal(lookup.snapshot(1),first);
  assert.equal(lookup.snapshot(2),first);assert.equal(reads,2);
  verdict="negative";assert.equal(lookup.snapshot(3),undefined);assert.equal(reads,2);
  assert.equal(first.count,1);
  verdict="positive";assert.equal(lookup.snapshot(4).identity,first.identity);assert.equal(reads,2);
});
test("learned machine candidate competes with ordinary schedules on all existing scalar targets",async t=>{
  const store=openEvolutionStore(path.join(workspace(t),"store")),p=graph(machineSource);
  const targets=["x86_64-sysv","armv7m-thumb","riscv32-ilp32"];
  const ordinary=targets.map(target=>compileNativeMachine(p,"g",{target}));
  const saved=await learn(store);assert.equal(saved.status,"positive");
  const rewrites=store.optimizationRules();
  const learned=targets.map(target=>compileNativeMachine(p,"g",{target,rewrites}));
  for(const [i,target] of targets.entries()){
    const r=learned[i],base=ordinary[i];
    assert.equal(r.evidence.status,"verified");
    assert.ok(r.selection.estimatedCost<=base.selection.estimatedCost);
    assert.equal(verifyNativeMachine(p,"g",Buffer.from(r.hex,"hex"),{target,width:r.evidence.width,
      interpretation:r.evidence.interpretation}).status,"verified");
    assert.deepEqual(compileNativeMachine(p,"g",{target}),base);
    if(target!=="armv7m-thumb"){
      assert.equal(r.selection.method,"research-polynomial");assert.ok(r.selection.estimatedCost<base.selection.estimatedCost);
      assert.equal(r.selection.researchRules[0].origins[0].experiment,saved.experiment);
    }
  }
});
test("existing MCP exports and explicit CLI compilation use the same local rule snapshot",async t=>{
  const dir=workspace(t),storePath=path.join(dir,"research"),store=openEvolutionStore(storePath);
  const source=path.join(dir,"g.gs");writeFileSync(source,machineSource);
  const saved=await learn(store);assert.equal(saved.status,"positive");
  const rewrites=store.optimizationRules(),session=await createNativeEditSession({source:machineSource,research:store,solver:"native"});
  try{
    const request={expectedRevision:0,format:"optimization",function:"g",limit:10};
    const r=await session.export(request),base=await session.export({...request,reuseResearch:false});
    assert.equal(r.research.identity,rewrites.identity);
    assert.equal(r.optimization.changes[0].method,"research-polynomial");
    assert.equal(base.research,undefined);assert.ok(!base.optimization.changes.some(r=>r.researchRules));
    assert.equal((await session.status({limit:0})).revision,0);
  }finally{await session.close();}
  const client=new Client({name:"learned-compiler-test",version:"1.0.0"});
  try{
    await client.connect(new StdioClientTransport({command:process.execPath,args:[
      fileURLToPath(new URL("../src/mcp-stdio.mjs",import.meta.url)),"--native-graph",source,"--evolution-store",storePath]}));
    const reply=await client.callTool({name:"gs_native_export",arguments:{expectedRevision:0,format:"optimization",function:"g"}});
    assert.notEqual(reply.isError,true,JSON.stringify(reply));
    assert.equal(reply.structuredContent.research.identity,rewrites.identity);
    assert.equal(reply.structuredContent.optimization.changes[0].method,"research-polynomial");
  }finally{await client.close();}
  // A fresh default store loads the bundled research locally on demand.
  const defaultClient=new Client({name:"default-learned-compiler-test",version:"1.0.0"});
  try{
    await defaultClient.connect(new StdioClientTransport({command:process.execPath,args:[
      fileURLToPath(new URL("../src/mcp-stdio.mjs",import.meta.url)),"--native-graph",source],
      env:{GS_CODE_EVOLUTION_STORE:path.join(dir,"default-research"),GS_CODE_EVOLUTION_PEERS:"[]"}}));
    const reply=await defaultClient.callTool({name:"gs_native_export",arguments:{expectedRevision:0,format:"optimization",function:"g"}});
    assert.notEqual(reply.isError,true,JSON.stringify(reply));
    assert.ok(reply.structuredContent.research.rules>=1);
    assert.equal(reply.structuredContent.optimization.changes[0].method,"research-polynomial");
  }finally{await defaultClient.close();}
  const cli=fileURLToPath(new URL("../src/cli.mjs",import.meta.url)),run=args=>{
    const r=spawnSync(process.execPath,[cli,...args,"--evolution-store",storePath],{encoding:"utf8"});
    assert.equal(r.status,0,r.stderr);return r.stdout;
  };
  const info=JSON.parse(run(["native-optimization",source]));
  assert.equal(info.changes[0].method,"research-polynomial");
  const js=await load(run(["native-emit-js",source]));assert.equal(js.nativeFunctions.g(9n,4n),65n);
  const machine=JSON.parse(run(["native-machine",source,"g","--target","x86_64-sysv"]));
  assert.equal(machine.selection.method,"research-polynomial");assert.equal(machine.evidence.status,"verified");
});

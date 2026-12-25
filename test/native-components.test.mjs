import test from "node:test";
import assert from "node:assert/strict";
import {mkdtempSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import path from "node:path";
import {fileURLToPath} from "node:url";
import {Client} from "../src/zero-dep-mcp-client.mjs";
import {StdioClientTransport} from "../scripts/dev-js-tests/stdio-fixture.mjs";
import {compileNative,validateNativeProgram,runNativeProgram} from "../src/native-language.mjs";
import {nativeGraphSchema} from "../src/native-program-codec.mjs";
import {applyNativeEdits,nativeEditDelta,nativeNode,createNativeEditSession} from "../src/native-edit-session.mjs";
import {nativeComponentIndex,exportNativeComponent,linkNativeComponent,declarationOperation} from "../src/native-components.mjs";
import {mergeNativePrograms} from "../src/native-edit-session.mjs";
import {openNativeStore,migrateNativeStore} from "../src/native-store.mjs";
import {createNativeVerifier,verifyNativeRelationCertificate,compileNativeTask} from "../src/native-proof.mjs";

const graph=source=>compileNative(source,{schema:nativeGraphSchema});
const step="fn step(s:int,i:int)->int ensures result==s+2=s+2;";
const algorithm=step+" fn solve(n:int)->int requires n>=0 ensures result==2*n=iterate(step,n,0);";
const renamed="fn irrelevant(x:int)->int=x*19; fn run(m:int)->int requires m>=0 ensures result==2*m=iterate(next,m,0); fn next(a:int,j:int)->int ensures result==a+2=a+2;";
const baseline="fn f(n:int)->int requires n>=0 ensures result>=0=0; fn g(n:int)->int requires n>=0 ensures result>=0=1; fn other(x:int)->int ensures result==3*x=x*3;";
const bodyTarget=name=>({function:name,section:"body",path:[]});
const operation=(p,name,component=algorithm,entry="solve",argument="n")=>({kind:"link-component",target:bodyTarget(name),
  expectedNode:nativeNode(p,bodyTarget(name)).nodeHash,component,entry,arguments:[{op:"var",name:argument}]});
const fixture=t=>{
  const root=mkdtempSync(path.join(tmpdir(),"gs-components-")),dir=path.join(root,"project");
  t.after(()=>rmSync(root,{recursive:true,force:true}));return {root,dir};
};
const open=dir=>createNativeEditSession({store:openNativeStore(dir),solver:"native",proofSpace:false});
function initialize(dir,program){
  const s=openNativeStore(dir);try{s.initialize(program);}finally{s.close();}
}
async function connect(dir){
  const client=new Client({name:"gs-component-test",version:"1"});
  await client.connect(new StdioClientTransport({command:process.execPath,args:[
    fileURLToPath(new URL("../src/mcp-stdio.mjs",import.meta.url)),"--native-store",dir,"--evolution-store",dir+".research"]}));
  return {call:async(name,args={})=>{
    const r=await client.callTool({name,arguments:args});assert.notEqual(r.isError,true,JSON.stringify(r));return r.structuredContent;
  },close:()=>client.close()};
}

test("portable component graphs omit unrelated declarations and have canonical names across projects",()=>{
  const a=exportNativeComponent(graph(algorithm),"solve"),b=exportNativeComponent(graph(renamed),"run");
  assert.deepEqual(a,b);assert.equal(a.functions,2);
  assert.ok(!JSON.stringify(a).includes("irrelevant"));
  const p=validateNativeProgram(a.program);
  assert.equal(runNativeProgram(p,a.entry,{gs_arg_0:5n}),10n);
  assert.equal(nativeComponentIndex(p).get(a.entry).identity,a.identity);
  const base=graph(baseline),once=applyNativeEdits(base,[operation(base,"f",a.program,a.entry)]);
  const twice=applyNativeEdits(once,[operation(once,"g",renamed,"run")]);
  assert.equal(twice.functions.length,base.functions.length+2);
  assert.equal(twice.functions[0].body.callee,twice.functions[1].body.callee);
  assert.equal(runNativeProgram(twice,"f",{n:7n}),14n);
  assert.equal(runNativeProgram(twice,"g",{n:9n}),18n);
  assert.equal(runNativeProgram(twice,"other",{x:7n}),21n);
  const delta=nativeEditDelta(base,twice);
  assert.equal(delta.filter(op=>op.kind==="declare-function").length,2);
  assert.equal(applyNativeEdits(base,delta).semanticHash,twice.semanticHash);
  const plan=linkNativeComponent(twice,algorithm,"solve",{caller:"g"});
  assert.equal(plan.declarations.length,0);
  assert.equal(plan.entry,twice.functions[0].body.callee);
});

test("component identity includes full contracts and transitive dependencies; existing exact declarations are reused",()=>{
  const component=graph(algorithm),id=nativeComponentIndex(component).get("solve").identity;
  const changed=graph(algorithm.replaceAll("s+2","s+3").replaceAll("2*n","3*n"));
  assert.notEqual(nativeComponentIndex(changed).get("solve").identity,id);
  const differentContract=graph(algorithm.replace("ensures result==s+2","ensures result>=s"));
  assert.notEqual(nativeComponentIndex(differentContract).get("solve").identity,id);
  const local=graph(baseline+" "+step.replace("step","local_step"));
  const plan=linkNativeComponent(local,component,"solve",{caller:"f"});
  assert.equal(plan.declarations.length,1);
  assert.equal(plan.bindings.find(b=>b.source==="step").name,"local_step");
  assert.equal(plan.declarations[0].body.callee,"local_step");
  const mismatched=linkNativeComponent(graph(baseline+" "+step.replace("step","local_step").replace("ensures result==s+2","ensures result>=s")),component,"solve",{caller:"f"});
  assert.equal(mismatched.declarations.length,2);
  const self=graph("fn f(n:int)->int=n+1; fn h(n:int)->int=f(n);");
  const resolved=linkNativeComponent(self,"fn src(x:int)->int=x+1; fn out(x:int)->int=src(x);","out",{caller:"f"});
  assert.equal(resolved.declarations.length,2);
  assert.ok(resolved.declarations.every(f=>f.name!=="f"&&f.name!=="h"));
  const next=applyNativeEdits(self,[operation(self,"f","fn src(x:int)->int=x+1; fn out(x:int)->int=src(x);","out")]);
  assert.equal(runNativeProgram(next,"h",{n:2n}),3n);
});

test("declarations are atomic typed additions and merge independently without guessing same-name conflicts",()=>{
  const base=graph(baseline),left=applyNativeEdits(base,[operation(base,"f")]),right=applyNativeEdits(base,[operation(base,"g",renamed,"run")]);
  const merged=mergeNativePrograms(base,left,right);
  assert.equal(merged.status,"merged");assert.equal(merged.program.functions.length,5);
  assert.equal(merged.program.functions[0].body.callee,merged.program.functions[1].body.callee);
  const extra=declarationOperation(graph("fn added(x:int)->int=x+1;").functions[0]);
  const a=applyNativeEdits(base,[extra]),b=applyNativeEdits(base,[declarationOperation(graph("fn added(x:int)->int=x+2;").functions[0])]);
  const conflict=mergeNativePrograms(base,a,b);
  assert.equal(conflict.status,"conflict");assert.equal(conflict.conflicts[0].target.section,"declaration");
  assert.equal(mergeNativePrograms(base,a,a).program.semanticHash,a.semanticHash);
  assert.throws(()=>applyNativeEdits(a,[extra]),/occupied native declaration/);
  assert.throws(()=>applyNativeEdits(base,[{...extra,declaration:{...extra.declaration,requiresCount:100}}]),/declaration roots/);
  assert.throws(()=>applyNativeEdits(base,[{...operation(base,"f"),expectedNode:"0".repeat(64)}]),/Stale native expression/);
  assert.throws(()=>applyNativeEdits(base,[{...operation(base,"f"),arguments:[{op:"literal",value:true}]}]),/argument types/);
  const bad=declarationOperation(graph("fn wrong(x:int)->int=x;").functions[0]);bad.declaration.resultType="bool";
  assert.throws(()=>applyNativeEdits(base,[bad]),/body type/);
});

test("independent MCP agents compose a shared iteration component and recover the identical graph after migration",async t=>{
  const {root,dir}=fixture(t),base=graph(baseline);initialize(dir,base);
  let a=await connect(dir),b=await connect(dir),left,right;
  try{
    left=await a.call("gs_native_preview",{expectedRevision:0,goals:["f=2*n"],intendedChanges:["f"],operations:[operation(base,"f")]});
    assert.equal(left.taskGoals.status,"proven",JSON.stringify(left));
    assert.equal(left.status,"proven",JSON.stringify(left));
    right=await b.call("gs_native_preview",{expectedRevision:0,goals:["g=2*n"],intendedChanges:["g"],operations:[operation(base,"g",renamed,"run")]});
    assert.equal(right.taskGoals.status,"proven");assert.equal(right.status,"proven");
    const exported=await a.call("gs_native_export",{expectedRevision:0,id:left.id,format:"component",function:"f"});
    assert.equal(exported.functions,3);assert.ok(exported.identity);
    assert.equal(exported.program.semanticHash,validateNativeProgram(exported.program).semanticHash);
    const details=await a.call("gs_native_memory",{id:left.handoffId});
    assert.ok(JSON.stringify(details).includes("declare-function"));
  }finally{await Promise.all([a.close(),b.close()]);}
  const c=await connect(dir);
  let committedHash;
  try{
    const request={handoffIds:[left.handoffId,right.handoffId]};
    const combined=await c.call("gs_native_compose",request);
    assert.equal(combined.status,"composed",JSON.stringify(combined));assert.equal(combined.revision,1);
    assert.equal(combined.taskGoals.length,2);assert.ok(combined.taskGoals.every(g=>g.status==="proven"));
    assert.equal(combined.behaviorImpact.unexpectedChanges,0);
    assert.equal(combined.behaviorImpact.added,2);
    const status=await c.call("gs_native_status",{limit:0});
    assert.equal(status.functionCount,5);committedHash=status.semanticHash;
    assert.equal((await c.call("gs_native_run",{expectedRevision:1,function:"g",arguments:{n:11}})).value,"22");
    assert.equal((await c.call("gs_native_compose",request)).status,"already-integrated");
    assert.equal((await c.call("gs_native_memory",{kind:"handoff",state:"integrated",limit:0})).total,2);
  }finally{await c.close();}
  const destination=path.join(root,"migrated");
  assert.equal(migrateNativeStore(dir,destination).memoryRecords,4);
  const reopened=await open(destination);
  try{
    assert.equal((await reopened.status({limit:0})).semanticHash,committedHash);
    const p=validateNativeProgram((await reopened.export({expectedRevision:1,format:"graph"})).program);
    assert.equal(p.functions.length,5);assert.equal(runNativeProgram(p,"f",{n:5n}),10n);
    const verifier=await createNativeVerifier({solver:"native",proofSpace:false});
    try{
      const goals=["f=2*n","g=2*n"];
      assert.equal((await verifier.verifyGoals(base,p,goals)).status,"proven");
      for(const goal of compileNativeTask(base,goals).goals){
        const selector={kind:"goal",goal},proof=await verifier.relationCertificate(base,p,selector);
        assert.equal(proof.status,"available");
        assert.equal(verifyNativeRelationCertificate(base,p,selector,proof.certificate).status,"verified");
      }
    }finally{await verifier.close();}
  }finally{await reopened.close();}
});

test("component linking preserves partial calls and rejects incorrect local contracts and collateral behavior",async t=>{
  const p=graph("fn f(n:int)->int requires n>=0 ensures result>=0=0; fn caller(n:int)->int requires n>=0 ensures result>=0=f(n);");
  const s=await createNativeEditSession({program:p,solver:"native",proofSpace:false});
  try{
    const result=await s.preview({expectedRevision:0,goals:["f=2*n"],intendedChanges:["f"],operations:[operation(p,"f")]});
    assert.equal(result.status,"proven");assert.equal(result.taskGoals.status,"proven");
    assert.equal(result.behaviorImpact.unexpectedChanges,1);
    assert.equal(result.behaviorImpact.functions.find(f=>f.name==="caller").status,"changed");
    const partial=await s.preview({expectedRevision:0,intendedChanges:["f"],operations:[operation(p,"f",
      "fn solve(n:int)->int requires n>=2 ensures result==n=n;")]});
    assert.equal(partial.status,"failed");
    assert.equal(partial.affected.find(f=>f.name==="f").after,"failed");
    assert.equal((await s.status({limit:0})).revision,0);
  }finally{await s.close();}
});

test("atomic linking does not borrow a declaration changed by a later edit",()=>{
  const base=graph("fn f(n:int)->int=0; fn g(n:int)->int=n+1; fn h(n:int)->int=g(n);");
  const component="fn inner(x:int)->int=x+1; fn out(x:int)->int=inner(x);";
  const edit={kind:"replace-expression",target:bodyTarget("g"),
    expectedNode:nativeNode(base,bodyTarget("g")).nodeHash,
    expression:graph("fn g(n:int)->int=n+2;").functions[0].body};
  const next=applyNativeEdits(base,[operation(base,"f",component,"out"),edit]);
  assert.equal(next.functions.length,base.functions.length+2);
  assert.equal(runNativeProgram(next,"f",{n:5n}),6n);
  assert.equal(runNativeProgram(next,"g",{n:5n}),7n);
  assert.equal(runNativeProgram(next,"h",{n:5n}),7n);
  assert.notEqual(next.functions.find(f=>f.name==="f").body.callee,"h");
});

test("independent agents compose compact source deltas as ordinary durable semantic handoffs",async t=>{
  const {dir}=fixture(t),base=graph("fn f(n:int)->int requires n>=0 ensures result>=0=0; fn g(n:int)->int requires n>=0 ensures result>=0=0;");
  initialize(dir,base);
  const a=await connect(dir),b=await connect(dir);let left,right;
  try{
    const context=await a.call("gs_native_context",{names:["f"],transport:"source"});
    assert.equal(context.revision,0);assert.equal(context.transport,"source");
    left=await a.call("gs_native_preview",{expectedRevision:context.revision,
      source:"f = twice(n); fn twice(n:int)->int ensures result==2*n;",goals:["f = 2*n"],intendedChanges:["f"]});
    right=await b.call("gs_native_preview",{expectedRevision:0,
      source:"g = plus(n); fn plus(n:int)->int ensures result==n+3;",goals:["g = n+3"],intendedChanges:["g"]});
    for(const r of [left,right]){
      assert.equal(r.status,"proven");assert.equal(r.taskGoals.status,"proven");
      assert.ok(r.handoffId);assert.equal(r.sourceParses,1);
    }
    const handoff=await a.call("gs_native_memory",{id:left.handoffId});
    assert.ok(JSON.stringify(handoff).includes("declare-function"));
    assert.ok(JSON.stringify(handoff).includes("expectedNode"));
    assert.equal((await a.call("gs_native_status",{limit:0})).revision,0);
  }finally{await Promise.all([a.close(),b.close()]);}
  const c=await connect(dir);
  try{
    const request={handoffIds:[left.handoffId,right.handoffId]},combined=await c.call("gs_native_compose",request);
    assert.equal(combined.status,"composed",JSON.stringify(combined));
    assert.equal(combined.revision,1);assert.equal(combined.taskGoals.length,2);
    assert.ok(combined.taskGoals.every(g=>g.status==="proven"));
    assert.equal(combined.behaviorImpact.unexpectedChanges,0);
    assert.equal((await c.call("gs_native_run",{expectedRevision:1,function:"f",arguments:{n:7}})).value,"14");
    assert.equal((await c.call("gs_native_run",{expectedRevision:1,function:"g",arguments:{n:7}})).value,"10");
    assert.equal((await c.call("gs_native_compose",request)).status,"already-integrated");
  }finally{await c.close();}
});

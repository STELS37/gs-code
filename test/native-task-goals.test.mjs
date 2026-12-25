import test from "node:test";
import assert from "node:assert/strict";
import {compileNative,runNativeProgram,validateNativeExpression,evaluateNative} from "../src/native-language.mjs";
import {encodeNativeExpressionGraph,decodeNativeExpressionGraph,nativeExpressionGraphStats,evaluateNativeGraph,nativeExpressionGraphHash,shareNativeExpressionRoots} from "../src/native-expression-graph.mjs";
import {createNativeVerifier,compileNativeTask,describeNativeGoals,verifyNativeRelationCertificate,restoreNativeTask,reuseEstablishedNativeContracts} from "../src/native-proof.mjs";
import {createNativeEditSession,nativeNode,applyNativeEdits} from "../src/native-edit-session.mjs";
import {hashObject} from "../src/snapshot.mjs";
import {nativeTaskId} from "../src/native-program-journal.mjs";
import {openNativeStore} from "../src/native-state.mjs";
import {Client} from "../src/zero-dep-mcp-client.mjs";
import {StdioClientTransport} from "../scripts/dev-js-tests/stdio-fixture.mjs";
import {fileURLToPath} from "node:url";
import {mkdtempSync,readFileSync,writeFileSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import path from "node:path";

const literal=value=>({op:"literal",value}),variable=name=>({op:"var",name});
const op=(op,...args)=>({op,args});
const before=variable("before.result"),after=variable("after.result"),x=variable("arg.x");
const increment=(amount=1)=>({function:"f",ensures:[op("eq",after,op("add",before,literal(amount)))]});
const source="fn f(x:int) -> int ensures result >= x = x + 1; fn g(x:int) -> int ensures result >= x = f(x);";
const target={function:"f",section:"body",path:[1]};
const replace=(node,value,targetNode=target)=>({kind:"replace-expression",target:targetNode,expectedNode:node.nodeHash,expression:literal(value)});
const temp=t=>{const d=mkdtempSync(path.join(tmpdir(),"gs-native-task-"));t.after(()=>rmSync(d,{recursive:true,force:true}));return d;};

test("task intent distinguishes incorrect but independently proven edits and is fixed across alternatives",async()=>{
  const s=await createNativeEditSession({source});
  try{
    const goals=[increment()];
    const task=await s.defineTask({expectedRevision:0,goals});
    goals[0].ensures=[literal(true)]; // caller mutation cannot change the registered task
    const node=await s.inspect({expectedRevision:0,target});
    const args={expectedRevision:0,taskId:task.taskId,intendedChanges:["f"],limit:0};
    const wrong=await s.preview({...args,operations:[replace(node,3)]});
    assert.equal(wrong.status,"proven");assert.equal(wrong.taskGoals.status,"failed");
    assert.equal(wrong.taskGoals.total,1);assert.equal(wrong.taskGoals.goals.length,0);
    const detail=await s.status({expectedRevision:0,id:wrong.id});
    const witness=detail.taskGoals.goals[0].counterexample;
    assert.equal(BigInt(witness.after.value)-BigInt(witness.before.value),2n);
    assert.deepEqual(witness.failedPostconditions,[1]);
    const good=await s.preview({...args,operations:[replace(node,2)]});
    assert.equal(good.status,"proven");assert.equal(good.taskGoals.status,"proven");
    assert.equal(good.taskGoals.goalsHash,task.goalsHash);
    assert.equal(good.taskGoals.definitionReused,true);
    const loaded=await s.defineTask({expectedRevision:0,taskId:task.taskId});
    assert.deepEqual(loaded,task);
    assert.notDeepEqual(loaded.definition[0].ensures,goals[0].ensures);
    assert.equal(good.taskGoals.externalChecked,0);
    assert.equal(good.behaviorImpact.unexpectedChanges,1);
    const repeat=await s.preview({...args,operations:[replace(node,2)]});
    assert.equal(repeat.id,good.id);assert.equal(repeat.taskGoals.checked,0);
    assert.equal(repeat.taskGoals.reused,1);
    const different=await s.preview({expectedRevision:0,goals:[increment(2)],operations:[replace(node,2)]});
    assert.notEqual(different.id,good.id);assert.equal(different.taskGoals.status,"failed");
    assert.equal((await s.status({expectedRevision:0,id:good.id})).taskGoals.status,"proven");
    const accepted=await s.accept({expectedRevision:0,id:good.id});
    assert.equal(accepted.taskGoals.status,"proven");
    assert.equal(accepted.taskId,task.taskId);
    await assert.rejects(s.preview({expectedRevision:1,taskId:task.taskId,operations:[replace(node,2)]}),/task not found/);
  }finally{await s.close();}
});

test("explicit input domains distinguish added admissible inputs, undefined behavior and empty goals",async()=>{
  const v=await createNativeVerifier({solver:"native"});
  try{
    const old=compileNative("fn f(x:int) -> int requires x >= 0 = x;");
    const wide=compileNative("fn f(y:int) -> int = y;");
    const goal={function:"f",when:op("lt",x,literal(0)),ensures:[op("eq",after,x)]};
    const absent=await v.verifyGoals(old,wide,[goal]);
    assert.equal(absent.status,"not-established");
    assert.equal(absent.goals[0].status,"unreachable");
    const expanded={...goal,domain:"inputs"};
    assert.equal((await v.verifyGoals(old,wide,[expanded])).status,"proven");
    const unchanged=await v.verifyGoals(old,old,[expanded]);
    assert.equal(unchanged.status,"failed");
    assert.equal(unchanged.goals[0].counterexample.failure,"candidate-undefined");
    const relative={...expanded,ensures:[op("eq",after,before)]};
    const missing=await v.verifyGoals(old,wide,[relative]);
    assert.equal(missing.status,"failed");
    assert.equal(missing.goals[0].counterexample.failure,"baseline-undefined");
    await assert.rejects(v.verifyGoals(old,wide,[{...goal,when:before}]),/unknown expression or variable/);
    await assert.rejects(v.verifyGoals(old,wide,[{...goal,ensures:[literal(1)]}]),/expression type/);
    await assert.rejects(v.verifyGoals(old,wide,[{...goal,domain:null}]),/Unknown task goal domain/);
    assert.throws(()=>describeNativeGoals(old,[{...goal,function:"missing"}]),/Unknown goal function/);
    const boolOld=compileNative("fn f(x:bool) -> bool = x;");
    const boolNew=compileNative("fn f(y:bool) -> bool = !y;");
    assert.equal((await v.verifyGoals(boolOld,boolNew,[{function:"f",ensures:[op("ne",before,after)]}])).status,"proven");
  }finally{await v.close();}
});

test("goal obligations are shared only when typed semantics match; unknown remains unresolved",async()=>{
  const v=await createNativeVerifier({solver:"native"});
  try{
    const a=compileNative("fn f(x:int) -> int = x + 1; fn g(y:int) -> int = f(y);");
    const b=compileNative("fn f(x:int) -> int = x + 2; fn g(y:int) -> int = f(y);");
    const goals=[increment(),{...increment(),function:"g"}];
    const definition=compileNativeTask(a,goals);
    assert.ok(Object.isFrozen(definition.goals[0].ensures));
    const r=await v.verifyGoals(a,b,definition);
    assert.equal(r.definitionReused,true);
    await assert.rejects(v.verifyGoals(b,b,definition),/baseline mismatch/);
    await assert.rejects(v.verifyGoals(a,b,structuredClone(definition)),/nonempty native task goals/);
    assert.equal(r.status,"proven");
    assert.equal(r.checked,1);assert.equal(r.reused,1);
    assert.notEqual(r.goals[0].goalHash,r.goals[1].goalHash);
    assert.equal(r.goals[0].obligationHash,r.goals[1].obligationHash);
    const c=compileNative("fn f(x:int,y:int) -> int requires x >= 0 && y >= 0 = x*y;");
    const n=await v.verifyGoals(c,c,[{function:"f",ensures:[op("gte",after,literal(0))]}]);
    assert.equal(n.status,"not-established");assert.equal(n.goals[0].status,"unknown");
    assert.equal((await v.verifyGoals(c,c,[{function:"f",ensures:[op("gte",after,literal(0))]}])).checked,1);
  }finally{await v.close();}
});

test("merged task goals remain relative to the original revision rather than the latest head",async t=>{
  const file=path.join(temp(t),"program.sqlite");
  const initial=compileNative("fn f(x:int) -> int ensures result >= x = (x + 1) + 1;");
  const store=openNativeStore(file);store.initialize(initial);store.close();
  const a=await createNativeEditSession({store:openNativeStore(file)});
  const b=await createNativeEditSession({store:openNativeStore(file)});
  try{
    const left={function:"f",section:"body",path:[0,1]},right={function:"f",section:"body",path:[1]};
    const l=await a.inspect({expectedRevision:0,target:left});
    const r=await b.inspect({expectedRevision:0,target:right});
    const p=await a.preview({expectedRevision:0,operations:[replace(l,2,left)]});
    const task=await b.defineTask({expectedRevision:0,goals:[increment()]});
    const q=await b.preview({expectedRevision:0,taskId:task.taskId,operations:[replace(r,2,right)]});
    assert.equal(q.taskGoals.status,"proven");
    await a.accept({expectedRevision:0,id:p.id});
    const review=await b.merge({expectedRevision:0,id:q.id,previewOnly:true});
    assert.equal(review.status,"merge-preview");assert.equal(review.taskGoals.status,"failed");
    assert.equal(review.currentRevision,1);
    const observed=openNativeStore(file);
    try{assert.equal(observed.head().revision,1);}finally{observed.close();}
    assert.equal((await b.status({limit:0})).revision,0);
    const merged=await b.merge({expectedRevision:0,id:q.id});
    assert.equal(merged.status,"merged"); // existing explicit acceptance semantics
    assert.equal(merged.proofStatus,"proven");
    assert.equal(merged.taskGoals.baseline,initial.semanticHash);
    assert.equal(merged.taskGoals.status,"failed");
    const w=merged.taskGoals.goals[0].counterexample;
    assert.equal(BigInt(w.after.value)-BigInt(w.before.value),2n);
  }finally{await b.close();await a.close();}
});

test("standard MCP defines a goal separately and returns task evidence with pagination",async t=>{
  const file=path.join(temp(t),"input.gs");writeFileSync(file,source);
  const client=new Client({name:"task-test",version:"1.0.0"});
  const call=async(name,args)=>{
    const r=await client.callTool({name,arguments:args});
    assert.notEqual(r.isError,true,JSON.stringify(r));return r.structuredContent;
  };
  try{
    const entry=fileURLToPath(new URL("../src/mcp-stdio.mjs",import.meta.url));
    await client.connect(new StdioClientTransport({command:process.execPath,args:[entry,"--native",file]}));
    const task=await call("gs_native_task",{expectedRevision:0,goals:[increment(),{...increment(),function:"g"}]});
    const definition=await call("gs_native_task",{expectedRevision:0,taskId:task.taskId,offset:1,limit:1});
    assert.equal(definition.definition[0].function,"g");
    assert.equal(definition.total,2);
    const node=await call("gs_native_inspect",{expectedRevision:0,target});
    const p=await call("gs_native_preview",{expectedRevision:0,taskId:task.taskId,operations:[replace(node,2)],limit:1});
    assert.equal(p.taskGoals.status,"proven");assert.equal(p.taskGoals.remaining,1);
    const detail=await call("gs_native_status",{expectedRevision:0,id:p.id,offset:1,limit:1});
    assert.equal(detail.taskGoals.goals[0].function,"g");
    assert.equal(detail.taskGoals.goalsHash,task.goalsHash);
    assert.equal(detail.taskId,task.taskId);
    const mixed=await call("gs_native_task",{expectedRevision:0,goals:["f=before.result+1",{...increment(),function:"g"}]});
    assert.equal(mixed.taskId,task.taskId);
    const forward=await call("gs_native_task",{expectedRevision:0,goals:["f=>before.result+1"]});
    assert.equal(forward.taskId,task.taskId);
    const projected=await call("gs_native_task",{expectedRevision:0,goals:[{function:"f",result:"before.result+1",forward:true}]});
    assert.equal(projected.taskId,task.taskId);
    const solved=await call("gs_native_repair",{expectedRevision:0,goals:[{function:"f",result:"x+2",forward:true}],brief:true});
    assert.equal(solved.status,"solution");assert.equal(solved.attempts,undefined);
    const commit=await call("gs_native_accept",{expectedRevision:0,id:solved.preview.id,brief:true});
    assert.equal(commit.revision,1);assert.equal(commit.functions,undefined);
    assert.equal(commit.taskGoals.status,"proven");
  }finally{await client.close();}
});

test("GS result goals compile into the existing typed task identity with strict scope",()=>{
  const p=compileNative(source);
  assert.deepEqual(compileNativeTask(p,["f = before.result + 1;"]),compileNativeTask(p,[increment()]));
  assert.deepEqual(compileNativeTask(p,[{function:"f",result:"before.result+1"}]),compileNativeTask(p,[increment()]));
  assert.deepEqual(compileNativeTask(p,[{function:"f",result:"before.result+1",forward:true}]),compileNativeTask(p,["f=>before.result+1"]));
  const guarded={function:"f",when:"x>=0",result:"x+2"};
  assert.deepEqual(compileNativeTask(p,[guarded]),compileNativeTask(p,["f when x>=0: result==x+2"]));
  assert.deepEqual(compileNativeTask(p,[{...guarded,forward:true}]),compileNativeTask(p,[
    "f when x>=0: result==x+2","g when x>=0: result==x+2"
  ]));
  for(const bad of [
    {function:"missing",result:"0"},{function:"f",result:""},
    {function:"f",result:"true"},{function:"f",result:"x; g=0;"},{function:"f",result:">x"},
    {function:"f",result:"x",forward:"true"},{function:"f",result:"x",ensures:[]},
    {function:"f",result:"after.result"},{function:"f",result:"g(x)"},
    {function:"f",result:"x",when:"before.result>=0"},
    {function:"f",result:"x",when:"x"},
    {function:"f",result:"x",when:"x>=0: result==x"},
    {function:"f",result:"x",when:""}
  ])assert.throws(()=>compileNativeTask(p,[bad]),/GS /,JSON.stringify(bad));
  const mixed=compileNativeTask(p,[increment(),"g=x+2*3"]);
  assert.deepEqual(mixed,compileNativeTask(p,[increment(),{function:"g",ensures:[
    op("eq",after,op("add",x,op("mul",literal(2),literal(3))))]}]));
  assert.deepEqual(compileNativeTask(p,mixed.goals),mixed);
  assert.ok(Object.isFrozen(mixed.goals[1].ensures[0].args));
  for(const bad of ["","missing=0","f==0","f=x+true","f=true","f=after.result","f=result",
    "f=other","f=g(x)","f=x;g=2","f=x extra","f=1; fn bad()->int=1;"]){
    assert.throws(()=>compileNativeTask(p,[bad]),/GS /,bad);
  }
  const typed=compileNative('fn t(before:text)->text=before; fn n()->int=0;');
  const task=compileNativeTask(typed,['t=text_concat(before,"x;=y")',"n=9007199254740993123"]);
  assert.equal(task.goals[0].ensures[0].args[1].args[0].name,"arg.before");
  assert.equal(task.goals[1].ensures[0].args[1].value,"9007199254740993123");
});

test("a compact posting goal finds the missing bid and retains independently checkable evidence",async()=>{
  const expected=compileNative(readFileSync(new URL("../examples/native-posting.gs",import.meta.url),"utf8"));
  const site={function:"can_post",section:"body",path:[]};
  const old=applyNativeEdits(expected,[{kind:"replace-expression",target:site,
    expectedNode:nativeNode(expected,site).nodeHash,expression:variable("confirmed")}]);
  const goals=["can_post=before.result||bid>0&&bid<offer"];
  const v=await createNativeVerifier({solver:"native"});
  try{
    assert.equal((await v.checkProgram(old)).status,"proven");
    const initial=await v.verifyGoals(old,old,goals);
    assert.equal(initial.status,"failed");
    const args=initial.goals[0].counterexample.arguments;
    assert.equal(args.confirmed,false);
    assert.ok(BigInt(args.bid)>0n&&BigInt(args.bid)<BigInt(args.offer));
    const fixed=await v.verifyGoals(old,expected,goals);
    assert.equal(fixed.status,"proven");
    assert.equal(fixed.externalChecked,0);
  }finally{await v.close();}
  const s=await createNativeEditSession({program:old});
  try{
    const input={expectedRevision:0,goals};
    const full=await s.repair(input),short=await s.repair({...input,brief:true});
    assert.equal(short.status,"solution");
    assert.equal(short.preview.id,full.preview.id);
    assert.equal(short.preview.status,"proven");
    assert.equal(short.preview.taskGoals.status,"proven");
    assert.equal(short.preview.behaviorImpact.unexpectedChanges,0);
    assert.ok(JSON.stringify(short).length<JSON.stringify(full).length);
    const pending={expectedRevision:0,id:short.preview.id};
    const detail=await s.status(pending);
    assert.equal(detail.semanticHash,expected.semanticHash);
    assert.equal(detail.taskGoals.goals[0].status,"proven");
    const bundle=await s.export({...pending,format:"relation-certificate",relation:"goal",goalIndex:0});
    assert.equal(verifyNativeRelationCertificate(old,expected,bundle.selector,bundle.certificate).status,"verified");
    assert.equal(verifyNativeRelationCertificate(old,old,bundle.selector,bundle.certificate).status,"rejected");
    assert.equal((await s.status()).revision,0);
    const accepted=await s.accept({...pending,brief:true});
    assert.equal(accepted.revision,1);
    assert.equal(accepted.semanticHash,expected.semanticHash);
    assert.equal(accepted.taskGoals.status,"proven");
    await assert.rejects(s.accept({...pending,brief:true}),/Stale native revision/);
    for(const [confirmed,bid,offer,value] of [
      [false,0,150,false],[true,0,150,true],[false,145,150,true],
      [false,150,150,false],[false,160,150,false],[true,160,150,true],
      [false,"9007199254740992","9007199254740993",true]]){
      const result=await s.run({expectedRevision:1,function:"can_post",arguments:{confirmed,bid,offer}});
      assert.equal(result.value,value);
    }
    for(const [bid,offer] of [[-1,150],[10,0]])
      assert.throws(()=>runNativeProgram(expected,"can_post",{confirmed:false,bid,offer}),/precondition/);
    const unchanged=await s.repair({...input,expectedRevision:1,brief:true});
    assert.equal(unchanged.status,"already-achieved");
    assert.equal(unchanged.taskGoals.status,"proven");
    assert.deepEqual((await s.status()).pending,[]);
  }finally{await s.close();}
});

test("brief requests preserve unsuccessful repair details and unexpected behavior witnesses",async()=>{
  const session=await createNativeEditSession({source});
  try{
    const request={expectedRevision:0,goals:["f=x+2"],brief:true};
    const r=await session.repair(request);
    assert.notEqual(r.status,"solution");
    assert.ok(r.attempts.length>0);
    assert.deepEqual((await session.status()).pending,[]);
    const node=await session.inspect({expectedRevision:0,target});
    const p=await session.preview({expectedRevision:0,goals:request.goals,intendedChanges:["f"],operations:[replace(node,2)]});
    const accepted=await session.accept({expectedRevision:0,id:p.id,brief:true});
    assert.equal(accepted.taskGoals.status,"proven");
    assert.equal(accepted.behaviorImpact.unexpectedChanges,1);
    assert.equal(accepted.behaviorImpact.functions.find(f=>f.name==="g").status,"changed");
    assert.ok(accepted.functions.length);
  }finally{await session.close();}
});

test("exact behavioral deltas preserve the complement and can share a repair across observations",async()=>{
  const fee="fn fee(x:int) -> int requires x >= 0 ensures result >= x = ";
  const baseline=fee+"x+10;";
  const old=compileNative(baseline);
  const good=compileNative(fee+"x>=100?x+5:x+10;");
  const overbroad=compileNative(fee+"x+5;");
  const partial=[{function:"fee",when:op("gte",x,literal(100)),
    ensures:[op("eq",after,op("add",x,literal(5)))]}];
  const delta=n=>n+"=x>=100?x+5:before.result";
  const v=await createNativeVerifier({solver:"native"});
  try{
    // A conditional postcondition intentionally says nothing about its complement.
    assert.equal((await v.verifyGoals(old,overbroad,partial)).status,"proven");
    assert.equal((await v.verifyGoals(old,good,[delta("fee")])).status,"proven");
    const rejected=await v.verifyGoals(old,overbroad,[delta("fee")]);
    assert.equal(rejected.status,"failed");
    assert.ok(BigInt(rejected.goals[0].counterexample.arguments.x)<100n);
  }finally{await v.close();}
  const s=await createNativeEditSession({source:baseline+
    "fn invoice(x:int) -> int requires x >= 0 ensures result >= x = fee(x);"+
    "fn screen(x:int) -> int requires x >= 0 ensures result >= x = fee(x);"});
  try{
    const isolated=await s.repair({expectedRevision:0,goals:[delta("fee")]});
    assert.notEqual(isolated.status,"solution");
    const all=await s.repair({expectedRevision:0,goals:["fee","invoice","screen"].map(delta),brief:true});
    assert.equal(all.status,"solution");
    assert.equal(all.preview.status,"proven");
    assert.equal(all.preview.taskGoals.status,"proven");
    assert.deepEqual(all.preview.editedFunctions,["fee"]);
    assert.equal(all.preview.behaviorImpact.unexpectedChanges,0);
    assert.equal(all.preview.behaviorImpact.changed,3);
    assert.equal((await s.status()).revision,0);
  }finally{await s.close();}
});

const forwardSource=[
  "fn fee(a:int,b:int) -> int ensures result >= a+b = a+b+10;",
  "fn invoice(y:int,z:int) -> int ensures result >= y+z = fee(z,y);",
  "fn quote(k:int) -> int requires k>=0 ensures result >= k+3 = fee(k+1,2);",
  "fn screen(q:int) -> int ensures result >= q+3 = invoice(3,q);",
  "fn independent(a:int,b:int) -> int ensures result >= a+b = a+b+10;"
].join("\n");
const forwardGoal="fee=>a>=100?before.result-5:before.result";
const explicitForward=[
  "fee=a>=100?before.result-5:before.result",
  "invoice=z>=100?before.result-5:before.result",
  "quote=k+1>=100?before.result-5:before.result",
  "screen=q>=100?before.result-5:before.result"
];

test("forward deltas lift typed argument projections transitively without confusing equal computations",()=>{
  const p=compileNative(forwardSource);
  const task=compileNativeTask(p,[forwardGoal]);
  assert.deepEqual(task,compileNativeTask(p,explicitForward));
  assert.deepEqual(task,compileNativeTask(p,task.goals));
  assert.deepEqual(task,compileNativeTask(p,[forwardGoal,explicitForward[1],forwardGoal]));
  assert.deepEqual(task,compileNativeTask(p,[forwardGoal,"invoice=>z>=100?before.result-5:before.result"]));
  assert.deepEqual(task.goals.map(g=>g.function),["fee","invoice","quote","screen"]);
  assert.equal(compileNativeTask(p,["fee=a>=100?before.result-5:before.result"]).goals.length,1);
  const conflicting=compileNativeTask(p,[forwardGoal,"invoice=0"]);
  assert.equal(conflicting.goals.length,5);
  assert.equal(conflicting.goals.filter(g=>g.function==="invoice").length,2);
  const nonforward=compileNative(forwardSource+
    "fn offset(a:int,b:int) -> int = fee(a,b)+1;"+
    "fn nested(a:int,b:int) -> int = fee(independent(a,b),b);"+
    "fn indirect(a:int,b:int) -> int = offset(a,b);");
  assert.deepEqual(compileNativeTask(nonforward,[forwardGoal]).goals,task.goals);
  for(const bad of ["fee=>true","fee=>after.result","fee=>a;invoice=0","fee = > a","missing=>0"])
    assert.throws(()=>compileNativeTask(p,[bad]),/GS /,bad);
});

test("forward delta requires every derived observation, keeps the complement and preserves other behavior",async()=>{
  const s=await createNativeEditSession({source:forwardSource});
  const original=compileNative(forwardSource);
  try{
    const task=await s.defineTask({expectedRevision:0,goals:[forwardGoal]});
    assert.equal(task.total,4);
    const result=await s.repair({expectedRevision:0,taskId:task.taskId,brief:true});
    assert.equal(result.status,"solution");
    assert.equal(result.preview.status,"proven");
    assert.deepEqual(result.preview.editedFunctions,["fee"]);
    assert.equal(result.preview.taskGoals.status,"proven");
    assert.equal(result.preview.behaviorImpact.changed,4);
    assert.equal(result.preview.behaviorImpact.unexpectedChanges,0);
    const pending={expectedRevision:0,id:result.preview.id};
    const detail=await s.status(pending);
    assert.equal(detail.taskGoals.total,4);
    const candidate=compileNative((await s.export({...pending,format:"source"})).source);
    const bundle=await s.export({...pending,format:"relation-certificate",relation:"goal",goalIndex:2});
    assert.equal(verifyNativeRelationCertificate(original,candidate,bundle.selector,bundle.certificate).status,"verified");
    // A candidate satisfying the root but corrupting a forwarding observation
    // must fail its independent goal, rather than inheriting a proof.
    const rootFixed=forwardSource.replace("a+b+10;","a>=100?a+b+5:a+b+10;");
    const bad=compileNative(rootFixed.replace("fee(z,y);","fee(z,y)+1;"));
    const v=await createNativeVerifier({solver:"native"});
    try{
      const checked=await v.verifyGoals(original,bad,[forwardGoal]);
      assert.equal(checked.status,"failed");
      assert.equal(checked.goals[0].status,"proven");
      assert.equal(checked.goals[1].status,"failed");
    }finally{await v.close();}
    const accepted=await s.accept({...pending,brief:true});
    assert.equal(accepted.revision,1);
    for(const [name,args,value] of [
      ["fee",{a:99,b:2},111],["fee",{a:100,b:2},107],
      ["invoice",{y:2,z:100},107],["screen",{q:99},112],["screen",{q:100},108],
      ["quote",{k:98},111],["quote",{k:99},107],
      ["independent",{a:100,b:2},112]]){
      assert.equal((await s.run({expectedRevision:1,function:name,arguments:args})).value,String(value));
    }
  }finally{await s.close();}
  const outside=await createNativeEditSession({source:forwardSource+
    "fn offset(a:int,b:int) -> int ensures result>=a+b = fee(a,b)+1;"});
  try{
    const r=await outside.repair({expectedRevision:0,goals:[forwardGoal],brief:true});
    assert.notEqual(r.status,"solution");
    assert.deepEqual((await outside.status()).pending,[]);
  }finally{await outside.close();}
});

test("forward delta identity, handoff and expanded task evidence survive durable reopening",async t=>{
  const file=path.join(temp(t),"store"),proofCacheDir=path.join(path.dirname(file),"proof");
  const initial=openNativeStore(file);
  initial.initialize(compileNative(forwardSource));initial.close();
  const open=()=>createNativeEditSession({store:openNativeStore(file),proofCacheDir});
  let task,handoff,semanticHash;
  const a=await open();
  try{
    task=await a.defineTask({expectedRevision:0,goals:[forwardGoal]});
    assert.deepEqual(await a.defineTask({expectedRevision:0,goals:explicitForward}),task);
    const r=await a.repair({expectedRevision:0,taskId:task.taskId});
    assert.equal(r.status,"solution");
    semanticHash=r.preview.semanticHash;
    handoff=await a.checkpoint({expectedRevision:0,id:r.preview.id});
    assert.equal(handoff.taskId,task.taskId);
  }finally{await a.close();}
  const b=await open();
  try{
    assert.deepEqual(await b.defineTask({expectedRevision:0,taskId:task.taskId}),task);
    const restored=await b.resume({expectedRevision:0,handoffId:handoff.handoffId});
    assert.equal(restored.semanticHash,semanticHash);
    assert.equal(restored.taskGoals.status,"proven");
    assert.equal(restored.taskGoals.total,4);
    await b.accept({expectedRevision:0,id:restored.id,brief:true});
    const memory=await b.memory({id:task.taskId});
    assert.equal(memory.receipts.items[0].taskStatus,"proven");
  }finally{await b.close();}
});

test("contradictory target values produce a shared counterexample before repair or literal synthesis",async()=>{
  const s=await createNativeEditSession({source:forwardSource});
  try{
    const r=await s.repair({expectedRevision:0,goals:[forwardGoal,"invoice=0"],brief:true});
    assert.equal(r.status,"conflicting-goals");
    assert.equal(r.candidatesTried,0);
    assert.equal(r.conflict.function,"invoice");
    assert.deepEqual(r.conflict.goalIndices,[1,4]);
    assert.ok(r.conflict.counterexample.failedPostconditions.length);
    assert.deepEqual((await s.status()).pending,[]);
  }finally{await s.close();}
  const a=await createNativeEditSession({source:"fn f(x:int) -> int ensures result>=x = x+1;"});
  try{
    const t={function:"f",section:"body",path:[1]};
    const n=await a.inspect({expectedRevision:0,target:t});
    const c=await a.synthesize({expectedRevision:0,target:t,expectedNode:n.nodeHash,goals:["f=x+2","f=x+3"]});
    assert.equal(c.status,"conflicting-goals");
    assert.equal(c.iterations,0);
    const conditional=(when,rhs)=>({function:"f",when,ensures:[op("eq",after,rhs)]});
    const nonnegative=conditional(op("gte",x,literal(0)),op("add",x,literal(2)));
    const negative=conditional(op("lt",x,literal(0)),op("add",x,literal(1)));
    const disjoint=await a.repair({expectedRevision:0,goals:[nonnegative,negative],brief:true});
    assert.equal(disjoint.status,"solution");
    const overlap=await a.repair({expectedRevision:0,goals:[nonnegative,
      conditional(op("eq",x,literal(0)),literal(2))],brief:true});
    assert.equal(overlap.status,"solution");
    const contradictory=await a.repair({expectedRevision:0,goals:[nonnegative,
      conditional(op("eq",x,literal(0)),literal(3))],brief:true});
    assert.equal(contradictory.status,"conflicting-goals");
    assert.equal(contradictory.conflict.counterexample.arguments.x,"0");
    assert.deepEqual(contradictory.conflict.requiredValues,["2","3"]);
  }finally{await a.close();}
});

const deepProjection=(count=40)=>{
  const declarations=["fn f(x:int) -> int ensures result>=x = x+1;"];
  for(let i=0;i<count;i++)declarations.push("fn p"+i+"(x:int) -> int ensures true = "+(i?"p"+(i-1):"f")+"(x+x);");
  return declarations.join("\n");
};

test("canonical expression graphs validate types, share structural nodes and preserve lazy evaluation",()=>{
  const bindings=new Map([["arg.x","int"],["arg.b","bool"]]);
  const typed=validateNativeExpression(op("if",variable("arg.b"),op("add",x,x),op("mul",x,x)),bindings);
  const graph=encodeNativeExpressionGraph([typed]);
  assert.equal(graph.nodes.filter(e=>e.op==="var"&&e.name==="arg.x").length,1);
  const [decoded]=decodeNativeExpressionGraph(graph,bindings);
  assert.equal(decoded.args[1].args[0],decoded.args[2].args[1]);
  assert.deepEqual(encodeNativeExpressionGraph([decoded]),graph);
  for(const b of [true,false])for(const n of [-5n,0n,8n]){
    const env=new Map([["arg.x",n],["arg.b",b]]);
    assert.equal(evaluateNativeGraph([decoded],env)[0],evaluateNative(typed,env));
  }
  // Deep graph evaluation is iterative and does not evaluate an unselected
  // branch. The squared value would have exponentially many digits.
  const nodes=[{op:"literal",type:"bool",value:true},{op:"literal",type:"int",value:"2"}];
  for(let i=0;i<2000;i++)nodes.push({op:"mul",type:"int",args:[nodes.length-1,nodes.length-1]});
  nodes.push({op:"if",type:"int",args:[0,1,nodes.length-1]});
  const huge={schema:graph.schema,nodes,roots:[nodes.length-1]};
  assert.equal(evaluateNativeGraph(decodeNativeExpressionGraph(huge,new Map()),new Map())[0],2n);
  const invalid=structuredClone(graph);
  invalid.nodes.at(-1).args[0]=invalid.nodes.length-1;
  assert.throws(()=>decodeNativeExpressionGraph(invalid,bindings),/invalid native expression graph/);
  const wrong=structuredClone(graph);
  wrong.nodes.at(-1).type="bool";
  assert.throws(()=>decodeNativeExpressionGraph(wrong,bindings),/type annotation mismatch/);
  const p=compileNative("fn f(x:int) -> int = x;");
  const task=compileNativeTask(p,["f=x+1"]);
  const ordinary=task.goals[0];
  const encoded=encodeNativeExpressionGraph([ordinary.when,...ordinary.ensures]);
  assert.deepEqual(compileNativeTask(p,[{function:"f",graph:encoded}]),task);
  const badGuard=encodeNativeExpressionGraph([ordinary.ensures[0],ordinary.ensures[0]]);
  assert.throws(()=>compileNativeTask(p,[{function:"f",graph:badGuard}]),/unknown guard binding/);
});

test("exponential argument projections use compact graphs through repair, counterexamples and portable certificates",async()=>{
  const source=deepProjection(),old=compileNative(source);
  const desired=["f=>x+2"];
  const task=compileNativeTask(old,desired);
  assert.equal(task.goals.length,41);
  const last=task.goals.at(-1),stats=nativeExpressionGraphStats(last.graph);
  assert.equal(stats.nodes,46);
  assert.equal(stats.expandedNodes,2199023255556);
  assert.ok(Buffer.byteLength(JSON.stringify(task))<100000);
  assert.deepEqual(compileNativeTask(old,task.goals),task);
  assert.equal(compileNativeTask(old,["f=>before.result+1"]).goals.length,41);
  // Distinct target graphs can be compared directly without materializing
  // an equality tree or assuming that derived observations are proven.
  const s=await createNativeEditSession({source});
  try{
    const conflict=await s.repair({expectedRevision:0,goals:[...desired,"p39=0"],brief:true});
    assert.equal(conflict.status,"conflicting-goals");
    assert.equal(conflict.conflict.function,"p39");
    assert.equal(conflict.candidatesTried,0);
    assert.notEqual(...conflict.conflict.requiredValues);
    const r=await s.repair({expectedRevision:0,goals:desired,brief:true});
    assert.equal(r.status,"solution");
    assert.equal(r.preview.status,"proven");
    assert.equal(r.preview.taskGoals.status,"proven");
    assert.equal(r.preview.behaviorImpact.changed,41);
    assert.equal(r.preview.behaviorImpact.unexpectedChanges,0);
    assert.deepEqual(r.preview.editedFunctions,["f"]);
    const pending={expectedRevision:0,id:r.preview.id};
    const candidate=compileNative((await s.export({...pending,format:"source"})).source);
    const bundle=await s.export({...pending,format:"relation-certificate",relation:"goal",goalIndex:40});
    assert.deepEqual(bundle.selector.goal,last);
    assert.equal(verifyNativeRelationCertificate(old,candidate,bundle.selector,bundle.certificate).status,"verified");
    assert.equal(verifyNativeRelationCertificate(old,old,bundle.selector,bundle.certificate).status,"rejected");
    await s.accept({...pending,brief:true});
    const input="12345678901234567890";
    assert.equal((await s.run({expectedRevision:1,function:"p39",arguments:{x:input}})).value,
      ((2n**40n)*BigInt(input)+2n).toString());
    const v=await createNativeVerifier({solver:"native"});
    try{
      const wrong=compileNative(source.replace("x+1;","x+3;"));
      const evidence=await v.verifyGoals(old,wrong,[last]);
      assert.equal(evidence.status,"failed");
      assert.equal(evidence.goals[0].counterexample.failedPostconditions[0],1);
    }finally{await v.close();}
  }finally{await s.close();}
});

test("compact goal graphs round trip through native memory and standard MCP",async t=>{
  const dir=temp(t),file=path.join(dir,"store"),proofCacheDir=path.join(dir,"proof");
  const source=deepProjection(16),old=compileNative(source),goals=["f=>x+2"];
  const initial=openNativeStore(file);initial.initialize(old);initial.close();
  const open=()=>createNativeEditSession({store:openNativeStore(file),proofCacheDir});
  const a=await open();
  let task,handoff;
  try{
    task=await a.defineTask({expectedRevision:0,goals});
    assert.ok(task.definition.at(-1).graph);
    const r=await a.repair({expectedRevision:0,taskId:task.taskId});
    assert.equal(r.status,"solution");
    handoff=await a.checkpoint({expectedRevision:0,id:r.preview.id});
  }finally{await a.close();}
  const client=new Client({name:"graph-test",version:"1.0.0"});
  const call=async(name,args)=>{
    const r=await client.callTool({name,arguments:args});
    assert.notEqual(r.isError,true,JSON.stringify(r.content));return r.structuredContent;
  };
  try{
    await client.connect(new StdioClientTransport({command:process.execPath,args:[
      fileURLToPath(new URL("../src/mcp-stdio.mjs",import.meta.url)),
      "--native-store",file,"--proof-cache",proofCacheDir]}));
    const restored=await call("gs_native_task",{expectedRevision:0,taskId:task.taskId});
    assert.deepEqual(restored,task);
    const recompiled=await call("gs_native_task",{expectedRevision:0,goals:task.definition});
    assert.equal(recompiled.taskId,task.taskId);
    const r=await call("gs_native_resume",{expectedRevision:0,handoffId:handoff.handoffId});
    assert.equal(r.taskGoals.status,"proven");
    const accepted=await call("gs_native_accept",{expectedRevision:0,id:r.id,brief:true});
    assert.equal(accepted.revision,1);
    assert.equal(accepted.taskGoals.status,"proven");
  }finally{await client.close();}
});

test("new compact goals have one canonical identity across tree and DAG input, with historical identities preserved",async t=>{
  const p=compileNative("fn f(x:int) -> int requires x>=0 ensures result>=x = x+1;");
  // Reconstruct the old version's exact tree fingerprint independently.
  let rhs=x;
  for(let i=0;i<7;i++)rhs=op("add",rhs,rhs);
  rhs=op("add",rhs,literal(1));
  const bindings=new Map([["arg.x","int"],["before.result","int"],["after.result","int"]]);
  const typed=validateNativeExpression(op("eq",after,rhs),bindings,"bool");
  const when=validateNativeExpression(literal(true),new Map(),"bool");
  const definition={function:"f",domain:"baseline",when,ensures:[typed]};
  const normalize=e=>e.op==="var"?{...e,name:e.name==="arg.x"?"$0":e.name==="after.result"?"$after":"$before"}:
    e.args?{...e,args:e.args.map(normalize)}:e;
  const oldHash=hashObject([hashObject(["gs-code/task-goal-v1","f",["int"],"int",
    {domain:"baseline",when,ensures:[normalize(typed)],usesBefore:false}])]);
  const current=compileNativeTask(p,[definition]);
  assert.ok(current.goals[0].graph);
  assert.notEqual(current.goalsHash,oldHash);
  assert.deepEqual(current,compileNativeTask(p,[{function:"f",graph:encodeNativeExpressionGraph([when,typed])}]));
  assert.equal(restoreNativeTask(p,[definition],oldHash).goalsHash,oldHash);
  assert.throws(()=>restoreNativeTask(p,[definition],"0".repeat(64)),/fingerprint mismatch/);
  // Persist a real historical record; reopening must not silently replace
  // its identity or change the relation exported by its proof certificate.
  const file=path.join(temp(t),"historical-store"),store=openNativeStore(file);
  store.initialize(p);
  const taskId=store.agentMemory().putTask({revision:0,baseline:p.semanticHash,goalsHash:oldHash,goals:[definition]});
  assert.equal(taskId,nativeTaskId(0,p.semanticHash,oldHash));store.close();
  const session=await createNativeEditSession({store:openNativeStore(file)});
  try{
    const loaded=await session.defineTask({expectedRevision:0,taskId});
    assert.equal(loaded.goalsHash,oldHash);
    assert.equal(loaded.definition[0].graph,undefined);
    // Use a separately constructed implementation on its complete
    // baseline domain (nonnegative output contract is not assumed).
    const site={function:"f",section:"body",path:[]};
    const n=await session.inspect({expectedRevision:0,target:site});
    const candidate=await session.preview({expectedRevision:0,taskId,
      operations:[{kind:"replace-expression",target:site,expectedNode:n.nodeHash,
        expression:op("add",op("mul",variable("x"),literal(128)),literal(1))}]});
    assert.equal(candidate.taskGoals.status,"proven");
    const bundle=await session.export({expectedRevision:0,id:candidate.id,format:"relation-certificate",relation:"goal",goalIndex:0});
    assert.equal(bundle.status,"available");
    assert.equal(verifyNativeRelationCertificate(p,compileNative("fn f(x:int) -> int requires x>=0 ensures result>=x = x*128+1;"),
      bundle.selector,bundle.certificate).status,"verified");
  }finally{await session.close();}
  const direct=await createNativeEditSession({program:p});
  try{
    const repaired=await direct.repair({expectedRevision:0,goals:[definition]});
    // Goal-derived body generation remains available after compression.
    assert.equal(repaired.status,"solution");
    assert.equal(repaired.preview.taskGoals.status,"proven");
    assert.equal(repaired.deferredGoalBodies,0);
    assert.ok(repaired.attempts.some(a=>a.kind==="goal-expression"));
  }finally{await direct.close();}
});

test("compact guarded relations compile to the same typed task without widening guard scope",()=>{
  const p=compileNative("fn f(x:int)->int=x;");
  const text="f when x>=0: result+1==before.result && result>=0";
  const structured={function:"f",when:op("gte",x,literal(0)),ensures:[
    op("and",op("eq",op("add",after,literal(1)),before),op("gte",after,literal(0)))]};
  assert.deepEqual(compileNativeTask(p,[text]),compileNativeTask(p,[structured]));
  assert.deepEqual(compileNativeTask(p,[text]),compileNativeTask(p,[text.replace("result+1","after.result+1").replace("&& result","&& after.result")]));
  assert.deepEqual(compileNativeTask(p,["f when x>=0 = x"]),
    compileNativeTask(p,["f when x>=0: result==x"]));
  for(const bad of ["f: x+1","f when x: result==x","f when before.result>=0: result==x",
    "f when result>=0: result==x","f when x>=0 =","f: missing(x)==result","f: result==x; f=0;"])
    assert.throws(()=>compileNativeTask(p,[bad]),/GS /,bad);
  const bool=compileNative("fn flag(x:int)->bool=x>=0;");
  assert.ok(compileNativeTask(bool,["flag: result==before.result"]));
});

test("ordered chains preserve task identity and construct the same verified bounded repair",async()=>{
  const p=compileNative("fn limit(x:int,high:int)->int=x;");
  const chain="limit when 0<=high: 0<=result<=high";
  const expanded="limit when 0<=high: 0<=result && result<=high";
  assert.deepEqual(compileNativeTask(p,[chain]),compileNativeTask(p,[expanded]));
  const session=await createNativeEditSession({program:p});
  try{
    const repair=await session.repair({expectedRevision:0,goals:[chain],maxCandidates:1,reuseResearch:false});
    assert.equal(repair.status,"solution");
    assert.equal(repair.candidatesTried,1);
    assert.equal(repair.preview.taskGoals.status,"proven");
    await session.accept({expectedRevision:0,id:repair.preview.id});
    for(const [x,high,expected] of [[-7,10,0],[5,10,5],[20,10,10],[4,-1,4]])
      assert.equal((await session.run({expectedRevision:1,function:"limit",arguments:{x,high}})).value,String(expected));
  }finally{await session.close();}
});

test("semantic goal families retain independent properties across equivalent source and intent rewrites",async t=>{
  const cache=temp(t);
  const a=compileNative("fn f(x:int)->int requires x>=0=x+x;");
  const b=compileNative("fn f(x:int)->int requires x>=0=2*x+1;");
  const a2=compileNative("fn f(y:int)->int requires 2*y>=-1=2*y;");
  const b2=compileNative("fn f(y:int)->int requires !(y<0)=2*(y+1)-1;");
  async function run(old,current,goals,inspect){
    const v=await createNativeVerifier({solver:"native",proofCacheDir:cache});
    try{
      const r=await v.verifyGoals(old,current,goals);
      if(inspect)await inspect(v,r);
      return r;
    }finally{await v.close();}
  }
  const one={function:"f",when:op("gte",x,literal(2)),ensures:[op("gte",after,op("add",before,literal(1)))]};
  const renamed=variable("arg.y");
  const other={function:"f",when:op("gt",op("mul",literal(2),renamed),literal(3)),
    ensures:[op("gte",op("mul",literal(2),op("sub",after,before)),literal(1))]};
  const first=await run(a,b,[one]);
  assert.equal(first.status,"proven");assert.equal(first.checked,1);
  assert.equal(first.semanticPersistent.writes,1);
  const second=await run(a2,b2,[other],async(v,r)=>{
    assert.equal(r.status,"proven");assert.equal(r.checked,0);assert.equal(r.semanticReused,1);
    assert.equal(r.nativeChecked,0);assert.equal(r.semanticPersistent.hits,1);assert.equal(r.semanticPersistent.writes,0);
    assert.notEqual(r.goals[0].obligationHash,first.goals[0].obligationHash);
    const selector={kind:"goal",goal:other},evidence=await v.relationCertificate(a2,b2,selector);
    assert.equal(evidence.status,"available");
    assert.equal(verifyNativeRelationCertificate(a2,b2,selector,evidence.certificate).status,"verified");
    assert.equal(verifyNativeRelationCertificate(a,b,{kind:"goal",goal:one},evidence.certificate).status,"rejected");
  });
  assert.equal(second.semanticReused,1);
  const upper=op("lte",after,op("add",before,literal(2)));
  const both={...other,ensures:[...other.ensures,upper]};
  const third=await run(a2,b2,[both]);
  assert.equal(third.status,"proven");assert.equal(third.semanticResidual,1);
  assert.equal(third.semanticClausesReused,1);assert.equal(third.checked,1);
  const rearranged={...one,ensures:[op("and",upper,...one.ensures)]};
  const combined=await run(a,b,[rearranged]);
  assert.equal(combined.status,"proven");assert.equal(combined.checked,0);
  assert.equal(combined.semanticReused,1);
  const bad={...other,ensures:[...other.ensures,op("gte",after,op("add",before,literal(2)))]};
  // Use a non-redundant new condition so the residual is isolated.
  const wrong={...other,ensures:[...other.ensures,op("eq",op("sub",after,before),literal(2))]};
  for(const goal of [bad,wrong]){
    const result=await run(a2,b2,[goal]);
    assert.equal(result.status,"failed");assert.equal(result.semanticReused,0);
    assert.deepEqual(result.goals[0].counterexample.failedPostconditions,[2]);
  }
});

test("semantic goal reuse preserves guard, baseline definedness and required observation scope",async t=>{
  const cache=temp(t);
  const a=compileNative("fn f(x:int)->int requires x>=0=x;");
  const b=compileNative("fn f(x:int)->int requires x>=0=x+1;");
  const equivalent=compileNative("fn f(x:int)->int requires 2*x>=-1=x+2-1;");
  const other=compileNative("fn f(x:int)->int requires x>=1=10;");
  const run=async(old,current,goals)=>{
    const v=await createNativeVerifier({solver:"native",proofCacheDir:cache});
    try{return await v.verifyGoals(old,current,goals);}finally{await v.close();}
  };
  const relative={function:"f",domain:"baseline",ensures:[op("eq",after,op("add",before,literal(1)))]};
  assert.equal((await run(a,b,[relative])).status,"proven");
  const inputRelative={...relative,domain:"inputs"};
  const widened=await run(a,equivalent,[inputRelative]);
  assert.equal(widened.status,"failed");assert.equal(widened.semanticReused,0);
  assert.equal(widened.goals[0].counterexample.failure,"baseline-undefined");
  const narrowed=await run(a,other,[relative]);
  assert.equal(narrowed.status,"failed");assert.equal(narrowed.semanticReused,0);
  const absolute={function:"f",domain:"inputs",when:op("gte",x,literal(0)),ensures:[op("gte",after,literal(1))]};
  assert.equal((await run(a,b,[absolute])).status,"proven");
  const irrelevant=await run(other,equivalent,[absolute]);
  assert.equal(irrelevant.status,"proven");assert.equal(irrelevant.checked,0);assert.equal(irrelevant.semanticReused,1);
  // A cancelled baseline observation still demands its definedness.
  const cancelled={...absolute,ensures:[op("gte",op("add",after,op("sub",before,before)),literal(1))]};
  const cancelledResult=await run(other,equivalent,[cancelled]);
  assert.equal(cancelledResult.status,"failed");assert.equal(cancelledResult.semanticReused,0);
  assert.equal(cancelledResult.goals[0].counterexample.failure,"baseline-undefined");
  const open={...absolute,when:op("gte",x,literal(-1))};
  const guardChanged=await run(a,equivalent,[open]);
  assert.equal(guardChanged.status,"failed");assert.equal(guardChanged.semanticReused,0);
  const empty={...absolute,when:op("and",op("gt",x,literal(0)),op("lt",x,literal(0)))};
  const unreachable=await run(a,equivalent,[empty]);
  assert.equal(unreachable.status,"not-established");assert.equal(unreachable.goals[0].status,"unreachable");
});

test("canonical single-root wire identity is reusable without trusting mutable expressions",()=>{
  const [root]=shareNativeExpressionRoots([{op:"add",type:"int",args:[
    {op:"var",type:"int",name:"x"},{op:"literal",type:"int",value:"1"}]}]);
  const expected=hashObject(encodeNativeExpressionGraph([root]));
  assert.equal(nativeExpressionGraphHash([root]),expected);
  assert.equal(nativeExpressionGraphHash([root]),expected);
  const mutable=structuredClone(root);
  assert.equal(nativeExpressionGraphHash([mutable]),expected);
  mutable.args[1].value="2";
  assert.notEqual(nativeExpressionGraphHash([mutable]),expected);
  assert.equal(nativeExpressionGraphHash([mutable]),hashObject(encodeNativeExpressionGraph([mutable])));
  assert.equal(nativeExpressionGraphHash([root,mutable]),hashObject(encodeNativeExpressionGraph([root,mutable])));
  assert.notEqual(nativeExpressionGraphHash([root,mutable]),nativeExpressionGraphHash([mutable,root]));
});

test("complete input goals and declared contracts share one positive proof family in either order",async t=>{
  const cache=temp(t),prior=compileNative("fn f(x:int)->int requires x>=0 ensures result>=0=x-2;");
  const next=compileNative("fn f(x:int)->int requires x>=0 ensures result>=0=x+x;");
  const goal={function:"f",domain:"inputs",when:op("gte",op("mul",literal(2),x),literal(-1)),
    ensures:[op("gte",after,literal(0))]};
  let v=await createNativeVerifier({solver:"native",proofCacheDir:cache});
  try{
    const proof=await v.verifyGoals(prior,next,[goal]);
    assert.equal(proof.status,"proven");
    const checked=await v.checkProgram(next);
    assert.equal(checked.status,"proven");assert.equal(checked.checked,0);
    assert.equal(checked.nativeChecked,0);assert.equal(checked.semanticReused,1);
  }finally{await v.close();}
  v=await createNativeVerifier({solver:"native",proofCacheDir:cache});
  try{
    const checked=await v.checkProgram(next);
    assert.equal(checked.status,"proven");assert.equal(checked.checked,0);
    const proof=await v.verifyGoals(prior,next,[{...goal,ensures:[op("lte",literal(0),after)]}]);
    assert.equal(proof.status,"proven");assert.equal(proof.checked,0);
    assert.equal(proof.nativeChecked,0);
    const selector={kind:"goal",goal};
    const evidence=await v.relationCertificate(prior,next,selector);
    assert.equal(evidence.status,"available");
    assert.equal(verifyNativeRelationCertificate(prior,next,selector,evidence.certificate).status,"verified");
    assert.equal(await reuseEstablishedNativeContracts(v,next),true);
    assert.equal(await reuseEstablishedNativeContracts(v,prior),false);
    assert.equal(await reuseEstablishedNativeContracts({checkProgram:async()=>({status:"proven"})},prior),false);
  }finally{await v.close();}
  // A narrower guard cannot prove the full declared contract.
  v=await createNativeVerifier({solver:"native"});
  try{
    const narrow=await v.verifyGoals(prior,prior,[{...goal,when:op("gte",x,literal(2))}]);
    assert.equal(narrow.status,"proven");
    const contract=await v.checkProgram(prior);
    assert.equal(contract.status,"failed");assert.equal(contract.semanticReused,0);
    assert.ok(BigInt(contract.functions[0].counterexample.arguments.x)<2n);
  }finally{await v.close();}
});

test("one universal substitution proof serves unrelated concrete implementations and reopened proof families",async t=>{
  const cache=temp(t),count=12;
  function programs(offset){
    const source=Array.from({length:count},(_,i)=>{
      const body="x-"+(offset+i),bound=i<10?0:17+i;
      return {name:"f"+i,old:body,body:"("+body+(i<10?"<":">")+bound+")?"+bound+":("+body+")",bound};
    });
    const old=compileNative(source.map(r=>"fn "+r.name+"(x:int)->int="+r.old+";").join("\n"));
    const current=compileNative(source.map((r,i)=>"fn "+r.name+"(x:int)->int ensures result"+
      (i<10?">=":"<=")+r.bound+"="+r.body+";").join("\n"));
    const goals=source.flatMap((r,i)=>{
      const law=result=>op(i<10?"gte":"lte",result,literal(r.bound));
      return [{function:r.name,domain:"inputs",ensures:[law(after)]},
        {function:r.name,domain:"baseline",ensures:[op("or",op("not",law(before)),op("eq",after,before))]}];
    });
    return {old,current,goals};
  }
  for(let round=0;round<2;round++){
    const {old,current,goals}=programs(round?101:1),v=await createNativeVerifier({solver:"native",proofCacheDir:cache});
    try{
      const proof=await v.verifyGoals(old,current,goals);
      assert.equal(proof.status,"proven");assert.equal(proof.goals.length,24);
      assert.equal(proof.universalChecked,round?0:6);
      assert.equal(proof.universalReused,round?24:18);
      assert.equal(proof.checked,round?0:6);
      assert.equal(proof.nativeChecked,round?0:6);
      assert.equal(proof.universalFallback,0);
      assert.ok(proof.goals.every(g=>g.method==="universal-parameter-substitution"));
      const checked=await v.checkProgram(current);
      assert.equal(checked.status,"proven");assert.equal(checked.checked,0);
      assert.equal(checked.semanticReused,12);
      assert.equal(checked.nativeChecked,0);
      const law=compileNative("fn restore(x:int,base:int)->int ensures result>=0 "+
        "ensures base<0 || result==base=base<0?0:base;");
      assert.equal(await reuseEstablishedNativeContracts(v,law),true);
      const falseLaw=compileNative("fn restore(x:int,base:int)->int ensures result>=1 "+
        "ensures base<0 || result==base=base<0?0:base;");
      assert.equal(await reuseEstablishedNativeContracts(v,falseLaw),false);
    }finally{await v.close();}
  }
});

test("abstract substitution failure is not a concrete counterexample and partial calls are not abstracted",async()=>{
  const v=await createNativeVerifier({solver:"native"});
  try{
    const old=compileNative("fn f(x:int)->int=x;"),next=compileNative("fn f(x:int)->int=x+1;");
    const goal={function:"f",domain:"inputs",ensures:[op("eq",after,op("add",x,literal(1)))]};
    const proof=await v.verifyGoals(old,next,[goal]);
    assert.equal(proof.status,"proven");assert.equal(proof.universalFallback,1);
    assert.equal(proof.universalReused,0);
    const wrong=await v.verifyGoals(old,compileNative("fn f(x:int)->int=x+2;"),[goal]);
    assert.equal(wrong.status,"failed");
    assert.equal(wrong.goals[0].counterexample.failedPostconditions[0],1);
    const partial=compileNative("fn leaf(x:int)->int requires x>=0=x; fn f(x:int)->int=x<0?0:leaf(x);");
    const changed=compileNative("fn leaf(x:int)->int requires x>=1=x; fn f(x:int)->int=(x<0?0:leaf(x))+1;");
    const admitted={function:"f",domain:"inputs",ensures:[op("gte",after,literal(1))]};
    const rejected=await v.verifyGoals(partial,changed,[admitted]);
    assert.equal(rejected.status,"failed");assert.equal(rejected.universalChecked,0);
    assert.equal(rejected.universalReused,0);
    assert.equal(rejected.goals[0].counterexample.arguments.x,"0");
  }finally{await v.close();}
});

import test from "node:test";
import assert from "node:assert/strict";
import {compileNative} from "../src/native-language.mjs";
import {createNativeVerifier,compileNativeTask,describeNativeGoals} from "../src/native-proof.mjs";
import {createNativeEditSession} from "../src/native-edit-session.mjs";
import {openNativeStore} from "../src/native-store.mjs";
import {Client} from "@modelcontextprotocol/client";
import {StdioClientTransport} from "@modelcontextprotocol/client/stdio";
import {fileURLToPath} from "node:url";
import {mkdtempSync,writeFileSync,rmSync} from "node:fs";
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
  }finally{await client.close();}
});

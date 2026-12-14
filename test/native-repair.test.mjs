import test from "node:test";
import assert from "node:assert/strict";
import {createNativeEditSession} from "../src/native-edit-session.mjs";
import {Client} from "@modelcontextprotocol/client";
import {StdioClientTransport} from "@modelcontextprotocol/client/stdio";
import {fileURLToPath} from "node:url";
import {mkdtempSync,writeFileSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import path from "node:path";

const lit=value=>({op:"literal",value}),v=name=>({op:"var",name}),op=(op,...args)=>({op,args});
const after=v("after.result"),before=v("before.result"),x=v("arg.x"),y=v("arg.y");
const goal=(name,expr,when)=>({function:name,ensures:[op("eq",after,expr)],...(when?{when}:{})});
const request=(s,goals,options={})=>s.repair({expectedRevision:0,goals,...options});
const source="fn f(x:int) -> int ensures result >= x = x + 0; fn g(x:int) -> int ensures result >= x = f(x); fn stable(x:int) -> int ensures result == 0 = f(x) - f(x);";

test("automatic repair localizes a shared dependency and skips unrelated declarations",async()=>{
  const s=await createNativeEditSession({source:source+"\n"+Array.from({length:100},(_,i)=>
    "fn other"+i+"(x:int) -> int ensures result >= x = x + "+i+";").join("\n")});
  try{
    const expression=op("add",x,lit("123456789012345678901234567890"));
    const task=await s.defineTask({expectedRevision:0,goals:[goal("f",expression),goal("g",expression)]});
    const r=await s.repair({expectedRevision:0,taskId:task.taskId});
    assert.equal(r.status,"solution");
    assert.equal(r.totalFunctions,103);assert.equal(r.reachableFunctions,2);assert.equal(r.eligibleFunctions,1);
    assert.equal(r.candidatesTried,1);assert.equal(r.attempts[0].kind,"literal");
    assert.equal(r.operation.target.function,"f");
    assert.deepEqual(r.operation.target.path,[1]);
    assert.equal(r.operation.expression.value,"123456789012345678901234567890");
    assert.equal(r.preview.taskGoals.status,"proven");
    assert.equal(r.preview.behaviorImpact.unexpectedChanges,0);
    assert.equal(r.externalChecked,0);
    assert.equal((await s.status({limit:0})).revision,0);
    assert.equal((await s.status({limit:0})).pending.length,1);
  }finally{await s.close();}
});

test("typed operator search uses counterexamples and preserves unrelated behavior",async()=>{
  const s=await createNativeEditSession({source:"fn f(x:int,y:int) -> bool ensures true = x < y; fn stable(x:int,y:int) -> bool ensures result = f(x,y) == f(x,y);"});
  try{
    const r=await request(s,[goal("f",op("gte",x,y))]);
    assert.equal(r.status,"solution");
    assert.equal(r.operation.target.function,"f");
    assert.equal(r.operation.expression.op,"gte");
    assert.ok(r.screenRejected>0);
    assert.equal(r.screened,r.screenRejected+r.verified);
    assert.ok(r.sampleCount>1);
    assert.equal(r.externalChecked,0);
    assert.equal(r.preview.taskGoals.status,"proven");
    assert.equal(r.preview.behaviorImpact.unexpectedChanges,0);
    assert.equal(r.preview.behaviorImpact.functions.find(f=>f.name==="stable").status,"preserved");
    await s.accept({expectedRevision:0,id:r.preview.id});
    assert.equal((await s.run({expectedRevision:1,function:"f",arguments:{x:2,y:2}})).value,true);
    assert.equal((await s.run({expectedRevision:1,function:"f",arguments:{x:1,y:2}})).value,false);
  }finally{await s.close();}
});

test("goal-derived expressions synthesize a conditional result and preserve behavior outside its predicate",async()=>{
  const s=await createNativeEditSession({source:"fn f(x:int) -> int ensures true = x;"});
  try{
    const r=await request(s,[goal("f",op("neg",before),op("lt",x,lit(0)))]);
    assert.equal(r.status,"solution");
    assert.equal(r.attempts.at(-1).kind,"goal-expression");
    assert.equal(r.operation.expression.op,"if");
    assert.equal(r.preview.taskGoals.status,"proven");
    assert.equal(r.externalChecked,0);
    await s.accept({expectedRevision:0,id:r.preview.id});
    for(const [input,expected] of [[-7,"7"],[0,"0"],[9,"9"]])
      assert.equal((await s.run({expectedRevision:1,function:"f",arguments:{x:input}})).value,expected);
  }finally{await s.close();}
});

test("a caller can be repaired instead of changing an out-of-scope shared dependency",async()=>{
  const s=await createNativeEditSession({source:"fn f(x:int) -> int ensures result >= x = x + 0; fn g(x:int) -> int ensures result >= x = f(x);"});
  try{
    const r=await request(s,[goal("g",op("add",x,lit(2)))]);
    assert.equal(r.status,"solution");
    assert.equal(r.operation.target.function,"g");
    assert.ok(r.attempts.some(a=>a.kind==="literal"&&a.target.function==="f"&&a.status==="no-solution"));
    assert.equal(r.preview.behaviorImpact.unexpectedChanges,0);
    await s.accept({expectedRevision:0,id:r.preview.id});
    assert.equal((await s.run({expectedRevision:1,function:"f",arguments:{x:7}})).value,"7");
    assert.equal((await s.run({expectedRevision:1,function:"g",arguments:{x:7}})).value,"9");
  }finally{await s.close();}
});

test("candidate budget, exhausted repair space and achieved goals remain distinct",async()=>{
  const s=await createNativeEditSession({source:"fn f(x:int,y:int) -> bool ensures true = x < y;"});
  try{
    const limited=await request(s,[goal("f",op("gte",x,y))],{maxCandidates:1});
    assert.equal(limited.status,"search-exhausted");
    assert.equal((await s.status({limit:0})).pending.length,0);
    const ok=await request(s,[goal("f",op("lt",x,y))]);
    assert.equal(ok.status,"already-achieved");
    const none=await request(s,[goal("f",lit(true)),goal("f",lit(false))]);
    assert.equal(none.status,"conflicting-goals");
    assert.equal(none.candidatesTried,0);
    assert.deepEqual(none.conflict.goalIndices,[0,1]);
    assert.equal((await s.status({limit:0})).pending.length,0);
    const unreachable=await request(s,[goal("f",lit(true),lit(false))]);
    assert.equal(unreachable.status,"not-established");
    assert.equal(unreachable.candidatesTried,0);
  }finally{await s.close();}
});

test("standard MCP discovers a repair without a node path and returns a normal preview",async t=>{
  const dir=mkdtempSync(path.join(tmpdir(),"gs-repair-"));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const file=path.join(dir,"input.gs");writeFileSync(file,source);
  const client=new Client({name:"repair-test",version:"1.0.0"});
  const call=async(name,args)=>{
    const r=await client.callTool({name,arguments:args});
    assert.notEqual(r.isError,true,JSON.stringify(r));return r.structuredContent;
  };
  try{
    const entry=fileURLToPath(new URL("../src/mcp-stdio.mjs",import.meta.url));
    await client.connect(new StdioClientTransport({command:process.execPath,args:[entry,"--native",file]}));
    const task=await call("gs_native_task",{expectedRevision:0,goals:["f","g"].map(name=>goal(name,op("add",x,lit(37))))});
    const r=await call("gs_native_repair",{expectedRevision:0,taskId:task.taskId,limit:0});
    assert.equal(r.status,"solution");assert.equal(r.operation.expression.value,"37");
    assert.equal(r.attempts.length,0);assert.equal(r.attemptsRemaining,1);
    assert.equal(r.preview.taskGoals.status,"proven");
    const p=await call("gs_native_status",{expectedRevision:0,id:r.preview.id});
    assert.equal(p.taskGoals.status,"proven");
    assert.equal((await call("gs_native_status",{limit:0})).revision,0);
  }finally{await client.close();}
});


test("single-site repair searches the intersection of failing goal dependencies, not their union",async()=>{
  const s=await createNativeEditSession({source:"fn f(x:int) -> int ensures true = x + 0; fn g(x:int) -> int ensures true = x + 0;"});
  try{
    const result=await request(s,[goal("f",op("add",x,lit(2))),goal("g",op("add",x,lit(2)))]);
    assert.equal(result.status,"no-solution-in-search-space");
    assert.equal(result.reachableFunctions,2);
    assert.equal(result.eligibleFunctions,0);
    assert.equal(result.candidatesTried,0);
    assert.equal((await s.status({limit:0})).pending.length,0);
  }finally{await s.close();}
});

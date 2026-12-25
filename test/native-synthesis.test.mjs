import test from "node:test";
import assert from "node:assert/strict";
import {createNativeEditSession} from "../src/native-edit-session.mjs";
import {Client} from "../src/zero-dep-mcp-client.mjs";
import {StdioClientTransport} from "../scripts/dev-js-tests/stdio-fixture.mjs";
import {fileURLToPath} from "node:url";
import {mkdtempSync,writeFileSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import path from "node:path";

const lit=value=>({op:"literal",value}),v=name=>({op:"var",name}),op=(op,...args)=>({op,args});
const after=v("after.result"),x=v("arg.x");
const goal=(name,expr)=>({function:name,ensures:[expr]});
const site={function:"f",section:"body",path:[1]};
const source="fn f(x:int) -> int ensures result >= x = x + 0; fn g(x:int) -> int ensures result >= x = f(x); fn stable(x:int) -> int ensures result == 0 = f(x) - f(x);";
async function request(s,goals,options={}){
  const target=options.target??site;
  const node=await s.inspect({expectedRevision:0,target});
  return s.synthesize({expectedRevision:0,target,expectedNode:node.nodeHash,goals,...options});
}

test("one symbolic repair discovers an arbitrary precision coefficient and checks dependent behavior",async()=>{
  const s=await createNativeEditSession({source});
  try{
    const huge="123456789012345678901234567890";
    const expression=op("eq",after,op("add",x,lit(huge)));
    const task=await s.defineTask({expectedRevision:0,goals:[goal("f",expression),goal("g",expression)]});
    const node=await s.inspect({expectedRevision:0,target:site});
    const r=await s.synthesize({expectedRevision:0,target:site,expectedNode:node.nodeHash,taskId:task.taskId});
    assert.equal(r.status,"solution");
    assert.equal(r.operation.expression.value,huge);assert.equal(r.iterations,1);
    assert.equal(r.externalChecked,0);assert.equal(r.preview.status,"proven");
    assert.equal(r.preview.taskGoals.status,"proven");
    assert.equal(r.preview.behaviorImpact.unexpectedChanges,0);
    assert.equal(r.preview.behaviorImpact.functions.find(f=>f.name==="stable").status,"preserved");
    assert.equal((await s.run({expectedRevision:0,function:"f",arguments:{x:3}})).value,"3");
    assert.equal((await s.status({limit:0})).pending.length,1);
    await s.accept({expectedRevision:0,id:r.preview.id});
    assert.equal((await s.run({expectedRevision:1,function:"g",arguments:{x:3}})).value,String(BigInt(huge)+3n));
  }finally{await s.close();}
});

test("counterexample refinement incorporates failing contracts, not just the task goal",async()=>{
  const s=await createNativeEditSession({source:"fn f(x:int) -> int ensures result >= x + 5 = x + 0;"});
  try{
    const goals=[goal("f",op("gte",after,op("add",x,lit(1))))];
    const limited=await request(s,goals,{maxIterations:1});
    assert.equal(limited.status,"search-exhausted");
    assert.equal((await s.status({limit:0})).pending.length,0);
    const result=await request(s,goals);
    assert.equal(result.status,"solution");
    assert.equal(result.iterations,2);
    assert.equal(result.attempts[0].contracts,"failed");
    assert.equal(result.operation.expression.value,"5");
    assert.equal(result.preview.status,"proven");
    assert.equal(result.preview.taskGoals.status,"proven");
    assert.equal(result.externalChecked,0);
  }finally{await s.close();}
});

test("a requested change cannot silently alter an out-of-scope dependent function",async()=>{
  const s=await createNativeEditSession({source});
  try{
    const goals=[goal("f",op("eq",after,op("add",x,lit(1))))];
    const impossible=await request(s,goals);
    assert.equal(impossible.status,"no-solution");
    assert.equal(impossible.attempts[0].behavior,"changed");
    assert.ok(impossible.samples.some(s=>s.kind==="preserve"&&s.function==="g"));
    assert.equal((await s.status({limit:0})).pending.length,0);
    const allowed=await request(s,goals,{intendedChanges:["f","g"]});
    assert.equal(allowed.status,"solution");
    assert.equal(allowed.preview.behaviorImpact.unexpectedChanges,0);
    assert.equal(allowed.operation.expression.value,"1");
    assert.equal((await s.status({limit:0})).revision,0);
  }finally{await s.close();}
});

test("synthesis distinguishes equal source functions, boolean holes and already satisfied goals",async()=>{
  const s=await createNativeEditSession({source:"fn f(x:int) -> int ensures result >= x = x + 0; fn g(x:int) -> int ensures result >= x = x + 0;"});
  try{
    const unchanged=await request(s,[goal("f",op("eq",after,x))]);
    assert.equal(unchanged.status,"already-achieved");assert.equal(unchanged.iterations,0);
    const result=await request(s,[goal("f",op("eq",after,op("add",x,lit(2))))]);
    assert.equal(result.status,"solution");
    assert.equal(result.preview.behaviorImpact.identical,1);
    assert.equal(result.operation.expression.value,"2");
    const wrongSite=await s.inspect({expectedRevision:0,target:{...site,path:[]}});
    await assert.rejects(s.synthesize({expectedRevision:0,target:{...site,path:[]},expectedNode:wrongSite.nodeHash,goals:[goal("f",lit(true))]}),/body literal/);
    await assert.rejects(s.synthesize({expectedRevision:0,target:site,expectedNode:"0".repeat(64),goals:[goal("f",lit(true))]}),/Stale native expression/);
  }finally{await s.close();}
  const b=await createNativeEditSession({source:"fn f(x:bool) -> bool ensures true = false;"});
  try{
    const yes=await request(b,[goal("f",after)],{target:{...site,path:[]}});
    assert.equal(yes.status,"solution");assert.equal(yes.operation.expression.value,true);
    const no=await request(b,[goal("f",op("eq",after,x))],{target:{...site,path:[]}});
    assert.equal(no.status,"no-solution");
    assert.equal(no.externalChecked,0);
  }finally{await b.close();}
});

test("unreachable task domains do not trigger arbitrary literal search",async()=>{
  const s=await createNativeEditSession({source});
  try{
    const r=await request(s,[{...goal("f",lit(true)),when:lit(false)}]);
    assert.equal(r.status,"not-established");assert.equal(r.iterations,0);
    assert.equal(r.taskGoals.goals[0].status,"unreachable");
  }finally{await s.close();}
});

test("standard MCP synthesis returns a normal revision-pinned preview without publication",async t=>{
  const dir=mkdtempSync(path.join(tmpdir(),"gs-synthesis-"));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const file=path.join(dir,"input.gs");writeFileSync(file,source);
  const client=new Client({name:"synthesis-test",version:"1.0.0"});
  const call=async(name,args)=>{
    const r=await client.callTool({name,arguments:args});
    assert.notEqual(r.isError,true,JSON.stringify(r));return r.structuredContent;
  };
  try{
    const entry=fileURLToPath(new URL("../src/mcp-stdio.mjs",import.meta.url));
    await client.connect(new StdioClientTransport({command:process.execPath,args:[entry,"--native",file]}));
    const goals=["f","g"].map(name=>goal(name,op("eq",after,op("add",x,lit(37)))));
    const task=await call("gs_native_task",{expectedRevision:0,goals});
    const node=await call("gs_native_inspect",{expectedRevision:0,target:site});
    const r=await call("gs_native_synthesize",{expectedRevision:0,target:site,expectedNode:node.nodeHash,taskId:task.taskId,limit:0});
    assert.equal(r.status,"solution");assert.equal(r.operation.expression.value,"37");
    assert.equal(r.preview.taskGoals.status,"proven");
    assert.equal((await call("gs_native_status",{limit:0})).revision,0);
    const p=await call("gs_native_status",{expectedRevision:0,id:r.preview.id});
    assert.equal(p.taskGoals.status,"proven");assert.equal(p.taskId,task.taskId);
  }finally{await client.close();}
});

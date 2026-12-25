import test from "node:test";
import assert from "node:assert/strict";
import {createNativeEditSession} from "../src/native-edit-session.mjs";
import {compileNative} from "../src/native-language.mjs";
import {createNativeVerifier,compileNativeTask} from "../src/native-proof.mjs";
import {Client} from "../src/zero-dep-mcp-client.mjs";
import {StdioClientTransport} from "../scripts/dev-js-tests/stdio-fixture.mjs";
import {fileURLToPath} from "node:url";
import {mkdtempSync,writeFileSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import path from "node:path";

const lit=value=>({op:"literal",value}),v=name=>({op:"var",name}),op=(op,...args)=>({op,args});
const x=v("arg.x"),after=v("after.result");
const goal=(name,value)=>({function:name,ensures:[op("eq",after,op("add",x,lit(value)))]});
const request=(s,goals,options={})=>s.repair({expectedRevision:0,goals,maxSites:2,...options});
const independent="fn f(x:int) -> int ensures result >= x = x+0; fn g(x:int) -> int ensures result >= x = x+0;";
const dependent="fn f(x:int) -> int ensures result >= x = x+0; fn g(x:int) -> int ensures result >= x = f(x)+0;";
const values=r=>Object.fromEntries(r.operations.map(o=>[o.target.function,o.expression.value]));

test("joint repair solves distinct literals in identical source functions without publishing intermediate revisions",async()=>{
  const s=await createNativeEditSession({source:independent});
  try{
    const goals=[goal("f","123456789012345678901234567890"),goal("g",17)];
    const one=await request(s,goals,{maxSites:1});
    assert.equal(one.status,"no-solution-in-search-space");assert.equal(one.eligibleFunctions,0);
    const r=await request(s,goals);
    assert.equal(r.status,"solution");
    assert.equal(r.candidatesTried,1);assert.equal(r.operations.length,2);
    assert.deepEqual(values(r),{f:"123456789012345678901234567890",g:"17"});
    assert.equal(r.attempts[0].iterations,1);
    assert.equal(r.preview.taskGoals.status,"proven");
    assert.equal(r.preview.status,"proven");
    assert.equal(r.preview.behaviorImpact.unexpectedChanges,0);
    assert.equal(r.externalChecked,0);
    assert.equal((await s.status({limit:0})).revision,0);
    assert.equal((await s.status({limit:0})).pending.length,1);
    await s.accept({expectedRevision:0,id:r.preview.id});
    assert.equal((await s.run({expectedRevision:1,function:"f",arguments:{x:1}})).value,"123456789012345678901234567891");
    assert.equal((await s.run({expectedRevision:1,function:"g",arguments:{x:1}})).value,"18");
  }finally{await s.close();}
});

test("joint repair accounts for a changed callee when solving a caller goal",async()=>{
  const s=await createNativeEditSession({source:dependent});
  try{
    const r=await request(s,[goal("f",5),goal("g",2)]);
    assert.equal(r.status,"solution");
    assert.deepEqual(values(r),{f:"5",g:"-3"});
    assert.equal(r.preview.taskGoals.status,"proven");
    assert.equal(r.preview.status,"proven");
    assert.equal(r.externalChecked,0);
  }finally{await s.close();}
});

test("joint repair discovers a compensation site outside the failing goal dependency closure",async()=>{
  const s=await createNativeEditSession({source:dependent});
  try{
    const r=await request(s,[goal("f",5)]);
    assert.equal(r.status,"solution");
    assert.equal(r.reachableFunctions,1);
    assert.equal(r.joint.regionFunctions,2);
    assert.deepEqual(values(r),{f:"5",g:"-5"});
    assert.equal(r.preview.behaviorImpact.functions.find(f=>f.name==="g").status,"preserved");
    assert.equal(r.preview.behaviorImpact.unexpectedChanges,0);
    assert.equal(r.preview.status,"proven");
    assert.equal(r.externalChecked,0);
  }finally{await s.close();}
});

test("one constructive relation replaces two literal searches; explicit joint holes remain solvable",async()=>{
  const source="fn f(x:int) -> int ensures true = x*1+0;",
    p=compileNative(source),goals=[{function:"f",ensures:[op("eq",op("sub",after,op("mul",x,lit(3))),lit(7))]}];
  const s=await createNativeEditSession({source});
  try{
    const r=await request(s,goals);
    assert.equal(r.status,"solution");assert.equal(r.candidatesTried,1);assert.equal(r.candidateSites,0);
    assert.equal(r.attempts[0].kind,"constructive-relation");
    assert.equal(r.operation.target.function,"f");
    assert.equal(r.preview.taskGoals.status,"proven");
    assert.equal(r.externalChecked,0);
    await s.accept({expectedRevision:0,id:r.preview.id});
    assert.equal((await s.run({expectedRevision:1,function:"f",arguments:{x:10}})).value,"37");
  }finally{await s.close();}
  const verifier=await createNativeVerifier({solver:"native"});
  try{
    const result=await verifier.solveLiteralSetSamples(p,compileNativeTask(p,goals),
      [{function:"f",section:"body",path:[1]},{function:"f",section:"body",path:[0,1]}],
      [0,1,10].map(x=>({kind:"goal",function:"f",goal:0,arguments:{x}})));
    assert.equal(result.status,"sat");assert.deepEqual(result.values,["7","3"]);
  }finally{await verifier.close();}
});

test("joint literal constraints support mixed types and reject duplicate sites",async()=>{
  const p=compileNative("fn f(x:int) -> int = x+0; fn b(x:bool) -> bool = false;");
  const goals=compileNativeTask(p,[goal("f",13),{function:"b",ensures:[after]}]);
  const sites=[{function:"f",section:"body",path:[1]},{function:"b",section:"body",path:[]}];
  const samples=[{kind:"goal",function:"f",goal:0,arguments:{x:3}},
    {kind:"goal",function:"b",goal:1,arguments:{x:true}}];
  const verifier=await createNativeVerifier({solver:"native"});
  try{
    const r=await verifier.solveLiteralSetSamples(p,goals,sites,samples);
    assert.equal(r.status,"sat");assert.deepEqual(r.values,["13",true]);
    const excluded=await verifier.solveLiteralSetSamples(p,goals,sites,samples,[r.values]);
    assert.equal(excluded.status,"unsat");
    await assert.rejects(verifier.solveLiteralSetSamples(p,goals,[sites[0],sites[0]],samples),/Duplicate synthesis target/);
  }finally{await verifier.close();}
});

test("joint coverage pruning and explicit topology budget never imply a proof of impossibility prematurely",async()=>{
  const source=independent+" fn h(x:int) -> int ensures result >= x = x+0;";
  const s=await createNativeEditSession({source});
  try{
    const goals=[goal("f",3),goal("g",5),goal("h",7)];
    const limited=await request(s,goals,{maxSites:3,maxTopologySteps:1});
    assert.equal(limited.status,"search-exhausted");
    assert.equal(limited.joint.exhausted,true);
    assert.equal((await s.status({limit:0})).pending.length,0);
    const tooSmall=await request(s,goals,{maxSites:2});
    assert.equal(tooSmall.status,"no-solution-in-search-space");
    assert.equal(tooSmall.candidatesTried,0);
    assert.ok(tooSmall.joint.coveragePruned>0);
    const enough=await request(s,goals,{maxSites:3});
    assert.equal(enough.status,"solution");
    assert.deepEqual(values(enough),{f:"3",g:"5",h:"7"});
    assert.equal(enough.externalChecked,0);
  }finally{await s.close();}
});

test("standard MCP returns one atomic preview for a jointly synthesized repair",async t=>{
  const dir=mkdtempSync(path.join(tmpdir(),"gs-joint-repair-"));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const file=path.join(dir,"input.gs");writeFileSync(file,dependent);
  const client=new Client({name:"joint-test",version:"1.0.0"});
  const call=async(name,args)=>{
    const r=await client.callTool({name,arguments:args});
    assert.notEqual(r.isError,true,JSON.stringify(r));return r.structuredContent;
  };
  try{
    const entry=fileURLToPath(new URL("../src/mcp-stdio.mjs",import.meta.url));
    await client.connect(new StdioClientTransport({command:process.execPath,args:[entry,"--native",file]}));
    const task=await call("gs_native_task",{expectedRevision:0,goals:[goal("f",5),goal("g",2)]});
    const r=await call("gs_native_repair",{expectedRevision:0,taskId:task.taskId,maxSites:2,limit:0});
    assert.equal(r.status,"solution");assert.deepEqual(values(r),{f:"5",g:"-3"});
    assert.equal(r.preview.taskGoals.status,"proven");
    assert.equal((await call("gs_native_status",{limit:0})).revision,0);
    const accepted=await call("gs_native_accept",{expectedRevision:0,id:r.preview.id});
    assert.equal(accepted.revision,1);
    const result=await call("gs_native_run",{expectedRevision:1,function:"g",arguments:{x:10}});
    assert.equal(result.value,"12");
  }finally{await client.close();}
});

test("joint construction derives whole expressions for independent goals without literal repair sites",async()=>{
  const s=await createNativeEditSession({source:"fn f(x:int,y:int) -> bool ensures true = x < y; fn g(x:int,y:int) -> bool ensures true = x > y;"});
  try{
    const goals=[{function:"f",ensures:[op("eq",after,op("gte",x,v("arg.y")))]},
      {function:"g",ensures:[op("eq",after,op("lte",x,v("arg.y")))]}];
    const r=await request(s,goals);
    assert.equal(r.status,"solution");
    assert.equal(r.joint.literalSites,0);
    assert.equal(r.attempts[0].kind,"joint-goal-expression");
    assert.deepEqual(r.operations.map(o=>[o.target.function,o.expression.op]),[["f","gte"],["g","lte"]]);
    assert.equal(r.preview.taskGoals.status,"proven");
    assert.equal(r.externalChecked,0);
    assert.equal(r.verified,1);
    assert.equal(r.preview.behaviorImpact.unexpectedChanges,0);
  }finally{await s.close();}
});

test("historical conjunction retains the constructive lane under a one-candidate budget",async()=>{
  const p=compileNative("fn f(x:int,h:int)->int ensures true=x;");
  const goals=compileNativeTask(p,["f: result+h==before.result"]);
  const s=await createNativeEditSession({program:p}),verifier=await createNativeVerifier({solver:"native"});
  try{
    const r=await s.repairConjunction([{baseline:p,goals}],{expectedRevision:0,
      intendedChanges:["f"],maxCandidates:1,maxSites:1});
    assert.equal(r.status,"solution");assert.equal(r.candidatesTried,1);
    assert.equal(r.attempts[0].kind,"constructive-relation");
    const candidate=r.preview.program;
    assert.ok(candidate);assert.equal((await verifier.checkProgram(candidate)).status,"proven");
    assert.equal((await verifier.verifyGoals(p,candidate,goals)).status,"proven");
    assert.equal((await s.status({limit:0})).revision,0);
  }finally{await verifier.close();await s.close();}
});

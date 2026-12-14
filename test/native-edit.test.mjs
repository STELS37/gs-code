import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {fileURLToPath} from "node:url";
import {Client} from "@modelcontextprotocol/client";
import {StdioClientTransport} from "../scripts/stdio-fixture.mjs";
import {compileNative,validateNativeProgram,runNativeProgram} from "../src/native-language.mjs";
import {createNativeEditSession} from "../src/native-edit-session.mjs";
const file=fileURLToPath(new URL("../examples/native-wallet.gs",import.meta.url));
const entry=fileURLToPath(new URL("../src/mcp-stdio.mjs",import.meta.url));
const source=readFileSync(file,"utf8");
const target={function:"debit",section:"body",path:[]};
const subtarget={...target,path:[1]};
const op=(node,expression,t=target)=>({kind:"replace-expression",target:t,expectedNode:node.nodeHash,expression});
test("native IR validates exact typed semantics, rejects forged types, hashes, unknown calls and cycles",()=>{
  const program=compileNative(source);
  assert.deepEqual(validateNativeProgram(program),program);
  assert.equal(runNativeProgram(program,"checkout_display",{balance:10,amount:3}),7n);
  const corrupt=structuredClone(program);delete corrupt.semanticHash;delete corrupt.functions[0].semanticHash;
  corrupt.functions[0].body.type="bool";
  assert.throws(()=>validateNativeProgram(corrupt),/type annotation/);
  const hash=structuredClone(program);hash.functions[0].semanticHash="bad";
  assert.throws(()=>validateNativeProgram(hash),/fingerprint/);
  const cycle=structuredClone(program);delete cycle.semanticHash;delete cycle.functions[0].semanticHash;
  cycle.functions[0].body={op:"call",callee:"debit",args:[{op:"var",name:"balance"},{op:"var",name:"amount"}]};
  assert.throws(()=>validateNativeProgram(cycle),/recursive/);
  cycle.functions[0].body.callee="missing";
  assert.throws(()=>validateNativeProgram(cycle),/unknown function/);
});
test("structured previews isolate competing revisions and validate edited nodes before proof",async()=>{
  const session=await createNativeEditSession({program:compileNative(source)});
  try{
    const before=await session.status();
    assert.equal(before.status,"proven");
    const node=await session.inspect({expectedRevision:0,target});
    const rhs=await session.inspect({expectedRevision:0,target:subtarget});
    await assert.rejects(session.preview({expectedRevision:0,operations:[{...op(node,{op:"literal",value:"0"}),expectedNode:"bad"}]}),/Stale native expression/);
    await assert.rejects(session.preview({expectedRevision:0,operations:[op(rhs,{op:"literal",value:false},subtarget)]}),/incompatible/);
    const broken=await session.preview({expectedRevision:0,operations:[op(node,{op:"add",args:node.node.args})]});
    assert.equal(broken.status,"failed");assert.equal(broken.checked,3);assert.equal(broken.reused,1);assert.equal(broken.sourceParses,0);
    assert.deepEqual(broken.affected.filter(f=>f.after==="failed").map(f=>f.name),["debit","checkout"]);
    const fixed=await session.preview({expectedRevision:0,operations:[op(node,{op:"sub",args:node.node.args})]});
    assert.equal(fixed.status,"proven");
    assert.equal((await session.status()).pending.length,2);
    assert.equal((await session.run({expectedRevision:0,function:"checkout",arguments:{balance:10,amount:3}})).value,"7");
    const accepted=await session.accept({expectedRevision:0,id:fixed.id});
    assert.equal(accepted.revision,1);
    assert.equal(accepted.pending.length,0);
    await assert.rejects(session.accept({expectedRevision:0,id:broken.id}),/Stale native revision/);
    await assert.rejects(session.accept({expectedRevision:1,id:broken.id}),/not found/);
    assert.deepEqual((await session.export({expectedRevision:1})).program,compileNative(source));
  }finally{await session.close();}
});
test("native semantic editing works over a standard MCP client without rewriting files",async()=>{
  const client=new Client({name:"native-independent-test",version:"1.0.0"});
  const call=async(name,args={},error=false)=>{
    const res=await client.callTool({name,arguments:args});
    if(error){assert.equal(res.isError,true);return;}
    assert.notEqual(res.isError,true,JSON.stringify(res));
    return res.structuredContent;
  };
  try{
    await client.connect(new StdioClientTransport({command:process.execPath,args:[entry,"--native",file]}));
    const names=(await client.listTools()).tools.map(t=>t.name);
    assert.equal(new Set(names).size,names.length);
    for(const name of ["gs_native_status","gs_native_inspect","gs_native_preview","gs_native_accept","gs_native_discard","gs_native_run","gs_native_task","gs_native_repair"])
      assert.ok(names.includes(name),name);
    assert.ok(!names.includes("gs_native_goal_update"));
    const before=await call("gs_native_status");
    assert.equal(before.status,"proven");
    const node=await call("gs_native_inspect",{expectedRevision:0,target});
    const bad=await call("gs_native_preview",{expectedRevision:0,limit:1,operations:[{
      kind:"replace-operator",target,expectedNode:node.nodeHash,operator:"add"
    }]});
    assert.equal(bad.status,"failed");assert.equal(bad.sourceParses,0);
    assert.equal(bad.affected.length,1);assert.equal(bad.affectedTotal,3);assert.equal(bad.affectedRemaining,2);
    const issues=await call("gs_native_status",{expectedRevision:0,id:bad.id,issuesOnly:true});
    assert.equal(issues.matchedFunctions,2);
    assert.ok(issues.functions.every(f=>f.status==="failed"&&f.counterexample));
    const summary=await call("gs_native_status",{limit:0});
    assert.equal(summary.functions.length,0);assert.equal(summary.functionCount,4);
    const one=await call("gs_native_status",{expectedRevision:0,query:"absolute"});
    assert.deepEqual(one.functions.map(f=>f.name),["absolute"]);
    assert.equal((await call("gs_native_status")).revision,0);
    await call("gs_native_discard",{expectedRevision:0,id:bad.id});
    const fix=await call("gs_native_preview",{expectedRevision:0,operations:[op(node,node.node)]});
    assert.equal(fix.status,"proven");
    assert.equal((await call("gs_native_accept",{expectedRevision:0,id:fix.id})).revision,1);
    await call("gs_native_inspect",{expectedRevision:0,target},true);
    const exported=await call("gs_native_export",{expectedRevision:1});
    assert.deepEqual(exported.program,compileNative(source));
    assert.equal((await call("gs_native_run",{expectedRevision:1,function:"checkout",arguments:{balance:100,amount:30}})).value,"70");
    assert.equal(readFileSync(file,"utf8"),source);
  }finally{await client.close();}
});

test("agent context is paginated without losing proof issues beyond the first page",async()=>{
  const source="fn seed(x:int) -> int ensures result >= x = x + 1;\n"+
    Array.from({length:80},(_,i)=>"fn leaf"+String(i).padStart(3,"0")+"(x:int) -> int ensures result >= x = seed(x);").join("\n");
  const session=await createNativeEditSession({source});
  try{
    const initial=await session.status();
    assert.equal(initial.functions.length,32);assert.equal(initial.remainingFunctions,49);
    const last=await session.status({expectedRevision:0,offset:80});
    assert.equal(last.functions[0].name,"leaf079");assert.equal(last.remainingFunctions,0);
    const target={function:"seed",section:"body",path:[]};
    const node=await session.inspect({expectedRevision:0,target});
    const bad=await session.preview({expectedRevision:0,operations:[{kind:"replace-operator",target,expectedNode:node.nodeHash,operator:"sub"}]});
    assert.equal(bad.status,"failed");assert.equal(bad.affectedTotal,81);assert.equal(bad.affectedRemaining,49);
    const issues=await session.status({expectedRevision:0,id:bad.id,issuesOnly:true,affectedOnly:true,offset:80});
    assert.equal(issues.matchedFunctions,81);assert.equal(issues.functions[0].name,"leaf079");
    assert.equal(issues.functions[0].status,"failed");
    assert.ok(issues.functions[0].counterexample);
    assert.equal((await session.status({limit:0})).status,"proven");
    await assert.rejects(session.status({expectedRevision:1,id:bad.id}),/Stale native revision/);
    await assert.rejects(session.preview({expectedRevision:0,operations:[{kind:"replace-operator",target,expectedNode:node.nodeHash,operator:"not"}]}),/arity/);
  }finally{await session.close();}
});

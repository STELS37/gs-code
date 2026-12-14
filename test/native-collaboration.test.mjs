import test from "node:test";
import assert from "node:assert/strict";
import {mkdtempSync,rmSync,readdirSync} from "node:fs";
import path from "node:path";
import {tmpdir} from "node:os";
import {fileURLToPath} from "node:url";
import {Client} from "@modelcontextprotocol/client";
import {StdioClientTransport} from "@modelcontextprotocol/client/stdio";
import {compileNative} from "../src/native-language.mjs";
import {openNativeStore,migrateNativeStore} from "../src/native-store.mjs";
import {createNativeEditSession} from "../src/native-edit-session.mjs";

const entry=fileURLToPath(new URL("../src/mcp-stdio.mjs",import.meta.url));
function fixture(t,source){
  const dir=mkdtempSync(path.join(tmpdir(),"gs-collaboration-"));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const storePath=path.join(dir,"project"),proofCacheDir=path.join(dir,"proof");
  const store=openNativeStore(storePath);
  try{store.initialize(compileNative(source));}finally{store.close();}
  return {dir,storePath,proofCacheDir,open:()=>createNativeEditSession({store:openNativeStore(storePath),proofCacheDir})};
}
async function proposal(session,functionName,path,value,extra={}){
  const target={function:functionName,section:"body",path};
  const node=await session.inspect({expectedRevision:0,target});
  return session.preview({expectedRevision:0,...extra,
    operations:[{kind:"replace-expression",target,expectedNode:node.nodeHash,expression:{op:"literal",value}}]});
}
async function connect(f){
  const client=new Client({name:"gs-collaboration-test",version:"1.0.0"});
  await client.connect(new StdioClientTransport({command:process.execPath,args:[entry,"--native-store",f.storePath,"--proof-cache",f.proofCacheDir]}));
  const call=async(name,args={})=>{
    const result=await client.callTool({name,arguments:args});
    assert.notEqual(result.isError,true,JSON.stringify(result));
    return result.structuredContent;
  };
  return {call,close:()=>client.close(),inspect:args=>call("gs_native_inspect",args),preview:args=>call("gs_native_preview",args)};
}
const pair="fn f(x:int) -> int ensures result >= 0 = 1 + 2;";
test("all proposals survive local preview invalidation and process exit, with one canonical handoff per intent",async t=>{
  const f=fixture(t,pair),a=await connect(f),b=await f.open();
  let left,right;
  try{
    left=await proposal(a,"f",[0],3);
    right=await proposal(a,"f",[1],4);
    assert.ok(left.handoffId&&right.handoffId);
    assert.equal((await proposal(b,"f",[1],4)).handoffId,right.handoffId);
    assert.equal((await b.memory({kind:"handoff",state:"pending",limit:0})).total,2);
    // No explicit checkpoint. Accepting one preview clears the others from the session.
    await a.call("gs_native_accept",{expectedRevision:0,id:left.id});
    assert.deepEqual((await a.call("gs_native_status",{limit:0})).pending,[]);
  }finally{await a.close();await b.close();}
  const next=await connect(f);
  try{
    const list=await next.call("gs_native_memory",{state:"pending"});
    assert.equal(list.headRevision,1);
    assert.deepEqual(list.records.map(r=>r.id),[right.handoffId]);
    const merged=await next.call("gs_native_integrate",{handoffId:right.handoffId});
    assert.equal(merged.status,"merged");assert.equal(merged.revision,2);
    assert.equal((await next.call("gs_native_run",{expectedRevision:2,function:"f",arguments:{x:0}})).value,"7");
    const integrated=await next.call("gs_native_memory",{kind:"handoff",state:"integrated",limit:1});
    assert.equal(integrated.total,2);assert.equal(integrated.remaining,1);
    assert.equal(integrated.records[0].acceptedRevision,1);
    const detail=await next.call("gs_native_memory",{id:right.handoffId});
    assert.equal(detail.state,"integrated");assert.equal(detail.receipts.items[0].revision,2);
    const retry=await next.call("gs_native_integrate",{handoffId:right.handoffId});
    assert.equal(retry.status,"already-integrated");assert.equal(retry.revision,2);
    assert.equal(readdirSync(path.join(f.storePath,"agent-memory","commits")).filter(n=>n.endsWith(".json")).length,3);
  }finally{await next.close();}
  // Both task-free acceptance receipts and the outstanding-work projection survive migration.
  const destination=path.join(f.dir,"migrated");
  assert.equal(migrateNativeStore(f.storePath,destination).memoryRecords,2);
  const migrated=await createNativeEditSession({store:openNativeStore(destination),proofCacheDir:f.proofCacheDir});
  try{
    assert.equal((await migrated.memory({state:"integrated"})).total,2);
    assert.equal((await migrated.memory({state:"pending"})).total,0);
  }finally{await migrated.close();}
});
test("independent MCP processes integrate the same saved proposal exactly once",async t=>{
  const f=fixture(t,pair),author=await connect(f);
  let p;
  try{p=await proposal(author,"f",[0],6);}finally{await author.close();}
  const agents=await Promise.all([connect(f),connect(f),connect(f)]);
  try{
    const results=await Promise.all(agents.map(a=>a.call("gs_native_integrate",{handoffId:p.handoffId})));
    assert.equal(results.filter(r=>r.status==="merged").length,1);
    assert.equal(results.filter(r=>r.status==="already-integrated").length,2);
    assert.ok(results.every(r=>r.revision===1));
    const store=openNativeStore(f.storePath);
    try{assert.equal(store.stats().revisions,2);assert.equal(store.handoffReceipts(p.handoffId).total,1);}
    finally{store.close();}
  }finally{await Promise.all(agents.map(a=>a.close()));}
});
test("direct integration preserves incompatible proposals and rechecks the original mathematical task",async t=>{
  const f=fixture(t,pair),a=await f.open(),b=await f.open();
  try{
    const task=await proposal(a,"f",[0],2,{goals:["f=before.result+1"]});
    const overlap=await proposal(a,"f",[0],9);
    const other=await proposal(b,"f",[1],3);
    assert.equal(task.taskGoals.status,"proven");
    assert.equal((await b.integrate({handoffId:other.handoffId})).status,"merged");
    const failed=await a.integrate({handoffId:task.handoffId});
    assert.equal(failed.status,"unproven-intent");assert.equal(failed.taskGoals.status,"failed");
    assert.equal(failed.proofStatus,"proven");assert.equal(failed.currentRevision,1);
    assert.equal((await a.memory({id:task.handoffId})).state,"pending");
    assert.equal((await a.integrate({handoffId:overlap.handoffId})).status,"merged");
    const conflict=await b.integrate({handoffId:task.handoffId});
    assert.equal(conflict.status,"conflict");
    assert.equal(conflict.handoffId,task.handoffId);
    assert.equal((await b.memory({id:task.handoffId})).state,"pending");
  }finally{await a.close();await b.close();}
});
test("direct integration protects declared unaffected functions and detects joint contract failure",async t=>{
  const f=fixture(t,"fn a(x:int) -> int ensures result >= 0 = 1;\nfn b(x:int) -> int ensures result >= 0 = 1;\nfn total(x:int) -> int ensures result >= 0 = a(x)+b(x)-1;");
  const a=await f.open(),b=await f.open();
  try{
    const strict=await proposal(a,"a",[],0,{intendedChanges:["a"]});
    const rejected=await a.integrate({handoffId:strict.handoffId});
    assert.equal(rejected.status,"unproven-behavior");
    assert.equal(rejected.behaviorImpact.unexpectedChanges,1);
    const left=await proposal(a,"a",[],0),right=await proposal(b,"b",[],0);
    assert.equal(left.status,"proven");assert.equal(right.status,"proven");
    assert.equal((await a.integrate({handoffId:left.handoffId})).status,"merged");
    const result=await b.integrate({handoffId:right.handoffId});
    assert.equal(result.status,"unproven");assert.equal(result.issues[0].name,"total");
    assert.equal((await b.memory({state:"pending"})).total,2);
    assert.equal((await b.memory({state:"integrated"})).total,1);
    const store=openNativeStore(f.storePath);try{assert.equal(store.stats().headRevision,1);}finally{store.close();}
  }finally{await a.close();await b.close();}
});
test("six independently authored deltas converge without branches or duplicate revisions",async t=>{
  const count=6,f=fixture(t,Array.from({length:count},(_,i)=>"fn f"+i+"(x:int) -> int ensures result >= x = x+0;").join("\n"));
  const agents=await Promise.all(Array.from({length:count},()=>connect(f)));
  let proposals;
  try{
    proposals=await Promise.all(agents.map((a,i)=>proposal(a,"f"+i,[1],i+1)));
    assert.equal(new Set(proposals.map(p=>p.handoffId)).size,count);
    const pending=await agents[0].call("gs_native_memory",{state:"pending"});
    assert.equal(pending.total,count);
    let outstanding=proposals.map((p,i)=>({id:p.handoffId,agent:agents[i]}));
    for(let round=0;outstanding.length&&round<count;round++){
      const results=await Promise.all(outstanding.map(p=>p.agent.call("gs_native_integrate",{handoffId:p.id})));
      assert.ok(results.every(r=>["merged","retry","already-integrated"].includes(r.status)),JSON.stringify(results));
      outstanding=outstanding.filter((_,i)=>results[i].status==="retry");
    }
    assert.equal(outstanding.length,0);
    const done=await agents[0].call("gs_native_memory",{state:"integrated"});
    assert.equal(done.total,count);assert.equal(done.headRevision,count);
    await agents[0].call("gs_native_refresh");
    for(let i=0;i<count;i++)
      assert.equal((await agents[0].call("gs_native_run",{expectedRevision:count,function:"f"+i,arguments:{x:10}})).value,String(11+i));
    const store=openNativeStore(f.storePath);try{assert.equal(store.stats().revisions,count+1);}finally{store.close();}
  }finally{await Promise.all(agents.map(a=>a.close()));}
});

import test from "node:test";
import assert from "node:assert/strict";
import {mkdtempSync,rmSync,readFileSync,readdirSync,statSync} from "node:fs";
import path from "node:path";
import {tmpdir} from "node:os";
import {fileURLToPath} from "node:url";
import {Client} from "../src/zero-dep-mcp-client.mjs";
import {StdioClientTransport} from "../scripts/dev-js-tests/stdio-fixture.mjs";
import {openNativeStore} from "../src/native-store.mjs";
import {compileNative} from "../src/native-language.mjs";
import {createNativeEditSession} from "../src/native-edit-session.mjs";

const initial=compileNative("fn f(x:int) -> int ensures result >= x = (x+1)+1;");
const goals=[{function:"f",ensures:[{op:"eq",args:[{op:"var",name:"after.result"},{op:"add",args:[{op:"var",name:"before.result"},{op:"literal",value:1}]}]}]}];
const fixture=t=>{
  const dir=mkdtempSync(path.join(tmpdir(),"gs-agent-memory-"));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const storePath=path.join(dir,"store"),proofCacheDir=path.join(dir,"proof");
  const store=openNativeStore(storePath);store.initialize(initial);store.close();
  return {storePath,proofCacheDir,open:()=>createNativeEditSession({store:openNativeStore(storePath),proofCacheDir})};
};
async function preview(session,path,value,taskId,expectedRevision=0){
  const target={function:"f",section:"body",path},node=await session.inspect({expectedRevision,target});
  return session.preview({expectedRevision,...(taskId?{taskId}:{}),
    operations:[{kind:"replace-expression",target,expectedNode:node.nodeHash,expression:{op:"literal",value}}]});
}
test("durable typed task and sparse handoff are reused by independent sessions",async t=>{
  const {open,storePath}=fixture(t),a=await open(),b=await open();
  try{
    const task=await a.defineTask({expectedRevision:0,goals:["f=before.result+1"]});
    assert.deepEqual(await b.defineTask({expectedRevision:0,taskId:task.taskId}),task);
    assert.deepEqual(await b.defineTask({expectedRevision:0,goals}),task);
    const candidate=await a.preview({expectedRevision:0,taskId:task.taskId,operations:[
      {kind:"replace-expression",target:{function:"f",section:"body",path:[1]},
        expectedNode:(await a.inspect({expectedRevision:0,target:{function:"f",section:"body",path:[1]}})).nodeHash,
        expression:{op:"literal",value:2}}]});
    const handoff=await a.checkpoint({expectedRevision:0,id:candidate.id});
    assert.deepEqual(await a.checkpoint({expectedRevision:0,id:candidate.id}),handoff);
    assert.equal(handoff.operationCount,1);
    assert.equal((await b.memory({kind:"task",functionName:"f",limit:0})).total,1);
    assert.equal((await b.memory({kind:"handoff",revision:0})).records[0].id,handoff.handoffId);
    const restored=await b.resume({expectedRevision:0,handoffId:handoff.handoffId});
    assert.equal(restored.semanticHash,candidate.semanticHash);
    assert.equal(restored.checked,0);assert.equal(restored.taskGoals.checked,0);
    assert.equal(restored.behaviorImpact.checked,0);assert.equal(restored.taskGoals.status,"proven");
    assert.equal((await b.status({limit:0})).revision,0);
    const accepted=await b.accept({expectedRevision:0,id:restored.id});
    assert.equal(accepted.revision,1);
    const record=await a.memory({id:task.taskId});
    assert.equal(record.receipts.total,1);
    assert.equal(record.receipts.items[0].handoffId,handoff.handoffId);
    assert.equal(record.receipts.items[0].taskStatus,"proven");
    const pack=JSON.parse(readFileSync(path.join(storePath,"commits","0000000000000001.json"),"utf8"));
    assert.equal(pack.payload.receipt.taskId,task.taskId);
    assert.equal(pack.payload.receipt.goalsHash,task.goalsHash);
    const files=readdirSync(path.join(storePath,"agent-memory","commits"));
    assert.equal(files.filter(f=>f.endsWith(".json")).length,3);
  }finally{await a.close();await b.close();}
});
test("resuming across revisions merges disjoint edits but preserves the original task meaning",async t=>{
  const {open}=fixture(t),a=await open(),b=await open();
  try{
    const task=await a.defineTask({expectedRevision:0,goals});
    const p=await preview(a,[1],2,task.taskId);
    const h=await a.checkpoint({expectedRevision:0,id:p.id});
    const other=await preview(b,[0,1],2);
    await b.accept({expectedRevision:0,id:other.id});
    await a.refresh();
    const resumed=await a.resume({expectedRevision:1,handoffId:h.handoffId});
    assert.equal(resumed.status,"proven");
    assert.equal(resumed.taskGoals.baseline,initial.semanticHash);
    assert.equal(resumed.taskGoals.status,"failed");
    assert.equal(BigInt(resumed.taskGoals.goals[0].counterexample.after.value)-BigInt(resumed.taskGoals.goals[0].counterexample.before.value),2n);
    const nextHandoff=await a.checkpoint({expectedRevision:1,id:resumed.id});
    assert.equal(nextHandoff.taskId,task.taskId);
    const reopened=await open();
    try{
      const next=await reopened.resume({expectedRevision:1,handoffId:nextHandoff.handoffId});
      assert.equal(next.taskGoals.baseline,initial.semanticHash);
      assert.equal(next.taskGoals.status,"failed");
      await reopened.accept({expectedRevision:1,id:next.id});
      const memory=await reopened.memory({id:task.taskId});
      assert.equal(memory.receipts.items[0].taskStatus,"failed");
      assert.equal(memory.receipts.items[0].baselineRevision,0);
      assert.equal(memory.receipts.items[0].revision,2);
    }finally{await reopened.close();}
  }finally{await a.close();await b.close();}
});
test("overlapping concurrent edits remain explicit conflicts when resuming a handoff",async t=>{
  const {open}=fixture(t),a=await open(),b=await open();
  try{
    const first=await preview(a,[1],2),h=await a.checkpoint({expectedRevision:0,id:first.id});
    const second=await preview(b,[1],3);await b.accept({expectedRevision:0,id:second.id});
    await a.refresh();
    const conflict=await a.resume({expectedRevision:1,handoffId:h.handoffId});
    assert.equal(conflict.status,"conflict");
    assert.equal(conflict.conflicts[0].target.function,"f");
    assert.equal((await a.status({limit:0})).pending.length,0);
  }finally{await a.close();await b.close();}
});
test("standard MCP resumes a task and its handoff after the originating process exits",async t=>{
  const {storePath,proofCacheDir}=fixture(t);
  const entry=fileURLToPath(new URL("../src/mcp-stdio.mjs",import.meta.url));
  const connect=async()=>{
    const client=new Client({name:"memory-test",version:"1.0.0"});
    await client.connect(new StdioClientTransport({command:process.execPath,args:[entry,"--native-store",storePath,"--proof-cache",proofCacheDir]}));
    return client;
  };
  let client=await connect();
  const call=async(name,args={})=>{
    const r=await client.callTool({name,arguments:args});assert.notEqual(r.isError,true,JSON.stringify(r));return r.structuredContent;
  };
  try{
    const task=await call("gs_native_task",{expectedRevision:0,goals});
    const target={function:"f",section:"body",path:[1]};
    const node=await call("gs_native_inspect",{expectedRevision:0,target});
    const p=await call("gs_native_preview",{expectedRevision:0,taskId:task.taskId,
      operations:[{kind:"replace-expression",target,expectedNode:node.nodeHash,expression:{op:"literal",value:2}}]});
    const handoff=await call("gs_native_checkpoint",{expectedRevision:0,id:p.id});
    await client.close();client=await connect();
    const list=await call("gs_native_memory",{kind:"handoff",limit:1});
    assert.equal(list.records[0].id,handoff.handoffId);
    const r=await call("gs_native_resume",{expectedRevision:0,handoffId:handoff.handoffId});
    assert.equal(r.checked,0);assert.equal(r.taskGoals.checked,0);
    await call("gs_native_accept",{expectedRevision:0,id:r.id});
    const memory=await call("gs_native_memory",{id:task.taskId,limit:1});
    assert.equal(memory.receipts.items[0].revision,1);
  }finally{await client.close();}
});

test("native projects share proof memory by default and migrate semantic history with task receipts",async t=>{
  const {storePath}=fixture(t);
  const first=await createNativeEditSession({store:openNativeStore(storePath)});
  let task,handoff;
  try{
    task=await first.defineTask({expectedRevision:0,goals});
    const candidate=await preview(first,[1],2,task.taskId);
    handoff=await first.checkpoint({expectedRevision:0,id:candidate.id});
    await first.accept({expectedRevision:0,id:candidate.id});
  }finally{await first.close();}
  const {migrateNativeStore}=await import("../src/native-store.mjs");
  const destination=path.join(path.dirname(storePath),"migrated");
  const copied=migrateNativeStore(storePath,destination);
  assert.equal(copied.memoryRecords,2);assert.equal(copied.headRevision,1);
  assert.equal(migrateNativeStore(storePath,destination).migratedRevisions,0);
  const source=await createNativeEditSession({store:openNativeStore(storePath)});
  const target=await createNativeEditSession({store:openNativeStore(destination)});
  try{
    assert.equal((await source.status({limit:0})).verification.checked,0);
    const memory=await target.memory({taskId:task.taskId,goalsHash:task.goalsHash});
    assert.deepEqual(memory.records.map(r=>r.kind),["task","handoff"]);
    assert.equal(memory.records[1].id,handoff.handoffId);
    const receipt=await target.memory({id:task.taskId});
    assert.equal(receipt.receipts.items[0].taskStatus,"proven");
    assert.equal(receipt.receipts.items[0].handoffId,handoff.handoffId);
    assert.equal((await target.resume({expectedRevision:1,handoffId:handoff.handoffId})).taskGoals.status,"proven");
  }finally{await target.close();await source.close();}
});

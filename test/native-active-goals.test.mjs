import test from "node:test";
import assert from "node:assert/strict";
import {mkdtempSync,rmSync} from "node:fs";
import path from "node:path";
import {tmpdir} from "node:os";
import {fileURLToPath} from "node:url";
import {Client} from "@modelcontextprotocol/client";
import {StdioClientTransport} from "../scripts/stdio-fixture.mjs";
import {compileNative} from "../src/native-language.mjs";
import {openNativeStore,migrateNativeStore} from "../src/native-store.mjs";
import {createNativeEditSession} from "../src/native-edit-session.mjs";

const entry=fileURLToPath(new URL("../src/mcp-stdio.mjs",import.meta.url));
const source="fn base(x:int) -> int ensures result >= 0 = 1;\nfn observed(x:int) -> int ensures result >= 0 = base(x);\nfn independent(x:int) -> int ensures result >= 0 = 0;";
function fixture(t,code=source){
  const dir=mkdtempSync(path.join(tmpdir(),"gs-active-goals-"));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const storePath=path.join(dir,"project"),proofCacheDir=path.join(dir,"proof");
  const store=openNativeStore(storePath);try{store.initialize(compileNative(code));}finally{store.close();}
  return {dir,storePath,proofCacheDir,open:()=>createNativeEditSession({store:openNativeStore(storePath),proofCacheDir})};
}
async function edit(session,name,value,revision,options={}){
  const target={function:name,section:"body",path:[]};
  const node=await session.inspect({expectedRevision:revision,target});
  return session.preview({expectedRevision:revision,operations:[{kind:"replace-expression",target,
    expectedNode:node.nodeHash,expression:typeof value==="object"?value:{op:"literal",value}}],
    ...options});
}
async function connect(f){
  const client=new Client({name:"gs-lifecycle-test",version:"1"});
  await client.connect(new StdioClientTransport({command:process.execPath,args:[entry,"--native-store",f.storePath,"--proof-cache",f.proofCacheDir]}));
  const call=async(name,args={})=>{
    const r=await client.callTool({name,arguments:args});assert.notEqual(r.isError,true,JSON.stringify(r));return r.structuredContent;
  };
  return {call,close:()=>client.close(),inspect:args=>call("gs_native_inspect",args),preview:args=>call("gs_native_preview",args)};
}
test("explicit active goals reuse unchanged execution identities and check transitive changes on every publication route",async t=>{
  const f=fixture(t),a=await f.open();
  let task;
  try{
    task=await a.defineTask({expectedRevision:0,goals:["observed=before.result"]});
    assert.equal((await a.activeGoals({})).total,0);
    const preview=await a.updateGoals({expectedRevision:0,goalChanges:{activate:[task.taskId]},previewOnly:true});
    assert.equal(preview.status,"goal-preview");assert.equal((await a.activeGoals({})).total,0);
    const activation=await a.updateGoals({expectedRevision:0,goalChanges:{activate:[task.taskId]}});
    assert.equal(activation.status,"goals-updated");assert.equal(activation.revision,1);
    assert.equal(activation.activeGoals.checked,1);
    assert.equal((await a.updateGoals({expectedRevision:1,goalChanges:{activate:[task.taskId]}})).status,"unchanged");
    const independent=await edit(a,"independent",7,1);
    const first=await a.integrate({handoffId:independent.handoffId});
    assert.equal(first.status,"merged");assert.equal(first.activeGoals.checked,0);assert.equal(first.activeGoals.reused,1);
    assert.equal((await a.activeGoals({})).items[0].verifiedRevision,1);
    const bad=await edit(a,"base",2,2,{intendedChanges:["base","observed"]});
    const accepted=await a.accept({expectedRevision:2,id:bad.id});
    assert.equal(accepted.status,"unproven-active-goals");assert.equal(accepted.activeGoals.checked,1);
    assert.equal(accepted.activeGoals.issues[0].taskId,task.taskId);
    assert.equal(accepted.activeGoals.issues[0].goals[0].status,"failed");
    assert.equal((await a.integrate({handoffId:bad.handoffId})).status,"unproven-active-goals");
    assert.equal((await a.merge({expectedRevision:2,id:bad.id})).status,"unproven-active-goals");
    assert.equal((await a.compose({handoffIds:[bad.handoffId]})).status,"unproven-active-goals");
    assert.equal((await a.status({limit:0})).revision,2);
    const equivalent=await edit(a,"base",{op:"add",args:[{op:"literal",value:1},
      {op:"sub",args:[{op:"var",name:"x"},{op:"var",name:"x"}]}]},2);
    const recheck=await a.integrate({handoffId:equivalent.handoffId});
    assert.equal(recheck.status,"merged",JSON.stringify(recheck));
    assert.equal(recheck.activeGoals.checked,1);assert.equal(recheck.activeGoals.status,"proven");
    assert.equal((await a.activeGoals({})).items[0].verifiedRevision,3);
  }finally{await a.close();}
  const reopened=await f.open();
  try{
    const active=await reopened.activeGoals({});
    assert.equal(active.revision,3);assert.equal(active.items[0].taskId,task.taskId);
    assert.equal(active.items[0].verifiedRevision,3);
    assert.equal(active.items[0].baselineRevision,0);
  }finally{await reopened.close();}
});
test("stale agent proposals cannot bypass newly activated goals; replacement publishes code and lifecycle atomically over MCP",async t=>{
  const f=fixture(t),a=await connect(f),b=await connect(f);
  try{
    const old=await a.call("gs_native_task",{expectedRevision:0,goals:["observed=before.result"]});
    const next=await b.call("gs_native_task",{expectedRevision:0,goals:["observed=before.result+1"]});
    const proposal=await edit(b,"base",2,0,{taskId:next.taskId,intendedChanges:["base","observed"]});
    const initial=await a.call("gs_native_goal_update",{expectedRevision:0,goalChanges:{activate:[old.taskId]}});
    assert.equal(initial.revision,1);
    const invalid=await b.call("gs_native_integrate",{handoffId:proposal.handoffId});
    assert.equal(invalid.status,"unproven-active-goals");
    const activateTooEarly=await a.call("gs_native_goal_update",{expectedRevision:1,goalChanges:{activate:[next.taskId],retire:[old.taskId]}});
    assert.equal(activateTooEarly.status,"unproven-active-goals");
    assert.equal((await a.call("gs_native_active_goals")).items[0].taskId,old.taskId);
    const request={handoffId:proposal.handoffId,goalChanges:{activate:[next.taskId],retire:[old.taskId]}};
    const check=await b.call("gs_native_integrate",{...request,previewOnly:true});
    assert.equal(check.status,"merge-preview");assert.equal(check.activeGoals.status,"proven");
    const result=await b.call("gs_native_integrate",request);
    assert.equal(result.status,"merged");assert.equal(result.revision,2);
    assert.equal((await b.call("gs_native_run",{expectedRevision:2,function:"observed",arguments:{x:0}})).value,"2");
    const active=await a.call("gs_native_active_goals");
    assert.equal(active.revision,2);assert.equal(active.total,1);assert.equal(active.items[0].taskId,next.taskId);
    assert.deepEqual(result.activeGoals.retired,[old.taskId]);
    const retry=await b.call("gs_native_integrate",request);
    assert.equal(retry.status,"unchanged");assert.equal(retry.revision,2);
    const migratedPath=path.join(f.dir,"migrated");
    migrateNativeStore(f.storePath,migratedPath);
    const store=openNativeStore(migratedPath);
    try{
      assert.deepEqual(store.activeGoals().items,active.items);
      assert.equal(store.taskReceipts(next.taskId).items[0].revision,2);
      assert.equal(store.handoffReceipts(proposal.handoffId).items[0].revision,2);
      assert.equal(store.revisionReceipt(2).schema,"gs-code/native-goal-lifecycle-v1");
      assert.equal(store.stats().headRevision,2);
      assert.throws(()=>store.commit(2,compileNative(source)),/lifecycle verification receipt/);
    }finally{store.close();}
  }finally{await Promise.all([a.close(),b.close()]);}
});
test("batch activation is atomic, tasks are not automatically permanent, and retired obligations remain in history",async t=>{
  const f=fixture(t,"fn f(x:int) -> int ensures result >= 0 = 0;\nfn g(x:int) -> int ensures result >= 0 = 0;");
  const a=await f.open(),b=await f.open();
  try{
    const first=await a.defineTask({expectedRevision:0,goals:["f=before.result+1"]});
    const second=await b.defineTask({expectedRevision:0,goals:["g=before.result+2"]});
    const left=await edit(a,"f",1,0,{taskId:first.taskId}),right=await edit(b,"g",2,0,{taskId:second.taskId});
    const request={handoffIds:[left.handoffId,right.handoffId],goalChanges:{activate:[first.taskId]}};
    const preview=await a.compose({...request,previewOnly:true});
    assert.equal(preview.status,"composition-preview");assert.equal(preview.activeGoals.checked,1);
    assert.equal((await a.activeGoals({})).total,0);
    const batch=await b.compose(request);
    assert.equal(batch.status,"composed");assert.equal(batch.revision,1);
    assert.equal((await b.activeGoals({})).total,1);
    const next=await edit(b,"g",3,1);
    const accepted=await b.accept({expectedRevision:1,id:next.id});
    assert.equal(accepted.revision,2);assert.equal(accepted.activeGoals.reused,1);
    const retire=await b.updateGoals({expectedRevision:2,goalChanges:{retire:[first.taskId]}});
    assert.equal(retire.status,"goals-updated");assert.equal(retire.revision,3);
    assert.equal((await b.activeGoals({})).total,0);
    const now=await edit(b,"f",4,3);
    assert.equal((await b.integrate({handoffId:now.handoffId})).status,"merged");
    const store=openNativeStore(f.storePath);
    try{
      assert.equal(store.stats().headRevision,4);
      assert.equal(store.taskReceipts(first.taskId).total,1);
      assert.equal(store.taskReceipts(second.taskId).total,1);
      assert.equal(store.revisionReceipt(1).acceptance.schema,"gs-code/native-composition-receipt-v1");
      assert.equal(store.revisionReceipt(3).retire[0],first.taskId);
      assert.equal(store.activeGoals().items.length,0);
    }finally{store.close();}
  }finally{await Promise.all([a.close(),b.close()]);}
});

test("many active tasks share a compact lifecycle: one changed execution rechecks one task",async t=>{
  const count=64;
  const f=fixture(t,Array.from({length:count},(_,i)=>"fn f"+i+"(x:int) -> int ensures result >= 0 = "+i+";").join("\n"));
  const a=await f.open();
  try{
    const ids=[];
    for(let i=0;i<count;i++)ids.push((await a.defineTask({expectedRevision:0,goals:["f"+i+"=before.result"]})).taskId);
    const activated=await a.updateGoals({expectedRevision:0,goalChanges:{activate:ids}});
    assert.equal(activated.status,"goals-updated");assert.equal(activated.activeGoals.checked,count);
    const store=openNativeStore(f.storePath);
    try{
      assert.equal(store.checkout(0).program.semanticHash,store.checkout(1).program.semanticHash);
      assert.equal(store.revisionReceipt(1).activate.length,count);
    }finally{store.close();}
    const equivalent=await edit(a,"f0",{op:"sub",args:[{op:"var",name:"x"},{op:"var",name:"x"}]},1);
    const result=await a.integrate({handoffId:equivalent.handoffId});
    assert.equal(result.status,"merged",JSON.stringify(result));
    assert.equal(result.activeGoals.checked,1);assert.equal(result.activeGoals.reused,count-1);
    assert.equal((await a.activeGoals({limit:0})).total,count);
    const verified=openNativeStore(f.storePath);
    try{
      const receipt=verified.revisionReceipt(2);
      assert.equal(receipt.rechecked.length,1);assert.equal(receipt.rechecked[0].taskId,ids[0]);
      assert.deepEqual(receipt.activate,[]);assert.deepEqual(receipt.retire,[]);
      assert.equal(verified.activeGoals().items.filter(item=>item.verifiedRevision===2).length,1);
      assert.throws(()=>verified.commit(2,verified.head().program,receipt),/Invalid native goal lifecycle receipt/);
      assert.equal(verified.stats().headRevision,2);
      t.diagnostic(JSON.stringify({activeTasks:count,taskRechecks:result.activeGoals.checked,reusedTaskEvidence:result.activeGoals.reused,
        newProofObligations:result.activeGoals.proofObligations,lifecycleDeltaBytes:Buffer.byteLength(JSON.stringify({activate:receipt.activate,retire:receipt.retire,rechecked:receipt.rechecked}))}));
    }finally{verified.close();}
  }finally{await a.close();}
});

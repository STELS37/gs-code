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
    assert.equal(result.activeGoals.selection.selectedTasks,1);assert.equal(result.activeGoals.selection.edgesVisited,1);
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
        newProofObligations:result.activeGoals.proofObligations,lifecycleDeltaBytes:Buffer.byteLength(JSON.stringify({activate:receipt.activate,retire:receipt.retire,rechecked:receipt.rechecked,executionBindings:receipt.executionBindings}))}));
    }finally{verified.close();}
  }finally{await a.close();}
});

test("shared execution groups skip unchanged tasks and select overlapping multi-function tasks exactly once",async t=>{
  const f=fixture(t),a=await f.open(),count=30;
  const eq={op:"eq",args:[{op:"var",name:"after.result"},{op:"var",name:"before.result"}]};
  const goal=(name,i)=>({function:name,when:{op:"gte",args:[{op:"var",name:"arg.x"},{op:"literal",value:i}]},ensures:[eq]});
  const ids=[],observed=[],base=[],multi=[];
  try{
    for(let i=0;i<count;i++){
      const one=await a.defineTask({expectedRevision:0,goals:[goal("observed",i)]});
      const two=await a.defineTask({expectedRevision:0,goals:[goal("base",i)]});
      const both=await a.defineTask({expectedRevision:0,goals:[goal("observed",i),goal("base",i)]});
      observed.push(one.taskId);base.push(two.taskId);multi.push(both.taskId);
      ids.push(one.taskId,two.taskId,both.taskId);
    }
    const activated=await a.updateGoals({expectedRevision:0,goalChanges:{activate:ids}});
    assert.equal(activated.status,"goals-updated");
    assert.equal(activated.activeGoals.checked,count*3);
    const store=openNativeStore(f.storePath);
    try{
      const receipt=store.revisionReceipt(1);
      assert.equal(receipt.executionBindings.functions.length,2);
      const context=store.context({names:["observed"],includeActiveGoals:true});
      assert.equal(context.goalEvidence.items.length,count*2);
      assert.deepEqual(context.goalEvidence.items.map(x=>x.taskId).sort(),[...observed,...multi].sort());
    }finally{store.close();}
    const other=await edit(a,"independent",9,1);
    const merged=await a.integrate({handoffId:other.handoffId});
    assert.equal(merged.status,"merged");
    assert.equal(merged.activeGoals.reused,count*3);
    assert.equal(merged.activeGoals.checked,0);
    assert.deepEqual(merged.activeGoals.selection,{functionsVisited:2,groupsVisited:2,matchingGroups:2,edgesVisited:0,
      selectedTasks:0,legacyTasks:0,reboundTasks:0});
    const equivalent=await edit(a,"base",{op:"add",args:[{op:"literal",value:1},
      {op:"sub",args:[{op:"var",name:"x"},{op:"var",name:"x"}]}]},2);
    const rechecked=await a.integrate({handoffId:equivalent.handoffId,goalChanges:{retire:[multi[0]]}});
    assert.equal(rechecked.status,"merged",JSON.stringify(rechecked));
    assert.equal(rechecked.activeGoals.checked,count*3-1);
    assert.equal(rechecked.activeGoals.selection.selectedTasks,count*3-1);
    assert.equal(rechecked.activeGoals.selection.edgesVisited,count*4);
    const after=openNativeStore(f.storePath);
    try{
      assert.equal(after.revisionReceipt(3).rechecked.length,count*3-1);
      assert.equal(after.revisionReceipt(3).executionBindings.functions.length,2);
      assert.equal(after.activeGoals().items.length,count*3-1);
      assert.ok(after.activeGoals().items.every(x=>x.verifiedRevision===3));
    }finally{after.close();}
  }finally{await a.close();}
});

test("legacy fingerprints upgrade without pretending to reprove goals; bindings recover through checkpoints and migration",async t=>{
  const f=fixture(t),config={indexCheckpointMinRecords:32,indexCheckpointMaxRatio:2};
  const session=await f.open();
  let task;
  try{task=await session.defineTask({expectedRevision:0,goals:["observed=before.result"]});}
  finally{await session.close();}
  const {createNativeVerifier}=await import("../src/native-proof.mjs");
  const {nativeActiveGoalFingerprint}=await import("../src/native-active-goal-index.mjs");
  const verifier=await createNativeVerifier({solver:"native"});
  let store=openNativeStore(f.storePath,config),p=store.head().program,executions;
  const receipt=(revision,candidate,delta={})=>({schema:"gs-code/native-goal-lifecycle-v1",parentRevision:revision-1,
    candidate:candidate.semanticHash,activate:[],retire:[],rechecked:[],...delta});
  try{
    const report=await verifier.checkProgram(p);
    executions=new Map(report.functions.map(fn=>[fn.name,fn.executionHash]));
    const record=store.agentMemory().get(task.taskId);
    const item={taskId:task.taskId,baselineRevision:0,baseline:record.baseline,goalsHash:record.goalsHash,functions:["observed"]};
    item.fingerprint=nativeActiveGoalFingerprint(item,executions);
    const invalid=receipt(1,p,{activate:[item],executionBindings:{functions:[["observed",executions.get("independent")]],reused:[]}});
    assert.throws(()=>store.commit(0,p,invalid),/execution binding fingerprint mismatch/);
    assert.equal(store.stats().headRevision,0);
    store.commit(0,p,receipt(1,p,{activate:[item]}));
    const legacy=store.activeGoalSelection(1,executions);
    assert.deepEqual(legacy.unbound,[task.taskId]);assert.equal(legacy.items.length,1);
  }finally{await verifier.close();store.close();}
  const editor=await f.open();
  try{
    const other=await edit(editor,"independent",8,1),result=await editor.integrate({handoffId:other.handoffId});
    assert.equal(result.status,"merged");
    assert.equal(result.activeGoals.checked,0);
    assert.equal(result.activeGoals.reused,1);
    assert.equal(result.activeGoals.selection.reboundTasks,1);
  }finally{await editor.close();}
  store=openNativeStore(f.storePath,config);
  try{
    const saved=store.revisionReceipt(2);
    assert.deepEqual(saved.rechecked,[]);assert.deepEqual(saved.executionBindings.reused,[task.taskId]);
    assert.equal(store.activeGoals().items[0].verifiedRevision,1);
    assert.equal(store.activeGoalSelection(2,executions).items.length,0);
    assert.throws(()=>store.activeGoalSelection(1,executions),/Stale native store revision/);
    p=store.head().program;
    for(let n=3;n<=32;n++)store.commit(n-1,p,receipt(n,p));
  }finally{store.close();}
  store=openNativeStore(f.storePath,config);
  try{assert.equal(store.storage().programIndex.recovery.status,"created");}finally{store.close();}
  const dest=path.join(f.dir,"migrated-index");
  store=openNativeStore(f.storePath,config);
  try{
    assert.equal(store.storage().programIndex.recovery.status,"reused");
    const selected=store.activeGoalSelection(32,executions);
    assert.equal(selected.items.length,0);assert.equal(selected.selection.edgesVisited,0);
    const changed=new Map(executions);changed.set("observed",executions.get("independent"));
    assert.equal(store.activeGoalSelection(32,changed).items[0].taskId,task.taskId);
    assert.equal(store.context({names:["observed"],includeActiveGoals:true}).goalEvidence.items[0].verifiedRevision,1);
    migrateNativeStore(f.storePath,dest);
    const migrated=openNativeStore(dest);
    try{
      assert.deepEqual(migrated.activeGoals(),store.activeGoals());
      assert.deepEqual(migrated.activeGoalSelection(32,executions),selected);
    }finally{migrated.close();}
  }finally{store.close();}
});

test("derived goal selection agrees with exhaustive fingerprints including multiple historical bindings",async()=>{
  const {createNativeActiveGoalIndex,nativeActiveGoalFingerprint}=await import("../src/native-active-goal-index.mjs");
  const {hashObject}=await import("../src/snapshot.mjs");
  const index=createNativeActiveGoalIndex(),items=new Map(),versions=Array.from({length:4},(_,i)=>hashObject(i));
  let state=12345;const random=n=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return state%n;};
  for(let i=0;i<1024;i++){
    const functions=[...new Set(Array.from({length:1+random(4)},()=>"f"+random(31)))].sort();
    const executions=new Map(functions.map(name=>[name,versions[random(versions.length)]]));
    const item={taskId:hashObject(["task",i]),functions},legacy=i%11===0;
    item.fingerprint=nativeActiveGoalFingerprint(item,executions);
    index.add(item,legacy?undefined:executions);
    items.set(item.taskId,{item,legacy});
  }
  for(let n=0;n<24;n++){
    const executions=new Map(Array.from({length:31},(_,i)=>["f"+i,versions[random(versions.length)]]));
    const excluded=new Set([...items.keys()].filter(()=>random(17)===0));
    const expected=[...items.values()].filter(({item,legacy})=>!excluded.has(item.taskId)&&
      (legacy||nativeActiveGoalFingerprint(item,executions)!==item.fingerprint)).map(({item})=>item.taskId).sort();
    assert.deepEqual(index.select(executions,excluded).ids,expected);
    const names=new Set(["f"+random(31),"f"+random(31)]);
    assert.deepEqual(index.forNames(names),[...items.values()].filter(({item})=>item.functions.some(name=>names.has(name))).map(({item})=>item.taskId).sort());
    const first=items.values().next().value;
    index.remove(first.item);items.delete(first.item.taskId);
    if(n%2===0){index.add(first.item,executions);first.item.fingerprint=nativeActiveGoalFingerprint(first.item,executions);first.legacy=false;items.set(first.item.taskId,first);}
  }
  index.clear();
  assert.deepEqual(index.select(new Map()).ids,[]);
});

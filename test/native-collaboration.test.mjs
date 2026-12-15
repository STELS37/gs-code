import test from "node:test";
import assert from "node:assert/strict";
import {mkdtempSync,rmSync,readdirSync} from "node:fs";
import path from "node:path";
import {tmpdir} from "node:os";
import {fileURLToPath} from "node:url";
import {Client} from "@modelcontextprotocol/client";
import {StdioClientTransport} from "../scripts/stdio-fixture.mjs";
import {compileNative} from "../src/native-language.mjs";
import {openNativeStore,migrateNativeStore} from "../src/native-store.mjs";
import {createNativeEditSession,nativeEditDelta} from "../src/native-edit-session.mjs";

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

test("retired proposals are globally visible, reversible and atomically replaceable through MCP",async t=>{
  const f=fixture(t,pair),a=await connect(f),b=await connect(f);
  let left,right;
  try{
    left=await proposal(a,"f",[0],3);
    right=await proposal(a,"f",[1],4);
    const request={expectedRevision:0,handoffChanges:{retire:[left.handoffId]}};
    const preview=await b.call("gs_native_handoff_update",{...request,previewOnly:true});
    assert.equal(preview.status,"handoff-preview");
    assert.equal((await a.call("gs_native_memory",{state:"pending"})).total,2);
    const retired=await b.call("gs_native_handoff_update",request);
    assert.equal(retired.status,"handoffs-updated");assert.equal(retired.revision,1);
    assert.deepEqual(retired.handoffs.retired,[left.handoffId]);
    assert.equal((await a.call("gs_native_memory",{id:left.handoffId})).state,"retired");
    assert.deepEqual((await a.call("gs_native_memory",{state:"pending"})).records.map(r=>r.id),[right.handoffId]);
    assert.equal((await a.call("gs_native_memory",{state:"retired"})).records[0].retiredRevision,1);
    assert.equal((await a.call("gs_native_merge",{expectedRevision:0,id:left.id})).status,"retired-handoff");
    assert.equal((await b.call("gs_native_integrate",{handoffId:left.handoffId})).status,"retired-handoff");
    assert.equal((await b.call("gs_native_compose",{handoffIds:[left.handoffId,right.handoffId]})).status,"retired-handoff");
    assert.equal((await b.call("gs_native_resume",{expectedRevision:1,handoffId:left.handoffId})).status,"retired-handoff");
    const again=await b.call("gs_native_handoff_update",{...request,expectedRevision:1});
    assert.equal(again.status,"unchanged");assert.equal(again.revision,1);
    const replace={handoffId:left.handoffId,handoffChanges:{restore:[left.handoffId],retire:[right.handoffId]}};
    const plan=await b.call("gs_native_integrate",{...replace,previewOnly:true});
    assert.equal(plan.status,"merge-preview");assert.equal((await b.call("gs_native_memory",{id:right.handoffId})).state,"pending");
    const result=await b.call("gs_native_integrate",replace);
    assert.equal(result.status,"merged");assert.equal(result.revision,2);
    assert.deepEqual(result.handoffs.restored,[left.handoffId]);assert.deepEqual(result.handoffs.retired,[right.handoffId]);
    assert.equal((await b.call("gs_native_run",{expectedRevision:2,function:"f",arguments:{x:0}})).value,"5");
    assert.equal((await a.call("gs_native_memory",{id:left.handoffId})).state,"integrated");
    assert.equal((await a.call("gs_native_memory",{id:right.handoffId})).state,"retired");
    assert.equal((await b.call("gs_native_memory",{state:"pending"})).total,0);
    const s=openNativeStore(f.storePath);
    try{
      assert.equal(s.checkout(1).program.semanticHash,s.checkout(0).program.semanticHash);
      assert.equal(s.revisionReceipt(2).schema,"gs-code/native-goal-lifecycle-v2");
      assert.equal(s.handoffReceipts(left.handoffId).total,1);
      assert.throws(()=>s.commit(2,s.head().program,{handoffId:right.handoffId,programStatus:"proven",behaviorStatus:"preserved"}),/retired native handoff/);
      assert.equal(s.stats().headRevision,2);
    }finally{s.close();}
  }finally{await a.close();await b.close();}
  const destination=path.join(f.dir,"lifecycle-migrated");
  assert.equal(migrateNativeStore(f.storePath,destination).memoryRecords,2);
  const migrated=await createNativeEditSession({store:openNativeStore(destination),proofCacheDir:f.proofCacheDir});
  try{
    assert.equal((await migrated.memory({id:left.handoffId})).acceptedRevision,2);
    assert.equal((await migrated.memory({id:right.handoffId})).retiredRevision,2);
    assert.equal((await migrated.memory({state:"pending",limit:0})).total,0);
    const restored=await migrated.updateHandoffs({expectedRevision:2,handoffChanges:{restore:[right.handoffId]}});
    assert.equal(restored.status,"handoffs-updated");
    const p=await migrated.resume({expectedRevision:3,handoffId:left.handoffId});
    assert.equal((await migrated.accept({expectedRevision:3,id:p.id})).status,"already-integrated");
    assert.equal((await migrated.status({limit:0})).revision,3);
    assert.equal((await migrated.integrate({handoffId:right.handoffId})).status,"merged");
    assert.equal((await migrated.run({expectedRevision:4,function:"f",arguments:{x:0}})).value,"7");
  }finally{await migrated.close();}
});

test("proposal and goal replacement share the same all-or-nothing publication",async t=>{
  const f=fixture(t,"fn f(x:int) -> int ensures result >= 0 = 0;"),a=await f.open(),b=await f.open();
  try{
    const older=await proposal(a,"f",[],1,{goals:["f=before.result+1"]});
    const task=await b.defineTask({expectedRevision:0,goals:["f=before.result+2"]});
    const newer=await proposal(b,"f",[],2,{taskId:task.taskId});
    const composed=await b.compose({handoffIds:[newer.handoffId],goalChanges:{activate:[task.taskId]},handoffChanges:{retire:[older.handoffId]}});
    assert.equal(composed.status,"composed");assert.equal(composed.revision,1);
    assert.equal((await a.memory({id:older.handoffId})).state,"retired");
    const active=await b.activeGoals();
    assert.equal(active.total,1);assert.equal(active.items[0].taskId,task.taskId);
    await a.refresh();
    const next=await a.preview({expectedRevision:1,source:"f = 3;"});
    const result=await b.integrate({handoffId:next.handoffId,handoffChanges:{restore:[older.handoffId]}});
    assert.equal(result.status,"unproven-active-goals");
    assert.equal((await b.memory({id:older.handoffId})).state,"retired");
    assert.equal((await b.memory({id:next.handoffId})).state,"pending");
    const changed=await b.integrate({handoffId:next.handoffId,goalChanges:{retire:[task.taskId]},handoffChanges:{restore:[older.handoffId]}});
    assert.equal(changed.status,"merged");assert.equal(changed.revision,2);
    assert.equal((await b.memory({id:older.handoffId})).state,"pending");
    assert.equal((await b.activeGoals()).total,0);
  }finally{await a.close();await b.close();}
});

test("racing retirement and integration have exactly one authoritative winner",async t=>{
  const f=fixture(t,pair),a=await f.open(),b=await f.open();
  try{
    const p=await proposal(a,"f",[0],9);
    const results=await Promise.allSettled([
      a.updateHandoffs({expectedRevision:0,handoffChanges:{retire:[p.handoffId]}}),
      b.integrate({handoffId:p.handoffId})
    ]);
    const s=openNativeStore(f.storePath);
    try{
      assert.equal(s.stats().headRevision,1);
      const state=s.handoffStates([p.handoffId]).get(p.handoffId).state;
      if(state==="retired"){
        assert.equal(results[0].status,"fulfilled");
        assert.equal(results[0].value.status,"handoffs-updated");
        assert.equal(results[1].status,"fulfilled");
        assert.equal(results[1].value.status,"retired-handoff");
        assert.equal(s.handoffReceipts(p.handoffId).total,0);
        assert.equal(s.checkout(0).program.semanticHash,s.head().program.semanticHash);
      }else{
        assert.equal(state,"integrated");
        assert.equal(results[1].status,"fulfilled");
        assert.equal(results[1].value.status,"merged");
        assert.equal(results[0].status,"rejected");
        assert.equal(results[0].reason.code,"GS_NATIVE_STALE_REVISION");
        assert.equal(s.handoffReceipts(p.handoffId).total,1);
      }
    }finally{s.close();}
  }finally{await a.close();await b.close();}
});

test("pending selection follows only changed receipts and new proposals in original authoring order",async t=>{
  const f=fixture(t,"fn f(x:int) -> int ensures result >= 0 = 0;"),s=openNativeStore(f.storePath),writer=openNativeStore(f.storePath);
  const ids=[];
  try{
    const baseline=s.head().program,mem=s.agentMemory(),other=writer.agentMemory();
    for(let n=1;n<=96;n++){
      const candidate=compileNative("fn f(x:int) -> int ensures result >= 0 = "+n+";");
      ids.push(other.putHandoff({revision:0,baseline:baseline.semanticHash,candidate:candidate.semanticHash,
        operations:nativeEditDelta(baseline,candidate)}));
    }
    assert.equal(mem.list({state:"pending",limit:0}).total,96);
    assert.equal(mem.fragmentStats().pendingSelection.examined,96);
    assert.equal(mem.list({state:"pending",limit:0}).total,96);
    assert.equal(mem.fragmentStats().pendingSelection.examined,0);
    const receipt=(revision,retire,restore)=>({schema:"gs-code/native-goal-lifecycle-v2",
      parentRevision:revision-1,candidate:baseline.semanticHash,activate:[],retire:[],rechecked:[],
      handoffs:{retire:[...retire].sort(),restore:[...restore].sort()}});
    writer.commit(0,baseline,receipt(1,ids.slice(0,94),[]));
    assert.deepEqual(mem.list({state:"pending",limit:2}).records.map(x=>x.id),ids.slice(94));
    assert.equal(mem.fragmentStats().pendingSelection.examined,94);
    assert.equal(mem.list({state:"pending",limit:0}).total,2);
    assert.equal(mem.fragmentStats().pendingSelection.examined,0);
    writer.commit(1,baseline,receipt(2,[],[ids[1],ids[3]]));
    const candidate=compileNative("fn f(x:int) -> int ensures result >= 0 = 1000;");
    const late=other.putHandoff({revision:2,baseline:baseline.semanticHash,candidate:candidate.semanticHash,operations:nativeEditDelta(baseline,candidate)});
    assert.deepEqual(mem.list({state:"pending",limit:2,offset:1}).records.map(x=>x.id),[ids[3],ids[94]]);
    assert.equal(mem.fragmentStats().pendingSelection.examined,3);
    assert.deepEqual(mem.list({state:"pending",revision:0,functionName:"f"}).records.map(x=>x.id),[ids[1],ids[3],ids[94],ids[95]]);
    assert.deepEqual(mem.list({state:"pending"}).records.map(x=>x.id),[ids[1],ids[3],ids[94],ids[95],late]);
    // The receipt can be seen by the reader before the corresponding
    // memory row is replayed. The final state, not event arrival order,
    // must determine whether that new row belongs to the pending index.
    const candidate2=compileNative("fn f(x:int) -> int ensures result >= 0 = 1001;");
    const unseen=other.putHandoff({revision:2,baseline:baseline.semanticHash,candidate:candidate2.semanticHash,operations:nativeEditDelta(baseline,candidate2)});
    writer.commit(2,baseline,receipt(3,[unseen],[]));
    assert.equal(mem.list({state:"pending",limit:0}).total,5);
    assert.equal(mem.list({state:"retired"}).total,93);
    assert.equal(mem.fragmentStats().pendingSelection.active,5);
    assert.equal(mem.fragmentStats().pendingSelection.builds,1);
  }finally{s.close();writer.close();}
  const reopened=openNativeStore(f.storePath);
  try{
    const memory=reopened.agentMemory();
    assert.equal(memory.list({state:"pending",limit:0}).total,5);
    assert.equal(memory.list({state:"retired",limit:0}).total,93);
  }finally{reopened.close();}
});

test("four independent repair agents reuse one exact verified proposal instead of repeating discovery",async t=>{
  const f=fixture(t,"fn f(x:int) -> int ensures result >= x = x+1;");
  const agents=await Promise.all(Array.from({length:4},()=>connect(f)));
  try{
    const request={expectedRevision:0,goals:["f=before.result+3"],reuseResearch:false,brief:true};
    const results=await Promise.all(agents.map(a=>a.call("gs_native_repair",request)));
    assert.ok(results.every(r=>r.status==="solution"),JSON.stringify(results));
    const id=results[0].preview.handoffId;
    assert.ok(id);assert.ok(results.every(r=>r.preview.handoffId===id));
    assert.equal(results.filter(r=>r.pendingReuse?.selected===id).length,3,JSON.stringify(results));
    assert.equal((await agents[0].call("gs_native_memory",{kind:"task",limit:0})).total,1);
    assert.equal((await agents[0].call("gs_native_memory",{state:"pending",limit:0})).total,1);
    const explicit=await agents[0].call("gs_native_repair",{...request,reusePending:false});
    assert.equal(explicit.status,"solution");assert.equal(explicit.preview.handoffId,id);
    assert.equal(explicit.pendingReuse,undefined);
    const accepted=await agents[0].call("gs_native_integrate",{handoffId:id});
    assert.equal(accepted.status,"merged");
    assert.equal((await agents[0].call("gs_native_run",{expectedRevision:1,function:"f",arguments:{x:7}})).value,"11");
  }finally{await Promise.all(agents.map(a=>a.close()));}
});

test("shared repair verifies pending proposals instead of trusting an identical task label",async t=>{
  const f=fixture(t,"fn f(x:int) -> int ensures result >= x = x+1;"),a=await f.open(),b=await f.open();
  try{
    const task=await a.defineTask({expectedRevision:0,goals:["f=before.result+3"]});
    const wrong=await proposal(a,"f",[1],2,{taskId:task.taskId});
    assert.equal(wrong.taskGoals.status,"failed");
    const result=await b.repair({expectedRevision:0,taskId:task.taskId,reuseResearch:false});
    assert.equal(result.status,"solution");
    assert.notEqual(result.preview.handoffId,wrong.handoffId);
    assert.equal(result.pendingReuse.considered,1);
    assert.equal(result.pendingReuse.selected,undefined);
    assert.equal(result.attempts[0].kind,"pending-reuse");
    assert.equal(result.attempts[0].status,"sample-rejected");
    const other=await a.repair({expectedRevision:0,taskId:task.taskId,reuseResearch:false});
    assert.equal(other.pendingReuse.selected,result.preview.handoffId);
    assert.equal(other.preview.handoffId,result.preview.handoffId);
  }finally{await a.close();await b.close();}
});

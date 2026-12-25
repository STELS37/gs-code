import test from "node:test";
import assert from "node:assert/strict";
import {mkdtempSync,rmSync,readdirSync,readFileSync,writeFileSync} from "node:fs";
import path from "node:path";
import {tmpdir} from "node:os";
import {fileURLToPath} from "node:url";
import {execFileSync} from "node:child_process";
import {nativeGraphSchema,importNativeProgramGraph} from "../src/native-program-codec.mjs";
import {readRegisteredNativeSource} from "../src/selfhost/modules.mjs";
import {Client} from "../src/zero-dep-mcp-client.mjs";
import {StdioClientTransport} from "../scripts/dev-js-tests/stdio-fixture.mjs";
import {compileNative} from "../src/native-language.mjs";
import {openNativeStore,migrateNativeStore} from "../src/native-state.mjs";
import {createNativeEditSession,nativeEditDelta,nativeNode,applyNativeEdits} from "../src/native-edit-session.mjs";
import {createNativeResourcePool} from "../src/native-resources.mjs";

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

test("historical task identity survives independent edits and repair reuses its pending delta",async t=>{
  const f=fixture(t,"fn f(x:int) -> int ensures result >= x = x+1;\nfn g(x:int) -> int ensures result >= x = x+2;");
  const a=await f.open(),b=await f.open();
  try{
    const task=await a.defineTask({expectedRevision:0,goals:["f=before.result+3"]});
    const original=await proposal(a,"f",[1],4,{taskId:task.taskId,intendedChanges:["f"]});
    assert.equal(original.taskGoals.status,"proven");
    const independent=await proposal(b,"g",[1],8);
    await b.accept({expectedRevision:0,id:independent.id});
    const restored=await b.defineTask({expectedRevision:1,taskId:task.taskId});
    assert.equal(restored.baselineRevision,0);assert.equal(restored.baseline,task.baseline);
    assert.equal(restored.revision,1);assert.equal(restored.taskId,task.taskId);
    assert.deepEqual(restored.definition,task.definition);
    const repaired=await b.repair({expectedRevision:1,taskId:task.taskId,reuseResearch:false});
    assert.equal(repaired.status,"solution",JSON.stringify(repaired));
    assert.equal(repaired.taskBaselineRevision,0);assert.equal(repaired.taskBaseline,task.baseline);
    assert.equal(repaired.pendingReuse.selected,original.handoffId);
    assert.equal(repaired.preview.taskId,task.taskId);
    assert.equal(repaired.preview.taskGoals.baseline,task.baseline);
    assert.equal(repaired.preview.taskGoals.status,"proven");
    const candidate=await b.export({expectedRevision:1,id:repaired.preview.id,format:"source"});
    assert.ok(candidate.source.includes("8"),JSON.stringify(candidate));
    const durable=await b.memory({id:repaired.preview.handoffId});
    assert.equal(durable.revision,1);assert.equal(durable.taskId,task.taskId);
    assert.equal((await b.memory({kind:"task",limit:0})).total,1);
    const accepted=await b.accept({expectedRevision:1,id:repaired.preview.id,
      handoffChanges:{retire:[original.handoffId]}});
    assert.equal(accepted.revision,2);
    assert.equal((await b.run({expectedRevision:2,function:"f",arguments:{x:10}})).value,"14");
    assert.equal((await b.run({expectedRevision:2,function:"g",arguments:{x:10}})).value,"18");
    const already=await b.repair({expectedRevision:2,taskId:task.taskId,brief:true});
    assert.equal(already.status,"already-achieved");assert.equal(already.taskBaselineRevision,0);
    assert.equal(already.taskGoals.status,"proven");
    assert.equal((await b.memory({kind:"task",limit:0})).total,1);
    const s=openNativeStore(f.storePath);
    try{
      const receipt=s.taskReceipts(task.taskId).items[0];
      assert.equal(receipt.baselineRevision,0);assert.equal(receipt.baseline,task.baseline);
      assert.equal(receipt.taskStatus,"proven");assert.equal(receipt.revision,2);
    }finally{s.close();}
  }finally{await a.close();await b.close();}
});

test("a historical relative goal is not silently rebased after the same function changes",async t=>{
  const f=fixture(t,"fn f(x:int) -> int ensures result >= x = x+1;"),a=await f.open(),b=await f.open();
  try{
    const task=await a.defineTask({expectedRevision:0,goals:["f=before.result+5"]});
    const old=await proposal(a,"f",[1],6,{taskId:task.taskId});
    await b.accept({expectedRevision:0,id:(await proposal(b,"f",[1],2)).id});
    const incorrect=await b.preview({expectedRevision:1,taskId:task.taskId,source:"f = x+7;"});
    assert.equal(incorrect.taskGoals.status,"failed");assert.equal(incorrect.taskGoals.baseline,task.baseline);
    const target={function:"f",section:"body",path:[1]},node=await b.inspect({expectedRevision:1,target});
    const synthesized=await b.synthesize({expectedRevision:1,taskId:task.taskId,target,expectedNode:node.nodeHash});
    assert.equal(synthesized.status,"solution",JSON.stringify(synthesized));
    assert.equal(synthesized.preview.taskGoals.status,"proven");
    assert.equal(synthesized.preview.taskBaselineRevision,0);
    const repaired=await b.repair({expectedRevision:1,taskId:task.taskId,reusePending:false,reuseResearch:false});
    assert.equal(repaired.status,"solution",JSON.stringify(repaired));
    assert.equal(repaired.preview.taskGoals.status,"proven");
    assert.equal(repaired.preview.taskGoals.baseline,task.baseline);
    const accepted=await b.accept({expectedRevision:1,id:repaired.preview.id,
      handoffChanges:{retire:[old.handoffId,incorrect.handoffId]}});
    assert.equal(accepted.revision,2);
    assert.equal((await b.run({expectedRevision:2,function:"f",arguments:{x:10}})).value,"16");
    assert.equal((await b.repair({expectedRevision:2,taskId:task.taskId})).status,"already-achieved");
  }finally{await a.close();await b.close();}
});

test("metadata-only publication does not duplicate the original task or its semantics",async t=>{
  const f=fixture(t,pair),a=await connect(f);
  try{
    const task=await a.call("gs_native_task",{expectedRevision:0,goals:["f=before.result+4"]});
    const original=await proposal(a,"f",[0],5,{taskId:task.taskId,intendedChanges:["f"]});
    const irrelevant=await proposal(a,"f",[1],10);
    assert.equal((await a.call("gs_native_handoff_update",{expectedRevision:0,
      handoffChanges:{retire:[irrelevant.handoffId]}})).revision,1);
    const read=await a.call("gs_native_task",{expectedRevision:1,taskId:task.taskId});
    assert.equal(read.baselineRevision,0);assert.equal(read.baseline,task.baseline);
    const result=await a.call("gs_native_repair",{expectedRevision:1,taskId:task.taskId,brief:true});
    assert.equal(result.status,"solution",JSON.stringify(result));
    assert.equal(result.taskBaselineRevision,0);assert.equal(result.pendingReuse.selected,original.handoffId);
    const accepted=await a.call("gs_native_accept",{expectedRevision:1,id:result.preview.id,
      handoffChanges:{retire:[original.handoffId]}});
    assert.equal(accepted.revision,2);
    assert.equal((await a.call("gs_native_run",{expectedRevision:2,function:"f",arguments:{x:0}})).value,"7");
    assert.equal((await a.call("gs_native_memory",{kind:"task",limit:0})).total,1);
    assert.equal((await a.call("gs_native_memory",{id:task.taskId})).receipts.items[0].baselineRevision,0);
  }finally{await a.close();}
});

test("durable previews release their materialized graphs under shared pressure without losing handles",async t=>{
  const f=fixture(t,pair),pool=createNativeResourcePool({maxBytes:16*1024*1024});
  const a=await createNativeEditSession({store:openNativeStore(f.storePath),proofCacheDir:f.proofCacheDir,resources:pool});
  try{
    const task=await a.defineTask({expectedRevision:0,goals:["f=before.result+4"]});
    const p=await proposal(a,"f",[0],5,{taskId:task.taskId,intendedChanges:["f"]});
    const q=await proposal(a,"f",[1],9);
    const warm=await a.status({includeResources:true,limit:0});
    assert.equal(warm.previewResidency.handles,2);assert.equal(warm.previewResidency.resident,2);
    assert.ok(warm.previewResidency.estimatedBytes>0);
    assert.equal(pool.stats().kinds["edit-previews"].estimatedBytes,warm.previewResidency.estimatedBytes);
    pool.setBudget(0);
    const cold=await a.status({includeResources:true,limit:0});
    assert.equal(cold.previewResidency.handles,2);assert.equal(cold.previewResidency.resident,0);
    assert.equal(cold.previewResidency.estimatedBytes,0);assert.equal(cold.previewResidency.evictions,2);
    assert.deepEqual(cold.pending,warm.pending);
    const checkpoint=await a.checkpoint({expectedRevision:0,id:p.id});
    assert.equal(checkpoint.handoffId,p.handoffId);
    assert.equal((await a.status({includeResources:true,limit:0})).previewResidency.bodyReads,0);
    const exported=await a.export({expectedRevision:0,id:p.id,format:"source"});
    assert.equal(exported.semanticHash,p.semanticHash);
    const afterExport=(await a.status({includeResources:true,limit:0})).previewResidency;
    assert.equal(afterExport.bodyReads,1);assert.equal(afterExport.reloads,0);
    const detail=await a.status({expectedRevision:0,id:p.id,includeResources:true});
    assert.equal(detail.semanticHash,p.semanticHash);assert.equal(detail.taskGoals.status,"proven");
    assert.equal(detail.previewResidency.reloads,1);assert.equal(detail.previewResidency.resident,0);
    await a.discard({expectedRevision:0,id:q.id});
    const afterDiscard=(await a.status({includeResources:true,limit:0})).previewResidency;
    assert.equal(afterDiscard.handles,1);assert.equal(afterDiscard.reloads,1);
    assert.equal((await a.memory({id:q.handoffId})).state,"pending");
    const accepted=await a.accept({expectedRevision:0,id:p.id});
    assert.equal(accepted.revision,1);assert.equal(accepted.taskGoals.status,"proven");
    assert.equal((await a.run({expectedRevision:1,function:"f",arguments:{x:0}})).value,"7");
    const final=await a.status({includeResources:true,limit:0});
    assert.equal(final.previewResidency.handles,0);assert.equal(final.previewResidency.estimatedBytes,0);
    assert.equal(final.previewResidency.reloads,2);
    assert.equal(pool.stats().estimatedBytes,0);
  }finally{await a.close();}
  assert.equal(pool.stats().kinds["edit-previews"],undefined);
});

test("an evicted resumed preview reconstructs its historical goal and current merged candidate",async t=>{
  const f=fixture(t,"fn f(x:int) -> int ensures result >= x = x+1;\nfn g(x:int) -> int ensures result >= x = x+2;");
  const pool=createNativeResourcePool({maxBytes:0});
  const a=await f.open(),b=await createNativeEditSession({store:openNativeStore(f.storePath),proofCacheDir:f.proofCacheDir,resources:pool});
  try{
    const task=await a.defineTask({expectedRevision:0,goals:["f=before.result+3"]});
    const original=await proposal(a,"f",[1],4,{taskId:task.taskId,intendedChanges:["f"]});
    await b.accept({expectedRevision:0,id:(await proposal(b,"g",[1],8)).id});
    const resumed=await b.resume({expectedRevision:1,handoffId:original.handoffId});
    assert.equal(resumed.taskGoals.status,"proven");assert.equal(resumed.taskBaselineRevision,0);
    assert.equal((await b.status({includeResources:true,limit:0})).previewResidency.resident,0);
    const detail=await b.status({expectedRevision:1,id:resumed.id,includeResources:true});
    assert.equal(detail.semanticHash,resumed.semanticHash);assert.equal(detail.taskGoals.baseline,task.baseline);
    assert.equal(detail.taskGoals.status,"proven");
    const merged=await b.merge({expectedRevision:1,id:resumed.id});
    assert.equal(merged.status,"merged");assert.equal(merged.revision,2);
    assert.equal(merged.taskGoals.status,"proven");
    assert.equal((await b.run({expectedRevision:2,function:"f",arguments:{x:10}})).value,"14");
    assert.equal((await b.run({expectedRevision:2,function:"g",arguments:{x:10}})).value,"18");
    assert.equal((await b.memory({id:task.taskId})).receipts.items[0].baselineRevision,0);
    assert.equal((await b.status({includeResources:true,limit:0})).previewResidency.handles,0);
  }finally{await a.close();await b.close();}
});

test("permanent handoff removal and acceptance use one program transaction, without losing shared tasks",async t=>{
  const f=fixture(t,pair),a=await f.open(),b=await connect(f);
  try{
    const task=await a.defineTask({expectedRevision:0,goals:["f=before.result+4"]});
    const old=await proposal(a,"f",[0],6,{taskId:task.taskId,intendedChanges:["f"]});
    const keep=await proposal(a,"f",[0],5,{taskId:task.taskId,intendedChanges:["f"]});
    const retired=await proposal(a,"f",[1],7);
    const pending=await proposal(a,"f",[1],9);
    assert.equal((await b.call("gs_native_handoff_update",{expectedRevision:0,
      handoffChanges:{retire:[retired.handoffId]}})).revision,1);
    const destination=path.join(f.dir,"forgotten-migration");
    assert.equal(migrateNativeStore(f.storePath,destination).memoryRecords,5);
    const forget=[old.handoffId,retired.handoffId];
    const plan=await b.call("gs_native_handoff_update",{expectedRevision:1,handoffChanges:{forget},previewOnly:true});
    assert.equal(plan.status,"handoff-preview");assert.equal(plan.handoffs.forgotten.length,2);
    assert.equal((await b.call("gs_native_memory",{id:old.handoffId})).state,"pending");
    const result=await b.call("gs_native_integrate",{handoffId:keep.handoffId,
      handoffChanges:{forget},goalChanges:{activate:[task.taskId]}});
    assert.equal(result.status,"merged",JSON.stringify(result));assert.equal(result.revision,2);
    assert.equal(result.reclamation.status,"reclaimed",JSON.stringify(result));
    assert.equal(result.reclamation.removed,2);
    assert.equal(result.reclamation.retained,3);
    for(const id of forget){
      const record=await b.call("gs_native_memory",{id});
      assert.equal(record.state,"forgotten");assert.equal(record.forgottenRevision,2);
      assert.equal(record.operations,undefined);assert.equal(record.total,0);
      assert.equal((await b.call("gs_native_integrate",{handoffId:id})).status,"forgotten-handoff");
    }
    assert.equal((await a.merge({expectedRevision:0,id:old.id})).status,"forgotten-handoff");
    const staleStatus=await a.status({includeResources:true,limit:0});
    assert.ok(!staleStatus.pending.some(item=>item.handoffId===retired.handoffId));
    assert.equal(staleStatus.previewResidency.handles,2);
    assert.equal((await b.call("gs_native_resume",{expectedRevision:2,handoffId:retired.handoffId})).status,"forgotten-handoff");
    assert.equal((await b.call("gs_native_compose",{handoffIds:[retired.handoffId,pending.handoffId]})).status,"forgotten-handoff");
    assert.equal((await b.call("gs_native_memory",{id:keep.handoffId})).state,"integrated");
    assert.equal((await b.call("gs_native_memory",{id:task.taskId})).kind,"task");
    assert.equal((await b.call("gs_native_active_goals")).total,1);
    assert.equal((await b.call("gs_native_run",{expectedRevision:2,function:"f",arguments:{x:0}})).value,"7");
    const retry=await b.call("gs_native_handoff_update",{expectedRevision:2,
      handoffChanges:{forget:[...forget,keep.handoffId]}});
    assert.equal(retry.status,"unchanged");assert.deepEqual(retry.handoffs.alreadyForgotten,[...forget].sort());
    assert.deepEqual(retry.handoffs.alreadyIntegrated,[keep.handoffId]);
    assert.equal((await b.call("gs_native_memory",{state:"pending"})).total,1);
    assert.equal((await b.call("gs_native_memory",{})).total,3);
    const store=openNativeStore(f.storePath);
    try{
      assert.equal(store.revisionReceipt(2).schema,"gs-code/native-goal-lifecycle-v3");
      assert.equal(store.agentMemory().get(old.handoffId),undefined);
      assert.equal(store.checkout(0).program.semanticHash,task.baseline);
      assert.equal(store.handoffReceipts(keep.handoffId).total,1);
      assert.throws(()=>store.commit(2,store.head().program,{parentRevision:2,candidate:store.head().program.semanticHash,
        schema:"gs-code/native-goal-lifecycle-v2",activate:[],retire:[],rechecked:[],handoffs:{retire:[],restore:[old.handoffId]}}),/restoration/);
    }finally{store.close();}
    const migration=migrateNativeStore(f.storePath,destination);
    assert.equal(migration.memoryRecords,3);
    assert.equal(migration.reclamation.status,"reclaimed");
    assert.equal(migration.reclamation.removed,2);
    const migrated=await createNativeEditSession({store:openNativeStore(destination)});
    try{
      assert.equal((await migrated.memory({id:old.handoffId})).state,"forgotten");
      assert.equal((await migrated.memory({id:task.taskId})).kind,"task");
      assert.equal((await migrated.activeGoals()).total,1);
      assert.equal((await migrated.run({expectedRevision:2,function:"f",arguments:{x:0}})).value,"7");
    }finally{await migrated.close();}
  }finally{await a.close();await b.close();}
});

test("racing forgetting and integration cannot delete an accepted proposal or publish a forgotten one",async t=>{
  const f=fixture(t,pair),a=await f.open(),b=await f.open();
  try{
    const p=await proposal(a,"f",[0],9);
    const results=await Promise.allSettled([
      a.updateHandoffs({expectedRevision:0,handoffChanges:{forget:[p.handoffId]}}),
      b.integrate({handoffId:p.handoffId})
    ]);
    const s=openNativeStore(f.storePath);
    try{
      assert.equal(s.stats().headRevision,1);
      const state=s.handoffStates([p.handoffId]).get(p.handoffId).state;
      if(state==="forgotten"){
        assert.equal(results[0].status,"fulfilled");assert.equal(results[0].value.reclamation.status,"reclaimed");
        assert.equal(results[1].status,"fulfilled");assert.equal(results[1].value.status,"forgotten-handoff");
        assert.equal(s.agentMemory().get(p.handoffId),undefined);
        assert.equal(s.handoffReceipts(p.handoffId).total,0);
        assert.equal(s.checkout(0).program.semanticHash,s.head().program.semanticHash);
      }else{
        assert.equal(state,"integrated");
        assert.equal(results[1].status,"fulfilled");assert.equal(results[1].value.status,"merged");
        assert.equal(results[0].status,"rejected");assert.equal(results[0].reason.code,"GS_NATIVE_STALE_REVISION");
        assert.equal(s.agentMemory().get(p.handoffId).kind,"handoff");
        assert.equal(s.handoffReceipts(p.handoffId).total,1);
      }
    }finally{s.close();}
  }finally{await a.close();await b.close();}
});

test("durable task definitions release their resident bodies without losing meaning or handles",async t=>{
  const f=fixture(t,pair),pool=createNativeResourcePool({maxBytes:16*1024*1024});
  const a=await createNativeEditSession({store:openNativeStore(f.storePath),resources:pool});
  try{
    const tasks=[];
    for(let n=1;n<=12;n++)tasks.push(await a.defineTask({expectedRevision:0,goals:["f=before.result+"+n]}));
    const warm=await a.status({limit:0,includeResources:true});
    assert.equal(warm.taskResidency.handles,12);assert.equal(warm.taskResidency.resident,12);
    assert.ok(warm.taskResidency.estimatedBytes>0);
    assert.equal(pool.stats().kinds["edit-tasks"].estimatedBytes,warm.taskResidency.estimatedBytes);
    pool.setBudget(0);
    const cold=await a.status({limit:0,includeResources:true});
    assert.deepEqual(cold.tasks,warm.tasks);
    assert.equal(cold.taskResidency.resident,0);assert.equal(cold.taskResidency.estimatedBytes,0);
    assert.equal(cold.taskResidency.evictions,12);
    assert.deepEqual(await a.defineTask({expectedRevision:0,taskId:tasks[3].taskId}),tasks[3]);
    assert.equal((await a.status({limit:0,includeResources:true})).taskResidency.reloads,1);
    const edited=await proposal(a,"f",[0],5,{taskId:tasks[3].taskId,intendedChanges:["f"]});
    assert.equal(edited.taskGoals.status,"proven");
    await a.accept({expectedRevision:0,id:edited.id});
    const restored=await a.defineTask({expectedRevision:1,taskId:tasks[3].taskId});
    assert.equal(restored.baselineRevision,0);
    assert.equal(restored.baseline,tasks[3].baseline);
    assert.deepEqual(restored.definition,tasks[3].definition);
    assert.equal((await a.status({limit:0,includeResources:true})).taskResidency.handles,0);
    assert.equal((await a.memory({kind:"task",limit:0})).total,12);
  }finally{await a.close();}
  assert.equal(pool.stats().kinds["edit-tasks"],undefined);
});

test("task-only volatile sessions retain their authoritative definitions under resource pressure",async()=>{
  const pool=createNativeResourcePool({maxBytes:0}),a=await createNativeEditSession({source:pair,resources:pool});
  try{
    const task=await a.defineTask({expectedRevision:0,goals:["f=before.result+4"]});
    assert.deepEqual(await a.defineTask({expectedRevision:0,taskId:task.taskId}),task);
    const status=await a.status({limit:0,includeResources:true});
    assert.equal(status.taskResidency.handles,1);assert.equal(status.taskResidency.resident,1);
    assert.equal(status.taskResidency.evictions,0);
  }finally{await a.close();}
});

test("task forgetting follows the dependency closure and atomically reclaims retired goals and proposals",async t=>{
  const f=fixture(t,pair+" fn g(x:int)->int ensures result == x = x;"),a=await f.open(),b=await connect(f);
  try{
    const free=await a.defineTask({expectedRevision:0,goals:["f=before.result+8"]});
    const pending=await a.defineTask({expectedRevision:0,goals:["f=before.result+4"]});
    const accepted=await a.defineTask({expectedRevision:0,goals:["f=before.result+1"]});
    const active=await a.defineTask({expectedRevision:0,goals:["g=before.result"]});
    const p=await proposal(a,"f",[0],5,{taskId:pending.taskId,intendedChanges:["f"]});
    const q=await proposal(a,"f",[0],2,{taskId:accepted.taskId,intendedChanges:["f"]});
    const integrated=await b.call("gs_native_integrate",{handoffId:q.handoffId,goalChanges:{activate:[active.taskId]}});
    assert.equal(integrated.status,"merged",JSON.stringify(integrated));assert.equal(integrated.revision,1);
    const destination=path.join(f.dir,"task-retention-migration");
    assert.equal(migrateNativeStore(f.storePath,destination).memoryRecords,6);
    const forget=[free.taskId,pending.taskId,accepted.taskId,active.taskId];
    const plan=await b.call("gs_native_goal_update",{expectedRevision:1,goalChanges:{forget},previewOnly:true});
    assert.equal(plan.status,"goal-preview");assert.deepEqual(plan.taskRetention.forgotten,[free.taskId]);
    const retained=new Map(plan.taskRetention.retained.map(item=>[item.taskId,item]));
    assert.deepEqual(retained.get(pending.taskId).handoffs,[p.handoffId]);
    assert.equal(retained.get(accepted.taskId).acceptedReceipts,1);
    assert.equal(retained.get(active.taskId).active,true);
    assert.equal((await b.call("gs_native_memory",{kind:"task",limit:0})).total,4);
    const result=await b.call("gs_native_goal_update",{expectedRevision:1,goalChanges:{forget,retire:[active.taskId]},
      handoffChanges:{forget:[p.handoffId]}});
    assert.equal(result.status,"handoffs-updated",JSON.stringify(result));assert.equal(result.revision,2);
    assert.deepEqual(result.taskRetention.forgotten,[free.taskId,pending.taskId,active.taskId].sort());
    assert.deepEqual(result.taskRetention.retained,[{taskId:accepted.taskId,acceptedReceipts:1,handoffs:[q.handoffId]}]);
    assert.equal(result.reclamation.status,"reclaimed",JSON.stringify(result));
    assert.equal(result.reclamation.removed,4);assert.equal(result.reclamation.removedTasks,3);
    assert.equal(result.reclamation.retained,2);
    for(const id of [free.taskId,pending.taskId,active.taskId]){
      const record=await b.call("gs_native_memory",{id});
      assert.equal(record.kind,"task");assert.equal(record.state,"forgotten");
      assert.equal(record.forgottenRevision,2);assert.equal(record.total,0);assert.equal(record.goals,undefined);
    }
    assert.equal((await b.call("gs_native_memory",{id:p.handoffId})).state,"forgotten");
    assert.equal((await b.call("gs_native_memory",{id:q.handoffId})).state,"integrated");
    assert.equal((await b.call("gs_native_active_goals")).total,0);
    assert.equal((await b.call("gs_native_memory",{kind:"task",limit:0})).total,1);
    const stale=await a.status({limit:0,includeResources:true});
    assert.deepEqual(stale.tasks.map(item=>item.taskId),[accepted.taskId]);
    assert.equal(stale.taskResidency.handles,1);
    assert.ok(!stale.pending.some(item=>item.handoffId===p.handoffId));
    await assert.rejects(()=>a.defineTask({expectedRevision:0,taskId:free.taskId}),/task not found/i);
    await assert.rejects(()=>a.defineTask({expectedRevision:0,goals:["f=before.result+8"]}),/forgotten task/i);
    const retry=await b.call("gs_native_goal_update",{expectedRevision:2,goalChanges:{forget}});
    assert.equal(retry.status,"unchanged");
    assert.equal(retry.taskRetention.alreadyForgotten.length,3);
    const store=openNativeStore(f.storePath);
    try{
      assert.equal(store.revisionReceipt(2).schema,"gs-code/native-goal-lifecycle-v4");
      assert.deepEqual([...store.agentMemory().records()].map(record=>record.id),[accepted.taskId,q.handoffId]);
      assert.throws(()=>store.commit(2,store.head().program,{taskId:free.taskId,baselineRevision:0,
        baseline:free.baseline,goalsHash:free.goalsHash,programStatus:"proven",behaviorStatus:"preserved",taskStatus:"proven"}),/forgotten native task/);
    }finally{store.close();}
    const copied=migrateNativeStore(f.storePath,destination);
    assert.equal(copied.memoryRecords,2);assert.equal(copied.reclamation.removedTasks,3);
    const migrated=await createNativeEditSession({store:openNativeStore(destination)});
    try{
      assert.equal((await migrated.memory({id:free.taskId})).state,"forgotten");
      assert.equal((await migrated.memory({id:accepted.taskId})).kind,"task");
      assert.equal((await migrated.run({expectedRevision:2,function:"f",arguments:{x:0}})).value,"4");
    }finally{await migrated.close();}
  }finally{await a.close();await b.close();}
});

test("late dependent handoff identity survives physical task reclamation and migration",async t=>{
  const f=fixture(t,pair),a=await f.open();
  try{
    const task=await a.defineTask({expectedRevision:0,goals:["f=before.result+4"]});
    const proposalId=(await proposal(a,"f",[0],5,{taskId:task.taskId,intendedChanges:["f"]})).handoffId;
    const store=openNativeStore(f.storePath);
    try{
      const baseline=store.head().program;
      // This is the exact state of a concurrent handoff that reached
      // the memory journal after the forgetting author's dependency scan.
      store.commit(0,baseline,{schema:"gs-code/native-goal-lifecycle-v4",parentRevision:0,candidate:baseline.semanticHash,
        activate:[],retire:[],rechecked:[],forgetTasks:[task.taskId]});
      assert.equal(store.handoffStates([proposalId]).get(proposalId).state,"forgotten");
      assert.equal(store.agentMemory().list({state:"pending",limit:0}).total,0);
      assert.equal(store.agentMemory().reclaim().removed,2);
      assert.deepEqual(store.agentMemory().forgottenHandoffLinks(),[[proposalId,task.taskId]]);
      assert.deepEqual(store.handoffStates([proposalId]).get(proposalId),{state:"forgotten",forgottenRevision:1});
    }finally{store.close();}
    const destination=path.join(f.dir,"late-handoff-migration"),copied=migrateNativeStore(f.storePath,destination);
    assert.equal(copied.memoryRecords,0);assert.equal(copied.reclamation.status,"reclaimed");
    for(const directory of [f.storePath,destination]){
      const reopened=await createNativeEditSession({store:openNativeStore(directory)});
      try{
        assert.equal((await reopened.memory({id:task.taskId})).state,"forgotten");
        assert.equal((await reopened.memory({id:proposalId})).state,"forgotten");
        assert.equal((await reopened.integrate({handoffId:proposalId})).status,"forgotten-handoff");
      }finally{await reopened.close();}
    }
    assert.equal(migrateNativeStore(f.storePath,destination).reclamation,undefined);
  }finally{await a.close();}
});

test("independent semantic edits to a real selfhost module compose into one durable revision",async t=>{
  // Exercise a shipped GS source module rather than a synthetic program.
  // The immutable store owns the experiment; the source file is not edited.
  const source=readFileSync(new URL("../src/selfhost/affine.gs",import.meta.url),"utf8");
  const baseline=compileNative(source),f=fixture(t,source);
  const alternatives=[
    ["circle_x",["s*s-n*n","(s-n)*(s+n)"]],
    ["circle_y",["2*n*s","n*s+n*s"]]
  ];
  // Select an equivalent but distinct body by canonical identity, not text matching.
  const operations=alternatives.map(([name,bodies])=>{
    const target={function:name,section:"body",path:[]};
    const expectedNode=nativeNode(baseline,target).nodeHash;
    for(const body of bodies){
      const alternative=compileNative("fn "+name+"(n:int,s:int)->int = "+body+";");
      const expression=alternative.functions[0].body;
      if(nativeNode(alternative,target).nodeHash!==expectedNode)
        return {kind:"replace-expression",target,expectedNode,expression};
    }
    assert.fail("no distinct equivalent body for "+name);
  });
  const authors=await Promise.all([f.open(),f.open()]);
  let handoffIds;
  try{
    const proposals=await Promise.all(operations.map((operation,i)=>
      authors[i].preview({expectedRevision:0,operations:[operation],
        goals:[operation.target.function+" = before.result"],intendedChanges:[],limit:0})));
    for(const proposal of proposals){
      assert.ok(proposal.handoffId);
      assert.equal(proposal.taskGoals.status,"proven");
    }
    handoffIds=proposals.map(proposal=>proposal.handoffId);
    assert.equal(new Set(handoffIds).size,2);
  }finally{await Promise.all(authors.map(author=>author.close()));}
  const expected=applyNativeEdits(baseline,operations),integrator=await f.open();
  try{
    const composed=await integrator.compose({handoffIds,limit:0});
    assert.equal(composed.status,"composed");
    assert.equal(composed.revision,1);
    assert.equal(composed.semanticHash,expected.semanticHash);
    const projected=await integrator.export({expectedRevision:1,format:"source"});
    assert.equal(compileNative(projected.source).semanticHash,expected.semanticHash);
    // circle_radius calls both edited declarations and must retain its behavior.
    for(const [n,s] of [[0,1],[3,7],[-4,2],[9,-11]]){
      assert.equal((await integrator.run({expectedRevision:1,function:"circle_radius",arguments:{n,s}})).value,
        String((n*n+s*s)**2));
    }
  }finally{await integrator.close();}
  const reopened=await f.open();
  try{
    assert.equal((await reopened.memory({state:"integrated",limit:0})).total,2);
    assert.equal((await reopened.memory({state:"pending",limit:0})).total,0);
    for(const handoffId of handoffIds){
      const replay=await reopened.integrate({handoffId});
      assert.equal(replay.status,"already-integrated");
      assert.equal(replay.revision,1);
    }
    assert.equal((await reopened.status({limit:0})).revision,1);
  }finally{await reopened.close();}
});

test("CLI imports an existing compiler module and its dependency closure into one native store",t=>{
  const dir=mkdtempSync(path.join(tmpdir(),"gs-registered-collaboration-"));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const module=fileURLToPath(new URL("../src/selfhost/type-graph.gs",import.meta.url));
  const cli=fileURLToPath(new URL("../src/cli.mjs",import.meta.url));
  const command=(...args)=>JSON.parse(execFileSync(process.execPath,[cli,...args],{
    encoding:"utf8",maxBuffer:16*1024*1024}));
  const expected=compileNative(readRegisteredNativeSource(module),{schema:nativeGraphSchema});
  assert.ok(expected.functions.some(f=>f.name==="type_arithmetic"));
  assert.ok(expected.functions.some(f=>f.name==="tg_numeric"));
  assert.equal(new Set(expected.functions.map(f=>f.name)).size,expected.functions.length);
  const target=path.join(dir,"program");
  command("native-store-init",target,module,"--graph");
  const store=openNativeStore(target);
  try{
    assert.equal(store.head().revision,0);
    assert.equal(store.head().program.semanticHash,expected.semanticHash);
  }finally{store.close();}
  assert.equal(importNativeProgramGraph(command("native-ir",module,"--graph")).semanticHash,expected.semanticHash);
  assert.equal(importNativeProgramGraph(command("native-store-export",target)).semanticHash,expected.semanticHash);
});

test("module projection preserves unchanged source and pins exact revision layout",async()=>{
  const {projectNativeSourceModules}=await import("../src/native-source.mjs");
  const {compileNativeDelta}=await import("../src/native-language.mjs");
  const modules=[
    {path:"a.gs",source:"// first module\nfn add(x:int) -> int = x+1;\n"},
    {path:"b.gs",source:"// second module\nfn use(x:int) -> int\n  ensures result>=x\n  = add(x); // trailing\n"}
  ],schema=nativeGraphSchema,base=compileNative(modules.map(m=>m.source).join("\n"),{schema});
  const edited=compileNativeDelta(base,"use = add(x)+1;");
  const view=projectNativeSourceModules(modules,base,edited);
  assert.equal(view.semanticHash,edited.semanticHash);
  assert.equal(view.modules[0].source,modules[0].source);
  assert.equal(view.modules[0].sourceHash,view.modules[0].baseSourceHash);
  assert.equal(view.modules[0].changed,false);
  assert.equal(view.modules[1].source,"// second module\nfn use(x:int) -> int\n  ensures result>=x\n  = add(x) + 1; // trailing\n");
  assert.deepEqual(view.modules[1].dependencies,["a.gs"]);
  assert.notEqual(view.modules[1].sourceHash,view.modules[1].baseSourceHash);
  assert.throws(()=>projectNativeSourceModules([{...modules[0],source:modules[0].source.replace("x+1","x+2")},modules[1]],base,edited),/pinned base revision/);
  const added=compileNativeDelta(edited,"fn final(x:int)->int=use(x);");
  const extension=projectNativeSourceModules(modules,base,added);
  assert.deepEqual(extension.modules[1].declarations,["use","final"]);
  assert.equal(compileNative(extension.modules.map(m=>m.source).join("\n"),{schema}).semanticHash,added.semanticHash);
});

test("module projection preserves generated step ordering when later declarations are accepted",async()=>{
  const {projectNativeSourceModules}=await import("../src/native-source.mjs");
  const {compileNativeDelta}=await import("../src/native-language.mjs");
  const modules=[{path:"inline.gs",source:"// inline step\nfn each(xs:ints)->ints=map_ints(fn(x:int,i:int)=>x+i,xs);\n"}];
  const schema=nativeGraphSchema,base=compileNative(modules[0].source,{schema});
  assert.ok(base.functions.some(f=>f.name.startsWith("gs_step_")));
  const candidate=compileNativeDelta(base,"fn count_values(xs:ints)->int=ints_len(each(xs));");
  const unchanged=projectNativeSourceModules(modules,base,base);
  assert.equal(unchanged.modules[0].source,modules[0].source);
  const view=projectNativeSourceModules(modules,base,candidate);
  assert.equal(view.mode,"explicit-generated");
  assert.equal(compileNative(view.modules[0].source,{schema}).semanticHash,candidate.semanticHash);
  assert.ok(view.modules[0].source.startsWith("// inline step\n"));
});

test("compiler source coordinates agree with the native module index without affecting program identity",async()=>{
  const {compileNativeWithSourceLayout}=await import("../src/native-language.mjs");
  const {indexNativeModule}=await import("../src/native-module-index.mjs");
  const {nativeExpressionTokenBuffer}=await import("../src/native-parser-graph.mjs");
  const source='// leading ; comment\nfn x(a:int)->int requires a>=0 /*comment*/ = a+1 ensures result>0;'.replace("/*comment*/","// comment\n")+
    '\nfn y()->text = "a;b";\n';
  const result=compileNativeWithSourceLayout(source,{schema:nativeGraphSchema});
  assert.equal(result.program.semanticHash,compileNative(source,{schema:nativeGraphSchema}).semanticHash);
  const tokens=nativeExpressionTokenBuffer(source),native=indexNativeModule(source,tokens).declarations;
  const expected=native.map(d=>({name:d.name,sourceStart:Number(tokens[8+7*d.start+5]),sourceEnd:Number(tokens[8+7*(d.end-1)+6]),
    clauses:d.clauses.map(c=>({kind:c.kind,sourceStart:c.sourceStart,sourceEnd:c.sourceEnd}))}));
  assert.deepEqual(result.declarations,expected);
});

test("native module ownership survives publication, compaction and migration",async t=>{
  const {compileNativeModules,projectStoredNativeModules}=await import("../src/native-source.mjs");
  const {compileNativeDelta}=await import("../src/native-language.mjs");
  const modules=[
    {path:"a.gs",source:"// authored comment\nfn add(x:int)->int=x+1;"},
    {path:"b.gs",source:"fn use(x:int)->int=add(x);"}
  ];
  const {program,moduleLayout}=compileNativeModules(modules,{schema:nativeGraphSchema});
  const dir=mkdtempSync(path.join(tmpdir(),"gs-stored-module-layout-"));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const location=path.join(dir,"store"),destination=path.join(dir,"migrated");
  const first=openNativeStore(location,{indexCheckpointMinRecords:1});
  const next=compileNativeDelta(program,"add = x+2; fn final(x:int)->int=use(x);");
  try{
    assert.throws(()=>first.initialize(program,{moduleLayout:{...moduleLayout,modules:moduleLayout.modules.slice().reverse()}}),/ownership differs/);
    first.initialize(program,{moduleLayout});
    assert.equal(first.head().program.semanticHash,program.semanticHash);
    const exposed=first.moduleLayout();exposed.modules[0].declarations.length=0;
    assert.deepEqual(first.moduleLayout(),moduleLayout);
    first.commit(0,next);first.compact();
    assert.deepEqual(first.moduleLayout(),moduleLayout);
  }finally{first.close();}
  const reopened=openNativeStore(location,{indexCheckpointMinRecords:1});
  try{
    assert.deepEqual(reopened.moduleLayout(),moduleLayout);
    const projection=projectStoredNativeModules(reopened.moduleLayout(),reopened.checkout(0).program,reopened.head().program);
    assert.equal(projection.mode,"canonical-layout");
    assert.deepEqual(projection.modules.map(m=>m.declarations),[["add"],["use","final"]]);
    assert.deepEqual(projection.modules[1].dependencies,["a.gs"]);
    assert.equal(compileNative(projection.modules.map(m=>m.source).join("\n"),{schema:nativeGraphSchema}).semanticHash,next.semanticHash);
    assert.ok(!JSON.stringify(reopened.moduleLayout()).includes("authored comment"));
  }finally{reopened.close();}
  assert.equal(migrateNativeStore(location,destination).migratedRevisions,2);
  assert.equal(migrateNativeStore(location,destination).reusedRevisions,2);
  const migrated=openNativeStore(destination);
  try{assert.deepEqual(migrated.moduleLayout(),moduleLayout);assert.equal(migrated.head().program.semanticHash,next.semanticHash);}
  finally{migrated.close();}
  const incompatible=path.join(dir,"incompatible"),other=openNativeStore(incompatible);
  try{other.initialize(program);}finally{other.close();}
  assert.throws(()=>migrateNativeStore(location,incompatible),/module layout differs/);
});

test("CLI source import retains module ownership and exports without access to the source file",t=>{
  const dir=mkdtempSync(path.join(tmpdir(),"gs-module-source-free-"));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const source=path.join(dir,"input.gs"),target=path.join(dir,"program"),
    cli=fileURLToPath(new URL("../src/cli.mjs",import.meta.url));
  writeFileSync(source,"// Original formatting\nfn inc(x:int)->int=x+1;\n");
  const command=(...args)=>JSON.parse(execFileSync(process.execPath,[cli,...args],{encoding:"utf8",maxBuffer:16*1024*1024}));
  command("native-store-init",target,source,"--graph");
  const store=openNativeStore(target);
  try{
    assert.equal(store.moduleLayout().modules[0].path,source);
  }finally{store.close();}
  // Move the fixture to simulate an unavailable external source. Its
  // contents are unnecessary for the stored canonical projection.
  rmSync(source);
  const exported=command("native-store-export",target,"--modules");
  assert.equal(exported.revision,0);
  assert.equal(exported.mode,"canonical-layout");
  assert.equal(exported.modules[0].path,source);
  assert.equal(exported.semanticHash,compileNative(exported.modules[0].source,{schema:nativeGraphSchema}).semanticHash);
  assert.deepEqual(command("native-store-export",target,"--modules","0"),exported);
});

test("complete registered compiler closure is one native program with identical target projections",async t=>{
  const {readSelfhostProjectModules,selfhostProjectTargets,selfhostModules,selfhostSourcePaths,readSelfhostSource,nativeSourceCompilerModule,nativeSourceCommandModule}=await import("../src/selfhost/modules.mjs");
  const {compileNativeModules,selectNativeModuleProgram}=await import("../src/native-source.mjs");
  const {emitBootstrapTarget}=await import("../src/selfhost/bootstrap-targets.mjs");
  const modules=readSelfhostProjectModules(),{program,moduleLayout}=compileNativeModules(modules,{schema:nativeGraphSchema});
  assert.equal(new Set(modules.map(m=>m.path)).size,modules.length);
  assert.ok(program.functions.length>100);
  const dir=mkdtempSync(path.join(tmpdir(),"gs-selfhost-project-"));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const storePath=path.join(dir,"store"),cli=fileURLToPath(new URL("../src/cli.mjs",import.meta.url));
  const imported=JSON.parse(execFileSync(process.execPath,[cli,"native-store-init",storePath,"--selfhost"],{encoding:"utf8"}));
  assert.equal(imported.semanticHash,program.semanticHash);
  const store=openNativeStore(storePath);
  try{
    assert.deepEqual(store.moduleLayout(),moduleLayout);
    const accepted=store.head().program;
    for(const target of selfhostProjectTargets){
      const reference=compileNative(readSelfhostSource(target),{schema:target.schema??"gs-code/native-v0"});
      const selected=selectNativeModuleProgram(moduleLayout,accepted,accepted,selfhostSourcePaths(target),{schema:reference.schema});
      assert.equal(selected.semanticHash,reference.semanticHash,target.source);
      if(selfhostModules.includes(target))
        assert.equal(emitBootstrapTarget(selected,{...target,target:"javascript"}),emitBootstrapTarget(reference,{...target,target:"javascript"}),target.source);
    }
    for(const [target,mode,output,isolate] of [
      [nativeSourceCompilerModule,"compiler-unified","native-source-compiler-linux.elf",true],
      [nativeSourceCommandModule,"compiler-command","gs-native-linux.elf",false]
    ]){
      const reference=compileNative(readSelfhostSource(target));
      const selected=selectNativeModuleProgram(moduleLayout,accepted,accepted,selfhostSourcePaths(target),{schema:reference.schema});
      const options={...target,target:"frontend-image",frontendMode:mode,frontendIsolation:isolate};
      assert.deepEqual(emitBootstrapTarget(selected,options),emitBootstrapTarget(reference,options),output);
      assert.deepEqual(emitBootstrapTarget(selected,options),readFileSync(new URL("../src/generated/"+output,import.meta.url)),output);
    }
  }finally{store.close();}
});

test("module closure includes new called helpers without importing unrelated declarations",async()=>{
  const {compileNativeModules,selectNativeModuleProgram}=await import("../src/native-source.mjs");
  const {compileNativeDelta,runNativeProgram}=await import("../src/native-language.mjs");
  const {program,moduleLayout}=compileNativeModules([
    {path:"a.gs",source:"fn f(x:int)->int=x+1;"},
    {path:"b.gs",source:"fn unrelated(x:int)->int=x*2;"}
  ],{schema:nativeGraphSchema});
  const edited=compileNativeDelta(program,"fn helper(x:int)->int=x+2; f = helper(x);");
  const selected=selectNativeModuleProgram(moduleLayout,program,edited,["a.gs"]);
  assert.deepEqual(selected.functions.map(f=>f.name),["f","helper"]);
  assert.equal(runNativeProgram(selected,"f",{x:4n}),6n);
});

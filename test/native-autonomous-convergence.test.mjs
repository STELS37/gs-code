import test from "node:test";
import assert from "node:assert/strict";
import {mkdtempSync,rmSync,readdirSync} from "node:fs";
import path from "node:path";
import {tmpdir} from "node:os";
import {compileNative} from "../src/native-language.mjs";
import {openNativeStore} from "../src/native-store.mjs";
import {createNativeEditSession} from "../src/native-edit-session.mjs";
import {convergeNativeHandoffs,submitNativeChange} from "../src/native-collaboration.mjs";

const source="fn f(x:int) -> int ensures result >= x = x+0;\nfn g(x:int) -> int ensures result >= x = x+0;";
async function fixture(t,initial=source,options={}){
  const dir=mkdtempSync(path.join(tmpdir(),"gs-autonomous-")),storePath=path.join(dir,"program"),sessions=[];
  const store=openNativeStore(storePath);store.initialize(compileNative(initial));store.close();
  const open=async()=>{const s=await createNativeEditSession({store:openNativeStore(storePath),solver:"native",...options});sessions.push(s);return s;};
  t.after(async()=>{await Promise.all(sessions.map(s=>s.close()));rmSync(dir,{recursive:true,force:true});});
  return {dir,storePath,open,session:await open(),stats:()=>{const s=openNativeStore(storePath);try{return s.stats();}finally{s.close();}}};
}
const edit=(s,name,value,options={})=>s.preview({expectedRevision:0,source:`${name} = x + ${value};`,...options});
const run=(s,revision,name,x=10)=>s.run({expectedRevision:revision,function:name,arguments:{x}});

test("one goal submission repairs, verifies and publishes without manual accept or Git",async t=>{
  const f=await fixture(t),s=f.session;
  const result=await s.submit({expectedRevision:0,goals:["f = before.result + 1"],brief:true});
  assert.equal(result.schema,"gs-code/native-submission-v1");
  assert.equal(result.status,"composed");assert.equal(result.published,true);assert.equal(result.revision,1);
  assert.match(result.handoffId,/^[a-f0-9]{64}$/);assert.match(result.taskId,/^[a-f0-9]{64}$/);
  assert.equal(result.preparation.status,"solution");assert.equal((await run(s,1,"f")).value,"11");
  assert.equal((await s.converge()).status,"idle");assert.equal(f.stats().headRevision,1);
  assert.equal(readdirSync(f.dir).includes(".git"),false);
});

test("source submission publishes only its own proposal, not another agent's draft",async t=>{
  const f=await fixture(t),s=f.session;
  const draft=await edit(s,"g",7,{goals:["g = before.result + 7"]});
  assert.equal(f.stats().headRevision,0);
  const result=await s.submit({expectedRevision:0,source:"f = x+2;",goals:["f = before.result+2"]});
  assert.equal(result.published,true);assert.equal(result.remaining,1);
  assert.deepEqual(result.handoffIds,[result.handoffId]);
  assert.equal((await run(s,1,"g")).value,"10");
  assert.equal((await s.memory({id:draft.handoffId})).state,"pending");
  const joined=await s.converge();assert.equal(joined.status,"composed");
  assert.equal((await run(s,2,"g")).value,"17");
});

test("semantic-operation submission follows exactly the same checked publication path",async t=>{
  const {session:s}=await fixture(t),target={function:"f",section:"body",path:[1]};
  const node=await s.inspect({expectedRevision:0,target});
  const result=await s.submit({expectedRevision:0,operations:[{kind:"replace-expression",target,expectedNode:node.nodeHash,
    expression:{op:"literal",value:"3"}}],goals:["f=before.result+3"]});
  assert.equal(result.status,"composed");assert.equal((await run(s,1,"f")).value,"13");
});

test("six independent proposals are discovered and published in one revision and survive reopen",async t=>{
  const n=6,f=await fixture(t,Array.from({length:n},(_,i)=>`fn f${i}(x:int)->int ensures result>=x = x+0;`).join("\n"));
  const authors=await Promise.all(Array.from({length:n},()=>f.open()));
  const proposals=await Promise.all(authors.map((s,i)=>edit(s,"f"+i,i+1,{goals:[`f${i}=before.result+${i+1}`]})));
  await Promise.all(authors.map(s=>s.close()));
  const result=await f.session.converge({limit:0});
  assert.equal(result.status,"composed");assert.equal(result.revision,1);assert.equal(result.remaining,0);
  assert.equal(result.selection.selected,n);assert.deepEqual(new Set(result.integrated),new Set(proposals.map(p=>p.handoffId)));
  assert.equal(f.stats().revisions,2);
  const next=await f.open();
  for(let i=0;i<n;i++)assert.equal((await run(next,1,"f"+i)).value,String(11+i));
  const replay=await next.converge({handoffIds:[...proposals.map(p=>p.handoffId),proposals[0].handoffId]});
  assert.equal(replay.status,"already-integrated");assert.equal(replay.selection.selected,n);assert.equal(f.stats().headRevision,1);
});

test("preview-only convergence proves the selected batch but cannot publish",async t=>{
  const f=await fixture(t);await edit(f.session,"f",1);await edit(f.session,"g",2);
  const preview=await f.session.converge({previewOnly:true});
  assert.equal(preview.status,"composition-preview");assert.equal(preview.proofStatus,"proven");
  assert.equal(preview.remaining,2);assert.equal(f.stats().headRevision,0);
  assert.equal((await f.session.converge()).status,"composed");
});

test("selection budget never publishes a prefix or silently chooses a conflicting winner",async t=>{
  const f=await fixture(t),s=f.session;
  const a=await edit(s,"f",1,{goals:["f=before.result+1"]});
  await edit(s,"f",2,{goals:["f=before.result+2"]});await edit(s,"g",1);
  const bounded=await s.converge({maxProposals:1});
  assert.equal(bounded.status,"selection-limit");assert.equal(bounded.selection.selected,3);assert.equal(bounded.attempts,0);
  assert.equal(f.stats().headRevision,0);
  const conflict=await s.converge();assert.equal(conflict.status,"conflicting-goals");assert.equal(conflict.remaining,3);
  assert.equal(f.stats().headRevision,0);
  // Only an explicitly selected identity authorizes that deliberate narrower choice.
  assert.equal((await s.converge({handoffIds:[a.handoffId]})).status,"composed");
});

test("joint contract failure does not publish either individually valid proposal",async t=>{
  const f=await fixture(t,"fn a(x:int)->int ensures result>=0 = 1;\nfn b(x:int)->int ensures result>=0 = 1;\nfn total(x:int)->int ensures result>=0 = a(x)+b(x)-1;");
  const s=f.session;
  for(const name of ["a","b"]){const p=await s.preview({expectedRevision:0,source:`${name}=0;`});assert.equal(p.status,"proven");}
  const result=await s.converge({synthesize:false});assert.equal(result.status,"unproven");
  assert.equal(result.remaining,2);assert.equal(f.stats().headRevision,0);
});

test("failed submission preserves the recoverable proposal rather than bypassing proof",async t=>{
  const f=await fixture(t),s=f.session;
  const result=await s.submit({expectedRevision:0,source:"f=x-1;",publication:{synthesize:false}});
  assert.equal(result.status,"unproven");assert.equal(result.published,false);assert.match(result.handoffId,/^[a-f0-9]{64}$/);
  assert.equal((await s.memory({id:result.handoffId})).state,"pending");assert.equal(f.stats().headRevision,0);
});

test("retired handoffs are excluded and explicit selection cannot resurrect them",async t=>{
  const f=await fixture(t),s=f.session,a=await edit(s,"f",1),b=await edit(s,"g",2);
  await s.updateHandoffs({expectedRevision:0,handoffChanges:{retire:[a.handoffId]}});
  const result=await s.converge();assert.equal(result.status,"composed");assert.deepEqual(result.integrated,[b.handoffId]);
  assert.equal((await s.converge({handoffIds:[a.handoffId]})).status,"retired-handoff");
  assert.equal((await run(s,2,"f")).value,"10");assert.equal(f.stats().headRevision,2);
});

test("the original relative task is never silently reapplied to a newer revision",async t=>{
  const f=await fixture(t),a=f.session,b=await f.open();
  const task=await a.defineTask({expectedRevision:0,goals:["f=before.result+1"]});
  const first=await a.submit({expectedRevision:0,taskId:task.taskId});assert.equal(first.published,true);
  // The stale peer retains revision zero and the same original task.
  const retry=await b.submit({expectedRevision:0,taskId:task.taskId});
  assert.equal(retry.status,"already-integrated");assert.equal(f.stats().headRevision,1);
  await b.refresh();assert.equal((await run(b,1,"f")).value,"11");
  await assert.rejects(()=>b.submit({expectedRevision:0,goals:["f=before.result+1"]}),/Stale native revision/);
});

test("independent sessions coalesce automatic publication, including uncoordinated fallback",async t=>{
  for(const enabled of [true,false]){
    const f=await fixture(t,source,{coordination:{enabled}}),s=f.session;
    const a=await edit(s,"f",1),b=await edit(s,"g",2);
    const peers=await Promise.all(Array.from({length:4},()=>f.open()));
    const results=await Promise.all(peers.map(p=>p.converge({handoffIds:[a.handoffId,b.handoffId]})));
    assert.equal(results.filter(r=>r.status==="composed").length,1,JSON.stringify(results.map(r=>r.status)));
    assert.equal(results.filter(r=>r.status==="already-integrated").length,3);
    assert.equal(f.stats().headRevision,1);
  }
});

test("validation rejects publication authority changes and bad budgets before authoring",async t=>{
  const f=await fixture(t),s=f.session;
  for(const publication of [{goalChanges:{retire:[]}},{handoffIds:["a".repeat(64)]},{previewOnly:true},{maxAttempts:0},{synthesize:"yes"}])
    await assert.rejects(()=>s.submit({expectedRevision:0,source:"f=x+1;",publication}),/Invalid native/);
  for(const request of [{maxProposals:0},{maxAttempts:17},{handoffIds:[]},{handoffIds:["bad"]},{unexpected:true},{maxCandidates:0}])
    await assert.rejects(()=>s.converge(request),/Invalid native/);
  assert.equal((await s.memory({state:"pending",limit:0})).total,0);assert.equal(f.stats().headRevision,0);
});

test("bounded CAS retries keep one fixed authorization snapshot",async()=>{
  const ids=["a".repeat(64),"b".repeat(64)],calls=[];let lists=0;
  const memory={list:()=>{lists++;return {records:ids.map(id=>({id})),total:2,headRevision:7,memoryRevision:9};}};
  const compose=async request=>{calls.push(request);return {status:"retry",currentRevision:7};};
  const result=await convergeNativeHandoffs({memory,compose},{maxAttempts:2});
  assert.equal(result.status,"retry");assert.equal(result.attempts,2);assert.equal(lists,2);
  assert.deepEqual(calls.map(c=>c.handoffIds),[ids,ids]);
});

test("publication exceptions retain the exact durable recovery identity",async()=>{
  const id="a".repeat(64),failure=new Error("interrupted publication");
  const session={preview:async()=>({status:"proven",handoffId:id}),converge:async()=>{throw failure;}};
  await assert.rejects(()=>submitNativeChange(session,{expectedRevision:0,source:"f=x;"}),error=>error===failure&&error.handoffId===id);
});

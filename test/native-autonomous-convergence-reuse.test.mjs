import test from "node:test";
import assert from "node:assert/strict";
import {mkdtempSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import path from "node:path";
import {fileURLToPath} from "node:url";
import {compileNative} from "../src/native-language.mjs";
import {openNativeStore} from "../src/native-store.mjs";
import {createNativeEditSession} from "../src/native-edit-session.mjs";
import {briefNativeConvergence} from "../src/native-collaboration.mjs";
import {readRegisteredNativeSource} from "../src/selfhost/modules.mjs";
import {nativeGraphSchema} from "../src/native-program-codec.mjs";

const scalar="fn f(x:int)->int ensures result>=x = x+0;\nfn g(x:int)->int ensures result>=x = x+0;";
async function fixture(t,source=scalar){
  const dir=mkdtempSync(path.join(tmpdir(),"gs-autonomous-reuse-")),storePath=path.join(dir,"program"),sessions=[];
  const store=openNativeStore(storePath);store.initialize(compileNative(source,{schema:nativeGraphSchema}));store.close();
  const open=async()=>{const s=await createNativeEditSession({store:openNativeStore(storePath),solver:"native",proofSpace:false});sessions.push(s);return s;};
  t.after(async()=>{await Promise.all(sessions.map(s=>s.close()));rmSync(dir,{recursive:true,force:true});});
  return {open,storePath,a:await open(),b:await open()};
}

test("a waiting author reuses the accepted exact-task candidate instead of a new search",async t=>{
  const {a,b}=await fixture(t),goals=["f=before.result+1"];
  const published=await a.submit({expectedRevision:0,goals,brief:true});
  const repaired=await b.repair({expectedRevision:0,goals});
  assert.equal(repaired.status,"solution");assert.equal(repaired.pendingReuse.available,0);
  assert.equal(repaired.pendingReuse.acceptedAvailable,1);assert.equal(repaired.pendingReuse.selectedState,"integrated");
  assert.equal(repaired.pendingReuse.selected,published.handoffId);
  assert.equal(repaired.attempts[0].kind,"accepted-reuse");assert.equal(repaired.preview.taskGoals.status,"proven");
  assert.equal(repaired.preview.handoffId,published.handoffId);
  const again=await b.converge({handoffIds:[repaired.preview.handoffId]});assert.equal(again.status,"already-integrated");
});

test("accepted candidate reuse is independently checked against an explicitly narrower preservation scope",async t=>{
  const {a,b}=await fixture(t),goals=["f=before.result+1"];
  await a.submit({expectedRevision:0,goals});
  const repair=await b.repair({expectedRevision:0,goals,intendedChanges:[],maxCandidates:4});
  assert.notEqual(repair.status,"solution");assert.ok(repair.pendingReuse.considered>0);
  assert.notEqual(repair.pendingReuse.selectedState,"integrated");
  assert.equal((await b.status({limit:0})).revision,0);
});

test("an accepted historical solution is merged, not substituted for newer unrelated changes",async t=>{
  const {a,b}=await fixture(t),task=await b.defineTask({expectedRevision:0,goals:["f=before.result+1"]});
  await a.submit({expectedRevision:0,goals:["f=before.result+1"]});
  // Deliberately restore f and independently advance g. The historical task
  // is not an active goal; acceptance alone is not a claim about this head.
  await a.submit({expectedRevision:1,source:"f=x+0;g=x+7;"});
  await b.refresh();
  const repair=await b.repair({expectedRevision:2,taskId:task.taskId});
  assert.equal(repair.status,"solution");assert.equal(repair.pendingReuse.selectedState,"integrated");
  const result=await b.converge({handoffIds:[repair.preview.handoffId]});assert.equal(result.status,"composed");
  assert.equal((await b.run({expectedRevision:3,function:"g",arguments:{x:3}})).value,"10");
  assert.equal((await b.run({expectedRevision:3,function:"f",arguments:{x:3}})).value,"4");
});

test("retired candidates never become accepted candidate leads",async t=>{
  const {a,b}=await fixture(t),goals=["f=before.result+1"],p=await a.repair({expectedRevision:0,goals});
  await a.updateHandoffs({expectedRevision:0,handoffChanges:{retire:[p.preview.handoffId]}});
  const repair=await b.repair({expectedRevision:0,goals});
  assert.equal(repair.pendingReuse,undefined);
  // Canonical duplicate identity remains retired until explicitly restored.
  const publication=await b.converge({handoffIds:[repair.preview.handoffId]});
  assert.equal(publication.status,"retired-handoff");
});

test("brief success retains task and publication identities while failure diagnostics remain full",async t=>{
  const {a,b}=await fixture(t);
  const p=await a.preview({expectedRevision:0,source:"f=x+1;",goals:["f=before.result+1"]});
  const full=await a.converge({handoffIds:[p.handoffId],previewOnly:true});
  const brief=await b.converge({handoffIds:[p.handoffId],previewOnly:true,brief:true});
  assert.equal(brief.brief,true);assert.equal(brief.compositionId,full.compositionId);assert.equal(brief.semanticHash,full.semanticHash);
  assert.equal(brief.taskGoals[0].taskId,full.taskGoals[0].taskId);assert.equal(brief.taskGoals[0].status,"proven");
  assert.ok(JSON.stringify(brief).length<JSON.stringify(full).length/2);
  for(const mutation of [
    {status:"unproven"},{proofStatus:"unknown"},{contractCompatibility:{status:"changed"}},
    {activeGoals:{status:"not-established",issues:["retain"]}},
    {taskGoals:[{status:"failed",counterexample:{x:5}}]},
    {behaviorImpact:{unresolved:1,unexpectedChanges:0}},{behaviorImpact:{unresolved:0,unexpectedChanges:1}}
  ]){
    const value={...full,...mutation};assert.equal(briefNativeConvergence(value),value);
  }
});

test("automatic composition operates on the actual registered compiler closure and retains pure behavior",async t=>{
  const source=readRegisteredNativeSource(fileURLToPath(new URL("../src/selfhost/type-graph.gs",import.meta.url)));
  const {a,b,open}=await fixture(t,source);
  const program=compileNative(source,{schema:nativeGraphSchema});assert.ok(program.functions.length>=39);
  const proposals=await Promise.all([
    a.preview({expectedRevision:0,source:"type_arithmetic=a==1?(b==1?1:0):0;",goals:["type_arithmetic=before.result"],intendedChanges:[]}),
    b.preview({expectedRevision:0,source:"tg_address=6+2*id;",goals:["tg_address=before.result"],intendedChanges:[]})
  ]);
  assert.ok(proposals.every(p=>p.status==="proven"&&p.taskGoals.status==="proven"));
  const result=await a.converge({brief:true});assert.equal(result.status,"composed");assert.equal(result.revision,1);
  assert.equal(result.behaviorImpact.status,"preserved");assert.equal(result.behaviorImpact.unresolved,0);assert.equal(result.remaining,0);
  const exported=await a.export({expectedRevision:1,format:"source"});
  assert.equal(compileNative(exported.source,{schema:nativeGraphSchema}).semanticHash,result.semanticHash);
  const restored=await open();assert.equal((await restored.converge()).status,"idle");
  assert.equal((await restored.run({expectedRevision:1,function:"tg_address",arguments:{id:5}})).value,"16");
  assert.equal((await restored.run({expectedRevision:1,function:"type_arithmetic",arguments:{a:1,b:1}})).value,"1");
  assert.equal((await restored.run({expectedRevision:1,function:"type_arithmetic",arguments:{a:1,b:4}})).value,"0");
});

import test from 'node:test';import assert from 'node:assert/strict';import {mkdtempSync,rmSync} from 'node:fs';import path from 'node:path';import {tmpdir} from 'node:os';
import {openNativeProgramJournal} from '../src/native-program-journal.mjs';
import {compileNativeModules,admitNativeSourceModules} from '../src/native-source.mjs';
import {compileNativeDelta} from '../src/native-language.mjs';import {nativeGraphSchema} from '../src/native-program-codec.mjs';import {migrateNativeStore} from '../src/native-state.mjs';
const native=(path,source)=>({path,source});
const seed=compileNativeModules([native('base.gs','fn b(x:int)->int=x;')],{schema:nativeGraphSchema});
const mod=native('a.gs','fn a(x:int)->int=b(x)+2;');
const config={indexCheckpointMinRecords:1,indexCheckpointMaxRatio:1};
function space(t){const d=mkdtempSync(path.join(tmpdir(),'gs-owned-release-'));t.after(()=>rmSync(d,{recursive:true,force:true}));return n=>path.join(d,n);}
function init(dir){const s=openNativeProgramJournal(dir,config);s.initialize(seed.program,{moduleLayout:seed.moduleLayout});return s;}
function prepare(s,modules){const h=s.head();return {h,...admitNativeSourceModules(s.moduleLayout(h.revision),h.program,modules)};}
function publish(s,c,receipt){return s.commitOwnedPublication(c.h.revision,c.program,receipt,{moduleLayout:c.moduleLayout,expectedRoot:c.h.root});}
const acceptance={handoffId:'a'.repeat(64),programStatus:'proven',behaviorStatus:'preserved'};
test('opt-in reader epoch atomically records program, ownership and unchanged nested acceptance; ordinary journals unaffected',t=>{
 const dirs=space(t),s=init(dirs('store'));t.after(()=>s.close());
 const fresh=s.ownershipPublicationStatus();assert.equal(fresh.firstRevision,null);
 const c=prepare(s,[mod]);
 assert.throws(()=>s.commitOwnedPublication(0,c.program,acceptance,{moduleLayout:c.moduleLayout,expectedRoot:'0'.repeat(64)}),/expected root/);
 assert.throws(()=>publish(s,c,{programStatus:'nonsense'}),/receipt/);
 assert.deepEqual(s.ownershipPublicationStatus(),fresh);
 const ok=publish(s,c,acceptance);assert.equal(ok.revision,1);
 const raw=s.revisionReceipt(1);assert.equal(raw.schema,'gs-code/native-ownership-publication-v1');
 assert.deepEqual(raw.acceptance,acceptance);assert.deepEqual(s.revisionAcceptanceReceipt(1),acceptance);
 assert.equal(s.handoffReceipts(acceptance.handoffId).items[0].revision,1);
 assert.deepEqual(s.moduleLayout(0),seed.moduleLayout);assert.deepEqual(s.moduleLayout(1),c.moduleLayout);
 assert.equal(s.ownershipPublicationStatus().firstRevision,1);
 const second=s.commit(1,compileNativeDelta(s.head().program,'a=x+4;'));
 assert.equal(second.revision,2);assert.equal(s.ownershipPublicationStatus().firstRevision,1);s.compact();
 const cold=openNativeProgramJournal(dirs('store'),config);t.after(()=>cold.close());assert.deepEqual(cold.revisionReceipt(1),raw);
 assert.equal(cold.ownershipPublicationStatus().firstRevision,1);assert.equal(cold.moduleLayoutRevision(2),1);
 assert.equal(cold.handoffReceipts(acceptance.handoffId).items[0].programStatus,'proven');
});
test('migration must preserve capability marker and nested proof; cannot drop ownership, replay on another root, alter result or publish nested markers',t=>{
 const p=space(t),s=init(p('src'));t.after(()=>s.close());const c=prepare(s,[mod]);publish(s,c,acceptance);
 const raw=s.revisionReceipt(1),alt=init(p('alt'));t.after(()=>alt.close());
 for(const receipt of [{...raw,expectedRoot:'0'.repeat(64)},{...raw,ownerLayoutHash:'1'.repeat(64)},{...raw,resultSemanticHash:'2'.repeat(64)},{...raw,acceptance:raw},{...raw,unknown:1}]){
   assert.throws(()=>alt.commit(0,c.program,receipt,{moduleLayout:c.moduleLayout}),/publication envelope/);
 }
 assert.throws(()=>alt.commit(0,c.program,raw),/publication envelope/);assert.equal(alt.stats().headRevision,0);
 assert.equal(migrateNativeStore(p('src'),p('copy')).migratedRevisions,2);
 const dest=openNativeProgramJournal(p('copy'));t.after(()=>dest.close());
 assert.deepEqual(dest.revisionReceipt(1),raw);assert.deepEqual(dest.moduleLayout(1),c.moduleLayout);assert.deepEqual(dest.ownershipPublicationStatus(),s.ownershipPublicationStatus());
 assert.equal(migrateNativeStore(p('src'),p('copy')).reusedRevisions,2);
});
test('active goals cannot be skipped by a capability-only commit; nested original goal proof state survives reopen',async t=>{
 const {nativeTaskId}=await import('../src/native-agent-memory.mjs'),{hashObject}=await import('../src/snapshot.mjs');
 const p=space(t),s=init(p('store'));t.after(()=>s.close());const base=s.head(),goalsHash=hashObject(['maintain b']),taskId=nativeTaskId(0,base.program.semanticHash,goalsHash);
 const active={taskId,baselineRevision:0,baseline:base.program.semanticHash,goalsHash,functions:['b'],fingerprint:hashObject('b')};
 const lifecycle=(p,r,changes={})=>({schema:'gs-code/native-goal-lifecycle-v1',parentRevision:r-1,candidate:p.semanticHash,activate:[],retire:[],rechecked:[],...changes});
 s.commit(0,base.program,lifecycle(base.program,1,{activate:[active]}));const c=prepare(s,[mod]);
 assert.throws(()=>publish(s,c,undefined),/active goals require/);assert.equal(s.stats().headRevision,1);
 const wrapped=lifecycle(c.program,2,{acceptance:{...acceptance,taskId,baselineRevision:0,baseline:base.program.semanticHash,goalsHash,taskStatus:'proven'}});
 publish(s,c,wrapped);s.compact();const cold=openNativeProgramJournal(p('store'),config);t.after(()=>cold.close());
 assert.deepEqual(cold.revisionAcceptanceReceipt(2),wrapped);assert.equal(cold.ownershipPublicationStatus().firstRevision,2);
 assert.equal(cold.taskReceipts(taskId).items[0].revision,2);assert.equal(cold.handoffReceipts(acceptance.handoffId).items[0].taskStatus,'proven');
 assert.deepEqual(cold.activeGoals(),s.activeGoals());
});

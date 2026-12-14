import test from "node:test";
import assert from "node:assert/strict";
import {mkdtempSync,rmSync,readdirSync,statSync,readFileSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {randomBytes} from "node:crypto";
import {openEvolutionStore,writeEvolutionCatalog} from "../src/evolution.mjs";
import {openNativeJournal,NativeJournalConflict} from "../src/native-journal.mjs";
import {hashObject} from "../src/snapshot.mjs";

function workspace(t){
  const dir=mkdtempSync(join(tmpdir(),"gs-retention-"));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  return dir;
}
const program="fn f(x:int)->int=x;";
const goal=(store,component,objective,rationale,supersedes=[])=>store.recordIntent({component,program,category:"goal",
  functionName:"f",objective,rationale,supersedes}).record;
const review=(store,target,state,reason="Reconsidered on new evidence")=>store.reviewKnowledge({target,state,reason});
const physicalFiles=dir=>readdirSync(join(dir,"commits")).filter(n=>/^\d{16}\.json$/.test(n));
const journalIdentity=hashObject(["gs-code/evolution-journal-v1"]);
const openJournal=dir=>openNativeJournal(dir,{kind:"evolution",identity:journalIdentity,initial:{schema:"gs-code/evolution-bundle-v1"},
  retainedPrefixSchema:"gs-code/evolution-retention-v1",objectPages:true});
function lastHead(journal){
  let head=journal.latestCheckpoint()?.head??journal.genesis;
  for(let entry=journal.next(head);entry;entry=journal.next(head))head=journal.cursor(entry);
  return head;
}

test("physical retention erases obsolete content, preserves live identities and never reopens stale CAS slots",async t=>{
  const dir=workspace(t),local=join(dir,"local"),store=openEvolutionStore(local),stale=openEvolutionStore(local);
  const a=goal(store,"old","Earlier direction","A useful historical intent");
  const marker="obsolete-opinion-"+randomBytes(512*1024).toString("hex");
  const b=goal(store,"next","Discard this direction",marker,[a.id]);
  const keep=goal(store,"keep","Preserve a different objective","Useful");
  const bundle=store.exportBundle(b.id);
  const catalog=join(dir,"catalog");writeEvolutionCatalog(catalog,bundle);
  assert.equal(stale.intentContext({component:"next",program}).items[0].id,b.id);
  const raw=openJournal(local),oldHead=lastHead(raw);
  review(store,b.id,"discarded","The premise was wrong");
  const plan=store.retainKnowledge();
  assert.equal(plan.status,"planned");assert.equal(plan.discarded,1);assert.equal(plan.removed,2);
  assert.equal(store.get(b.id).body.rationale,marker);
  const result=store.retainKnowledge({apply:true});
  assert.equal(result.status,"reclaimed");assert.equal(result.discarded,1);assert.equal(result.forgotten,1);
  assert.ok(result.before.allocatedBytes-result.after.allocatedBytes>512*1024,JSON.stringify(result));
  t.diagnostic(JSON.stringify({allocatedBefore:result.before.allocatedBytes,allocatedAfter:result.after.allocatedBytes,freed:result.before.allocatedBytes-result.after.allocatedBytes}));
  assert.throws(()=>store.get(b.id),/forgotten record/);
  assert.throws(()=>stale.get(b.id),/forgotten record/);
  assert.equal(stale.get(keep.id).id,keep.id);
  assert.equal(stale.intentContext({component:"old",program}).total,0,"deleting a successor must not reselect an obsolete goal");
  assert.equal(stale.intentContext({component:"old",program,includeHistory:true}).items[0].selection,"superseded");
  assert.equal(stale.intentContext({component:"next",program,includeHistory:true,includeInactive:true}).total,0);
  const sentinel=statSync(join(local,"commits",".retired-prefix"));
  for(const name of physicalFiles(local)){
    const revision=Number(name.slice(0,-5));
    if(revision>0&&revision<result.retired.anchor){
      assert.equal(statSync(join(local,"commits",name)).ino,sentinel.ino);
      assert.ok(!readFileSync(join(local,"commits",name),"utf8").includes("obsolete-opinion-"));
    }
  }
  assert.throws(()=>raw.append(oldHead,{schema:"gs-code/evolution-bundle-v1",records:[]}),NativeJournalConflict);
  const reopened=openEvolutionStore(local);
  assert.equal(reopened.get(keep.id).id,keep.id);
  assert.equal(reopened.intentContext({component:"old",program}).total,0);
  assert.equal((await reopened.importBundle(bundle)).inserted,0);
  const synchronized=await reopened.sync({peer:catalog});
  assert.equal(synchronized.inserted,0);
  assert.throws(()=>reopened.get(b.id),/forgotten record/);
  const live=goal(stale,"new","New active direction","Independent");
  assert.equal(reopened.get(live.id).id,live.id);
  assert.equal(reopened.retainKnowledge({apply:true}).status,"unchanged");
  const recall=await reopened.importBundle(bundle,{recall:[b.id]});
  assert.equal(recall.inserted,1);
  assert.equal(store.get(b.id).body.rationale,marker);
  assert.equal(stale.intentContext({component:"next",program}).items[0].id,b.id);
  review(stale,b.id,"discarded","Reconsidered again");
  const again=reopened.retainKnowledge({apply:true});
  assert.equal(again.status,"reclaimed");
  assert.equal(openEvolutionStore(local).get(live.id).id,live.id);
  assert.throws(()=>openEvolutionStore(local).get(b.id),/forgotten record/);
});

test("reclaim computes dependency closure and invalidates warmed proof and rewrite projections",async t=>{
  const dir=workspace(t),store=openEvolutionStore(dir),peer=openEvolutionStore(dir);
  const baseline="fn f(x:int,y:int)->int=x*x-y*y;",candidate="fn f(x:int,y:int)->int=(x-y)*(x+y);";
  const saved=await store.contribute({proposal:{area:"compiler",problem:"Difference of squares",hypothesis:"Factor"},baseline,candidate});
  assert.equal(saved.status,"positive");
  assert.equal(peer.optimizationRules().count,1);
  const intent=store.recordIntent({component:"test",program:baseline,category:"decision",functionName:"f",
    objective:"Consider the factorization",rationale:"An attributed decision",evidence:[{kind:"evidence",id:saved.evidence}]}).record;
  const bundle=store.exportBundle(intent.id);
  review(store,saved.evidence,"discarded");
  assert.deepEqual(store.retainKnowledge().referencedDiscarded,[saved.evidence]);
  assert.equal(store.retainKnowledge({apply:true}).status,"unchanged");
  assert.equal(peer.optimizationRules(),undefined);
  review(store,intent.id,"discarded");
  const result=store.retainKnowledge({apply:true});
  assert.equal(result.discarded,2);assert.deepEqual(result.referencedDiscarded,[]);
  assert.equal(peer.optimizationRules(),undefined);
  assert.equal(peer.find({kind:"evidence"}).total,0);
  assert.equal(peer.agenda({limit:32}).items.find(r=>r.experiment===saved.experiment).action,"reassess-evidence");
  const explicit=await peer.verify(saved.experiment,{fresh:true});
  assert.equal(explicit.record.id,saved.evidence);assert.equal(explicit.disposition,"forgotten");
  assert.equal(explicit.inserted,0);
  assert.equal(peer.find({kind:"evidence"}).total,0);
  const restored=await peer.importBundle(bundle,{recall:[saved.evidence]});
  assert.equal(restored.inserted,1);
  assert.equal(store.optimizationRules().count,1);
  assert.throws(()=>store.get(intent.id),/forgotten record/);
});

test("compacted snapshot retains paged reads, independent peer additions, and goal restoration",async t=>{
  const dir=workspace(t),store=openEvolutionStore(dir),peer=openEvolutionStore(dir);
  const original=goal(store,"original","Old goal","Earlier");
  const successor=goal(store,"successor","New goal","Later",[original.id]);
  review(store,successor.id,"discarded");
  const bundle={schema:"gs-code/evolution-bundle-v1",records:[]};
  // Import enough records in one batch to exercise the same canonical
  // object-page representation used for compacted native program journals.
  const source=join(dir,"fixture"),fixture=openEvolutionStore(source);
  const live=[];
  for(let i=0;i<140;i++){
    const item=goal(fixture,"live-"+i,"Retain "+i,"Repeated useful rationale "+i);
    live.push(item.id);
    for(const r of fixture.exportBundle(item.id).records)if(!bundle.records.some(k=>k.id===r.id))bundle.records.push(r);
  }
  await store.importBundle(bundle);
  const retained=store.retainKnowledge({apply:true});
  assert.equal(retained.discarded,1);
  const slot=join(dir,"commits",String(retained.retired.anchor).padStart(16,"0")+".json");
  assert.equal(readFileSync(slot).subarray(0,8).toString(),"GSJOBJ01");
  for(const id of [live[0],live[67],live.at(-1)])assert.equal(peer.get(id).id,id);
  assert.equal(peer.intentContext({component:"original",program}).total,0);
  review(peer,original.id,"active","Select the old goal explicitly");
  assert.equal(store.intentContext({component:"original",program}).items[0].id,original.id);
  assert.equal(openEvolutionStore(dir).intentContext({component:"original",program}).items[0].id,original.id);
});

test("a committed replacement recovers before checkpoint publication and can finish interrupted retirement",t=>{
  const dir=workspace(t),store=openEvolutionStore(dir);
  const a=goal(store,"a","Keep","Useful");
  const b=goal(store,"b","Remove","False");
  review(store,b.id,"discarded");
  const raw=openJournal(dir),head=lastHead(raw);
  // Crash boundary: publication succeeded but no recovery anchor or
  // prefix reclamation has happened yet.
  const records=store.exportBundle(a.id).records;
  const snapshot={schema:"gs-code/evolution-retention-v1",records,forgotten:[{id:b.id,kind:"intent"}],suppressed:[]};
  raw.append(head,snapshot);
  const reopened=openEvolutionStore(dir);
  assert.equal(reopened.get(a.id).id,a.id);
  assert.throws(()=>reopened.get(b.id),/forgotten record/);
  assert.equal(reopened.retainKnowledge({apply:true}).status,"reclaimed");
  assert.equal(openEvolutionStore(dir).get(a.id).id,a.id);
  assert.throws(()=>raw.append(head,{schema:"gs-code/evolution-bundle-v1",records:[]}),NativeJournalConflict);
});

test("explicit recall invalidates peer coverage without restoring unrelated discarded content",async t=>{
  const dir=workspace(t),store=openEvolutionStore(join(dir,"local")),remote=openEvolutionStore(join(dir,"remote"));
  const old=goal(remote,"old","Obsolete objective","Historical rationale");
  const bundle=remote.exportBundle(old.id);
  await store.importBundle(bundle);
  review(store,old.id,"discarded");
  store.retainKnowledge({apply:true});
  const successor=goal(remote,"new","A revised objective","A new attributed rationale",[old.id]);
  const independent=goal(remote,"independent","Independent objective","Useful");
  const catalog=join(dir,"catalog");
  writeEvolutionCatalog(catalog,remote.exportBundle(successor.id));
  writeEvolutionCatalog(catalog,remote.exportBundle(independent.id));
  const first=await store.sync({peer:catalog});
  assert.equal(first.skippedForgotten,1);
  assert.equal(store.get(independent.id).id,independent.id);
  assert.throws(()=>store.get(old.id),/forgotten record/);
  assert.throws(()=>store.get(successor.id),/unknown record/);
  await store.importBundle(bundle,{recall:[old.id]});
  const second=await store.sync({peer:catalog});
  assert.equal(second.inserted,1);
  assert.equal(store.get(successor.id).id,successor.id);
  assert.equal(store.intentContext({component:"old",program}).total,0);
});

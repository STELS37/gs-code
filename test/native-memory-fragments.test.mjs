import test from "node:test";
import assert from "node:assert/strict";
import {mkdtempSync,rmSync,readFileSync,writeFileSync,readdirSync} from "node:fs";
import {tmpdir} from "node:os";
import path from "node:path";
import {execFile} from "node:child_process";
import {promisify} from "node:util";
import {compileNative} from "../src/native-language.mjs";
import {compileNativeTask,restoreNativeTask} from "../src/native-proof.mjs";
import {openNativeJournal} from "../src/native-journal.mjs";
import {openNativeAgentMemory,nativeTaskId,createNativeMemoryPostings} from "../src/native-program-journal.mjs";
import {openNativeStore,migrateNativeStore} from "../src/native-state.mjs";
import {createNativeEditSession,nativeEditDelta} from "../src/native-edit-session.mjs";
import {hashObject} from "../src/snapshot.mjs";
import {createNativeMemoryFragments,createMemoryReplayCache} from "../src/native-program-journal.mjs";
import {createNativeResourcePool} from "../src/native-resources.mjs";

const exec=promisify(execFile);
const source="fn f(x:int)->int ensures result >= x = x+1; fn g(x:int)->int ensures result >= x = x+2;";
const program=compileNative(source);
const identity=hashObject("native-memory-fragments-test");
const opts={projectIdentity:identity,revisionHash:()=>program.semanticHash};
const task=(revision,goals,base=program)=>{
  const t=compileNativeTask(base,goals);
  return {kind:"task",id:nativeTaskId(revision,t.baseline,t.goalsHash),revision,baseline:t.baseline,goalsHash:t.goalsHash,goals:t.goals};
};
const common=["f=before.result+1","g=before.result+2"];
const file=(dir,n)=>path.join(dir,"commits",String(n).padStart(16,"0")+".json");
const fixture=t=>{
  const dir=mkdtempSync(path.join(tmpdir(),"gs-memory-fragments-"));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));return dir;
};
const journalOptions={kind:"agent-memory",identity:hashObject(["gs-code/native-agent-memory-v1",identity])};

test("legacy definitions seed one-hop references across distinct task identities and historical revisions",t=>{
  const dir=fixture(t),legacy=openNativeJournal(dir,{...journalOptions,initial:{schema:"gs-code/native-agent-memory-v1"}});
  const a=task(0,common),b=task(1,common.slice().reverse()),c=task(2,[...common,"f=before.result+2"]);
  const initial=legacy.append(legacy.genesis,a);
  const memory=openNativeAgentMemory(dir,{...opts,autoCompact:false});
  try{
    assert.equal(memory.putTask(b),b.id);assert.equal(memory.putTask(c),c.id);
    assert.equal(memory.putTask(b),b.id);
    assert.deepEqual(memory.get(a.id),a);assert.deepEqual(memory.get(b.id),b);assert.deepEqual(memory.get(c.id),c);
    const encoded=JSON.parse(readFileSync(file(dir,2),"utf8")).payload;
    assert.equal(encoded[0],"gs-code/native-memory-fragments-v1");
    assert.deepEqual(encoded[1].goals,[[1,1],[1,0]]);
    assert.equal(encoded[2],hashObject(b));
    const saved=JSON.parse(readFileSync(file(dir,3),"utf8")).payload;
    assert.deepEqual(saved[1].goals.slice(0,2),[[1,0],[1,1]]);
    assert.equal(Array.isArray(saved[1].goals[2])?saved[1].goals[2][1].function:saved[1].goals[2].function,"f");
    assert.equal(memory.fragmentStats().uniqueFragments,3);
    assert.equal(memory.fragmentStats().references,4);
    assert.equal(memory.list({kind:"task",functionName:"f"}).total,3);
    assert.equal(legacy.read(1).recordHash,initial.recordHash);
  }finally{memory.close();}
  const reopened=openNativeAgentMemory(dir,{...opts,autoCompact:false});
  try{
    assert.deepEqual([...reopened.records()],[a,b,c]);
    const stats=reopened.fragmentStats();
    assert.equal(stats.lastReplay.sourceReads,0);
    assert.ok(stats.lastReplay.sourceCacheHits>=4);
    assert.ok(stats.encodedBytes<stats.logicalBytes);
  }finally{reopened.close();}
});

test("typed goal definitions and operations share bodies without merging task semantics or changing candidate identity",async t=>{
  const dir=fixture(t),project=path.join(dir,"project"),store=openNativeStore(project);
  store.initialize(program);
  const a=await createNativeEditSession({store});
  let one,two,firstTask,secondTask;
  try{
    firstTask=await a.defineTask({expectedRevision:0,goals:common});
    secondTask=await a.defineTask({expectedRevision:0,goals:common.slice().reverse()});
    assert.notEqual(firstTask.taskId,secondTask.taskId);
    const targets=["f","g"].map(name=>({function:name,section:"body",path:[1]}));
    const operations=[];
    for(const [i,target] of targets.entries()){
      const node=await a.inspect({expectedRevision:0,target});
      operations.push({kind:"replace-expression",target,expectedNode:node.nodeHash,expression:{op:"literal",value:(i+1)*2}});
    }
    one=await a.preview({expectedRevision:0,taskId:firstTask.taskId,operations});
    two=await a.preview({expectedRevision:0,taskId:secondTask.taskId,operations});
    assert.notEqual(one.handoffId,two.handoffId);
    assert.equal(one.semanticHash,two.semanticHash);
    assert.equal(one.taskGoals.status,"proven");assert.equal(two.taskGoals.status,"proven");
    const s=await a.storage({});
    assert.equal(s.agentFragments.uniqueFragments,4);
    assert.equal(s.agentFragments.references,4);
    assert.equal(s.agentFragments.referencedRecords,2);
  }finally{await a.close();}
  const b=await createNativeEditSession({store:openNativeStore(project)});
  try{
    const result=await b.compose({handoffIds:[one.handoffId,two.handoffId],goalChanges:{activate:[firstTask.taskId]}});
    assert.equal(result.status,"composed",JSON.stringify(result));
    assert.equal(result.revision,1);
    assert.ok(result.taskGoals.every(g=>g.status==="proven"));
    assert.equal((await b.activeGoals({})).items[0].taskId,firstTask.taskId);
    assert.equal((await b.memory({state:"integrated"})).total,2);
  }finally{await b.close();}
  const destination=path.join(dir,"destination");
  migrateNativeStore(project,destination);
  const original=openNativeStore(project),migrated=openNativeStore(destination);
  try{
    assert.deepEqual([...original.agentMemory().records()],[...migrated.agentMemory().records()]);
    assert.deepEqual(original.activeGoals(),migrated.activeGoals());
    assert.deepEqual(original.revisionReceipt(1),migrated.revisionReceipt(1));
  }finally{original.close();migrated.close();}
});

test("a changed reference is rejected even if the physical journal record checksum is recomputed",t=>{
  const dir=fixture(t),memory=openNativeAgentMemory(dir,{...opts,autoCompact:false});
  try{memory.putTask(task(0,common));memory.putTask(task(1,common));}finally{memory.close();}
  const name=file(dir,2),entry=JSON.parse(readFileSync(name,"utf8"));
  assert.equal(entry.payload[0],"gs-code/native-memory-fragments-v1");
  const {recordHash,...body}=entry;
  body.payload[1].goals[0]=[1,1];
  writeFileSync(name,JSON.stringify({...body,recordHash:hashObject(body)}));
  const broken=openNativeAgentMemory(dir,{...opts,autoCompact:false});
  try{
    assert.throws(()=>broken.list(),/logical record fingerprint mismatch/);
    assert.throws(()=>broken.list(),/requires reopening/);
  }finally{broken.close();}
});

test("references are bounded to prior inline objects and small unique records remain plain",()=>{
  const fragments=createNativeMemoryFragments();
  const simple={kind:"task",goals:[{function:"f"}]};
  assert.equal(fragments.encode(simple),simple);
  fragments.observe(simple,simple,1);
  assert.equal(fragments.encode(simple),simple);
  const logical=task(0,common),read=n=>({revision:n,payload:logical});
  const payload=["gs-code/native-memory-fragments-v1",{...logical,goals:[[2,0],[1,1]]},hashObject(logical)];
  assert.throws(()=>fragments.decode(payload,2,read),/invalid backward/);
  payload[1].goals[0]=[1,999];
  assert.throws(()=>fragments.decode(payload,2,read),/inline fragment/);
  payload[1].goals[0]=[1,0];
  assert.throws(()=>fragments.decode(payload,2,n=>({revision:n,payload:["gs-code/native-memory-fragments-v1",{...logical,goals:[[0,0],logical.goals[1]]},hashObject(logical)]})),/inline fragment/);
  fragments.close();
  const cache=createMemoryReplayCache(100);
  const a={text:"x".repeat(40)},b={text:"y".repeat(40)};
  cache.remember(1,a);cache.remember(2,b);
  assert.ok(cache.stats().cacheBytes<=100);
  let reads=0;
  const load=n=>{reads++;return {revision:n,payload:a};};
  cache.load(1,load);cache.load(1,load);
  assert.equal(reads,1);assert.equal(cache.stats().sourceCacheHits,1);
});

test("independent writers coalesce shared fragments under journal CAS and replay compact records",async t=>{
  const dir=fixture(t),memory=openNativeAgentMemory(dir,{...opts,autoCompact:false});
  try{memory.putTask(task(0,common));}finally{memory.close();}
  const module=new URL("../src/native-agent-memory.mjs",import.meta.url).href;
  const code="import {openNativeAgentMemory} from "+JSON.stringify(module)+";\n"+`
const [dir,projectIdentity,baseline,raw]=process.argv.slice(1);
const memory=openNativeAgentMemory(dir,{projectIdentity,revisionHash:()=>baseline,autoCompact:false});
try{console.log(memory.putTask(JSON.parse(raw)));}finally{memory.close();}
`;
  const tasks=Array.from({length:6},(_,i)=>task(i+1,common));
  const results=await Promise.all(tasks.map(record=>exec(process.execPath,["--input-type=module","-e",code,dir,identity,program.semanticHash,JSON.stringify(record)])));
  assert.deepEqual(results.map(r=>r.stdout.trim()),tasks.map(r=>r.id));
  const reopened=openNativeAgentMemory(dir,{...opts,autoCompact:false});
  try{
    assert.equal(reopened.list({kind:"task"}).total,7);
    const stats=reopened.fragmentStats();
    assert.equal(stats.uniqueFragments,2);assert.equal(stats.references,12);
    assert.equal(stats.lastReplay.sourceReads,0);assert.equal(stats.lastReplay.sourceCacheHits,12);
    for(const record of tasks){
      assert.deepEqual(reopened.get(record.id),record);
      assert.equal(restoreNativeTask(program,record.goals,record.goalsHash).goalsHash,record.goalsHash);
    }
  }finally{reopened.close();}
});

test("verified index checkpoint restores a packed prefix and replays only subsequent records",t=>{
  const dir=fixture(t),config={...opts,indexCheckpointMinRecords:32};
  let memory=openNativeAgentMemory(dir,config);
  const records=Array.from({length:128},(_,i)=>task(i,common));
  try{for(const record of records.slice(0,64))memory.putTask(record);}finally{memory.close();}
  memory=openNativeAgentMemory(dir,config);
  let expected;
  try{
    expected=memory.list({kind:"task",limit:128});
    assert.equal(expected.total,64);
    const stats=memory.fragmentStats();
    assert.equal(stats.indexRecovery.status,"created",JSON.stringify(stats));
    assert.equal(stats.lastReplay.records,64);
    assert.equal(memory.storage().indexCheckpoint.files,1);
  }finally{memory.close();}
  memory=openNativeAgentMemory(dir,config);
  try{
    assert.deepEqual(memory.list({kind:"task",limit:128}),expected);
    const stats=memory.fragmentStats();
    assert.equal(stats.indexRecovery.status,"reused");
    assert.equal(stats.lastReplay.restoredRecords,64);assert.equal(stats.lastReplay.records,0);
    for(const record of records.slice(64,71))assert.equal(memory.putTask(record),record.id);
    assert.deepEqual(memory.get(records[70].id),records[70]);
  }finally{memory.close();}
  memory=openNativeAgentMemory(dir,config);
  try{
    assert.equal(memory.list().total,71);
    assert.equal(memory.fragmentStats().lastReplay.restoredRecords,64);
    assert.equal(memory.fragmentStats().lastReplay.records,7);
    for(const record of records.slice(71))memory.putTask(record);
  }finally{memory.close();}
  memory=openNativeAgentMemory(dir,config);
  try{
    assert.equal(memory.list().total,128);
    assert.equal(memory.fragmentStats().indexRecovery.status,"created");
    assert.equal(memory.fragmentStats().indexRecovery.revision,128);
    assert.equal(memory.fragmentStats().lastReplay.records,64);
    assert.equal(memory.storage().indexCheckpoint.files,1);
    assert.deepEqual([...memory.records()],records);
  }finally{memory.close();}
  memory=openNativeAgentMemory(dir,config);
  try{
    assert.equal(memory.list().total,128);
    assert.equal(memory.fragmentStats().lastReplay.restoredRecords,128);
    assert.equal(memory.fragmentStats().lastReplay.records,0);
    // Exported objects may be mutated by their consumer. Such changes
    // must not contaminate the bounded shared source cache of the iterator.
    const it=memory.records(),first=it.next().value;
    first.goals[0].function="changed-by-caller";
    assert.deepEqual(it.next().value,records[1]);
    it.return();
    assert.deepEqual(memory.get(records[0].id),records[0]);
  }finally{memory.close();}
});

test("a damaged optional checkpoint falls back to the complete authoritative journal",t=>{
  const dir=fixture(t),config={...opts,indexCheckpointMinRecords:32};
  let memory=openNativeAgentMemory(dir,config);
  try{for(let i=0;i<64;i++)memory.putTask(task(i,common));}finally{memory.close();}
  memory=openNativeAgentMemory(dir,config);
  try{
    assert.equal(memory.list().total,64);
    assert.equal(memory.fragmentStats().indexRecovery.status,"created");
  }finally{memory.close();}
  writeFileSync(path.join(dir,"checkpoints","0000000000000064.json"),"broken-cache");
  memory=openNativeAgentMemory(dir,config);
  try{
    assert.equal(memory.list().total,64);
    const stats=memory.fragmentStats();
    assert.equal(stats.indexRecovery.status,"rejected");
    assert.equal(stats.lastReplay.records,64);
    assert.deepEqual(memory.get(task(63,common).id),task(63,common));
  }finally{memory.close();}
});

test("physical representation change invalidates only the optional checkpoint, while source corruption still fails replay",t=>{
  const dir=fixture(t),config={...opts,indexCheckpointMinRecords:32,autoCompact:false};
  let memory=openNativeAgentMemory(dir,config);
  try{for(let i=0;i<64;i++)memory.putTask(task(i,common));}finally{memory.close();}
  memory=openNativeAgentMemory(dir,config);
  try{
    assert.equal(memory.list().total,64);assert.equal(memory.fragmentStats().indexRecovery.status,"created");
  }finally{memory.close();}
  memory=openNativeAgentMemory(dir,{...config,autoCompact:true});
  try{
    assert.equal(memory.list().total,64);
    assert.equal(memory.fragmentStats().indexRecovery.status,"rejected");
    assert.match(memory.fragmentStats().indexRecovery.reason,/source digest mismatch/);
    assert.equal(memory.fragmentStats().lastReplay.records,64);
    for(let i=64;i<96;i++)memory.putTask(task(i,common));
  }finally{memory.close();}
  memory=openNativeAgentMemory(dir,{...config,autoCompact:true});
  try{
    assert.equal(memory.list().total,96);assert.equal(memory.fragmentStats().indexRecovery.status,"created");
  }finally{memory.close();}
  const anchor=path.join(dir,"commits",".pack-0000000000000001.bin"),raw=readFileSync(anchor);
  raw.writeBigUInt64LE(1n,24); // corrupt only the first frame index, not the checkpoint head
  writeFileSync(anchor,raw);
  memory=openNativeAgentMemory(dir,{...config,autoCompact:true});
  try{assert.throws(()=>memory.list(),/Invalid native journal pack index/);}finally{memory.close();}
});

test("concurrent cold readers publish one compatible index checkpoint and an uneconomic cache is skipped",async t=>{
  const dir=fixture(t),config={...opts,indexCheckpointMinRecords:32};
  let memory=openNativeAgentMemory(dir,config);
  try{for(let i=0;i<64;i++)memory.putTask(task(i,common));}finally{memory.close();}
  const module=new URL("../src/native-agent-memory.mjs",import.meta.url).href;
  const code="import {openNativeAgentMemory} from "+JSON.stringify(module)+";\n"+`
const [dir,projectIdentity,baseline]=process.argv.slice(1);
const m=openNativeAgentMemory(dir,{projectIdentity,revisionHash:()=>baseline,indexCheckpointMinRecords:32});
try{console.log(JSON.stringify({total:m.list().total,status:m.fragmentStats().indexRecovery.status}));}finally{m.close();}
`;
  const results=await Promise.all(Array.from({length:3},()=>exec(process.execPath,["--input-type=module","-e",code,dir,identity,program.semanticHash])));
  for(const r of results){
    const value=JSON.parse(r.stdout);assert.equal(value.total,64);
    assert.ok(["created","reused"].includes(value.status),JSON.stringify(value));
  }
  memory=openNativeAgentMemory(dir,config);
  try{
    assert.equal(memory.list().total,64);assert.equal(memory.storage().indexCheckpoint.files,1);
    assert.equal(memory.fragmentStats().lastReplay.records,0);
  }finally{memory.close();}
  const small=fixture(t),uneconomic={...config,indexCheckpointMaxRatio:0.001};
  memory=openNativeAgentMemory(small,uneconomic);
  try{for(let i=0;i<32;i++)memory.putTask(task(i,common));}finally{memory.close();}
  memory=openNativeAgentMemory(small,uneconomic);
  try{
    assert.equal(memory.list().total,32);
    assert.equal(memory.fragmentStats().indexRecovery.status,"not-beneficial");
    assert.equal(memory.storage().indexCheckpoint.files,0);
  }finally{memory.close();}
});

test("sealed memory index survives packing a previously incomplete tail",t=>{
  const dir=fixture(t),config={...opts,indexCheckpointMinRecords:32};
  const records=Array.from({length:96},(_,i)=>task(i,common));
  let memory=openNativeAgentMemory(dir,config);
  try{for(const record of records.slice(0,71))memory.putTask(record);}finally{memory.close();}
  memory=openNativeAgentMemory(dir,config);
  try{
    assert.equal(memory.list().total,71);
    assert.equal(memory.fragmentStats().indexRecovery.revision,64);
    assert.equal(memory.fragmentStats().indexRecovery.status,"created");
  }finally{memory.close();}
  memory=openNativeAgentMemory(dir,config);
  try{
    assert.equal(memory.list().total,71);
    assert.equal(memory.fragmentStats().indexRecovery.status,"reused");
    assert.equal(memory.fragmentStats().lastReplay.records,7);
    for(const record of records.slice(71))memory.putTask(record);
  }finally{memory.close();}
  memory=openNativeAgentMemory(dir,config);
  try{
    assert.equal(memory.list().total,96);
    const stats=memory.fragmentStats();
    assert.equal(stats.lastReplay.restoredRecords,64);
    assert.equal(stats.lastReplay.records,32);
    assert.equal(stats.indexRecovery.status,"created");
    assert.equal(stats.indexRecovery.revision,96);
    assert.deepEqual([...memory.records()],records);
    assert.equal(memory.storage().indexCheckpoint.files,1);
  }finally{memory.close();}
});

test("retention re-interns live fragments whose first owner was forgotten, and pages the replacement generation",t=>{
  const dir=fixture(t),base=compileNative('fn f()->text=""; fn g()->int=0;');
  const textFor=n=>Array.from({length:256},(_,i)=>hashObject(["retention-text",n,i])).join("");
  const sharedText=textFor(0),source=(text,n)=>"fn f()->text="+JSON.stringify(text)+"; fn g()->int="+n+";";
  let revision=0;const forgotten=new Map(),changes=[];
  const config={projectIdentity:identity,revisionHash:()=>base.semanticHash,indexCheckpointMinRecords:32,indexCheckpointMaxRatio:1,
    handoffSnapshot:()=>({revision,state:id=>forgotten.has(id)?{state:"forgotten",forgottenRevision:forgotten.get(id)}:{state:"pending"},
      changesSince:after=>changes.filter(item=>item.revision>after).map(item=>item.id)})};
  let writer=openNativeAgentMemory(dir,config),reader;
  const ids=[],discarded=[];
  function add(text,n){
    const candidate=compileNative(source(text,n));
    return writer.putHandoff({revision:0,baseline:base.semanticHash,candidate:candidate.semanticHash,operations:nativeEditDelta(base,candidate)});
  }
  function forget(ids){
    revision++;
    for(const id of ids){forgotten.set(id,revision);changes.push({id,revision});}
  }
  try{
    const owner=add(sharedText,0);
    for(let n=1;n<=140;n++)ids.push(add(sharedText,n));
    for(let n=1;n<=32;n++)discarded.push(add(textFor(n),0));
    const t=task(0,["g=before.result+1"],base);
    writer.putTask(t);
    assert.ok(writer.fragmentStats().references>100);
    const selected=[ids[0],ids[65],ids.at(-1),t.id],expected=selected.map(id=>writer.get(id));
    reader=openNativeAgentMemory(dir,config);
    assert.equal(reader.list({state:"pending",limit:0}).total,173);
    assert.equal(reader.storage().indexCheckpoint.files,1);
    forget([owner,...discarded]);
    assert.equal(reader.list({state:"pending",limit:0}).total,140);
    assert.equal(reader.get(owner),undefined);
    const plan=writer.reclaim({apply:false});
    assert.equal(plan.removed,33);assert.equal(plan.retained,141);
    const result=writer.reclaim();
    assert.equal(result.status,"reclaimed");assert.equal(result.removed,33);assert.equal(result.retained,141);
    assert.deepEqual(result.adoption,{records:141,reconstructed:141,replayed:0});
    assert.equal(result.streaming.records,141);assert.equal(result.streaming.pages,3);
    assert.ok(result.streaming.peakPageRecords<=128);
    assert.ok(result.after.storedBytes<result.before.storedBytes/2,JSON.stringify(result));
    assert.ok(result.after.allocatedBytes<result.before.allocatedBytes/2,JSON.stringify(result));
    assert.ok(readFileSync(file(dir,result.memoryRevision)).subarray(0,8).equals(Buffer.from("GSJOBJ01")));
    assert.equal(reader.list({state:"pending",limit:0}).total,140);
    for(let i=0;i<selected.length;i++)assert.deepEqual(reader.get(selected[i]),expected[i]);
    assert.equal(reader.get(owner),undefined);
    assert.equal(reader.fragmentStats().records,141);
    assert.equal(reader.storage().retention.records,141);
    assert.equal(readdirSync(path.join(dir,"checkpoints")).length,0);
    // A stale index must not let an earlier author recreate a forgotten
    // identity. New suffix records can still reference the retained prefix.
    assert.throws(()=>writer.putHandoff({revision:0,baseline:base.semanticHash,
      candidate:compileNative(source(sharedText,0)).semanticHash,
      operations:nativeEditDelta(base,compileNative(source(sharedText,0)))}),/forgotten handoff/);
    const late=add(sharedText,141),lateRecord=writer.get(late);
    assert.deepEqual(reader.get(late),lateRecord);
    forget([ids[0],ids[65]]);
    const again=reader.reclaim();
    assert.equal(again.removed,2);assert.equal(again.retained,140);
    assert.equal(writer.get(ids[0]),undefined);
    assert.deepEqual(writer.get(late),lateRecord);
    assert.deepEqual(writer.get(ids.at(-1)),expected[2]);
    assert.equal(writer.list({state:"pending",limit:0}).total,139);
    // The suffix crosses at least one ordinary pack boundary after the
    // replacement; the retained base itself must remain separately readable.
    for(let n=142;n<=180;n++)add(sharedText,n);
    assert.equal(writer.list({state:"pending",limit:0}).total,178);
    writer.compact();reader.close();reader=undefined;writer.close();
    writer=openNativeAgentMemory(dir,config);
    assert.equal(writer.list({state:"pending",limit:0}).total,178);
    assert.deepEqual(writer.get(late),lateRecord);
    assert.deepEqual(writer.get(t.id),t);
    assert.equal(writer.get(owner),undefined);
  }finally{reader?.close();writer.close();}
});

test("recovery finishes forgotten-body retention interrupted before or after its durable anchor",t=>{
  const dir=fixture(t),schema="gs-code/native-agent-memory-retained-v1";
  const forgotten=new Set(),config={...opts,autoCompact:false,handoffSnapshot:()=>({revision:forgotten.size,state:id=>
    forgotten.has(id)?{state:"forgotten",forgottenRevision:1}:{state:"pending"}})};
  let a=openNativeAgentMemory(dir,config),b;
  try{
    const id=a.putHandoff({revision:0,baseline:program.semanticHash,candidate:hashObject("discarded"),operations:[]});
    const kept=task(0,common);a.putTask(kept);
    b=openNativeAgentMemory(dir,config);
    assert.equal(b.list().total,2);
    forgotten.add(id);
    // Simulate an interruption after the replacement commit but before
    // checkpoint publication or any obsolete-prefix replacement.
    const j=openNativeJournal(dir,{...journalOptions,retainedPrefixSchema:schema,separateRetention:true});
    let cursor=j.genesis;for(let entry=j.next(cursor);entry;entry=j.next(cursor))cursor=j.cursor(entry);
    const snapshot=j.append(cursor,{schema,records:[kept]});
    assert.ok(j.read(1));assert.equal(j.checkpointRevision(),0);
    assert.deepEqual(b.get(kept.id),kept);assert.equal(b.get(id),undefined);
    const more=task(1,common);b.putTask(more);
    // Simulate a second interruption after the anchor is durable but
    // before the obsolete slots have been replaced.
    j.checkpoint(j.cursor(snapshot),{schema,snapshot:snapshot.recordHash});
    assert.ok(j.read(1));
    const resumed=a.reclaim();
    assert.equal(resumed.status,"reclaimed");assert.equal(resumed.removed,0);
    assert.equal(j.read(1),undefined);assert.equal(j.read(2),undefined);
    assert.deepEqual(a.get(more.id),more);assert.deepEqual(b.get(kept.id),kept);
    a.close();a=openNativeAgentMemory(dir,config);
    assert.deepEqual([...a.records()],[kept,more]);
    assert.equal(a.reclaim().status,"unchanged");
  }finally{a.close();b?.close();}
});

test("independent processes append live semantic records while forgotten fragments are reclaimed",async t=>{
  const dir=fixture(t),forgotten=[],live=[];
  let memory=openNativeAgentMemory(dir,opts);
  try{
    for(let n=0;n<64;n++){
      const id=memory.putHandoff({revision:0,baseline:program.semanticHash,candidate:hashObject(["concurrent retention",n]),
        operations:[{kind:"replace-expression",target:{function:"f",section:"body",path:[]},
          expectedNode:hashObject("old body"),expression:{op:"literal",type:"int",value:String(n)}}]});
      (n<48?forgotten:live).push(id);
    }
  }finally{memory.close();}
  const module=new URL("../src/native-agent-memory.mjs",import.meta.url).href;
  const code=[
    "import {openNativeAgentMemory} from "+JSON.stringify(module)+";",
    "const [dir,projectIdentity,baseline,raw,action,records]=process.argv.slice(1);",
    "const forgotten=new Set(JSON.parse(raw)),memory=openNativeAgentMemory(dir,{projectIdentity,revisionHash:()=>baseline,",
    "handoffSnapshot:()=>({revision:1,state:id=>forgotten.has(id)?{state:'forgotten',forgottenRevision:1}:{state:'pending'}})});",
    "try{if(action==='reclaim')console.log(JSON.stringify(memory.reclaim()));",
    "else console.log(JSON.stringify(JSON.parse(records).map(record=>memory.putTask(record))));}finally{memory.close();}"
  ].join("\n");
  const groups=[Array.from({length:16},(_,i)=>task(i+1,common)),Array.from({length:16},(_,i)=>task(i+17,common))];
  const args=[dir,identity,program.semanticHash,JSON.stringify(forgotten)];
  const [retained,...written]=await Promise.all([
    exec(process.execPath,["--input-type=module","-e",code,...args,"reclaim","[]"]),
    ...groups.map(group=>exec(process.execPath,["--input-type=module","-e",code,...args,"append",JSON.stringify(group)]))
  ]);
  assert.ok(["reclaimed","unchanged"].includes(JSON.parse(retained.stdout).status));
  assert.deepEqual(written.map(result=>JSON.parse(result.stdout)),groups.map(group=>group.map(record=>record.id)));
  const marked=new Set(forgotten),config={...opts,handoffSnapshot:()=>({revision:1,state:id=>
    marked.has(id)?{state:"forgotten",forgottenRevision:1}:{state:"pending"}})};
  memory=openNativeAgentMemory(dir,config);
  try{
    memory.reclaim();memory.compact();
    assert.equal(memory.list({state:"pending",limit:0}).total,live.length);
    assert.equal(memory.list({kind:"task",limit:0}).total,32);
    assert.equal(memory.list({limit:0}).total,48);
    for(const id of live)assert.equal(memory.get(id).id,id);
    for(const id of forgotten)assert.equal(memory.get(id),undefined);
    for(const record of groups.flat())assert.deepEqual(memory.get(record.id),record);
    const anchor=memory.storage().retention.revision;
    for(let n=1;n<anchor;n++)
      assert.equal(JSON.parse(readFileSync(file(dir,n),"utf8")).schema,"gs-code/native-retired-slot-v1");
  }finally{memory.close();}
});

test("a handoff append racing a forgotten task is logically removed and its body is reclaimable",t=>{
  const dir=fixture(t),definition=task(0,common);
  let armed=false,calls=0,forgotten=false;
  const config={...opts,autoCompact:false,handoffSnapshot:()=>{
    if(armed&&++calls===2)forgotten=true;
    const taskState=id=>id===definition.id&&forgotten?{state:"forgotten",forgottenRevision:1}:{state:"available"};
    return {revision:forgotten?1:0,taskState,state:(id,taskId)=>taskState(taskId).state==="forgotten"?
      {state:"forgotten",forgottenRevision:1}:{state:"pending"},changesSince:()=>[],
      changedTasksSince:after=>forgotten&&after<1?[definition.id]:[]};
  }};
  let memory=openNativeAgentMemory(dir,config),reader;
  try{
    memory.putTask(definition);
    reader=openNativeAgentMemory(dir,config);
    assert.equal(reader.list({state:"pending",limit:0}).total,0);
    armed=true;
    assert.throws(()=>memory.putHandoff({revision:0,baseline:program.semanticHash,candidate:hashObject("late handoff"),
      taskId:definition.id,operations:[]}),error=>error.code==="GS_NATIVE_FORGOTTEN_HANDOFF");
    assert.equal(forgotten,true);
    assert.equal(reader.list({state:"pending",limit:0}).total,0);
    assert.equal(reader.list({kind:"task",limit:0}).total,0);
    assert.equal(memory.get(definition.id),undefined);
    assert.equal(memory.reclaim({apply:false}).removed,2);
    const retained=reader.reclaim();
    assert.equal(retained.removed,2);assert.equal(retained.removedTasks,1);assert.equal(retained.retained,0);
    assert.throws(()=>memory.putTask(definition),error=>error.code==="GS_NATIVE_FORGOTTEN_TASK");
    assert.throws(()=>memory.putHandoff({revision:0,baseline:program.semanticHash,candidate:hashObject("later handoff"),
      taskId:definition.id,operations:[]}),error=>error.code==="GS_NATIVE_FORGOTTEN_HANDOFF");
    assert.deepEqual([...memory.records()],[]);
    reader.close();reader=undefined;memory.close();memory=openNativeAgentMemory(dir,config);
    assert.equal(memory.list().total,0);assert.equal(memory.reclaim().status,"unchanged");
  }finally{reader?.close();memory.close();}
});

test("read-only catalogs stay dormant, restore a verified prefix on first authoring and release again",t=>{
  const dir=fixture(t),config={...opts,indexCheckpointMinRecords:32},records=Array.from({length:72},(_,i)=>task(i,common));
  let memory=openNativeAgentMemory(dir,config),writer;
  try{
    for(const record of records.slice(0,64))memory.putTask(record);
    memory.close();memory=openNativeAgentMemory(dir,config);
    assert.equal(memory.list().total,64);
    assert.equal(memory.fragmentStats().indexRecovery.status,"created");
    assert.equal(memory.catalogResidency().resident,false);
    memory.close();memory=openNativeAgentMemory(dir,config);
    writer=openNativeAgentMemory(dir,config);
    for(const record of records.slice(64,71))writer.putTask(record);
    assert.equal(memory.list().total,71);
    const cold=memory.catalogResidency();
    assert.equal(cold.resident,false);assert.equal(cold.locations,0);assert.equal(cold.allocatedBytes,0);
    assert.equal(cold.builds,0);
    assert.deepEqual(memory.get(records[70].id),records[70]);
    assert.equal(memory.catalogResidency().resident,false);
    assert.equal(memory.putTask(records[71]),records[71].id);
    const hot=memory.catalogResidency();
    assert.equal(hot.resident,true);assert.equal(hot.records,72);
    assert.equal(hot.restoredRecords,64);assert.equal(hot.replayedRecords,7);
    assert.ok(hot.locations>0&&hot.allocatedBytes>0);
    const exact=memory.fragmentStats();
    assert.equal(memory.releaseCatalog(),true);assert.equal(memory.catalogResidency().resident,false);
    assert.equal(memory.fragmentStats().uniqueFragments,exact.uniqueFragments);
    assert.deepEqual(memory.fragmentStats().expressions,exact.expressions);
    assert.equal(memory.catalogResidency().resident,false);
    assert.deepEqual([...memory.records()],records);
    assert.equal(memory.catalogResidency().resident,false);
  }finally{writer?.close();memory.close();}
});

test("the shared resource budget evicts and restores durable authoring catalogs without deleting intent",t=>{
  const dir=fixture(t),pool=createNativeResourcePool({maxBytes:16*1024*1024}),
    config={...opts,resources:pool,indexCheckpoints:false},memory=openNativeAgentMemory(dir,config);
  const records=Array.from({length:12},(_,i)=>task(i,common));
  try{
    for(const record of records.slice(0,10))assert.equal(memory.putTask(record),record.id);
    const warm=memory.catalogResidency();assert.equal(warm.resident,true);
    assert.equal(pool.stats().kinds["memory-fragments"].estimatedBytes,warm.allocatedBytes);
    pool.setBudget(0);
    const cold=memory.catalogResidency();
    assert.equal(cold.resident,false);assert.equal(cold.evictions,1);assert.equal(cold.locations,0);
    assert.equal(memory.list().total,10);assert.deepEqual(memory.get(records[3].id),records[3]);
    assert.equal(memory.putTask(records[10]),records[10].id);
    assert.equal(memory.catalogResidency().resident,false);
    assert.equal(memory.list().total,11);
    pool.setBudget(16*1024*1024);
    assert.equal(memory.putTask(records[11]),records[11].id);
    assert.equal(memory.catalogResidency().resident,true);
    assert.deepEqual([...memory.records()],records);
  }finally{memory.close();}
  assert.equal(pool.stats().kinds["memory-fragments"],undefined);
});

test("shared memory checkpoint supports lazy writers, old readers and exact prefix replacement",t=>{
  const dir=fixture(t),config={...opts,indexCheckpointMinRecords:16,indexCheckpointMaxRatio:8,sharedIndexMinObjects:1},
    records=Array.from({length:129},(_,i)=>task(i,["f=before.result+"+(i+1),"g=before.result+2"]));
  let memory=openNativeAgentMemory(dir,config),reader;
  try{
    for(const record of records.slice(0,64))memory.putTask(record);
    memory.close();memory=openNativeAgentMemory(dir,config);
    assert.equal(memory.list().total,64);
    assert.equal(memory.fragmentStats().indexRecovery.status,"created");
    assert.equal(memory.storage().indexCheckpoint.attachments,1);
    const initial=memory.fragmentStats().indexRecovery.construction;
    assert.equal(initial.streamed,true);assert.equal(initial.mergedObjects,0);
    assert.equal(initial.sortedObjects,initial.objects);
    const files=()=>readdirSync(path.join(dir,"checkpoints")).filter(name=>name.startsWith(".index-"));
    assert.equal(files().length,1);const first=files()[0];
    memory.close();memory=openNativeAgentMemory(dir,config);
    assert.equal(memory.list().total,64);
    assert.equal(memory.catalogResidency().resident,false);
    assert.deepEqual(memory.get(records[63].id),records[63]);
    assert.equal(memory.putTask(records[64]),records[64].id);
    let stats=memory.catalogResidency();
    assert.equal(stats.resident,true);assert.equal(stats.restoredRecords,64);assert.equal(stats.replayedRecords,0);
    const prefix=memory.selectionStorage().prefixComparison;
    assert.equal(prefix.comparedRows,0);assert.equal(prefix.reusedRows,64);
    assert.ok(prefix.reusedPages>0);
    assert.ok(stats.sharedLocations>64&&stats.localLocations<stats.sharedLocations,JSON.stringify(stats));
    assert.ok(stats.sharedReads>0);
    reader=openNativeAgentMemory(dir,config);reader.putTask(records[65]);
    for(const record of records.slice(66,128))memory.putTask(record);
    memory.close();memory=openNativeAgentMemory(dir,config);
    assert.equal(memory.list().total,128);
    assert.equal(memory.fragmentStats().indexRecovery.status,"created");
    assert.equal(files().length,1);assert.notEqual(files()[0],first);
    const next=memory.fragmentStats().indexRecovery.construction;
    assert.equal(next.streamed,true);assert.equal(next.mergedObjects,initial.objects);
    assert.equal(next.sortedObjects,next.objects-next.mergedObjects);
    const replacement=memory.selectionStorage().prefixComparison;
    assert.equal(replacement.reusedRows,64);assert.equal(replacement.comparedRows,64);
    // This writer still owns an open file descriptor into the previous
    // immutable generation and can safely replay and append after unlink.
    assert.equal(reader.putTask(records[128]),records[128].id);
    assert.deepEqual(reader.get(records[128].id),records[128]);
    assert.deepEqual([...memory.records()],records);
    reader.close();reader=undefined;
    memory.close();
    const fileName=path.join(dir,"checkpoints",files()[0]),raw=readFileSync(fileName);
    raw[raw.length-1]^=1;writeFileSync(fileName,raw);
    memory=openNativeAgentMemory(dir,config);
    assert.equal(memory.list().total,129);
    assert.equal(memory.fragmentStats().indexRecovery.status,"rejected");
    assert.deepEqual([...memory.records()],records);
  }finally{reader?.close();memory.close();}
});

test("retention releases obsolete shared catalog attachments with their retired source prefix",t=>{
  const dir=fixture(t),forgotten=new Set(),config={...opts,indexCheckpointMinRecords:16,indexCheckpointMaxRatio:8,
    sharedIndexMinObjects:1,sharedSelectionMinRecords:1,authenticatedSourceMinBytes:1,handoffSnapshot:()=>({revision:forgotten.size,
      taskState:id=>forgotten.has(id)?{state:"forgotten",forgottenRevision:1}:{state:"available"},
      state:()=>({state:"pending"})})};
  const records=Array.from({length:64},(_,i)=>task(i,common));
  let memory=openNativeAgentMemory(dir,config),reader;
  try{
    for(const record of records)memory.putTask(record);
    memory.close();memory=openNativeAgentMemory(dir,config);
    assert.equal(memory.list().total,64);assert.equal(memory.storage().indexCheckpoint.attachments,1);
    const files=()=>readdirSync(path.join(dir,"checkpoints")).filter(name=>name.startsWith(".index-"));
    const first=files()[0];
    reader=openNativeAgentMemory(dir,config);
    const extra=task(64,["f=before.result+3"]);reader.putTask(extra);
    forgotten.add(records[0].id);
    const result=memory.reclaim();
    assert.equal(result.status,"reclaimed");assert.equal(result.removed,1);
    assert.equal(memory.storage().indexCheckpoint.attachments,1);
    assert.equal(files().length,1);assert.notEqual(files()[0],first);
    assert.equal(memory.fragmentStats().indexRecovery.revision,result.memoryRevision);
    assert.equal(memory.fragmentStats().indexRecovery.sourceFiles,1);
    assert.equal(memory.get(records[0].id),undefined);
    assert.deepEqual(reader.get(extra.id),extra);
    assert.equal(reader.list().total,64);
    assert.deepEqual([...reader.records()],[...records.slice(1),extra]);
    memory.close();memory=openNativeAgentMemory(dir,config);
    assert.equal(memory.list().total,64);
    const cold=memory.fragmentStats();
    assert.equal(cold.indexRecovery.status,"reused");
    assert.equal(cold.lastReplay.records,0);assert.equal(cold.lastReplay.restoredRecords,64);
    assert.equal(cold.catalogResidency.resident,false);
    const next=task(65,["f=before.result+4"]);memory.putTask(next);
    const hot=memory.catalogResidency();
    assert.equal(hot.restoredRecords,64);assert.equal(hot.replayedRecords,0);
    assert.ok(hot.sharedLocations>0);
    assert.deepEqual([...memory.records()],[...records.slice(1),extra,next]);
    forgotten.add(records[1].id);
    const nextRetention=memory.reclaim();
    assert.equal(nextRetention.removed,1);
    assert.equal(files().length,1);
    assert.equal(memory.fragmentStats().indexRecovery.sourceFiles,1);
    memory.close();memory=openNativeAgentMemory(dir,config);
    assert.equal(memory.list().total,64);
    assert.equal(memory.fragmentStats().indexRecovery.status,"reused");
    assert.equal(memory.fragmentStats().lastReplay.records,0);
    assert.equal(memory.get(records[1].id),undefined);
    assert.deepEqual([...memory.records()],[...records.slice(2),extra,next]);
  }finally{reader?.close();memory.close();}
});

test("semantic posting lists preserve singleton, ordered and wide exact record coordinates",()=>{
  const postings=createNativeMemoryPostings();
  assert.equal(postings.get("absent").size,0);assert.equal(postings.get("absent").has(1),false);
  postings.append("single",7);postings.append("single",7);
  assert.deepEqual([...postings.get("single")],[7]);
  assert.equal(postings.stats().allocatedBytes,0);
  const expected=Array.from({length:10000},(_,i)=>i*3+1);
  for(const sequence of expected)postings.append("many",sequence);
  postings.append("many",expected.at(-1));
  assert.deepEqual([...postings.get("many")],expected);
  for(let i=1;i<1000;i++)assert.equal(postings.get("many").has(i),i%3===1);
  assert.throws(()=>postings.append("many",1),/posting order changed/);
  postings.append("wide",4294967295);postings.append("wide",4294967296);
  postings.append("wide",Number.MAX_SAFE_INTEGER);
  assert.deepEqual([...postings.get("wide")],[4294967295,4294967296,Number.MAX_SAFE_INTEGER]);
  assert.ok(postings.get("wide").has(Number.MAX_SAFE_INTEGER));
  assert.equal(postings.stats().entries,10004);assert.equal(postings.stats().singletons,1);
  assert.ok(postings.stats().allocatedBytes<10004*8);
  assert.equal(postings.stats().denseGroups,1);assert.equal(postings.stats().sparseGroups,1);
  postings.append("many",Number.MAX_SAFE_INTEGER);
  assert.deepEqual([...postings.get("many")],[...expected,Number.MAX_SAFE_INTEGER]);
  assert.equal(postings.stats().denseGroups,0);
  // Thousands of small groups share pages, without individual buffers.
  for(let i=0;i<3000;i++)for(let j=1;j<=4;j++)postings.append(i,4*i+j);
  assert.equal(postings.stats().smallGroups,3000);
  assert.deepEqual([...postings.get(2999)],[11997,11998,11999,12000]);
  postings.append(2999,12001);
  assert.deepEqual([...postings.get(2999)],[11997,11998,11999,12000,12001]);
  assert.equal(postings.stats().smallGroups,2999);
  postings.clear();assert.deepEqual(postings.stats(),{groups:0,entries:0,singletons:0,smallGroups:0,denseGroups:0,sparseGroups:0,allocatedBytes:0});
});

test("paged primary summaries preserve exact mixed selections and task dependencies across generations",t=>{
  const dir=fixture(t),retired=new Set(),config={...opts,indexCheckpointMinRecords:16,indexCheckpointMaxRatio:16,
    sharedIndexMinObjects:1,sharedSelectionMinRecords:1,handoffSnapshot:()=>({revision:retired.size,
      state:id=>({state:retired.has(id)?"retired":"pending"}),
      taskState:()=>({state:"available"})})};
  let memory=openNativeAgentMemory(dir,config);
  const tasks=[],handoffs=[];
  try{
    for(let i=0;i<96;i++){
      const record=task(i,["f=before.result+"+(i+1),...(i%2?["g=before.result+2"]:[])]);
      memory.putTask(record);tasks.push(record);
      const id=memory.putHandoff({revision:i,baseline:program.semanticHash,candidate:hashObject(["mixed",i]),
        taskId:record.id,operations:[]});
      handoffs.push(id);if(i%7===0)retired.add(id);
    }
    const expected=memory.list({limit:1000}),filtered=memory.list({kind:"task",functionName:"g",offset:4,limit:13}),
      pending=memory.list({kind:"handoff",state:"pending",offset:3,limit:17});
    memory.close();memory=openNativeAgentMemory(dir,config);
    assert.equal(memory.list().total,192);
    const primary=memory.selectionStorage().primary;
    assert.equal(primary.sharedRecords,192);assert.equal(primary.localRecords,0);
    assert.equal(primary.identities.sharedObjects,192);assert.equal(primary.identities.keyBytes,0);
    assert.ok(primary.sharedPages.cachedPages<=8);
    const selection=memory.selectionStorage();
    assert.equal(selection.sharedSelections.records,192);
    for(const domain of ["byRevision","byFunction","byGoal","byTask","byKind"]){
      assert.equal(selection.indexes[domain].sharedRecords,192);
      assert.equal(selection.indexes[domain].localEntries,0);
    }
    assert.equal(selection.indexes.byTask.entries,96);
    assert.equal(selection.indexes.byKind.entries,192);
    assert.equal(selection.indexes.byTask.sharedGroups,96);
    assert.equal(primary.sharedPages.pages,12); // default sixteen rows per page
    const missing=hashObject("missing primary identity"),beforeKindReads=memory.selectionStorage().primary.sharedPages.reads;
    assert.deepEqual(memory.missingTasks([tasks[0].id,handoffs[63],missing,tasks[95].id]),[handoffs[63],missing]);
    assert.deepEqual(memory.missingHandoffs([handoffs[0],tasks[63].id,missing,handoffs[95]]),[tasks[63].id,missing]);
    assert.equal(memory.selectionStorage().primary.sharedPages.reads,beforeKindReads);
    const order=Array.from({length:96},(_,i)=>(i*37)%96);
    assert.deepEqual([...memory.handoffTaskIds(order.map(i=>handoffs[i]))],order.map(i=>[handoffs[i],tasks[i].id]));
    assert.deepEqual([...memory.taskDependents(order.map(i=>tasks[i].id))],order.map(i=>[tasks[i].id,[handoffs[i]]]));
    assert.deepEqual(memory.list({limit:1000}),expected);
    assert.deepEqual(memory.list({kind:"task",functionName:"g",offset:4,limit:13}),filtered);
    assert.deepEqual(memory.list({kind:"handoff",state:"pending",offset:3,limit:17}),pending);
    for(const i of [0,33,63,95]){
      assert.deepEqual(memory.taskDependents([tasks[i].id]).get(tasks[i].id),[handoffs[i]]);
      assert.equal(memory.handoffTaskIds([handoffs[i]]).get(handoffs[i]),tasks[i].id);
      assert.equal(memory.get(handoffs[i]).taskId,tasks[i].id);
      assert.deepEqual(memory.get(tasks[i].id),tasks[i]);
    }
    const next=task(96,common);memory.putTask(next);
    const extended=memory.selectionStorage().primary;
    assert.equal(extended.sharedRecords,192);assert.equal(extended.localRecords,1);
    assert.equal(extended.identities.tailObjects,1);
    assert.deepEqual(memory.get(next.id),next);
    assert.equal(memory.list({kind:"task"}).total,97);
    assert.equal(memory.list({taskId:next.id}).total,1);
    assert.equal(memory.list({taskId:tasks[0].id}).total,2);
    const tail=memory.selectionStorage();
    assert.equal(tail.sharedSelections.records,192);
    assert.equal(tail.indexes.byKind.localEntries,1);
    assert.equal(tail.indexes.byTask.localEntries,0);
  }finally{memory.close();}
});

test("lifecycle exception selections count and filter shared ordinals without loading summary pages",t=>{
  const dir=fixture(t),states=new Map(),forgotten=new Set(),history=[];
  const config={...opts,indexCheckpointMinRecords:16,indexCheckpointMaxRatio:16,sharedIndexMinObjects:1,
    handoffSnapshot:()=>({revision:history.length,
      state:(id,taskId)=>forgotten.has(taskId)?{state:"forgotten"}:states.get(id)??{state:"pending"},
      taskState:id=>({state:forgotten.has(id)?"forgotten":"available"}),
      nonPendingHandoffs:()=>states.keys(),forgottenTaskIds:()=>forgotten.keys(),
      changesSince:after=>history.slice(after).filter(row=>row.handoff).map(row=>row.handoff),
      changedTasksSince:after=>history.slice(after).filter(row=>row.task).map(row=>row.task)})};
  let memory=openNativeAgentMemory(dir,config);const tasks=[],handoffs=[];
  try{
    for(let i=0;i<96;i++){
      const record=task(i,["f=before.result+"+(i+1),...(i%2?["g=before.result+2"]:[])]);
      memory.putTask(record);tasks.push(record);
      handoffs.push(memory.putHandoff({revision:i,baseline:program.semanticHash,candidate:hashObject(["exceptions",i]),
        taskId:record.id,operations:[]}));
    }
    states.set(handoffs[0],{state:"retired",retiredRevision:1});history.push({handoff:handoffs[0]});
    states.set(handoffs[70],{state:"integrated",acceptedRevision:2});history.push({handoff:handoffs[70]});
    forgotten.add(tasks[35].id);history.push({task:tasks[35].id});
    memory.close();memory=openNativeAgentMemory(dir,config);
    assert.equal(memory.list({limit:0}).total,190);
    assert.equal(memory.selectionStorage().lifecycle.exceptions,4);
    const reads=memory.selectionStorage().primary.sharedPages.reads;
    assert.equal(memory.list({kind:"task",functionName:"g",limit:0}).total,47);
    assert.equal(memory.list({kind:"handoff",state:"pending",limit:0}).total,93);
    assert.equal(memory.list({state:"retired",limit:0}).total,1);
    assert.equal(memory.list({state:"integrated",limit:0}).total,1);
    assert.equal(memory.selectionStorage().primary.sharedPages.reads,reads);
    const selected=memory.list({state:"retired",limit:1});
    assert.equal(selected.records[0].id,handoffs[0]);assert.equal(selected.records[0].retiredRevision,1);
    states.delete(handoffs[0]);history.push({handoff:handoffs[0]});
    assert.equal(memory.list({state:"pending",limit:0}).total,94);
    assert.equal(memory.selectionStorage().lifecycle.examined,1);
    const extra=task(96,common);memory.putTask(extra);
    const extraId=memory.putHandoff({revision:96,baseline:program.semanticHash,candidate:hashObject("new exception row"),
      taskId:extra.id,operations:[]});
    assert.equal(memory.list({state:"pending",limit:0}).total,95);
    states.set(extraId,{state:"retired",retiredRevision:5});history.push({handoff:extraId});
    assert.equal(memory.list({state:"pending",limit:0}).total,94);
    assert.equal(memory.list({state:"retired",limit:0}).total,1);
  }finally{memory.close();}
});

test("validated program history exposes a complete shared memory prefix without decoding any summary",t=>{
  const dir=fixture(t),tasks=[],handoffs=[];
  let epoch=0,baselineChecks=0,historyChecks=0;
  const config={...opts,indexCheckpointMinRecords:16,indexCheckpointMaxRatio:16,sharedIndexMinObjects:1,
    sharedSelectionMinRecords:1,authenticatedSourceMinBytes:1,
    revisionHash:()=>{baselineChecks++;return program.semanticHash;},
    programHistoryAt:revision=>{historyChecks++;return hashObject(["memory-history-test",epoch,revision]);}};
  let memory=openNativeAgentMemory(dir,config);
  try{
    for(let i=0;i<64;i++){
      const record=task(i,common);tasks.push(record);memory.putTask(record);
      handoffs.push(memory.putHandoff({revision:i,baseline:program.semanticHash,
        candidate:hashObject(["history-handoff",i]),taskId:record.id,operations:[]}));
    }
    memory.close();memory=openNativeAgentMemory(dir,config);
    assert.equal(memory.list({limit:0}).total,128);
    assert.equal(memory.fragmentStats().indexRecovery.status,"created");
    memory.close();baselineChecks=historyChecks=0;
    memory=openNativeAgentMemory(dir,config);
    assert.equal(memory.list({limit:0}).total,128);
    const cold=memory.selectionStorage();
    assert.equal(cold.summaryValidation.mode,"history-commitment");
    assert.equal(cold.summaryValidation.reusedRows,128);
    assert.equal(cold.summaryValidation.validatedRows,0);
    assert.equal(cold.summaryValidation.through,63);
    assert.equal(cold.primary.sharedRecords,128);
    assert.equal(cold.primary.sharedPages.openingDecodedRows,0);
    assert.equal(cold.primary.sharedPages.reads,0);
    assert.equal(baselineChecks,0);assert.equal(historyChecks,1);
    const order=Array.from({length:64},(_,i)=>(i*37)%64);
    assert.deepEqual([...memory.taskDependents(order.map(i=>tasks[i].id))],
      order.map(i=>[tasks[i].id,[handoffs[i]]]));
    assert.equal(memory.list({kind:"task",functionName:"g",limit:0}).total,64);
    assert.deepEqual(memory.get(tasks[63].id),tasks[63]);
    const extra=task(64,common);
    memory.putTask(extra);
    assert.equal(memory.list({taskId:extra.id,limit:0}).total,1);
    assert.equal(memory.selectionStorage().primary.localRecords,1);
    assert.ok(baselineChecks>0);
    memory.close();baselineChecks=historyChecks=0;epoch++;
    memory=openNativeAgentMemory(dir,config);
    // A different program chain cannot reuse the old semantic proof,
    // even if all of the current semantic baseline values happen to agree.
    assert.equal(memory.list({limit:0}).total,129);
    const recovery=memory.fragmentStats().indexRecovery;
    assert.equal(recovery.status,"rejected",JSON.stringify(recovery));
    assert.match(recovery.reason,/summary program history commitment mismatch/);
    assert.ok(baselineChecks>=129);
    assert.deepEqual(memory.get(tasks[0].id),tasks[0]);
    assert.deepEqual(memory.get(extra.id),extra);
  }finally{memory.close();}
});

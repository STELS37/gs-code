import test from "node:test";
import assert from "node:assert/strict";
import {mkdtempSync,rmSync,readFileSync,writeFileSync} from "node:fs";
import {tmpdir} from "node:os";
import path from "node:path";
import {execFile} from "node:child_process";
import {promisify} from "node:util";
import {compileNative} from "../src/native-language.mjs";
import {compileNativeTask,restoreNativeTask} from "../src/native-proof.mjs";
import {openNativeJournal} from "../src/native-journal.mjs";
import {openNativeAgentMemory,nativeTaskId} from "../src/native-agent-memory.mjs";
import {openNativeStore,migrateNativeStore} from "../src/native-store.mjs";
import {createNativeEditSession} from "../src/native-edit-session.mjs";
import {hashObject} from "../src/snapshot.mjs";
import {createNativeMemoryFragments,createMemoryReplayCache} from "../src/native-memory-fragments.mjs";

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

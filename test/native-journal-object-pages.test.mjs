import test from "node:test";
import assert from "node:assert/strict";
import {mkdtempSync,rmSync,readFileSync,writeFileSync,statSync,readdirSync} from "node:fs";
import {tmpdir} from "node:os";
import path from "node:path";
import {execFile} from "node:child_process";
import {promisify} from "node:util";
import {openNativeJournal,NativeJournalConflict} from "../src/native-journal.mjs";
import {readNativeJournalRecord} from "../src/native-journal-pack.mjs";
import {nativeObjectPageSize,nativeObjectRecordMagic} from "../src/native-journal-object-pages.mjs";
import {compileNative} from "../src/native-language.mjs";
import {compileNativeTask,restoreNativeTask} from "../src/native-proof.mjs";
import {exportNativeProgramGraph} from "../src/native-program-codec.mjs";
import {openNativeStore,migrateNativeStore} from "../src/native-store.mjs";
import {hashObject} from "../src/snapshot.mjs";

const options={kind:"program-objects",identity:hashObject("object-page-test"),objectPages:true};
const op=(name,...args)=>({op:name,args}),v=name=>({op:"var",name}),lit=value=>({op:"literal",value});
function constant(i,depth=24){
  const start=100000+i*(depth+1);
  let source=String(start),tree=lit(start);
  for(let n=1;n<=depth;n++){
    source="("+source+" + "+(start+n)+")";tree=op("add",tree,lit(start+n));
  }
  return {source,tree};
}
function largeProgram(count=80,depth=24){
  return compileNative(Array.from({length:count},(_,i)=>
    "fn f"+i+"(x:int)->int ensures result>=x = x+"+constant(i,depth).source+";").join("\n"));
}
const fixture=t=>{
  const dir=mkdtempSync(path.join(tmpdir(),"gs-object-pages-"));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));return dir;
};
const file=(dir,revision)=>path.join(dir,"commits",String(revision).padStart(16,"0")+".json");
const magic=(dir,n)=>readFileSync(file(dir,n)).subarray(0,8).toString();
const rawGoal=(i,depth)=>({function:"f"+i,ensures:[op("eq",v("after.result"),op("add",v("arg.x"),constant(i,depth).tree))]});
function task(memory,program,revision,i,depth=24){
  const definition=compileNativeTask(program,[rawGoal(i,depth)]);
  const id=memory.putTask({revision,baseline:program.semanticHash,goalsHash:definition.goalsHash,goals:definition.goals});
  return {id,definition};
}

test("large records retain exact logical identity and support direct ordinal pages inside sealed ranges",async t=>{
  const dir=fixture(t),graph=exportNativeProgramGraph(largeProgram(12));
  const {schema,...payload}=graph;
  const j=openNativeJournal(dir,{...options,initial:payload,autoCompact:false});
  const genesis=j.read(0);
  assert.equal(magic(dir,0),nativeObjectRecordMagic.toString());
  assert.deepEqual(genesis.payload,payload);
  for(const ordinal of [0,63,64,payload.objects.length-1]){
    const page=j.readObjectPage(0,ordinal,payload.objects.length);
    assert.equal(page.start,Math.floor(ordinal/nativeObjectPageSize)*nativeObjectPageSize);
    assert.deepEqual(page.objects[ordinal-page.start],payload.objects[ordinal]);
    assert.ok(page.objects.length<=nativeObjectPageSize);
  }
  assert.throws(()=>j.readObjectPage(0,0,payload.objects.length+1),/record header/);
  assert.throws(()=>j.readObjectPage(0,payload.objects.length,payload.objects.length),/ordinal/);
  let head=j.genesis,records=[genesis];
  for(let n=1;n<=32;n++){
    head=j.cursor(j.append(head,n===1||n===17?payload:{root:payload.root,semanticHash:payload.semanticHash,objects:[]}));
    records.push(j.read(n));
  }
  assert.equal(magic(dir,1),"GSJOBJ01");assert.equal(j.readObjectPage(2,0,0),null);
  // Different processes compact the same immutable sequence and race for
  // one successor. The physical layout must never change the CAS point.
  const module=new URL("../src/native-journal.mjs",import.meta.url).href;
  const code="import {openNativeJournal,NativeJournalConflict} from "+JSON.stringify(module)+";\n"+`
const [dir,identity,tag]=process.argv.slice(1);
const j=openNativeJournal(dir,{kind:"program-objects",identity,objectPages:true});
const head=j.cursor(j.read(32));j.compact(head);
let status;
try{j.append(head,{tag});status="accepted";}catch(error){if(!(error instanceof NativeJournalConflict))throw error;status="conflict";}
console.log(status);
`;
  const exec=promisify(execFile),results=await Promise.all(Array.from({length:3},(_,i)=>
    exec(process.execPath,["--input-type=module","-e",code,dir,options.identity,String(i)])));
  assert.deepEqual(results.map(r=>r.stdout.trim()).sort(),["accepted","conflict","conflict"]);
  assert.equal(magic(dir,1),"GSJPACK2");
  for(let n=1;n<=32;n++)assert.deepEqual(j.read(n),records[n]);
  assert.equal(j.read(33).previous,records[32].recordHash);
  assert.throws(()=>j.append(head,{stale:true}),NativeJournalConflict);
  for(const n of [1,17]){
    const page=j.readObjectPage(n,65,payload.objects.length);
    assert.deepEqual(page.objects[65-page.start],payload.objects[65]);
  }
  assert.equal(j.readObjectPage(18,0,0),null);
  const reopened=openNativeJournal(dir,{...options,objectPages:false});
  for(let n=0;n<=32;n++)assert.equal(reopened.read(n).recordHash,records[n].recordHash);
  assert.equal(reopened.storage().physicalFiles,3);
  assert.ok(!readdirSync(path.join(dir,"commits")).some(n=>n.startsWith(".stage-")));
});

test("a small historical task reads only the canonical object pages it needs",t=>{
  const dir=fixture(t),p=largeProgram(80),config={autoCompact:false,indexCheckpoints:false};
  let store=openNativeStore(dir,config);store.initialize(p);
  const saved=task(store.agentMemory(),p,0,40),original=store.agentMemory().get(saved.id);
  assert.equal(store.agentMemory().fragmentStats().expressions.programReferences,1);
  const raw=Buffer.byteLength(JSON.stringify(readNativeJournalRecord(file(dir,0),0).payload.objects));
  store.close();store=openNativeStore(dir,config);
  try{
    const memory=store.agentMemory();
    assert.deepEqual(memory.get(saved.id),original);
    assert.equal(restoreNativeTask(p,original.goals,original.goalsHash).goalsHash,saved.definition.goalsHash);
    const replay=memory.fragmentStats().lastReplay;
    assert.ok(replay.programPageReads>=1&&replay.programPageReads<=3,JSON.stringify(replay));
    assert.ok(replay.programPageHits>0);
    assert.equal(replay.programReads,undefined);
    assert.ok(replay.programPageRawBytes<raw/20,JSON.stringify({replay,raw}));
    assert.deepEqual(store.head().program,p);
    assert.equal(store.stats().headRevision,0);
  }finally{store.close();}
});

test("legacy genesis compacts in place without changing any program or task identity",t=>{
  const dir=fixture(t),p=largeProgram(40),config={autoCompact:false,indexCheckpoints:false};
  let store=openNativeStore(dir,{...config,objectPages:false});
  store.initialize(p);
  const saved=task(store.agentMemory(),p,0,19),original=store.agentMemory().get(saved.id);
  const previous=readNativeJournalRecord(file(dir,0),0);
  const rawSize=statSync(file(dir,0)).size;
  store.close();assert.notEqual(magic(dir,0),"GSJOBJ01");
  store=openNativeStore(dir,config);
  try{
    assert.deepEqual(store.agentMemory().get(saved.id),original);
    const legacy=store.agentMemory().fragmentStats().lastReplay;
    assert.equal(legacy.programReads,1);
    assert.equal(legacy.programPageReads,undefined);
    const result=store.compact();
    assert.ok(result.program.after.storedBytes<result.program.before.storedBytes);
    assert.equal(magic(dir,0),"GSJOBJ01");
    assert.equal(readNativeJournalRecord(file(dir,0),0).recordHash,previous.recordHash);
    assert.ok(statSync(file(dir,0)).size<rawSize);
  }finally{store.close();}
  store=openNativeStore(dir,config);
  try{
    const memory=store.agentMemory();assert.deepEqual(memory.get(saved.id),original);
    assert.ok(memory.fragmentStats().lastReplay.programPageReads>0);
    assert.deepEqual(store.head().program,p);
  }finally{store.close();}
});

test("recovered ordinal indexes locate objects in packed historical revisions across empty commits",t=>{
  const dir=fixture(t),project=path.join(dir,"source"),dest=path.join(dir,"migrated");
  const p=largeProgram(16,64),small=compileNative("fn f0(x:int)->int ensures result>=x = x;");
  const config={indexCheckpointMinRecords:32,indexCheckpointMaxRatio:2};
  let store=openNativeStore(project,config);
  store.initialize(small);store.commit(0,p);store.commit(1,small);
  for(let n=3;n<=64;n++)store.commit(n-1,small);
  assert.equal(magic(project,1),"GSJPACK2");
  store.close();store=openNativeStore(project,config);
  try{assert.equal(store.storage().programIndex.recovery.status,"created");}finally{store.close();}
  store=openNativeStore(project,config);
  let saved,original;
  try{
    const info=store.storage().programIndex;
    assert.equal(info.recovery.status,"reused");assert.equal(info.lastReplay.records,0);
    const memory=store.agentMemory();
    saved=task(memory,p,1,10,64);original=memory.get(saved.id);
    assert.equal(memory.fragmentStats().expressions.programReferences,1);
    assert.deepEqual(store.checkout(1).program,p);
    assert.deepEqual(store.head().program,small);
  }finally{store.close();}
  store=openNativeStore(project,config);
  try{
    const memory=store.agentMemory();assert.deepEqual(memory.get(saved.id),original);
    assert.ok(memory.fragmentStats().lastReplay.programPageReads>0);
    assert.equal(memory.fragmentStats().lastReplay.programReads,undefined);
    assert.equal(store.stats().headRevision,64);
  }finally{store.close();}
  migrateNativeStore(project,dest);
  store=openNativeStore(dest,config);
  try{assert.deepEqual(store.agentMemory().get(saved.id),original);assert.deepEqual(store.checkout(1).program,p);}
  finally{store.close();}
});

test("a misplaced or damaged object page cannot satisfy a canonical object reference",t=>{
  const dir=fixture(t),p=largeProgram(20),config={autoCompact:false,indexCheckpoints:false};
  let store=openNativeStore(dir,config);store.initialize(p);
  const saved=task(store.agentMemory(),p,0,10),original=store.agentMemory().get(saved.id);
  store.close();
  const record=readNativeJournalRecord(file(dir,0),0);
  const envelope=readNativeJournalRecord(file(path.join(dir,"agent-memory"),1),1).payload;
  const key=envelope[3].find(n=>typeof n[0]==="string")[0];
  const ordinal=record.payload.objects.findIndex(n=>n[0]===key),page=Math.floor(ordinal/nativeObjectPageSize);
  assert.ok(ordinal>=0&&page>0);
  const name=file(dir,0),bytes=readFileSync(name);
  store=openNativeStore(dir,config);
  try{
    const memory=store.agentMemory();assert.deepEqual(memory.get(saved.id),original);
    // A valid compressed page from a different ordinal range is not a
    // substitute for the requested content-addressed object.
    const misplaced=Buffer.from(bytes);misplaced.copy(misplaced,32+page*24,32,56);
    writeFileSync(name,misplaced);
    assert.throws(()=>memory.get(saved.id),/object page location mismatch/);
    const damaged=Buffer.from(bytes),offset=Number(bytes.readBigUInt64LE(32+page*24));
    damaged[offset]^=255;writeFileSync(name,damaged);
    assert.throws(()=>memory.get(saved.id),/page decompression failed/);
  }finally{writeFileSync(name,bytes);store.close();}
  store=openNativeStore(dir,config);
  try{assert.deepEqual(store.agentMemory().get(saved.id),original);}finally{store.close();}
});

test("streamed retained pages are the same logical journal record and remain compatible with legacy readers",t=>{
  const dir=fixture(t),schema="test/retained",config={kind:"agent-memory",identity:hashObject("streamed retained object test"),
    initial:{schema:"test/genesis"},objectPages:true,retainedPrefixSchema:schema,separateRetention:true};
  const j=openNativeJournal(dir,{...config,streamRetention:true}),records=Array.from({length:321},(_,i)=>({i,
    content:"\u0000😀".repeat(100)+String(i),nested:{z:[null,1],a:"[]"}})),payload={schema,links:[["x","y"]]};
  const written=j.appendRetainedRecords(j.genesis,payload,records.length,function*(load){
    for(let i=0;i<records.length;i++){
      // The first owner remains resolvable after several flushed pages.
      if(i>0)assert.deepEqual(load(1),records[0]);
      if(i>64)assert.deepEqual(load(i-63),records[i-64]);
      yield records[i];
    }
  });
  const legacy=readNativeJournalRecord(file(dir,1),1),{recordHash,...body}=legacy;
  assert.deepEqual(legacy.payload,{...payload,records});
  assert.equal(recordHash,hashObject(body));assert.equal(written.entry.recordHash,recordHash);
  assert.equal(written.entry.payload.records,undefined);
  assert.equal(written.metrics.records,321);assert.equal(written.metrics.pages,6);
  assert.ok(written.metrics.peakPageRecords<=128);
  assert.ok(written.metrics.stageReads>0);
  const old=openNativeJournal(dir,config);
  assert.deepEqual(old.read(1),legacy);
  assert.deepEqual(j.readObjectPage(1,300,records.length).objects,records.slice(256,320));
  const head=j.cursor(written.entry);
  assert.throws(()=>j.appendRetainedRecords(head,payload,2,function*(){yield records[0];}),/ended early|incomplete streamed/);
  assert.throws(()=>j.appendRetainedRecords(head,payload,1,function*(){yield records[0];yield records[1];}),/extra values|too many/);
  assert.equal(j.read(2),undefined);
  assert.ok(!readdirSync(path.join(dir,"commits")).some(n=>n.startsWith(".stage-")));
  j.retirePrefix(head);
  const reopened=openNativeJournal(dir,{...config,streamRetention:true}),anchor=reopened.takeRetentionAnchor();
  assert.equal(anchor.entry.recordHash,recordHash);assert.equal(anchor.entry.payload.records,undefined);
  assert.throws(()=>j.appendRetainedRecords(j.genesis,payload,1,function*(){yield records[0];}),NativeJournalConflict);
  // Cached transport metadata cannot be altered by a reader, and a
  // modified inode must be checked again even in an already open journal.
  const mutable=j.read(1);mutable.payload.links[0][1]="wrong";
  assert.deepEqual(j.read(1).payload.links,payload.links);
  const damaged=readFileSync(file(dir,1));damaged[damaged.length-2]^=1;writeFileSync(file(dir,1),damaged);
  assert.throws(()=>j.read(1),/decompression|fingerprint|length mismatch/);
  assert.throws(()=>openNativeJournal(dir,{...config,streamRetention:true}),/decompression|fingerprint|length mismatch/);
});

import test from "node:test";
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {mkdtempSync,rmSync,readFileSync,writeFileSync,renameSync,statSync,readdirSync,openSync,closeSync,writeSync,unlinkSync,utimesSync} from "node:fs";
import {tmpdir} from "node:os";
import path from "node:path";
import {execFile} from "node:child_process";
import {promisify} from "node:util";
import {performance} from "node:perf_hooks";
import {fileURLToPath} from "node:url";
import {Client} from "../src/zero-dep-mcp-client.mjs";
import {StdioClientTransport} from "../scripts/dev-js-tests/stdio-fixture.mjs";
import {openNativeJournal,NativeJournalConflict} from "../src/native-journal.mjs";
import {nativeJournalPackSize as size,createNativeJournalFingerprintCache} from "../src/native-journal-pack.mjs";
import {compileNative} from "../src/native-language.mjs";
import {openNativeStore,migrateNativeStore} from "../src/native-store.mjs";
import {createNativeEditSession} from "../src/native-edit-session.mjs";

const exec=promisify(execFile),entry=fileURLToPath(new URL("../src/mcp-stdio.mjs",import.meta.url));
const cli=fileURLToPath(new URL("../src/cli.mjs",import.meta.url));
const opts={kind:"packed-test",identity:"a".repeat(64)};
const fixture=t=>{
  const dir=mkdtempSync(path.join(tmpdir(),"gs-packed-journal-"));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));return dir;
};
const file=(dir,n)=>path.join(dir,"commits",String(n).padStart(16,"0")+".json");
const anchor=(dir,n)=>path.join(dir,"commits",".pack-"+String(n).padStart(16,"0")+".bin");
const ino=f=>statSync(f,{bigint:true}).ino;
function fill(j,count){
  const rows=[j.read(0)];let head=j.genesis;
  for(let i=1;i<=count;i++){
    head=j.append(head,{index:i,text:"semantic journal: repeated field \u03bb "+i,hash:"e".repeat(64)});
    rows.push(head);
  }
  return {rows,head};
}

test("sealed ranges retain every record, hash, cursor and checkpoint while sharing allocated storage",t=>{
  const dir=fixture(t),j=openNativeJournal(dir,{...opts,initial:{index:0}});
  const {rows,head}=fill(j,3*size+7);
  const before=j.storage(),started=performance.now(),packed=j.compact(head),elapsedMs=performance.now()-started;
  const after=j.storage();
  assert.equal(packed.packed,3);
  assert.equal(before.entries,3*size+8);assert.equal(after.entries,before.entries);
  assert.equal(after.physicalFiles,11);assert.equal(after.packAnchors,3);
  assert.ok(after.storedBytes<before.storedBytes);
  assert.ok(after.allocatedBytes<before.allocatedBytes);
  for(let i=0;i<rows.length;i++)assert.deepEqual(j.read(i),rows[i]);
  for(let start=1;start<=3*size;start+=size){
    assert.equal(ino(anchor(dir,start)),ino(file(dir,start)));
    for(let n=start;n<start+size;n++)assert.equal(ino(file(dir,n)),ino(anchor(dir,start)));
  }
  assert.equal(j.compact(head).alreadyPacked,3);
  assert.throws(()=>j.append(rows[1],{index:900}),NativeJournalConflict);
  assert.equal(j.checkpoint(head,{view:42}).revision,head.revision);
  assert.equal(j.latestCheckpoint().head.recordHash,head.recordHash);
  const next=j.append(head,{index:head.revision+1});
  assert.equal(next.previous,head.recordHash);
  const reopened=openNativeJournal(dir,opts);
  let cursor=reopened.genesis;
  for(let n=1;n<=next.revision;n++){
    const r=reopened.next(cursor);assert.equal(r.recordHash,n<rows.length?rows[n].recordHash:next.recordHash);
    cursor=reopened.cursor(r);
  }
  assert.equal(reopened.next(cursor),undefined);
  assert.equal(reopened.latestCheckpoint().payload.view,42);
  t.diagnostic(JSON.stringify({before,after,compactionMs:elapsedMs}));
});

test("automatic packing resumes an interrupted physical replacement without a history gap",t=>{
  const dir=fixture(t),j=openNativeJournal(dir,{...opts,initial:{index:0},autoCompact:true});
  const {rows,head}=fill(j,size);
  assert.equal(j.storage().physicalFiles,2);
  // Simulate a crash after anchor publication but before all slot renames.
  const temporary=path.join(dir,"old-representation");
  writeFileSync(temporary,JSON.stringify(rows[7]));
  renameSync(temporary,file(dir,7));
  assert.notEqual(ino(file(dir,7)),ino(anchor(dir,1)));
  const mixed=openNativeJournal(dir,opts);
  for(let i=0;i<rows.length;i++)assert.deepEqual(mixed.read(i),rows[i]);
  assert.equal(mixed.storage().physicalFiles,3);
  const recovered=openNativeJournal(dir,{...opts,autoCompact:true});
  assert.equal(recovered.storage().physicalFiles,2);
  assert.equal(ino(file(dir,7)),ino(anchor(dir,1)));
  assert.equal(recovered.read(size).recordHash,head.recordHash);
  assert.equal(readdirSync(path.join(dir,"commits")).filter(n=>n.startsWith(".stage")).length,0);
});

test("independent packers coalesce to one inode per range and stale append remains a CAS conflict",async t=>{
  const dir=fixture(t),j=openNativeJournal(dir,{...opts,initial:{index:0}});
  const {rows,head}=fill(j,2*size);
  const module=new URL("../src/native-journal.mjs",import.meta.url).href;
  const code="import {openNativeJournal,NativeJournalConflict} from "+JSON.stringify(module)+";\n"+`
const [dir,revision,value]=process.argv.slice(1);
const j=openNativeJournal(dir,{kind:"packed-test",identity:"a".repeat(64)});
const head=j.cursor(j.read(Number(revision)));
j.compact(head);
let status;
try{j.append(head,{value});status="accepted";}catch(e){if(!(e instanceof NativeJournalConflict))throw e;status="conflict";}
console.log(JSON.stringify({status}));`;
  const jobs=Array.from({length:3},(_,i)=>exec(process.execPath,["--input-type=module","-e",code,dir,String(head.revision),String(i)]));
  // The existing reader and cursor remain usable during physical changes.
  for(let n=rows.length-1;n>=0;n--)assert.equal(j.read(n).recordHash,rows[n].recordHash);
  const statuses=(await Promise.all(jobs)).map(r=>JSON.parse(r.stdout).status).sort();
  assert.deepEqual(statuses,["accepted","conflict","conflict"]);
  assert.throws(()=>j.append(head,{value:"stale"}),NativeJournalConflict);
  const reopened=openNativeJournal(dir,opts);
  assert.equal(reopened.storage().physicalFiles,4);
  assert.equal(reopened.storage().entries,2*size+2);
  for(let n=0;n<rows.length;n++)assert.equal(reopened.read(n).recordHash,rows[n].recordHash);
  assert.equal(reopened.read(2*size+1).previous,head.recordHash);
});

test("corrupted packed frames and missing committed slot names are not silently accepted",t=>{
  const dir=fixture(t),j=openNativeJournal(dir,{...opts,initial:{index:0},autoCompact:true});
  fill(j,size);
  const fileName=anchor(dir,1),original=readFileSync(fileName);
  const fd=openSync(fileName,"r+");
  try{
    const changed=Buffer.alloc(8);changed.writeBigUInt64LE(1n);
    writeSync(fd,changed,0,changed.length,24); // invalid first frame offset
  }finally{closeSync(fd);}
  assert.throws(()=>j.read(1),/Invalid native journal pack index/);
  writeFileSync(fileName,original);
  assert.equal(j.read(1).payload.index,1);
  renameSync(file(dir,7),path.join(dir,"removed-slot"));
  assert.throws(()=>openNativeJournal(dir,opts),/history gap/);
});

test("program and intent journals compact automatically; historical handoffs, receipts and goals survive migration",async t=>{
  const dir=fixture(t),project=path.join(dir,"project"),destination=path.join(dir,"migrated");
  const source="fn f(x:int) -> int ensures result >= 0 = 0; fn g(x:int) -> int ensures result >= 0 = 0;";
  const initial=openNativeStore(project);initial.initialize(compileNative(source));initial.close();
  const a=await createNativeEditSession({store:openNativeStore(project)});
  const b=await createNativeEditSession({store:openNativeStore(project)});
  let oldGoal,pending;
  try{
    oldGoal=await a.defineTask({expectedRevision:0,goals:["g=before.result"]});
    await a.updateGoals({expectedRevision:0,goalChanges:{activate:[oldGoal.taskId]}});
    const target={function:"g",section:"body",path:[]},node=await b.inspect({expectedRevision:0,target});
    const future=await b.defineTask({expectedRevision:0,goals:["g=before.result+7"]});
    pending=await b.preview({expectedRevision:0,taskId:future.taskId,operations:[
      {kind:"replace-expression",target,expectedNode:node.nodeHash,expression:{op:"literal",value:7}}]});
    assert.equal(pending.taskId,future.taskId);
    for(let i=1;i<=size;i++){
      const target={function:"f",section:"body",path:[]},node=await a.inspect({expectedRevision:i,target});
      const p=await a.preview({expectedRevision:i,goals:["f=before.result+1"],operations:[
        {kind:"replace-expression",target,expectedNode:node.nodeHash,expression:{op:"literal",value:i}}]});
      const integrated=await a.integrate({handoffId:p.handoffId});
      assert.equal(integrated.status,"merged");assert.equal(integrated.activeGoals.reused,1);
    }
    assert.equal((await b.activeGoals({})).items[0].taskId,oldGoal.taskId);
    const storage=await a.storage({});
    assert.equal(storage.program.packAnchors,1);
    assert.equal(storage.agentMemory.packAnchors,2);
    assert.ok(storage.agentMemory.physicalFiles<storage.agentMemory.entries);
  }finally{await Promise.all([a.close(),b.close()]);}
  const client=new Client({name:"packed-history-mcp",version:"1"});
  await client.connect(new StdioClientTransport({command:process.execPath,args:[entry,"--native-store",project]}));
  const call=async(name,args={})=>{
    const r=await client.callTool({name,arguments:args});assert.notEqual(r.isError,true,JSON.stringify(r));return r.structuredContent;
  };
  let accepted;
  try{
    const stats=await call("gs_native_storage");
    assert.equal(stats.revision,size+1);
    assert.equal((await call("gs_native_history",{expectedRevision:size+1,revision:0})).program.semanticHash,compileNative(source).semanticHash);
    accepted=await call("gs_native_integrate",{handoffId:pending.handoffId,
      goalChanges:{activate:[pending.taskId],retire:[oldGoal.taskId]}});
    assert.equal(accepted.status,"merged",JSON.stringify(accepted));
    assert.equal(accepted.revision,size+2);
    assert.equal((await call("gs_native_run",{expectedRevision:size+2,function:"g",arguments:{x:0}})).value,"7");
    const compact=await call("gs_native_storage",{compact:true});
    assert.equal(compact.program.alreadyPacked,1);
    assert.equal(compact.agentMemory.alreadyPacked,2);
  }finally{await client.close();}
  const from=openNativeStore(project,{autoCompact:false});
  try{
    const stats=JSON.parse((await exec(process.execPath,[cli,"native-store-storage",project])).stdout);
    assert.deepEqual(stats,from.storage());
    assert.equal(JSON.parse((await exec(process.execPath,[cli,"native-store-compact",project])).stdout).program.alreadyPacked,1);
    migrateNativeStore(project,destination);
    const to=openNativeStore(destination);
    try{
      for(let n=0;n<=size+2;n++){
        assert.deepEqual(to.checkout(n),from.checkout(n));
        assert.deepEqual(to.revisionReceipt(n),from.revisionReceipt(n));
      }
      assert.deepEqual([...to.agentMemory().records()],[...from.agentMemory().records()]);
      assert.deepEqual(to.activeGoals(),from.activeGoals());
      assert.equal(to.activeGoals().items[0].taskId,pending.taskId);
      assert.equal(to.handoffReceipts(pending.handoffId).items[0].revision,accepted.revision);
      assert.equal(to.storage().program.packAnchors,1);
      assert.equal(to.storage().agentMemory.packAnchors,2);
    }finally{to.close();}
  }finally{from.close();}
});

test("maintenance failure is observable but never rolls back an already durable commit",t=>{
  const dir=fixture(t),j=openNativeJournal(dir,{...opts,initial:{index:0},autoCompact:true});
  const {rows,head}=fill(j,size-1);
  // An invalid competing anchor is a controlled maintenance fault, not
  // a corrupted committed revision. The journal must not replace any slot.
  const bad=anchor(dir,1);
  writeFileSync(bad,"not a journal record");
  const accepted=j.append(head,{index:size});
  assert.equal(accepted.revision,size);
  assert.ok(j.storage().compactionError);
  for(let n=0;n<rows.length;n++)assert.equal(j.read(n).recordHash,rows[n].recordHash);
  assert.equal(j.read(size).recordHash,accepted.recordHash);
  renameSync(bad,path.join(dir,"rejected-anchor"));
  const next=j.append(accepted,{index:size+1});
  assert.equal(next.previous,accepted.recordHash);
  assert.equal(j.storage().compactionError,undefined);
  assert.equal(j.storage().physicalFiles,3);
  assert.equal(j.read(size).recordHash,accepted.recordHash);
  const reopened=openNativeJournal(dir,opts);
  assert.equal(reopened.read(size+1).recordHash,next.recordHash);
});

for(const orphan of [false,true])test("retention detaches a legacy "+(orphan?"orphaned ":"")+"pack crossing its replacement anchor without losing the suffix",t=>{
  const dir=fixture(t),schema="gs-code/test-retained-snapshot-v1";
  const legacy=openNativeJournal(dir,{...opts,initial:{schema:"test"},autoCompact:true});
  let head=legacy.genesis;const expected=[];
  for(let n=1;n<=size;n++){
    head=legacy.append(head,n===17?{schema,records:[17]}:{index:n,text:"shared packed text ".repeat(32)+n});
    expected.push(head);
  }
  assert.equal(ino(file(dir,1)),ino(anchor(dir,1)));
  assert.equal(ino(file(dir,17)),ino(anchor(dir,1)));
  if(orphan)unlinkSync(anchor(dir,1));
  const journal=openNativeJournal(dir,{...opts,retainedPrefixSchema:schema,autoCompact:true});
  const result=journal.retirePrefix(journal.cursor(journal.read(17)));
  assert.equal(result.anchor,17);
  assert.ok(result.removed>0);
  assert.throws(()=>statSync(anchor(dir,1)),error=>error.code==="ENOENT");
  for(let n=1;n<17;n++)assert.equal(journal.read(n),undefined);
  for(let n=17;n<=size;n++)assert.equal(journal.read(n).recordHash,expected[n-1].recordHash);
  const next=journal.append(journal.cursor(journal.read(size)),{index:size+1});
  const reopened=openNativeJournal(dir,{...opts,retainedPrefixSchema:schema,autoCompact:true});
  assert.equal(reopened.latestRetention().head.revision,17);
  assert.equal(reopened.read(size+1).recordHash,next.recordHash);
  assert.equal(reopened.retirePrefix(reopened.latestRetention().head).removed,0);
});

test("bounded physical fingerprint reuse preserves exact prefix identity and invalidates changed inodes",t=>{
  const dir=fixture(t),j=openNativeJournal(dir,{...opts,initial:{index:0}});
  const {head}=fill(j,2*size+3);
  j.compact(head);
  const fingerprints=createNativeJournalFingerprintCache(16),revision=head.revision;
  const baseline=j.prefixDigest(revision),first=j.prefixDigest(revision,{fingerprints}),again=j.prefixDigest(revision,{fingerprints});
  assert.equal(first.digest,baseline.digest);assert.equal(first.bytes,baseline.bytes);
  assert.equal(first.hashedBytes,baseline.bytes);assert.equal(first.reusedFiles,0);
  assert.equal(again.digest,baseline.digest);assert.equal(again.bytes,baseline.bytes);
  assert.equal(again.hashedBytes,0);assert.equal(again.reusedFiles,baseline.physicalFiles);
  const suffix=j.prefixDigest(revision,{from:revision-1,fingerprints});
  assert.equal(suffix.digest,j.prefixDigest(revision,{from:revision-1}).digest);
  assert.equal(suffix.hashedBytes,0);
  const last=file(dir,revision),before=statSync(last),data=readFileSync(last);
  data[data.length-2]^=1;writeFileSync(last,data);
  utimesSync(last,before.atime,before.mtime);
  const changed=j.prefixDigest(revision,{fingerprints});
  assert.notEqual(changed.digest,baseline.digest);assert.equal(changed.hashedBytes,data.length);
  assert.equal(changed.digest,j.prefixDigest(revision).digest);
  const small=createNativeJournalFingerprintCache(1);
  assert.equal(j.prefixDigest(revision,{fingerprints:small}).digest,changed.digest);assert.equal(small.size,1);
  assert.equal(j.prefixDigest(revision,{fingerprints:small}).digest,changed.digest);assert.equal(small.size,1);
});

test("published journal source proof authenticates packed frame headers and requested object blocks",t=>{
  const dir=fixture(t),config={kind:"program-objects",identity:"b".repeat(64),autoCompact:true,objectPages:true},
    make=n=>({objects:Array.from({length:256},(_,i)=>{
      const digest=j=>createHash("sha256").update([n,i,j].join(":")).digest("hex");
      return [digest(0),{kind:"constant",data:digest(1)+digest(2)+digest(3)+digest(4)}];
    })}),first=openNativeJournal(dir,{...config,initial:make(0)});
  let head=first.genesis;
  for(let n=1;n<=size;n++)head=first.append(head,make(n));
  const captured=first.prefixDigest(size,{captureProof:true}),plain=first.prefixDigest(size);
  assert.equal(captured.digest,plain.digest);
  assert.equal(captured.proof.files.length,2);
  assert.deepEqual(captured.proof.runs,[[1,0],[size,1]]);
  const reopened=openNativeJournal(dir,config),expected={from:0,through:size,digest:captured.digest};
  const installed=reopened.installSourceProof(captured.proof,expected);
  assert.equal(reopened.sourceVerification().readBytes,0);
  const page=reopened.readObjectPage(1,0,256);
  assert.deepEqual(page.objects,make(1).objects.slice(0,64));
  const sparse=reopened.sourceVerification();
  assert.ok(sparse.readBytes<captured.bytes/4,JSON.stringify(sparse));
  assert.ok(sparse.verifiedBlocks>0);
  const again=reopened.readObjectPage(1,0,256);
  assert.deepEqual(again,page);
  assert.equal(reopened.sourceVerification().readBytes,sparse.readBytes);
  assert.deepEqual(reopened.read(1).payload,make(1));
  assert.deepEqual(reopened.readObjectPage(size,255,256).objects,make(size).objects.slice(192));
  const packed=anchor(dir,1),original=readFileSync(packed),bad=Buffer.from(original);
  bad[bad.length-1]^=1;writeFileSync(packed,bad);
  // The original bytes of an unrelated frame are still authenticated;
  // an unrequested corrupt block is not read merely to open the archive.
  assert.deepEqual(reopened.readObjectPage(1,0,256).objects,make(1).objects.slice(0,64));
  assert.throws(()=>reopened.readObjectPage(size,255,256),/source block fingerprint mismatch/);
  writeFileSync(packed,original);
  const invalid=structuredClone(captured.proof);invalid.runs[1][0]--;
  assert.throws(()=>reopened.installSourceProof(invalid,expected),/source digest mismatch|proof slot range/);
  installed.rollback();assert.equal(reopened.sourceVerification(),undefined);
  assert.deepEqual(reopened.read(size).payload,make(size));
  t.diagnostic(JSON.stringify({sourceBytes:captured.bytes,proofBytes:Buffer.byteLength(JSON.stringify(captured.proof)),
    firstDemandBytes:sparse.readBytes,verifiedBlocks:sparse.verifiedBlocks}));
});

test("extending a published source proof never authenticates unread corruption or seeds the physical hash cache",t=>{
  const dir=fixture(t),config={kind:"program-objects",identity:"d".repeat(64),autoCompact:true,objectPages:true},
    make=n=>({objects:Array.from({length:256},(_,i)=>{
      const h=j=>createHash("sha256").update([n,i,j].join(":")).digest("hex");
      return [h(0),{kind:"constant",data:h(1)+h(2)+h(3)+h(4)}];
    })});
  const writer=openNativeJournal(dir,{...config,initial:make(0)});
  let head=writer.genesis;
  for(let n=1;n<=size;n++)head=writer.append(head,make(n));
  const first=writer.prefixDigest(size,{captureProof:true});
  for(let n=size+1;n<=size*2;n++)head=writer.append(head,make(n));
  const reader=openNativeJournal(dir,config),fingerprints=createNativeJournalFingerprintCache();
  reader.installSourceProof(first.proof,{from:0,through:size,digest:first.digest});
  const full=reader.prefixDigest(size*2),extended=reader.prefixDigest(size*2,
    {captureProof:true,reuseCommitted:true,fingerprints});
  assert.equal(extended.digest,full.digest);
  assert.deepEqual(extended.proof,reader.prefixDigest(size*2,{captureProof:true}).proof);
  assert.equal(extended.committedBytes,first.bytes);
  assert.equal(extended.hashedBytes,full.bytes-first.bytes);
  assert.equal(extended.committedFiles,first.physicalFiles);
  assert.equal(fingerprints.size,full.physicalFiles-first.physicalFiles);
  const packed=anchor(dir,1),original=readFileSync(packed),corrupt=Buffer.from(original);
  corrupt[corrupt.length-1]^=1;writeFileSync(packed,corrupt);
  const carried=reader.prefixDigest(size*2,{captureProof:true,reuseCommitted:true,fingerprints});
  assert.deepEqual(carried.proof,extended.proof);
  assert.equal(carried.digest,extended.digest);
  assert.notEqual(reader.prefixDigest(size*2,{fingerprints}).digest,carried.digest);
  reader.installSourceProof(carried.proof,{from:0,through:size*2,digest:carried.digest});
  assert.throws(()=>reader.readObjectPage(size,255,256),/source block fingerprint mismatch/);
  assert.deepEqual(reader.readObjectPage(size*2,255,256).objects,make(size*2).objects.slice(192));
  writeFileSync(packed,Buffer.concat([original,Buffer.from([0])]));
  assert.throws(()=>reader.prefixDigest(size*2,{reuseCommitted:true}),/committed slot representation/);
  writeFileSync(packed,original);
  assert.deepEqual(reader.readObjectPage(size,255,256).objects,make(size).objects.slice(192));
  t.diagnostic(JSON.stringify({sourceBytes:full.bytes,oldBytes:extended.committedBytes,newBytes:extended.hashedBytes}));
});

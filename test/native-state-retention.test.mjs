import test from "node:test";
import assert from "node:assert/strict";
import {mkdtempSync,rmSync,readdirSync,readFileSync,existsSync,writeFileSync,unlinkSync} from "node:fs";
import {tmpdir} from "node:os";
import path from "node:path";
import {spawn,spawnSync} from "node:child_process";
import {once} from "node:events";
import {openNativeStateStore} from "../src/native-state-store.mjs";
import {openNativeJournal} from "../src/native-journal.mjs";
import {compileNativeState} from "../src/native-state.mjs";
import {nativeSequenceAt} from "../src/native-persistent-sequence.mjs";
import {hashObject} from "../src/snapshot.mjs";
import {acquireNativeStateIntent} from "../src/native-state-intent.mjs";
import {nativeFunctions as geometry} from "../scripts/legacy-archive/generated/native-state-directory.mjs";
const model="state keys:ints; op replace(v:ints) set keys=arg.v; op edit(i:int,v:int) set keys=ints_set(before.keys,arg.i,arg.v);";
const compiled=compileNativeState(model);
const open=dir=>openNativeStateStore(dir,model,{backend:"tree"});
const slot=(dir,n)=>path.join(dir,"commits",String(n).padStart(16,"0")+".json");
const fixture=t=>{
  const dir=mkdtempSync(path.join(tmpdir(),"gs-state-retention-"));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));return dir;
};
const values=(n,count=1536)=>Array.from({length:count},(_,i)=>String(n*100000+i));
function replace(store,n){
  return store.apply({expectedRevision:store.typedSnapshot().revision,operation:"replace",arguments:{v:values(n)}},{typed:true});
}
const retentionSchema="gs-code/native-state-tree-retention-v1";
const journal=dir=>openNativeJournal(dir,{kind:"runtime-state-tree",identity:compiled.modelHash,
  retainedPrefixSchema:retentionSchema,separateRetention:true,
  retentionBase:e=>e.revision>0&&!!e.payload?.snapshot});

test("prune retires a verified prefix without new state revisions and preserves every live reader",t=>{
  const dir=fixture(t),writer=open(dir);
  let early,late,reader;
  try{
    writer.initialize({keys:values(0)});
    for(let i=1;i<=8;i++)replace(writer,i);
    early=open(dir);
    const pinned=early.typedSnapshot();
    assert.equal(pinned.revision,8);
    for(let i=9;i<=36;i++)replace(writer,i);
    const final=writer.typedSnapshot();
    const checkpoint=writer.checkpoint();
    assert.equal(checkpoint.maintenance.historyRecords,37);
    writer.close();
    late=open(dir);
    assert.equal(late.typedSnapshot().stateHash,final.stateHash);
    const report=late.prune(36);
    assert.equal(report.status,"pruned");
    assert.equal(report.retainedFrom,8);
    assert.equal(report.oldestReaderRevision,8);
    assert.equal(report.retiredRevisions,8);
    assert.equal(report.historyRecords,29);
    assert.equal(report.revision,36);
    assert.equal(report.stateHash,final.stateHash);
    assert.ok(report.reclaimedBlocks>0);
    assert.equal(nativeSequenceAt(pinned.state.keys,1535),801535n);
    assert.equal(early.typedSnapshot().revision,36);
    assert.equal(nativeSequenceAt(pinned.state.keys,1000),801000n);
    assert.equal(JSON.parse(readFileSync(slot(dir,1),"utf8")).schema,"gs-code/native-retired-slot-v1");
    assert.ok(existsSync(slot(dir,0)));
    assert.equal(journal(dir).latestRetention().head.revision,8);
    assert.equal(late.audit().status,"verified");
    const retained=late.maintain();
    assert.equal(retained.retainedFrom,8);
    assert.equal(retained.scannedHistoryRecords,29);
    early.close();early=undefined;
    const finalReport=late.prune(36);
    assert.equal(finalReport.retainedFrom,36);
    assert.equal(finalReport.retiredRevisions,28);
    assert.equal(finalReport.historyRecords,1);
    assert.equal(finalReport.stateHash,final.stateHash);
    assert.ok(finalReport.after.allocatedBytes<checkpoint.maintenance.after.allocatedBytes/5);
    reader=open(dir);
    assert.equal(reader.typedSnapshot().revision,36);
    assert.equal(reader.typedSnapshot().stateHash,final.stateHash);
    assert.equal(nativeSequenceAt(reader.typedSnapshot().state.keys,1535),3601535n);
    const next=reader.apply({expectedRevision:36,operation:"edit",arguments:{i:1535,v:-8}},{typed:true});
    assert.equal(next.revision,37);assert.equal(nativeSequenceAt(next.state.keys,1535),-8n);
    assert.equal(late.typedSnapshot().stateHash,next.stateHash);
    assert.equal(reader.audit().status,"verified");
    t.diagnostic(JSON.stringify({initialHistory:37,firstFloor:report.retainedFrom,lastFloor:finalReport.retainedFrom,
      before:checkpoint.maintenance.after,after:finalReport.after,journalAfter:finalReport.journalStorage.after}));
  }finally{reader?.close();late?.close();early?.close();writer.close();}
});

test("a durable retention anchor survives interruption before retirement and resumes physical reclamation",t=>{
  const dir=fixture(t),writer=open(dir);
  try{
    writer.initialize({keys:values(0)});
    for(let i=1;i<=5;i++)replace(writer,i);
    const state=writer.snapshot();
    // Leave an older ordinary checkpoint in place.
    writer.checkpoint({maintenance:false});
    replace(writer,6);
    writer.close();
    const j=journal(dir),entry=j.read(6);
    j.checkpoint(j.cursor(entry),{schema:retentionSchema,snapshot:entry.recordHash});
    // Simulate interruption immediately after the retention CAS, before
    // replacing obsolete slots, removing checkpoints or sweeping blocks.
    assert.ok(j.read(1));
    const cold=open(dir);
    try{
      assert.equal(cold.typedSnapshot().revision,6);
      assert.deepEqual(cold.snapshot().state.keys,values(6));
      const report=cold.maintain();
      assert.equal(report.retainedFrom,6);
      assert.equal(report.historyRecords,1);
      assert.ok(report.reclaimedBlocks>0);
      assert.equal(journal(dir).read(1),undefined);
      assert.equal(journal(dir).latestCheckpoint(),undefined);
      assert.equal(cold.audit().status,"verified");
      assert.notEqual(cold.typedSnapshot().stateHash,state.stateHash);
    }finally{cold.close();}
  }finally{writer.close();}
});

test("retention uses external revision coordinates after snapshot migration",t=>{
  const dir=fixture(t),writer=open(dir),state={keys:values(0)};
  try{
    writer.initializeSnapshot({modelHash:compiled.modelHash,revision:100,stateHash:hashObject([compiled.modelHash,state]),state});
    replace(writer,1);replace(writer,2);writer.close();
    const cold=open(dir);
    try{
      const report=cold.prune(102);
      assert.equal(report.retainedFrom,102);
      assert.equal(report.revision,102);
      assert.equal(report.retiredRevisions,2);
      assert.equal(cold.snapshot().state.keys.at(-1),"201535");
    }finally{cold.close();}
  }finally{writer.close();}
});

test("cross-process idle readers retain data, resume after retirement and reap dead pins", {timeout:20000},async t=>{
  const dir=fixture(t),writer=open(dir);
  let child,exited,late;
  try{
    writer.initialize({keys:values(0)});
    for(let i=1;i<=3;i++)replace(writer,i);
    const code=`
      import {openNativeStateStore} from "./src/native-state-store.mjs";
      import {nativeSequenceAt} from "./src/native-persistent-sequence.mjs";
      const s=openNativeStateStore(process.argv[1],process.argv[2],{backend:"tree"});
      const snap=s.typedSnapshot();
      await Promise.resolve();
      console.log("ready:"+snap.revision+":"+s.storageMetrics().readerParked);
      process.stdin.on("data",buffer=>{
        if(String(buffer).trim()==="resume"){
          const latest=s.typedSnapshot();
          console.log("resume:"+latest.revision+":"+nativeSequenceAt(latest.state.keys,1535)+":"+s.storageMetrics().readerRebases);
        }else console.log("value:"+nativeSequenceAt(snap.state.keys,1535));
      });
    `;
    child=spawn(process.execPath,["--input-type=module","-e",code,dir,model],{stdio:["pipe","pipe","pipe"]});
    exited=once(child,"exit");
    const line=()=>Promise.race([once(child.stdout,"data").then(([b])=>String(b).trim()),exited.then(([n])=>{throw Error("reader exited "+n);})]);
    assert.equal(await line(),"ready:3:true");
    for(let i=4;i<=6;i++)replace(writer,i);
    writer.close();late=open(dir);
    const retired=late.prune(6);
    assert.equal(retired.retainedFrom,6);
    assert.equal(retired.historyRecords,1);
    assert.equal(retired.detachedReaders,1);
    assert.ok(retired.readerOnlyBlocks>0);
    assert.equal(journal(dir).read(3),undefined);
    const response=line();child.stdin.write("read\n");
    assert.equal(await response,"value:301535");
    const resumed=line();child.stdin.write("resume\n");
    assert.equal(await resumed,"resume:6:601535:1");
    const old=line();child.stdin.write("read\n");
    assert.equal(await old,"value:301535");
    child.kill("SIGKILL");await exited;
    const report=late.prune(6);
    assert.ok(!readdirSync(path.join(dir,"state-intents")).some(n=>n.startsWith("reader-")&&n.includes("-"+child.pid+"-")));
    assert.equal(report.retainedFrom,6);
    assert.equal(report.historyRecords,1);
    assert.equal(report.readerOnlyBlocks,0);
    t.diagnostic(JSON.stringify({retiredWhileIdle:retired.retiredRevisions,readerOnlyBlocks:retired.readerOnlyBlocks,afterCrash:report.readerOnlyBlocks}));
  }finally{
    if(child&&child.exitCode===null&&child.signalCode===null){child.kill("SIGKILL");await exited;}
    late?.close();writer.close();
  }
});

test("unknown reader coordinates defer pruning; a concurrent opener can retry safely",t=>{
  const dir=fixture(t),writer=open(dir);
  let late,opening,pending,pruner;
  try{
    writer.initialize({keys:values(0)});
    replace(writer,1);writer.close();
    late=open(dir);late.typedSnapshot();
    const intents=path.join(dir,"state-intents");
    pending=acquireNativeStateIntent(intents,"reader");
    const deferred=late.prune(1);
    assert.equal(deferred.status,"busy");assert.equal(deferred.pendingReaders,1);
    assert.equal(journal(dir).latestRetention(),undefined);
    pending.release();pending=undefined;
    pruner=acquireNativeStateIntent(intents,"pruner");
    assert.equal(pruner.status,"acquired");
    opening=open(dir);
    assert.throws(()=>opening.typedSnapshot(),/history maintenance in progress/);
    assert.equal(late.typedSnapshot().revision,1);
    pruner.release();pruner=undefined;
    assert.equal(opening.typedSnapshot().revision,1);
    assert.equal(late.prune(1).retainedFrom,1);
  }finally{pending?.release();pruner?.release();opening?.close();late?.close();writer.close();}
});

test("logical retention remains durable when physical retirement fails and can resume",t=>{
  const dir=fixture(t),writer=open(dir);
  let cold;
  try{
    writer.initialize({keys:values(0)});
    replace(writer,1);replace(writer,2);writer.close();
    cold=open(dir);cold.typedSnapshot();
    const sentinel=path.join(dir,"commits",".retired-prefix");
    writeFileSync(sentinel,"{}");
    const report=cold.prune(2);
    assert.equal(report.status,"retained");assert.equal(report.maintenance.status,"failed");
    assert.equal(report.retainedFrom,2);assert.equal(journal(dir).latestRetention().head.revision,2);
    assert.deepEqual(cold.snapshot().state.keys,values(2));
    unlinkSync(sentinel);
    const recovered=cold.maintain();
    assert.equal(recovered.status,"maintained");assert.equal(recovered.historyRecords,1);
    assert.ok(recovered.reclaimedBlocks>0);
  }finally{cold?.close();writer.close();}
});

test("retention cannot publish an anchor whose surviving blocks fail independent verification",t=>{
  const dir=fixture(t),writer=open(dir);
  let cold;
  try{
    writer.initialize({keys:values(0)});
    replace(writer,1);writer.close();
    cold=open(dir);cold.typedSnapshot();
    const ref=journal(dir).read(1).payload.snapshot.fields.keys.sequence;
    writeFileSync(path.join(dir,"state-blocks",ref.hash+".json"),"{}");
    assert.throws(()=>cold.prune(1),/identity mismatch/);
    assert.equal(journal(dir).latestRetention(),undefined);
    assert.ok(journal(dir).read(1));
  }finally{cold?.close();writer.close();}
});

test("source-owned retention policy is maximal under exact reader and head coordinates",()=>{
  for(let head=0;head<=15;head++)for(let floor=0;floor<=head;floor++)
    for(let oldest=floor;oldest<=head;oldest++)for(let request=0;request<=20;request++){
      const result=geometry.state_retention_floor(BigInt(floor),BigInt(request),BigInt(head),BigInt(oldest));
      assert.equal(result,BigInt(Math.max(floor,Math.min(request,oldest))));
    }
  const n=10n**30n;
  assert.equal(geometry.state_retention_floor(n,n+8n,n+20n,n+3n),n+3n);
});

test("the existing GS CLI exposes explicit history retention",t=>{
  const dir=fixture(t),writer=open(dir),source=path.join(dir,"model.gs");
  try{
    writer.initialize({keys:values(0)});replace(writer,1);writer.close();
    writeFileSync(source,model);
    const run=spawnSync(process.execPath,["src/cli.mjs","native-state-prune",source,dir,"1"],{encoding:"utf8"});
    assert.equal(run.status,0,run.stderr);
    const report=JSON.parse(run.stdout);
    assert.equal(report.status,"pruned");assert.equal(report.retainedFrom,1);assert.equal(report.revision,1);
  }finally{writer.close();}
});

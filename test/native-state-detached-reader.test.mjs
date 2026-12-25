import test from "node:test";
import assert from "node:assert/strict";
import {mkdtempSync,rmSync,readdirSync,readFileSync} from "node:fs";
import {tmpdir} from "node:os";
import path from "node:path";
import {openNativeStateTree} from "../src/native-state-tree.mjs";
import {acquireNativeStateIntent} from "../src/native-state-intent.mjs";
import {nativeSequenceAt} from "../src/native-persistent-sequence.mjs";
const fixture=t=>{
  const directory=mkdtempSync(path.join(tmpdir(),"gs-detached-reader-"));
  t.after(()=>rmSync(directory,{recursive:true,force:true}));return directory;
};
const model="state keys:ints; op replace(v:ints) set keys=arg.v;";
const values=n=>Array.from({length:2048},(_,i)=>String(n*100000+i));
const open=directory=>openNativeStateTree(directory,model,{cacheNodes:0,cacheBytes:0});
const update=(store,revision,n)=>store.apply({expectedRevision:revision,operation:"replace",arguments:{v:values(n)}});
const pins=directory=>{
  const dir=path.join(directory,"state-intents");
  return readdirSync(dir).filter(n=>n.startsWith("reader-")).map(n=>JSON.parse(readFileSync(path.join(dir,n),"utf8")));
};
test("detached ownership must rendezvous with pruners before reading history",t=>{
  const dir=fixture(t),reader=acquireNativeStateIntent(dir,"reader");
  let pruner,guard;
  try{
    reader.update(3,[]);reader.detach(3,[]);
    assert.throws(()=>reader.update(3,[]),/Invalid active/);
    pruner=acquireNativeStateIntent(dir,"pruner");
    assert.equal(pruner.status,"acquired");
    assert.equal(pruner.detachedReaders,1);
    assert.equal(pruner.oldestReader,undefined);
    assert.equal(reader.resume().status,"busy");
    pruner.release();pruner=undefined;
    guard=reader.resume();
    assert.equal(guard.status,"acquired");
    const blocked=acquireNativeStateIntent(dir,"pruner");
    assert.equal(blocked.status,"busy");
    assert.equal(blocked.pendingReaders,1);
    guard.activate(8,[]);guard.release();guard=undefined;
    pruner=acquireNativeStateIntent(dir,"pruner");
    assert.equal(pruner.status,"acquired");
    assert.equal(pruner.oldestReader,8);
  }finally{guard?.release();pruner?.release();reader.release();}
});
test("wire-only idle readers release roots without GC and rebase from retired history",async t=>{
  const dir=fixture(t),reader=open(dir);let writer,maintainer;
  try{
    const original=reader.initialize({keys:values(0)});
    await Promise.resolve();
    assert.match(pins(dir)[0].schema,/reader-detached/);
    assert.deepEqual(pins(dir)[0].roots,[]);
    assert.equal(reader.storageMetrics().residentReleases,1);
    writer=open(dir);
    for(let n=1;n<=8;n++)update(writer,n-1,n);
    writer.close();
    maintainer=open(dir);
    const before=maintainer.maintain(),report=maintainer.prune(8);
    assert.equal(report.retainedFrom,8);
    assert.equal(report.readerOnlyBlocks,0);
    assert.equal(report.historyRecords,1);
    assert.equal(report.detachedReaders,1);
    assert.deepEqual(original.state.keys,values(0));
    const resumed=reader.snapshot();
    assert.equal(resumed.revision,8);
    assert.deepEqual(resumed.state.keys,values(8));
    assert.equal(reader.storageMetrics().readerRebases,1);
    await Promise.resolve();
    assert.equal(reader.storageMetrics().readerParked,true);
    assert.deepEqual(pins(dir).flatMap(p=>p.roots),[]);
    t.diagnostic(JSON.stringify({retired:report.retiredRevisions,before:before.after.allocatedBytes,
      after:report.after.allocatedBytes,readerOnlyBlocks:report.readerOnlyBlocks,forcedGC:false}));
  }finally{maintainer?.close();writer?.close();reader.close();}
});
test("owned snapshots retain exact detached roots and release them on close without GC",async t=>{
  const dir=fixture(t),reader=open(dir);let writer,maintainer,lease;
  try{
    reader.initialize({keys:values(0)});await Promise.resolve();
    lease=reader.leaseSnapshot();
    const old=lease.snapshot.state.keys;
    await Promise.resolve();
    assert.equal(reader.storageMetrics().readerParked,true);
    writer=open(dir);
    for(let n=1;n<=6;n++)update(writer,n-1,n);
    writer.close();
    maintainer=open(dir);
    const report=maintainer.prune(6);
    assert.equal(report.retainedFrom,6);
    assert.ok(report.readerOnlyBlocks>0);
    assert.equal(nativeSequenceAt(old,2047),2047n);
    lease.close();lease=undefined;
    const after=maintainer.maintain();
    assert.equal(after.readerOnlyBlocks,0);
    assert.equal(reader.storageMetrics().ownedSnapshots,0);
    assert.equal(reader.currentIdentity().revision,6);
    t.diagnostic(JSON.stringify({retired:report.retiredRevisions,leasedBlocks:report.readerOnlyBlocks,
      afterClose:after.readerOnlyBlocks,forcedGC:false}));
  }finally{lease?.close();maintainer?.close();writer?.close();reader.close();}
});
test("a parked store can retry after maintenance without poisoning its state",async t=>{
  const dir=fixture(t),reader=open(dir);let pruner;
  try{
    reader.initialize({keys:values(0)});await Promise.resolve();
    pruner=acquireNativeStateIntent(path.join(dir,"state-intents"),"pruner");
    assert.equal(pruner.status,"acquired");
    assert.throws(()=>reader.currentIdentity(),/history maintenance in progress/);
    assert.equal(reader.storageMetrics().readerParked,true);
    pruner.release();pruner=undefined;
    assert.deepEqual(reader.snapshot().state.keys,values(0));
  }finally{pruner?.release();reader.close();}
});

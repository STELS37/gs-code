import test from "node:test";
import assert from "node:assert/strict";
import {mkdtempSync,rmSync,existsSync,readFileSync,readdirSync} from "node:fs";
import {tmpdir} from "node:os";
import path from "node:path";
import {openNativeStateTree} from "../src/native-state-tree.mjs";
import {nativeSequenceAt,nativeSequenceSplice} from "../src/native-persistent-sequence.mjs";
import {nativeCollectionAt} from "../src/native-values.mjs";

const model="state a:ints; state rows:seq(record(id:int,keys:ints)); "+
  "op replace(a:ints,rows:seq(record(id:int,keys:ints))) set a=arg.a set rows=arg.rows;";
const open=dir=>openNativeStateTree(dir,model,{cacheNodes:0,cacheBytes:0});
const values=(n,size=4096)=>Array.from({length:size},(_,i)=>String(n*100000+i));
const input=n=>({a:values(n),rows:[{id:"0",keys:values(n+100,2048)}]});
function fixture(t){const dir=mkdtempSync(path.join(tmpdir(),"gs-owned-snapshot-"));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));return dir;}
function replace(store,n){return store.apply({expectedRevision:n-1,operation:"replace",arguments:input(n)});}
function fieldsAt(dir,revision){
  const entry=JSON.parse(readFileSync(path.join(dir,"commits",String(revision).padStart(16,"0")+".json"),"utf8"));
  return (revision?entry.payload.snapshot:entry.payload).fields;
}
function pinRoots(dir){return readdirSync(path.join(dir,"state-intents")).filter(n=>n.startsWith("reader-")).map(n=>
  JSON.parse(readFileSync(path.join(dir,"state-intents",n),"utf8"))).flatMap(pin=>pin.roots??[]);}

test("explicit snapshot owners retire historical roots synchronously without garbage collection or closing the reader",t=>{
  const dir=fixture(t),writer=open(dir),reader=open(dir);
  let current,first,alias;
  try{
    writer.initialize(input(0));replace(writer,1);
    const oldFields=fieldsAt(dir,1),oldRoot=oldFields.a.sequence.hash,oldRows=oldFields.rows.sequence.hash,
      file=hash=>path.join(dir,"state-blocks",hash+".json");
    first=reader.leaseSnapshot();alias=reader.leaseSnapshot();
    assert.equal(first.snapshot.revision,1);
    const held=first.snapshot.state.a,derived=nativeSequenceSplice(held,0,512,[]),
      nested=nativeCollectionAt(first.snapshot.state.rows,0).keys,locator=first.keyLocator(held);
    assert.equal(first.snapshot,alias.snapshot);
    assert.equal(reader.storageMetrics().ownedSnapshots,2);
    assert.equal(reader.storageMetrics().ownedSources,1);
    assert.equal(reader.storageMetrics().ownership.liveNodes,3);
    assert.equal(reader.storageMetrics().ownership.edges,2);
    assert.equal(reader.storageMetrics().ownership.leases,2);
    for(let n=2;n<=10;n++)replace(writer,n);
    const before=writer.maintain().after;writer.close();
    current=reader.leaseSnapshot();
    assert.equal(current.snapshot.revision,10);
    const pruned=reader.prune(10);
    assert.equal(pruned.retainedFrom,10);assert.equal(pruned.historyRecords,1);
    assert.ok(pruned.readerOnlyBlocks>0);
    assert.equal(nativeSequenceAt(derived,3000),103512n);
    assert.equal(nativeSequenceAt(nested,1535),10101535n);
    assert.equal(locator("104095"),4095);
    assert.ok(existsSync(file(oldRoot))&&existsSync(file(oldRows)));
    first.close();
    assert.throws(()=>first.snapshot,/ownership closed/);
    assert.equal(nativeSequenceAt(held,4095),104095n);
    assert.equal(locator("104095"),4095);
    assert.equal(nativeSequenceAt(alias.snapshot.state.a,4095),104095n);
    assert.equal(reader.maintain().readerOnlyBlocks,pruned.readerOnlyBlocks);
    alias.close();
    assert.throws(()=>nativeSequenceAt(held,4095),/store closed/);
    assert.throws(()=>locator("104095"),/store closed/);
    // No global.gc(), finalizers, event-loop turns or process restarts.
    assert.ok(!pinRoots(dir).some(ref=>ref.hash===oldRoot||ref.hash===oldRows));
    const after=reader.maintain();
    assert.equal(after.readerOnlyBlocks,0);
    assert.ok(!existsSync(file(oldRoot))&&!existsSync(file(oldRows)));
    assert.equal(reader.storageMetrics().ownership.leases,1);
    assert.equal(nativeSequenceAt(current.snapshot.state.a,4095),1004095n);
    t.diagnostic(JSON.stringify({historyBefore:11,historyAfter:pruned.historyRecords,
      readerOnlyBlocks:pruned.readerOnlyBlocks,afterRelease:after.readerOnlyBlocks,
      beforeBytes:before.allocatedBytes,withOwnersBytes:pruned.after.allocatedBytes,afterBytes:after.after.allocatedBytes}));
    reader.close();
    assert.throws(()=>current.snapshot,/ownership closed/);
    assert.deepEqual(readdirSync(path.join(dir,"state-intents")),[]);
  }finally{first?.close();alias?.close();current?.close();reader.close();writer.close();}
});

test("cold wire snapshots use the current journal pin without creating escaped typed owners",t=>{
  const dir=fixture(t),writer=open(dir),reader=open(dir);
  try{
    writer.initialize(input(0));
    assert.deepEqual(reader.snapshot().state,input(0));
    assert.equal(reader.storageMetrics().readerUpdates,1);
    assert.equal(reader.storageMetrics().ownedSnapshots,undefined);
    assert.equal(reader.storageMetrics().cacheBytes,0);
    for(let i=1;i<=3;i++){
      replace(writer,i);assert.deepEqual(reader.residentSnapshot().state,input(i));
    }
    writer.close();
    const report=reader.prune(3);
    assert.equal(report.retainedFrom,3);assert.equal(report.readerOnlyBlocks,0);
    assert.deepEqual(reader.snapshot().state,input(3));
  }finally{reader.close();writer.close();}
});

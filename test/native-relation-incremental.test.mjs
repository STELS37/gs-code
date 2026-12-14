import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync,mkdtempSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import path from "node:path";
import {createNativeRelations} from "../src/native-relations.mjs";
import {openNativeRelationsStore} from "../src/native-relations-store.mjs";
const model=readFileSync(new URL("../examples/native-logistics-relations.gs",import.meta.url),"utf8");
const initial={orders:[{id:1,customer:"A",revenue:100,completed:true},{id:2,customer:"B",revenue:80,completed:true}],
  expenses:[{id:11,order_id:1,amount:30},{id:22,order_id:2,amount:5}]};
const up=(relation,row)=>({relation,op:"upsert",row});
const del=(relation,id)=>({relation,op:"delete",key:{id}});
const expense=(id,order_id,amount)=>up("expenses",{id,order_id,amount});
const read=(e,customer)=>e.query({relation:"customer_profit",key:{customer}});
const options={adaptive:false,pointMemo:{minWork:0}};
function warm(e,relation,key){
  for(let i=0;i<2;i++)e.query({relation,key});
  assert.equal(e.query({relation,key}).work.memoHits,1);
}

test("hot aggregate states receive net changes through dormant joins and nested groups",()=>{
  const a=createNativeRelations(model,{initial,residency:options}),b=createNativeRelations(model,{initial,residency:{pointMemo:false}});
  for(const customer of ["A","B","C"])warm(a,"customer_profit",{customer});
  const first={expectedRevision:0,changes:[expense(11,1,40)]};
  assert.equal(a.preview(first).work.incrementalPatches,0);
  assert.equal(read(a,"A").row.profit,"70");
  assert.throws(()=>a.apply(first,()=>{throw new Error("write failed");}),/write failed/);
  assert.equal(read(a,"A").row.profit,"70");
  const batches=[first.changes,
    [expense(11,2,40),up("orders",{id:2,customer:"C",revenue:80,completed:true})],
    [up("orders",{id:1,customer:"B",revenue:150,completed:true}),expense(33,1,10)],
    [del("expenses",22),del("expenses",11),expense(44,2,0)],
    [del("expenses",44),del("orders",2)],
    [expense(11,1,-10),up("orders",{id:1,customer:"A",revenue:10,completed:false})],
    [up("orders",{id:1,customer:"A",revenue:10,completed:true}),expense(33,1,5)]];
  for(let i=0;i<batches.length;i++){
    const req={expectedRevision:i,changes:batches[i]};
    const result=a.apply(req);b.apply(req);
    assert.equal(result.work.incrementalFallbacks,0);
    assert.ok(result.work.incrementalPatches>0);
    for(const customer of ["A","B","C"]){
      const cached=read(a,customer);
      assert.equal(cached.work.memoHits,1);
      assert.equal(cached.work.groupRows,0);
      assert.deepEqual(cached.row,read(b,customer).row);
    }
    assert.equal(a.storageStats().derivedRows,0);
  }
  const memo=a.residencyStats().pointMemo;
  assert.equal(memo.managedEntries,3);
  assert.equal(memo.invalidations,0);
  assert.ok(memo.incrementalUpdates>=batches.length);
});

test("simultaneous many-to-many and self-join deltas match full recomputation",()=>{
  const source=`relation a(id:int,k:int,v:int) key(id); relation b(id:int,k:int,v:int) key(id);
    join j from a,b on (left.k,right.k) where left.v+right.v>=0 select k:int=left.k,value:int=left.v*right.v;
    join self from a,a on (left.k,right.k) where left.id!=right.id select k:int=left.k,value:int=left.v-right.v;
    group gj from j by k:int=row.k aggregate sum=sum(row.value),n=count();
    group gs from self by k:int=row.k aggregate sum=sum(row.value);
    group global from gs aggregate sum=sum(row.sum),n=count();`;
  const init={a:[{id:1,k:1,v:2},{id:2,k:1,v:4},{id:3,k:2,v:-1}],b:[{id:1,k:1,v:1},{id:2,k:1,v:5},{id:3,k:2,v:2}]};
  const a=createNativeRelations(source,{initial:init,residency:options}),b=createNativeRelations(source,{initial:init,residency:{pointMemo:false}});
  const targets=["gj","gs"].flatMap(relation=>[1,2,3].map(k=>({relation,key:{k}})));
  // Include a global aggregate over an unmaterialized grouped source.
  // Its initial whole-relation read materializes that source, and
  // subsequent deltas should reuse the already active boundary.
  targets.push({relation:"global",key:{}});
  for(const {relation,key} of targets)warm(a,relation,key);
  let seed=12345;
  const random=n=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed%n;};
  let revision=0;
  for(let i=0;i<80;i++){
    const changes=Array.from({length:1+random(5)},()=>{
      const relation=random(2)?"a":"b",id=random(9);
      return random(4)?up(relation,{id,k:1+random(3),v:random(13)-6}):del(relation,id);
    });
    const request={expectedRevision:revision,changes};
    const result=a.apply(request),reference=b.apply(request);
    assert.equal(result.revision,reference.revision);revision=result.revision;
    for(const target of targets)assert.deepEqual(a.query(target).row,b.query(target).row);
    assert.equal(result.work.incrementalFallbacks,0);
  }
  assert.ok(a.residencyStats().pointMemo.incrementalUpdates>0);
});

test("bounded sparse work can fall back without retaining stale data or activating views",()=>{
  const e=createNativeRelations(model,{initial,residency:{...options,deltaWork:1}});
  warm(e,"customer_profit",{customer:"A"});warm(e,"customer_profit",{customer:"B"});
  const result=e.apply({expectedRevision:0,changes:[expense(11,1,42)]});
  assert.equal(result.work.incrementalFallbacks,2);
  assert.equal(e.residencyStats().pointMemo.managedEntries,0);
  assert.equal(read(e,"A").row.profit,"58");
  assert.equal(read(e,"A").work.memoHits,1);
  assert.equal(e.storageStats().derivedRows,0);
});
test("a reclaimed index permits exact small-source maintenance without rebuilding it",()=>{
  const e=createNativeRelations(model,{initial,residency:{...options,maxDemandIndexEntries:0}});
  warm(e,"customer_profit",{customer:"A"});
  assert.equal(e.storageStats().indexes,0);
  const result=e.apply({expectedRevision:0,changes:[expense(11,1,42)]});
  assert.equal(result.work.incrementalPatches,1);
  assert.equal(e.storageStats().indexes,0);
  const row=read(e,"A");assert.equal(row.work.memoHits,1);assert.equal(row.row.profit,"58");
});

test("incremental point state remains consistent with durable replay and explicit activation",t=>{
  const dir=mkdtempSync(path.join(tmpdir(),"gs-inc-rel-"));t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const a=openNativeRelationsStore(dir,model,{initial,residency:options}),b=openNativeRelationsStore(dir,model);
  warm(a,"customer_profit",{customer:"A"});warm(a,"customer_profit",{customer:"B"});
  b.apply({expectedRevision:0,changes:[expense(11,1,40)]});
  const next=read(a,"A");assert.equal(next.replayed,1);assert.equal(next.work.memoHits,1);assert.equal(next.row.profit,"60");
  assert.equal(read(a,"B").work.memoHits,1);
  a.query({relation:"customer_profit",limit:0});
  assert.equal(a.residencyStats().pointMemo.managedEntries,0);
  b.apply({expectedRevision:1,changes:[expense(22,2,15)]});
  assert.equal(read(a,"B").row.profit,"65");
});

test("hidden group multiplicity, projections and zero sums are maintained without full group reads",()=>{
  const source="relation a(id:int,k:int,v:int) key(id); derive positive from a where row.v>=0 select k:int=row.k,v:int=row.v; group g from positive by k:int=row.k aggregate total=sum(row.v);";
  const initial={a:[{id:1,k:1,v:0},{id:2,k:1,v:0},{id:3,k:2,v:1}]};
  const e=createNativeRelations(source,{initial,residency:options});
  warm(e,"g",{k:1});warm(e,"g",{k:2});
  const q=k=>e.query({relation:"g",key:{k}});
  e.apply({expectedRevision:0,changes:[del("a",1)]});
  assert.equal(q(1).row.total,"0");assert.equal(q(1).work.memoHits,1);
  e.apply({expectedRevision:1,changes:[up("a",{id:2,k:1,v:-1})]});
  assert.equal(q(1).row,null);assert.equal(q(1).work.memoHits,1);
  e.apply({expectedRevision:2,changes:[up("a",{id:2,k:2,v:4}),del("a",3)]});
  assert.equal(q(2).row.total,"4");assert.equal(q(2).work.memoHits,1);
  assert.equal(e.storageStats().derivedRows,0);
});

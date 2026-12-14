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
const read=(e,customer)=>e.query({relation:"customer_profit",key:{customer}});
const up=(relation,row)=>({relation,op:"upsert",row});
const expense=(id,order_id,amount)=>up("expenses",{id,order_id,amount});
const stats=e=>e.residencyStats();
function warm(e,customer){
  const a=read(e,customer),b=read(e,customer),c=read(e,customer);
  assert.deepEqual(a.row,b.row);assert.deepEqual(b.row,c.row);
  assert.equal(c.work.memoHits,1);
  return c;
}
test("point memo follows actual row and bucket dependencies, including absent matches",()=>{
  const e=createNativeRelations(model,{initial,residency:{incremental:false,pointMemo:{minWork:0}}});
  assert.equal(warm(e,"A").row.profit,"70");
  assert.equal(warm(e,"B").row.profit,"75");
  assert.equal(warm(e,"C").row,null);
  const request={expectedRevision:0,changes:[expense(11,1,40)]};
  e.preview(request);
  assert.equal(read(e,"A").work.memoHits,1);
  assert.throws(()=>e.apply(request,()=>{throw new Error("publication failed");}),/publication failed/);
  assert.equal(read(e,"A").work.memoHits,1);assert.equal(stats(e).pointMemo.invalidations,0);
  e.apply(request);
  assert.equal(stats(e).pointMemo.invalidations,1);
  assert.equal(read(e,"B").work.memoHits,1);
  assert.equal(read(e,"C").work.memoHits,1);
  assert.equal(read(e,"A").row.profit,"60");assert.equal(read(e,"A").work.memoHits,1);
  const moved={expectedRevision:1,changes:[expense(11,2,40)]};
  e.apply(moved);
  assert.equal(stats(e).pointMemo.invalidations,3);
  assert.equal(read(e,"A").row,null);assert.equal(read(e,"B").row.profit,"35");
  assert.equal(read(e,"C").work.memoHits,1);
  e.apply({expectedRevision:2,changes:[up("orders",{id:3,customer:"C",revenue:20,completed:true}),expense(33,3,7)]});
  const added=read(e,"C");
  assert.equal(added.work.memoHits,0);assert.equal(added.row.profit,"13");
  assert.equal(read(e,"C").work.memoHits,1);
  const same=e.apply({expectedRevision:3,changes:[expense(33,3,7)]});
  assert.equal(same.changed,false);assert.equal(read(e,"C").work.memoHits,1);
});

test("memo evidence survives physical index eviction and still invalidates on relevant writes",()=>{
  const e=createNativeRelations(model,{initial,residency:{incremental:false,maxDemandIndexEntries:0,pointMemo:{minWork:0}}});
  const hit=warm(e,"A");
  assert.equal(hit.row.profit,"70");assert.equal(e.storageStats().indexes,0);
  assert.equal(stats(e).demandIndexes.entries,0);
  assert.ok(stats(e).demandIndexes.evictions>=4);
  e.apply({expectedRevision:0,changes:[expense(22,2,6)]});
  assert.equal(read(e,"A").work.memoHits,1);
  e.apply({expectedRevision:1,changes:[expense(11,1,50)]});
  assert.equal(read(e,"A").work.memoHits,0);
  assert.equal(read(e,"A").row.profit,"50");
});

test("one-touch scans do not displace hot results; both probation and resident entries are bounded",()=>{
  const e=createNativeRelations(model,{initial,residency:{incremental:false,pointMemo:{minWork:0,maxEntries:2,maxBytes:4096,idleOperations:1000}}});
  warm(e,"A");warm(e,"B");
  for(let i=0;i<30;i++)read(e,"missing"+i);
  let memo=stats(e).pointMemo;
  assert.equal(memo.entries,2);assert.ok(memo.probation<=2);
  assert.ok(memo.estimatedBytes<=memo.maxBytes);assert.ok(memo.probationEstimatedBytes<=memo.maxBytes/8);
  assert.equal(read(e,"A").work.memoHits,1);
  warm(e,"C");
  memo=stats(e).pointMemo;assert.equal(memo.entries,2);assert.equal(memo.evictions,1);
  assert.equal(read(e,"A").work.memoHits,1);
  assert.equal(read(e,"B").work.memoHits,0);
  const big=createNativeRelations(model,{initial,residency:{incremental:false,pointMemo:{minWork:0,maxBytes:256}}});
  for(let i=0;i<5;i++)read(big,"A");
  assert.equal(stats(big).pointMemo.entries,0);
});

test("idle query results and optional indexes expire while explicitly materialized joins keep their indexes",()=>{
  const model="relation a(id:int,k:int,v:int) key(id); relation b(id:int,k:int) key(id); join j from a,b on (left.k,right.k) select v:int=left.v; group g from a by k:int=row.k aggregate total=sum(row.v);";
  const e=createNativeRelations(model,{initial:{a:[{id:1,k:8,v:3}],b:[{id:1,k:8}]},
    residency:{incremental:false,indexIdleOperations:2,pointMemo:{minWork:0,idleOperations:2}}});
  const key={relation:"g",key:{k:8}};
  e.query(key);e.query(key);
  assert.equal(e.query(key).work.memoHits,1);
  assert.equal(stats(e).demandIndexes.indexes,1);
  for(let i=0;i<4;i++)e.query({relation:"a",key:{id:1}});
  assert.equal(stats(e).pointMemo.entries,0);
  assert.equal(stats(e).pointMemo.expired,1);
  assert.equal(stats(e).demandIndexes.indexes,0);
  e.query({relation:"j",limit:0});
  assert.equal(stats(e).demandIndexes.pinnedIndexes,2);
  for(let i=0;i<4;i++)e.query({relation:"a",key:{id:1}});
  assert.equal(stats(e).demandIndexes.pinnedIndexes,2);
  assert.equal(e.apply({expectedRevision:0,changes:[up("a",{id:1,k:8,v:9})]}).counts.j,1);
  assert.equal(e.query({relation:"j",key:{left_id:1,right_id:1}}).row.v,"9");
});

test("whole-relation observation invalidates global totals and explicit activation retires duplicate cached rows",()=>{
  const e=createNativeRelations("relation a(id:int,v:int) key(id); group global from a aggregate total=sum(row.v);",
    {initial:{a:[{id:1,v:10}]},residency:{incremental:false,pointMemo:{minWork:0}}});
  const q={relation:"global",key:{}};
  e.query(q);e.query(q);assert.equal(e.query(q).work.memoHits,1);
  e.apply({expectedRevision:0,changes:[up("a",{id:2,v:7})]});
  assert.equal(e.query(q).row.total,"17");
  e.query(q);assert.equal(e.query(q).work.memoHits,1);
  e.query({...q,materialize:true});
  assert.equal(stats(e).pointMemo.entries,0);
  assert.equal(e.storageStats().derivedRows,1);
});

test("durable replay invalidates only affected hot results",t=>{
  const directory=mkdtempSync(path.join(tmpdir(),"gs-residency-"));
  t.after(()=>rmSync(directory,{recursive:true,force:true}));
  const a=openNativeRelationsStore(directory,model,{initial,residency:{incremental:false,pointMemo:{minWork:0}}}),b=openNativeRelationsStore(directory,model);
  warm(a,"A");warm(a,"B");
  b.apply({expectedRevision:0,changes:[expense(11,1,35)]});
  const unchanged=read(a,"B");
  assert.equal(unchanged.replayed,1);assert.equal(unchanged.work.memoHits,1);
  const changed=read(a,"A");
  assert.equal(changed.work.memoHits,0);assert.equal(changed.row.profit,"65");
  assert.equal(stats(a).pointMemo.invalidations,1);
});

test("cached restrictions over materialized fallback sources follow their exact derived deltas",()=>{
  const source="relation a(id:int,k:int,v:int) key(id); relation b(id:int,k:int,v:int) key(id); join j from a,b on (left.k,right.k) select k:int=left.v+right.v; group g from j by k:int=row.k aggregate n=count();";
  const initial={a:[{id:1,k:8,v:3},{id:2,k:9,v:4}],b:[{id:1,k:8,v:5},{id:2,k:9,v:6}]};
  const e=createNativeRelations(source,{initial,residency:{incremental:false,pointMemo:{minWork:0}}});
  const read=k=>e.query({relation:"g",key:{k}});
  for(let i=0;i<3;i++){read(8);read(10);read(11);}
  assert.equal(read(8).work.memoHits,1);assert.equal(read(10).work.memoHits,1);assert.equal(read(11).work.memoHits,1);
  assert.ok(e.describe().relations.find(r=>r.name==="j").materialized);
  const result=e.apply({expectedRevision:0,changes:[up("b",{id:1,k:8,v:8})]});
  assert.equal(result.counts.j,1);
  assert.equal(read(8).row,null);assert.equal(read(11).row.n,"1");
  assert.equal(read(10).work.memoHits,1);
  assert.equal(e.residencyStats().pointMemo.invalidations,2);
});

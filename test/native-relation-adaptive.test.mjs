import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync,mkdtempSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import path from "node:path";
import {createNativeRelations} from "../src/native-relations.mjs";
import {openNativeRelationsStore} from "../src/native-relations-store.mjs";
const source=readFileSync(new URL("../examples/native-logistics-relations.gs",import.meta.url),"utf8");
const initial={orders:[{id:1,customer:"A",revenue:100,completed:true},{id:2,customer:"B",revenue:80,completed:true}],
  expenses:[{id:11,order_id:1,amount:30},{id:22,order_id:2,amount:5}]};
const q={relation:"customer_profit",key:{customer:"A"}};
const opts={pointMemo:{minWork:0}};
const stats=e=>e.residencyStats().pointMemo;
function warm(e,request=q){e.query(request);e.query(request);assert.equal(e.query(request).work.memoHits,1);}
const change=(revision,amount)=>({expectedRevision:revision,changes:[{relation:"expenses",op:"upsert",row:{id:11,order_id:1,amount}}]});

test("write-dominated demand spends finite credit, then readmits with fresh measured demand",()=>{
  const e=createNativeRelations(source,{initial,residency:opts});
  warm(e);
  const credit=stats(e).maintenanceCredit;
  assert.ok(credit>0);
  let work=0,suspended=0;
  for(let i=0;i<100;i++){
    const report=e.apply(change(i,31+i));
    work+=report.work.incrementalWork;suspended+=report.work.adaptiveSuspensions;
  }
  assert.equal(suspended,1);assert.equal(stats(e).managedEntries,0);
  assert.ok(work<=credit);
  assert.equal(e.storageStats().derivedRows,0);
  const fresh=e.query(q);
  assert.equal(fresh.row.profit,"-30");
  assert.equal(fresh.work.memoHits,0);
  assert.equal(stats(e).managedEntries,1);
  assert.equal(e.query(q).work.memoHits,1);
  assert.ok(stats(e).maintenanceCredit>0);
});

test("frequent reads pay for sparse updates, with no stale values or materialized views",()=>{
  const e=createNativeRelations(source,{initial,residency:opts});
  warm(e);
  for(let i=0;i<120;i++){
    const report=e.apply(change(i,31+i));
    const row=e.query(q);
    assert.equal(row.row.profit,String(69-i));
    assert.equal(row.work.memoHits,1);
    assert.equal(report.work.adaptiveSuspensions,0);
  }
  assert.equal(stats(e).incrementalUpdates,120);
  assert.equal(stats(e).adaptiveSuspensions,0);
  assert.equal(e.storageStats().derivedRows,0);
});

test("unrelated writes do not spend credit; preview and failed publication do not change policy",()=>{
  const model=source+" relation audit(id:int,v:int) key(id);";
  const e=createNativeRelations(model,{initial,residency:opts});
  warm(e);
  const before=stats(e);
  for(let i=0;i<50;i++){
    const report=e.apply({expectedRevision:i,changes:[{relation:"audit",op:"upsert",row:{id:i,v:i}}]});
    assert.equal(report.work.incrementalWork,0);
    assert.equal(report.work.adaptiveSkippedRoots,1);
  }
  assert.equal(stats(e).maintenanceCredit,before.maintenanceCredit);
  assert.equal(stats(e).maintenanceWork,before.maintenanceWork);
  const request=change(50,40);
  const prior=stats(e);
  e.preview(request);assert.deepEqual(stats(e),prior);
  assert.throws(()=>e.apply(request,()=>{throw new Error("failed");}),/failed/);
  assert.deepEqual(stats(e),prior);
  e.apply(request);assert.equal(e.query(q).row.profit,"60");
});

test("exhaustion is local to one root and cannot prevent a separate root from updating",()=>{
  const model=`relation a(id:int,v:int) key(id);
    relation b(id:int,v:int) key(id);
    group ga from a aggregate s=sum(row.v);
    group gb from b aggregate s=sum(row.v);`;
  const initial={a:[{id:1,v:1}],b:[{id:1,v:2}]};
  const e=createNativeRelations(model,{initial,residency:opts});
  const a={relation:"ga",key:{}},b={relation:"gb",key:{}};
  warm(e,a);warm(e,b);
  for(let i=0;i<100;i++){
    e.apply({expectedRevision:i,changes:[{relation:"a",op:"upsert",row:{id:1,v:i+10}},{relation:"b",op:"upsert",row:{id:1,v:i+20}}]});
    const r=e.query(b);assert.equal(r.row.s,String(i+20));assert.equal(r.work.memoHits,1);
  }
  assert.equal(stats(e).adaptiveSuspensions,1);
  assert.equal(stats(e).managedEntries,1);
  assert.equal(e.query(a).row.s,"109");
});

test("durable replay of a write burst cannot serve a suspended result",t=>{
  const dir=mkdtempSync(path.join(tmpdir(),"gs-adaptive-"));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const a=openNativeRelationsStore(dir,source,{initial,residency:opts}),b=openNativeRelationsStore(dir,source);
  warm(a);
  for(let i=0;i<40;i++)b.apply(change(i,31+i));
  const result=a.query(q);
  assert.equal(result.replayed,40);
  assert.equal(result.work.memoHits,0);
  assert.equal(result.row.profit,"30");
  assert.equal(stats(a).adaptiveSuspensions,1);
  assert.equal(a.storageStats().derivedRows,0);
});

test("a demanded key prunes high fanout before sparse maintenance spends its credit",()=>{
  const model="relation a(id:int,k:int,v:int) key(id); relation b(id:int,k:int,v:int) key(id); join j from a,b on (left.k,right.k) select k:int=left.id,v:int=left.v+right.v; group g from j by k:int=row.k aggregate s=sum(row.v);";
  const initial={a:Array.from({length:500},(_,i)=>({id:i,k:1,v:i})),b:[{id:1,k:1,v:1}]};
  const e=createNativeRelations(model,{initial,residency:opts});
  const q={relation:"g",key:{k:7}};
  warm(e,q);
  const credit=stats(e).maintenanceCredit;
  const report=e.apply({expectedRevision:0,changes:[{relation:"b",op:"upsert",row:{id:1,k:1,v:9}}]});
  assert.equal(report.work.adaptiveSuspensions,0);
  assert.ok(report.work.incrementalWork<=credit);
  assert.equal(report.work.incrementalJoinPairs,1);
  assert.equal(stats(e).managedEntries,1);
  const result=e.query(q);
  assert.equal(result.row.s,"16");assert.equal(result.work.memoHits,1);
  assert.equal(e.storageStats().derivedRows,0);
});

test("a truly expanding demanded group still suspends before exhausting maintenance credit",()=>{
  const model="relation a(id:int,k:int,v:int) key(id); relation b(id:int,k:int,v:int) key(id); join j from a,b on (left.k,right.k) select k:int=right.id,v:int=left.v+right.v; group g from j by k:int=row.k aggregate s=sum(row.v);";
  const initial={a:Array.from({length:500},(_,i)=>({id:i,k:1,v:i})),b:[]};
  const e=createNativeRelations(model,{initial,residency:opts});
  const q={relation:"g",key:{k:7}};
  warm(e,q);assert.equal(e.query(q).row,null);
  const credit=stats(e).maintenanceCredit;
  const report=e.apply({expectedRevision:0,changes:[{relation:"b",op:"upsert",row:{id:7,k:1,v:9}}]});
  assert.equal(report.work.adaptiveSuspensions,1);
  assert.ok(report.work.incrementalWork<=credit);
  assert.equal(stats(e).managedEntries,0);
  assert.equal(e.query(q).row.s,"129250");
  assert.equal(e.query(q).work.memoHits,1);
  assert.equal(e.storageStats().derivedRows,0);
});

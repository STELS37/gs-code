import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync,mkdtempSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import path from "node:path";
import {createNativeRelations} from "../src/native-relations.mjs";
import {openNativeRelationsStore} from "../src/native-relations-store.mjs";

const source=readFileSync(new URL("../examples/native-logistics-relations.gs",import.meta.url),"utf8");
const initial={
  orders:[{id:1,customer:"A",revenue:100,completed:true},{id:2,customer:"A",revenue:50,completed:true},
    {id:3,customer:"B",revenue:80,completed:true},{id:4,customer:"A",revenue:90,completed:false}],
  expenses:[{id:10,order_id:1,amount:10},{id:11,order_id:1,amount:5},{id:12,order_id:2,amount:30},
    {id:13,order_id:3,amount:7},{id:14,order_id:4,amount:3}]
};
const query=(e,customer)=>e.query({relation:"customer_profit",key:{customer}});
const active=e=>e.describe().relations.filter(n=>n.kind!=="base"&&n.materialized).map(n=>n.name);
const update=(relation,row)=>({relation,op:"upsert",row});
const erase=(relation,id)=>({relation,op:"delete",key:{id}});

test("a grouped point demand pushes its key through joins and preserves shared indexes across commits",()=>{
  const a=createNativeRelations(source,{initial}),b=createNativeRelations(source,{initial});
  b.query({relation:"customer_profit",limit:0});
  const first=query(a,"A");
  assert.deepEqual(first.row,{customer:"A",revenue:"150",cost:"45",profit:"105",orders:"2"});
  assert.deepEqual(active(a),[]);
  assert.equal(first.work.indexBuilds,2);
  assert.equal(first.work.indexedRows,9);
  assert.equal(first.work.joinPairs,3);
  assert.equal(first.work.groupRows,6);
  assert.equal(query(a,"B").work.indexBuilds,0);
  assert.equal(a.describe().indexes,2);
  assert.equal(query(a,"missing").row,null);
  assert.equal(a.query({relation:"expense_total",key:{order_id:99}}).row,null);
  const req={expectedRevision:0,changes:[
    update("orders",{id:1,customer:"B",revenue:111,completed:true}),
    update("expenses",{id:10,order_id:3,amount:20}),
    erase("expenses",12),
    update("expenses",{id:15,order_id:4,amount:-6})
  ]};
  const preview=a.preview(req);
  assert.equal(preview.work.indexUpdates,6);
  assert.deepEqual(query(a,"A").row,first.row);
  a.apply(req);b.apply(req);
  for(const customer of ["A","B","missing"])assert.deepEqual(query(a,customer).row,query(b,customer).row);
  assert.deepEqual(active(a),[]);
  assert.equal(query(a,"A").row,null);
  assert.equal(query(a,"B").row.profit,"159");
  assert.throws(()=>a.query({relation:"customer_profit",key:{customer:"A"},expectedRevision:0}),/revision conflict/);
  const before=a.query({relation:"customer_profit",key:{customer:"B"},materialize:true});
  assert.deepEqual(before.row,query(b,"B").row);
  assert.equal(active(a).length,3);
  const next={expectedRevision:1,changes:[update("expenses",{id:11,order_id:1,amount:6})]};
  assert.deepEqual(a.apply(next).counts,b.apply(next).counts);
  assert.deepEqual(query(a,"B").row,query(b,"B").row);
});

test("composite key permutations and self-joins use primary storage without extra buckets",()=>{
  const model=`relation a(k:int,t:text,v:int) key(k,t);
    relation b(t:text,k:int,w:int) key(t,k);
    join j from a,b on (left.t,right.t),(left.k,right.k) select sum:int=left.v+right.w;
    join self from a,a on (left.t,right.t),(left.k,right.k) select product:int=left.v*right.v;`;
  const e=createNativeRelations(model,{initial:{
    a:[{k:1,t:"x",v:2},{k:2,t:"x",v:3}],b:[{k:1,t:"x",w:5}]
  }});
  const key={left_k:1,left_t:"x",right_t:"x",right_k:1};
  assert.equal(e.query({relation:"j",key}).row.sum,"7");
  assert.deepEqual(active(e),[]);
  e.query({relation:"j",limit:0});e.query({relation:"self",limit:0});
  assert.equal(e.describe().indexes,0);
  assert.equal(e.describe().primaryAccesses,2);
  const result=e.apply({expectedRevision:0,changes:[
    update("a",{k:1,t:"x",v:4}),update("b",{k:2,t:"x",w:6}),
    {relation:"b",op:"delete",key:{k:1,t:"x"}}
  ]});
  assert.equal(result.work.indexUpdates,0);
  assert.equal(e.query({relation:"j",key}).row,null);
  assert.equal(e.query({relation:"j",key:{left_k:2,left_t:"x",right_t:"x",right_k:2}}).row.sum,"9");
  assert.equal(e.query({relation:"self",key:{left_k:1,left_t:"x",right_k:1,right_t:"x"}}).row.product,"16");
  const fields=e.describe().relations.find(r=>r.name==="j").fields;
  assert.throws(()=>fields.pop(),TypeError);
});

test("point demand through projections, one-sided computed restrictions and mixed-side fallback agrees with materialization",()=>{
  const model=`relation a(id:int,k:int,v:int) key(id);
    relation b(id:int,k:int,v:int) key(id);
    derive aa from a where row.v >= 0 select k:int=row.k, twice:int=row.v*2;
    join j from aa,b on (left.k,right.k) where right.v>0 select twice:int=left.twice,
      combined:int=left.twice+right.v;
    group selected from j by code:int=row.twice+1 aggregate total=sum(row.combined),n=count();
    group mixed from j by code:int=row.combined aggregate total=sum(row.twice),n=count();
    group global from j aggregate n=count();`;
  const init={a:[{id:1,k:9,v:2},{id:2,k:9,v:-1},{id:3,k:8,v:2}],
    b:[{id:1,k:9,v:3},{id:2,k:9,v:5},{id:3,k:8,v:1}]};
  const a=createNativeRelations(model,{initial:init}),b=createNativeRelations(model,{initial:init});
  const key={code:5};
  const selected=a.query({relation:"selected",key});
  assert.deepEqual(selected.row,{code:"5",total:"21",n:"3"});
  assert.deepEqual(active(a),[]);
  assert.equal(selected.work.materializedFallbacks,0);
  for(const name of ["selected","mixed","global"])b.query({relation:name,limit:0});
  for(const code of [4,5,6,7,9,10]){
    const key={code};
    assert.deepEqual(a.query({relation:"mixed",key}).row,b.query({relation:"mixed",key}).row);
  }
  assert.ok(active(a).includes("j"));
  assert.equal(active(a).includes("mixed"),false);
  assert.equal(a.query({relation:"global",key:{}}).row.n,"3");
  const req={expectedRevision:0,changes:[update("a",{id:1,k:8,v:4}),update("b",{id:3,k:8,v:10})]};
  a.apply(req);b.apply(req);
  for(const code of [5,7,9,14,18]){
    const key={code};
    for(const relation of ["mixed","selected"])assert.deepEqual(a.query({relation,key}).row,b.query({relation,key}).row);
  }
  assert.equal(createNativeRelations(model).query({relation:"global",key:{}}).row.n,"0");
});

test("demand-built indexes observe durable changes from other sessions without materializing views",t=>{
  const directory=mkdtempSync(path.join(tmpdir(),"gs-relation-demand-"));
  t.after(()=>rmSync(directory,{recursive:true,force:true}));
  const a=openNativeRelationsStore(directory,source,{initial}),b=openNativeRelationsStore(directory,source);
  const first=query(a,"A");
  const commit=b.apply({expectedRevision:0,changes:[update("expenses",{id:10,order_id:1,amount:20})]});
  const next=query(a,"A");
  assert.equal(next.replayed,1);assert.equal(next.headHash,commit.headHash);
  assert.equal(next.row.profit,String(BigInt(first.row.profit)-10n));
  assert.equal(next.work.indexBuilds,0);assert.deepEqual(active(a),[]);
});

test("secondary buckets adapt to actual multiplicity without changing lookup semantics",()=>{
  const model="relation a(id:int,k:int,v:int) key(id); group g from a by k:int=row.k aggregate total=sum(row.v),n=count();";
  const e=createNativeRelations(model,{initial:{a:[{id:1,k:8,v:4},{id:2,k:9,v:5}]}});
  const read=k=>e.query({relation:"g",key:{k}}).row;
  assert.equal(read(8).total,"4");
  assert.deepEqual(e.storageStats(),{revision:0,baseRows:2,derivedRows:0,indexes:1,indexEntries:2,singletonBuckets:2,multipleBuckets:0});
  e.apply({expectedRevision:0,changes:[update("a",{id:3,k:8,v:-2})]});
  assert.deepEqual(read(8),{k:"8",total:"2",n:"2"});
  assert.equal(e.storageStats().multipleBuckets,1);
  e.apply({expectedRevision:1,changes:[erase("a",1)]});
  assert.deepEqual(read(8),{k:"8",total:"-2",n:"1"});
  assert.equal(e.storageStats().multipleBuckets,0);
  e.apply({expectedRevision:2,changes:[erase("a",3)]});
  assert.equal(read(8),null);assert.equal(e.storageStats().singletonBuckets,1);
});

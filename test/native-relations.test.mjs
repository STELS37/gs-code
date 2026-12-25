import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {Client} from "../src/zero-dep-mcp-client.mjs";
import {StdioClientTransport} from "../scripts/dev-js-tests/stdio-fixture.mjs";
import {fileURLToPath} from "node:url";
import {compileNativeRelations,createNativeRelations} from "../src/native-relations.mjs";

const source=readFileSync(new URL("../examples/native-logistics-relations.gs",import.meta.url),"utf8");
const ordered=rows=>rows.slice().sort((a,b)=>a.customer<b.customer?-1:a.customer>b.customer?1:0);
const initial={orders:[{id:1,customer:"A",revenue:20,completed:true},{id:2,customer:"B",revenue:30,completed:true}],
  expenses:[{id:10,order_id:1,amount:4},{id:11,order_id:1,amount:5}]};
const query=(e,relation)=>e.query({relation,limit:1000}).rows;
test("one declarative model preserves the exact fingerprint and activates only demanded ancestors",()=>{
  const model=compileNativeRelations(source),e=createNativeRelations(model,{initial});
  assert.deepEqual(compileNativeRelations(structuredClone(model)),model);
  assert.equal(e.describe().relations.filter(r=>r.materialized).length,2);
  assert.deepEqual(query(e,"customer_profit"),[{customer:"A",revenue:"20",cost:"9",profit:"11",orders:"1"}]);
  assert.equal(e.describe().indexes,0);assert.equal(e.describe().primaryAccesses,2);
  assert.equal(e.describe().relations.find(r=>r.name==="pending_orders").materialized,false);
  const req={expectedRevision:0,changes:[
    {relation:"orders",op:"upsert",row:{id:1,customer:"C",revenue:40,completed:true}},
    {relation:"expenses",op:"upsert",row:{id:10,order_id:2,amount:6}},
    {relation:"expenses",op:"upsert",row:{id:12,order_id:1,amount:8}}]};
  const preview=e.preview(req);
  assert.equal(e.describe().revision,0);
  assert.equal(query(e,"customer_profit")[0].profit,"11");
  const r=e.apply(req);
  assert.equal(r.revision,1);assert.deepEqual(preview.changes,r.changes);
  assert.deepEqual(ordered(query(e,"customer_profit")),[
    {customer:"B",revenue:"30",cost:"6",profit:"24",orders:"1"},
    {customer:"C",revenue:"40",cost:"13",profit:"27",orders:"1"}]);
  assert.equal(r.work.dormant,1);
  assert.equal(query(e,"pending_orders")[0].orders,"0");
  assert.throws(()=>e.apply(req),/revision conflict/);
  assert.throws(()=>e.apply({expectedRevision:1,changes:[
    {relation:"expenses",op:"delete",key:{id:11}},
    {relation:"orders",op:"upsert",row:{id:2,customer:"B",revenue:2.5,completed:true}}]}),/invalid int/);
  assert.equal(e.describe().revision,1);
  assert.equal(e.query({relation:"expense_total",key:{order_id:1}}).row.cost,"13");
});
test("shared join indexes, read-set filtering and hidden zero-sum membership survive atomic changes",()=>{
  const model=`relation a(id:int,k:int,v:int,unused:text) key(id);
    relation b(id:int,k:int) key(id);
    join j from a,b on (left.k,right.k) select v:int = left.v;
    join j2 from a,b on (left.k,right.k) select v:int = left.v;
    group g from j by k:int = row.right_id aggregate total = sum(row.v);
    group global from j aggregate total = sum(row.v), n = count();`;
  const e=createNativeRelations(model,{initial:{a:[{id:1,k:1,v:0,unused:"x"}],b:[{id:9,k:1}]}});
  query(e,"g");query(e,"j2");query(e,"global");
  assert.equal(e.describe().indexes,2);
  let r=e.apply({expectedRevision:0,changes:[{relation:"a",op:"upsert",row:{id:1,k:1,v:0,unused:"y"}}]});
  assert.equal(r.work.evaluated,0);assert.equal(r.work.skipped,2);assert.equal(r.work.joinPairs,0);
  r=e.apply({expectedRevision:1,changes:[{relation:"a",op:"upsert",row:{id:2,k:1,v:0,unused:"z"}}]});
  assert.equal(r.work.indexUpdates,1);assert.equal(r.counts.g,undefined);
  assert.equal(query(e,"global")[0].n,"2");
  e.apply({expectedRevision:2,changes:[{relation:"a",op:"delete",key:{id:1}}]});
  assert.equal(query(e,"g").length,1);
  e.apply({expectedRevision:3,changes:[{relation:"a",op:"delete",key:{id:2}}]});
  assert.equal(query(e,"g").length,0);
  assert.deepEqual(query(e,"global"),[{total:"0",n:"0"}]);
});
test("delta graph equals an independent full recomputation across mixed insert, delete, and update batches",()=>{
  const e=createNativeRelations(source),orders=new Map(),expenses=new Map();
  let rng=37;
  const next=n=>{rng=(Math.imul(rng,1664525)+1013904223)>>>0;return (rng>>>8)%n;};
  query(e,"customer_profit");
  function expected(){
    const costs=new Map(),customers=new Map();
    for(const row of expenses.values())costs.set(row.order_id,(costs.get(row.order_id)??0n)+BigInt(row.amount));
    for(const row of orders.values())if(row.completed&&costs.has(row.id)){
      const group=customers.get(row.customer)??{revenue:0n,cost:0n,orders:0n};
      group.revenue+=BigInt(row.revenue);group.cost+=costs.get(row.id);group.orders++;
      customers.set(row.customer,group);
    }
    return ordered([...customers].map(([customer,g])=>({customer,revenue:String(g.revenue),cost:String(g.cost),
      profit:String(g.revenue-g.cost),orders:String(g.orders)})));
  }
  let revision=0;
  for(let i=0;i<40;i++){
    const changes=[];
    for(let j=0;j<5;j++){
      const relation=next(2)?"orders":"expenses",table=relation==="orders"?orders:expenses,id=next(25);
      if(next(4)===0){changes.push({relation,op:"delete",key:{id}});table.delete(id);}
      else{
        const row=relation==="orders"?{id,customer:"C"+next(5),revenue:next(200)-50,completed:next(3)!==0}:
          {id,order_id:next(25),amount:next(40)-10};
        changes.push({relation,op:"upsert",row});table.set(id,row);
      }
    }
    const r=e.apply({expectedRevision:revision,changes,limit:0});revision=r.revision;
    assert.deepEqual(ordered(query(e,"customer_profit")),expected());
  }
});
test("standard MCP exposes the same declarative session without dumping unrelated rows",async()=>{
  const entry=fileURLToPath(new URL("../src/mcp-stdio.mjs",import.meta.url));
  const model=fileURLToPath(new URL("../examples/native-logistics-relations.gs",import.meta.url));
  const client=new Client({name:"relations-test",version:"1.0.0"});
  const call=async(name,args)=>{
    const r=await client.callTool({name,arguments:args});assert.notEqual(r.isError,true,JSON.stringify(r));return r.structuredContent;
  };
  try{
    await client.connect(new StdioClientTransport({command:process.execPath,args:[entry,"--native-relations",model]}));
    const desc=await call("gs_relations_describe",{includeModel:false});
    assert.equal(desc.model,undefined);assert.equal(desc.revision,0);
    await call("gs_relations_query",{relation:"customer_profit",limit:0});
    const changes=[{relation:"orders",op:"upsert",row:{id:1,customer:"A",revenue:100,completed:true}},
      {relation:"expenses",op:"upsert",row:{id:1,order_id:1,amount:37}}];
    const r=await call("gs_relations_apply",{expectedRevision:0,changes,limit:0});
    assert.equal(r.revision,1);assert.equal(r.changes.length,0);
    assert.equal((await call("gs_relations_query",{relation:"customer_profit",key:{customer:"A"}})).row.profit,"63");
  }finally{await client.close();}
});

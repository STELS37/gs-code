import assert from "node:assert/strict";
import {performance} from "node:perf_hooks";
import {readFileSync} from "node:fs";
import {compileNativeRelations,createNativeRelations} from "../src/native-relations.mjs";
const size=Number(process.argv[2]??100000),rounds=Number(process.argv[3]??9);
if(!Number.isSafeInteger(size)||size<1||!Number.isSafeInteger(rounds)||rounds<1)throw new Error("Expected positive size and rounds");
const model=compileNativeRelations(readFileSync(new URL("../examples/native-logistics-relations.gs",import.meta.url),"utf8"));
const orders=Array.from({length:size},(_,id)=>({id,customer:"C"+(id%1000),revenue:1000,completed:true}));
const expenses=Array.from({length:size},(_,id)=>({id,order_id:id,amount:300}));
let t=performance.now();
const engine=createNativeRelations(model,{initial:{orders,expenses}});
const initialMs=performance.now()-t;
t=performance.now();engine.query({relation:"customer_profit",limit:0});
const materializeMs=performance.now()-t;
const updates=[],scans=[];
let work,revision=0;
function fullReference(){
  const costs=new Map(),profits=new Map();
  for(const expense of expenses)costs.set(expense.order_id,(costs.get(expense.order_id)??0n)+BigInt(expense.amount));
  for(const order of orders)if(order.completed&&costs.has(order.id)){
    const previous=profits.get(order.customer)??0n;
    profits.set(order.customer,previous+BigInt(order.revenue)-costs.get(order.id));
  }
  return profits;
}
for(let i=0;i<rounds;i++){
  const id=(i*9973)%size,row={...expenses[id],amount:301+i};
  const req={expectedRevision:revision,changes:[{relation:"expenses",op:"upsert",row}],limit:0};
  t=performance.now();const result=engine.apply(req);updates.push(performance.now()-t);
  work=result.work;revision=result.revision;expenses[id]=row;
  assert.equal(work.evaluated,3);assert.equal(work.joinPairs,1);assert.equal(work.dormant,1);
  t=performance.now();const reference=fullReference();scans.push(performance.now()-t);
  const customer=orders[id].customer;
  assert.equal(engine.query({relation:"customer_profit",key:{customer}}).row.profit,String(reference.get(customer)));
}
const median=xs=>[...xs].sort((a,b)=>a-b)[Math.floor(xs.length/2)];
console.log(JSON.stringify({orders:size,expenses:size,rounds,initialMs,materializeMs,
  medianDeltaMs:median(updates),medianReferenceFullScanMs:median(scans),
  work,scope:"Resident synthetic keyed relations with one expense update. Delta timing includes validation and commit in memory, but not initial indexing, durable IO, transport or AI inference. Reference computes all customer profits from both entire base relations."},null,2));

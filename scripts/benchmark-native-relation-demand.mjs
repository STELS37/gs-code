import assert from "node:assert/strict";
import {performance} from "node:perf_hooks";
import {readFileSync} from "node:fs";
import {compileNativeRelations,createNativeRelations} from "../src/native-relations.mjs";
const n=Number(process.argv[2]??100000),customers=Number(process.argv[3]??1000),rounds=Number(process.argv[4]??21);
if(!Number.isSafeInteger(n)||n<1||!Number.isSafeInteger(customers)||customers<1||!Number.isSafeInteger(rounds)||rounds<1)
  throw new Error("Expected positive row count, customer count and rounds");
const model=compileNativeRelations(readFileSync(new URL("../examples/native-logistics-relations.gs",import.meta.url),"utf8"));
const initial={orders:Array.from({length:n},(_,id)=>({id,customer:"C"+id%customers,revenue:1000,completed:true})),
  expenses:Array.from({length:n},(_,id)=>({id,order_id:id,amount:300}))};
const median=xs=>xs.sort((a,b)=>a-b)[Math.floor(xs.length/2)];
function run(materialize){
  const engine=createNativeRelations(model,{initial});
  let t=performance.now();
  const first=engine.query({relation:"customer_profit",key:{customer:"C0"},materialize});
  const firstMs=performance.now()-t;
  assert.equal(first.row.profit,String(BigInt(Math.ceil(n/customers))*700n));
  const updates=[],reads=[];let revision=0,last;
  for(let i=0;i<rounds;i++){
    const id=(i*9973)%n,customer=id%customers,amount=301+i;
    const req={expectedRevision:revision,changes:[{relation:"expenses",op:"upsert",row:{id,order_id:id,amount}}],limit:0};
    t=performance.now();const result=engine.apply(req);updates.push(performance.now()-t);
    revision=result.revision;
    t=performance.now();last=engine.query({relation:"customer_profit",key:{customer:"C"+customer}});reads.push(performance.now()-t);
    assert.equal(last.revision,revision);
  }
  return {firstMs,firstWork:first.work,medianReadMs:median(reads),medianUpdateMs:median(updates),resident:engine.storageStats(),last:last.row};
}
const materialized=run(true),demand=run(false);
assert.deepEqual(demand.last,materialized.last);
console.log(JSON.stringify({rowsPerBase:n,customers,rounds,materialized,demand,
  scope:"Same resident engine and source, explicit full view activation versus exact-key demand. Base loading excluded from first-query timing. Resident counts are logical rows and buckets, not heap bytes. Warm fully materialized reads are expected to be cheaper than recomputing a requested group. Updates are in-memory, without durable IO or transport."},null,2));

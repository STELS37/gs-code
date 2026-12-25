import assert from "node:assert/strict";
import {performance} from "node:perf_hooks";
import {readFileSync} from "node:fs";
import {compileNativeRelations,createNativeRelations} from "../src/native-relations.mjs";
const n=Number(process.argv[2]??100000),customers=Number(process.argv[3]??1000),
  rounds=Number(process.argv[4]??1000),hot=Number(process.argv[5]??16);
if([n,customers,rounds,hot].some(x=>!Number.isSafeInteger(x)||x<1)||customers>n||hot>=customers)
  throw new Error("Expected positive dimensions, hot < customers <= rows");
const model=compileNativeRelations(readFileSync(new URL("../examples/native-logistics-relations.gs",import.meta.url),"utf8"));
const initial={orders:Array.from({length:n},(_,id)=>({id,customer:"C"+id%customers,revenue:1000,completed:true})),
  expenses:Array.from({length:n},(_,id)=>({id,order_id:id,amount:300}))};
const workload=Array.from({length:rounds},(_,i)=>{
  const read=i%hot;
  const id=i%20===0?read:hot+i%(customers-hot);
  return {read,id,amount:301+i};
});
const median=xs=>[...xs].sort((a,b)=>a-b)[Math.floor(xs.length/2)];
function run(enabled){
  const e=createNativeRelations(model,{initial,residency:enabled?{incremental:false}:{pointMemo:false,incremental:false}});
  const query=customer=>e.query({relation:"customer_profit",key:{customer:"C"+customer}});
  // Both modes have the same warm secondary indexes before measuring.
  const t=performance.now();
  for(let pass=0;pass<2;pass++)for(let c=0;c<hot;c++)query(c);
  const warmupMs=performance.now()-t;
  const reads=[],writes=[],results=[];
  let hits=0,revision=0;
  for(const {id,amount,read} of workload){
    let t=performance.now();
    const update=e.apply({expectedRevision:revision,changes:[{relation:"expenses",op:"upsert",row:{id,order_id:id,amount}}],limit:0});
    writes.push(performance.now()-t);revision=update.revision;
    t=performance.now();const result=query(read);reads.push(performance.now()-t);
    hits+=result.work.memoHits;results.push(result.row);
  }
  return {warmupMs,medianReadMs:median(reads),totalReadMs:reads.reduce((s,x)=>s+x,0),
    medianWriteMs:median(writes),totalWriteMs:writes.reduce((s,x)=>s+x,0),hits,
    resident:e.storageStats(),residency:e.residencyStats(),results};
}
const a=run(false),b=run(true);
assert.deepEqual(a.results,b.results);
const {results:ar,...baseline}=a,{results:br,...adaptive}=b;
console.log(JSON.stringify({rowsPerBase:n,customers,rounds,hot,baseline,adaptive,
  speedup:a.totalReadMs/b.totalReadMs,combinedSpeedup:(a.totalReadMs+a.totalWriteMs)/(b.totalReadMs+b.totalWriteMs),
  scope:"Same resident point-query engine with adaptive memo disabled/enabled. All reads checked against the uncached execution. Initial loading, warmup and IO excluded from measured workload. Estimated memo bytes are accounting units, not measured heap usage."},null,2));

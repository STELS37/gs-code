import assert from "node:assert/strict";
import {performance} from "node:perf_hooks";
import {readFileSync} from "node:fs";
import {compileNativeRelations,createNativeRelations} from "../src/native-relations.mjs";
const n=Number(process.argv[2]??100000),customers=Number(process.argv[3]??100),
  rounds=Number(process.argv[4]??1000),hot=Number(process.argv[5]??16);
if([n,customers,rounds,hot].some(x=>!Number.isSafeInteger(x)||x<1)||hot>=customers||customers>n)
  throw new Error("Expected positive dimensions, hot < customers <= rows");
const model=compileNativeRelations(readFileSync(new URL("../examples/native-logistics-relations.gs",import.meta.url),"utf8"));
const initial={orders:Array.from({length:n},(_,id)=>({id,customer:"C"+id%customers,revenue:1000,completed:true})),
  expenses:Array.from({length:n},(_,id)=>({id,order_id:id,amount:300}))};
const median=xs=>[...xs].sort((a,b)=>a-b)[Math.floor(xs.length/2)];
function run(incremental,hotEvery){
  const e=createNativeRelations(model,{initial,residency:{incremental,adaptive:false}});
  const query=customer=>e.query({relation:"customer_profit",key:{customer:"C"+customer}});
  const started=performance.now();
  for(let pass=0;pass<2;pass++)for(let c=0;c<hot;c++)query(c);
  const warmupMs=performance.now()-started;
  const reads=[],writes=[],results=[];
  let hits=0,revision=0,contributions=0,groupRows=0,incrementalPatches=0,incrementalFallbacks=0;
  for(let i=0;i<rounds;i++){
    const read=i%hot,owner=i%hotEvery===0?read:hot+i%(customers-hot);
    const id=owner+customers*(Math.floor(i/hot)%Math.floor(n/customers)),amount=301+i;
    let t=performance.now();
    const update=e.apply({expectedRevision:revision,changes:[{relation:"expenses",op:"upsert",row:{id,order_id:id,amount}}],limit:0});
    writes.push(performance.now()-t);revision=update.revision;
    contributions+=update.work.incrementalContributions;incrementalPatches+=update.work.incrementalPatches;
    incrementalFallbacks+=update.work.incrementalFallbacks;
    t=performance.now();const result=query(read);reads.push(performance.now()-t);
    hits+=result.work.memoHits;groupRows+=result.work.groupRows;results.push(result.row);
  }
  return {warmupMs,medianReadMs:median(reads),totalReadMs:reads.reduce((s,x)=>s+x,0),
    medianWriteMs:median(writes),totalWriteMs:writes.reduce((s,x)=>s+x,0),hits,
    queryGroupRows:groupRows,incrementalContributions:contributions,incrementalPatches,incrementalFallbacks,
    resident:e.storageStats(),memo:e.residencyStats().pointMemo,results};
}
const output=[];
for(const hotEvery of [1,20]){
  const baseline=run(false,hotEvery),incremental=run(true,hotEvery);
  assert.deepEqual(incremental.results,baseline.results);
  const {results:a,...before}=baseline,{results:b,...after}=incremental;
  output.push({hotChangeEvery:hotEvery,before,after,
    combinedSpeedup:(before.totalReadMs+before.totalWriteMs)/(after.totalReadMs+after.totalWriteMs)});
}
console.log(JSON.stringify({rowsPerBase:n,customers,rounds,hot,output,
  scope:"In-memory resident point-query engine. Before uses dependency invalidation; after maintains admitted aggregate rows by sparse deltas. Each mutation is followed by a point query; both modes have warm indexes and admitted hot rows. All results compared. Timings exclude warmup, base loading, durable IO and transport. Cache bytes are accounting estimates."},null,2));

import assert from "node:assert/strict";
import {performance} from "node:perf_hooks";
import {readFileSync} from "node:fs";
import {compileNativeRelations,createNativeRelations} from "../src/native-relations.mjs";
const n=Number(process.argv[2]??20000),customers=Number(process.argv[3]??200),
  writes=Number(process.argv[4]??1000),hot=Number(process.argv[5]??8),rounds=Number(process.argv[6]??5);
if([n,customers,writes,hot,rounds].some(x=>!Number.isSafeInteger(x)||x<1)||hot>=customers||customers>n)
  throw new Error("Expected positive dimensions and hot < customers <= rows");
const model=compileNativeRelations(readFileSync(new URL("../examples/native-logistics-relations.gs",import.meta.url),"utf8"));
const initial={orders:Array.from({length:n},(_,id)=>({id,customer:"C"+id%customers,revenue:1000,completed:true})),
  expenses:Array.from({length:n},(_,id)=>({id,order_id:id,amount:300}))};
function run(adaptive,burst){
  const e=createNativeRelations(model,{initial,residency:{adaptive}});
  const query=c=>e.query({relation:"customer_profit",key:{customer:"C"+c}});
  for(let pass=0;pass<3;pass++)for(let c=0;c<hot;c++)query(c);
  const results=[];
  let revision=0,readMs=0,writeMs=0,groupRows=0,work=0,hits=0,suspensions=0,reads=0;
  function read(c){
    const start=performance.now(),r=query(c);
    readMs+=performance.now()-start;results.push(r.row);reads++;
    groupRows+=r.work.groupRows;hits+=r.work.memoHits;
  }
  for(let i=0;i<writes;i++){
    const c=i%hot,id=c+customers*(Math.floor(i/hot)%Math.floor(n/customers));
    const start=performance.now(),r=e.apply({expectedRevision:revision,changes:[{relation:"expenses",op:"upsert",row:{id,order_id:id,amount:301+i}}],limit:0});
    writeMs+=performance.now()-start;revision=r.revision;
    work+=r.work.incrementalWork;suspensions+=r.work.adaptiveSuspensions;
    if(!burst)read(c);
  }
  const retainedDuringWrites=e.residencyStats().pointMemo.managedEntries;
  if(burst)for(let pass=0;pass<3;pass++)for(let c=0;c<hot;c++)read(c);
  return {readMs,writeMs,totalMs:readMs+writeMs,work,groupRows,hits,suspensions,reads,retainedDuringWrites,
    finalManaged:e.residencyStats().pointMemo.managedEntries,derivedRows:e.storageStats().derivedRows,results};
}
const median=xs=>[...xs].sort((a,b)=>a-b)[Math.floor(xs.length/2)];
const output=[];
for(const burst of [false,true]){
  const before=[],after=[];
  for(let i=0;i<rounds;i++){
    const a=i%2?run(true,burst):run(false,burst),b=i%2?run(false,burst):run(true,burst);
    assert.deepEqual(a.results,b.results);
    before.push(i%2?b:a);after.push(i%2?a:b);
  }
  function summarize(samples){
    const {results,...row}=samples[0];
    for(const k of ["readMs","writeMs","totalMs"])row[k]=median(samples.map(s=>s[k]));
    return row;
  }
  const baseline=summarize(before),adaptive=summarize(after);
  output.push({workload:burst?"write-burst-then-reads":"interleaved-hot-reads",baseline,adaptive,
    combinedSpeedup:baseline.totalMs/adaptive.totalMs,writeSpeedup:baseline.writeMs/adaptive.writeMs});
}
console.log(JSON.stringify({rowsPerBase:n,customers,writes,hot,rounds,output,
  scope:"Static incremental maintenance versus adaptive maintenance, same relation engine. Median of alternating runs; warmed initial indexes and point results. All returned rows compared. No durable IO, transport, initial load or warmup included."},null,2));

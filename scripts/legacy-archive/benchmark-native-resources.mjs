import assert from "node:assert/strict";
import {performance} from "node:perf_hooks";
import {createNativeResourcePool} from "../src/native-resources.mjs";
import {compileNativeRelations,createNativeRelations} from "../src/native-relations.mjs";
import {createNativeVerifier} from "../src/native-proof.mjs";
import {compileNative} from "../src/native-language.mjs";
const rows=Number(process.argv[2]??50000),sessions=Number(process.argv[3]??4),budgetMiB=Number(process.argv[4]??8);
if(!Number.isSafeInteger(rows)||rows<100||!Number.isSafeInteger(sessions)||sessions<2||!Number.isSafeInteger(budgetMiB)||budgetMiB<1)
  throw new Error("Expected rows >= 100, sessions >= 2 and positive MiB");
const resources=createNativeResourcePool({maxBytes:1024*1024*1024});
const model=compileNativeRelations("relation facts(id:int,k:int,v:int) key(id); group sums from facts by k:int=row.k aggregate s=sum(row.v);");
const initial={facts:Array.from({length:rows},(_,id)=>({id,k:id%500,v:id%7}))};
const engines=Array.from({length:sessions},()=>createNativeRelations(model,{initial,resources}));
const program=compileNative(Array.from({length:250},(_,i)=>"fn f"+i+"(x:int,y:int) -> int requires x<=y && y<="+i+" ensures result<="+i+" = x;").join("\n"));
const verifier=await createNativeVerifier({solver:"native",resources});
const q={relation:"sums",key:{k:7}},expected=[];
function heap(){
  if(!global.gc)return undefined;
  for(let i=0;i<3;i++)global.gc();
  return process.memoryUsage().heapUsed;
}
function snapshot(){
  return {accounting:resources.stats(),heapUsed:heap(),baseRows:engines.reduce((n,e)=>n+e.storageStats().baseRows,0),
    derivedRows:engines.reduce((n,e)=>n+e.storageStats().derivedRows,0),
    retainedIndexes:engines.reduce((n,e)=>n+e.storageStats().indexes,0),
    pointResults:engines.reduce((n,e)=>n+e.residencyStats().pointMemo.entries,0)};
}
try{
  for(const e of engines){
    expected.push(e.query(q).row);e.query(q);assert.equal(e.query(q).work.memoHits,1);
  }
  const proof=await verifier.checkProgram(program);assert.equal(proof.status,"proven");
  const before=snapshot();
  const t=performance.now();resources.setBudget(budgetMiB*1024*1024);const reclaimMs=performance.now()-t;
  const after=snapshot();
  let hits=0;
  for(let i=0;i<engines.length;i++){
    const result=engines[i].query(q);
    assert.deepEqual(result.row,expected[i]);hits+=result.work.memoHits;
  }
  const post=await verifier.checkProgram(program);assert.equal(post.status,"proven");
  const final=snapshot();
  console.log(JSON.stringify({rows,sessions,budgetMiB,before,after,final,reclaimMs,hotReadHits:hits,
    proofChecksAfterPressure:post.checked,heapReleased:before.heapUsed===undefined?undefined:before.heapUsed-after.heapUsed,
    scope:"Same process and live base facts before and after reducing only disposable cache capacity. HeapUsed measured after explicit GC when launched with --expose-gc; this is an experimental V8 heap measurement, not RSS or a hard process limit. Authoritative rows and proof results are verified after reclamation. No durable IO or transport."},null,2));
}finally{await verifier.close();}

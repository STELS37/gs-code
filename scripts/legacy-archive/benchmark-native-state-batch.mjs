import assert from "node:assert/strict";
import {mkdtempSync,rmSync,readFileSync} from "node:fs";
import {tmpdir} from "node:os";
import path from "node:path";
import {performance} from "node:perf_hooks";
import {compileNativeState,verifyNativeState} from "../src/native-state.mjs";
import {openNativeStateStore} from "../src/native-state-store.mjs";
const count=Number(process.argv[2]??1000),rounds=Number(process.argv[3]??5);
if(!Number.isSafeInteger(count)||count<1||!Number.isSafeInteger(rounds)||rounds<1)throw new Error("Expected positive operation and round counts");
const model=compileNativeState(readFileSync(new URL("../examples/native-ledger-state.gs",import.meta.url),"utf8"));
assert.equal((await verifyNativeState(model)).status,"proven");
const steps=Array.from({length:count},()=>({operation:"transfer",arguments:{amount:1}}));
const initial={balance:String(count),savings:"0",frozen:false};
const dir=mkdtempSync(path.join(tmpdir(),"gs-state-batch-bench-"));
const rows=[];
function run(mode,i){
  const db=openNativeStateStore(path.join(dir,mode+i+".sqlite"),model);
  try{
    db.initialize(initial);
    let result,writes=0;
    const start=performance.now();
    if(mode==="batch"){
      result=db.apply({expectedRevision:0,steps});writes=result.writtenFields;
    }else{
      for(let j=0;j<count;j++){
        result=db.apply({expectedRevision:j,...steps[j]});
        assert.equal(result.status,"applied");
        writes+=result.writtenFields;
      }
    }
    const ms=performance.now()-start;
    assert.equal(result.status,"applied");
    const final=db.snapshot();
    assert.deepEqual(final.state,{balance:"0",savings:String(count),frozen:false});
    assert.deepEqual(final.state,result.state);
    assert.equal(final.revision,mode==="batch"?1:count);
    assert.equal(writes,mode==="batch"?2:2*count);
    return {ms,writes,state:final.state,stateHash:final.stateHash,commits:final.revision};
  }finally{db.close();}
}
const median=xs=>{const a=[...xs].sort((x,y)=>x-y),i=Math.floor(a.length/2);return a.length%2?a[i]:(a[i-1]+a[i])/2;};
try{
  for(let i=0;i<rounds;i++){
    let sequential,batch;
    if(i%2){batch=run("batch",i);sequential=run("sequential",i);}
    else{sequential=run("sequential",i);batch=run("batch",i);}
    assert.deepEqual(sequential.state,batch.state);assert.equal(sequential.stateHash,batch.stateHash);
    rows.push({sequential,batch});
  }
  console.log(JSON.stringify({operations:count,rounds,medianMs:{sequential:median(rows.map(r=>r.sequential.ms)),batch:median(rows.map(r=>r.batch.ms))},
    medianSpeedup:median(rows.map(r=>r.sequential.ms/r.batch.ms)),
    commits:{sequential:count,batch:1},fieldWrites:{sequential:count*2,batch:2},
    parity:"Identical final state and state hash; every operation still checks declared guarantees.",
    scope:"Local SQLite with WAL and synchronous FULL; sequential individually durable commits versus one atomic batch of the same operations. Different intermediate visibility and failure semantics; excludes setup and solver time. Field writes are SQL row updates, not physical disk IO."
  },null,2));
}finally{rmSync(dir,{recursive:true,force:true});}

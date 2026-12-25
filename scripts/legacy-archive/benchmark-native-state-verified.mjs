// Compare the same interpreter with and without compile-time discharge.
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {performance} from "node:perf_hooks";
import {compileNativeState,compileVerifiedNativeState,batchNativeState} from "../src/native-state.mjs";
const count=Number(process.argv[2]??50000),rounds=Number(process.argv[3]??7);
if(!Number.isSafeInteger(count)||count<1||!Number.isSafeInteger(rounds)||rounds<1)throw new Error("Expected positive counts");
const model=compileNativeState(readFileSync(new URL("../examples/native-ledger-state.gs",import.meta.url),"utf8"));
const t=performance.now(),execution=await compileVerifiedNativeState(model,{solver:"native"}),proofMs=performance.now()-t;
assert.equal(execution.proof.status,"proven");assert.equal(execution.proof.externalChecked,0);
const steps=Array.from({length:count},()=>({operation:"transfer",arguments:{amount:1}}));
const initial={balance:String(count),savings:"0",frozen:false};
const run=input=>{const t=performance.now();const result=batchNativeState(input,initial,steps);return {ms:performance.now()-t,result};};
const rows=[];
for(let i=0;i<rounds;i++){
  let checked,compiled;
  if(i%2){compiled=run(execution);checked=run(model);}else{checked=run(model);compiled=run(execution);}
  assert.equal(checked.result.status,"ok");assert.equal(compiled.result.status,"ok");
  assert.deepEqual(checked.result.after,compiled.result.after);
  assert.deepEqual(compiled.result.after,{balance:"0",savings:String(count),frozen:false});
  const a=checked.result.execution,b=compiled.result.execution;
  assert.equal(a.invariantsEvaluated,2+count*2);
  assert.equal(a.postconditionsEvaluated,count*3);
  assert.equal(b.invariantsEvaluated,2);
  assert.equal(b.postconditionsEvaluated,0);
  assert.equal(b.invariantsProven,count*2);
  assert.equal(b.postconditionsProven,count*3);
  rows.push({checkedMs:checked.ms,compiledMs:compiled.ms,checked:a,compiled:b});
}
const median=xs=>{const a=[...xs].sort((x,y)=>x-y),i=Math.floor(a.length/2);return a.length%2?a[i]:(a[i-1]+a[i])/2;};
console.log(JSON.stringify({operations:count,rounds,proofMs,
  medianMs:{checked:median(rows.map(r=>r.checkedMs)),compiled:median(rows.map(r=>r.compiledMs))},
  medianSpeedup:median(rows.map(r=>r.checkedMs/r.compiledMs)),
  execution:{checked:rows[0].checked,compiled:rows[0].compiled},
  parity:"Same final state across all rounds; input preconditions checked in both paths.",
  scope:"Same deterministic integer-state interpreter; one in-memory atomic batch; proof cost reported separately; no IO, external solver, persistent cache or AI agent."
},null,2));

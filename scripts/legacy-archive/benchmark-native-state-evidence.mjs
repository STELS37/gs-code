import assert from "node:assert/strict";
import {performance} from "node:perf_hooks";
import {compileNativeState,establishNativeState,prepareNativeStateRequest} from "../src/native-state.mjs";

const count=Number(process.argv[2]??128),rounds=Number(process.argv[3]??1001);
if(!Number.isSafeInteger(count)||count<1||!Number.isSafeInteger(rounds)||rounds<1)
  throw new Error("Expected positive field and round counts");
const variable=name=>({op:"var",name}),literal=value=>({op:"literal",value}),op=(op,...args)=>({op,args});
const fields=Array.from({length:count},(_,i)=>({name:"f"+i,type:"int"}));
const model=compileNativeState({
  schema:"gs-code/native-state-v1",fields,
  invariants:fields.map(f=>op("gte",variable("before."+f.name),literal(0))),
  operations:[{name:"increment",parameters:[],requires:[],
    updates:[{field:"f0",expression:op("add",variable("before.f0"),literal(1))}],ensures:[]}]
});
const initial=Object.fromEntries(fields.map(f=>[f.name,"0"]));
let checkedState=initial,retainedState=establishNativeState(model,initial).state;
const request={steps:[{operation:"increment",arguments:{}}]};
const samples={checked:[],retained:[]};let counts;
for(let i=0;i<rounds;i++){
  for(const mode of i%2?["checked","retained"]:["retained","checked"]){
    const retained=mode==="retained",state=retained?retainedState:checkedState;
    const t=performance.now();
    const result=prepareNativeStateRequest(model,state,request,{retainState:retained});
    samples[mode].push(performance.now()-t);
    assert.equal(result.status,"ok");
    assert.equal(result.execution.invariantsEvaluated,retained?1:count+1);
    if(retained)retainedState=result.after;else checkedState=result.after;
  }
}
assert.deepEqual(retainedState,checkedState);
assert.equal(retainedState.f0,String(rounds));
const median=xs=>xs.sort((a,b)=>a-b)[Math.floor(xs.length/2)];
console.log(JSON.stringify({fields:count,rounds,
  invariantEvaluationsPerOperation:{checked:count+1,retained:1},
  medianMs:{checked:median(samples.checked),retained:median(samples.retained)},
  scope:"Resident synthetic scalar state, one field update, one invariant per field. Both modes check the affected invariant; retained mode carries private admissibility evidence. No solver, persistence, transport, or initial model compilation in timings."},null,2));

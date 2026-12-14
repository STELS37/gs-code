// Compare one optimized transaction to an independent reference that
// evaluates the whole typed state and every invariant after each step.
import assert from "node:assert/strict";
import {performance} from "node:perf_hooks";
import {compileNativeState,batchNativeState,planNativeStateBatch} from "../src/native-state.mjs";
import {evaluateNative} from "../src/native-language.mjs";
const count=Number(process.argv[2]??300),rounds=Number(process.argv[3]??7);
if(!Number.isSafeInteger(count)||count<2||!Number.isSafeInteger(rounds)||rounds<1)throw new Error("Expected positive counts");
const names=Array.from({length:count},(_,i)=>"field"+i);
const text=names.map(n=>"state "+n+":int;").join("\n")+"\n"+
  names.map(n=>"invariant before."+n+" >= 0;").join("\n")+"\n"+
  names.map((n,i)=>"op inc"+i+"(v:int) requires arg.v >= 0 set "+n+" = before."+n+" + arg.v ensures after."+n+" == before."+n+" + arg.v;").join("\n");
const model=compileNativeState(text);
const initial=Object.fromEntries(names.map(n=>[n,"0"]));
const steps=names.map((_,i)=>({operation:"inc"+i,arguments:{v:1}}));
const fields=new Map(names.map((n,i)=>[n,i]));
const operations=new Map(model.operations.map(o=>[o.name,o]));
function reference(){
  let state=new Map(names.map((n,i)=>["s"+i,BigInt(initial[n])]));
  assert.ok(model.invariants.every(e=>evaluateNative(e,state)));
  for(const step of steps){
    const op=operations.get(step.operation),env=new Map(state);
    env.set("a0",BigInt(step.arguments.v));
    assert.ok(op.requires.every(e=>evaluateNative(e,env)));
    const patch=op.updates.map(u=>["s"+fields.get(u.field),evaluateNative(u.expression,env)]);
    const next=new Map(state);
    for(const [k,v] of patch)next.set(k,v);
    assert.ok(model.invariants.every(e=>evaluateNative(e,next)));
    names.forEach((_,i)=>env.set("n"+i,next.get("s"+i)));
    assert.ok(op.ensures.every(e=>evaluateNative(e,env)));
    state=next;
  }
  return Object.fromEntries(names.map((n,i)=>[n,state.get("s"+i).toString()]));
}
const schedule=planNativeStateBatch(model,steps);
assert.equal(schedule.maxWidth,count);assert.equal(schedule.dependencyDepth,1);
const samples=[];
for(let i=0;i<rounds;i++){
  const run=f=>{const t=performance.now(),r=f();return {r,ms:performance.now()-t};};
  let slow,fast;
  if(i%2===0){slow=run(reference);fast=run(()=>batchNativeState(model,initial,steps));}
  else{fast=run(()=>batchNativeState(model,initial,steps));slow=run(reference);}
  assert.equal(fast.r.status,"ok");assert.deepEqual(fast.r.after,slow.r);
  assert.equal(fast.r.execution.invariantsEvaluated,2*count);
  assert.equal(fast.r.execution.invariantsReused,count*(count-1));
  samples.push({referenceMs:slow.ms,optimizedMs:fast.ms,execution:fast.r.execution});
}
const median=xs=>{const a=[...xs].sort((x,y)=>x-y),i=Math.floor(a.length/2);return a.length%2?a[i]:(a[i-1]+a[i])/2;};
console.log(JSON.stringify({fields:count,operations:count,rounds,medianMs:{reference:median(samples.map(s=>s.referenceMs)),optimized:median(samples.map(s=>s.optimizedMs))},medianSpeedup:median(samples.map(s=>s.referenceMs/s.optimizedMs)),invariantEvaluations:{reference:count*(count+1),optimized:samples[0].execution.invariantsEvaluated},schedule:{maxWidth:schedule.maxWidth,dependencyDepth:schedule.dependencyDepth},parity:"Identical final typed state on every round.",scope:"Synthetic independent scalar state; both paths check guards and postconditions. Reference copies state and rechecks all invariants after each operation. Excludes compilation, solver, disk and scheduling time. No workers launched."},null,2));

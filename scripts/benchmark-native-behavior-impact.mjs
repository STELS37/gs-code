import assert from "node:assert/strict";
import {performance} from "node:perf_hooks";
import {compileNative} from "../src/native-language.mjs";
import {createNativeVerifier} from "../src/native-proof.mjs";

const count=Number(process.argv[2]??1000),rounds=Number(process.argv[3]??9),extraForwarders=Number(process.argv[4]??0);
if(!Number.isSafeInteger(count)||count<4||!Number.isSafeInteger(rounds)||rounds<1||
  !Number.isSafeInteger(extraForwarders)||extraForwarders<0||extraForwarders>count-4)
  throw new Error("Expected valid function, round and forwarding-chain counts");
const source=["fn root(x:int) -> int ensures result >= x = x + 1;",
  "fn middle(x:int) -> int ensures result >= x = root(x);",
  "fn consumer(x:int) -> int ensures result >= x = middle(x);",
  "fn stable(x:int) -> int ensures result == 0 = root(x) - root(x);",
  ...Array.from({length:extraForwarders},(_,i)=>"fn forward"+i+"(x:int) -> int ensures result >= x = "+(i?"forward"+(i-1):"consumer")+"(x);"),
  ...Array.from({length:count-4-extraForwarders},(_,i)=>"fn independent"+i+"(x:int) -> int ensures result >= x = x + "+i+";")
].join("\n");
const before=compileNative(source),after=compileNative(source.replace("= x + 1;","= x + 2;"));
const times=[],repeatTimes=[];
let sample;
const median=xs=>[...xs].sort((a,b)=>a-b)[Math.floor(xs.length/2)];
for(let i=0;i<rounds;i++){
  const v=await createNativeVerifier({solver:"native"});
  try{
    const a=await v.checkProgram(before),b=await v.checkProgram(after);
    assert.equal(a.status,"proven");assert.equal(b.status,"proven");
    const start=performance.now();
    const result=await v.compareBehavior(before,after,{intendedChanges:["root"]});
    times.push(performance.now()-start);
    const next=performance.now();
    const again=await v.compareBehavior(before,after,{intendedChanges:["root"]});
    repeatTimes.push(performance.now()-next);
    assert.deepEqual(result.functions,again.functions);
    assert.equal(result.checked,2); // root and transparent forwarding wrappers share one comparison
    assert.equal(result.reused,2+extraForwarders);
    assert.equal(result.forwardingCanonicalized,2+extraForwarders);
    assert.equal(result.identical,count-4-extraForwarders);
    assert.equal(result.changed,3+extraForwarders);
    assert.equal(result.preserved,1);
    assert.equal(result.unexpectedChanges,2+extraForwarders);
    assert.equal(result.externalChecked,0);
    assert.equal(again.checked,0);
    assert.ok(again.reused>0);
    sample=result;
  }finally{await v.close();}
}
console.log(JSON.stringify({functions:count,rounds,extraForwarders,unchangedExecutionIdentities:sample.identical,
  affected:sample.functions.length,solverComparisons:sample.checked,reusedWithinComparison:sample.reused,forwardingCanonicalized:sample.forwardingCanonicalized,
  unexpectedChanges:sample.unexpectedChanges,mathematicallyPreservedAffected:sample.preserved,
  medianMs:{comparison:median(times),repeat:median(repeatTimes)},externalSolverCalls:sample.externalChecked,
  scope:"Resident typed scalar program; includes behavior comparison and structural dependency witnesses; excludes initial compilation, ordinary contract verification, transport and AI model time."
},null,2));

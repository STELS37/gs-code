import assert from "node:assert/strict";
import {performance} from "node:perf_hooks";
import {createNativeEditSession} from "../src/native-edit-session.mjs";
const count=Number(process.argv[2]??1000),rounds=Number(process.argv[3]??15);
if(!Number.isSafeInteger(count)||count<2||!Number.isSafeInteger(rounds)||rounds<1)
  throw new Error("Expected valid function and round counts");
const source=["fn f(x:int) -> int ensures result >= x = x + 1;",
  "fn g(x:int) -> int ensures result >= x = f(x);",
  ...Array.from({length:count-2},(_,i)=>"fn independent"+i+"(x:int) -> int ensures result == x + "+i+" = x + "+i+";")].join("\n");
const expression={op:"eq",args:[{op:"var",name:"after.result"},{op:"add",args:[{op:"var",name:"before.result"},{op:"literal",value:1}]}]};
const goals=["f","g"].map(name=>({function:name,ensures:[expression]}));
const timings={define:[],wrong:[],correct:[],repeat:[]};
const median=xs=>[...xs].sort((a,b)=>a-b)[Math.floor(xs.length/2)];
let sample;
for(let i=0;i<rounds;i++){
  const session=await createNativeEditSession({source});
  try{
    const target={function:"f",section:"body",path:[1]},node=await session.inspect({expectedRevision:0,target});
    let start=performance.now();
    const task=await session.defineTask({expectedRevision:0,goals,limit:0});
    timings.define.push(performance.now()-start);
    const preview=value=>session.preview({expectedRevision:0,taskId:task.taskId,intendedChanges:["f","g"],limit:0,
      operations:[{kind:"replace-expression",target,expectedNode:node.nodeHash,expression:{op:"literal",value}}]});
    start=performance.now();const wrong=await preview(3);timings.wrong.push(performance.now()-start);
    start=performance.now();const correct=await preview(2);timings.correct.push(performance.now()-start);
    start=performance.now();const repeat=await preview(2);timings.repeat.push(performance.now()-start);
    assert.equal(wrong.status,"proven");assert.equal(wrong.taskGoals.status,"failed");
    assert.equal(correct.status,"proven");assert.equal(correct.taskGoals.status,"proven");
    assert.equal(correct.taskGoals.checked,1);assert.equal(correct.taskGoals.reused,1);
    assert.equal(correct.taskGoals.definitionReused,true);assert.equal(correct.taskGoals.externalChecked,0);
    assert.equal(repeat.taskGoals.checked,0);assert.equal(repeat.taskGoals.reused,2);
    assert.equal(repeat.id,correct.id);
    assert.equal(correct.behaviorImpact.identical,count-2);
    sample=correct;
  }finally{await session.close();}
}
console.log(JSON.stringify({functions:count,rounds,goalCount:goals.length,
  independentGoalComparisons:sample.taskGoals.checked,sharedGoalComparisons:sample.taskGoals.reused,
  medianMs:Object.fromEntries(Object.entries(timings).map(([k,v])=>[k,median(v)])),
  goalExternalSolverCalls:sample.taskGoals.externalChecked,
  scope:"Synthetic resident scalar edit session. Preview timings include edit validation, ordinary contract proofs, relational behavior and task verification. Excludes session startup, transport and AI inference."
},null,2));

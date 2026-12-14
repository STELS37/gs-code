// Full in-memory repair, including independent proof of goals and effects.
import assert from "node:assert/strict";
import {performance} from "node:perf_hooks";
import {createNativeEditSession} from "../src/native-edit-session.mjs";

const count=Number(process.argv[2]??1000),rounds=Number(process.argv[3]??15);
if(!Number.isSafeInteger(count)||count<3||!Number.isSafeInteger(rounds)||rounds<1)
  throw new Error("Expected at least three functions and one round");
const source=["fn f(x:int) -> int ensures result >= x = x + 0;",
  "fn g(x:int) -> int ensures result >= x = f(x);",
  "fn stable(x:int) -> int ensures result == 0 = f(x) - f(x);",
  ...Array.from({length:count-3},(_,i)=>"fn independent"+i+"(x:int) -> int ensures result == x + "+i+" = x + "+i+";")].join("\n");
const target={function:"f",section:"body",path:[1]};
const coefficient="123456789012345678901234567890";
const expression={op:"eq",args:[{op:"var",name:"after.result"},
  {op:"add",args:[{op:"var",name:"arg.x"},{op:"literal",value:coefficient}]}]};
const goals=["f","g"].map(name=>({function:name,ensures:[expression]}));
const median=xs=>[...xs].sort((a,b)=>a-b)[Math.floor(xs.length/2)];
const times=[],manualTimes=[];
let sample;
for(let i=0;i<rounds;i++){
  // Compare against a known-correct patch submitted directly, using separate
  // sessions to avoid warming either path with the other's proof results.
  for(const mode of i%2?["manual","synthesize"]:["synthesize","manual"]){
    const s=await createNativeEditSession({source});
    try{
      const n=await s.inspect({expectedRevision:0,target});
      const task=await s.defineTask({expectedRevision:0,goals,limit:0});
      const start=performance.now();
      if(mode==="synthesize"){
        const result=await s.synthesize({expectedRevision:0,target,expectedNode:n.nodeHash,taskId:task.taskId,limit:0});
        times.push(performance.now()-start);
        assert.equal(result.status,"solution");
        assert.equal(result.iterations,1);
        assert.equal(result.externalChecked,0);
        assert.equal(result.operation.expression.value,coefficient);
        assert.equal(result.preview.status,"proven");
        assert.equal(result.preview.taskGoals.status,"proven");
        assert.equal(result.preview.behaviorImpact.unexpectedChanges,0);
        assert.equal(result.preview.behaviorImpact.identical,count-3);
        sample=result;
      }else{
        const result=await s.preview({expectedRevision:0,taskId:task.taskId,intendedChanges:["f","g"],limit:0,
          operations:[{kind:"replace-expression",target,expectedNode:n.nodeHash,expression:{op:"literal",value:coefficient}}]});
        manualTimes.push(performance.now()-start);
        assert.equal(result.status,"proven");assert.equal(result.taskGoals.status,"proven");
        assert.equal(result.behaviorImpact.unexpectedChanges,0);
      }
      assert.equal((await s.status({limit:0})).revision,0);
    }finally{await s.close();}
  }
}
console.log(JSON.stringify({functions:count,rounds,literalDigits:coefficient.length,
  candidateIterations:sample.iterations,counterexampleConstraints:sample.sampleCount,
  nativeSolverWork:sample.nativeChecked,externalSolverWork:sample.externalChecked,
  unchangedExecutionIdentities:sample.preview.behaviorImpact.identical,
  medianMs:{synthesize:median(times),knownPatchPreview:median(manualTimes)},
  scope:"Resident scalar edit session; goal definitions are prepared before timing. Includes symbolic candidate generation, universal goal/contract verification and behavioral impact; excludes initialization, transport and AI inference. Known-patch preview receives the solution in advance."
},null,2));

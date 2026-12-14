import assert from "node:assert/strict";
import {performance} from "node:perf_hooks";
import {createNativeEditSession} from "../src/native-edit-session.mjs";
const count=Number(process.argv[2]??1000),rounds=Number(process.argv[3]??11);
if(!Number.isSafeInteger(count)||count<3||!Number.isSafeInteger(rounds)||rounds<1)
  throw new Error("Expected at least three functions and one round");
const lit=value=>({op:"literal",value}),v=name=>({op:"var",name}),op=(op,...args)=>({op,args});
const x=v("arg.x"),after=v("after.result");
const goal=(name,value)=>({function:name,ensures:[op("eq",after,op("add",x,lit(value)))]});
const fixtures=[
  {name:"independent",source:["fn f(x:int) -> int ensures result >= x = x+0;","fn g(x:int) -> int ensures result >= x = x+0;"],
    goals:[goal("f","123456789012345678901234567890"),goal("g",17)],expected:{f:"123456789012345678901234567890",g:"17"}},
  {name:"compensation",source:["fn f(x:int) -> int ensures result >= x = x+0;","fn g(x:int) -> int ensures result >= x = f(x)+0;"],
    goals:[goal("f",5)],expected:{f:"5",g:"-5"}},
  {name:"joint-expressions",source:["fn f(x:int,y:int) -> bool ensures true = x<y;","fn g(x:int,y:int) -> bool ensures true = x>y;"],
    goals:[{function:"f",ensures:[op("eq",after,op("gte",x,v("arg.y")))]},
      {function:"g",ensures:[op("eq",after,op("lte",x,v("arg.y")))]}],expected:{f:"gte",g:"lte"}}
];
const median=xs=>[...xs].sort((a,b)=>a-b)[Math.floor(xs.length/2)];
const results=[];
for(const fixture of fixtures){
  const source=[...fixture.source,...Array.from({length:count-2},(_,i)=>
    "fn independent"+i+"(x:int) -> int ensures result >= x = x+"+i+";")].join("\n");
  const times=[];let stats;
  for(let i=0;i<rounds;i++){
    const session=await createNativeEditSession({source});
    try{
      const task=await session.defineTask({expectedRevision:0,goals:fixture.goals,limit:0});
      const start=performance.now();
      const r=await session.repair({expectedRevision:0,taskId:task.taskId,maxSites:2,limit:0});
      times.push(performance.now()-start);
      assert.equal(r.status,"solution");
      assert.deepEqual(Object.fromEntries(r.operations.map(o=>[o.target.function,
        o.expression.op==="literal"?o.expression.value:o.expression.op])),fixture.expected);
      assert.equal(r.operations.length,2);
      assert.equal(r.preview.taskGoals.status,"proven");
      assert.equal(r.preview.status,"proven");
      assert.equal(r.preview.behaviorImpact.unexpectedChanges,0);
      assert.equal(r.externalChecked,0);
      assert.equal(r.preview.behaviorImpact.identical,count-2);
      assert.equal((await session.status({limit:0})).revision,0);
      stats={regionFunctions:r.joint.regionFunctions,sites:r.joint.literalSites,
        topologySteps:r.joint.topologySteps,coveragePruned:r.joint.coveragePruned,
        candidatesTried:r.candidatesTried,unchangedExecutionIdentities:r.preview.behaviorImpact.identical,
        externalSolverCalls:r.externalChecked};
    }finally{await session.close();}
  }
  results.push({fixture:fixture.name,medianMs:median(times),...stats});
}
console.log(JSON.stringify({functions:count,rounds,results,
  scope:"Resident pure scalar programs, prepared task goals; includes site selection, joint synthesis and universal verification. Excludes initialization, transport and AI inference."},null,2));

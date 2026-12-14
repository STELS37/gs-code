// Measure automatic site discovery separately from already-known edit sites.
import assert from "node:assert/strict";
import {performance} from "node:perf_hooks";
import {createNativeEditSession} from "../src/native-edit-session.mjs";
const count=Number(process.argv[2]??1000),rounds=Number(process.argv[3]??11);
if(!Number.isSafeInteger(count)||count<3||!Number.isSafeInteger(rounds)||rounds<1)
  throw new Error("Expected at least three functions and one round");
const lit=value=>({op:"literal",value}),v=name=>({op:"var",name}),op=(op,...args)=>({op,args});
const after=v("after.result"),x=v("arg.x"),y=v("arg.y");
const coefficient="123456789012345678901234567890";
const goal=(name,expression)=>({function:name,ensures:[op("eq",after,expression)]});
const fixtures=[
  {name:"symbolic-literal",source:[
    "fn f(x:int) -> int ensures result >= x = x + 0;",
    "fn g(x:int) -> int ensures result >= x = f(x);",
    "fn stable(x:int) -> int ensures result == 0 = f(x)-f(x);"],
    goals:["f","g"].map(n=>goal(n,op("add",x,lit(coefficient)))),
    target:{function:"f",section:"body",path:[1]},
    expected:coefficient},
  {name:"operator",source:[
    "fn f(x:int,y:int) -> bool ensures true = x < y;",
    "fn g(x:int,y:int) -> bool ensures true = f(x,y);",
    "fn stable(x:int,y:int) -> bool ensures result = f(x,y)==f(x,y);"],
    goals:["f","g"].map(n=>goal(n,op("gte",x,y))),
    target:{function:"f",section:"body",path:[]},
    expected:"gte"}
];
const independent=Array.from({length:count-3},(_,i)=>
  "fn independent"+i+"(x:int) -> int ensures result >= x = x + "+i+";");
const median=xs=>[...xs].sort((a,b)=>a-b)[Math.floor(xs.length/2)];
const results=[];
for(const fixture of fixtures){
  const source=[...fixture.source,...independent].join("\n");
  const automatic=[],known=[];
  let stats;
  for(let i=0;i<rounds;i++)for(const mode of i%2?["known","automatic"]:["automatic","known"]){
    const s=await createNativeEditSession({source});
    try{
      const task=await s.defineTask({expectedRevision:0,goals:fixture.goals,limit:0});
      const common={expectedRevision:0,taskId:task.taskId,limit:0};
      const node=mode==="known"?await s.inspect({expectedRevision:0,target:fixture.target}):undefined;
      const start=performance.now();
      if(mode==="automatic"){
        const r=await s.repair(common);automatic.push(performance.now()-start);
        assert.equal(r.status,"solution");
        assert.equal(r.reachableFunctions,2);
        assert.equal(r.eligibleFunctions,1);
        assert.deepEqual(r.operation.target,fixture.target);
        assert.equal(fixture.name==="symbolic-literal"?r.operation.expression.value:r.operation.expression.op,fixture.expected);
        assert.equal(r.preview.status,"proven");assert.equal(r.preview.taskGoals.status,"proven");
        assert.equal(r.preview.behaviorImpact.unexpectedChanges,0);
        assert.equal(r.externalChecked,0);
        assert.equal(r.screened,r.screenRejected+r.verified);
        assert.equal(r.preview.behaviorImpact.identical,count-3);
        stats={reachableFunctions:r.reachableFunctions,eligibleFunctions:r.eligibleFunctions,
          candidateSites:r.candidateSites,candidatesTried:r.candidatesTried,
          concreteScreenRejected:r.screenRejected,concreteCompiledAndVerified:r.verified,
          samples:r.sampleCount,nativeSolverWork:r.nativeChecked,externalSolverWork:r.externalChecked};
      }else if(fixture.name==="symbolic-literal"){
        const r=await s.synthesize({...common,target:fixture.target,expectedNode:node.nodeHash});
        known.push(performance.now()-start);assert.equal(r.status,"solution");
        assert.equal(r.operation.expression.value,coefficient);
      }else{
        const r=await s.preview({...common,intendedChanges:["f","g"],operations:[{
          kind:"replace-operator",target:fixture.target,expectedNode:node.nodeHash,operator:"gte"}]});
        known.push(performance.now()-start);
        assert.equal(r.status,"proven");assert.equal(r.taskGoals.status,"proven");
      }
      assert.equal((await s.status({limit:0})).revision,0);
    }finally{await s.close();}
  }
  results.push({fixture:fixture.name,...stats,medianMs:{automatic:median(automatic),
    knownSite:median(known)},knownSiteMode:fixture.name==="symbolic-literal"?"symbolic synthesis":"known correct operator preview"});
}
console.log(JSON.stringify({functions:count,rounds,results,
  scope:"Resident pure scalar programs. Includes search, compilation of surviving candidates and universal verification; excludes initialization, goal definition, transport and AI inference. Operator baseline receives both location and replacement."},null,2));

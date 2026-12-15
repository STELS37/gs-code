// Measure automatic site discovery separately from already-known edit sites.
import assert from "node:assert/strict";
import {performance} from "node:perf_hooks";
import {createNativeEditSession} from "../src/native-edit-session.mjs";
const count=Number(process.argv[2]??1000),rounds=Number(process.argv[3]??11);
if(!Number.isSafeInteger(count)||count<3||!Number.isSafeInteger(rounds)||rounds<1)
  throw new Error("Expected at least three functions and one round");
if(process.argv.includes("--constructive")){
  const {compileNative,runNativeProgram}=await import("../src/native-language.mjs");
  const {encodeNativeExpressionGraph,nativeExpressionGraphStats}=await import("../src/native-expression-graph.mjs");
  const {createNativeCertificate,verifyNativeCertificate}=await import("../src/native-proof.mjs");
  const join=(terms,op)=>terms.length===1?terms[0]:"("+join(terms.slice(0,terms.length>>1),op)+op+join(terms.slice(terms.length>>1),op)+")";
  const or=terms=>join(terms," || ");
  const median=values=>values.slice().sort((a,b)=>a-b)[Math.floor(values.length/2)];
  const fixtures=[
    {name:"piecewise",source:"fn f(x:int,h:int)->int ensures (x>=0 && result==x+h) || (x<0 && result==x-h);",
      input:x=>({x,h:9n}),expected:x=>x>=0n?x+9n:x-9n},
    {name:"conditional",source:"fn f(x:int,h:int)->int ensures x>=0 ? result+h==x : result-h==x;",
      input:x=>({x,h:9n}),expected:x=>x>=0n?x-9n:x+9n},
    ...[...new Set([12,32,48,96,count])].map(n=>({name:"finite-"+n,
      source:"fn f(x:int)->int ensures "+or(Array.from({length:n},(_,i)=>"result==x+"+(2*i+1)))+";",
      input:x=>({x}),expected:x=>x<0n&&x>=-BigInt(2*n-1)&&(-x)%2n===1n?0n:x+1n})),
    ...[...new Set([48,count])].flatMap(n=>[false,true].map(separate=>({name:"excluded-"+n+(separate?"-clauses":""),
      source:"fn f(x:int)->int "+(separate?Array.from({length:n},(_,i)=>"ensures result!=x+"+(i+1)).join(" "):
        "ensures "+join(Array.from({length:n},(_,i)=>"result!=x+"+(i+1))," && "))+";",
      input:x=>({x}),expected:x=>x<0n&&x>=-BigInt(n)?x:0n}))),
    ...[...new Set([8,24,48,count])].map(n=>({name:"bounded-excluded-"+n,
      source:"fn f(x:int)->int ensures result>=x ensures result<=x+"+(n+1)+
        " ensures "+join(Array.from({length:n},(_,i)=>"result!=x+"+i)," && ")+";",
      input:x=>({x}),expected:x=>{
        const lo=x+BigInt(n),hi=lo+1n;
        return lo>0n?lo:hi<0n?hi:0n;
      }})),
    ...[4,16,32,64].map(n=>{
      const guards=Array.from({length:n},(_,i)=>"g"+i),
        clauses=guards.map((guard,i)=>{
          const a="ints_get(result,"+2*i+",0)",b="ints_get(result,"+(2*i+1)+",0)";
          return "ensures "+guard+" ? ("+a+"+"+b+"==x && 2*"+a+"+"+b+"==y) : ("+a+"==x && "+b+"==y)";
        });
      const active=(x,i)=>!!(x&(1n<<BigInt(i)));
      return {name:"guarded-products-"+n,
        source:"fn f(x:int,y:int,"+guards.map(g=>g+":bool").join(",")+")->ints ensures ints_len(result)=="+2*n+" "+clauses.join(" ")+";",
        input:x=>({x,y:14n,...Object.fromEntries(guards.map((g,i)=>[g,active(x,i)]))}),
        expected:x=>guards.flatMap((g,i)=>active(x,i)?[14n-x,2n*x-14n]:[x,14n])};
    })
  ];
  const results=[];
  for(const fixture of fixtures){
    const compile=[],verify=[],replay=[];let stats,method,certificateBytes,proofWork;
    for(let i=0;i<rounds;i++){
      const start=performance.now(),program=compileNative(fixture.source,{schema:"gs-code/native-v1"});
      compile.push(performance.now()-start);
      const begin=performance.now(),session=await createNativeEditSession({program});
      try{const report=await session.status();assert.equal(report.status,"proven");verify.push(performance.now()-begin);
        method=report.functions[0].proofMethod;}
      finally{await session.close();}
      if(method==="finite-result-set-construction"){
        const evidence=createNativeCertificate(program,"f");assert.equal(evidence.status,"proven");
        const start=performance.now(),checked=verifyNativeCertificate(program,"f",evidence.certificate);
        replay.push(performance.now()-start);assert.equal(checked.status,"verified");
        proofWork=checked.work;certificateBytes=Buffer.byteLength(JSON.stringify(evidence.certificate));
      }
      const next=nativeExpressionGraphStats(encodeNativeExpressionGraph([program.functions[0].body]));
      if(stats)assert.deepEqual(next,stats);
      stats=next;
      for(const x of [-100000000000000000000n,-193n,-191n,-3n,-1n,0n,1n,100000000000000000000n])
        assert.deepEqual(runNativeProgram(program,"f",fixture.input(x)),fixture.expected(x),fixture.name);
    }
    results.push({fixture:fixture.name,...stats,compileMedianMs:median(compile),verificationSessionMedianMs:median(verify),
      proof:"proven",method,...(replay.length?{certificateReplayMedianMs:median(replay),certificateBytes,proofWork}:{})});
  }
  console.log(JSON.stringify({rounds,results,scope:"Body-free native-v1 declarations, exact graph size, independent contract verification and interpreter reference checks; no model token or application latency measurement."},null,2));
  process.exit(0);
}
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

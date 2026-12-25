import test from "node:test";
import assert from "node:assert/strict";
import {createNativeEditSession} from "../src/native-edit-session.mjs";
import {discoverNativeRepairs,compactNativeRepairExpression} from "../src/native-edit-session.mjs";
import {compileNativeTask} from "../src/native-proof.mjs";
import {compileNative,runNativeProgram,nativeIntegerResultBound,evaluateNative,validateNativeProgram} from "../src/native-language.mjs";
import {renderNativeDeclaration} from "../src/native-source.mjs";
import {emitNativeModule} from "../src/native-codegen.mjs";
import {encodeNativeExpressionGraph,nativeExpressionGraphStats} from "../src/native-expression-graph.mjs";
import {Client} from "../src/zero-dep-mcp-client.mjs";
import {StdioClientTransport} from "../scripts/dev-js-tests/stdio-fixture.mjs";
import {fileURLToPath} from "node:url";
import {mkdtempSync,writeFileSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import path from "node:path";

const lit=value=>({op:"literal",value}),v=name=>({op:"var",name}),op=(op,...args)=>({op,args});
const after=v("after.result"),before=v("before.result"),x=v("arg.x"),y=v("arg.y");
const goal=(name,expr,when)=>({function:name,ensures:[op("eq",after,expr)],...(when?{when}:{})});
const request=(s,goals,options={})=>s.repair({expectedRevision:0,goals,...options});

test("target-bound guarded observations construct a verified piecewise implementation in the ordinary revision",async()=>{
  const baseline="fn choose(x:int)->int ensures result>=0 = 0;";
  const s=await createNativeEditSession({source:baseline});
  const goals=[{function:"choose",when:"x<0",result:"-x"},{function:"choose",when:"x>=0",result:"x"}];
  try{
    const r=await request(s,goals,{maxCandidates:1,brief:true});
    assert.equal(r.status,"solution");
    assert.equal(r.candidatesTried,1);
    assert.equal(r.preview.status,"proven");
    assert.equal(r.preview.taskGoals.status,"proven");
    assert.equal(r.preview.behaviorImpact.unexpectedChanges,0);
    const accepted=await s.accept({expectedRevision:0,id:r.preview.id});
    assert.equal(accepted.revision,1);
    const {program}=await s.export({expectedRevision:1});
    for(const x of [-(2n**64n),-1n,0n,1n,2n**64n])
      assert.equal(runNativeProgram(program,"choose",{x}),x<0n?-x:x);
  }finally{await s.close();}
  const conflicting=await createNativeEditSession({source:baseline});
  try{
    const r=await request(conflicting,[{function:"choose",when:"x>=0",result:"x"},
      {function:"choose",when:"x>0",result:"x+1"}],{brief:true});
    assert.notEqual(r.status,"solution");
    assert.equal((await conflicting.status({limit:0})).revision,0);
  }finally{await conflicting.close();}
});

const source="fn f(x:int) -> int ensures result >= x = x + 0; fn g(x:int) -> int ensures result >= x = f(x); fn stable(x:int) -> int ensures result == 0 = f(x) - f(x);";

test("automatic repair localizes a shared dependency and skips unrelated declarations",async()=>{
  const s=await createNativeEditSession({source:source+"\n"+Array.from({length:100},(_,i)=>
    "fn other"+i+"(x:int) -> int ensures result >= x = x + "+i+";").join("\n")});
  try{
    const expression=op("add",x,lit("123456789012345678901234567890"));
    const task=await s.defineTask({expectedRevision:0,goals:[goal("f",expression),goal("g",expression)]});
    const r=await s.repair({expectedRevision:0,taskId:task.taskId});
    assert.equal(r.status,"solution");
    assert.equal(r.totalFunctions,103);assert.equal(r.reachableFunctions,2);assert.equal(r.eligibleFunctions,1);
    assert.equal(r.candidatesTried,1);assert.equal(r.attempts[0].kind,"literal");
    assert.equal(r.operation.target.function,"f");
    assert.deepEqual(r.operation.target.path,[1]);
    assert.equal(r.operation.expression.value,"123456789012345678901234567890");
    assert.equal(r.preview.taskGoals.status,"proven");
    assert.equal(r.preview.behaviorImpact.unexpectedChanges,0);
    assert.equal(r.externalChecked,0);
    assert.equal((await s.status({limit:0})).revision,0);
    assert.equal((await s.status({limit:0})).pending.length,1);
  }finally{await s.close();}
});

test("typed operator search uses counterexamples and preserves unrelated behavior",async()=>{
  const s=await createNativeEditSession({source:"fn f(x:int,y:int) -> bool ensures true = x < y; fn stable(x:int,y:int) -> bool ensures result = f(x,y) == f(x,y);"});
  try{
    const r=await request(s,[goal("f",op("gte",x,y))]);
    assert.equal(r.status,"solution");
    assert.equal(r.operation.target.function,"f");
    assert.equal(r.operation.expression.op,"gte");
    assert.ok(r.screenRejected>0);
    assert.equal(r.screened,r.screenRejected+r.verified);
    assert.ok(r.sampleCount>1);
    assert.equal(r.externalChecked,0);
    assert.equal(r.preview.taskGoals.status,"proven");
    assert.equal(r.preview.behaviorImpact.unexpectedChanges,0);
    assert.equal(r.preview.behaviorImpact.functions.find(f=>f.name==="stable").status,"preserved");
    await s.accept({expectedRevision:0,id:r.preview.id});
    assert.equal((await s.run({expectedRevision:1,function:"f",arguments:{x:2,y:2}})).value,true);
    assert.equal((await s.run({expectedRevision:1,function:"f",arguments:{x:1,y:2}})).value,false);
  }finally{await s.close();}
});

test("goal-derived expressions synthesize a conditional result and preserve behavior outside its predicate",async()=>{
  const s=await createNativeEditSession({source:"fn f(x:int) -> int ensures true = x;"});
  try{
    const r=await request(s,[goal("f",op("neg",before),op("lt",x,lit(0)))]);
    assert.equal(r.status,"solution");
    assert.equal(r.attempts.at(-1).kind,"goal-expression");
    assert.equal(r.operation.expression.op,"if");
    assert.equal(r.preview.taskGoals.status,"proven");
    assert.equal(r.externalChecked,0);
    await s.accept({expectedRevision:0,id:r.preview.id});
    for(const [input,expected] of [[-7,"7"],[0,"0"],[9,"9"]])
      assert.equal((await s.run({expectedRevision:1,function:"f",arguments:{x:input}})).value,expected);
  }finally{await s.close();}
});

test("a caller can be repaired instead of changing an out-of-scope shared dependency",async()=>{
  const s=await createNativeEditSession({source:"fn f(x:int) -> int ensures result >= x = x + 0; fn g(x:int) -> int ensures result >= x = f(x);"});
  try{
    const r=await request(s,[goal("g",op("add",x,lit(2)))]);
    assert.equal(r.status,"solution");
    assert.equal(r.operation.target.function,"g");
    assert.ok(r.attempts.some(a=>a.kind==="literal"&&a.target.function==="f"&&a.status==="no-solution"));
    assert.equal(r.preview.behaviorImpact.unexpectedChanges,0);
    await s.accept({expectedRevision:0,id:r.preview.id});
    assert.equal((await s.run({expectedRevision:1,function:"f",arguments:{x:7}})).value,"7");
    assert.equal((await s.run({expectedRevision:1,function:"g",arguments:{x:7}})).value,"9");
  }finally{await s.close();}
});

test("candidate budget, exhausted repair space and achieved goals remain distinct",async()=>{
  const s=await createNativeEditSession({source:"fn f(x:int,y:int) -> bool ensures true = x < y;"});
  try{
    const limited=await request(s,[goal("f",op("gte",x,y))],{maxCandidates:1});
    assert.equal(limited.status,"search-exhausted");
    assert.equal((await s.status({limit:0})).pending.length,0);
    const ok=await request(s,[goal("f",op("lt",x,y))]);
    assert.equal(ok.status,"already-achieved");
    const none=await request(s,[goal("f",lit(true)),goal("f",lit(false))]);
    assert.equal(none.status,"conflicting-goals");
    assert.equal(none.candidatesTried,0);
    assert.deepEqual(none.conflict.goalIndices,[0,1]);
    assert.equal((await s.status({limit:0})).pending.length,0);
    const unreachable=await request(s,[goal("f",lit(true),lit(false))]);
    assert.equal(unreachable.status,"not-established");
    assert.equal(unreachable.candidatesTried,0);
  }finally{await s.close();}
});

test("standard MCP discovers a repair without a node path and returns a normal preview",async t=>{
  const dir=mkdtempSync(path.join(tmpdir(),"gs-repair-"));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const file=path.join(dir,"input.gs");writeFileSync(file,source);
  const client=new Client({name:"repair-test",version:"1.0.0"});
  const call=async(name,args)=>{
    const r=await client.callTool({name,arguments:args});
    assert.notEqual(r.isError,true,JSON.stringify(r));return r.structuredContent;
  };
  try{
    const entry=fileURLToPath(new URL("../src/mcp-stdio.mjs",import.meta.url));
    await client.connect(new StdioClientTransport({command:process.execPath,args:[entry,"--native",file]}));
    const task=await call("gs_native_task",{expectedRevision:0,goals:["f","g"].map(name=>goal(name,op("add",x,lit(37))))});
    const r=await call("gs_native_repair",{expectedRevision:0,taskId:task.taskId,limit:0});
    assert.equal(r.status,"solution");assert.equal(r.operation.expression.value,"37");
    assert.equal(r.attempts.length,0);assert.equal(r.attemptsRemaining,1);
    assert.equal(r.preview.taskGoals.status,"proven");
    const p=await call("gs_native_status",{expectedRevision:0,id:r.preview.id});
    assert.equal(p.taskGoals.status,"proven");
    assert.equal((await call("gs_native_status",{limit:0})).revision,0);
  }finally{await client.close();}
});


test("single-site repair searches the intersection of failing goal dependencies, not their union",async()=>{
  const s=await createNativeEditSession({source:"fn f(x:int) -> int ensures true = x + 0; fn g(x:int) -> int ensures true = x + 0;"});
  try{
    const result=await request(s,[goal("f",op("add",x,lit(2))),goal("g",op("add",x,lit(2)))],{maxSites:1});
    assert.equal(result.status,"no-solution-in-search-space");
    assert.equal(result.reachableFunctions,2);
    assert.equal(result.eligibleFunctions,0);
    assert.equal(result.candidatesTried,0);
    assert.equal((await s.status({limit:0})).pending.length,0);
  }finally{await s.close();}
});

test("constructive relations isolate an integer result and intersect guarded bounds without searching source sites",async()=>{
  const source="fn f(x:int,fee:int)->int ensures true=x; fn stable(x:int,fee:int)->int ensures result==0=f(x,fee)-f(x,fee);",
    cases=[
      [["f: result+fee==before.result"],(x,h)=>x-h],
      [["f: 2*result-result+fee==x*x"],(x,h)=>x*x-h],
      [["f: result*result-result*result+result==x+fee"],(x,h)=>x+h],
      [["f when fee>=0: result>=0","f when fee>=0: result<=fee"],(x,h)=>h<0n?x:x<0n?0n:x>h?h:x],
      [["f: result>fee-1","f: result+2<fee+6"],(x,h)=>x<h?h:x>h+3n?h+3n:x],
      [["f: result>=x*x+fee","f: result<=x*x+fee+3"],(x,h)=>{const low=x*x+h;return x<low?low:x>low+3n?low+3n:x;}],
      [["f when x>=0: result>=fee","f when fee>=0: result<=fee+5"],(x,h)=>{const lo=x>=0n&&x<h?h:x;return h>=0n&&lo>h+5n?h+5n:lo;}]
    ];
  for(const [goals,expected] of cases){
    const s=await createNativeEditSession({source});
    try{
      const r=await request(s,goals,{maxCandidates:1,reuseResearch:false});
      assert.equal(r.status,"solution",JSON.stringify({goals,result:r}));
      assert.equal(r.candidatesTried,1);assert.equal(r.candidateSites,0);
      assert.equal(r.attempts[0].kind,"constructive-relation");
      assert.equal(r.preview.taskGoals.status,"proven");assert.equal(r.preview.status,"proven");
      assert.equal(r.preview.behaviorImpact.unexpectedChanges,0);
      await s.accept({expectedRevision:0,id:r.preview.id});
      for(const x of [-100n,-9n,-1n,0n,1n,8n,100n])for(const fee of [-20n,-1n,0n,1n,10n,200n]){
        const args={x:x.toString(),fee:fee.toString()};
        assert.equal((await s.run({expectedRevision:1,function:"f",arguments:args})).value,expected(x,fee).toString());
        assert.equal((await s.run({expectedRevision:1,function:"stable",arguments:args})).value,"0");
      }
    }finally{await s.close();}
  }
});

test("joint constructive relations solve distinct functions under the existing site budget",async()=>{
  const s=await createNativeEditSession({source:"fn f(x:int,h:int)->int ensures true=x+0; fn g(x:int,h:int)->int ensures true=x-0;"});
  try{
    const goals=["f when h>=0: result>=0 && result<=h","g: result+h==before.result"];
    const result=await request(s,goals,{maxCandidates:1,maxSites:2,reuseResearch:false});
    assert.equal(result.status,"solution");assert.equal(result.candidatesTried,1);assert.equal(result.candidateSites,0);
    assert.equal(result.attempts[0].kind,"joint-constructive-relation");assert.equal(result.operations.length,2);
    assert.equal(result.preview.taskGoals.status,"proven");assert.equal(result.preview.behaviorImpact.unexpectedChanges,0);
    await s.accept({expectedRevision:0,id:result.preview.id});
    assert.equal((await s.run({expectedRevision:1,function:"f",arguments:{x:10,h:4}})).value,"4");
    assert.equal((await s.run({expectedRevision:1,function:"g",arguments:{x:10,h:4}})).value,"6");
  }finally{await s.close();}
});

test("one call-DAG propagation agrees with independent per-goal reachability",()=>{
  let seed=395801;
  const next=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed;};
  for(let trial=0;trial<12;trial++){
    const adjacency=new Map(),lines=[];
    for(let i=0;i<64;i++){
      const name="f"+i,children=i?[...new Set(Array.from({length:1+next()%4},()=>"f"+(next()%i)))]:[];
      adjacency.set(name,children);
      lines.push("fn "+name+"(x:int)->int=x+"+(i+1)+children.map(child=>"+"+child+"(x)").join("")+";");
    }
    const program=compileNative(lines.join("\n"));
    const roots=[...new Set(Array.from({length:1+next()%10},()=>"f"+(next()%64)))];
    const task=compileNativeTask(program,roots.map(name=>name+"=x"));
    // Independent BFS reference: keep an exact distance map per root.
    const distances=roots.map(root=>{
      const seen=new Map([[root,0]]),queue=[root];
      for(let i=0;i<queue.length;i++)for(const child of adjacency.get(queue[i]))
        if(!seen.has(child)){seen.set(child,seen.get(queue[i])+1);queue.push(child);}
      return seen;
    });
    const union=new Set(distances.flatMap(d=>[...d.keys()]));
    const common=[...union].filter(name=>distances.every(d=>d.has(name))).sort((a,b)=>
      Math.min(...distances.map(d=>d.get(a)))-Math.min(...distances.map(d=>d.get(b)))||a.localeCompare(b));
    const discovery=discoverNativeRepairs(program,task,{goals:roots.map(name=>({function:name,status:"failed"}))});
    assert.equal(discovery.reachableFunctions,union.size);
    assert.equal(discovery.eligibleFunctions,common.length);
    const actual=[...new Set([...discovery.candidates()].filter(c=>c.kind==="literal").map(c=>c.target.function))];
    assert.deepEqual(actual,common);
  }
});

test("component construction infers a shared dependency frontier without an explicit multi-site budget",async()=>{
  const source=[
    "fn fee(x:int)->int requires x>=0 ensures result>=x = x+10;",
    "fn display(x:int)->int requires x>=0 ensures result>=x = fee(x);",
    "fn invoice(x:int)->int requires x>=0 ensures result>=x = display(x+1);",
    "fn tax(x:int)->int requires x>=0 ensures result>=x = x+20;",
    "fn total(x:int)->int requires x>=0 ensures result>=x = tax(x*2);",
    "fn stable(x:int)->int requires x>=0 ensures result==0 = fee(x)-display(x);"
  ].join("\n");
  const baseline=compileNative(source);
  const s=await createNativeEditSession({program:baseline});
  try{
    const goals=["fee=>before.result-3","tax=>before.result-5"];
    const r=await request(s,goals,{maxCandidates:1,reuseResearch:false});
    assert.equal(r.status,"solution",JSON.stringify(r));
    assert.equal(r.candidatesTried,1);
    assert.equal(r.candidateSites,0);
    assert.equal(r.maxSites,1);
    assert.equal(r.constructiveSites,5);
    assert.deepEqual(r.operations.map(op=>op.target.function).sort(),["fee","tax"]);
    assert.equal(r.preview.taskGoals.status,"proven");
    assert.equal(r.preview.behaviorImpact.unexpectedChanges,0);
    await s.accept({expectedRevision:0,id:r.preview.id});
    const {program}=await s.export({expectedRevision:1});
    for(const name of ["display","invoice","total","stable"])
      assert.deepEqual(program.functions.find(f=>f.name===name),baseline.functions.find(f=>f.name===name));
    for(const x of [0n,1n,100n,2n**130n])for(const [name,want] of [
      ["fee",x+7n],["display",x+7n],["invoice",x+8n],["tax",x+15n],["total",x*2n+15n],["stable",0n]
    ])assert.equal(runNativeProgram(program,name,{x}),want);
  }finally{await s.close();}
});

test("component construction does not assume that reachability proves independent caller obligations",async()=>{
  const s=await createNativeEditSession({source:[
    "fn rate(x:int)->int=x+1;",
    "fn cost(x:int)->int=rate(x)+10;",
    "fn fee(x:int)->int=x+20;",
    ...Array.from({length:12},(_,i)=>"fn view"+i+"(x:int)->int=rate(x);")
  ].join("\n")});
  try{
    const r=await request(s,["rate=>x+2","cost=x+100","fee=x+25"],{maxCandidates:2,reuseResearch:false});
    assert.equal(r.status,"solution",JSON.stringify(r));
    assert.equal(r.candidatesTried,2);
    assert.equal(r.attempts[0].status,"sample-rejected");
    assert.deepEqual(r.operations.map(op=>op.target.function).sort(),["cost","fee","rate"]);
    assert.equal(r.preview.behaviorImpact.changed,15);
    assert.equal(r.preview.behaviorImpact.unexpectedChanges,0);
    assert.equal(r.preview.taskGoals.status,"proven");
  }finally{await s.close();}
});

test("constructive relations do not claim inconsistent intervals or nonunit equations are solved",async()=>{
  const s=await createNativeEditSession({source:"fn f(x:int)->int ensures result>=0 = x<0?0:x;"});
  try{
    const conflict=await request(s,["f: result+1==x","f: 1+result==x+2"],{reuseResearch:false,maxCandidates:1});
    assert.equal(conflict.status,"conflicting-goals");assert.equal(conflict.candidatesTried,0);
    for(const goals of [["f: result>=x+1 && result<=x"],["f when x<0: result+1==0"],["f: 2*result==x"],["f: result*result==x"]]){
      const r=await request(s,goals,{reuseResearch:false,maxCandidates:1});
      assert.notEqual(r.status,"solution",JSON.stringify(r));
      assert.equal((await s.status({limit:0})).pending.length,0);
    }
  }finally{await s.close();}
});

test("Boolean combinations of integer relations construct a shared feasible witness without site search",async()=>{
  const cases=[
    {source:"fn f(x:int,h:int)->int ensures true=x;",
      goals:["f when h>=0: result<=-h || result>=h","f when h>=0: result>=-h && result<=h"],
      valid:(x,h,r)=>h<0n?r===x:(r===-h||r===h)&&((x===-h||x===h)?r===x:true)},
    {source:"fn f(x:int,h:int)->int ensures result>=x=x;",
      goals:["f: result!=x && result>=x"],
      valid:(x,h,r)=>r===x+1n},
    {source:"fn f(x:int,h:int)->int ensures true=x;",
      goals:["f: result>=x-10 && result<=x+10 && !(result>=x-2 && result<=x+2)"],
      valid:(x,h,r)=>r>=x-10n&&r<=x+10n&&(r<x-2n||r>x+2n)},
    {source:"fn f(x:int,h:int)->int ensures true=x;",
      goals:["f: result==x+1 || result==x+2","f: result!=x+1"],
      valid:(x,h,r)=>r===x+2n},
    {source:"fn f(x:int,h:int)->int ensures result>=x=x;",
      goals:["f: result==x-1 || result==x+1"],
      valid:(x,h,r)=>r===x+1n},
    {source:"fn f(x:int,h:int)->int ensures true=x;",
      goals:["f when h>=0: result>=h+1 || result<=-h-1","f when x>=0: result>=0"],
      valid:(x,h,r)=>(h<0n||r>=h+1n||r<=-h-1n)&&(x<0n||r>=0n)&&
        (!(h<0n||x>=h+1n||x<=-h-1n)||r===x)}
  ];
  for(const {source,goals,valid} of cases){
    const s=await createNativeEditSession({source});
    try{
      const r=await request(s,goals,{maxCandidates:1,reuseResearch:false});
      assert.equal(r.status,"solution",JSON.stringify({goals,result:r}));
      assert.equal(r.candidatesTried,1);assert.equal(r.candidateSites,0);
      assert.equal(r.attempts[0].kind,"constructive-relation");
      assert.equal(r.preview.taskGoals.status,"proven");
      assert.equal(r.preview.behaviorImpact.unexpectedChanges,0);
      await s.accept({expectedRevision:0,id:r.preview.id});
      for(const x of [-100000000000000000000n,-9n,-1n,0n,1n,8n,100000000000000000000n])
        for(const h of [-20n,-1n,0n,1n,10n,200n]){
          const args={x:x.toString(),h:h.toString()};
          const actual=BigInt((await s.run({expectedRevision:1,function:"f",arguments:args})).value);
          assert.ok(valid(x,h,actual),JSON.stringify({goals,x:String(x),h:String(h),actual:String(actual)}));
        }
    }finally{await s.close();}
  }
});

test("convex new goals construct witnesses inside existing nonconvex contracts",async()=>{
  const cases=[
    {source:"fn f(x:int)->int ensures result!=x=x-1;",
      goals:["f: result>=x"],expected:(x,h)=>x+1n},
    {source:"fn f(x:int)->int ensures result<=x-2 || result>=x+2=x-2;",
      goals:["f: result>=x"],expected:(x,h)=>x+2n},
    {source:"fn f(x:int)->int ensures result<=x-2 || result>=x+2=x+2;",
      goals:["f: result<=x"],expected:(x,h)=>x-2n},
    {source:"fn f(x:int,h:int)->int requires h>=0 ensures result==0 || result>=h=0;",
      goals:["f: result>=1"],expected:(x,h)=>h>1n?h:1n},
    {source:"fn f(x:int,h:int)->int ensures result!=x=x-1;",
      goals:["f when h>=0: result>=x"],expected:(x,h)=>h>=0n?x+1n:x-1n},
    {source:"fn f(x:int,h:int)->int requires h>=0 ensures result!=x+100=x+10;",
      goals:["f: result>=x && result<=x+h"],expected:(x,h)=>x+(h<10n?h:10n)}
  ];
  for(const {source,goals,expected} of cases){
    for(const schema of ["gs-code/native-v0","gs-code/native-v1"]){
      const s=await createNativeEditSession({program:compileNative(source,{schema})});
      try{
        const r=await request(s,goals,{maxCandidates:1,reuseResearch:false});
        assert.equal(r.status,"solution",JSON.stringify({source,goals,result:r}));
        assert.equal(r.candidateSites,0);
        assert.equal(r.candidatesTried,1);
        assert.equal(r.attempts[0].kind,"constructive-relation");
        assert.equal(r.preview.status,"proven");
        assert.equal(r.preview.taskGoals.status,"proven");
        assert.equal(r.preview.behaviorImpact.unexpectedChanges,0);
        await s.accept({expectedRevision:0,id:r.preview.id});
        for(const x of [-10n,-1n,0n,1n,10n,100000000000000000000n]){
          for(const h of [-1n,0n,1n,2n,9n,10n,11n,100n]){
            if(source.includes("requires h>=0")&&h<0n)continue;
            const args={x:String(x),...(source.includes("h:int")?{h:String(h)}:{})};
            const actual=(await s.run({expectedRevision:1,function:"f",arguments:args})).value;
            assert.equal(actual,String(expected(x,h)),JSON.stringify({source,goals,args}));
          }
        }
      }finally{await s.close();}
    }
  }
});

test("input-only contract alternatives do not enlarge a convex result repair",async()=>{
  const source="fn f(x:int,h:int)->int requires h>=0 ensures h==0 || h>0 ensures result>=x=x+10;";
  const s=await createNativeEditSession({source});
  try{
    const r=await request(s,["f: result<=x+h"],{maxCandidates:1,reuseResearch:false});
    assert.equal(r.status,"solution");
    const expected=compileNative(source.replace("=x+10;","=x+10>x+h?x+h:x+10;"));
    assert.equal(r.preview.semanticHash,expected.semanticHash);
  }finally{await s.close();}
});

test("a convex goal cannot silently fill an excluded result interval",async()=>{
  const s=await createNativeEditSession({source:"fn f(x:int)->int ensures result<=x-2 || result>=x+2=x-2;"});
  try{
    const r=await request(s,["f: result>=x-1 && result<=x+1"],{maxCandidates:1,reuseResearch:false});
    assert.notEqual(r.status,"solution");
    assert.equal((await s.status({limit:0})).pending.length,0);
  }finally{await s.close();}
});

test("Boolean result synthesis needs no enumeration of implementation expressions",async()=>{
  const s=await createNativeEditSession({source:"fn f(x:int)->bool ensures true=x>=0;"});
  try{
    const r=await request(s,["f: (x>=0 && !result) || (x<0 && result)"],{maxCandidates:1,reuseResearch:false});
    assert.equal(r.status,"solution",JSON.stringify(r));
    assert.equal(r.candidatesTried,1);assert.equal(r.candidateSites,0);
    assert.equal(r.preview.taskGoals.status,"proven");
    await s.accept({expectedRevision:0,id:r.preview.id});
    for(const x of [-100,-1,0,1,100])
      assert.equal((await s.run({expectedRevision:1,function:"f",arguments:{x}})).value,x<0);
  }finally{await s.close();}
});

test("piecewise exact contracts and shared conditional comparisons synthesize executable branches",async()=>{
  const cases=[
    {name:"piecewise",declaration:"fn piecewise(x:int,h:int)->int ensures (x>=0 && result==x+h) || (x<0 && result==x-h);",
      expected:(x,h,flag)=>x>=0n?x+h:x-h},
    {name:"conditional",declaration:"fn conditional(x:int,h:int)->int ensures x>=0 ? result+h==x : result-h==x;",
      expected:(x,h,flag)=>x>=0n?x-h:x+h},
    {name:"inverse",declaration:"fn inverse(x:int,h:int,flag:bool)->int ensures (flag?result+h:result-h)==x;",
      expected:(x,h,flag)=>flag?x-h:x+h},
    {name:"nested",declaration:"fn nested(x:int,h:int,flag:bool)->int ensures 7+(flag?result+h:result-h)==x;",
      expected:(x,h,flag)=>flag?x-7n-h:x-7n+h},
    {name:"zip",declaration:"fn zip(x:int,h:int,flag:bool)->int ensures (flag?result+h:result-h)==(flag?x:x+1);",
      expected:(x,h,flag)=>flag?x-h:x+1n+h},
    {name:"absolute",declaration:"fn absolute(x:int)->int requires x>=0 ensures (result>=0?result:-result)==x;",
      expected:x=>x},
    {name:"flag",declaration:"fn flag(x:int)->bool ensures (x>=0&&result)||(x<0&&!result);",
      expected:x=>x>=0n}
  ];
  for(const schema of ["gs-code/native-v0","gs-code/native-v1"]){
    const p=compileNative(cases.map(c=>c.declaration).join("\n"),{schema});
    const session=await createNativeEditSession({program:p});
    try{assert.equal((await session.status()).status,"proven");}finally{await session.close();}
    const compact=p.functions.map(f=>renderNativeDeclaration(f,{compact:true})).join("\n");
    assert.equal(compileNative(compact,{schema}).semanticHash,p.semanticHash);
    const js=(await import("data:text/javascript,"+encodeURIComponent(emitNativeModule(p)))).nativeFunctions;
    for(const c of cases){
      const f=p.functions.find(f=>f.name===c.name);
      if(c.name!=="absolute")assert.ok(nativeExpressionGraphStats(encodeNativeExpressionGraph([f.body])).nodes<=12,c.name);
      for(const x of [-100000000000000000000n,-1n,0n,1n,100000000000000000000n]){
        if(c.name==="absolute"&&x<0n)continue;
        for(const h of [-7n,0n,9n])for(const flag of [false,true]){
          const args={x,h,flag},input=Object.fromEntries(f.parameters.map(p=>[p.name,args[p.name]]));
          const actual=runNativeProgram(p,c.name,input);
          assert.equal(actual,c.expected(x,h,flag),c.name);
          assert.equal(js[c.name](...f.parameters.map(p=>input[p.name])),actual,c.name);
        }
      }
    }
  }
});

test("finite result alternatives avoid quadratic candidate tests and preserve admissible baseline",async()=>{
  const count=96,or=terms=>terms.length===1?terms[0]:
    "("+or(terms.slice(0,terms.length>>1))+" || "+or(terms.slice(terms.length>>1))+")";
  const relation=or(Array.from({length:count},(_,i)=>"result==x+"+(2*i+1)));
  const p=compileNative("fn select(x:int)->int ensures "+relation+";",{schema:"gs-code/native-v1"});
  const stats=nativeExpressionGraphStats(encodeNativeExpressionGraph([p.functions[0].body]));
  assert.ok(stats.nodes<=5*count+10,JSON.stringify(stats));
  assert.ok(stats.depth<20,JSON.stringify(stats));
  const session=await createNativeEditSession({program:p});
  try{
    assert.equal((await session.status()).status,"proven");
    for(const x of [-100000000000000000000n,-193n,-191n,-2n,-1n,0n,1n,100000000000000000000n]){
      const expected=x<0n&&x>=-BigInt(2*count-1)&&(-x)%2n===1n?0n:x+1n;
      assert.equal(runNativeProgram(p,"select",{x}),expected);
    }
  }finally{await session.close();}
  const s=await createNativeEditSession({source:"fn f(x:int,h:int)->int requires h>=0 ensures result>=x=x;"});
  try{
    const r=await request(s,["f: (h==0 && result==x+1) || (h>=0 && result==x+2)"],{maxCandidates:1,reuseResearch:false});
    assert.equal(r.status,"solution");assert.equal(r.candidateSites,0);
    assert.equal(r.preview.taskGoals.status,"proven");
    await s.accept({expectedRevision:0,id:r.preview.id});
    for(const h of [0,1,100])assert.equal((await s.run({expectedRevision:1,function:"f",arguments:{x:4,h}})).value,h===0?"5":"6");
  }finally{await s.close();}
});

test("translated integer intervals subtract holes at compile time and preserve the nearest admissible result",async()=>{
  const join=terms=>terms.length===1?terms[0]:"("+join(terms.slice(0,terms.length>>1))+" && "+join(terms.slice(terms.length>>1))+")";
  const fixtures=[
    {name:"compact",base:"x",lo:-2,hi:50,holes:Array.from({length:48},(_,i)=>i)},
    {name:"sparse",base:"x",lo:-10,hi:10,holes:[-10,-8,-7,-3,-1,0,1,2,5,7,8]},
    {name:"nonlinear",base:"x*x",lo:-4,hi:6,holes:[-4,-3,-2,0,2,4,5,6]}
  ];
  function nearest(input,values){
    return values.reduce((best,value)=>{
      const distance=v=>v>input?v-input:input-v;
      return distance(value)<distance(best)?value:best;
    });
  }
  for(const schema of ["gs-code/native-v0","gs-code/native-v1"]){
    const sources=fixtures.map(({name,base,lo,hi,holes})=>{
      const shifted=n=>"("+base+")+"+n;
      return "fn "+name+"(x:int)->int ensures result>="+shifted(lo)+
        " ensures result<="+shifted(hi)+" ensures "+join(holes.map(n=>"result!="+shifted(n)))+";";
    });
    const p=compileNative(sources.join("\n"),{schema}),s=await createNativeEditSession({program:p});
    try{assert.equal((await s.status()).status,"proven");}finally{await s.close();}
    assert.equal(compileNative(p.functions.map(f=>renderNativeDeclaration(f,{compact:true})).join("\n"),{schema}).semanticHash,p.semanticHash);
    const js=(await import("data:text/javascript,"+encodeURIComponent(emitNativeModule(p)))).nativeFunctions;
    for(const fixture of fixtures){
      const {name,base,lo,hi,holes}=fixture,allowed=Array.from({length:hi-lo+1},(_,i)=>lo+i).filter(i=>!holes.includes(i));
      const f=p.functions.find(f=>f.name===name);
      const stats=nativeExpressionGraphStats(encodeNativeExpressionGraph([f.body]));
      assert.ok(stats.nodes<120,JSON.stringify({name,stats}));
      for(const x of [-100000000000000000000n,...Array.from({length:161},(_,i)=>BigInt(i-80)),100000000000000000000n]){
        const origin=base==="x"?x:x*x,expected=nearest(0n,allowed.map(i=>origin+BigInt(i)));
        assert.equal(runNativeProgram(p,name,{x}),expected,JSON.stringify({name,x:String(x)}));
        assert.equal(js[name](x),expected);
      }
    }
    const before=compileNative("fn f(x:int,h:int)->int ensures result>=x ensures result<=x+10=x+3;",{schema});
    const edit=await createNativeEditSession({program:before});
    try{
      const r=await request(edit,["f when h>=0: result!=x+2 && result!=x+3 && result!=x+4"],{maxCandidates:1,reuseResearch:false});
      assert.equal(r.status,"solution",JSON.stringify(r));
      assert.equal(r.candidateSites,0);assert.equal(r.candidatesTried,1);
      assert.equal(r.preview.taskGoals.status,"proven");
      assert.equal(r.preview.behaviorImpact.unexpectedChanges,0);
      await edit.accept({expectedRevision:0,id:r.preview.id});
      for(const x of [-100,0,100])for(const h of [-1,0,1])
        assert.equal((await edit.run({expectedRevision:1,function:"f",arguments:{x,h}})).value,String(x+(h<0?3:1)));
    }finally{await edit.close();}
    const impossible=await createNativeEditSession({program:compileNative("fn f(x:int)->int ensures result>=x ensures result<=x+1=x;",{schema})});
    try{
      const r=await request(impossible,["f: result!=x && result!=x+1"],{maxCandidates:1,reuseResearch:false});
      assert.notEqual(r.status,"solution");
    }finally{await impossible.close();}
  }
});

test("large contiguous translated exclusions compile to a constant-size projection",async()=>{
  const count=256,and=terms=>terms.length===1?terms[0]:
    "("+and(terms.slice(0,terms.length>>1))+" && "+and(terms.slice(terms.length>>1))+")";
  const source="fn f(x:int)->int ensures result>=x ensures result<=x+"+(count+1)+
    " ensures "+and(Array.from({length:count},(_,i)=>"result!=x+"+i))+";";
  const p=compileNative(source,{schema:"gs-code/native-v1"}),
    stats=nativeExpressionGraphStats(encodeNativeExpressionGraph([p.functions[0].body]));
  assert.ok(stats.nodes<=12,JSON.stringify(stats));
  const s=await createNativeEditSession({program:p});
  try{assert.equal((await s.status()).status,"proven");}finally{await s.close();}
  for(const x of [-100000000000000000000n,-258n,-257n,-256n,-255n,0n,1n,100000000000000000000n]){
    const lo=x+BigInt(count),hi=lo+1n,expected=lo>0n?lo:hi<0n?hi:0n;
    assert.equal(runNativeProgram(p,"f",{x}),expected);
  }
});

test("general boundary synthesis balances deep witness chains without changing result preference",()=>{
  const count=48,and=terms=>terms.length===1?terms[0]:
    "("+and(terms.slice(0,terms.length>>1))+" && "+and(terms.slice(terms.length>>1))+")";
  const relation=and(Array.from({length:count},(_,i)=>"result!=x+"+(i+1)));
  const program=compileNative("fn f(x:int)->int ensures "+relation+";",{schema:"gs-code/native-v1"});
  const stats=nativeExpressionGraphStats(encodeNativeExpressionGraph([program.functions[0].body]));
  assert.ok(stats.depth<32,JSON.stringify(stats));
  for(let x=-60n;x<=10n;x++){
    const value=runNativeProgram(program,"f",{x});
    for(let i=1n;i<=BigInt(count);i++)assert.notEqual(value,x+i);
    if(x>=0n||x < -BigInt(count))assert.equal(value,0n);
  }
});

test("conditional construction and independent proof share typed text and collection results",async()=>{
  const code=[
    'fn label(s:text,keep:bool)->text ensures keep ? result==s : result=="OPEN";',
    'fn nonempty(s:text)->text ensures result==s || result=="OPEN" ensures result!="";',
    'fn items(s:ints,keep:bool)->ints ensures keep ? result==s : result==ints(0);',
    'fn alternative(s:ints)->ints ensures result==s || result==ints(0);'
  ].join("\n");
  for(const schema of ["gs-code/native-v0","gs-code/native-v1"]){
    const program=compileNative(code,{schema}),s=await createNativeEditSession({program});
    try{assert.equal((await s.status()).status,"proven");}finally{await s.close();}
    const compact=program.functions.map(f=>renderNativeDeclaration(f,{compact:true})).join("\n");
    assert.equal(compileNative(compact,{schema}).semanticHash,program.semanticHash);
    const js=(await import("data:text/javascript,"+encodeURIComponent(emitNativeModule(program)))).nativeFunctions;
    for(const keep of [true,false]){
      const label=keep?"GS":"OPEN",items=keep?[1n,2n]:[0n];
      assert.equal(runNativeProgram(program,"label",{s:"GS",keep}),label);
      assert.equal(js.label("GS",keep),label);
      assert.deepEqual(runNativeProgram(program,"items",{s:[1n,2n],keep}),items);
      assert.deepEqual(js.items([1n,2n],keep),items);
    }
    assert.equal(runNativeProgram(program,"nonempty",{s:""}),"OPEN");
    for(const [type,alternative,input,expected] of [["text",'"OPEN"',"GS","OPEN"],["ints","ints(0)",[1,2],["0"]]]){
      const initial=compileNative("fn f(s:"+type+",keep:bool)->"+type+" ensures true=s;",{schema});
      const edit=await createNativeEditSession({program:initial});
      try{
        const r=await request(edit,["f: keep ? result==s : result=="+alternative],{maxCandidates:1,reuseResearch:false});
        assert.equal(r.status,"solution",JSON.stringify(r));
        assert.equal(r.candidateSites,0);assert.equal(r.candidatesTried,1);
        assert.equal(r.preview.taskGoals.status,"proven");
        assert.equal(r.preview.behaviorImpact.unexpectedChanges,0);
        await edit.accept({expectedRevision:0,id:r.preview.id});
        assert.deepEqual((await edit.run({expectedRevision:1,function:"f",arguments:{s:input,keep:false}})).value,expected);
      }finally{await edit.close();}
    }
  }
  const wrong=await createNativeEditSession({source:"fn f(s:ints,keep:bool)->ints ensures keep ? result==s : result==ints(0)=keep?ints(0):s;"});
  try{assert.notEqual((await wrong.status()).status,"proven");}finally{await wrong.close();}
});

test("Boolean witness synthesis does not certify infeasible relations",async()=>{
  const s=await createNativeEditSession({source:"fn f(x:int)->int ensures result>=x=x;"});
  try{
    const r=await request(s,["f: result==x-1 || result==x-2"],{maxCandidates:1,reuseResearch:false});
    assert.notEqual(r.status,"solution",JSON.stringify(r));
    assert.equal((await s.status({limit:0})).pending.length,0);
  }finally{await s.close();}
});

test("scaled integer relations normalize exact coefficients and signed strict bounds",async()=>{
  const cases=[
    ["half","2*result==2*x",x=>x],
    ["polynomial","6*result==6*x*x+12*x+18",x=>x*x+2n*x+3n],
    ["negative","-6*result==-6*x*x-12*x-18",x=>x*x+2n*x+3n],
    ["cancelled","(x-x+2)*result==2*x",x=>x],
    ["interval","3*result>=3*x-2 ensures 3*result<=3*x+2",x=>x],
    ["strict","3*result>3*x-1 ensures -3*result> -3*x-1",x=>x]
  ];
  for(const schema of ["gs-code/native-v0","gs-code/native-v1"]){
    const source=cases.map(([name,relation])=>"fn "+name+"(x:int)->int ensures "+relation+";").join("\n")+
      "\nfn pair(x:int,y:int)->record(a:int,b:int) ensures 2*result.a+4*result.b==2*x ensures 6*result.a+8*result.b==2*x+4*y;"+
      "\nfn gcd(x:int,y:int)->record(a:int,b:int) ensures 6*result.a+10*result.b==6*x+10*y ensures 10*result.a+14*result.b==10*x+14*y;";
    const program=compileNative(source,{schema});
    const session=await createNativeEditSession({program,solver:"native"});
    try{assert.equal((await session.status()).status,"proven");}finally{await session.close();}
    const js=(await import("data:text/javascript,"+encodeURIComponent(emitNativeModule(program)))).nativeFunctions;
    for(const x of [-10n,-1n,0n,1n,10n**60n]){
      for(const [name,,expected] of cases){
        assert.equal(runNativeProgram(program,name,{x}),expected(x));
        assert.equal(js[name](x),expected(x));
      }
      for(const y of [-14n,0n,14n,10n**62n]){
        const expected={a:2n*y-x,b:x-y};
        assert.deepEqual(runNativeProgram(program,"pair",{x,y}),expected);
        assert.deepEqual(js.pair(x,y),expected);
        assert.deepEqual(runNativeProgram(program,"gcd",{x,y}),{a:x,b:y});
        assert.deepEqual(js.gcd(x,y),{a:x,b:y});
      }
    }
    assert.equal(compileNative(program.functions.map(f=>renderNativeDeclaration(f,{compact:true})).join("\n"),{schema}).semanticHash,program.semanticHash);
    const old=compileNative("fn f(x:int,g:bool)->int=x-3;",{schema});
    const edit=await createNativeEditSession({program:old,solver:"native"});
    try{
      const r=await request(edit,["f when g: 3*result>3*x-1 && -3*result> -3*x-1"],{maxCandidates:1,reuseResearch:false});
      assert.equal(r.status,"solution",JSON.stringify(r.attempts));
      assert.equal(r.candidateSites,0);assert.equal(r.preview.taskGoals.status,"proven");
      await edit.accept({expectedRevision:0,id:r.preview.id});
      for(const g of [false,true])assert.equal((await edit.run({expectedRevision:1,function:"f",arguments:{x:-9,g}})).value,g?"-9":"-12");
    }finally{await edit.close();}
    assert.throws(()=>compileNative("fn f(x:int)->int ensures 2*result==2*x+1;",{schema}),/constructive result/);
  }
});

test("scaled bounds are equivalent over signed coefficients and all strictness combinations",()=>{
  let comparisons=0;
  for(const k of [-7,-3,-2,2,3,7])for(const c of [-8,-1,0,1,8])for(const operator of ["<","<=",">",">="]){
    const source="fn f(x:int)->int ensures ("+k+")*result"+operator+"("+k+")*x+("+c+") = 0;";
    const e=compileNative(source).functions[0].ensures[0],bound=nativeIntegerResultBound(e,"result");
    assert.ok(bound,source);
    for(let x=-4n;x<=4n;x++)for(let result=-12n;result<=12n;result++){
      const env=new Map([["x",x],["result",result]]),v=evaluateNative(bound.expression,env);
      assert.equal(evaluateNative(e,env),bound.kind==="lower"?result>=v:result<=v,source);
      comparisons++;
    }
  }
  assert.equal(comparisons,27000);
});

test("integer product elimination derives unit pivots from coprime rows without division",async()=>{
  for(const schema of ["gs-code/native-v0","gs-code/native-v1"]){
    const code=[
      "fn positive(x:int,y:int)->record(a:int,b:int) ensures 2*result.a+3*result.b==x ensures 3*result.a+5*result.b==y;",
      "fn negative(x:int,y:int)->record(a:int,b:int) ensures 6*result.a+5*result.b==x ensures 5*result.a+4*result.b==y;",
      "fn vector(x:int,y:int)->ints ensures ints_len(result)==2 ensures 2*ints_get(result,0,0)+3*ints_get(result,1,0)==x ensures 3*ints_get(result,0,0)+5*ints_get(result,1,0)==y;"
    ].join("\n");
    const p=compileNative(code,{schema}),s=await createNativeEditSession({program:p,solver:"native"});
    try{assert.equal((await s.status()).status,"proven");}finally{await s.close();}
    const js=(await import("data:text/javascript,"+encodeURIComponent(emitNativeModule(p)))).nativeFunctions;
    for(const x of [-9n,0n,9n,10n**60n])for(const y of [-14n,0n,14n,10n**65n]){
      const positive={a:5n*x-3n*y,b:2n*y-3n*x},
        negative={a:5n*y-4n*x,b:5n*x-6n*y};
      for(const [name,expected] of [["positive",positive],["negative",negative],["vector",[positive.a,positive.b]]]){
        assert.deepEqual(runNativeProgram(p,name,{x,y}),expected);
        assert.deepEqual(js[name](x,y),expected);
      }
    }
    const compact=p.functions.map(f=>renderNativeDeclaration(f,{compact:true})).join("\n");
    assert.equal(compileNative(compact,{schema}).semanticHash,p.semanticHash);
    const baseline=compileNative("fn f(x:int,y:int,g:bool)->record(a:int,b:int,stable:text) ensures result.stable==\"GS\"=record(a:x,b:y,stable:\"GS\");",{schema});
    const edit=await createNativeEditSession({program:baseline,solver:"native"});
    try{
      const r=await request(edit,["f when g: 2*result.a+3*result.b==x","f when g: 3*result.a+5*result.b==y"],{maxCandidates:1,reuseResearch:false});
      assert.equal(r.status,"solution",JSON.stringify(r.attempts));
      assert.equal(r.candidateSites,0);assert.equal(r.preview.taskGoals.status,"proven");
      assert.equal(r.preview.behaviorImpact.unexpectedChanges,0);
      await edit.accept({expectedRevision:0,id:r.preview.id});
      for(const g of [false,true])assert.deepEqual((await edit.run({expectedRevision:1,function:"f",arguments:{x:9,y:14,g}})).value,
        {a:g?"3":"9",b:g?"1":"14",stable:"GS"});
    }finally{await edit.close();}
  }
});

test("coupled guarded product goals solve the entire active system and preserve its complement",async()=>{
  for(const schema of ["gs-code/native-v0","gs-code/native-v1"]){
    const source="fn pair(x:int,y:int,a:bool,b:bool)->ints ensures ints_len(result)==3 ensures ints_get(result,2,0)==7=ints(x,y,7);"+
      "fn stable(x:int,y:int,a:bool,b:bool)->int ensures result==7=ints_get(pair(x,y,a,b),2,0);";
    const initial=compileNative(source,{schema}),s=await createNativeEditSession({program:initial,solver:"native"});
    try{
      const r=await request(s,[
        "pair when a: ints_get(result,0,0)+ints_get(result,1,0)==x",
        "pair when b: 2*ints_get(result,0,0)+ints_get(result,1,0)==y"
      ],{maxCandidates:1,reuseResearch:false});
      assert.equal(r.status,"solution",JSON.stringify(r.attempts));
      assert.equal(r.candidatesTried,1);assert.equal(r.candidateSites,0);
      assert.equal(r.preview.taskGoals.status,"proven");
      assert.equal(r.preview.behaviorImpact.unexpectedChanges,0);
      await s.accept({expectedRevision:0,id:r.preview.id});
      for(const x of [-100000000000000000000n,-1n,0n,9n])for(const y of [-8n,0n,14n])
        for(const a of [false,true])for(const b of [false,true]){
          const args={x:String(x),y:String(y),a,b};
          const actual=(await s.run({expectedRevision:1,function:"pair",arguments:args})).value.map(BigInt);
          if(a)assert.equal(actual[0]+actual[1],x);
          if(b)assert.equal(2n*actual[0]+actual[1],y);
          if(!a&&!b)assert.deepEqual(actual,[x,y,7n]);
          assert.equal(actual[2],7n);
          assert.equal((await s.run({expectedRevision:1,function:"stable",arguments:args})).value,"7");
        }
    }finally{await s.close();}
    const record=compileNative('fn f(x:int,y:int,b:bool)->record(a:int,b:int,info:record(name:text,valid:bool)) ensures result.info.name=="GS"=record(a:x,b:y,info:record(name:"GS",valid:true));',{schema});
    const edit=await createNativeEditSession({program:record,solver:"native"});
    try{
      const r=await request(edit,[
        "f when b: result.a+result.b==x",
        "f when b: 2*result.a+result.b==y",
        "f when !b: result.a+result.b==y",
        "f when !b: 2*result.a+result.b==x"
      ],{maxCandidates:1,reuseResearch:false});
      assert.equal(r.status,"solution",JSON.stringify(r.attempts));
      assert.equal(r.candidateSites,0);assert.equal(r.preview.taskGoals.status,"proven");
      assert.equal(r.preview.behaviorImpact.unexpectedChanges,0);
      await edit.accept({expectedRevision:0,id:r.preview.id});
      for(const b of [false,true]){
        const value=(await edit.run({expectedRevision:1,function:"f",arguments:{x:9,y:14,b}})).value;
        assert.deepEqual(value,{a:b?"5":"-5",b:b?"4":"19",info:{name:"GS",valid:true}});
      }
    }finally{await edit.close();}
    const inconsistent=await createNativeEditSession({program:initial,solver:"native"});
    try{
      const r=await request(inconsistent,[
        "pair when a: ints_get(result,0,0)+ints_get(result,1,0)==x",
        "pair when a: ints_get(result,0,0)+ints_get(result,1,0)==x+1"
      ],{maxCandidates:1,reuseResearch:false});
      assert.notEqual(r.status,"solution");
    }finally{await inconsistent.close();}
  }
});

test("conditional product declarations share construction across logical forms and independent components",async()=>{
  const a="ints_get(result,0,0)",b="ints_get(result,1,0)",
    vector="fn vector(x:int,y:int,g:bool)->ints ensures ints_len(result)==2 ensures g ? ("+a+"+"+b+"==x && 2*"+a+"+"+b+"==y) : ("+a+"==x && "+b+"==y);";
  const prefix=name=>"fn "+name+"(x:int,y:int,g:bool)->record(a:int,b:int) ",
    yes="result.a+result.b==x && 2*result.a+result.b==y",
    no="result.a==x && result.b==y";
  const source=[vector,prefix("conditional")+"ensures g ? ("+yes+") : ("+no+");",
    prefix("implication")+"ensures !g || ("+yes+") ensures g || ("+no+");",
    prefix("disjunction")+"ensures (g && "+yes+") || (!g && "+no+");"].join("\n");
  for(const schema of ["gs-code/native-v0","gs-code/native-v1"]){
    const program=compileNative(source,{schema}),s=await createNativeEditSession({program,solver:"native"});
    try{assert.equal((await s.status()).status,"proven");}finally{await s.close();}
    const compact=program.functions.map(f=>renderNativeDeclaration(f,{compact:true})).join("\n");
    assert.equal(compileNative(compact,{schema}).semanticHash,program.semanticHash);
    const js=(await import("data:text/javascript,"+encodeURIComponent(emitNativeModule(program)))).nativeFunctions;
    for(const x of [-10n,0n,9n,10n**60n])for(const y of [-8n,0n,14n])for(const g of [false,true]){
      const aa=g?y-x:x,bb=g?2n*x-y:y;
      for(const {name} of program.functions){
        const want=name==="vector"?[aa,bb]:{a:aa,b:bb};
        assert.deepEqual(runNativeProgram(program,name,{x,y,g}),want);
        assert.deepEqual(js[name](x,y,g),want);
      }
    }
  }
  // Thirty-two independent Boolean decisions have 2^32 global
  // valuations, but each connected pair needs just two local systems.
  const count=32,parameters=Array.from({length:count},(_,i)=>"g"+i+":bool"),clauses=[];
  for(let i=0;i<count;i++){
    const a="ints_get(result,"+2*i+",0)",b="ints_get(result,"+(2*i+1)+",0)";
    clauses.push("ensures g"+i+" ? ("+a+"+"+b+"==x && 2*"+a+"+"+b+"==y) : ("+a+"==x && "+b+"==y)");
  }
  const code="fn f(x:int,y:int,"+parameters.join(",")+")->ints ensures ints_len(result)=="+2*count+" "+clauses.join(" ")+";";
  const program=compileNative(code,{schema:"gs-code/native-v1"});
  const stats=nativeExpressionGraphStats(encodeNativeExpressionGraph([program.functions[0].body]));
  assert.ok(stats.nodes<=4*count+16,JSON.stringify(stats));
  assert.ok(stats.depth<=8,JSON.stringify(stats));
  const session=await createNativeEditSession({program,solver:"native"});
  try{assert.equal((await session.status()).status,"proven");}finally{await session.close();}
  for(const pattern of [0n,0xaaaaaaaan,0x12345678n,0xffffffffn]){
    const guards=Array.from({length:count},(_,i)=>!!(pattern&(1n<<BigInt(i))));
    const args={x:9n,y:14n,...Object.fromEntries(guards.map((g,i)=>["g"+i,g]))};
    assert.deepEqual(runNativeProgram(program,"f",args),guards.flatMap(g=>g?[5n,4n]:[9n,14n]));
  }
});

test("component goals synthesize guarded product edits and keep independent coordinates",async()=>{
  for(const schema of ["gs-code/native-v0","gs-code/native-v1"]){
    const initial=compileNative("fn pair(x:int,y:int)->ints requires x>=0 ensures ints_len(result)==2=ints(x,y); fn stable(x:int)->int ensures result==x;",{schema});
    const s=await createNativeEditSession({program:initial,solver:"native"});
    try{
      const r=await request(s,[
        "pair when x>0: ints_get(result,0,0)==x+1",
        "pair: ints_get(result,1,0)==y"
      ],{maxCandidates:1,reuseResearch:false});
      assert.equal(r.status,"solution",JSON.stringify(r.attempts));
      assert.equal(r.candidatesTried,1);assert.equal(r.candidateSites,0);
      assert.equal(r.attempts[0].kind,"constructive-relation");
      assert.equal(r.preview.taskGoals.status,"proven");
      assert.equal(r.preview.behaviorImpact.status,"changed");
      assert.equal(r.preview.behaviorImpact.unexpectedChanges,0);
      assert.equal(r.preview.behaviorImpact.functions[0].status,"changed");
      await s.accept({expectedRevision:0,id:r.preview.id});
      for(const [x,y,want] of [[0,9,["0","9"]],[3,-7,["4","-7"]],[100,7,["101","7"]]])
        assert.deepEqual((await s.run({expectedRevision:1,function:"pair",arguments:{x,y}})).value,want);
    }finally{await s.close();}
    const coupled=await createNativeEditSession({program:initial,solver:"native"});
    try{
      const r=await request(coupled,[
        "pair: ints_get(result,0,0)+ints_get(result,1,0)==x",
        "pair: 2*ints_get(result,0,0)+ints_get(result,1,0)==y"
      ],{maxCandidates:1,reuseResearch:false});
      assert.equal(r.status,"solution",JSON.stringify(r.attempts));
      assert.equal(r.candidateSites,0);assert.equal(r.preview.taskGoals.status,"proven");
      await coupled.accept({expectedRevision:0,id:r.preview.id});
      assert.deepEqual((await coupled.run({expectedRevision:1,function:"pair",arguments:{x:9,y:14}})).value,["5","4"]);
    }finally{await coupled.close();}
  }
});

test("declared contract restoration derives its own goals and preserves every compliant input",async()=>{
  for(const schema of ["gs-code/native-v0","gs-code/native-v1"]){
    const program=compileNative("fn f(x:int)->int ensures result>=0=x;",{schema});
    const s=await createNativeEditSession({program,solver:"native"});
    try{
      const r=await s.repair({expectedRevision:0,maxCandidates:1,reuseResearch:false});
      assert.equal(r.status,"solution");
      assert.equal(r.contractRepair.derivedGoals,2);
      assert.deepEqual(r.contractRepair.targets.map(t=>t.function),["f"]);
      assert.equal(r.preview.status,"proven");
      assert.equal(r.preview.taskGoals.status,"proven");
      assert.equal(r.candidatesTried,1);
      assert.equal(r.externalChecked,0);
      assert.equal((await s.status({limit:0})).revision,0);
      await s.accept({expectedRevision:0,id:r.preview.id});
      const {program:exported}=await s.export({expectedRevision:1}),fixed=validateNativeProgram(exported);
      const stats=nativeExpressionGraphStats(encodeNativeExpressionGraph([fixed.functions[0].body]));
      assert.ok(stats.nodes<=6,JSON.stringify(stats));
      for(const x of [-(2n**100n),-1n,0n,1n,2n**100n])
        assert.equal(runNativeProgram(fixed,"f",{x}),x<0n?0n:x);
      const again=await s.repair({expectedRevision:1});
      assert.equal(again.status,"already-achieved");
      assert.equal(again.candidatesTried,0);
    }finally{await s.close();}
  }
});

test("contract restoration localizes the edit and proves inherited behavior and independent guarantees",async()=>{
  const source="fn f(x:int)->int ensures result>=x ensures result<=x+1=x+2; "+
    "fn g(x:int)->int ensures result>=x=f(x); fn stable(x:int)->int ensures result==0=f(x)-f(x); "+
    "fn unrelated(x:int)->int ensures result==x=x;";
  const s=await createNativeEditSession({source,solver:"native"});
  try{
    const r=await s.repair({expectedRevision:0,maxCandidates:16,reuseResearch:false});
    assert.equal(r.status,"solution");
    assert.deepEqual(r.contractRepair.targets.map(t=>t.function),["f"]);
    assert.deepEqual(new Set(r.contractRepair.scope),new Set(["f","g","stable"]));
    assert.equal(r.contractRepair.targets[0].establishedProperties,1);
    assert.deepEqual(r.preview.editedFunctions,["f"]);
    assert.deepEqual(r.operation.target.path,[]);
    assert.equal(r.operation.expression.op,"var");
    assert.equal(r.compaction[0].beforeNodes,3);
    assert.equal(r.compaction[0].afterNodes,1);
    assert.equal(r.candidatesTried,1);
    assert.equal(r.preview.status,"proven");
    assert.equal(r.preview.behaviorImpact.unexpectedChanges,0);
    const byName=new Map(r.preview.behaviorImpact.functions.map(f=>[f.name,f]));
    assert.equal(byName.get("g").status,"changed");
    assert.equal(byName.get("stable").status,"preserved");
    // The impact report may omit identical execution identities.
    assert.equal(byName.get("unrelated")?.status??"preserved","preserved");
    await s.accept({expectedRevision:0,id:r.preview.id});
    const {program:exported}=await s.export({expectedRevision:1});
    const before=compileNative(source),after=validateNativeProgram(exported);
    assert.equal(before.functions[3].semanticHash,after.functions[3].semanticHash);
    const value=BigInt((await s.run({expectedRevision:1,function:"g",arguments:{x:17}})).value);
    assert.ok(value>=17n&&value<=18n);
  }finally{await s.close();}
  const strict=await createNativeEditSession({source,solver:"native"});
  try{
    const r=await strict.repair({expectedRevision:0,intendedChanges:["f"],maxCandidates:16,reuseResearch:false});
    assert.notEqual(r.status,"solution");
    assert.equal((await strict.status({limit:0})).revision,0);
  }finally{await strict.close();}
});

test("contract restoration repairs lazy partial calls and never evaluates an invalid old result",async()=>{
  const source="fn f(x:int)->int requires x>=0 ensures result==x=x; "+
    "fn g(x:int)->int ensures result>=0=x<0?f(-x):f(x-2);";
  const s=await createNativeEditSession({source,solver:"native"});
  try{
    const r=await s.repair({expectedRevision:0,maxCandidates:8,reuseResearch:false});
    assert.equal(r.status,"solution",JSON.stringify(r.attempts));
    assert.deepEqual(r.preview.editedFunctions,["g"]);
    assert.equal(r.contractRepair.targets[0].failure,"call-precondition");
    assert.equal(r.preview.taskGoals.status,"proven");
    assert.equal(r.externalChecked,0);
    await s.accept({expectedRevision:0,id:r.preview.id});
    const {program}=await s.export({expectedRevision:1});
    for(const x of [-100n,-1n,2n,9n])
      assert.equal(runNativeProgram(program,"g",{x}),x<0n?-x:x-2n);
    for(const x of [0n,1n])assert.ok(runNativeProgram(program,"g",{x})>=0n);
  }finally{await s.close();}
  const empty=await createNativeEditSession({source:"fn f(x:int)->int requires x>=0 ensures result==x=x; fn g(x:int)->int ensures result>=0=f(-1);",solver:"native"});
  try{
    const r=await empty.repair({expectedRevision:0,maxCandidates:4,reuseResearch:false});
    assert.equal(r.status,"solution");
    assert.equal(r.contractRepair.derivedGoals,1);
    assert.equal(r.contractRepair.targets[0].preservation.status,"vacuous");
    assert.ok(r.contractRepair.targets[0].preservation.obligationHash);
    assert.equal(r.preview.status,"proven");
  }finally{await empty.close();}
});

test("declared contract restoration uses product projection and the existing joint repair frontier",async()=>{
  const cases=[
    ["fn pair(x:int)->ints ensures ints_len(result)==2 ensures ints_get(result,0,0)>=0 ensures ints_get(result,1,0)==x=ints(x,x);",
      [["pair",-7,["0","-7"]],["pair",8,["8","8"]]]],
    ["fn item(x:int)->record(balance:int,label:text) ensures result.balance>=0 ensures result.label==\"ok\"=record(balance:x,label:\"ok\");",
      [["item",-7,{balance:"0",label:"ok"}],["item",8,{balance:"8",label:"ok"}]]],
    ["fn f(x:int)->int ensures result>=0=x; fn g(x:int)->int ensures result<=0=x;",
      [["f",-7,"0"],["f",8,"8"],["g",-7,"-7"],["g",8,"0"]]]
  ];
  for(const [source,examples] of cases){
    const s=await createNativeEditSession({source,solver:"native"});
    try{
      const r=await s.repair({expectedRevision:0,maxCandidates:8,reuseResearch:false});
      assert.equal(r.status,"solution",JSON.stringify(r.attempts));
      assert.equal(r.preview.status,"proven");
      assert.equal(r.preview.taskGoals.status,"proven");
      await s.accept({expectedRevision:0,id:r.preview.id});
      for(const [name,x,value] of examples)
        assert.deepEqual((await s.run({expectedRevision:1,function:name,arguments:{x}})).value,value);
    }finally{await s.close();}
  }
});

test("automatic contract restoration does not invent a solution for contradictory or unreachable specifications",async()=>{
  const cases=[
    ["fn f(x:int)->int ensures result>=x+1 ensures result<=x=x;","failed"],
    ["fn f(x:int)->int requires x<0 && x>=0 ensures result==x=x;","unreachable"],
    ["fn f(x:int,y:int)->int requires x*y>=0 ensures result>=0=x*y;","unknown"]
  ];
  for(const [source,expected] of cases){
    const s=await createNativeEditSession({source,solver:"native"});
    try{
      const r=await s.repair({expectedRevision:0,maxCandidates:8,reuseResearch:false});
      assert.notEqual(r.status,"solution");
      if(expected!=="failed"){
        assert.equal(r.status,"not-established");
        assert.equal(r.contractRepair.unresolved[0].status,expected);
        assert.equal(r.candidatesTried,0);
      }
      const status=await s.status({limit:0});
      assert.equal(status.revision,0);
      assert.equal(status.pending.length,0);
    }finally{await s.close();}
  }
});

test("standard MCP restores declared contracts without an authored task",async t=>{
  const dir=mkdtempSync(path.join(tmpdir(),"gs-contract-repair-mcp-"));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const file=path.join(dir,"input.gs");
  writeFileSync(file,"fn f(x:int)->int ensures result>=0=x;");
  const client=new Client({name:"contract-repair-test",version:"1.0.0"});
  const call=async(name,args)=>{
    const r=await client.callTool({name,arguments:args});
    assert.notEqual(r.isError,true,JSON.stringify(r));return r.structuredContent;
  };
  try{
    const entry=fileURLToPath(new URL("../src/mcp-stdio.mjs",import.meta.url));
    await client.connect(new StdioClientTransport({command:process.execPath,args:[entry,"--native",file,"--proof-cache",path.join(dir,"proof")]}));
    const r=await call("gs_native_repair",{expectedRevision:0,maxCandidates:1,reuseResearch:false,brief:true});
    assert.equal(r.status,"solution");assert.equal(r.contractRepair.derivedGoals,2);
    assert.equal(r.preview.status,"proven");
    assert.equal((await call("gs_native_status",{limit:0})).revision,0);
    await call("gs_native_accept",{expectedRevision:0,id:r.preview.id});
    assert.equal((await call("gs_native_run",{expectedRevision:1,function:"f",arguments:{x:-8}})).value,"0");
    assert.equal((await call("gs_native_repair",{expectedRevision:1})).status,"already-achieved");
  }finally{await client.close();}
});

test("repair compaction shares the exact arithmetic planner and collapses repeated lazy decisions",()=>{
  const p=compileNative("fn f(x:int)->int=(x+0)==x?((x+1)-(x+1)):x;");
  const root=p.functions[0].body,compact=compactNativeRepairExpression(root);
  assert.equal(compact.changed,true);
  assert.deepEqual(compact.root,{op:"literal",type:"int",value:"0"});
  assert.equal(compact.after.nodes,1);
  assert.ok(compact.before.nodes>compact.after.nodes);
});

test("source compaction never erases a partial call or evaluates an unreachable branch",()=>{
  const source="fn f(x:int)->int requires x>=0=x; "+
    "fn g(x:int)->int=(f(x)>=0)?(f(x)>=0?x+0:1):0; "+
    "fn h(x:int)->int=(f(x)>=0)?1:1; "+
    "fn k(x:int)->int=true?x:f(-1); "+
    "fn j(x:int)->bool=f(x)>=0 && false;";
  const program=compileNative(source);
  const functions=new Map(program.functions.map(f=>[f.name,f]));
  const evaluate=(root,x)=>evaluateNative(root,new Map([["x",x]]),functions);
  for(const fn of program.functions.slice(1)){
    const compact=compactNativeRepairExpression(fn.body);
    if(fn.name==="g"||fn.name==="k")assert.ok(compact.changed,fn.name);
    if(fn.name==="h"||fn.name==="j")assert.equal(compact.changed,false,fn.name);
    for(const x of [0n,1n,100n])assert.equal(evaluate(compact.root,x),evaluate(fn.body,x));
    if(fn.name==="k")assert.equal(evaluate(compact.root,-1n),-1n);
    else{
      assert.throws(()=>evaluate(fn.body,-1n));
      assert.throws(()=>evaluate(compact.root,-1n));
    }
  }
});

test("repair compaction works on shared computation graphs without expanding their occurrences",()=>{
  const depth=36,body="let q0=x+0 in "+Array.from({length:depth},(_,i)=>
    "let q"+(i+1)+"=q"+i+"+q"+i+" in ").join("")+"q"+depth;
  const p=compileNative("fn f(x:int)->int="+body+";",{schema:"gs-code/native-v1"});
  const root=p.functions[0].body,compact=compactNativeRepairExpression(root);
  assert.ok(compact.before.expandedNodes>100000000000);
  assert.equal(compact.changed,true);
  assert.ok(compact.after.nodes<=5,JSON.stringify(compact.after));
  for(const x of [-7n,0n,2n**80n])
    assert.equal(evaluateNative(compact.root,new Map([["x",x]])),x*(1n<<36n));
  assert.equal(compactNativeRepairExpression(root,{maxNodes:4}).changed,false);
});

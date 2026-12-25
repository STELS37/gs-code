import test from "node:test";
import assert from "node:assert/strict";
import {mkdtempSync,rmSync,writeFileSync} from "node:fs";
import path from "node:path";
import {tmpdir} from "node:os";
import {fileURLToPath} from "node:url";
import {Client} from "../src/zero-dep-mcp-client.mjs";
import {StdioClientTransport} from "../scripts/dev-js-tests/stdio-fixture.mjs";
import {compileNative,runNativeProgram} from "../src/native-language.mjs";
import {nativeGraphSchema} from "../src/native-program-codec.mjs";
import {applyNativeSequenceDelta} from "../src/native-sequence-delta.mjs";
import {runNativeSequenceDemand} from "../src/native-sequence-demand.mjs";
import {createNativeRevisionDemand} from "../src/native-computation.mjs";
import {createNativeEditSession} from "../src/native-edit-session.mjs";
import {createNativeResourcePool} from "../src/native-resources.mjs";
import {encodeNativeValue} from "../src/native-values.mjs";

const graph=source=>compileNative(source,{schema:nativeGraphSchema});
const request=(name,sequenceParameter="xs",args={})=>({function:name,sequenceParameter,arguments:args});
function reference(program,requests,sequence){
  let values=sequence.initial.map(String);
  const evaluate=()=>requests.map(r=>runNativeProgram(program,r.function,{...r.arguments,[r.sequenceParameter]:values}));
  const epochs=[evaluate()];
  for(const patch of sequence.deltas??[]){
    values=applyNativeSequenceDelta(values,patch);
    epochs.push(evaluate());
  }
  return epochs;
}
function parity(result,expected){
  assert.deepEqual(result.epochs.map(e=>e.values.map(encodeNativeValue)),expected.map(e=>e.map(encodeNativeValue)));
}
test("one certified additive summary serves independent roots, renamed steps, seeds and sparse input revisions",t=>{
  const p=graph("fn step(a:int,v:int,i:int,c:int)->int=a+v*v+i*c; "+
    "fn same(b:int,w:int,j:int,k:int)->int=b+j*k+w*w; "+
    "fn total(xs:ints,seed:int,c:int)->int=fold(step,xs,seed,c); "+
    "fn charge(ys:ints,start:int,k:int)->int=fold(same,ys,start,k)+7; "+
    "fn report(xs:ints)->int=total(xs,11,3)*2;");
  const n=12000,initial=Array.from({length:n},(_,i)=>i%21-10);
  const requests=[request("total","xs",{seed:5,c:3}),request("charge","ys",{start:-9,k:3}),request("report")];
  const sequence={initial,deltas:[
    {length:n,edits:[[10,1,["90071992547409930001"]],[n-10,1,["-1000"]]]},
    {length:n,edits:[[n,0,["7","-3"]]]},
    {length:n+2,edits:[[n,2,[]]]}
  ]};
  const result=runNativeSequenceDemand(p,requests,sequence);
  parity(result,reference(p,requests,sequence));
  assert.equal(result.execution.initialOffsetEvaluations,n);
  assert.equal(result.execution.summaryBuilds,1);
  assert.equal(result.execution.deltaOffsetEvaluations,8);
  assert.equal(result.execution.updatedSummaries,3);
  assert.equal(result.execution.fallbackFolds,0);
  assert.equal(result.execution.copiedUnchangedElements,0);
  assert.equal(result.execution.retainedSummaries,1);
  assert.ok(result.execution.summaryHits>=8);
  assert.equal(initial[10],0);
  for(const epoch of result.epochs.slice(1))assert.equal(epoch.execution.initialOffsetEvaluations,0);
  t.diagnostic(JSON.stringify({length:n,roots:requests.length,epochs:result.epochs.length,
    initialOffsets:result.execution.initialOffsetEvaluations,deltaOffsets:result.execution.deltaOffsetEvaluations,
    unchangedCopies:result.execution.copiedUnchangedElements,summaryBytes:result.execution.summaryBytes}));
});

test("middle splices update position-independent folds, invalidate only shifted index-sensitive summaries and preserve output values",()=>{
  const p=graph("fn add(a:int,v:int,i:int)->int=a+v*v; "+
    "fn indexed(a:int,v:int,i:int)->int=a+v*i; "+
    "fn total(xs:ints)->int=fold(add,xs,0); "+
    "fn weighted(xs:ints)->int=fold(indexed,xs,0); "+
    "fn pass(xs:ints)->ints=xs; fn same(xs:ints)->ints=ints_set(xs,-1,8);");
  const sequence={initial:[1,2,3,4,5,6],deltas:[
    {length:6,edits:[[1,1,["20","21"]],[4,1,[]]]},
    {length:6,edits:[[2,1,["-3"]]]},
    {length:6,edits:[[0,6,[]]]},
    {length:0,edits:[[0,0,["9","8"]]]}
  ]};
  const requests=[request("total"),request("weighted"),request("pass"),request("same")];
  const r=runNativeSequenceDemand(p,requests,sequence);
  parity(r,reference(p,requests,sequence));
  assert.equal(r.epochs[1].execution.invalidatedIndexSummaries,1);
  assert.equal(r.epochs[1].execution.updatedSummaries,1);
  assert.equal(r.epochs[1].execution.initialOffsetEvaluations,6);
  assert.equal(r.epochs[2].execution.initialOffsetEvaluations,0);
  assert.equal(r.epochs[2].execution.deltaOffsetEvaluations,4);
  assert.deepEqual(encodeNativeValue(r.epochs[0].values[2]),["1","2","3","4","5","6"]);
  assert.equal(r.epochs[0].values[2],r.epochs[0].values[3]);
  assert.ok(Object.isFrozen(r.epochs[0].values[2]));
  assert.equal(r.epochs[0].execution.outputSnapshotElements,0);
  assert.equal(r.epochs[4].length,2);
});

test("scalar capture specialization and vector identity transfers are exact; nonlinear and wrong-width seeds fall back",()=>{
  const p=graph("fn scale(a:int,v:int,i:int,c:int)->int=c*a+v*i; "+
    "fn vec(a:ints,v:int,i:int,c:int)->ints=ints(ints_get(a,0,0)+v*c,ints_get(a,1,0)+v*i); "+
    "fn nonlinear(a:int,v:int,i:int)->int=a*a+v; "+
    "fn f(xs:ints,c:int)->int=fold(scale,xs,7,c); "+
    "fn v(xs:ints)->ints=fold(vec,xs,ints(11,13),3); "+
    "fn short(xs:ints)->ints=fold(vec,xs,ints(9),3); "+
    "fn non(xs:ints)->int=fold(nonlinear,xs,0);");
  const requests=[request("f","xs",{c:1}),request("f","xs",{c:2}),request("v"),request("short"),request("non")];
  const sequence={initial:[1,-2,3],deltas:[{length:3,edits:[[1,1,["4"]]]},{length:3,edits:[[3,0,["2"]]]}]};
  const r=runNativeSequenceDemand(p,requests,sequence);
  parity(r,reference(p,requests,sequence));
  assert.equal(r.execution.summaryBuilds,1); // scalar and both vector coordinates share one moment family
  assert.equal(r.execution.updatedSummaries,2);
  assert.equal(r.execution.deltaOffsetEvaluations,3);
  assert.equal(r.execution.vectorMomentDemands,3);
  assert.equal(r.execution.fallbackFolds,6);
  assert.equal(r.execution.orderedFoldDemands,3);
  assert.equal(r.epochs[1].execution.initialOffsetEvaluations,0);
  const cold=runNativeSequenceDemand(p,requests,sequence,{maxMemoBytes:0});
  parity(cold,reference(p,requests,sequence));
  assert.equal(cold.execution.summaryBuilds,0);
  assert.equal(cold.execution.retainedBytes,0);
  assert.equal(cold.execution.fallbackFolds,15);
});

test("preconditions and lazy branches retain ordinary semantics and release resources on all failures",()=>{
  const p=graph("fn step(a:int,v:int,i:int)->int requires v>=0=a+v; "+
    "fn add(a:int,v:int,i:int)->int=a+v; "+
    "fn pure(xs:ints)->int=fold(add,xs,0); "+
    "fn check(xs:ints)->int=ints_len(xs)==0?0:fold(step,xs,0); "+
    "fn guarded(xs:ints)->int requires ints_len(xs)>0=fold(add,xs,0);");
  const resources=createNativeResourcePool({maxBytes:64*1024});
  const r=runNativeSequenceDemand(p,[request("pure"),request("check")],{initial:[],deltas:[{length:0,edits:[[0,0,["5"]]]}]},{resources});
  assert.deepEqual(r.epochs.map(e=>e.values),[[0n,0n],[5n,5n]]);
  assert.equal(r.epochs[0].execution.fallbackFolds,0);
  assert.throws(()=>runNativeSequenceDemand(p,[request("pure"),request("check")],
    {initial:[1,2],deltas:[{length:2,edits:[[1,1,["-9"]]]}]},{resources}),
    e=>e.callee==="step"&&e.argumentsMap.get("v")===-9n);
  assert.throws(()=>runNativeSequenceDemand(p,[request("guarded")],
    {initial:[1],deltas:[{length:1,edits:[[0,1,[]]]}]},{resources}),/precondition failed for guarded/);
  for(const patch of [{length:1,edits:[[0,1,["1"]]]},{length:2,edits:[[0,1,["2"]]]},
    {length:1,edits:[[0,0,["01"]]]}])
    assert.throws(()=>runNativeSequenceDemand(p,[request("pure")],{initial:[1],deltas:[patch]},{resources}),/sequence delta/);
  assert.throws(()=>runNativeSequenceDemand(p,[request("pure","xs",{xs:[9]})],{initial:[1]},{resources}),/sequence binding/);
  assert.equal(resources.stats().clients,0);
  assert.equal(resources.stats().estimatedBytes,0);
  const pinned=resources.register("already-resident",()=>0);
  pinned.begin();pinned.reserve(64*1024-64);
  try{
    const limited=runNativeSequenceDemand(p,[request("pure")],{initial:[1,2],deltas:[{length:2,edits:[[0,1,["3"]]]}]},{resources});
    assert.deepEqual(limited.epochs.map(e=>e.values),[[3n],[5n]]);
    assert.equal(limited.execution.retainedBytes,0);
    assert.equal(resources.stats().overBudgetBytes,0);
  }finally{pinned.end();pinned.close();}
});

test("deterministic random splices agree with independent flat execution",()=>{
  const p=graph("fn add(a:int,v:int,i:int)->int=a+v*v; fn pos(a:int,v:int,i:int)->int=a+v*(i+1); "+
    "fn a(xs:ints)->int=fold(add,xs,9); fn b(xs:ints)->int=fold(pos,xs,-3);");
  let state=19;const rand=n=>(state=(Math.imul(state,1664525)+1013904223)>>>0)%n;
  const requests=[request("a"),request("b")];
  for(let trial=0;trial<40;trial++){
    const initial=Array.from({length:rand(40)},()=>rand(51)-25),deltas=[];
    let values=initial.map(String);
    for(let epoch=0;epoch<7;epoch++){
      const at=rand(values.length+1),remove=rand(values.length-at+1),insert=Array.from({length:rand(7)},()=>String(rand(101)-50));
      if(!remove&&!insert.length)insert.push("123");
      if(remove===insert.length&&insert.every((v,i)=>v===values[at+i]))insert[0]="777";
      const delta={length:values.length,edits:[[at,remove,insert]]};deltas.push(delta);
      values=applyNativeSequenceDelta(values,delta);
    }
    const input={initial,deltas};
    parity(runNativeSequenceDemand(p,requests,input),reference(p,requests,input));
  }
});

test("sequence demand is exposed through the existing native run transport, not a separate execution mode",async t=>{
  const source="fn add(a:int,v:int,i:int)->int=a+v; fn total(xs:ints)->int=fold(add,xs,0); fn first(xs:ints)->int=ints_get(xs,0,0);";
  const s=await createNativeEditSession({program:graph(source),solver:"native",proofSpace:false});
  const args={expectedRevision:0,requests:[request("total")],
    sequence:{initial:["100000000000000000000",2],deltas:[{length:2,edits:[[1,1,["5"]]]}]}};
  try{
    const r=await s.run(args);
    assert.deepEqual(r.epochs.map(e=>e.results),[[{type:"int",value:"100000000000000000002"}],[{type:"int",value:"100000000000000000005"}]]);
    assert.equal(r.execution.deltaOffsetEvaluations,2);
    assert.equal(r.revision,0);
    await assert.rejects(s.run({...args,expectedRevision:1}),/revision/i);
    await assert.rejects(s.run({expectedRevision:0,requests:args.requests}),/Sequence binding/);
    assert.equal((await s.run({expectedRevision:0,function:"total",arguments:{xs:[3,5]}})).value,"8");
  }finally{await s.close();}
  const dir=mkdtempSync(path.join(tmpdir(),"gs-sequence-demand-"));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const file=path.join(dir,"program.gs");writeFileSync(file,source);
  const client=new Client({name:"sequence-demand-test",version:"1"});
  await client.connect(new StdioClientTransport({command:process.execPath,args:[
    fileURLToPath(new URL("../src/mcp-stdio.mjs",import.meta.url)),"--native-graph",file,
    "--evolution-store",path.join(dir,"research")]}));
  try{
    const r=await client.callTool({name:"gs_native_run",arguments:args});
    assert.notEqual(r.isError,true,JSON.stringify(r));
    assert.equal(r.structuredContent.epochs[1].results[0].value,"100000000000000000005");
    assert.equal(r.structuredContent.execution.deltaOffsetEvaluations,2);
    const observed=await client.callTool({name:"gs_native_run",arguments:{...args,requests:[request("first")]}});
    assert.notEqual(observed.isError,true,JSON.stringify(observed));
    assert.equal(observed.structuredContent.epochs[1].results[0].value,"100000000000000000000");
    assert.equal(observed.structuredContent.epochs[1].execution.invocationsEvaluated,0);
    assert.equal(observed.structuredContent.execution.observationalReuses,1);
  }finally{await client.close();}
});

test("ordered affine transfers reuse immutable subtrees across point edits and middle splices",t=>{
  const p=graph("fn step(a:int,v:int,i:int)->int=a*v+v*v+3*v; "+
    "fn renamed(b:int,w:int,j:int)->int=b*w+3*w+w*w; "+
    "fn f(xs:ints,s:int)->int=fold(step,xs,s); "+
    "fn g(ys:ints,s:int)->int=fold(renamed,ys,s); "+
    "fn view(xs:ints)->ints=xs;");
  const n=32768,initial=Array.from({length:n},(_,i)=>i%5===0?-1:1);
  const sequence={initial,deltas:[
    {length:n,edits:[[12000,1,["-1"]]]},
    {length:n,edits:[[100,0,["1","-1","2"]]]},
    {length:n+3,edits:[[9000,4,[]]]},
    {length:n-1,edits:[[n-2,1,["-1"]]]}
  ]};
  // Avoid no-op point patches, independently of the implementation.
  sequence.deltas[0].edits[0][0]=12001;
  const req=[request("f","xs",{s:4}),request("g","ys",{s:11}),request("view")];
  const result=runNativeSequenceDemand(p,req,sequence);
  parity(result,reference(p,req,sequence));
  assert.equal(result.execution.fallbackFolds,0);
  assert.equal(result.epochs[0].execution.orderedEvaluatedElements,n);
  assert.equal(result.epochs[0].execution.orderedReusedElements,n);
  for(const epoch of result.epochs.slice(1)){
    assert.ok(epoch.execution.orderedEvaluatedElements<=512,JSON.stringify(epoch.execution));
    assert.ok(epoch.execution.orderedReusedElements>n,JSON.stringify(epoch.execution));
    assert.equal(epoch.execution.copiedUnchangedElements,0);
    assert.ok(epoch.execution.allocatedLeafCells<=1024);
    assert.equal(epoch.execution.outputSnapshotElements,0);
  }
  assert.equal(result.epochs[1].execution.orderedEvaluatedBlocks,1);
  assert.equal(result.epochs[1].execution.orderedCompositions,8);
  assert.ok(result.epochs.every(e=>Object.isFrozen(e.values[2])));
  t.diagnostic(JSON.stringify({length:n,updates:result.epochs.slice(1).map(e=>({
    evaluated:e.execution.orderedEvaluatedElements,reused:e.execution.orderedReusedElements,
    compositions:e.execution.orderedCompositions,allocatedLeafCells:e.execution.allocatedLeafCells
  }))}));
});

test("ordered vector and exact Boolean maps preserve source order, index-sensitive shifts and seed semantics",()=>{
  const p=graph("fn rotate(a:ints,v:int,i:int)->ints=ints(ints_get(a,1,0)+v,ints_get(a,0,0)-v); "+
    "fn indexed(a:int,v:int,i:int)->int= -a+v*i; "+
    "fn positive(v:int)->bool=v>0; "+
    "fn toggle(a:bool,v:int,i:int)->bool=positive(v)?!a:(v==0?false:a); "+
    "fn conditional(a:bool,v:int,i:int)->bool=v>0?false:!a; "+
    "fn p(xs:ints)->ints=fold(rotate,xs,ints(3,9)); "+
    "fn q(xs:ints)->int=fold(indexed,xs,2); "+
    "fn b(xs:ints,s:bool)->bool=fold(toggle,xs,s); "+
    "fn c(xs:ints)->bool=fold(conditional,xs,true);");
  const initial=Array.from({length:4096},(_,i)=>i%3-1),sequence={initial,deltas:[
    {length:4096,edits:[[177,1,["7"]]]},
    {length:4096,edits:[[1024,0,["4","0","-9"]]]},
    {length:4099,edits:[[3,2,[]],[4000,1,["-2"]]]}
  ]};
  const req=[request("p"),request("q"),request("b","xs",{s:false}),request("b","xs",{s:true}),request("c")];
  const result=runNativeSequenceDemand(p,req,sequence);
  parity(result,reference(p,req,sequence));
  assert.equal(result.execution.fallbackFolds,0);
  assert.equal(result.execution.orderedBooleanDemands,3*result.epochs.length);
  assert.ok(result.execution.orderedMatrixProducts>0);
  assert.equal(result.epochs[1].execution.orderedEvaluatedElements,4*128);
  // The scalar multiplier is index-independent. Relative polynomial
  // transfers now also reuse shifted subtrees instead of rebuilding them.
  assert.ok(result.epochs[2].execution.orderedEvaluatedElements<1024,JSON.stringify(result.epochs[2].execution));
  assert.ok(result.epochs[2].execution.relativeReusedElements>3072);
  assert.ok(result.epochs[2].execution.orderedReusedElements>4096*3);
  const cold=runNativeSequenceDemand(p,req,sequence,{maxMemoBytes:0});
  parity(cold,result.epochs.map(e=>e.values));
  assert.equal(cold.execution.orderedFoldDemands,0);
  const resources=createNativeResourcePool({maxBytes:4096});
  const limited=runNativeSequenceDemand(p,req,sequence,{resources});
  parity(limited,result.epochs.map(e=>e.values));
  assert.ok(limited.execution.peakMemoBytes<=4096);
  assert.equal(resources.stats().clients,0);
  assert.equal(resources.stats().estimatedBytes,0);
});

test("total Boolean maps do not speculate through partial transitive steps",()=>{
  const p=graph("fn partial(v:int)->bool requires v>0=true; "+
    "fn step(a:bool,v:int,i:int)->bool=a?partial(v):false; "+
    "fn f(xs:ints,s:bool)->bool=fold(step,xs,s);");
  const sequence={initial:[-1,0,1],deltas:[{length:3,edits:[[0,1,["-2"]]]}]};
  const r=runNativeSequenceDemand(p,[request("f","xs",{s:false})],sequence);
  assert.deepEqual(r.epochs.map(e=>e.values),[[false],[false]]);
  assert.equal(r.execution.orderedBooleanDemands,0);
  assert.equal(r.execution.fallbackFolds,2);
  assert.throws(()=>runNativeSequenceDemand(p,[request("f","xs",{s:true})],sequence),e=>e.callee==="partial");
});

test("actual lazy read dependencies survive revisions, flow across calls, and stop at unchanged scalar results",()=>{
  const p=graph("fn tick(a:int,i:int)->int=a<1000000?a+3:a-1000000; "+
    "fn work(x:int)->int=iterate(tick,1500,x); "+
    "fn selected(xs:ints)->int=ints_get(xs,0,0)>0?ints_get(xs,1,0):ints_get(xs,2,0); "+
    "fn left(xs:ints)->int=work(selected(xs)); "+
    "fn right(xs:ints)->int=work(ints_get(xs,10,0)); "+
    "fn combined(xs:ints)->int=left(xs)+right(xs)+ints_len(xs); "+
    "fn report(xs:ints)->int=combined(xs)+left(xs);");
  const initial=Array.from({length:2048},(_,i)=>i+1),sequence={initial,deltas:[
    {length:2048,edits:[[100,1,["-100"]]]}, // no demanded input changes
    {length:2048,edits:[[2,1,["77"]]]}, // inactive branch
    {length:2048,edits:[[0,1,["-1"]],[2,1,["2"]]]}, // different branch, same value
    {length:2048,edits:[[1,1,["91"]]]}, // formerly demanded, now inactive
    {length:2048,edits:[[2,1,["88"]]]}, // left result changes only
    {length:2048,edits:[[2,1,["2"]]]}, // old exact work result can return
    {length:2048,edits:[[2048,0,["99"]]]} // length changes only
  ]},requests=[request("report"),request("left"),request("right"),request("selected")];
  const result=runNativeSequenceDemand(p,requests,sequence),ordinary=runNativeSequenceDemand(p,requests,sequence,{incremental:false});
  parity(result,reference(p,requests,sequence));parity(result,ordinary.epochs.map(e=>e.values));
  const at=i=>result.epochs[i].execution;
  for(const epoch of [1,2,4]){
    assert.equal(at(epoch).invocationsEvaluated,0,JSON.stringify(at(epoch)));
    assert.equal(at(epoch).observationalReuses,4);
    assert.equal(at(epoch).invalidatedInvocations,0);
  }
  assert.equal(at(3).exactEpochReuses,1);
  assert.equal(at(3).invalidatedInvocations,4);
  assert.equal(at(5).invalidatedInvocations,4);
  assert.equal(at(5).invocationsEvaluated,5); // including work with the new scalar
  assert.equal(at(6).exactEpochReuses,1); // the original scalar is demanded again
  assert.equal(at(7).invalidatedInvocations,2); // only combined and report read the length
  assert.equal(at(7).invocationsEvaluated,2);
  assert.ok(result.execution.crossEpochReuses>0);
  assert.ok(result.execution.evaluated<ordinary.execution.evaluated/2);
});

test("source-valued results rebind to the current immutable root; exact point facts include out-of-range transitions",()=>{
  const p=graph("fn pass(xs:ints)->ints=xs; "+
    "fn first(xs:ints)->int=ints_get(pass(xs),0,123); "+
    "fn tail(xs:ints)->int=ints_get(pass(xs),3,91); "+
    "fn absent(xs:ints)->int=ints_get(xs,90071992547409930001,25); "+
    "fn derived(xs:ints)->ints=ints(first(xs),tail(xs)); "+
    "fn equals(xs:ints)->bool=xs==ints(3,4); "+
    "fn all(xs:ints)->ints=ints_set(xs,0,9);");
  const requests=["pass","first","tail","absent","derived","equals","all"].map(n=>request(n)),
    sequence={initial:[3,4],deltas:[
      {length:2,edits:[[1,1,["8"]]]},
      {length:2,edits:[[2,0,["7","91"]]]},
      {length:4,edits:[[3,1,["16"]]]},
      {length:4,edits:[[0,4,[]]]},
      {length:0,edits:[[0,0,["3","4"]]]}
    ]};
  const r=runNativeSequenceDemand(p,requests,sequence);
  parity(r,reference(p,requests,sequence));
  assert.deepEqual(encodeNativeValue(r.epochs[0].values[0]),["3","4"]);
  assert.deepEqual(encodeNativeValue(r.epochs[1].values[0]),["3","8"]);
  assert.deepEqual(encodeNativeValue(r.epochs[2].values[0]),["3","8","7","91"]);
  assert.deepEqual(encodeNativeValue(r.epochs[5].values[0]),["3","4"]);
  assert.equal(r.epochs[1].execution.invalidatedInvocations,2); // equality and set consume whole
  assert.equal(r.epochs[1].execution.observationalReuses,5);
  assert.equal(r.epochs[2].values[2],91n);
  assert.ok(r.epochs[2].execution.invalidatedInvocations>2); // raw observation changes from absent to present
  assert.ok(r.epochs[3].execution.invalidatedInvocations>2);
  assert.equal(r.epochs[4].values[1],123n);
  assert.equal(r.epochs[5].values[5],true);
});

test("observational reuse preserves previously successful preconditions and never bypasses a new failure",()=>{
  const p=graph("fn check(xs:ints)->int requires ints_get(xs,0,0)>0=ints_get(xs,1,0); "+
    "fn indirect(xs:ints)->int=check(xs)+1; "+
    "fn gated(xs:ints)->int=ints_get(xs,2,0)>0?indirect(xs):0; "+
    "fn full(a:int,v:int,i:int)->int=a+v; "+
    "fn sum(xs:ints)->int=fold(full,xs,0);");
  const resources=createNativeResourcePool({maxBytes:64*1024});
  const ok={initial:[1,5,1,2],deltas:[{length:4,edits:[[3,1,["11"]]]}]};
  const r=runNativeSequenceDemand(p,[request("gated"),request("sum")],ok,{resources});
  parity(r,reference(p,[request("gated"),request("sum")],ok));
  assert.equal(r.epochs[1].execution.observationalReuses,1);
  assert.equal(r.epochs[1].execution.invalidatedInvocations,1);
  assert.equal(r.epochs[1].execution.deltaOffsetEvaluations,2);
  assert.throws(()=>runNativeSequenceDemand(p,[request("gated")],
    {...ok,deltas:[...ok.deltas,{length:4,edits:[[0,1,["-1"]]]}]},{resources}),
    e=>e.callee==="check");
  const guarded={initial:[1,5,1,2],deltas:[
    {length:4,edits:[[0,1,["-1"]],[2,1,["0"]]]},
    {length:4,edits:[[1,1,["9"]]]}
  ]};
  const safe=runNativeSequenceDemand(p,[request("gated")],guarded,{resources});
  assert.deepEqual(safe.epochs.map(e=>e.values),[[6n],[0n],[0n]]);
  assert.equal(safe.epochs[2].execution.invocationsEvaluated,0);
  assert.equal(resources.stats().clients,0);assert.equal(resources.stats().estimatedBytes,0);
});

test("large read footprints and bounded retention fall back conservatively without stale results",()=>{
  const p=graph("fn step(a:int,i:int,xs:ints)->int=a+ints_get(xs,i,0); "+
    "fn f(xs:ints)->int=iterate(step,1000,0,xs); "+
    "fn get(xs:ints)->int=ints_get(xs,0,0); "+
    "fn h(xs:ints)->int=f(xs)+get(xs);");
  const input={initial:Array.from({length:1200},(_,i)=>i),deltas:[
    {length:1200,edits:[[1100,1,["999"]]]},
    {length:1200,edits:[[500,1,["12345"]]]}
  ]},req=[request("h"),request("get")];
  const expected=reference(p,req,input);
  for(const maxMemoBytes of [0,256,4096,256*1024]){
    const resources=createNativeResourcePool({maxBytes:256*1024}),
      r=runNativeSequenceDemand(p,req,input,{resources,maxMemoBytes});
    parity(r,expected);assert.ok(r.execution.peakMemoBytes<=maxMemoBytes);
    assert.equal(resources.stats().clients,0);assert.equal(resources.stats().estimatedBytes,0);
  }
});

test("large direct observation sets collapse to a whole input dependency under the same memory budget",()=>{
  const term=i=>"ints_get(xs,"+i+",0)",combine=terms=>{
    if(terms.length===1)return terms[0];
    const middle=terms.length>>1;
    return "("+combine(terms.slice(0,middle))+"+"+combine(terms.slice(middle))+")";
  };
  const p=graph("fn f(xs:ints)->int="+combine(Array.from({length:1000},(_,i)=>term(i)))+";");
  const initial=Array.from({length:1200},(_,i)=>i),sequence={initial,deltas:[
    {length:1200,edits:[[1100,1,["-8"]]]},{length:1200,edits:[[600,1,["99999"]]]}
  ]};
  const r=runNativeSequenceDemand(p,[request("f")],sequence,{resources:false,maxMemoBytes:256*1024});
  parity(r,reference(p,[request("f")],sequence));
  assert.equal(r.execution.collapsedObservations,3);
  assert.equal(r.execution.invalidatedInvocations,2);
  assert.equal(r.execution.wholeSequenceDependencies,3);
  assert.ok(r.execution.peakMemoBytes<4096);
});
test("mixed dynamic graph dependencies agree with flat interpretation after random edits and repeated values",()=>{
  const p=graph("fn p(xs:ints,k:int)->int=ints_get(xs,k,19); "+
    "fn q(xs:ints)->int=p(xs,p(xs,0)); "+
    "fn r(xs:ints)->int=ints_len(xs)>4?(q(xs)>0?p(xs,4):p(xs,3)):p(xs,1); "+
    "fn s(xs:ints)->ints=ints(r(xs),q(xs)); "+
    "fn u(xs:ints)->int=ints_get(s(xs),1,0)*p(xs,2); "+
    "fn v(xs:ints)->bool=s(xs)==ints(19,19); "+
    "fn w(xs:ints)->ints=ints_len(xs)>4?xs:ints_concat(xs,ints(7)); "+
    "fn z(xs:ints)->int=ints_get(w(xs),5,0)+u(xs);");
  const req=["r","q","s","u","v","w","z"].map(n=>request(n));
  let seed=2137;const rnd=n=>(seed=(Math.imul(seed,1664525)+1013904223)>>>0)%n;
  for(let trial=0;trial<35;trial++){
    const initial=Array.from({length:rnd(32)},()=>rnd(11)-4),deltas=[];
    let wire=initial.map(String);
    for(let i=0;i<10;i++){
      const at=rnd(wire.length+1),remove=Math.min(rnd(4),wire.length-at),
        insert=Array.from({length:rnd(4)},()=>String(rnd(11)-4));
      if(!remove&&!insert.length)insert.push("7");
      if(remove===insert.length&&insert.every((v,j)=>v===wire[at+j]))insert[0]="99";
      const patch={length:wire.length,edits:[[at,remove,insert]]};
      deltas.push(patch);wire=applyNativeSequenceDelta(wire,patch);
    }
    const sequence={initial,deltas};
    parity(runNativeSequenceDemand(p,req,sequence,{resources:false,maxMemoBytes:32*1024}),reference(p,req,sequence));
  }
});

test("one retained scope composes code changes, sequence changes, exact calls and ordered fold summaries",()=>{
  const source=(offset,fee,rename=false)=>{
    const step=rename?"transition":"step";
    return "fn "+step+"(a:int,v:int,i:int)->int=a+"+offset+"; "+
      "fn product(a:int,v:int,i:int)->int=a*v+v; "+
      "fn sum(xs:ints)->int=fold("+step+",xs,0); "+
      "fn ordered(xs:ints)->int=fold(product,xs,3); "+
      "fn fee(x:int)->int=x+"+fee+"; "+
      "fn bill(xs:ints)->int=fee(sum(xs)); "+
      "fn first(xs:ints)->int=ints_get(xs,0,0); "+
      "fn view(xs:ints)->ints=xs;";
  };
  const p=graph(source("v*v",3)),renamed=graph(source("v*v",5,true)),changed=graph(source("v*v+v",5,true));
  const n=32768,initial=Array.from({length:n},(_,i)=>i%2===0?1:-1),
    req=["bill","sum","ordered","first","view"].map(name=>request(name)),
    demand=createNativeRevisionDemand({resources:false,maxMemoBytes:8*1024*1024});
  let flat=initial.map(String);
  const check=(program,result)=>assert.deepEqual(result.epochs.at(-1).values.map(encodeNativeValue),
    req.map(r=>encodeNativeValue(runNativeProgram(program,r.function,{...r.arguments,xs:flat}))));
  try{
    const a=demand.run(p,req,{initial});check(p,a);
    assert.equal(a.sequenceRevision,0);
    assert.equal(a.execution.initialOffsetEvaluations,n);
    assert.equal(a.execution.orderedEvaluatedElements,n);
    const b=demand.run(renamed,req,{baseSequenceRevision:0});check(renamed,b);
    assert.equal(b.sequenceRevision,0);
    assert.equal(b.execution.initialOffsetEvaluations,0);
    assert.equal(b.execution.orderedEvaluatedElements,0);
    assert.equal(b.execution.evaluated,2);
    assert.ok(b.execution.crossProgramReuses>=4);
    const exact=demand.run(renamed,[{function:"fee",arguments:{x:String(n)}}]);
    assert.deepEqual(exact.values,[BigInt(n)+5n]);
    assert.equal(exact.execution.evaluated,0);
    const patch={length:n,edits:[[3,1,["1"]]]};
    flat=applyNativeSequenceDelta(flat,patch);
    const c=demand.run(renamed,req,{baseSequenceRevision:0,deltas:[patch]});check(renamed,c);
    assert.equal(c.epochs.length,1);
    assert.equal(c.sequenceRevision,1);
    assert.equal(c.execution.initialOffsetEvaluations,0);
    assert.equal(c.execution.deltaOffsetEvaluations,2);
    assert.equal(c.execution.orderedEvaluatedElements,128);
    assert.equal(c.execution.updatedSummaries,1);
    assert.deepEqual(encodeNativeValue(a.epochs[0].values.at(-1)),initial.map(String));
    const patch2={length:n,edits:[[5,1,["2"]]]};flat=applyNativeSequenceDelta(flat,patch2);
    const d=demand.run(changed,req,{baseSequenceRevision:1,deltas:[patch2]});check(changed,d);
    assert.equal(d.execution.initialOffsetEvaluations,n);
    assert.equal(d.execution.deltaOffsetEvaluations,2);
    assert.equal(d.execution.updatedSummaries,1); // the new formula reuses its existing quadratic moment
    assert.equal(d.execution.momentBuilds,1); // only the new linear moment needs a scan
    assert.equal(d.execution.orderedEvaluatedElements,128);
    assert.equal(d.sequenceRevision,2);
    const repeat=demand.run(changed,req,{baseSequenceRevision:2});check(changed,repeat);
    assert.equal(repeat.execution.evaluated,0);
    assert.equal(repeat.execution.orderedEvaluatedElements,0);
    assert.equal(repeat.execution.initialOffsetEvaluations,0);
    assert.throws(()=>demand.run(changed,req,{baseSequenceRevision:1}),/stale sequence revision/);
    assert.equal(demand.run(changed,req,{baseSequenceRevision:2}).sequenceRevision,2);
  }finally{demand.close();}
});

test("a failed multi-revision demand rolls back its input without recycling speculative tokens",()=>{
  const p=graph("fn step(a:int,v:int,i:int)->int=a+v*v; fn sum(xs:ints)->int=fold(step,xs,0); "+
    "fn first(xs:ints)->int=ints_get(xs,0,0); fn guarded(xs:ints)->int requires ints_get(xs,0,0)>0=sum(xs);");
  const pool=createNativeResourcePool({maxBytes:256*1024}),demand=createNativeRevisionDemand({resources:pool});
  const req=[request("sum"),request("first"),request("guarded")];
  try{
    const a=demand.run(p,req,{initial:[1,2,3]});assert.deepEqual(a.epochs[0].values,[14n,1n,14n]);
    assert.throws(()=>demand.run(p,req,{baseSequenceRevision:0,deltas:[
      {length:3,edits:[[1,1,["9"]]]},{length:3,edits:[[0,1,["-1"]]]}
    ]}),/precondition failed for guarded/);
    const after=demand.run(p,req,{baseSequenceRevision:0});
    assert.deepEqual(after.epochs[0].values,[14n,1n,14n]);
    assert.throws(()=>demand.run(p,req,{baseSequenceRevision:0,deltas:[
      {length:3,edits:[[1,1,["4"]]]},{length:999,edits:[[0,1,["3"]]]}
    ]}),/sequence delta/);
    const next=demand.run(p,req,{baseSequenceRevision:0,deltas:[{length:3,edits:[[2,1,["4"]]]}]});
    assert.equal(next.sequenceRevision,1);assert.deepEqual(next.epochs[0].values,[21n,1n,21n]);
    const reset=demand.run(p,req,{initial:[4,5]});
    assert.equal(reset.sequenceRevision,2);assert.deepEqual(reset.epochs[0].values,[41n,4n,41n]);
    assert.throws(()=>demand.run(p,req,{baseSequenceRevision:0}),/stale sequence revision/);
    assert.equal(demand.run(p,req,{baseSequenceRevision:2}).execution.evaluated,0);
    assert.throws(()=>demand.run(p,req,{initial:[0,9]}),/precondition failed/);
    assert.deepEqual(demand.run(p,req,{baseSequenceRevision:2}).epochs[0].values,[41n,4n,41n]);
  }finally{demand.close();}
  assert.equal(pool.stats().clients,0);assert.equal(pool.stats().estimatedBytes,0);
});

test("retained input and exact argument paths stay distinct across resets and zero memory budgets",()=>{
  const p=graph("fn first(xs:ints)->int=ints_get(xs,0,0); fn pass(xs:ints)->ints=xs; "+
    "fn pair(xs:ints,ys:ints)->int=first(xs)*100+first(ys);");
  const req=[request("pass"),request("pair","xs",{ys:[7]})];
  for(const maxMemoBytes of [0,512,64*1024]){
    const demand=createNativeRevisionDemand({resources:false,maxMemoBytes});
    try{
      const a=demand.run(p,req,{initial:[7,8]});
      assert.deepEqual(a.epochs[0].values.map(encodeNativeValue),[["7","8"],"707"]);
      const exact=demand.run(p,[{function:"pair",arguments:{xs:[7,8],ys:[7]}}]);
      assert.deepEqual(exact.values,[707n]);
      const b=demand.run(p,req,{baseSequenceRevision:0,deltas:[{length:2,edits:[[0,1,["9"]]]}]});
      assert.deepEqual(b.epochs[0].values.map(encodeNativeValue),[["9","8"],"907"]);
      assert.deepEqual(demand.run(p,[{function:"pair",arguments:{xs:[7,8],ys:[7]}}]).values,[707n]);
      assert.deepEqual(a.epochs[0].values.map(encodeNativeValue),[["7","8"],"707"]);
      assert.ok(b.execution.retainedBytes<=maxMemoBytes);
      assert.deepEqual(demand.run(p,req,{initial:[3]}).epochs[0].values.map(encodeNativeValue),[["3"],"307"]);
    }finally{demand.close();}
  }
});
test("native MCP continues sparse input after a committed code edit without re-uploading the array",async t=>{
  const dir=mkdtempSync(path.join(tmpdir(),"gs-combined-revisions-"));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const file=path.join(dir,"program.gs");
  writeFileSync(file,"fn add(a:int,v:int,i:int)->int=a+v; fn sum(xs:ints)->int=fold(add,xs,0); fn bill(xs:ints)->int=sum(xs)+1;");
  const client=new Client({name:"combined-revisions-test",version:"1"});
  await client.connect(new StdioClientTransport({command:process.execPath,args:[
    fileURLToPath(new URL("../src/mcp-stdio.mjs",import.meta.url)),"--native-graph",file,
    "--evolution-store",path.join(dir,"research")]}));
  const call=async(name,args)=>{
    const r=await client.callTool({name,arguments:args});assert.notEqual(r.isError,true,JSON.stringify(r));return r.structuredContent;
  };
  try{
    const requests=[request("bill"),request("sum")],args={expectedRevision:0,requests,reuseResults:true};
    const a=await call("gs_native_run",{...args,maxMemoBytes:128*1024,sequence:{initial:[1,2,3]}});
    assert.equal(a.sequenceRevision,0);assert.equal(a.epochs[0].results[0].value,"7");
    const preview=await call("gs_native_preview",{expectedRevision:0,source:"bill=sum(xs)+9;",intendedChanges:["bill"]});
    assert.equal((await call("gs_native_accept",{expectedRevision:0,id:preview.id})).revision,1);
    const b=await call("gs_native_run",{...args,expectedRevision:1,sequence:{baseSequenceRevision:0,deltas:[{length:3,edits:[[1,1,["5"]]]}]}});
    assert.equal(b.sequenceRevision,1);assert.equal(b.epochs.length,1);
    assert.deepEqual(b.epochs[0].results.map(r=>r.value),["18","9"]);
    assert.equal(b.execution.initialOffsetEvaluations,0);assert.equal(b.execution.deltaOffsetEvaluations,2);
    const stale=await client.callTool({name:"gs_native_run",arguments:{...args,expectedRevision:1,sequence:{baseSequenceRevision:0}}});
    assert.equal(stale.isError,true);
    const c=await call("gs_native_run",{...args,expectedRevision:1,sequence:{baseSequenceRevision:1}});
    assert.equal(c.execution.evaluated,0);
  }finally{await client.close();}
});

test("clearing or resizing a retained session never recycles its public input revision",async()=>{
  const s=await createNativeEditSession({program:graph("fn f(xs:ints)->int=ints_get(xs,0,0);"),solver:"native",proofSpace:false});
  const args={expectedRevision:0,reuseResults:true,requests:[request("f")]};
  try{
    const a=await s.run({...args,maxMemoBytes:8192,sequence:{initial:[1,2,3]}});
    assert.equal(a.sequenceRevision,0);
    const resized=await s.run({...args,maxMemoBytes:16384,sequence:{baseSequenceRevision:0}});
    assert.equal(resized.sequenceRevision,0);
    assert.equal(resized.epochs[0].results[0].value,"1");
    assert.equal(resized.execution.memoBudgetBytes,16384);
    assert.equal(resized.execution.evaluated,0);
    const zero=await s.run({...args,maxMemoBytes:0,sequence:{baseSequenceRevision:0}});
    assert.equal(zero.sequenceRevision,0);assert.equal(zero.execution.retainedBytes,0);
    assert.equal(zero.epochs[0].results[0].value,"1");
    const restored=await s.run({...args,maxMemoBytes:8192,sequence:{baseSequenceRevision:0}});
    assert.equal(restored.sequenceRevision,0);assert.equal(restored.execution.evaluated,1);
    await assert.rejects(s.run({...args,maxMemoBytes:4096,sequence:{initial:["bad"]}}),/invalid ints/);
    assert.equal((await s.run({...args,sequence:{baseSequenceRevision:0}})).epochs[0].results[0].value,"1");
    await s.run({expectedRevision:0,function:"f",arguments:{xs:[99]},reuseResults:false});
    const b=await s.run({...args,sequence:{initial:[7,8]}});
    assert.equal(b.sequenceRevision,1);
    await assert.rejects(s.run({...args,sequence:{baseSequenceRevision:0}}),/stale sequence revision/);
    const c=await s.run({...args,maxMemoBytes:16384,sequence:{initial:[4]}});
    assert.equal(c.sequenceRevision,2);
    assert.equal((await s.run({...args,sequence:{baseSequenceRevision:2}})).epochs[0].results[0].value,"4");
  }finally{await s.close();}
});

test("symbolic index prefixes eliminate scans for separated powers, and mixed powers reuse shifted storage blocks",t=>{
  const p=graph("fn sep(a:int,v:int,i:int,c:int)->int=a+v*v+c*i*i-i+3; "+
    "fn prefix(a:int,v:int,i:int,c:int)->int=a+c*i*i+2*i+7; "+
    "fn mixed(a:int,v:int,i:int,c:int)->int=a+v*i*i+c*i+v*c; "+
    "fn recur(a:int,v:int,i:int,c:int)->int=-a+v*i*i+c*i; "+
    "fn s(xs:ints)->int=fold(sep,xs,9,7); fn p(xs:ints)->int=fold(prefix,xs,-2,5); "+
    "fn m(xs:ints)->int=fold(mixed,xs,11,3); fn r(xs:ints)->int=fold(recur,xs,17,-4);");
  const n=8192,initial=Array.from({length:n},(_,i)=>i%7-3),requests=["s","p","m","r"].map(name=>request(name)),
    sequence={initial,deltas:[
      {length:n,edits:[[100,1,["123456789012345678901"]]]},
      {length:n,edits:[[10,0,["7","-9","3"]]]},
      {length:n+3,edits:[[50,2,[]],[4000,1,["8"]]]},
      {length:n+1,edits:[[1,1,["2","-8"]],[6000,1,[]]]}
    ]};
  const r=runNativeSequenceDemand(p,requests,sequence);
  parity(r,reference(p,requests,sequence));
  parity(r,runNativeSequenceDemand(p,requests,sequence,{incremental:false}).epochs.map(e=>e.values));
  assert.equal(r.epochs[0].execution.initialOffsetEvaluations,n);
  assert.equal(r.epochs[0].execution.separableIndexDemands,2);
  assert.equal(r.epochs[0].execution.relativeEvaluatedElements,2*n);
  assert.equal(r.epochs[1].execution.deltaOffsetEvaluations,4); // separated and mixed point deltas
  assert.equal(r.epochs[1].execution.relativeEvaluatedElements,128); // only the nonunit recurrence
  for(const epoch of r.epochs.slice(1)){
    assert.equal(epoch.execution.initialOffsetEvaluations,0);
    assert.equal(epoch.execution.invalidatedIndexSummaries,0);
    assert.ok(epoch.execution.relativeEvaluatedElements<1024,JSON.stringify(epoch.execution));
    assert.ok(epoch.execution.relativeReusedElements>n-1024);
  }
  const only=runNativeSequenceDemand(p,[request("p")],sequence);
  assert.equal(only.execution.initialOffsetEvaluations,0);
  assert.equal(only.execution.deltaOffsetEvaluations,0);
  assert.equal(only.execution.orderedEvaluatedElements,0);
  parity(only,reference(p,[request("p")],sequence));
  t.diagnostic(JSON.stringify(r.epochs.map(e=>({
    length:e.length,offsets:e.execution.initialOffsetEvaluations,delta:e.execution.deltaOffsetEvaluations,
    relative:e.execution.relativeEvaluatedElements,reused:e.execution.relativeReusedElements}))));
});

test("relative affine transfers preserve zero, signed and power-of-two factors, variable multipliers and exact captures",()=>{
  const p=graph("fn fixed(a:int,v:int,i:int,c:int)->int=c*a+v*i*i-i+7; "+
    "fn variable(a:int,v:int,i:int,c:int)->int=v*a+c*v*i+i*i*i; "+
    "fn f(xs:ints,c:int,s:int)->int=fold(fixed,xs,s,c); "+
    "fn g(xs:ints)->int=fold(variable,xs,13,-5);");
  const n=2048,initial=Array.from({length:n},(_,i)=>i%2===0?1:-1),sequence={initial,deltas:[
    {length:n,edits:[[12,0,["2","-1","0"]]]},
    {length:n+3,edits:[[43,2,[]],[100,1,["-3"]]]},
    {length:n+1,edits:[[0,1,["17"]]]}
  ]},requests=[0,1,-1,2,-2].map(c=>request("f","xs",{c,s:11})).concat(request("g"));
  const result=runNativeSequenceDemand(p,requests,sequence);
  parity(result,reference(p,requests,sequence));
  assert.equal(result.execution.invalidatedIndexSummaries,0);
  assert.ok(result.epochs[1].execution.relativeReusedElements>5*n);
  assert.ok(result.epochs[1].execution.relativeEvaluatedElements<6*512);
  const pool=createNativeResourcePool({maxBytes:4096});
  const evicted=runNativeSequenceDemand(p,requests,sequence,{resources:pool});
  parity(evicted,result.epochs.map(e=>e.values));
  assert.ok(evicted.execution.peakMemoBytes<=4096);
  assert.equal(pool.stats().clients,0);
});

test("index-dependent multipliers and higher-degree offsets retain exact fallback semantics",()=>{
  const ninth=Array(9).fill("i").join("*");
  const p=graph("fn step(a:int,v:int,i:int)->int=(i+1)*a+v; "+
    "fn mixed(a:int,v:int,i:int)->int=a+v*"+ninth+"; "+
    "fn a(xs:ints)->int=fold(step,xs,0); fn b(xs:ints)->int=fold(mixed,xs,0);");
  const n=1024,requests=[request("a"),request("b")],sequence={
    initial:Array.from({length:n},(_,i)=>i%2),
    deltas:[{length:n,edits:[[3,0,["2","3"]]]}]
  };
  const r=runNativeSequenceDemand(p,requests,sequence);
  parity(r,reference(p,requests,sequence));
  assert.equal(r.execution.relativeFoldDemands,0);
  assert.equal(r.epochs[1].execution.invalidatedIndexSummaries,1);
  assert.equal(r.epochs[1].execution.initialOffsetEvaluations,n+2);
  assert.ok(r.epochs[1].execution.orderedEvaluatedElements>=n-128);
});

test("relative polynomial translation obeys evaluation and composition at arbitrary signed origins",async()=>{
  const {translateAffinePolynomial}=await import("../src/native-fold-synthesis.mjs");
  const evaluate=(coefficients,x)=>coefficients.reduceRight((n,c)=>n*x+c,0n);
  let seed=913;
  const random=n=>(seed=(Math.imul(seed,1664525)+1013904223)>>>0)%n;
  for(let degree=0;degree<=8;degree++)for(let i=0;i<50;i++){
    const p=Array.from({length:degree+1},()=>BigInt(random(1001)-500)),
      d=BigInt(random(4001)-2000),e=BigInt(random(4001)-2000),x=BigInt(random(4001)-2000);
    const translated=translateAffinePolynomial(p,d);
    assert.equal(evaluate(translated,x),evaluate(p,x+d));
    assert.deepEqual(translateAffinePolynomial(translated,e),translateAffinePolynomial(p,d+e));
  }
});

test("a constant captured additive offset is evaluated from length without visiting input elements",()=>{
  const p=graph("fn step(a:int,v:int,i:int,c:int)->int=a+c+3; fn f(xs:ints,c:int)->int=fold(step,xs,11,c);");
  const initial=Array.from({length:8192},(_,i)=>i),sequence={initial,deltas:[
    {length:8192,edits:[[100,1,["99999"]]]},
    {length:8192,edits:[[3,0,["7","8"]]]},
    {length:8194,edits:[[1000,4,[]]]}
  ]},requests=[request("f","xs",{c:7}),request("f","xs",{c:-3})];
  const r=runNativeSequenceDemand(p,requests,sequence);
  parity(r,reference(p,requests,sequence));
  assert.equal(r.execution.initialOffsetEvaluations,0);
  assert.equal(r.execution.deltaOffsetEvaluations,0);
  assert.equal(r.execution.orderedEvaluatedElements,0);
  assert.deepEqual(r.epochs.map(e=>e.values),[8192,8192,8194,8190].map(n=>[11n+10n*BigInt(n),11n]));
});

test("a temporary resource pool contraction evicts only derived work, not retained sequence revisions",()=>{
  const p=graph("fn add(a:int,v:int,i:int)->int=a+v; fn sum(xs:ints)->int=fold(add,xs,0); fn first(xs:ints)->int=ints_get(xs,0,0);");
  const pool=createNativeResourcePool({maxBytes:64*1024}),demand=createNativeRevisionDemand({resources:pool});
  const req=[request("sum"),request("first")],initial=Array(2048).fill(1);
  try{
    const a=demand.run(p,req,{initial});
    assert.deepEqual(a.epochs[0].values,[2048n,1n]);
    assert.ok(a.execution.retainedBytes>0);
    pool.withBudget(0,()=>{
      const b=demand.run(p,req,{baseSequenceRevision:0,deltas:[{length:2048,edits:[[0,1,["7"]]]}]});
      assert.equal(b.sequenceRevision,1);
      assert.deepEqual(b.epochs[0].values,[2054n,7n]);
      assert.equal(b.execution.memoBudgetBytes,0);
      assert.equal(b.execution.retainedBytes,0);
    });
    const c=demand.run(p,req,{baseSequenceRevision:1});
    assert.deepEqual(c.epochs[0].values,[2054n,7n]);
    assert.equal(c.execution.memoBudgetBytes,64*1024);
    assert.ok(c.execution.retainedBytes>0);
    assert.equal(demand.run(p,req,{baseSequenceRevision:1}).execution.evaluated,0);
    assert.throws(()=>demand.resize(-1),/Invalid native execution memo budget/);
    assert.equal(demand.run(p,req,{baseSequenceRevision:1}).execution.evaluated,0);
  }finally{demand.close();}
  assert.equal(pool.stats().clients,0);assert.equal(pool.stats().estimatedBytes,0);
});

test("one canonical moment basis serves different captures, functions, seeds and changed code",()=>{
  const source=(changed=false)=>"fn step(a:int,v:int,i:int,c:int)->int=a+c*v*v+(c+1)*v+c*i; "+
    "fn other(a:int,v:int,i:int,d:int)->int=a+2*v*v-d*v+5*i; "+
    "fn f(xs:ints,c:int,s:int)->int=fold(step,xs,s,c); "+
    "fn g(xs:ints,d:int)->int=fold(other,xs,17,d); "+
    "fn h(xs:ints)->int="+(changed?"fold(other,xs,19,7)-fold(step,xs,3,5)":"fold(other,xs,19,7)+fold(step,xs,3,5)")+";";
  const p=graph(source()),q=graph(source(true)),n=16384,initial=Array.from({length:n},(_,i)=>i%19-9),
    requests=[-2,-1,0,1,2,7].map(c=>request("f","xs",{c,s:13})).concat(
      [0,3,-5].map(d=>request("g","xs",{d})),request("h")),
    demand=createNativeRevisionDemand({resources:false,maxMemoBytes:2*1024*1024});
  let flat=initial.map(String);
  const check=(program,result)=>assert.deepEqual(result.epochs.at(-1).values.map(encodeNativeValue),
    requests.map(r=>encodeNativeValue(runNativeProgram(program,r.function,{...r.arguments,xs:flat}))));
  try{
    const a=demand.run(p,requests,{initial});check(p,a);
    // The first capture needs both powers. Nine different consumers
    // calculate the same two numerical families only once.
    assert.equal(a.execution.initialOffsetEvaluations,n);
    assert.equal(a.execution.momentBuilds,2);
    assert.equal(a.execution.momentElementEvaluations,2*n);
    assert.ok(a.execution.momentHits>=12);
    const patch={length:n,edits:[[13,1,["123456789012345678901"]]]};
    flat=applyNativeSequenceDelta(flat,patch);
    const b=demand.run(q,requests,{baseSequenceRevision:0,deltas:[patch]});check(q,b);
    assert.equal(b.execution.initialOffsetEvaluations,0);
    assert.equal(b.execution.momentBuilds,0);
    assert.equal(b.execution.momentUpdated,2);
    assert.equal(b.execution.deltaOffsetEvaluations,4);
    const same=demand.run(p,requests,{baseSequenceRevision:1});check(p,same);
    assert.equal(same.execution.momentBuilds,0);
    assert.equal(same.execution.momentElementEvaluations,0);
  }finally{demand.close();}
});

test("weighted moment degrees share the same coefficient-independent immutable storage summaries",()=>{
  const p=graph("fn high(a:int,v:int,i:int,c:int)->int=a+c*v*i*i+v*i+3*v; "+
    "fn low(a:int,v:int,i:int,c:int)->int=a+c*v*i-v; "+
    "fn plain(a:int,v:int,i:int)->int=a+v; "+
    "fn h(xs:ints,c:int)->int=fold(high,xs,9,c); "+
    "fn l(xs:ints,c:int)->int=fold(low,xs,11,c); fn s(xs:ints)->int=fold(plain,xs,0);");
  const n=16384,initial=Array.from({length:n},(_,i)=>i%23-11),
    requests=[request("h","xs",{c:3}),request("h","xs",{c:-5}),request("l","xs",{c:7}),request("s")],
    sequence={initial,deltas:[
      {length:n,edits:[[17,0,["7","-9"]]]},
      {length:n+2,edits:[[300,1,["1234567890123456789"]]]},
      {length:n+2,edits:[[10,2,[]],[1000,1,["-99"]]]}
    ]};
  const r=runNativeSequenceDemand(p,requests,sequence,{resources:false,maxMemoBytes:4*1024*1024});
  parity(r,reference(p,requests,sequence));
  assert.equal(r.epochs[0].execution.relativeEvaluatedElements,n);
  assert.equal(r.epochs[0].execution.momentBuilds,1);
  assert.equal(r.epochs[0].execution.momentElementEvaluations,n);
  assert.ok(r.epochs[0].execution.momentHits>=3);
  for(const e of r.epochs.slice(1)){
    assert.equal(e.execution.initialOffsetEvaluations,0);
    assert.ok(e.execution.relativeEvaluatedElements<=512,JSON.stringify(e.execution));
    assert.equal(e.execution.momentUpdated,1);
  }
  const reversed=runNativeSequenceDemand(p,requests.slice().reverse(),sequence);
  parity(reversed,reference(p,requests.slice().reverse(),sequence));
});

test("dormant additive computations replay sparse committed changes and cancel intermediate values",()=>{
  const p=graph("fn add(a:int,v:int,i:int)->int=a+v*v; fn sum(xs:ints)->int=fold(add,xs,0); "+
    "fn first(xs:ints)->int=ints_get(xs,0,0); fn checked(xs:ints)->int requires ints_get(xs,0,0)>0=sum(xs);");
  const n=32768,initial=Array(n).fill("1"),pool=createNativeResourcePool({maxBytes:2*1024*1024}),
    demand=createNativeRevisionDemand({resources:pool,maxMemoBytes:1024*1024});
  let flat=initial,revision=0;
  try{
    const a=demand.run(p,[request("sum")],{initial});
    assert.equal(a.epochs[0].values[0],BigInt(n));
    for(let i=0;i<16;i++){
      const patch={length:n,edits:[[50,1,[i%2?"1":"2"]],[100+i,1,["3"]]]};
      flat=applyNativeSequenceDelta(flat,patch);
      const b=demand.run(p,[request("first")],{baseSequenceRevision:revision,deltas:[patch]});
      revision=b.sequenceRevision;
      assert.equal(b.execution.momentElementEvaluations,0); // no eager updates
    }
    const c=demand.run(p,[request("sum")],{baseSequenceRevision:revision});
    assert.equal(c.epochs[0].values[0],runNativeProgram(p,"sum",{xs:flat}));
    assert.equal(c.execution.initialOffsetEvaluations,0);
    assert.equal(c.execution.lineageTransitions,16);
    assert.equal(c.execution.deltaOffsetEvaluations,2); // 16 copies of the same net replacement
    assert.ok(c.execution.lineageCombinedContributions>=60);
    const bad={length:n,edits:[[0,1,["-1"]]]};
    assert.throws(()=>demand.run(p,[request("checked")],{baseSequenceRevision:revision,deltas:[bad]}),/precondition failed/);
    const good={length:n,edits:[[1,1,["7"]]]};
    flat=applyNativeSequenceDelta(flat,good);
    const d=demand.run(p,[request("first")],{baseSequenceRevision:revision,deltas:[good]});revision=d.sequenceRevision;
    const after=demand.run(p,[request("sum")],{baseSequenceRevision:revision});
    assert.equal(after.epochs[0].values[0],runNativeProgram(p,"sum",{xs:flat}));
    assert.equal(after.execution.initialOffsetEvaluations,0);
    assert.equal(after.execution.lineageTransitions,1);
    // A reset is a new input, not a continuation of an old lineage.
    const reset=demand.run(p,[request("first")],{initial:Array(n).fill("5")});
    const cold=demand.run(p,[request("sum")],{baseSequenceRevision:reset.sequenceRevision});
    assert.equal(cold.epochs[0].values[0],25n*BigInt(n));
    assert.equal(cold.execution.initialOffsetEvaluations,n);
    demand.resize(0);
    const noCache=demand.run(p,[request("sum")],{baseSequenceRevision:reset.sequenceRevision});
    assert.equal(noCache.epochs[0].values[0],25n*BigInt(n));
    assert.equal(noCache.execution.retainedBytes,0);
  }finally{demand.close();}
  assert.equal(pool.stats().clients,0);assert.equal(pool.stats().estimatedBytes,0);
});

test("missing or oversized lineage safely rebuilds dormant computations instead of assuming unchanged values",()=>{
  const p=graph("fn step(a:int,v:int,i:int)->int=a+v*v; fn s(xs:ints)->int=fold(step,xs,0); fn first(xs:ints)->int=ints_get(xs,0,0);");
  const n=4096,initial=Array(n).fill("1"),demand=createNativeRevisionDemand({resources:false,maxMemoBytes:8192});
  try{
    demand.run(p,[request("s")],{initial});
    const patch={length:n,edits:[[100,500,Array(500).fill("3")]]};
    const b=demand.run(p,[request("first")],{baseSequenceRevision:0,deltas:[patch]});
    assert.ok(b.execution.lineageRetentionMisses>0);
    const c=demand.run(p,[request("s")],{baseSequenceRevision:1});
    assert.equal(c.epochs[0].values[0],BigInt(n+4000));
    assert.equal(c.execution.initialOffsetEvaluations,n);
    assert.ok(c.execution.lineageMisses>0);
    assert.ok(c.execution.retainedBytes<=8192);
  }finally{demand.close();}
});

test("scalar and vector capture-specialized identity transfers share one canonical numerical basis",()=>{
  const p=graph("fn scalar(a:int,v:int,i:int,c:int)->int=a+c*v*i*i+v*v+2*i; "+
    "fn vec(a:ints,v:int,i:int,c:int)->ints=ints("+
    "ints_get(a,0,0)+c*v*i*i+v*v+2*i,"+
    "ints_get(a,1,0)-v*v+c*v*i+3,"+
    "ints_get(a,2,0)+v,"+
    "ints_get(a,3,0)+i*i); "+
    "fn specialized(a:ints,v:int,i:int,c:int)->ints=ints(c*ints_get(a,0,0)+v*i,ints_get(a,1,0)+v*v); "+
    "fn f(xs:ints,c:int)->int=fold(scalar,xs,7,c); "+
    "fn g(xs:ints,c:int)->ints=fold(vec,xs,ints(7,11,13,17),c); "+
    "fn h(xs:ints,c:int)->ints=fold(specialized,xs,ints(3,5),c); "+
    "fn wrong(xs:ints)->ints=fold(vec,xs,ints(9),3);");
  const n=4096,initial=Array.from({length:n},(_,i)=>i%7-3),
    req=[request("g","xs",{c:3}),request("f","xs",{c:3}),request("g","xs",{c:-7}),
      request("h","xs",{c:1}),request("h","xs",{c:-1}),request("wrong")],
    sequence={initial,deltas:[
      {length:n,edits:[[40,1,["1234567890123456789"]]]},
      {length:n,edits:[[5,0,["9","-5"]]]},
      {length:n+2,edits:[[300,2,[]]]}
    ]};
  const r=runNativeSequenceDemand(p,req,sequence,{resources:false,maxMemoBytes:4*1024*1024});
  parity(r,reference(p,req,sequence));
  assert.equal(r.epochs[0].execution.momentBuilds,2);
  assert.equal(r.epochs[0].execution.momentElementEvaluations,2*n);
  assert.equal(r.epochs[0].execution.vectorMomentDemands,3);
  assert.ok(r.epochs[0].execution.momentHits>=5);
  assert.equal(r.epochs[0].values[0][0],r.epochs[0].values[1]);
  assert.equal(r.epochs[0].execution.fallbackFolds,0);
  assert.equal(r.epochs[0].execution.transitionFoldDemands,1); // exact shape-establishing execution
  for(const epoch of r.epochs.slice(1)){
    assert.equal(epoch.execution.initialOffsetEvaluations,0);
    assert.equal(epoch.execution.momentUpdated,2);
    assert.ok(epoch.execution.momentElementEvaluations<1024);
    assert.equal(epoch.values[0][0],epoch.values[1]);
  }
  const constrained=runNativeSequenceDemand(p,req,sequence,{maxMemoBytes:2048,resources:false});
  parity(constrained,r.epochs.map(e=>e.values));
  assert.ok(constrained.execution.peakMemoBytes<=2048);
});

test("a lower-degree consumer does not destroy already retained higher moments during point edits",()=>{
  const p=graph("fn high(a:int,v:int,i:int)->int=a+v*i*i*i; fn low(a:int,v:int,i:int)->int=a+v; "+
    "fn h(xs:ints)->int=fold(high,xs,0); fn l(xs:ints)->int=fold(low,xs,0);");
  const n=8192,initial=Array(n).fill("1"),demand=createNativeRevisionDemand({resources:false,maxMemoBytes:2*1024*1024});
  try{
    demand.run(p,[request("h")],{initial});
    const patch={length:n,edits:[[123,1,["7"]]]},flat=applyNativeSequenceDelta(initial,patch);
    const low=demand.run(p,[request("l")],{baseSequenceRevision:0,deltas:[patch]});
    assert.equal(low.epochs[0].values[0],BigInt(n+6));assert.equal(low.execution.deltaOffsetEvaluations,2);
    const high=demand.run(p,[request("h")],{baseSequenceRevision:1});
    assert.equal(high.epochs[0].values[0],runNativeProgram(p,"h",{xs:flat}));
    assert.equal(high.execution.momentHits,1);assert.equal(high.execution.momentElementEvaluations,0);
    assert.equal(high.execution.relativeEvaluatedElements,0);
  }finally{demand.close();}
});

test("length-only state transitions observe length, not values, and retain exact source-dependent seed semantics",()=>{
  const p=graph("fn step(a:int,v:int,i:int)->int=-a+i*i+v-v; "+
    "fn count(a:int,v:int,i:int)->int=a+i*i; "+
    "fn vec(a:ints,v:int,i:int)->ints=ints(ints_get(a,0,0)+i,ints_get(a,1,0)+1); "+
    "fn f(xs:ints)->int=fold(step,xs,3); fn c(xs:ints)->int=fold(count,xs,1); "+
    "fn g(xs:ints)->ints=fold(vec,xs,ints(5,7)); "+
    "fn alias(xs:ints)->ints=fold(vec,xs,xs);");
  const n=65536,initial=Array(n).fill("1"),req=[request("f"),request("c"),request("g")],
    demand=createNativeRevisionDemand({resources:false,maxMemoBytes:1024*1024});
  const expected=n=>{
    let signed=3n;for(let i=0;i<n;i++)signed=-signed+BigInt(i)*BigInt(i);
    const len=BigInt(n),sum=len*(len-1n)/2n,squares=len*(len-1n)*(2n*len-1n)/6n;
    return [signed,1n+squares,[5n+sum,7n+len]];
  };
  try{
    const a=demand.run(p,req,{initial});
    assert.deepEqual(a.epochs[0].values,expected(n));
    assert.equal(a.execution.lengthOnlyFoldDemands,2);
    assert.equal(a.execution.lengthOnlyStepEvaluations,0);
    assert.equal(a.execution.orderedEvaluatedElements,0);
    assert.equal(a.execution.initialOffsetEvaluations,0);
    assert.ok(a.execution.lengthOnlyMatrixProducts<100);
    const b=demand.run(p,req,{baseSequenceRevision:0,deltas:[{length:n,edits:[[123,1,["77"]]]}]});
    assert.deepEqual(b.epochs[0].values,expected(n));
    assert.equal(b.execution.evaluated,0);assert.ok(b.execution.observationalReuses>=3);
    const c=demand.run(p,req,{baseSequenceRevision:1,deltas:[{length:n,edits:[[3,0,["9"]]]}]});
    assert.deepEqual(c.epochs[0].values,expected(n+1));
    assert.equal(c.execution.lengthOnlyFoldDemands,2);
    assert.equal(c.execution.lengthOnlyStepEvaluations,0);
    assert.equal(c.execution.orderedEvaluatedElements,0);
    const alias=demand.run(p,[request("alias")],{initial:[1,2]});
    assert.deepEqual(alias.epochs[0].values,[[2n,4n]]);
    const changed=demand.run(p,[request("alias")],{baseSequenceRevision:alias.sequenceRevision,deltas:[{length:2,edits:[[0,1,["9"]]]}]});
    assert.deepEqual(changed.epochs[0].values,[[10n,4n]]);
    assert.equal(changed.execution.evaluated,1);
  }finally{demand.close();}
});

test("composed polynomial producers share raw moments across different maps and concatenated input origins",async()=>{
  const source=[
    "fn map1(v:int,i:int,k:int)->int=k*v+i+1;",
    "fn map2(v:int,i:int,k:int)->int=v*v+k*i;",
    "fn sum(a:int,v:int,i:int,k:int)->int=a+k*v+i*i;",
    "fn vec(a:ints,v:int,i:int)->ints=ints(ints_get(a,0,0)+v,ints_get(a,1,0)+v+i);",
    "fn f(xs:ints,ys:ints,k:int)->int=fold(sum,map_ints(map2,ints_concat(map_ints(map1,xs,3),ints_concat(map_ints(map1,ys,-2),xs)),k),7,2);",
    "fn g(xs:ints,ys:ints,k:int)->int=fold(sum,map_ints(map2,ints_concat(ys,map_ints(map1,xs,k)),-5),11,-3);",
    "fn h(xs:ints,ys:ints)->ints=fold(vec,ints_concat(map_ints(map1,xs,3),ys),ints(5,7));",
    "fn wrong(xs:ints,ys:ints)->ints=fold(vec,ints_concat(map_ints(map1,xs,3),ys),ints(9));"
  ].join("\n");
  const p=graph(source),{compileNativeModule}=await import("../src/native-codegen.mjs"),
    js=(await import("data:text/javascript,"+encodeURIComponent(compileNativeModule(p,{collections:false}).source))).nativeFunctions;
  const n=4096,ys=[3n,-5n,11n],initial=Array.from({length:n},(_,i)=>String(i%13-6)),
    requests=[request("f","xs",{ys,k:7}),request("g","xs",{ys,k:-3}),request("h","xs",{ys})],
    sequence={initial,deltas:[
      {length:n,edits:[[21,1,["1234567890123456789"]]]},
      {length:n,edits:[[7,0,["19","-2"]]]},
      {length:n+2,edits:[[300,2,[]]]}
    ]};
  const r=runNativeSequenceDemand(p,requests,sequence,{resources:false,maxMemoBytes:4*1024*1024});
  let flat=initial;
  for(let i=0;i<r.epochs.length;i++){
    if(i)flat=applyNativeSequenceDelta(flat,sequence.deltas[i-1]);
    const xs=flat.map(BigInt);
    assert.deepEqual(r.epochs[i].values,[js.f(xs,ys,7n),js.g(xs,ys,-3n),js.h(xs,ys)]);
    assert.equal(r.epochs[i].execution.composedMomentDemands,4);
    if(i)assert.equal(r.epochs[i].execution.initialOffsetEvaluations,0);
  }
  assert.equal(r.epochs[0].execution.momentBuilds,2);
  assert.equal(r.epochs[0].execution.momentElementEvaluations,2*n);
  assert.ok(r.execution.momentHits>=4);
  const ordinary=runNativeSequenceDemand(p,requests,sequence,{resources:false,maxMemoBytes:0});
  parity(ordinary,r.epochs.map(e=>e.values));
  for(const xs of [[],[1n],[2n,-3n]])for(const other of [[],ys]){
    assert.deepEqual(runNativeProgram(p,"wrong",{xs,ys:other}),js.wrong(xs,other));
  }
});

test("length and point demands through nested map/concat preserve local indices, eager admission and precise observations",()=>{
  const p=graph("fn map1(v:int,i:int,k:int)->int=k*v+i; "+
    "fn map2(v:int,i:int)->int=v*v+3*i; "+
    "fn guarded(v:int,i:int)->int requires v>=0=v; "+
    "fn check(c:int)->int requires c>0=c; "+
    "fn len(xs:ints,ys:ints)->int=ints_len(map_ints(map2,ints_concat(ys,map_ints(map1,xs,2)))); "+
    "fn get(xs:ints,ys:ints,i:int)->int=ints_get(map_ints(map2,ints_concat(map_ints(map1,ys,3),map_ints(map1,xs,2))),i,-99); "+
    "fn partial(xs:ints)->int=ints_len(map_ints(guarded,xs)); "+
    "fn eager(xs:ints,c:int)->int=ints_get(map_ints(map1,xs,check(c)),-1,0); "+
    "fn fallback(xs:ints,c:int)->int=ints_get(map_ints(map1,xs,2),0,check(c));");
  const n=4096,ys=[3,5],initial=Array(n).fill("1"),req=[request("len","xs",{ys}),
    request("get","xs",{ys,i:0}),request("get","xs",{ys,i:5}),request("get","xs",{ys,i:"999999999999999999999"})],
    demand=createNativeRevisionDemand({resources:false,maxMemoBytes:1024*1024});
  try{
    const a=demand.run(p,req,{initial});
    assert.deepEqual(a.epochs[0].values,[4098n,81n,40n,-99n]);
    const b=demand.run(p,req,{baseSequenceRevision:0,deltas:[{length:n,edits:[[99,1,["7"]]]}]});
    assert.deepEqual(b.epochs[0].values,a.epochs[0].values);
    assert.equal(b.execution.evaluated,0);assert.equal(b.execution.observationalReuses,4);
    const c=demand.run(p,req,{baseSequenceRevision:1,deltas:[{length:n,edits:[[3,1,["5"]]]}]});
    assert.deepEqual(c.epochs[0].values,[4098n,81n,184n,-99n]);
    assert.equal(c.execution.evaluated,1);assert.equal(c.execution.observationalReuses,3);
    const d=demand.run(p,req,{baseSequenceRevision:2,deltas:[{length:n,edits:[[0,0,["9"]]]}]});
    assert.deepEqual(d.epochs[0].values,[4099n,81n,40n,-99n]);
  }finally{demand.close();}
  assert.throws(()=>runNativeProgram(p,"partial",{xs:[1,-1]}),/precondition failed/);
  assert.throws(()=>runNativeProgram(p,"eager",{xs:[],c:0}),/precondition failed/);
  assert.throws(()=>runNativeProgram(p,"fallback",{xs:[2],c:0}),/precondition failed/);
});

test("polynomial producer demand does not reorder a persistent concatenation overflow past a later operand",async()=>{
  const {persistentNativeSequence,nativeSequenceConcat}=await import("../src/native-persistent-sequence.mjs"),
    {evaluateNativeEntry}=await import("../src/native-language.mjs");
  const p=graph("fn check(c:int)->int requires c>0=c; fn f(xs:ints)->int=ints_get(ints_concat(xs,xs),0,check(0));");
  let xs=persistentNativeSequence(Array(1024).fill(1n));
  while(xs.length<2147483648)xs=nativeSequenceConcat(xs,xs);
  const fn=p.functions.find(f=>f.name==="f"),functions=new Map(p.functions.map(f=>[f.name,f]));
  assert.throws(()=>evaluateNativeEntry(fn,new Map([["xs",xs]]),functions),/unrepresentable sequence length/);
});

test("composed plans follow changed declarations without invalidating the unchanged raw data basis",async()=>{
  const {compileNativeDelta}=await import("../src/native-language.mjs"),
    p=graph("fn map(v:int,i:int,k:int)->int=k*v+i; fn sum(a:int,v:int,i:int)->int=a+v; fn f(xs:ints,k:int)->int=fold(sum,map_ints(map,xs,k),0);"),
    q=compileNativeDelta(p,"map=(k+3)*v+2*i;"),n=8192,
    initial=Array(n).fill("2"),demand=createNativeRevisionDemand({resources:false,maxMemoBytes:1024*1024}),req=[request("f","xs",{k:5})];
  try{
    const a=demand.run(p,req,{initial}),b=demand.run(q,req,{baseSequenceRevision:0});
    const N=BigInt(n);
    assert.equal(a.epochs[0].values[0],10n*N+N*(N-1n)/2n);
    assert.equal(b.epochs[0].values[0],16n*N+N*(N-1n));
    assert.equal(b.execution.momentBuilds,0);assert.equal(b.execution.momentElementEvaluations,0);
    assert.equal(b.execution.momentHits,1);
  }finally{demand.close();}
});

const namedRequest=(fn,sequenceBindings,args={})=>({function:fn,sequenceBindings,arguments:args});
test("independent named sources share a demand without invalidating unrelated full-sequence consumers",()=>{
  const p=graph("fn step(a:int,v:int,i:int)->int=a+v*v+i*v; fn sum(xs:ints)->int=fold(step,xs,0); "+
    "fn both(a:ints,b:ints)->int=sum(a)+sum(b); fn choose(a:ints,b:ints)->ints=ints_get(a,0,0)>0?b:a; "+
    "fn selected(a:ints,b:ints)->int=ints_get(choose(a,b),1,0); fn head(xs:ints)->int=ints_get(xs,0,0);");
  const requests=[namedRequest("sum",{xs:"a"}),namedRequest("sum",{xs:"b"}),namedRequest("both",{a:"a",b:"b"}),
    namedRequest("selected",{a:"a",b:"b"}),namedRequest("head",{xs:"a"}),namedRequest("choose",{a:"a",b:"b"})];
  const n=4096,a=Array(n).fill("1"),b=Array(n).fill("2"),demand=createNativeRevisionDemand({resources:false,maxMemoBytes:2*1024*1024});
  let state={a,b};
  function check(r){
    assert.deepEqual(r.epochs.at(-1).values.map(encodeNativeValue),requests.map(q=>encodeNativeValue(runNativeProgram(p,q.function,
      {...q.arguments,...Object.fromEntries(Object.entries(q.sequenceBindings).map(([k,v])=>[k,state[v]]))}))));
  }
  function update(r,patches){
    for(const [k,v] of Object.entries(patches))state[k]=applyNativeSequenceDelta(state[k],v);
    const next=demand.run(p,requests,{baseSequenceRevision:r.sequenceRevision,deltas:[patches]});check(next);return next;
  }
  try{
    let r=demand.run(p,requests,{initial:state});check(r);
    assert.equal(r.execution.sourceCount,2);assert.equal(r.execution.initialOffsetEvaluations,2*n);
    assert.equal(r.execution.momentElementEvaluations,4*n);
    const original=r.epochs[0].values.at(-1);
    r=update(r,{a:{length:n,edits:[[100,1,["7"]]]}});
    assert.equal(r.execution.changedSources,1);assert.equal(r.execution.deltaOffsetEvaluations,4);
    assert.equal(r.execution.initialOffsetEvaluations,0);assert.ok(r.execution.observationalReuses>=4);
    r=update(r,{b:{length:n,edits:[[1,1,["9"]]]}});
    assert.equal(r.epochs[0].values[3],9n);assert.equal(r.execution.deltaOffsetEvaluations,4);
    assert.equal(encodeNativeValue(original)[1],"2");
    r=update(r,{a:{length:n,edits:[[0,1,["-1"]]]},b:{length:n,edits:[[3,1,["13"]]]}});
    assert.equal(r.execution.changedSources,2);assert.equal(r.execution.deltaOffsetEvaluations,8);
    assert.equal(r.epochs[0].values[3],1n);
    r=update(r,{b:{length:n,edits:[[1,1,["23"]]]}});
    assert.equal(r.epochs[0].values[3],1n);
    assert.deepEqual(r.epochs[0].lengths,{a:n,b:n});
    assert.ok(r.execution.retainedBytes<=2*1024*1024);
  }finally{demand.close();}
});

test("named roots may share storage while bindings and edits remain independent",async()=>{
  const {describeNativeSequenceSharing}=await import("../src/native-persistent-sequence.mjs");
  const p=graph("fn same(a:ints,b:ints)->bool=a==b; fn pass(xs:ints)->ints=xs; "+
    "fn difference(a:ints,b:ints)->int=ints_get(a,0,0)-ints_get(b,0,0);");
  const raw=Array(2048).fill("5"),requests=[namedRequest("pass",{xs:"left"}),namedRequest("pass",{xs:"right"}),
    namedRequest("same",{a:"left",b:"right"}),namedRequest("difference",{a:"left",b:"right"}),
    namedRequest("difference",{a:"left",b:"left"})];
  const r=runNativeSequenceDemand(p,requests,{initial:{left:raw,right:raw},deltas:[
    {left:{length:2048,edits:[[0,1,["11"]]]}}, {right:{length:2048,edits:[[0,1,["-2"]]]}}]});
  assert.notEqual(r.epochs[0].values[0],r.epochs[0].values[1]);
  assert.equal(describeNativeSequenceSharing(r.epochs[0].values.slice(0,2)).physicalCells,2048);
  assert.deepEqual(r.epochs.map(e=>e.values.slice(2)),[[true,0n,0n],[false,6n,0n],[false,13n,0n]]);
  assert.equal(encodeNativeValue(r.epochs[0].values[0])[0],"5");
  assert.equal(encodeNativeValue(r.epochs[1].values[1])[0],"5");
  assert.equal(describeNativeSequenceSharing(r.epochs.flatMap(e=>e.values.slice(0,2))).physicalCells,2304);
});

test("named multi-source transactions roll back on a bad patch or a later evaluation failure",()=>{
  const p=graph("fn add(a:int,v:int,i:int)->int=a+v; fn sum(xs:ints)->int=fold(add,xs,0); "+
    "fn both(a:ints,b:ints)->int requires ints_get(b,0,0)>=0=sum(a)+sum(b);");
  const req=[namedRequest("both",{a:"a",b:"b"})],resources=createNativeResourcePool({maxBytes:1024*1024}),
    demand=createNativeRevisionDemand({resources});
  try{
    const first=demand.run(p,req,{initial:{a:[1,2],b:[3,4]}});assert.equal(first.epochs[0].values[0],10n);
    assert.throws(()=>demand.run(p,req,{baseSequenceRevision:0,deltas:[
      {a:{length:2,edits:[[0,1,["100"]]]},b:{length:3,edits:[[0,1,["7"]]]}}]}),/sequence delta/);
    assert.throws(()=>demand.run(p,req,{baseSequenceRevision:0,deltas:[
      {a:{length:2,edits:[[0,1,["100"]]]}}, {b:{length:2,edits:[[0,1,["-3"]]]}}]}),/precondition failed/);
    assert.throws(()=>demand.run(p,req,{baseSequenceRevision:1}),/stale sequence revision/);
    const recovered=demand.run(p,req,{baseSequenceRevision:0});assert.equal(recovered.epochs[0].values[0],10n);
    const next=demand.run(p,req,{baseSequenceRevision:0,deltas:[{b:{length:2,edits:[[1,1,["7"]]]}}]});
    assert.equal(next.sequenceRevision,1);assert.equal(next.epochs[0].values[0],13n);
    assert.throws(()=>demand.run(p,req,{baseSequenceRevision:1,deltas:[{missing:{length:2,edits:[[0,1,["7"]]]}}]}),/unknown sequence source/);
    assert.throws(()=>demand.run(p,[namedRequest("both",{a:"a",b:"missing"})],{baseSequenceRevision:1}),/sequence binding/);
    assert.equal(demand.run(p,req,{baseSequenceRevision:1}).epochs[0].values[0],13n);
    demand.resize(0);
    const cold=demand.run(p,req,{baseSequenceRevision:1});assert.equal(cold.epochs[0].values[0],13n);assert.equal(cold.execution.retainedBytes,0);
    demand.resize(1024*1024);
    const reset=demand.run(p,req,{initial:{a:[20],b:[30]}});assert.equal(reset.sequenceRevision,2);assert.equal(reset.epochs[0].values[0],50n);
  }finally{demand.close();}
  assert.equal(resources.stats().clients,0);assert.equal(resources.stats().estimatedBytes,0);
});

test("random independent and simultaneous splices preserve exact multi-source polynomial and conditional demands",()=>{
  const p=graph("fn map(v:int,i:int,c:int)->int=c*v+i; fn step(a:int,v:int,i:int)->int=a+v*v+i*v; "+
    "fn sum(a:ints,b:ints,c:int)->int=fold(step,ints_concat(map_ints(map,a,c),b),0); "+
    "fn at(a:ints,b:ints,i:int)->int=ints_get(ints_concat(a,b),i,-7); "+
    "fn select(a:ints,b:ints)->ints=ints_len(a)>ints_len(b)?a:b;");
  const req=[namedRequest("sum",{a:"x",b:"y"},{c:3}),namedRequest("sum",{a:"y",b:"x"},{c:-2}),
    namedRequest("at",{a:"x",b:"y"},{i:5}),namedRequest("select",{a:"x",b:"y"})];
  let seed=37;const rand=n=>(seed=(Math.imul(seed,1664525)+1013904223)>>>0)%n;
  for(let trial=0;trial<16;trial++){
    const initial={x:Array.from({length:rand(30)},()=>String(rand(15)-7)),y:Array.from({length:rand(30)},()=>String(rand(17)-8))},state={...initial},deltas=[],expected=[];
    const evaluate=()=>req.map(r=>runNativeProgram(p,r.function,{...r.arguments,...Object.fromEntries(Object.entries(r.sequenceBindings).map(([k,v])=>[k,state[v]]))}));
    expected.push(evaluate());
    for(let i=0;i<12;i++){
      const patch={};for(const k of i%3===0?["x","y"]:i%3===1?["x"]:["y"]){
        const old=state[k],at=rand(old.length+1),remove=rand(old.length-at+1),insert=Array.from({length:rand(5)},()=>String(rand(21)-10));
        if(!remove&&!insert.length)insert.push("77");
        if(remove===insert.length&&insert.every((v,j)=>v===old[at+j]))insert[0]="77";
        patch[k]={length:old.length,edits:[[at,remove,insert]]};state[k]=applyNativeSequenceDelta(old,patch[k]);
      }
      deltas.push(patch);expected.push(evaluate());
    }
    parity(runNativeSequenceDemand(p,req,{initial,deltas},{resources:false,maxMemoBytes:128*1024}),expected);
  }
});

test("named sequence revisions are available through the existing native MCP run tool",async t=>{
  const source="fn add(a:int,v:int,i:int)->int=a+v; fn sum(xs:ints)->int=fold(add,xs,0); fn both(a:ints,b:ints)->int=sum(a)+sum(b); "+
    "fn nested(r:record(left:ints,right:ints),k:int)=ints_get(r.left,0,0)+ints_get(r.right,0,0)*k;";
  const dir=mkdtempSync(path.join(tmpdir(),"gs-named-demand-"));t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const file=path.join(dir,"program.gs");writeFileSync(file,source);
  const client=new Client({name:"named-demand-test",version:"1"});
  await client.connect(new StdioClientTransport({command:process.execPath,args:[
    fileURLToPath(new URL("../src/mcp-stdio.mjs",import.meta.url)),"--native-graph",file,"--evolution-store",path.join(dir,"research")]}));
  const requests=[namedRequest("both",{a:"left",b:"right"})],base={expectedRevision:0,reuseResults:true,requests};
  try{
    const a=await client.callTool({name:"gs_native_run",arguments:{...base,sequence:{initial:{left:["100000000000000000000",2],right:[3,4]}}}});
    assert.notEqual(a.isError,true,JSON.stringify(a));assert.equal(a.structuredContent.epochs[0].results[0].value,"100000000000000000009");
    const b=await client.callTool({name:"gs_native_run",arguments:{...base,sequence:{baseSequenceRevision:0,deltas:[{right:{length:2,edits:[[1,1,["7"]]]}}]}}});
    assert.notEqual(b.isError,true,JSON.stringify(b));assert.equal(b.structuredContent.epochs[0].results[0].value,"100000000000000000012");
    assert.equal(b.structuredContent.sequenceRevision,1);assert.equal(b.structuredContent.execution.deltaOffsetEvaluations,2);
    assert.deepEqual(b.structuredContent.epochs[0].lengths,{left:2,right:2});
    const nested=await client.callTool({name:"gs_native_run",arguments:{...base,
      requests:[namedRequest("nested",{"r.left":"left","r.right":"right"},{k:2})],sequence:{baseSequenceRevision:1}}});
    assert.notEqual(nested.isError,true,JSON.stringify(nested));
    assert.equal(nested.structuredContent.epochs[0].results[0].value,"100000000000000000006");
    const bad=await client.callTool({name:"gs_native_run",arguments:{...base}});
    assert.equal(bad.isError,true);
  }finally{await client.close();}
});

test("nonlinear folds reuse exact incoming-state transitions once an edited computation converges",()=>{
  const p=graph("fn step(a:int,v:int,i:int,c:int)->int=v==0?0:(a>=0?v-a+c:v+a-c); "+
    "fn f(xs:ints,c:int,s:int)->int=fold(step,xs,s,c);");
  const n=32768,initial=Array.from({length:n},(_,i)=>i%512===511?0:1+i%13),
    requests=[request("f","xs",{c:3,s:0})],demand=createNativeRevisionDemand({resources:false,maxMemoBytes:8*1024*1024});
  const oracle=xs=>{let a=0n;for(const v of xs.map(BigInt))a=v===0n?0n:a>=0n?v-a+3n:v+a-3n;return a;};
  let flat=initial.map(String);
  try{
    const first=demand.run(p,requests,{initial});
    assert.equal(first.epochs[0].values[0],oracle(flat));
    assert.equal(first.execution.transitionFoldDemands,1);
    assert.equal(first.execution.transitionEvaluatedElements,n);
    assert.equal(first.execution.transitionReusedElements,0);
    const patch={length:n,edits:[[6191,1,["9001"]]]};flat=applyNativeSequenceDelta(flat,patch);
    const next=demand.run(p,requests,{baseSequenceRevision:0,deltas:[patch]});
    assert.equal(next.epochs[0].values[0],oracle(flat));
    assert.ok(next.execution.transitionEvaluatedElements<=512,JSON.stringify(next.execution));
    assert.equal(next.execution.transitionReusedElements+next.execution.transitionEvaluatedElements,n);
    assert.ok(next.execution.transitionStateMisses>0);
    // The inserted reset leaves the incoming state of the entire
    // previous sequence equal. Shifted immutable blocks are reusable.
    const shift={length:n,edits:[[0,0,["0"]]]};flat=applyNativeSequenceDelta(flat,shift);
    const moved=demand.run(p,requests,{baseSequenceRevision:1,deltas:[shift]});
    assert.equal(moved.epochs[0].values[0],oracle(flat));
    assert.ok(moved.execution.transitionEvaluatedElements<=256,JSON.stringify(moved.execution));
    assert.ok(moved.execution.transitionReusedElements>n-256);
    assert.equal(moved.execution.copiedUnchangedElements,0);
    const cached=demand.run(p,requests,{baseSequenceRevision:2});
    assert.equal(cached.execution.evaluated,0);
    assert.equal(cached.epochs[0].values[0],oracle(flat));
  }finally{demand.close();}
});

test("exact transition reuse never assumes convergence or ignores a changed index",()=>{
  const p=graph("fn drift(a:int,v:int,i:int)->int=a>=0?a+v:a-v; "+
    "fn clock(a:int,v:int,i:int)->int=v==0?i:(a>=0?v-a+i:a+v-i); "+
    "fn f(xs:ints)->int=fold(drift,xs,1); fn g(xs:ints)->int=fold(clock,xs,0);");
  const n=4096,initial=Array(n).fill(1),req=[request("f"),request("g")],
    demand=createNativeRevisionDemand({resources:false,maxMemoBytes:2*1024*1024});
  try{
    demand.run(p,req,{initial});
    const patch={length:n,edits:[[0,1,["2"]]]},changed=applyNativeSequenceDelta(initial.map(String),patch);
    const next=demand.run(p,req,{baseSequenceRevision:0,deltas:[patch]});
    assert.equal(next.epochs[0].values[0],BigInt(n+2));
    assert.equal(next.epochs[0].values[1],runNativeProgram(p,"g",{xs:changed}));
    assert.ok(next.execution.transitionEvaluatedElements>=n);
    const shift={length:n,edits:[[0,0,["0"]]]},moved=applyNativeSequenceDelta(changed,shift);
    const last=demand.run(p,[request("g")],{baseSequenceRevision:1,deltas:[shift]});
    assert.equal(last.epochs[0].values[0],runNativeProgram(p,"g",{xs:moved}));
    assert.equal(last.execution.transitionEvaluatedElements,n+1);
    assert.equal(last.execution.transitionReusedElements,0);
  }finally{demand.close();}
});

test("exact transitions support structured accumulator state and typed captures under resource pressure",()=>{
  const p=graph('fn step(a:record(n:int,ok:bool),v:int,i:int,c:record(k:int,flag:bool),label:text) = '+
    'v==0?record(n:c.k,ok:c.flag):record(n:a.n>=0?v-a.n:v+a.n,ok:a.ok&&label=="ok"); '+
    'fn f(xs:ints,c:record(k:int,flag:bool),label:text)=fold(step,xs,record(n:7,ok:true),c,label);');
  const n=8192,initial=Array.from({length:n},(_,i)=>i%256===255?0:1+i%7),
    req=[request("f","xs",{c:{k:3,flag:true},label:"ok"}),request("f","xs",{c:{k:-2,flag:false},label:"other"})],
    sequence={initial,deltas:[{length:n,edits:[[331,1,["888"]]]},{length:n,edits:[[33,0,["0"]]]}]};
  const normal=runNativeSequenceDemand(p,req,sequence,{resources:false,maxMemoBytes:4*1024*1024});
  parity(normal,reference(p,req,sequence));
  assert.equal(normal.epochs[0].execution.transitionFoldDemands,2);
  assert.equal(normal.epochs[0].execution.transitionEvaluatedElements,2*n);
  for(const epoch of normal.epochs.slice(1))assert.ok(epoch.execution.transitionReusedElements>n,JSON.stringify(epoch.execution));
  const pool=createNativeResourcePool({maxBytes:4096});
  const limited=runNativeSequenceDemand(p,req,sequence,{resources:pool,maxMemoBytes:4096});
  parity(limited,normal.epochs.map(e=>e.values));
  assert.ok(limited.execution.peakMemoBytes<=4096);
  const zero=runNativeSequenceDemand(p,req,sequence,{resources:pool,maxMemoBytes:0});
  parity(zero,normal.epochs.map(e=>e.values));assert.equal(zero.execution.transitionFoldDemands,0);
  assert.equal(pool.stats().clients,0);assert.equal(pool.stats().estimatedBytes,0);
});

test("only successful partial transitions are reusable and index-dependent preconditions remain exact",()=>{
  const p=graph("fn step(a:int,v:int,i:int,c:int)->int requires i!=c || v>=0=v==0?0:a+v; "+
    "fn f(xs:ints,c:int)->int=fold(step,xs,0,c);");
  const n=4096,initial=Array(n).fill("0");initial[2048]="-5";
  const req=[request("f","xs",{c:2049})],demand=createNativeRevisionDemand({resources:false,maxMemoBytes:4*1024*1024});
  try{
    const r=demand.run(p,req,{initial});assert.equal(r.epochs[0].values[0],0n);
    assert.equal(r.execution.transitionFoldDemands,1);
    assert.throws(()=>demand.run(p,req,{baseSequenceRevision:0,deltas:[{length:n,edits:[[0,0,["0"]]]}]}),
      e=>e.callee==="step"&&e.argumentsMap.get("i")===2049n&&e.argumentsMap.get("v")===-5n);
    assert.throws(()=>demand.run(p,req,{baseSequenceRevision:1}),/stale sequence revision/);
    const repaired=demand.run(p,req,{baseSequenceRevision:0,deltas:[{length:n,edits:[[2048,1,["5"]]]}]});
    assert.equal(repaired.epochs[0].values[0],0n);assert.equal(repaired.sequenceRevision,1);
    assert.equal(repaired.execution.transitionEvaluatedElements,128);
    assert.equal(repaired.execution.transitionReusedElements,n-128);
    assert.throws(()=>demand.run(p,req,{baseSequenceRevision:1,deltas:[{length:n,edits:[[2049,1,["-3"]]]}]}),
      e=>e.callee==="step"&&e.argumentsMap.get("i")===2049n);
    assert.equal(demand.run(p,req,{baseSequenceRevision:1}).epochs[0].values[0],0n);
  }finally{demand.close();}
});

test("nonlinear transition identity includes changed transitive code and exact captures",async()=>{
  const {compileNativeDelta}=await import("../src/native-language.mjs"),
    p=graph("fn adjust(a:int,v:int,k:int)->int=a>=0?a+v+k:a-v-k; "+
      "fn step(a:int,v:int,i:int,k:int)->int=v==0?0:adjust(a,v,k); "+
      "fn f(xs:ints,k:int)->int=fold(step,xs,0,k);"),
    q=compileNativeDelta(p,"adjust=a>=0?a+v+k+1:a-v-k-1;"),n=4096,
    initial=Array(n).fill("2"),demand=createNativeRevisionDemand({resources:false,maxMemoBytes:8*1024*1024});
  try{
    const a=demand.run(p,[request("f","xs",{k:3})],{initial});
    assert.equal(a.epochs[0].values[0],5n*BigInt(n));
    const b=demand.run(q,[request("f","xs",{k:3})],{baseSequenceRevision:0});
    assert.equal(b.epochs[0].values[0],6n*BigInt(n));
    assert.equal(b.execution.transitionEvaluatedElements,n);assert.equal(b.execution.transitionReusedElements,0);
    const c=demand.run(q,[request("f","xs",{k:5})],{baseSequenceRevision:0});
    assert.equal(c.epochs[0].values[0],8n*BigInt(n));
    assert.equal(c.execution.transitionEvaluatedElements,n);assert.equal(c.execution.transitionReusedElements,0);
    const back=demand.run(p,[request("f","xs",{k:3})],{baseSequenceRevision:0});
    assert.equal(back.epochs[0].values[0],a.epochs[0].values[0]);
  }finally{demand.close();}
});


test("derived persistent roots reuse nonlinear transitions and affine summaries without named delta histories",()=>{
  const p=graph("fn nonlinear(a:int,v:int,i:int)->int=v==0?0:(a>=0?v-a:v+a); "+
    "fn affine(a:int,v:int,i:int)->int=v*a+v*v; "+
    "fn f(a:ints,b:ints)->int=fold(nonlinear,ints_concat(a,b),0); "+
    "fn g(a:ints,b:ints)->int=fold(affine,ints_concat(a,b),7); "+
    "fn h(a:ints,b:ints)->int=fold(nonlinear,ints_concat(a,ints_set(b,3,2)),0);");
  const n=8192,a=Array.from({length:n},(_,i)=>i%256===255?0:1),b=Array.from({length:n},(_,i)=>i%512===511?0:-1),
    req=["f","g","h"].map(f=>namedRequest(f,{a:"a",b:"b"})),
    sequence={initial:{a,b},deltas:[
      {a:{length:n,edits:[[1000,1,["7"]]]}}, {b:{length:n,edits:[[3000,1,["-3"]]]}},
      {a:{length:n,edits:[[0,0,["0"]]]}}]};
  const r=runNativeSequenceDemand(p,req,sequence,{resources:false,maxMemoBytes:8*1024*1024});
  const state={a:a.map(String),b:b.map(String)},expected=[];
  const evalFlat=()=>req.map(q=>runNativeProgram(p,q.function,state));
  expected.push(evalFlat());
  for(const delta of sequence.deltas){
    for(const [name,edit] of Object.entries(delta))state[name]=applyNativeSequenceDelta(state[name],edit);
    expected.push(evalFlat());
  }
  parity(r,expected);
  assert.equal(r.epochs[0].execution.derivedFoldDemands,3);
  for(const epoch of r.epochs.slice(1)){
    assert.ok(epoch.execution.transitionReusedElements>=n,JSON.stringify(epoch.execution));
    assert.ok(epoch.execution.transitionEvaluatedElements<=1024);
    assert.ok(epoch.execution.orderedEvaluatedElements<=256);
    assert.ok(epoch.execution.orderedReusedElements>=2*n-256);
  }
  const cold=runNativeSequenceDemand(p,req,sequence,{resources:false,maxMemoBytes:0});
  parity(cold,expected);
});

test("two independent named sources that share physical input blocks also share successful nonlinear transitions",()=>{
  const p=graph("fn step(a:int,v:int,i:int)->int=v==0?0:(a>=0?v-a:v+a); fn f(xs:ints)->int=fold(step,xs,0);");
  const n=8192,raw=Array.from({length:n},(_,i)=>i%512===511?0:1+i%9),
    req=[namedRequest("f",{xs:"a"}),namedRequest("f",{xs:"b"})];
  const r=runNativeSequenceDemand(p,req,{initial:{a:raw,b:raw},deltas:[{b:{length:n,edits:[[3,1,["100"]]]}}]},
    {resources:false,maxMemoBytes:4*1024*1024});
  assert.deepEqual(r.epochs.map(e=>e.values),[[0n,0n],[0n,0n]]);
  assert.equal(r.epochs[0].execution.transitionEvaluatedElements,n);
  assert.equal(r.epochs[0].execution.transitionReusedElements,n);
  assert.ok(r.epochs[1].execution.transitionEvaluatedElements<=512);
  assert.ok(r.epochs[1].execution.transitionReusedElements>=n-512);
});

test("symbolic source references flow through nested records and structural sequences without retaining old roots",()=>{
  const p=graph("fn pack(a:ints,b:ints,k:int)=record(a:a,nested:record(k:k,items:seq(ints,b,a))); "+
    "fn read(r:record(a:ints,nested:record(items:seq(ints),k:int)))=ints_get(r.a,5,0)*r.nested.k+ints_get(seq_get(r.nested.items,0,ints()),2,0); "+
    "fn select(r:record(a:ints,nested:record(items:seq(ints),k:int)))=record(selected:ints_get(r.a,0,0)>0?seq_get(r.nested.items,0,ints()):r.a); "+
    "fn f(a:ints,b:ints,k:int)=read(pack(a,b,k)); "+
    "fn g(a:ints,b:ints,k:int)=select(pack(a,b,k)); "+
    "fn q(a:ints,b:ints,k:int)=let r=g(a,b,k) in ints_get(r.selected,2,0);");
  const n=16384,a=Array(n).fill("2"),b=Array(n).fill("3"),
    req=[namedRequest("f",{a:"a",b:"b"},{k:7}),namedRequest("pack",{a:"a",b:"b"},{k:7}),
      namedRequest("g",{a:"a",b:"b"},{k:7}),namedRequest("q",{a:"a",b:"b"},{k:7})],
    demand=createNativeRevisionDemand({resources:false,maxMemoBytes:64*1024});
  try{
    const first=demand.run(p,req,{initial:{a,b}});
    assert.equal(first.epochs[0].values[0],17n);assert.equal(first.epochs[0].values[3],3n);
    assert.ok(first.execution.structuredArgumentBindings>=2);
    assert.ok(first.execution.retainedBytes<16*1024,JSON.stringify(first.execution));
    const saved=first.epochs[0].values[1],firstSelected=first.epochs[0].values[2];
    const unrelated=demand.run(p,req,{baseSequenceRevision:0,deltas:[{a:{length:n,edits:[[100,1,["99"]]]},b:{length:n,edits:[[101,1,["77"]]]}}]});
    assert.equal(unrelated.epochs[0].values[0],17n);assert.equal(unrelated.epochs[0].values[3],3n);
    assert.equal(unrelated.execution.evaluated,0);
    assert.ok(unrelated.execution.structuredResultRebindings>=2);
    assert.equal(encodeNativeValue(unrelated.epochs[0].values[1].a)[100],"99");
    assert.equal(encodeNativeValue(unrelated.epochs[0].values[1].nested.items)[0][101],"77");
    assert.equal(encodeNativeValue(unrelated.epochs[0].values[2].selected)[101],"77");
    assert.equal(encodeNativeValue(saved.a)[100],"2");
    assert.equal(encodeNativeValue(firstSelected.selected)[101],"3");
    const changed=demand.run(p,req,{baseSequenceRevision:1,deltas:[{b:{length:n,edits:[[2,1,["11"]]]}}]});
    assert.equal(changed.epochs[0].values[0],25n);assert.equal(changed.epochs[0].values[3],11n);
    assert.ok(changed.execution.structuredArgumentBindings>=1);
    const branch=demand.run(p,req,{baseSequenceRevision:2,deltas:[{a:{length:n,edits:[[0,1,["-1"]]]}}]});
    assert.equal(branch.epochs[0].values[3],2n);
    assert.equal(encodeNativeValue(branch.epochs[0].values[2].selected)[100],"99");
    const again=demand.run(p,req,{baseSequenceRevision:3,deltas:[{b:{length:n,edits:[[2,1,["-7"]]]}}]});
    assert.equal(again.epochs[0].values[0],7n);assert.equal(again.epochs[0].values[3],2n);
  }finally{demand.close();}
});

test("nested record bindings admit fixed fields once and preserve independent source changes",()=>{
  const p=graph("fn read(r:record(meta:record(k:int,label:text),payload:record(a:ints,b:ints)))=ints_get(r.payload.a,5,0)*r.meta.k+ints_get(r.payload.b,2,0); "+
    "fn expose(r:record(meta:record(k:int,label:text),payload:record(a:ints,b:ints)))=r.payload;");
  const n=4096,initial={a:Array(n).fill("2"),b:Array(n).fill("3")},
    bindings={"r.payload.a":"a","r.payload.b":"b"},args={r:{meta:{k:7,label:"fixed"}}},
    req=[namedRequest("read",bindings,args),namedRequest("expose",bindings,args)],
    demand=createNativeRevisionDemand({resources:false,maxMemoBytes:64*1024});
  try{
    const first=demand.run(p,req,{initial});
    assert.equal(first.epochs[0].values[0],17n);assert.equal(first.execution.structuredArgumentBindings,2);
    const next=demand.run(p,req,{baseSequenceRevision:0,deltas:[{a:{length:n,edits:[[99,1,["9"]]]}}]});
    assert.equal(next.execution.evaluated,0);
    assert.equal(encodeNativeValue(next.epochs[0].values[1].a)[99],"9");
    assert.equal(encodeNativeValue(first.epochs[0].values[1].a)[99],"2");
    assert.equal(args.r.payload,undefined);
    assert.throws(()=>demand.run(p,[namedRequest("read",bindings,{r:{...args.r,payload:{a:[3]}}})],{baseSequenceRevision:1}),/explicit argument/);
    assert.throws(()=>demand.run(p,[namedRequest("read",{"r.meta.k":"a","r.payload.b":"b"},args)],{baseSequenceRevision:1}),/sequence binding/);
    assert.throws(()=>demand.run(p,[namedRequest("read",{"r.payload.missing":"a"},args)],{baseSequenceRevision:1}),/sequence binding/);
    assert.throws(()=>demand.run(p,[namedRequest("read",{"r.payload":"a","r.payload.a":"b"},args)],{baseSequenceRevision:1}),/sequence binding/);
    const point=demand.run(p,req,{baseSequenceRevision:1,deltas:[{a:{length:n,edits:[[5,1,["4"]]]},b:{length:n,edits:[[2,1,["8"]]]}}]});
    assert.equal(point.epochs[0].values[0],36n);
    assert.equal(point.execution.evaluated,1);
  }finally{demand.close();}
});

test("structural equality consumes nested source contents rather than reusing a transport-only result",()=>{
  const p=graph("fn wrap(xs:ints)=record(items:seq(ints,xs),label:\"same\"); "+
    "fn eq(r:record(items:seq(ints),label:text))=r==record(items:seq(ints,ints(1,2)),label:\"same\"); "+
    "fn f(xs:ints)=eq(wrap(xs)); "+
    "fn g(xs:ints)=seq(ints,xs)==seq(ints,ints(1,2)); "+
    "fn h(xs:ints)=record(v:xs)!=record(v:ints(1,2));");
  const req=["f","g","h"].map(f=>request(f));
  const r=runNativeSequenceDemand(p,req,{initial:[1,2],deltas:[
    {length:2,edits:[[0,1,["3"]]]},{length:2,edits:[[0,1,["1"]]]}]},{resources:false,maxMemoBytes:64*1024});
  assert.deepEqual(r.epochs.map(e=>e.values),[[true,true,false],[false,false,true],[true,true,false]]);
  assert.ok(r.execution.wholeSequenceDependencies>=3);
});

test("generic sequence transport preserves selected roots, fixed shapes and eager preconditions",()=>{
  const p=graph("fn pack(a:ints,b:ints)=seq(ints,a,b); "+
    "fn select(s:seq(ints),i:int)=seq_get(seq_set(seq_concat(s,seq(ints,ints(99))),2,seq_get(s,0,ints())),i,ints()); "+
    "fn f(a:ints,b:ints,i:int)=select(pack(a,b),i); "+
    "fn check(s:seq(ints)) requires ints_get(seq_get(s,0,ints()),0,0)>=0=seq_get(s,1,ints()); "+
    "fn g(a:ints,b:ints)=check(pack(a,b));");
  const req=[0,1,2,3].map(i=>namedRequest("f",{a:"a",b:"b"},{i})).concat(namedRequest("g",{a:"a",b:"b"})),
    demand=createNativeRevisionDemand({resources:false,maxMemoBytes:64*1024});
  try{
    const r=demand.run(p,req,{initial:{a:[1,2],b:[3,4]}});
    assert.deepEqual(r.epochs[0].values.map(encodeNativeValue),[["1","2"],["3","4"],["1","2"],[],["3","4"]]);
    const next=demand.run(p,req,{baseSequenceRevision:0,deltas:[{b:{length:2,edits:[[1,1,["5"]]]}}]});
    assert.equal(next.execution.evaluated,0);
    assert.deepEqual(next.epochs[0].values.map(encodeNativeValue),[["1","2"],["3","5"],["1","2"],[],["3","5"]]);
    assert.throws(()=>demand.run(p,req,{baseSequenceRevision:1,deltas:[{a:{length:2,edits:[[0,1,["-1"]]]}}]}),/precondition failed/);
    const stable=demand.run(p,req,{baseSequenceRevision:1});
    assert.deepEqual(stable.epochs[0].values.map(encodeNativeValue),next.epochs[0].values.map(encodeNativeValue));
  }finally{demand.close();}
});

test("oversized exact keys bypass retention without visiting a huge lazy integer collection",async()=>{
  const {createNativeDemandScope}=await import("../src/native-computation.mjs"),
    {lazyNativeSequence}=await import("../src/native-persistent-sequence.mjs");
  const p=graph("fn f(xs:ints)->int=ints_len(xs);"),scope=createNativeDemandScope(p,{resources:false,maxMemoBytes:4096});
  let visits=0;
  const source=lazyNativeSequence(4294967295,()=>{visits++;throw new Error("unnecessary leaf read");});
  try{
    const result=scope.memo.invoke("f",[source],()=>BigInt(source.length));
    assert.equal(result,4294967295n);
    assert.equal(visits,0);assert.equal(scope.report(1).retainedBytes,0);
    assert.equal(scope.work().boundedArgumentBypasses,1);
  }finally{scope.close();}
});

test("typed resident sources preserve generic block identity and exact nonlinear transitions across atomic splices",async()=>{
  const {describeNativeSequenceSharing,isNativePersistentStorage,isNativePersistentSequence}=await import("../src/native-persistent-sequence.mjs");
  const {nativeCollectionStorage,nativeCollectionAt,nativeCollectionLength}=await import("../src/native-values.mjs");
  const p=graph("fn step(a:int,row:record(n:int,reset:bool),i:int)->int=row.reset?0:(a>=0?row.n-a:a+row.n); "+
    "fn sum(rows:seq(record(n:int,reset:bool)))=fold(step,rows,0); "+
    "fn first(rows:seq(record(n:int,reset:bool)))=let row=seq_get(rows,0,record(n:-1,reset:false)) in row.n; "+
    "fn count(rows:seq(record(n:int,reset:bool)))=seq_len(rows); "+
    "fn expose(rows:seq(record(n:int,reset:bool)))=rows; "+
    "fn labels(s:seq(text))=seq_get(s,1,\"missing\"); "+
    "fn nested(r:record(rows:seq(record(n:int,reset:bool)),k:int))=sum(r.rows)+r.k;");
  const type="seq(record(n:int,reset:bool))",n=8192,
    rows=Array.from({length:n},(_,i)=>({n:String(i%13-6),reset:i%256===255})),
    initial={rows:{type,values:rows},labels:{type:"seq(text)",values:["a","b","c"]}},
    req=[...["sum","first","count","expose"].map(f=>namedRequest(f,{rows:"rows"})),
      namedRequest("labels",{s:"labels"}),namedRequest("nested",{"r.rows":"rows"},{r:{k:7}})],
    demand=createNativeRevisionDemand({resources:false,maxMemoBytes:8*1024*1024});
  let flat=rows.slice(),labels=["a","b","c"],revision=0;
  const oracle=()=>{let a=0n;for(const r of flat){const v=BigInt(r.n);a=r.reset?0n:a>=0n?v-a:a+v;}return a;};
  function check(r){
    const v=r.epochs.at(-1).values,expected=oracle();
    assert.equal(v[0],expected);assert.equal(v[1],BigInt(flat[0]?.n??-1));assert.equal(v[2],BigInt(flat.length));
    assert.deepEqual(encodeNativeValue(v[3]),flat);assert.equal(v[4],labels[1]??"missing");assert.equal(v[5],expected+7n);
    return v[3];
  }
  function update(patches){
    for(const [name,patch] of Object.entries(patches)){
      const target=name==="rows"?flat:labels;
      for(let i=patch.edits.length-1;i>=0;i--){const [at,remove,insert]=patch.edits[i];target.splice(at,remove,...insert);}
    }
    const r=demand.run(p,req,{baseSequenceRevision:revision,deltas:[patches]});
    revision=r.sequenceRevision;check(r);return r;
  }
  try{
    const first=demand.run(p,req,{initial}),root=check(first);
    assert.equal(first.execution.transitionEvaluatedElements,n);
    assert.equal(isNativePersistentStorage(nativeCollectionStorage(root)),true);
    assert.equal(isNativePersistentSequence(nativeCollectionStorage(root)),false);
    const a=update({rows:{length:n,edits:[[123,1,[{n:"99",reset:false}]]]}});
    assert.equal(a.execution.changedSources,1);assert.ok(a.execution.transitionReusedElements>=n-512,JSON.stringify(a.execution));
    assert.ok(a.execution.transitionEvaluatedElements<=512);
    assert.ok(a.execution.observationalReuses>=3);
    const next=a.epochs[0].values[3];
    assert.equal(nativeCollectionAt(root,123).n,BigInt(rows[123].n));
    assert.equal(nativeCollectionAt(next,123).n,99n);
    assert.equal(describeNativeSequenceSharing([nativeCollectionStorage(root),nativeCollectionStorage(next)]).physicalCells,n+128);
    const b=update({rows:{length:n,edits:[[0,0,[{n:"0",reset:true}]]]},labels:{length:3,edits:[[1,1,["new"]]]}});
    assert.equal(b.execution.changedSources,2);assert.equal(nativeCollectionLength(b.epochs[0].values[3]),n+1);
    assert.ok(b.execution.transitionReusedElements>=n-256);
    assert.equal(b.execution.copiedUnchangedElements,2);
    assert.throws(()=>demand.run(p,req,{baseSequenceRevision:revision,deltas:[
      {labels:{length:3,edits:[[0,1,["not committed"]]]},rows:{length:n+1,edits:[[0,1,[{n:"5",reset:"bad"}]]]}}]}),/invalid bool/);
    const unchanged=demand.run(p,req,{baseSequenceRevision:revision});check(unchanged);assert.equal(unchanged.execution.evaluated,0);
    assert.throws(()=>demand.run(p,[namedRequest("labels",{s:"rows"})],{baseSequenceRevision:revision}),/sequence binding/);
    assert.throws(()=>demand.run(p,req,{baseSequenceRevision:revision,deltas:[{labels:{length:3,edits:[[1,1,["new"]]]}}]}),/empty semantic edit/);
  }finally{demand.close();}
});

test("typed sequences share geometry through runtime concat and set, nested mapping, and generated flat execution",async()=>{
  const {nativeArguments}=await import("../src/native-language.mjs"),{nativeCollectionStorage,nativeEqual}=await import("../src/native-values.mjs"),
    {describeNativeSequenceSharing,isNativePersistentStorage}=await import("../src/native-persistent-sequence.mjs"),
    {evaluateNativeEntry}=await import("../src/native-language.mjs"),{compileNativeModule}=await import("../src/native-codegen.mjs");
  const p=graph("fn rewrite(s:seq(text),i:int)=seq_set(s,i,\"new\"); "+
    "fn join(a:seq(text),b:seq(text))=seq_concat(a,b); "+
    "fn mapper(v:text,i:int)=record(label:v,size:text_len(v)); "+
    "fn mapit(s:seq(text))=map(mapper,s); "+
    "fn step(a:int,v:text,i:int)=a+text_len(v); "+
    "fn sum(s:seq(text))=fold(step,s,0); "+
    "fn equal(a:seq(text),b:seq(text))=a==b;");
  const n=4096,raw=Array.from({length:n},(_,i)=>"label"+i),
    functions=new Map(p.functions.map(f=>[f.name,f])),fn=functions.get("rewrite"),
    env=nativeArguments(fn,{s:raw,i:2000},{persistentSequences:true}),before=env.get("s"),
    after=evaluateNativeEntry(fn,env,functions),flat=raw.slice();flat[2000]="new";
  assert.equal(isNativePersistentStorage(before.values),true);assert.equal(isNativePersistentStorage(after.values),true);
  assert.deepEqual(encodeNativeValue(after),flat);
  assert.equal(describeNativeSequenceSharing([before.values,after.values]).physicalCells,n+128);
  const run=(name,entries)=>evaluateNativeEntry(functions.get(name),new Map(entries),functions);
  const joined=run("join",[["a",before],["b",after]]);
  assert.equal(describeNativeSequenceSharing([before.values,after.values,joined.values]).physicalCells,n+128);
  assert.deepEqual(encodeNativeValue(joined),raw.concat(flat));
  const mapped=run("mapit",[["s",after]]);
  assert.equal(isNativePersistentStorage(mapped.values),true);
  assert.deepEqual(encodeNativeValue(mapped)[2000],{label:"new",size:"3"});
  assert.equal(run("equal",[["a",before],["b",after]]),false);
  assert.ok(nativeEqual(after,nativeArguments(fn,{s:flat,i:0}).get("s")));
  const js=(await import("data:text/javascript,"+encodeURIComponent(compileNativeModule(p).source))).nativeFunctions;
  assert.deepEqual(encodeNativeValue(js.rewrite(raw,2000n)),flat);
  assert.deepEqual(encodeNativeValue(js.rewrite(before,2000n)),flat);
  assert.equal(js.sum(after),run("sum",[["s",after]]));
  assert.equal(js.sum(flat),run("sum",[["s",after]]));
  assert.deepEqual(encodeNativeValue(js.mapit(flat)),encodeNativeValue(mapped));
});

test("typed named sources work through the existing stdio tool with nested bindings and exact rollback",async t=>{
  const dir=mkdtempSync(path.join(tmpdir(),"gs-typed-demand-"));t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const file=path.join(dir,"program.gs");
  writeFileSync(file,"fn f(r:record(items:seq(record(n:int,ok:bool))))=sum(r.items,fn(v)=>v.ok?v.n:0);");
  const client=new Client({name:"typed-demand-test",version:"1"});
  await client.connect(new StdioClientTransport({command:process.execPath,args:[
    fileURLToPath(new URL("../src/mcp-stdio.mjs",import.meta.url)),"--native-graph",file,"--evolution-store",path.join(dir,"research")]}));
  const args={expectedRevision:0,reuseResults:true,requests:[namedRequest("f",{"r.items":"rows"})]};
  try{
    const a=await client.callTool({name:"gs_native_run",arguments:{...args,sequence:{initial:{rows:{type:"seq(record(n:int,ok:bool))",values:[{n:"100000000000000000000",ok:true},{n:"3",ok:false}]}}}}});
    assert.notEqual(a.isError,true,JSON.stringify(a));assert.equal(a.structuredContent.epochs[0].results[0].value,"100000000000000000000");
    const b=await client.callTool({name:"gs_native_run",arguments:{...args,sequence:{baseSequenceRevision:0,deltas:[{rows:{length:2,edits:[[1,1,[{n:"7",ok:true}]]]}}]}}});
    assert.notEqual(b.isError,true,JSON.stringify(b));assert.equal(b.structuredContent.epochs[0].results[0].value,"100000000000000000007");
    const bad=await client.callTool({name:"gs_native_run",arguments:{...args,sequence:{baseSequenceRevision:1,deltas:[{rows:{length:2,edits:[[0,1,[{n:2,ok:9}]]]}}]}}});
    assert.equal(bad.isError,true);
    const c=await client.callTool({name:"gs_native_run",arguments:{...args,sequence:{baseSequenceRevision:1}}});
    assert.notEqual(c.isError,true,JSON.stringify(c));assert.equal(c.structuredContent.epochs[0].results[0].value,"100000000000000000007");
    const d=await client.callTool({name:"gs_native_run",arguments:{...args,sequence:{baseSequenceRevision:1,deltas:[
      {rows:{valueDelta:{items:{length:2,edits:[[1,{fields:{n:{value:"13"}}}]]}}}}
    ]}}});
    assert.notEqual(d.isError,true,JSON.stringify(d));assert.equal(d.structuredContent.epochs[0].results[0].value,"100000000000000000013");
    const malformed=await client.callTool({name:"gs_native_run",arguments:{...args,sequence:{baseSequenceRevision:2,deltas:[
      {rows:{valueDelta:{items:{length:2,edits:[[1,{fields:{n:{value:"01"}}}]]}}}}
    ]}}});
    assert.equal(malformed.isError,true);
    const e=await client.callTool({name:"gs_native_run",arguments:{...args,sequence:{baseSequenceRevision:2}}});
    assert.notEqual(e.isError,true,JSON.stringify(e));assert.equal(e.structuredContent.epochs[0].results[0].value,"100000000000000000013");
  }finally{await client.close();}
});

test("modular map filter sum and first-match demands retain shared output blocks across input and code revisions",()=>{
  const source="fn mapped(xs:ints,k:int)->ints=map(xs,fn(v)=>v*k); "+
    "fn selected(xs:ints,k:int)->ints=filter(mapped(xs,k),fn(v)=>v>=0); "+
    "fn total(xs:ints,k:int)->int=sum(selected(xs,k),fn(v)=>v); "+
    "fn first(xs:ints,k:int)->int=find_index(selected(xs,k),fn(v)=>v==14);";
  const p=graph(source),n=8192,initial=Array.from({length:n},(_,i)=>String(i%19-7)),
    req=[request("total","xs",{k:2}),request("first","xs",{k:2})],
    sequence={initial,deltas:[{length:n,edits:[[3,1,["7"]]]},{length:n,edits:[[7000,1,["-99"]]]}]};
  let values=initial.map(BigInt);
  const expected=()=>{
    const selected=values.map(v=>v*2n).filter(v=>v>=0n);
    return [selected.reduce((a,v)=>a+v,0n),BigInt(selected.findIndex(v=>v===14n))];
  };
  const oracle=[expected()];
  for(const patch of sequence.deltas){
    values=applyNativeSequenceDelta(values.map(String),patch).map(BigInt);oracle.push(expected());
  }
  const r=runNativeSequenceDemand(p,req,sequence,{resources:false,residentStreams:false,maxMemoBytes:8*1024*1024});
  assert.deepEqual(r.epochs.map(e=>e.values),oracle);
  assert.equal(r.epochs[0].execution.projectionEvaluatedElements,2*n);
  for(const e of r.epochs.slice(1)){
    assert.ok(e.execution.projectionEvaluatedElements<=256);
    assert.ok(e.execution.projectionReusedElements>=2*n-256);
    assert.ok(e.execution.orderedEvaluatedElements<=128);
    assert.ok(e.execution.orderedReusedElements>=5000);
  }
  assert.deepEqual(r.epochs.map(e=>e.execution.firstMatchStepEvaluations),[8,1,0]);
  assert.ok(r.epochs[2].execution.firstMatchReusedElements>0);
  assert.ok(r.execution.retainedBytes<=8*1024*1024);
  parity(runNativeSequenceDemand(p,req,sequence,{resources:false,residentStreams:false,maxMemoBytes:0}),oracle);
  const demand=createNativeRevisionDemand({resources:false,residentStreams:false,maxMemoBytes:16*1024*1024});
  try{
    demand.run(p,req,{initial});
    const next=demand.run(p,req,{baseSequenceRevision:0,deltas:[sequence.deltas[0]]});
    assert.deepEqual(next.epochs[0].values,oracle[1]);
    assert.ok(next.execution.projectionEvaluatedElements<=256);
    const modified=graph(source.replace("v*k);","v*k+1);"));
    const changed=demand.run(modified,req,{baseSequenceRevision:1});
    const actual=initial.map(BigInt);actual[3]=7n;
    const selected=actual.map(v=>v*2n+1n).filter(v=>v>=0n);
    assert.deepEqual(changed.epochs[0].values,[selected.reduce((a,v)=>a+v,0n),-1n]);
    assert.ok(changed.execution.projectionEvaluatedElements>=n);
    const restored=demand.run(p,req,{baseSequenceRevision:1});
    assert.deepEqual(restored.epochs[0].values,oracle[1]);
    demand.resize(0);
    assert.deepEqual(demand.run(p,req,{baseSequenceRevision:1}).epochs[0].values,oracle[1]);
  }finally{demand.close();}
});

test("resident scalar stream observations share producer prefixes and retain no intermediate arrays",()=>{
  const source=[
    "fn mapped(xs:ints,k:int)->ints=map(xs,fn(v)=>v*k);",
    "fn selected(xs:ints,k:int)->ints=filter(mapped(xs,k),fn(v)=>v>=0);",
    "fn total(xs:ints,k:int,s:int)->int=fold(selected(xs,k),s,fn(a,v,i)=>a+v+i);",
    "fn first(xs:ints,k:int,s:int)->int=fold(selected(xs,k),s,fn(a,v,i)=>a<0&&v==14?i:a);",
    "fn count_ok(xs:ints,k:int)->int=ints_len(selected(xs,k));",
    "fn any_big(xs:ints,k:int)->bool=any(selected(xs,k),fn(v)=>v>100);",
    "fn all_ok(xs:ints,k:int)->bool=all(selected(xs,k),fn(v)=>v>=0);",
    "fn stats(xs:ints,k:int)=record(total:total(xs,k,5),n:count_ok(xs,k),first:first(xs,k,-1),any:any_big(xs,k),all:all_ok(xs,k));",
    "fn other(xs:ints,k:int)->int=sum(filter(mapped(xs,k),fn(v)=>v<0),fn(v)=>v);",
    "fn indexed(xs:ints)->int=sum(filter(map(xs,fn(v,i)=>v+i),fn(v)=>v>3),fn(v)=>v);",
    "fn checked(v:int)->int requires v>=0=v;",
    "fn partial(xs:ints)->int=find_index(map(xs,fn(v)=>checked(v)),fn(v)=>v==1);"
  ].join("\n");
  for(const schema of ["gs-code/native-v0",nativeGraphSchema]){
    const p=compileNative(source,{schema}),n=8192,initial=Array.from({length:n},(_,i)=>String(i%19-7)),
      requests=[request("stats","xs",{k:2}),request("total","xs",{k:2,s:7}),request("first","xs",{k:2,s:-99}),
        request("first","xs",{k:2,s:12}),request("count_ok","xs",{k:2}),request("other","xs",{k:2})],
      edits=[{length:n,edits:[[3,1,["7"]]]},{length:n,edits:[[7000,1,["-99"]]]},
        {length:n,edits:[[0,0,["9","10"]]]},{length:n+2,edits:[[0,2,[]]]}],
      sequence={initial,deltas:edits},budget=8*1024*1024,
      demand=createNativeRevisionDemand({resources:false,maxMemoBytes:budget});
    let input=initial.map(BigInt);
    function oracle(k=2n){
      const mapped=input.map(v=>v*k),s=mapped.filter(v=>v>=0n),
        total=s.reduce((a,v,i)=>a+v+BigInt(i),0n),i=s.findIndex(v=>v===14n);
      return [{all:true,any:s.some(v=>v>100n),first:BigInt(i),n:BigInt(s.length),total:total+5n},
        total+7n,i<0?-99n:BigInt(i),12n,BigInt(s.length),mapped.filter(v=>v<0n).reduce((a,v)=>a+v,0n)];
    }
    try{
      const a=demand.run(p,requests,{initial});
      assert.deepEqual(a.epochs[0].values,oracle());
      assert.equal(a.execution.residentStreamGroups,1);
      assert.equal(a.execution.residentStreamProducerStages,3);
      assert.equal(a.execution.residentStreamInputReads,n);
      assert.equal(a.execution.projectionEvaluatedElements,0);
      assert.equal(a.execution.sharedStorageNodes,undefined);
      for(const [i,edit] of edits.entries()){
        input=applyNativeSequenceDelta(input.map(String),edit).map(BigInt);
        const r=demand.run(p,requests,{baseSequenceRevision:i,deltas:[edit]});
        assert.deepEqual(r.epochs[0].values,oracle());
        assert.equal(r.execution.projectionEvaluatedElements,0);
        assert.ok(r.execution.residentStreamInputReads<=512,JSON.stringify(r.execution));
        assert.ok(r.execution.residentStreamReusedRows>=n-512);
        assert.ok(r.execution.retainedBytes<budget);
      }
      const same=demand.run(p,requests,{baseSequenceRevision:4});
      assert.deepEqual(same.epochs[0].values,oracle());
      assert.equal(same.execution.residentStreamInputReads,0);
      const changed=compileNative(source.replace("v*k);","v*k+1);"),{schema});
      const r=demand.run(changed,requests,{baseSequenceRevision:4});
      const expected=requests.map(r=>runNativeProgram(changed,r.function,{xs:input,...r.arguments}));
      assert.deepEqual(r.epochs[0].values,expected);
      assert.equal(r.execution.residentStreamInputReads,n);
      const restored=demand.run(p,requests,{baseSequenceRevision:4});
      assert.deepEqual(restored.epochs[0].values,oracle());
      assert.equal(restored.execution.residentStreamInputReads,0);
      demand.resize(0);
      assert.deepEqual(demand.run(p,requests,{baseSequenceRevision:4}).epochs[0].values,oracle());
    }finally{demand.close();}
    const ordinary=runNativeSequenceDemand(p,requests,sequence,{resources:false,maxMemoBytes:0}),
      fused=runNativeSequenceDemand(p,requests,sequence,{resources:false,maxMemoBytes:budget});
    parity(fused,ordinary.epochs.map(e=>e.values));
    const fallback=runNativeSequenceDemand(p,[request("indexed")],{initial},{resources:false,maxMemoBytes:budget});
    assert.equal(fallback.execution.residentStreamDemands,0);
    assert.equal(fallback.epochs[0].values[0],runNativeProgram(p,"indexed",{xs:initial}));
    assert.throws(()=>runNativeSequenceDemand(p,[request("partial")],{initial},{resources:false,maxMemoBytes:budget}),/precondition/);
  }
});

test("resident typed scalar stream summaries support early absence and translated filtered ordinals",()=>{
  const type="seq(record(n:int,tag:text))",n=4096,
    p=graph([
      "fn selected(rows:"+type+")->"+type+"=filter(rows,fn(v)=>v.tag==\"ok\");",
      "fn total(rows:"+type+")->int=sum(selected(rows),fn(v)=>v.n);",
      "fn first(rows:"+type+",k:int,s:int)->int=fold(selected(rows),s,fn(a,v,i)=>a<0&&v.n==k?i:a);",
      "fn seed_dependent(rows:"+type+",s:int)->int=fold(selected(rows),s,fn(a,v,i)=>a<0&&a== -5&&v.n==1000?i:a);"
    ].join("\n")),
    rows=Array.from({length:n},(_,i)=>({n:String(i),tag:i%2===0?"ok":"no"})),
    requests=[namedRequest("total",{rows:"r"}),namedRequest("first",{rows:"r"},{k:1000,s:-9}),
      namedRequest("first",{rows:"r"},{k:1000,s:17}),namedRequest("first",{rows:"r"},{k:-100,s:-9})],
    sequence={initial:{r:{type,values:rows}},deltas:[
      {r:{length:n,edits:[[0,0,[{n:"-1",tag:"ok"}]]]}},
      {r:{length:n+1,edits:[[0,1,[]]]}}
    ]};
  const r=runNativeSequenceDemand(p,requests,sequence,{resources:false,maxMemoBytes:8*1024*1024}),
    baseline=runNativeSequenceDemand(p,requests,sequence,{resources:false,maxMemoBytes:0});
  parity(r,baseline.epochs.map(e=>e.values));
  assert.deepEqual(r.epochs.map(e=>e.values.slice(1)),[[500n,17n,-9n],[501n,17n,-9n],[500n,17n,-9n]]);
  assert.equal(r.execution.projectionEvaluatedElements,0);
  assert.ok(r.epochs[1].execution.residentStreamInputReads<=256);
  const early=runNativeSequenceDemand(p,[namedRequest("first",{rows:"r"},{k:0,s:-5})],
    {initial:sequence.initial},{resources:false,maxMemoBytes:1024*1024});
  assert.equal(early.epochs[0].values[0],0n);
  assert.equal(early.execution.residentStreamInputReads,1);
  assert.equal(early.execution.residentStreamSkippedRows,n-1);
  const fallback=runNativeSequenceDemand(p,[namedRequest("seed_dependent",{rows:"r"},{s:-9})],
    {initial:sequence.initial},{resources:false,maxMemoBytes:1024*1024});
  assert.equal(fallback.epochs[0].values[0],-9n);
  assert.equal(fallback.execution.residentStreamDemands,0);
});

test("ordinal stream moments translate filtered indices and share coefficients across revisions",()=>{
  const source=[
    "fn selected(xs:ints)->ints=filter(xs,fn(v)=>v>=0);",
    "fn mapped(xs:ints,k:int)->ints=map(selected(xs),fn(v,i)=>v*k+i);",
    "fn total(xs:ints,k:int,s:int)->int=fold(mapped(xs,k),s,fn(a,v,i)=>a+v*v+i*v);",
    "fn pure(xs:ints)->int=sum(map(selected(xs),fn(v,i)=>i*i),fn(v)=>v);",
    "fn weighted(xs:ints,k:int)->int=sum(selected(xs),fn(v,i)=>v*i*k);",
    "fn count_ok(xs:ints)->int=ints_len(selected(xs));",
    "fn stats(xs:ints,k:int)=record(total:total(xs,k,3),pure:pure(xs),weighted:weighted(xs,k),n:count_ok(xs));",
    "fn double_map(xs:ints,k:int)->int=sum(map(mapped(xs,k),fn(v,i)=>v*i+1),fn(v,i)=>v*v-i);",
    "fn unstable(xs:ints)->int=sum(filter(mapped(xs,2),fn(v)=>v>3),fn(v)=>v);",
    "fn nonadditive(xs:ints)->int=fold(mapped(xs,2),1,fn(a,v,i)=>a*a+v);"
  ].join("\n");
  for(const schema of ["gs-code/native-v0",nativeGraphSchema]){
    const p=compileNative(source,{schema}),n=8192,
      initial=Array.from({length:n},(_,i)=>String(i%19-7)),
      requests=k=>[request("stats","xs",{k}),request("total","xs",{k,s:-9}),
        request("weighted","xs",{k:k+3}),request("pure"),request("double_map","xs",{k})],
      edits=[{length:n,edits:[[3,0,["7"]]]},{length:n+1,edits:[[7000,1,["-99"]]]},
        {length:n+1,edits:[[3,1,[]]]},{length:n,edits:[[0,0,["-999","8"]]]}],
      demand=createNativeRevisionDemand({resources:false,maxMemoBytes:8*1024*1024});
    let values=initial;
    function expected(k){
      const selected=values.map(BigInt).filter(v=>v>=0n),
        total=selected.reduce((a,v,i)=>{const j=BigInt(i),x=v*BigInt(k)+j;return a+x*x+j*x;},0n),
        pure=selected.reduce((a,_v,i)=>a+BigInt(i)**2n,0n),
        weighted=selected.reduce((a,v,i)=>a+v*BigInt(i),0n),
        double=selected.reduce((a,v,i)=>{const j=BigInt(i),x=(v*BigInt(k)+j)*j+1n;return a+x*x-j;},0n);
      return [{total:total+3n,pure,weighted:weighted*BigInt(k),n:BigInt(selected.length)},total-9n,
        weighted*BigInt(k+3),pure,double];
    }
    try{
      const a=demand.run(p,requests(2),{initial});
      assert.deepEqual(a.epochs[0].values,expected(2));
      assert.equal(a.execution.residentOrdinalDemands,7);
      assert.equal(a.execution.residentStreamGroups,1);
      assert.equal(a.execution.residentStreamProducerStages,1);
      assert.equal(a.execution.residentStreamInputReads,n);
      assert.equal(a.execution.projectionEvaluatedElements,0);
      for(const [i,edit] of edits.entries()){
        values=applyNativeSequenceDelta(values,edit);
        const r=demand.run(p,requests(2),{baseSequenceRevision:i,deltas:[edit]});
        assert.deepEqual(r.epochs[0].values,expected(2));
        assert.ok(r.execution.residentStreamInputReads<=512,JSON.stringify(r.execution));
        assert.ok(r.execution.residentOrdinalTranslations>0);
        assert.equal(r.execution.projectionEvaluatedElements,0);
      }
      // Coefficients and initial accumulators are not data moments.
      const coefficients=demand.run(p,requests(-3),{baseSequenceRevision:4});
      assert.deepEqual(coefficients.epochs[0].values,expected(-3));
      assert.equal(coefficients.execution.residentStreamInputReads,0);
      const lower=demand.run(p,[request("weighted","xs",{k:5})],{baseSequenceRevision:4});
      assert.equal(lower.epochs[0].values[0],runNativeProgram(p,"weighted",{xs:values,k:5}));
      assert.equal(lower.execution.residentStreamInputReads,0);
      const zero=demand.run(p,requests(0),{baseSequenceRevision:4});
      assert.deepEqual(zero.epochs[0].values,expected(0));
      assert.equal(zero.execution.residentStreamInputReads,0);
      const changed=compileNative(source.replace("v*k+i);","v*k+i+1);"),{schema}),
        revised=demand.run(changed,requests(2),{baseSequenceRevision:4}),
        oracle=requests(2).map(r=>runNativeProgram(changed,r.function,{xs:values,...r.arguments}));
      assert.deepEqual(revised.epochs[0].values,oracle);
      // New coefficient families may be required after a code change,
      // but already established coordinates still remain reusable.
      assert.ok(revised.execution.residentStreamReusedRows>0);
      demand.resize(0);
      assert.deepEqual(demand.run(p,requests(2),{baseSequenceRevision:4}).epochs[0].values,expected(2));
    }finally{demand.close();}
    for(const name of ["unstable","nonadditive"]){
      const small=["1","2","-1","3"],r=runNativeSequenceDemand(p,[request(name)],{initial:small},{resources:false,maxMemoBytes:1024*1024});
      assert.equal(r.epochs[0].values[0],runNativeProgram(p,name,{xs:small}));
      assert.equal(r.execution.residentOrdinalDemands,0);
    }
  }
});

test("exact signed ordinal guard intervals preserve every admitted comparison and lazy Boolean branch",async()=>{
  const {nativeOrdinalPredicatePlan,evaluateNativeOrdinalPredicate,nativeOrdinalIntervalContains,evaluateNative}=await import("../src/native-language.mjs");
  const operators=["<","<=",">",">=","==","!="],values=[-11n,-3n,0n,2n,10n],indices=[-9n,-4n,-1n,0n,1n,5n,12n];
  for(const k of [-7,-3,-1,1,2,6])for(const op of operators){
    const fn=graph("fn gate(v:int,i:int,t:int)->bool=v+"+k+"*i"+op+"t;").functions[0],
      plan=nativeOrdinalPredicatePlan(fn.body,"i");
    assert.ok(plan,k+op);
    for(const v of values)for(const t of values)for(const i of indices){
      const env=new Map([["v",v],["t",t],["i",i]]),evidence=evaluateNativeOrdinalPredicate(plan,i,e=>evaluateNative(e,env));
      assert.equal(evidence.value,evaluateNative(fn.body,env));
      assert.ok(nativeOrdinalIntervalContains(evidence,i));
      for(const j of [...indices,i-1n,i+1n,-(10n**40n),10n**40n]){
        if(!nativeOrdinalIntervalContains(evidence,j))continue;
        env.set("i",j);assert.equal(evaluateNative(fn.body,env),evidence.value);
      }
    }
  }
  for(const expression of ["i<v","v<i","i==v","v!=i","i<v&&v>=0","v<0||i>=v",
    "!(2*i<v)||v==0","v>=0?3*i<=v:i>v","i<0?i>v:v!=2*i"]){
    const fn=graph("fn gate(v:int,i:int)->bool="+expression+";").functions[0],
      plan=nativeOrdinalPredicatePlan(fn.body,"i");
    assert.ok(plan,expression);
    for(const v of values)for(const i of indices){
      const env=new Map([["v",v],["i",i]]),evidence=evaluateNativeOrdinalPredicate(plan,i,e=>evaluateNative(e,env));
      assert.equal(evidence.value,evaluateNative(fn.body,env),expression);
      assert.ok(nativeOrdinalIntervalContains(evidence,i));
      for(const j of indices){
        if(!nativeOrdinalIntervalContains(evidence,j))continue;
        env.set("i",j);assert.equal(evaluateNative(fn.body,env),evidence.value,expression);
      }
    }
  }
  const unsupported=graph("fn gate(v:int,i:int)->bool=i*i>=v;").functions[0];
  assert.equal(nativeOrdinalPredicatePlan(unsupported.body,"i"),undefined);
});

test("position-dependent filter certificates survive shifts and compose with scalar and materialized demands",()=>{
  const source=[
    "fn selected(xs:ints,k:int,c:int)->ints=filter(xs,fn(v,i)=>v+c*i>=k&&i<5000);",
    "fn total(xs:ints,k:int,c:int)->int=sum(selected(xs,k,c),fn(v)=>v);",
    "fn stats(xs:ints,k:int,c:int)=record(n:ints_len(selected(xs,k,c)),total:total(xs,k,c),first:find_index(selected(xs,k,c),fn(v)=>v==7),weighted:sum(map(selected(xs,k,c),fn(v,i)=>v+i),fn(v,i)=>v*v+i));",
    "fn window(xs:ints,a:int,b:int)->ints=filter(xs,fn(v,i)=>i>=a&&i<b);",
    "fn nested(xs:ints,k:int)->int=sum(filter(filter(xs,fn(v)=>v>=0),fn(v,i)=>v+i>=k),fn(v)=>v);",
    "fn unsupported(xs:ints)->int=sum(filter(xs,fn(v,i)=>i*i>=v),fn(v)=>v);"
  ].join("\n");
  for(const schema of ["gs-code/native-v0",nativeGraphSchema]){
    const p=compileNative(source,{schema}),n=8192,
      initial=Array.from({length:n},(_,i)=>String(i%19-7)),
      requests=[request("stats","xs",{k:4000,c:2}),request("total","xs",{k:4000,c:2})],
      edits=[{length:n,edits:[[0,0,["8"]]]},{length:n+1,edits:[[0,1,[]]]},
        {length:n,edits:[[4000,1,["-10000"]]]},{length:n,edits:[[8000,0,["7","8"]]]}];
    let values=initial;
    function expected(){
      const s=values.map(BigInt).filter((v,i)=>v+2n*BigInt(i)>=4000n&&i<5000),
        total=s.reduce((a,v)=>a+v,0n);
      return [{n:BigInt(s.length),total,first:BigInt(s.findIndex(v=>v===7n)),
        weighted:s.reduce((a,v,i)=>a+(v+BigInt(i))**2n+BigInt(i),0n)},total];
    }
    const demand=createNativeRevisionDemand({resources:false,maxMemoBytes:8*1024*1024});
    try{
      let r=demand.run(p,requests,{initial});
      assert.deepEqual(r.epochs[0].values,expected());
      assert.equal(r.execution.residentStreamInputReads,n);
      assert.equal(r.execution.projectionEvaluatedElements,0);
      for(const [i,edit] of edits.entries()){
        values=applyNativeSequenceDelta(values,edit);
        r=demand.run(p,requests,{baseSequenceRevision:i,deltas:[edit]});
        assert.deepEqual(r.epochs[0].values,expected());
        assert.ok(r.execution.residentStreamInputReads<=384);
        assert.equal(r.execution.projectionEvaluatedElements,0);
        assert.ok(r.execution.positionalGuardReusedRows>=n-384);
      }
      const materialized=[request("selected","xs",{k:4000,c:2}),request("window","xs",{a:2000,b:5000})];
      r=demand.run(p,materialized,{baseSequenceRevision:4});
      assert.deepEqual(r.epochs[0].values.map(encodeNativeValue),materialized.map(r=>encodeNativeValue(runNativeProgram(p,r.function,{xs:values,...r.arguments}))));
      const edit={length:n+2,edits:[[0,0,["17"]]]};values=applyNativeSequenceDelta(values,edit);
      r=demand.run(p,materialized,{baseSequenceRevision:4,deltas:[edit]});
      assert.deepEqual(r.epochs[0].values.map(encodeNativeValue),materialized.map(r=>encodeNativeValue(runNativeProgram(p,r.function,{xs:values,...r.arguments}))));
      assert.ok(r.execution.projectionEvaluatedElements<=1024);
      assert.ok(r.execution.positionalGuardReusedRows>n);
      const alternate=[request("stats","xs",{k:-4000,c:-2}),request("nested","xs",{k:100})];
      r=demand.run(p,alternate,{baseSequenceRevision:5});
      assert.deepEqual(r.epochs[0].values,alternate.map(r=>runNativeProgram(p,r.function,{xs:values,...r.arguments})));
      demand.resize(0);
      assert.deepEqual(demand.run(p,requests,{baseSequenceRevision:5}).epochs[0].values,expected());
    }finally{demand.close();}
    const unsupported=runNativeSequenceDemand(p,[request("unsupported")],{initial},{resources:false,maxMemoBytes:1024*1024});
    assert.equal(unsupported.epochs[0].values[0],runNativeProgram(p,"unsupported",{xs:initial}));
    assert.equal(unsupported.execution.positionalGuardDemands,0);
  }
});

test("index-only filter intervals establish empty regions and lengths without reading source cells",()=>{
  const p=graph([
    "fn window(xs:ints,a:int,b:int)->ints=filter(xs,fn(v,i)=>i>=a&&i<b);",
    "fn length(xs:ints,a:int,b:int)->int=ints_len(window(xs,a,b));",
    "fn total(xs:ints,a:int,b:int)->int=sum(window(xs,a,b),fn(v)=>v);",
    "fn stats(xs:ints,a:int,b:int)=record(n:length(xs,a,b),total:total(xs,a,b),first:find_index(window(xs,a,b),fn(v)=>v==7));",
    "fn periodic(xs:ints)->int=sum(filter(xs,fn(v,i)=>u32_and(i,1)==0),fn(v)=>v);"
  ].join("\n")),n=65536,initial=Array(n).fill("7"),options={resources:false,maxMemoBytes:8*1024*1024};
  for(const [a,b,length] of [[16000,16128,128],[-9,7,7],[n-5,n+100,5],[100,10,0],[n+1,n+9,0]]){
    const l=runNativeSequenceDemand(p,[request("length","xs",{a,b})],{initial},options);
    assert.equal(l.epochs[0].values[0],BigInt(length));
    // Exact interval partitioning counts even unaligned windows
    // without touching a single input value.
    assert.equal(l.execution.residentStreamInputReads,0);
    assert.ok(l.execution.positionalGuardChecks<32);
    const r=runNativeSequenceDemand(p,[request("stats","xs",{a,b})],{initial},options);
    assert.deepEqual(r.epochs[0].values[0],{n:BigInt(length),total:BigInt(length)*7n,first:length?0n:-1n});
    assert.ok(r.execution.residentStreamInputReads<=length+256);
    if(a===16000){
      assert.equal(l.execution.residentStreamInputReads,0);
      assert.equal(r.execution.residentStreamInputReads,128);
    }
  }
  const small=["1","2","3","4","5"],fallback=runNativeSequenceDemand(p,[request("periodic")],{initial:small},options);
  assert.equal(fallback.epochs[0].values[0],9n);
  assert.equal(fallback.execution.positionalGuardDemands,0);
});

test("projection summaries account shared node ownership once and reclaim it with the existing scope",async()=>{
  const {createNativeDemandScope}=await import("../src/native-computation.mjs"),
    {persistentNativeSequence,projectNativeSequenceBlocks}=await import("../src/native-persistent-sequence.mjs");
  const pool=createNativeResourcePool({maxBytes:1024*1024}),
    scope=createNativeDemandScope(graph("fn f(x:int)->int=x;"),{resources:pool,maxMemoBytes:1024*1024,revisionReuse:true}),
    input=persistentNativeSequence(Array.from({length:4096},(_,i)=>BigInt(i)));
  try{
    let id=0,parent,inclusiveBytes=0;
    const output=projectNativeSequenceBlocks(input,{
      project:items=>items.map(v=>v+1n),
      measure:items=>scope.valueBytes(items),
      write(_node,_index,record){
        parent=record;inclusiveBytes+=record.bytes;
        assert.ok(scope.summary.put("projection:"+(id++),record,64,{root:record.root,upperBytes:record.bytes}));
      }
    });
    assert.equal(output.length,4096);
    const before=scope.report(0);
    assert.ok(before.sharedStorageNodes>0);
    assert.equal(before.sharedStorageBytes,parent.bytes);
    assert.ok(before.sharedStorageBytes<inclusiveBytes);
    const nodes=before.sharedStorageNodes;
    // An additional owner of the exact same tree only retains its entry.
    assert.ok(scope.summary.put("extra",parent,64,{root:parent.root,upperBytes:parent.bytes}));
    const duplicate=scope.report(0);
    assert.equal(duplicate.sharedStorageNodes,nodes);
    assert.equal(duplicate.sharedStorageBytes,before.sharedStorageBytes);
    for(let i=0;i<id;i++)scope.summary.delete("projection:"+i);
    assert.equal(scope.report(0).sharedStorageBytes,before.sharedStorageBytes);
    const stable=scope.report(0);
    assert.ok(stable.ownershipRegionBytes>0);
    assert.equal(stable.ownershipMachine.liveRecords,nodes);
    for(let i=0;i<20;i++)assert.ok(scope.summary.put("extra",parent,64,{root:parent.root,upperBytes:parent.bytes}));
    const replaced=scope.report(0);
    assert.equal(replaced.ownershipMachine.retiredRecords,stable.ownershipMachine.retiredRecords);
    assert.equal(replaced.ownershipMachine.peakRegionBytes,stable.ownershipMachine.peakRegionBytes);
    assert.equal(replaced.retainedBytes,stable.retainedBytes);
    assert.equal(pool.stats().estimatedBytes,replaced.retainedBytes);
    scope.summary.delete("extra");
    assert.equal(scope.report(0).retainedBytes,0);
    assert.equal(scope.report(0).sharedStorageNodes,undefined);
    assert.equal(scope.report(0).ownershipRegionBytes,0);
    assert.equal(scope.report(0).ownershipMachine.liveRecords,0);
    assert.ok(scope.summary.put("again",parent,64,{root:parent.root,upperBytes:parent.bytes}));
    scope.resize(0);
    assert.equal(scope.report(0).retainedBytes,0);
    assert.equal(scope.report(0).sharedStorageNodes,undefined);
  }finally{scope.close();}
});

test("typed projections and relative first-match summaries preserve exact semantics on shifts and partial transitions",()=>{
  const type="seq(record(n:int,tag:text))",n=4096,
    source="fn mapped(rows:"+type+",k:int)->"+type+"=map(rows,fn(v)=>record(n:v.n+k,tag:v.tag)); "+
    "fn selected(rows:"+type+",k:int)->"+type+"=filter(mapped(rows,k),fn(v)=>v.tag==\"ok\"); "+
    "fn first(rows:"+type+",k:int,seed:int)->int=fold(selected(rows,k),seed,fn(a,v,i)=>a<0&&v.n==1001?i:a); "+
    "fn indexed(rows:"+type+")->ints=map(rows,fn(v,i)=>v.n+i); "+
    "fn depends_on_seed(rows:"+type+",seed:int)->int=fold(rows,seed,fn(a,v,i)=>a<0&&a== -5&&v.n==1000?i:a); "+
    "fn checked(v:int)->int requires v>=0=v; "+
    "fn partial(rows:"+type+")->ints=map(rows,fn(v)=>checked(v.n));";
  const p=graph(source),rows=Array.from({length:n},(_,i)=>({n:String(i),tag:i%2===0?"ok":"no"})),
    req=[namedRequest("selected",{rows:"r"},{k:1}),namedRequest("first",{rows:"r"},{k:1,seed:-7}),
      namedRequest("first",{rows:"r"},{k:1,seed:13}),namedRequest("indexed",{rows:"r"}),
      namedRequest("depends_on_seed",{rows:"r"},{seed:-7})],
    insertion={length:n,edits:[[0,0,[{n:"-1",tag:"ok"}]]]},sequence={
      initial:{r:{type,values:rows}},deltas:[{r:insertion},{r:{length:n+1,edits:[[0,1,[]]]}}]};
  const r=runNativeSequenceDemand(p,req,sequence,{resources:false,residentStreams:false,maxMemoBytes:24*1024*1024}),
    oracle=runNativeSequenceDemand(p,req,sequence,{resources:false,residentStreams:false,maxMemoBytes:0});
  parity(r,oracle.epochs.map(e=>e.values));
  assert.deepEqual(r.epochs.map(e=>e.values.slice(1,3)),[[500n,13n],[501n,13n],[500n,13n]]);
  assert.ok(r.epochs[1].execution.projectionReusedElements>n);
  assert.ok(r.epochs[1].execution.firstMatchReusedElements>0);
  assert.equal(r.epochs[1].values[4],-7n);
  assert.throws(()=>runNativeSequenceDemand(p,[namedRequest("partial",{rows:"r"})],
    {initial:sequence.initial,deltas:[{r:insertion}]},{resources:false,residentStreams:false,maxMemoBytes:8*1024*1024}),/precondition/);
});

test("resident recursive patches edit nested typed roots without copying and preserve exact numeric lineage",async()=>{
  const {nativeCollectionAt}=await import("../src/native-values.mjs");
  const type="seq(record(id:int,values:ints))",n=65536,size=4096,
    p=graph("fn point(rows:"+type+",i:int,j:int)=let row=seq_get(rows,i,record(id:-1,values:ints())) in ints_get(row.values,j,-1); "+
      "fn expose(rows:"+type+")=rows; fn step(a:int,v:int,i:int)=a+v*v; fn total(xs:ints)=fold(step,xs,0);"),
    requests=[namedRequest("point",{rows:"rows"},{i:4000,j:30000}),namedRequest("point",{rows:"rows"},{i:4001,j:1}),
      namedRequest("expose",{rows:"rows"}),namedRequest("total",{xs:"xs"})],
    rows=Array.from({length:size},(_,i)=>({id:String(i),values:i===4000?Array.from({length:n},(_,j)=>String(j)):["0","1"]})),
    xs=Array.from({length:8192},(_,i)=>String(i%19)),initial={rows:{type,values:rows},xs},
    demand=createNativeRevisionDemand({resources:false,maxMemoBytes:8*1024*1024});
  const patch=v=>({valueDelta:{items:{length:size,edits:[[4000,{fields:{values:{items:{length:n,edits:[[30000,{value:String(v)}]]}}}}]]}}});
  const expectedTotal=xs.reduce((a,v)=>a+BigInt(v)**2n,0n);
  try{
    const first=demand.run(p,requests,{initial}),base=first.epochs[0].values[2];
    assert.equal(first.epochs[0].values[0],30000n);
    const next=demand.run(p,requests,{baseSequenceRevision:0,deltas:[{rows:patch(-9),xs:{valueDelta:{items:{length:xs.length,edits:[[0,{value:"17"}],[1,{value:"18"}]]}}}}]});
    const v=next.epochs[0].values;
    assert.equal(v[0],-9n);assert.equal(v[1],1n);assert.equal(v[3],expectedTotal+17n**2n+18n**2n-1n);
    assert.equal(nativeCollectionAt(nativeCollectionAt(base,4000).values,30000),30000n);
    assert.equal(nativeCollectionAt(nativeCollectionAt(v[2],4000).values,30000),-9n);
    assert.equal(nativeCollectionAt(base,2000),nativeCollectionAt(v[2],2000));
    assert.equal(next.execution.recursiveValueDeltas,2);assert.equal(next.execution.patchedSequenceCells,8);
    assert.equal(next.execution.copiedUnchangedElements,0);assert.ok(next.execution.allocatedLeafCells<=512);
    assert.throws(()=>demand.run(p,requests,{baseSequenceRevision:1,deltas:[{rows:patch(-8),xs:{valueDelta:{items:{length:xs.length,edits:[[0,{value:"01"}]]}}}}]}),/replacement/);
    const same=demand.run(p,requests,{baseSequenceRevision:1});
    assert.equal(same.epochs[0].values[0],-9n);assert.equal(same.epochs[0].values[3],v[3]);
    const replaced=demand.run(p,requests,{baseSequenceRevision:1,deltas:[{xs:{valueDelta:{value:["2","3"]}}}]});
    assert.equal(replaced.epochs[0].values[3],13n);
    const after=demand.run(p,requests,{baseSequenceRevision:2,deltas:[{xs:{valueDelta:{splice:{length:2,edits:[[1,1,["4"]]]}}}}]});
    assert.equal(after.epochs[0].values[3],20n);
    assert.equal(after.sequenceRevision,3);
  }finally{demand.close();}
});

test("resident joint polynomial summaries survive independent edits, coefficients and argument permutations",()=>{
  const p=graph([
    "fn shift(v:int,i:int,k:int)->int=v+k;",
    "fn stage(s:ints,k:int)->ints=map_ints(shift,s,k);",
    "fn dot_step(a:int,v:int,i:int,t:ints,k:int)->int=a+k*v*ints_get(t,i,0);",
    "fn weighted_step(a:int,v:int,i:int,t:ints,k:int)->int=a+v*ints_get(t,i,0)+k*i*v;",
    "fn dot(s:ints,t:ints,k:int)->int=fold(dot_step,s,7,t,k);",
    "fn weighted(s:ints,t:ints,k:int)->int=fold(weighted_step,stage(s,3),11,stage(t,2),k);"
  ].join("\n")),n=16384,a=Array.from({length:n},(_,i)=>String(i%17-8)),
    b=Array.from({length:n},(_,i)=>String(i%23-11)),
    resources=createNativeResourcePool({maxBytes:8*1024*1024}),
    demand=createNativeRevisionDemand({resources,maxMemoBytes:4*1024*1024});
  const requests=k=>[namedRequest("dot",{s:"a",t:"b"},{k}),
    namedRequest("dot",{s:"b",t:"a"},{k:k+1}),namedRequest("weighted",{s:"a",t:"b"},{k})];
  let state={a,b};
  const ref=(q)=>state[q.sequenceBindings.s].reduce((acc,x,i)=>{
    const k=BigInt(q.arguments.k),y=BigInt(state[q.sequenceBindings.t][i]??0),v=BigInt(x);
    return q.function==="dot"?acc+k*v*y:acc+(v+3n)*(y+2n)+k*BigInt(i)*(v+3n);
  },q.function==="dot"?7n:11n);
  const check=(r,k)=>{
    const epoch=r.epochs.at(-1);
    assert.deepEqual(epoch.values,requests(k).map(ref));
    assert.equal(epoch.execution.residentJointDemands,3);
    assert.ok(r.execution.retainedBytes<=4*1024*1024);
    return epoch.execution;
  };
  const change=(r,patch,k)=>{
    for(const [name,delta] of Object.entries(patch))state[name]=applyNativeSequenceDelta(state[name],delta);
    return demand.run(p,requests(k),{baseSequenceRevision:r.sequenceRevision,deltas:[patch]});
  };
  try{
    let r=demand.run(p,requests(2),{initial:state}),cold=check(r,2);
    assert.equal(cold.residentMomentSourceReads,2*n);
    assert.equal(cold.residentMomentEvaluatedRows,n);
    r=demand.run(p,requests(5),{baseSequenceRevision:r.sequenceRevision});
    assert.equal(check(r,5).residentMomentSourceReads,0);
    r=change(r,{a:{length:n,edits:[[17,1,["99"]]]}},5);
    let e=check(r,5);
    assert.equal(e.residentMomentSourceReads,256);assert.equal(e.residentMomentEvaluatedRows,128);
    assert.ok(e.residentMomentBlockHits>0);
    r=change(r,{a:{length:n,edits:[[n-1,1,["-31"]]]},b:{length:n,edits:[[17,1,["77"]]]}},5);
    e=check(r,5);assert.equal(e.residentMomentSourceReads,512);
    // Same data roots, different coefficients: only the scalar formula
    // is specialized. No summary may depend on the requesting function.
    r=demand.run(p,requests(19),{baseSequenceRevision:r.sequenceRevision});
    assert.equal(check(r,19).residentMomentSourceReads,0);
    demand.resize(0);
    const ordinary=demand.run(p,requests(19),{baseSequenceRevision:r.sequenceRevision});
    assert.deepEqual(ordinary.epochs[0].values,requests(19).map(ref));
    assert.equal(ordinary.execution.residentJointDemands,0);
    demand.resize(4*1024*1024);
    r=demand.run(p,requests(19),{baseSequenceRevision:r.sequenceRevision});
    assert.equal(check(r,19).residentMomentSourceReads,2*n);
  }finally{demand.close();}
  assert.equal(resources.stats().pinnedBytes,0);
});

test("aligned nonlinear streams share exact source block dependencies across independent and simultaneous revisions",()=>{
  const source=[
    "fn sample(xs:ints,i:int,f:int)->int=ints_get(xs,i,f);",
    "fn selected(xs:ints,ys:ints,k:int)->ints=filter(xs,fn(v,i)=>v>=sample(ys,i+k,100));",
    "fn mapped(xs:ints,zs:ints)->ints=map(xs,fn(v,i)=>v+ints_get(zs,i,0));",
    "fn selected_both(xs:ints,ys:ints,zs:ints,k:int)->ints=selected(mapped(xs,zs),ys,k);",
    "fn total(xs:ints,ys:ints,k:int)->int=sum(selected(xs,ys,k),fn(v)=>v);",
    "fn stats(xs:ints,ys:ints,zs:ints,k:int)=record(n:ints_len(selected_both(xs,ys,zs,k)),total:sum(selected_both(xs,ys,zs,k),fn(v)=>v),first:find_index(selected_both(xs,ys,zs,k),fn(v)=>v==7),weighted:sum(map(selected_both(xs,ys,zs,k),fn(v,i)=>v+i),fn(v,i)=>v*v+i));"
  ].join("\n");
  for(const schema of ["gs-code/native-v0",nativeGraphSchema]){
    const p=compileNative(source,{schema}),n=8192,
      x=Array.from({length:n},(_,i)=>String(i%19-7)),y=Array.from({length:n-123},(_,i)=>String(i%13-6)),
      z=Array.from({length:n+17},(_,i)=>String(i%7-3));
    let state={x,y,z};
    const req=[namedRequest("stats",{xs:"x",ys:"y",zs:"z"},{k:3}),
      namedRequest("total",{xs:"x",ys:"y"},{k:3})],
      d=createNativeRevisionDemand({resources:false,maxMemoBytes:8*1024*1024});
    const reference=(strict=false)=>{
      const accepts=(v,i)=>strict?v>BigInt(state.y[i+3]??100):v>=BigInt(state.y[i+3]??100),
        s=state.x.map((v,i)=>BigInt(v)+BigInt(state.z[i]??0)).filter(accepts),
        t=state.x.map(BigInt).filter(accepts);
      return [{n:BigInt(s.length),total:s.reduce((a,v)=>a+v,0n),first:BigInt(s.findIndex(v=>v===7n)),
        weighted:s.reduce((a,v,i)=>a+(v+BigInt(i))**2n+BigInt(i),0n)},t.reduce((a,v)=>a+v,0n)];
    };
    try{
      let r=d.run(p,req,{initial:state});
      assert.deepEqual(r.epochs[0].values,reference());
      assert.equal(r.execution.residentAlignedGroups,1);
      assert.equal(r.execution.residentAlignedDemands,5);
      assert.equal(r.execution.residentStreamInputReads,n);
      assert.equal(r.execution.projectionEvaluatedElements,0);
      const update=patch=>{
        for(const [name,delta] of Object.entries(patch))state[name]=applyNativeSequenceDelta(state[name],delta);
        r=d.run(p,req,{baseSequenceRevision:r.sequenceRevision,deltas:[patch]});
        assert.deepEqual(r.epochs[0].values,reference());
        assert.equal(r.execution.projectionEvaluatedElements,0);
        assert.ok(r.execution.residentAlignedSourceReads<2048,JSON.stringify(r.execution));
      };
      update({y:{length:y.length,edits:[[1000,1,["99"]]]}});
      update({z:{length:z.length,edits:[[2600,1,["-8"]]]}});
      update({x:{length:x.length,edits:[[3,0,["7"]]]},
        y:{length:y.length,edits:[[3,0,["8"]]]},z:{length:z.length,edits:[[3,0,["0"]]]}});
      const reordered=d.run(p,[...req].reverse(),{baseSequenceRevision:r.sequenceRevision});
      assert.deepEqual(reordered.epochs[0].values,reference().reverse());
      assert.equal(reordered.execution.residentAlignedSourceReads,0);
      const changed=compileNative(source.replace("v>=sample","v>sample"),{schema}),
        revised=d.run(changed,req,{baseSequenceRevision:r.sequenceRevision});
      assert.deepEqual(revised.epochs[0].values,reference(true));
      assert.ok(revised.execution.residentAlignedSourceReads>0);
      const small=Object.fromEntries(Object.entries(state).map(([name,values])=>[name,values.slice(0,33)]));
      const ordinary=runNativeSequenceDemand(p,req,{initial:small},{resources:false,maxMemoBytes:0});
      const optimized=runNativeSequenceDemand(p,req,{initial:small},{resources:false,maxMemoBytes:8*1024*1024});
      parity(optimized,ordinary.epochs.map(e=>e.values));
    }finally{d.close();}
  }
});

test("aligned affine captures preserve reverse strides, absent cells, aliasing and short-circuit semantics",()=>{
  const p=graph([
    "fn selected(xs:ints,ys:ints,m:int,b:int)->ints=filter(xs,fn(v,i)=>v>=ints_get(ys,m*i+b,100));",
    "fn stats(xs:ints,ys:ints,m:int,b:int)=record(n:ints_len(selected(xs,ys,m,b)),total:sum(selected(xs,ys,m,b),fn(v)=>v),first:find_index(selected(xs,ys,m,b),fn(v)=>v==7));",
    "fn first(xs:ints,ys:ints)->int=find_index(filter(xs,fn(v,i)=>v>=ints_get(ys,i,0)),fn(v)=>v==7);",
    "fn nonlinear(xs:ints,ys:ints)->int=sum(filter(xs,fn(v,i)=>v>=ints_get(ys,i*i,0)),fn(v)=>v);",
    "fn checked(x:int)->int requires x>=0=x;",
    "fn partial(xs:ints,ys:ints,k:int)->int=sum(filter(xs,fn(v,i)=>v>=ints_get(ys,i,checked(k))),fn(v)=>v);"
  ].join("\n")),n=4096,x=Array.from({length:n},(_,i)=>String(i%19-7)),y=Array.from({length:n-51},(_,i)=>String(i%13-6));
  x[0]="7";
  const options={resources:false,maxMemoBytes:8*1024*1024},
    d=createNativeRevisionDemand(options),
    requests=[[1,3,"y"],[-1,n-1,"y"],[2,-20,"y"],[-2,n-1,"y"],[0,11,"y"],
      ["1000000000000000000000000000",0,"y"],[1,0,"x"],[1,0,"empty"]].map(([m,b,s])=>namedRequest("stats",{xs:"x",ys:s},{m,b}));
  let state={x,y,empty:[]};
  function oracle(q){
    const m=BigInt(q.arguments.m),b=BigInt(q.arguments.b),s=state[q.sequenceBindings.ys],
      selected=state.x.map(BigInt).filter((v,i)=>{
        const j=m*BigInt(i)+b;
        return v>=(j>=0n&&j<BigInt(s.length)?BigInt(s[Number(j)]):100n);
      });
    return {n:BigInt(selected.length),total:selected.reduce((a,v)=>a+v,0n),first:BigInt(selected.findIndex(v=>v===7n))};
  }
  try{
    let r=d.run(p,requests,{initial:state});
    assert.deepEqual(r.epochs[0].values,requests.map(oracle));
    assert.equal(r.execution.residentAlignedDemands,requests.length*3);
    const patch={y:{length:y.length,edits:[[11,1,["101"]],[1000,1,["-88"]]]}};
    state.y=applyNativeSequenceDelta(state.y,patch.y);
    r=d.run(p,requests,{baseSequenceRevision:r.sequenceRevision,deltas:[patch]});
    assert.deepEqual(r.epochs[0].values,requests.map(oracle));
    const first=d.run(p,[namedRequest("first",{xs:"x",ys:"x"})],{baseSequenceRevision:r.sequenceRevision});
    assert.equal(first.epochs[0].values[0],0n);
    assert.equal(first.execution.residentAlignedSourceReads,1);
    assert.equal(first.execution.residentAlignedSecondaryReads,0);
    const small={x:state.x.slice(0,33),y:state.y.slice(0,33)},
      fallback=runNativeSequenceDemand(p,[namedRequest("nonlinear",{xs:"x",ys:"y"})],{initial:small},options);
    assert.equal(fallback.epochs[0].values[0],small.x.map(BigInt).filter((v,i)=>v>=BigInt(small.y[i*i]??0)).reduce((a,v)=>a+v,0n));
    assert.equal(fallback.execution.residentAlignedDemands,0);
    assert.throws(()=>d.run(p,[namedRequest("partial",{xs:"x",ys:"y"},{k:-1})],{baseSequenceRevision:r.sequenceRevision}),/precondition/);
  }finally{d.close();}
});

test("a fixed secondary cell specializes by observed value, not by its surrounding block",()=>{
  const p=graph("fn selected(xs:ints,ys:ints,j:int)->ints=filter(xs,fn(v,i)=>v>=ints_get(ys,j,100)); "+
    "fn stats(xs:ints,ys:ints,j:int)=record(n:ints_len(selected(xs,ys,j)),total:sum(selected(xs,ys,j),fn(v)=>v));"),
    n=8192,x=Array.from({length:n},(_,i)=>String(i%19-7)),y=Array(n).fill("3"),
    req=[namedRequest("stats",{xs:"x",ys:"y"},{j:17})],
    d=createNativeRevisionDemand({resources:false,maxMemoBytes:8*1024*1024});
  const oracle=k=>{
    const s=x.map(BigInt).filter(v=>v>=k);return [{n:BigInt(s.length),total:s.reduce((a,v)=>a+v,0n)}];
  };
  try{
    let r=d.run(p,req,{initial:{x,y}});
    assert.deepEqual(r.epochs[0].values,oracle(3n));
    assert.equal(r.execution.residentAlignedFixedReads,1);
    r=d.run(p,req,{baseSequenceRevision:r.sequenceRevision,deltas:[{y:{length:n,edits:[[18,1,["99"]]]}}]});
    assert.deepEqual(r.epochs[0].values,oracle(3n));
    assert.equal(r.execution.residentStreamInputReads,0);
    assert.equal(r.execution.residentAlignedFixedReads,1);
    r=d.run(p,req,{baseSequenceRevision:r.sequenceRevision,deltas:[{y:{length:n,edits:[[17,1,["8"]]]}}]});
    assert.deepEqual(r.epochs[0].values,oracle(8n));
    assert.equal(r.execution.residentStreamInputReads,n);
  }finally{d.close();}
});

test("aligned captured record collections retain their typed row observations",()=>{
  const type="seq(record(n:int,tag:text))",
    p=graph("fn selected(xs:"+type+",ys:"+type+")->"+type+"=filter(xs,fn(v,i)=>let row=seq_get(ys,i,record(n:100,tag:\"none\")) in v.n>=row.n); "+
      "fn stats(xs:"+type+",ys:"+type+")=record(n:seq_len(selected(xs,ys)),total:sum(selected(xs,ys),fn(v)=>v.n),first:find_index(selected(xs,ys),fn(v)=>v.tag==\"yes\"));"),
    n=4096,rows=Array.from({length:n},(_,i)=>({n:String(i%19-9),tag:i%3===0?"yes":"no"})),
    other=Array.from({length:n-13},(_,i)=>({n:String(i%13-6),tag:"none"})),
    initial={x:{type,values:rows},y:{type,values:other}},
    req=[namedRequest("stats",{xs:"x",ys:"y"})],
    edit={y:{length:other.length,edits:[[1000,1,[{n:"99",tag:"yes"}]]]}},
    options={resources:false,maxMemoBytes:8*1024*1024},
    r=runNativeSequenceDemand(p,req,{initial,deltas:[edit]},options);
  const oracle=ys=>{
    const s=rows.filter((v,i)=>BigInt(v.n)>=BigInt(ys[i]?.n??100));
    return [{n:BigInt(s.length),total:s.reduce((a,v)=>a+BigInt(v.n),0n),first:BigInt(s.findIndex(v=>v.tag==="yes"))}];
  };
  const changed=other.slice();changed[1000]={n:"99",tag:"yes"};
  assert.deepEqual(r.epochs.map(e=>e.values),[oracle(other),oracle(changed)]);
  assert.equal(r.epochs[0].execution.residentAlignedDemands,3);
  assert.ok(r.epochs[1].execution.residentAlignedSourceReads<=256);
  assert.equal(r.epochs[1].execution.projectionEvaluatedElements,0);
});

test("resident joint moments translate local indices across aligned and asymmetric splices",()=>{
  const p=graph("fn step(a:int,v:int,i:int,t:ints,k:int)->int=a+v*ints_get(t,i,k+i)+i*v+ints_len(t); "+
    "fn f(s:ints,t:ints,k:int)->int=fold(step,s,13,t,k);"),
    n=8192,a=Array.from({length:n},(_,i)=>String(i%19-9)),
    b=Array.from({length:n},(_,i)=>String(i%13-6)),
    requests=[namedRequest("f",{s:"a",t:"b"},{k:7}),namedRequest("f",{s:"b",t:"a"},{k:-3})],
    demand=createNativeRevisionDemand({resources:false,maxMemoBytes:8*1024*1024});
  let state={a,b};
  const reference=q=>{
    const s=state[q.sequenceBindings.s],t=state[q.sequenceBindings.t],k=BigInt(q.arguments.k);
    return s.reduce((acc,x,i)=>acc+BigInt(x)*(i<t.length?BigInt(t[i]):k+BigInt(i))+BigInt(i)*BigInt(x)+BigInt(t.length),13n);
  };
  function check(r){
    assert.deepEqual(r.epochs.at(-1).values,requests.map(reference));
    assert.equal(r.epochs.at(-1).execution.residentJointDemands,2);
    return r.epochs.at(-1).execution;
  }
  function update(r,patch){
    for(const [name,delta] of Object.entries(patch))state[name]=applyNativeSequenceDelta(state[name],delta);
    return demand.run(p,requests,{baseSequenceRevision:r.sequenceRevision,deltas:[patch]});
  }
  try{
    let r=demand.run(p,requests,{initial:state});check(r);
    const inserted=Array.from({length:128},(_,i)=>String(i%11-5));
    r=update(r,{a:{length:n,edits:[[1024,0,inserted]]},b:{length:n,edits:[[1024,0,inserted]]}});
    const shifted=check(r);
    assert.ok(shifted.residentMomentSourceReads<2*state.a.length,JSON.stringify(shifted));
    assert.ok(shifted.residentMomentBlockHits>0);
    r=update(r,{a:{length:state.a.length,edits:[[377,1,[]]]}});check(r);
    r=update(r,{b:{length:state.b.length,edits:[[31,0,["11","-9"]]]}});check(r);
    r=update(r,{a:{length:state.a.length,edits:[[4,state.a.length-4,[]]]}});check(r);
    r=update(r,{b:{length:state.b.length,edits:[[0,state.b.length,[]]]}});
    assert.deepEqual(r.epochs[0].values,requests.map(reference));
    assert.ok(r.execution.retainedBytes<=8*1024*1024);
  }finally{demand.close();}
});

test("resident affine self correlations reuse exact blocks across point edits, strides and reverse windows",()=>{
  const p=graph("fn step(a:int,v:int,i:int,s:ints,m:int,b:int,k:int)->int=a+k*v*ints_get(s,m*i+b,0)+i*v; "+
    "fn f(s:ints,m:int,b:int,k:int)->int=fold(step,s,7,s,m,b,k);"),
    n=16384,raw=Array.from({length:n},(_,i)=>String(i%23-11)),
    resources=createNativeResourcePool({maxBytes:16*1024*1024}),
    demand=createNativeRevisionDemand({resources,maxMemoBytes:12*1024*1024});
  const requests=k=>[[1,3],[-1,n-1],[2,1],[0,17]].map(([m,b])=>
    namedRequest("f",{s:"s"},{m,b,k}));
  const ref=q=>raw.reduce((a,x,i)=>{
    const {m,b,k}=q.arguments,j=m*i+b,v=BigInt(x);
    return a+BigInt(k)*v*BigInt(raw[j]??0)+BigInt(i)*v;
  },7n);
  const check=(r,k)=>{
    const e=r.epochs.at(-1);
    assert.deepEqual(e.values,requests(k).map(ref));
    assert.equal(e.execution.residentJointDemands,4);
    assert.ok(r.execution.retainedBytes<=12*1024*1024);
    return e.execution;
  };
  try{
    let r=demand.run(p,requests(2),{initial:{s:raw}});
    const cold=check(r,2);assert.ok(cold.residentMomentSourceReads>=n);
    r=demand.run(p,requests(7),{baseSequenceRevision:r.sequenceRevision});
    assert.equal(check(r,7).residentMomentSourceReads,1);
    raw[17]="101";
    r=demand.run(p,requests(7),{baseSequenceRevision:r.sequenceRevision,deltas:[{s:{length:n,edits:[[17,1,["101"]]]}}]});
    const e=check(r,7);
    assert.ok(e.residentMomentSourceReads<4096,JSON.stringify(e));
    assert.ok(e.residentMomentBlockHits>0);
    raw[n-1]="-73";
    r=demand.run(p,requests(7),{baseSequenceRevision:r.sequenceRevision,deltas:[{s:{length:n,edits:[[n-1,1,["-73"]]]}}]});
    assert.ok(check(r,7).residentMomentSourceReads<4096);
    const inserted=Array.from({length:128},(_,i)=>String(i-64));
    raw.splice(1024,0,...inserted);
    r=demand.run(p,requests(7),{baseSequenceRevision:r.sequenceRevision,deltas:[{s:{length:n,edits:[[1024,0,inserted]]}}]});
    check(r,7);
  }finally{demand.close();}
  assert.equal(resources.stats().pinnedBytes,0);
});

test("changing only a fixed resident coordinate updates a scalar factor without reading the varying source",()=>{
  const p=graph("fn step(a:int,v:int,i:int,t:ints,j:int,k:int)->int=a+k*v*ints_get(t,j,0)+i*i*ints_get(t,j,0); "+
    "fn f(s:ints,t:ints,j:int,k:int)->int=fold(step,s,7,t,j,k);"),
    n=16384,s=Array.from({length:n},(_,i)=>String(i%17-8)),t=Array(n).fill("3"),
    demand=createNativeRevisionDemand({resources:false,maxMemoBytes:4*1024*1024}),
    req=k=>[namedRequest("f",{s:"s",t:"t"},{j:17,k})],
    ref=(x,k)=>s.reduce((a,v,i)=>a+x*(BigInt(k)*BigInt(v)+BigInt(i)*BigInt(i)),7n);
  try{
    let r=demand.run(p,req(3),{initial:{s,t}});
    assert.equal(r.epochs[0].values[0],ref(3n,3));
    assert.equal(r.epochs[0].execution.residentMomentSourceReads,n+1);
    r=demand.run(p,req(3),{baseSequenceRevision:r.sequenceRevision,deltas:[{t:{length:n,edits:[[17,1,["99"]]]}}]});
    assert.equal(r.epochs[0].values[0],ref(99n,3));
    assert.equal(r.epochs[0].execution.residentMomentSourceReads,1);
    r=demand.run(p,req(9),{baseSequenceRevision:r.sequenceRevision,deltas:[{t:{length:n,edits:[[17,1,["0"]]]}}]});
    assert.equal(r.epochs[0].values[0],7n);
    assert.equal(r.epochs[0].execution.residentMomentSourceReads,1);
    r=demand.run(p,req(9),{baseSequenceRevision:r.sequenceRevision,deltas:[{t:{length:n,edits:[[17,1,["-5"]]]}}]});
    assert.equal(r.epochs[0].values[0],ref(-5n,9));
    assert.equal(r.epochs[0].execution.residentMomentSourceReads,1);
  }finally{demand.close();}
});

test("observed gathers repair exactly the dependent rows and remove obsolete index dependencies",()=>{
  const p=graph("fn step(a:int,v:int,i:int,t:ints)->int=a+ints_get(t,v,0)*i; "+
    "fn sum(s:ints,t:ints)->int=fold(step,s,7,t);"),n=8192,
    s=Array.from({length:n},(_,i)=>String(i%1024)),t=Array.from({length:n},(_,i)=>String(i%19-9)),
    state={s,t},req=[namedRequest("sum",{s:"s",t:"t"})],
    resources=createNativeResourcePool({maxBytes:16*1024*1024}),
    demand=createNativeRevisionDemand({resources,maxMemoBytes:12*1024*1024});
  const reference=()=>s.reduce((a,v,i)=>a+BigInt(t[Number(v)]??0)*BigInt(i),7n);
  function check(r,steps){
    const e=r.epochs.at(-1);
    assert.equal(e.values[0],reference());assert.equal(e.execution.observedStepEvaluations,steps);
    assert.ok(r.execution.retainedBytes<=12*1024*1024);return e.execution;
  }
  function edit(r,name,i,value){
    state[name][i]=value;
    return demand.run(p,req,{baseSequenceRevision:r.sequenceRevision,deltas:[{[name]:{length:n,edits:[[i,1,[value]]]}}]});
  }
  try{
    let r=demand.run(p,req,{initial:state});check(r,n);
    r=edit(r,"t",4097,"99");let e=check(r,0);
    assert.equal(e.observedImpactChecks,1);assert.equal(e.observedPointChecks,0);
    r=edit(r,"t",17,"99");e=check(r,8);
    assert.equal(e.observedPatchedRows,8);assert.equal(e.observedPointChecks,1);
    assert.ok(e.observedProofValidationHits>=7);
    assert.equal(e.observedReusedWithinBlock,8*127);
    r=edit(r,"s",17,"4097");check(r,128);
    r=edit(r,"t",17,"-17");check(r,7);
    r=edit(r,"t",4097,"71");check(r,1);
    r=demand.run(p,req,{baseSequenceRevision:r.sequenceRevision});check(r,0);
    // A failed multi-epoch transaction must not publish inputs or
    // validate a cached numerical result against a recycled token.
    assert.throws(()=>demand.run(p,req,{baseSequenceRevision:r.sequenceRevision,deltas:[
      {t:{length:n,edits:[[4097,1,["500"]]]}},{missing:{length:1,edits:[[0,1,["0"]]]}}]}),/unknown sequence source/);
    r=demand.run(p,req,{baseSequenceRevision:r.sequenceRevision});
    assert.equal(r.epochs[0].values[0],reference());
    demand.resize(0);
    r=demand.run(p,req,{baseSequenceRevision:r.sequenceRevision});
    assert.equal(r.epochs[0].values[0],reference());assert.equal(r.execution.retainedBytes,0);
    demand.resize(12*1024*1024);
    check(demand.run(p,req,{baseSequenceRevision:r.sequenceRevision}),n);
  }finally{demand.close();}
  assert.equal(resources.stats().estimatedBytes,0);
});

test("observed row incidence follows actual lazy branches and nested computed coordinates",()=>{
  const p=graph([
    "fn step(a:int,v:int,i:int,f:ints,j:ints,t:ints)->int=a+(ints_get(f,v,0)>0?ints_get(t,ints_get(j,v,-1),3):ints_get(t,v,7));",
    "fn total(s:ints,f:ints,j:ints,t:ints)->int=fold(step,s,11,f,j,t);"
  ].join("\n")),n=4096,s=Array.from({length:n},(_,i)=>String(i%512)),
    f=Array(512).fill("0"),j=Array.from({length:512},(_,i)=>String(1024+i)),
    t=Array.from({length:2048},(_,i)=>String(i%19-9)),state={s,f,j,t},
    req=[namedRequest("total",{s:"s",f:"f",j:"j",t:"t"})],
    demand=createNativeRevisionDemand({resources:false,maxMemoBytes:12*1024*1024});
  const reference=()=>s.reduce((a,v)=>{
    const i=Number(v);return a+(BigInt(f[i])>0n?BigInt(t[Number(j[i])]??3):BigInt(t[i]??7));
  },11n);
  function check(r,steps){
    const e=r.epochs[0];assert.equal(e.values[0],reference());
    assert.equal(e.execution.observedStepEvaluations,steps);return e.execution;
  }
  function edit(r,name,i,value){
    state[name][i]=value;return demand.run(p,req,{baseSequenceRevision:r.sequenceRevision,
      deltas:[{[name]:{length:state[name].length,edits:[[i,1,[value]]]}}]});
  }
  try{
    let r=demand.run(p,req,{initial:state});check(r,n);
    r=edit(r,"j",17,"1537");check(r,0);
    r=edit(r,"f",17,"1");check(r,8);
    r=edit(r,"t",17,"99");check(r,0);
    r=edit(r,"t",1537,"83");check(r,8);
    r=edit(r,"j",17,"1701");check(r,8);
    r=edit(r,"t",1537,"-99");check(r,0);
    r=edit(r,"t",1701,"-87");check(r,8);
    r=edit(r,"f",17,"0");check(r,8);
    r=edit(r,"t",1701,"12");check(r,0);
  }finally{demand.close();}
});

test("observed dependencies preserve absent points and lengths through splices without retained lineage",()=>{
  const p=graph("fn step(a:int,v:int,i:int,t:ints)->int=a+(v<0?ints_len(t):ints_get(t,v,7)); "+
    "fn total(s:ints,t:ints)->int=fold(step,s,13,t);"),
    s=Array.from({length:1024},(_,i)=>String(i%8===0?-1:i%160)),
    t=Array.from({length:128},(_,i)=>String(i%13-6)),initial={s,t},
    deltas=[
      {t:{length:128,edits:[[3,1,["17"]]]}},
      {t:{length:128,edits:[[128,0,Array(32).fill("11")]]}},
      {t:{length:160,edits:[[14,3,["-7","-9"]]]}},
      {t:{length:159,edits:[[0,0,["31"]],[121,2,[]]]}},
      {t:{length:158,edits:[[158,0,["5","6","7"]]]}}
    ],req=[namedRequest("total",{s:"s",t:"t"})],
    r=runNativeSequenceDemand(p,req,{initial,deltas},{resources:false,maxMemoBytes:8*1024*1024,retainHistory:false});
  let current=t;
  for(let epoch=0;epoch<r.epochs.length;epoch++){
    if(epoch)current=applyNativeSequenceDelta(current,deltas[epoch-1].t);
    const expected=s.reduce((a,v)=>a+(BigInt(v)<0n?BigInt(current.length):BigInt(current[Number(v)]??7)),13n);
    assert.equal(r.epochs[epoch].values[0],expected);
    assert.equal(r.epochs[epoch].execution.observedFoldDemands,1);
  }
  assert.ok(r.epochs.slice(1).some(e=>e.execution.observedPatchedRows>0));
});

test("observed ordered transitions reuse only exact incoming states and retain convergence",()=>{
  const p=graph("fn step(a:int,v:int,i:int,t:ints)->int=v<0?ints_get(t,-v,0):a+ints_get(t,v,0); "+
    "fn total(s:ints,t:ints,z:int)->int=fold(step,s,z,t);"),n=4096,
    s=Array.from({length:n},(_,i)=>String(i%128===0?-1:2+Math.floor(i/128))),
    t=Array.from({length:128},(_,i)=>String(i%11-5)),state={s,t},
    req=z=>[namedRequest("total",{s:"s",t:"t"},{z})],
    demand=createNativeRevisionDemand({resources:false,maxMemoBytes:8*1024*1024});
  const ref=z=>s.reduce((a,v)=>BigInt(v)<0n?BigInt(t[-Number(v)]??0):a+BigInt(t[Number(v)]??0),BigInt(z));
  try{
    let r=demand.run(p,req(17),{initial:state});assert.equal(r.epochs[0].values[0],ref(17));
    assert.equal(r.epochs[0].execution.observedTransitionDemands,1);
    t[9]="99";
    r=demand.run(p,req(17),{baseSequenceRevision:r.sequenceRevision,deltas:[{t:{length:t.length,edits:[[9,1,["99"]]]}}]});
    assert.equal(r.epochs[0].values[0],ref(17));
    const e=r.epochs[0].execution;assert.ok(e.observedStateMisses>0);assert.ok(e.observedStepEvaluations<n/2);
    r=demand.run(p,req(-7),{baseSequenceRevision:r.sequenceRevision});
    assert.equal(r.epochs[0].values[0],ref(-7));assert.ok(r.epochs[0].execution.observedStepEvaluations<n/2);
  }finally{demand.close();}
});

test("nested equality searches and counts share one exact incremental key index",()=>{
  const source=[
    "fn locate(xs:ints,k:int)->int=find_index(xs,fn(v)=>v==k);",
    "fn hits(xs:ints,k:int)->int=count(xs,fn(v)=>v==k);",
    "fn missing(xs:ints,k:int)->bool=all(xs,fn(v)=>v!=k);",
    "fn total_except(xs:ints,k:int)->int=count(xs,fn(v)=>v!=k);",
    "fn seeded(xs:ints,k:int,s:int)->int=fold(xs,s,fn(a,v,i)=>a<0&&v==k?i:a);",
    "fn matched(keys:ints,xs:ints)=record(pos:map(keys,fn(k)=>locate(xs,k)),counts:map(keys,fn(k)=>hits(xs,k)),present:count(keys,fn(k)=>any(xs,fn(v)=>v==k)),absent:count(keys,fn(k)=>missing(xs,k)),other:map(keys,fn(k)=>total_except(xs,k)),seeded:map(keys,fn(k)=>seeded(xs,k,-17)));"
  ].join("\n");
  for(const schema of ["gs-code/native-v0",nativeGraphSchema]){
    const p=compileNative(source,{schema}),n=1024,q=128,
      keys=Array.from({length:q},(_,i)=>String(i-12)),xs=Array.from({length:n},(_,i)=>String((i*17)%103)),
      state={keys,xs},req=[namedRequest("matched",{keys:"keys",xs:"xs"})],
      demand=createNativeRevisionDemand({resources:false,maxMemoBytes:8*1024*1024});
    const oracle=()=>{
      const pos=[],counts=[],other=[],seeded=[];let present=0n,absent=0n;
      const table=state.xs.map(BigInt);
      for(const k of state.keys.map(BigInt)){
        const i=table.indexOf(k),n=BigInt(table.filter(v=>v===k).length);
        pos.push(BigInt(i));counts.push(n);other.push(BigInt(table.length)-n);
        seeded.push(i<0?-17n:BigInt(i));
        if(i<0)absent++;else present++;
      }
      return [{pos,counts,present,absent,other,seeded}];
    };
    function check(r){assert.deepEqual(r.epochs[0].values.map(encodeNativeValue),oracle().map(encodeNativeValue));}
    try{
      let r=demand.run(p,req,{initial:state});check(r);
      assert.equal(r.execution.keyedFoldIndexBuilds,1);
      assert.equal(r.execution.keyedFoldLoadedCells,n);
      assert.ok(r.execution.keyedFoldDemands>=q*6-3);
      const update=(name,edits)=>{
        const patch={length:state[name].length,edits};
        state[name]=applyNativeSequenceDelta(state[name],patch);
        r=demand.run(p,req,{baseSequenceRevision:r.sequenceRevision,deltas:[{[name]:patch}]});
        check(r);return r.execution;
      };
      const point=update("xs",[[77,1,["-11"]]]);
      assert.equal(point.keyedFoldIndexUpdates,1);
      assert.equal(point.keyedFoldLoadedCells,128);
      assert.ok(point.keyedFoldDemands>=q*6-3);
      const insert=update("xs",[[0,0,["17","17","-12"]]]);
      assert.equal(insert.keyedFoldIndexUpdates,1);
      assert.ok(insert.keyedFoldLoadedCells<=256);
      const changedKeys=update("keys",[[1,1,["100000000000000000000000000000"]]]);
      assert.equal(changedKeys.keyedFoldLoadedCells,0);
      assert.equal(changedKeys.keyedFoldIndexBuilds,0);
      update("xs",[[0,3,[]]]);
      demand.resize(0);
      const small={keys:state.keys.slice(0,12),xs:state.xs.slice(0,33)},
        normal=runNativeSequenceDemand(p,req,{initial:small},{resources:false,maxMemoBytes:0}),
        optimized=runNativeSequenceDemand(p,req,{initial:small},{resources:false,maxMemoBytes:8*1024*1024});
      parity(optimized,normal.epochs.map(e=>e.values));
    }finally{demand.close();}
  }
});

test("keyed outer observations repair only changed results across point edits, shifts and dormant consumers",()=>{
  const source=[
    "fn locate(xs:ints,k:int)->int=find_index(xs,fn(v)=>v==k);",
    "fn hits(xs:ints,k:int)->int=count(xs,fn(v)=>v==k);",
    "fn exists(xs:ints,k:int)->bool=any(xs,fn(v)=>v==k);",
    "fn matched(keys:ints,xs:ints)=record(pos:map(keys,fn(k)=>locate(xs,k)),counts:map(keys,fn(k)=>hits(xs,k)),present:count(keys,fn(k)=>exists(xs,k)));",
    "fn absent(keys:ints,xs:ints)->ints=filter(keys,fn(k)=>all(xs,fn(v)=>v!=k));",
    "fn complement(keys:ints,xs:ints)->int=sum(keys,fn(k)=>count(xs,fn(v)=>v!=k));",
    "fn branch(keys:ints,xs:ints)->ints=map(keys,fn(k)=>exists(xs,k)?locate(xs,k+1):-99);",
    "fn multiple(keys:ints,xs:ints)->ints=map(keys,fn(k)=>locate(xs,k)+find_index(xs,fn(v)=>v==k+1));"
  ].join("\n");
  for(const schema of ["gs-code/native-v0",nativeGraphSchema]){
    const p=compileNative(source,{schema}),n=2048,
      state={keys:Array.from({length:n},(_,i)=>String(i-50)),
        xs:Array.from({length:n},(_,i)=>String((i*17)%503))},
      requests=[namedRequest("matched",{keys:"keys",xs:"xs"})],
      other=["absent","complement","branch","multiple"].map(fn=>namedRequest(fn,{keys:"keys",xs:"xs"})),
      d=createNativeRevisionDemand({resources:false,maxMemoBytes:8*1024*1024});
    function expected(){
      const t=state.xs.map(BigInt),keys=state.keys.map(BigInt),first=new Map(),counts=new Map();
      for(const [i,v] of t.entries()){if(!first.has(v))first.set(v,BigInt(i));counts.set(v,(counts.get(v)??0n)+1n);}
      const pos=keys.map(k=>first.get(k)??-1n),c=keys.map(k=>counts.get(k)??0n);
      return [[{pos,counts:c,present:BigInt(c.filter(v=>v>0n).length)}],
        [keys.filter(k=>!counts.has(k)),c.reduce((sum,v)=>sum+BigInt(t.length)-v,0n),
          keys.map(k=>counts.has(k)?first.get(k+1n)??-1n:-99n),
          keys.map(k=>(first.get(k)??-1n)+(first.get(k+1n)??-1n))]];
    }
    const check=(r,which=0)=>assert.deepEqual(r.epochs[0].values.map(encodeNativeValue),expected()[which].map(encodeNativeValue));
    try{
      let r=d.run(p,requests,{initial:state});check(r);
      assert.equal(r.execution.keyedOuterDemands,3);
      assert.equal(r.execution.keyedOuterLookups,n*3);
      let revision=r.sequenceRevision;
      const update=(name,edits,req=requests,which=0)=>{
        const patch={length:state[name].length,edits};
        state[name]=applyNativeSequenceDelta(state[name],patch);
        r=d.run(p,req,{baseSequenceRevision:revision,deltas:[{[name]:patch}]});revision=r.sequenceRevision;check(r,which);
        return r.execution;
      };
      const point=update("xs",[[77,1,["-11"]]]);
      assert.equal(point.keyedFoldLoadedCells,128);
      assert.ok(point.keyedOuterLookups<=6,JSON.stringify(point));
      assert.equal(point.keyedOuterLookups,point.observedPatchedRows);
      assert.ok(point.keyedOuterReusedRows>n*2);
      const a=d.run(p,other,{baseSequenceRevision:revision});check(a,1);
      assert.ok(a.execution.keyedOuterDemands>=3);
      update("xs",[[78,1,["-12"]]]);
      update("xs",[[79,1,["-13"]]]);
      // A dormant consumer cannot use an incomplete impact history.
      // Exact leaf values must still revalidate against the latest index.
      const dormant=d.run(p,other,{baseSequenceRevision:revision});check(dormant,1);
      update("xs",[[0,0,["17","17","-11"]]]);
      check(d.run(p,other,{baseSequenceRevision:revision}),1);
      update("xs",[[0,3,[]]]);
      const changeDriver=update("keys",[[0,1,["9007199254740993123456789"]]]);
      assert.equal(changeDriver.keyedFoldLoadedCells,0);
      assert.ok(changeDriver.keyedOuterLookups<=384);
      // Same key projection but a different query expression is a
      // different lookup application, not a new index.
      check(d.run(p,other,{baseSequenceRevision:revision}),1);
      const same=d.run(p,requests,{baseSequenceRevision:revision});check(same);
      assert.equal(same.execution.keyedOuterLookups,0);
      d.resize(0);
      const small={keys:state.keys.slice(0,13),xs:state.xs.slice(0,31)};
      parity(runNativeSequenceDemand(p,[...requests,...other],{initial:small},{resources:false,maxMemoBytes:8*1024*1024}),
        runNativeSequenceDemand(p,[...requests,...other],{initial:small},{resources:false,maxMemoBytes:0}).epochs.map(e=>e.values));
    }finally{d.close();}
  }
});

test("keyed outer observations distinguish unchanged multiplicity, first position and membership",()=>{
  const p=graph("fn warm(keys:ints,xs:ints)->int=sum(keys,fn(k)=>count(xs,fn(v)=>v==k)); "+
    "fn stats(keys:ints,xs:ints)=record(pos:map(keys,fn(k)=>find_index(xs,fn(v)=>v==k)),counts:map(keys,fn(k)=>count(xs,fn(v)=>v==k)),present:count(keys,fn(k)=>any(xs,fn(v)=>v==k)));"),
    n=2048,keys=Array.from({length:n},(_,i)=>String(i%97)),xs=Array.from({length:n},(_,i)=>String(i%97)),
    req=[namedRequest("stats",{keys:"keys",xs:"xs"})],
    d=createNativeRevisionDemand({resources:false,maxMemoBytes:8*1024*1024});
  const oracle=()=>{
    const values=xs.map(BigInt),k=keys.map(BigInt),counts=k.map(v=>BigInt(values.filter(x=>x===v).length));
    return [{pos:k.map(v=>BigInt(values.indexOf(v))),counts,present:BigInt(counts.filter(v=>v>0n).length)}];
  };
  try{
    // Counting admits the common directory before the cheap early
    // searches. Establish every retained observation before its edit.
    const warm=d.run(p,[namedRequest("warm",{keys:"keys",xs:"xs"})],{initial:{keys,xs}});
    let r=d.run(p,req,{baseSequenceRevision:warm.sequenceRevision});
    assert.deepEqual(r.epochs[0].values.map(encodeNativeValue),oracle().map(encodeNativeValue));
    assert.equal(r.execution.keyedOuterDemands,3);
    // Swap two later occurrences. Both first positions and counts
    // survive the physical edit, so no outer query should execute.
    const a=xs[200],b=xs[201];xs[200]=b;xs[201]=a;
    r=d.run(p,req,{baseSequenceRevision:r.sequenceRevision,deltas:[{xs:{length:n,edits:[[200,2,[b,a]]]}}]});
    assert.deepEqual(r.epochs[0].values.map(encodeNativeValue),oracle().map(encodeNativeValue));
    assert.equal(r.execution.keyedOuterDemands,3);
    assert.equal(r.execution.keyedOuterLookups,0);
    assert.equal(r.execution.keyedOuterChecks,0);
    const key=xs[1];xs[1]="0";
    r=d.run(p,req,{baseSequenceRevision:r.sequenceRevision,deltas:[{xs:{length:n,edits:[[1,1,["0"]]]}}]});
    assert.deepEqual(r.epochs[0].values.map(encodeNativeValue),oracle().map(encodeNativeValue));
    // Presence remains true; only the changed first/count observations
    // can be repaired. Repeated equal keys must all retain incidence.
    const copies=keys.filter(v=>v===key).length,zeros=keys.filter(v=>v==="0").length;
    assert.equal(r.execution.keyedOuterLookups,copies*2+zeros);
  }finally{d.close();}
});

test("equality index admission preserves cheap early probes and bounded fallback",()=>{
  const p=graph("fn locate(xs:ints,k:int)->int=find_index(xs,fn(v)=>v==k); "+
    "fn matched(keys:ints,xs:ints)->ints=map(keys,fn(k)=>locate(xs,k));"),
    n=8192,xs=Array.from({length:n},(_,i)=>String(i)),req=[namedRequest("matched",{xs:"x",keys:"k"})];
  const early=runNativeSequenceDemand(p,req,{initial:{x:xs,k:["0","1","2","3","4","5"]}},
    {resources:false,maxMemoBytes:8*1024*1024});
  assert.deepEqual(encodeNativeValue(early.epochs[0].values[0]),["0","1","2","3","4","5"]);
  assert.equal(early.execution.keyedFoldIndexBuilds,0);
  assert.equal(early.execution.firstMatchStepEvaluations,21);
  const keys=["-1","-2","-3","-4","-5","-6","-7","-8"],
    low=runNativeSequenceDemand(p,req,{initial:{x:xs,k:keys}},{resources:false,maxMemoBytes:16*1024});
  assert.deepEqual(encodeNativeValue(low.epochs[0].values[0]),keys.map(()=>"-1"));
  assert.equal(low.execution.keyedFoldIndexBuilds,0);
  assert.equal(low.execution.keyedFoldRetentionMisses,1);
  assert.ok(low.execution.retainedBytes<=16*1024);
  const resources=createNativeResourcePool({maxBytes:8*1024*1024}),
    demand=createNativeRevisionDemand({resources,maxMemoBytes:4*1024*1024}),
    compact=Array.from({length:4096},(_,i)=>String(i%83));
  try{
    const r=demand.run(p,req,{initial:{x:compact,k:keys}});
    assert.deepEqual(encodeNativeValue(r.epochs[0].values[0]),keys.map(()=>"-1"));
    assert.equal(r.execution.keyedFoldIndexBuilds,1);
    demand.resize(0);
    const next=demand.run(p,req,{baseSequenceRevision:r.sequenceRevision});
    assert.deepEqual(encodeNativeValue(next.epochs[0].values[0]),keys.map(()=>"-1"));
    assert.equal(next.execution.retainedBytes,0);
    assert.equal(next.execution.keyedFoldIndexBuilds,0);
  }finally{demand.close();}
});

test("typed compound-key observations repair multi-table joins and additive outputs through shared incidence",()=>{
  const key="record(id:int,region:text)",item="record(id:int,price:int,region:text,tier:int)",
    rate="record(fee:int,region:text,tier:int)",quote="record(amount:int,item:"+item+",rate:"+rate+")",
    keys="seq("+key+")",items="seq("+item+")",rates="seq("+rate+")",quotes="seq("+quote+")",
    source=[
      "fn locate(items:"+items+",k:"+key+")->int=find_index(items,fn(v)=>record(id:v.id,region:v.region)==k);",
      "fn lookup(items:"+items+",k:"+key+")->"+item+"=seq_get(items,locate(items,k),record(id:k.id,region:k.region,price:0,tier:-1));",
      "fn tariff(rates:"+rates+",p:"+item+")->"+rate+"=seq_get(rates,find_index(rates,fn(v)=>record(region:v.region,tier:v.tier)==record(region:p.region,tier:p.tier)),record(fee:0,region:p.region,tier:p.tier));",
      "fn quote_for(items:"+items+",rates:"+rates+",k:"+key+")->"+quote+"=let p=lookup(items,k),r=tariff(rates,p) in record(amount:p.price+r.fee,item:p,rate:r);",
      "fn matched(keys:"+keys+",items:"+items+",rates:"+rates+")->"+quotes+"=map(keys,fn(k)=>quote_for(items,rates,k));",
      "fn total(keys:"+keys+",items:"+items+",rates:"+rates+")->int=sum(keys,fn(k)=>let q=quote_for(items,rates,k) in q.amount);",
      "fn eligible(keys:"+keys+",items:"+items+",rates:"+rates+")->"+keys+"=filter(keys,fn(k)=>let q=quote_for(items,rates,k) in q.amount>=200);",
      "fn report(keys:"+keys+",items:"+items+",rates:"+rates+")=record(rows:matched(keys,items,rates),total:total(keys,items,rates),selected:eligible(keys,items,rates));",
      "fn warm(keys:"+keys+",items:"+items+",rates:"+rates+")->int=sum(keys,fn(k)=>count(items,fn(v)=>record(id:v.id,region:v.region)==k)+count(rates,fn(v)=>record(region:v.region,tier:v.tier)==record(region:k.region,tier:k.id)));",
      "fn price_list(keys:"+keys+",items:"+items+")->"+items+"=map(keys,fn(k)=>lookup(items,k));",
      "fn priced(items:"+items+",rates:"+rates+")->int=sum(items,fn(p)=>let r=tariff(rates,p) in p.price+r.fee);",
      "fn pipeline(keys:"+keys+",items:"+items+",rates:"+rates+")->int=priced(price_list(keys,items),rates);",
      "fn nested(keys:"+keys+",items:"+items+",rates:"+rates+")->ints=let table=matched(keys,items,rates) in map(keys,fn(k)=>let q=seq_get(table,find_index(table,fn(v)=>record(id:v.item.id,region:v.item.region)==k),quote_for(items,rates,k)) in q.amount);"
    ].join("\n");
  for(const schema of ["gs-code/native-v0",nativeGraphSchema]){
    const p=compileNative(source,{schema}),n=2048,big=10n**55n,
      state={keys:Array.from({length:n},(_,i)=>({id:String(big+BigInt(i-50)),region:i%2?"东":"west"})),
        items:Array.from({length:n},(_,i)=>({id:String(big+BigInt(i%503)),region:i%2?"东":"west",price:String(i),tier:String(i%127)})),
        rates:Array.from({length:1024},(_,i)=>({fee:String(i%23),region:i%2?"东":"west",tier:String(i%127)}))},
      types={keys,items,rates},
      initial=()=>Object.fromEntries(Object.entries(state).map(([name,values])=>[name,{type:types[name],values}])),
      bindings={keys:"keys",items:"items",rates:"rates"},
      requests=[namedRequest("report",bindings)],extra=[namedRequest("pipeline",bindings),namedRequest("nested",bindings)],
      d=createNativeRevisionDemand({resources:false,maxMemoBytes:32*1024*1024});
    const id=v=>JSON.stringify([v.id,v.region]),rid=v=>JSON.stringify([v.tier,v.region]);
    function oracle(){
      const byItem=new Map(),byRate=new Map();
      for(const v of state.items)if(!byItem.has(id(v)))byItem.set(id(v),v);
      for(const v of state.rates)if(!byRate.has(rid(v)))byRate.set(rid(v),v);
      const rows=state.keys.map(k=>{
        const item=byItem.get(id(k))??{...k,price:"0",tier:"-1"},
          rate=byRate.get(rid(item))??{fee:"0",tier:item.tier,region:item.region};
        return {item,rate,amount:String(BigInt(item.price)+BigInt(rate.fee))};
      }),total=rows.reduce((a,v)=>a+BigInt(v.amount),0n);
      return [{rows,total:String(total),selected:state.keys.filter((_,i)=>BigInt(rows[i].amount)>=200n)}];
    }
    const check=r=>assert.deepEqual(r.epochs[0].values.map(encodeNativeValue),oracle());
    try{
      // Count observations admit both indexes before the first
      // report. The first few missing product keys share a missing
      // tariff, so first-match probation alone may decline cold fusion.
      const warm=d.run(p,[namedRequest("warm",bindings)],{initial:initial()});
      assert.equal(warm.execution.keyedFoldIndexBuilds,2);
      let r=d.run(p,requests,{baseSequenceRevision:warm.sequenceRevision});check(r);
      assert.equal(r.execution.keyedOuterDemands,3);
      assert.equal(r.execution.keyedFoldIndexBuilds,0);
      let revision=r.sequenceRevision;
      const update=(name,at,remove,insert)=>{
        const patch={length:state[name].length,edits:[[at,remove,insert]]};
        state[name].splice(at,remove,...insert);
        r=d.run(p,requests,{baseSequenceRevision:revision,deltas:[{[name]:patch}]});
        revision=r.sequenceRevision;check(r);return r.execution;
      };
      const point=update("items",77,1,[{...state.items[77],price:"99999"}]);
      assert.equal(point.keyedFoldLoadedCells,128);
      assert.equal(point.observedPatchedRows,3);
      assert.equal(point.keyedOuterLookups,6);
      // A non-first duplicate is not read by any row.
      const duplicate=update("items",1083,1,[{...state.items[1083],price:"123456"}]);
      assert.equal(duplicate.keyedOuterLookups,0);
      // Changing a tier changes the second-hop observation, not the
      // first-hop key. Later edits of the old tier must not affect it.
      update("items",77,1,[{...state.items[77],tier:"31"}]);
      update("rates",77,1,[{...state.rates[77],fee:"999"}]);
      update("rates",31,1,[{...state.rates[31],fee:"888"}]);
      const first=state.items[77];
      update("items",0,0,[{...first,price:"7777"}]);
      update("items",0,1,[]);
      update("keys",0,1,[{id:first.id,region:first.region}]);
      const expected=oracle()[0],
        pipeline=d.run(p,[extra[0]],{baseSequenceRevision:revision});
      assert.equal(String(pipeline.epochs[0].values[0]),expected.total);
      assert.ok(pipeline.execution.observedDerivedSources>=1);
      // Derived record roots are valid indexed sources. Avoid a large
      // deliberately redundant oracle traversal by using a smaller
      // independent pipeline with repeated source keys.
      const small=initial();
      small.keys={type:keys,values:state.keys.slice(0,40)};
      small.items={type:items,values:state.items.slice(0,128)};
      small.rates={type:rates,values:state.rates.slice(0,128)};
      const both=[...requests,...extra],ordinary=runNativeSequenceDemand(p,both,{initial:small},
        {resources:false,maxMemoBytes:0}),optimized=runNativeSequenceDemand(p,both,{initial:small},
        {resources:false,maxMemoBytes:32*1024*1024});
      parity(optimized,ordinary.epochs.map(e=>e.values));
    }finally{d.close();}
  }
});

test("record field observations preserve independent consumers across nested reads, whole values and key changes",()=>{
  const meta="record(code:int,label:text)",item="record(active:bool,id:int,meta:"+meta+",price:int)",items="seq("+item+")",
    source=[
      "fn lookup(rows:"+items+",k:int)->"+item+"=seq_get(rows,find_index(rows,fn(v)=>v.id==k),record(active:false,id:k,meta:record(code:-1,label:\"absent\"),price:0));",
      "fn warm(keys:ints,rows:"+items+")->int=sum(keys,fn(k)=>count(rows,fn(v)=>v.id==k));",
      "fn amount(keys:ints,rows:"+items+")->int=sum(keys,fn(k)=>let v=lookup(rows,k) in v.price);",
      "fn codes(keys:ints,rows:"+items+")->ints=map(keys,fn(k)=>let v=lookup(rows,k) in v.meta.code);",
      "fn selected(keys:ints,rows:"+items+")->ints=filter(keys,fn(k)=>let v=lookup(rows,k) in v.active);",
      "fn all_fields(keys:ints,rows:"+items+")->"+items+"=map(keys,fn(k)=>lookup(rows,k));",
      "fn branch(keys:ints,rows:"+items+")->int=sum(keys,fn(k)=>let v=lookup(rows,k) in v.active?v.meta.code:v.price);",
      "fn projected(keys:ints,rows:"+items+")->ints=map(keys,fn(k)=>let v=lookup(rows,k),r=record(a:v.meta,b:v.price) in r.a.code);",
      "fn pair(keys:ints,rows:"+items+")->int=sum(keys,fn(k)=>let a=lookup(rows,k),b=lookup(rows,k+1) in a.price+b.meta.code);",
      "fn report(keys:ints,rows:"+items+")=record(amount:amount(keys,rows),codes:codes(keys,rows),selected:selected(keys,rows),branch:branch(keys,rows),projected:projected(keys,rows),pair:pair(keys,rows));"
    ].join("\n");
  for(const schema of ["gs-code/native-v0",nativeGraphSchema]){
    const p=compileNative(source,{schema}),n=2048,base=10n**40n,
      keys=Array.from({length:n},(_,i)=>String(base+BigInt(i%64))),
      rows=Array.from({length:1024},(_,i)=>({active:i%2===0,id:String(base+BigInt(i)),meta:{code:String(i*7),label:"中文"+i},price:String(i*11)})),
      bindings={keys:"keys",rows:"rows"},req=[namedRequest("report",bindings)],whole=[namedRequest("all_fields",bindings)],
      d=createNativeRevisionDemand({resources:false,maxMemoBytes:16*1024*1024});
    function oracle(){
      const byKey=new Map();
      for(const v of rows)if(!byKey.has(v.id))byKey.set(v.id,v);
      const lookup=k=>byKey.get(k)??{active:false,id:k,meta:{code:"-1",label:"absent"},price:"0"},
        matched=keys.map(lookup),sum=f=>String(matched.reduce((s,v,i)=>s+f(v,i),0n));
      return {report:[{amount:sum(v=>BigInt(v.price)),codes:matched.map(v=>v.meta.code),
        selected:keys.filter((_,i)=>matched[i].active),branch:sum(v=>BigInt(v.active?v.meta.code:v.price)),
        projected:matched.map(v=>v.meta.code),pair:sum((v,i)=>BigInt(v.price)+BigInt(lookup(String(BigInt(keys[i])+1n)).meta.code))}],
        whole:[matched]};
    }
    const check=(r,which="report")=>assert.deepEqual(r.epochs[0].values.map(encodeNativeValue),oracle()[which]);
    try{
      const warm=d.run(p,[namedRequest("warm",bindings)],{initial:{keys,rows:{type:items,values:rows}}});
      let r=d.run(p,req,{baseSequenceRevision:warm.sequenceRevision});check(r);
      assert.equal(r.execution.keyedOuterDemands,6);
      assert.ok(r.execution.observedFieldReads>0);
      const all=d.run(p,whole,{baseSequenceRevision:r.sequenceRevision});check(all,"whole");
      function change(at,record){
        rows[at]=record;
        r=d.run(p,req,{baseSequenceRevision:r.sequenceRevision,deltas:[{rows:{length:rows.length,edits:[[at,1,[record]]]}}]});
        check(r);return r.execution;
      }
      const label=change(7,{...rows[7],meta:{...rows[7].meta,label:"new label"}});
      assert.equal(label.keyedOuterLookups,0);
      assert.equal(label.observedPatchedRows,0);
      assert.ok(label.observedFieldChecks>0);
      const wholeAfter=d.run(p,whole,{baseSequenceRevision:r.sequenceRevision});check(wholeAfter,"whole");
      assert.equal(wholeAfter.execution.observedPatchedRows,32);
      const price=change(7,{...rows[7],price:"9999"});
      // amount, branch, pair: only the matching 32 driver rows each.
      assert.equal(price.observedPatchedRows,96);
      const code=change(7,{...rows[7],meta:{...rows[7].meta,code:"777"}});
      // codes, projected and pair. The branch currently reads price,
      // not code. Changing the guard establishes the new dependency.
      assert.equal(code.observedPatchedRows,96);
      const switched=change(7,{...rows[7],active:true});
      assert.ok(switched.observedDynamicFieldOmissions>0);
      assert.equal(change(7,{...rows[7],price:"12345"}).observedPatchedRows,64);
      assert.equal(change(7,{...rows[7],meta:{...rows[7].meta,code:"888"}}).observedPatchedRows,128);
      change(7,{...rows[7],id:String(base+10000n)});
      change(7,{...rows[7],id:String(base+7n)});
      const modified=compileNative(source.replace("in v.price);","in v.meta.code);"),{schema});
      const next=d.run(modified,[namedRequest("amount",bindings)],{baseSequenceRevision:r.sequenceRevision});
      assert.equal(String(next.epochs[0].values[0]),String(oracle().report[0].codes.reduce((s,v)=>s+BigInt(v),0n)));
      check(d.run(p,req,{baseSequenceRevision:r.sequenceRevision}));
      d.resize(0);
      const small={keys:keys.slice(0,21),rows:{type:items,values:rows.slice(0,70)}};
      parity(runNativeSequenceDemand(p,req,{initial:small},{resources:false,maxMemoBytes:16*1024*1024}),
        runNativeSequenceDemand(p,req,{initial:small},{resources:false,maxMemoBytes:0}).epochs.map(e=>e.values));
    }finally{d.close();}
  }
});

test("dynamic field incidence follows actual conditional and short-circuit choices",()=>{
  const item="record(active:bool,id:int,left:int,right:int)",items="seq("+item+")",
    source=[
      "fn lookup(rows:"+items+",k:int)->"+item+"=seq_get(rows,find_index(rows,fn(v)=>v.id==k),record(active:false,id:k,left:0,right:0));",
      "fn warm(keys:ints,rows:"+items+")->int=sum(keys,fn(k)=>count(rows,fn(v)=>v.id==k));",
      "fn choice(rows:"+items+",k:int)->int=let v=lookup(rows,k) in v.active?v.left:v.right;",
      "fn sum_choice(keys:ints,rows:"+items+")->int=sum(keys,fn(k)=>choice(rows,k));",
      "fn map_choice(keys:ints,rows:"+items+")->ints=map(keys,fn(k)=>choice(rows,k));",
      "fn enabled(keys:ints,rows:"+items+")->ints=filter(keys,fn(k)=>let v=lookup(rows,k) in v.active&&v.left>0);",
      "fn report(keys:ints,rows:"+items+")=record(total:sum_choice(keys,rows),values:map_choice(keys,rows),enabled:enabled(keys,rows));"
    ].join("\n"),n=2048,keys=Array.from({length:n},(_,i)=>String(i%32)),
    initialRows=Array.from({length:1024},(_,i)=>({active:i%2===0,id:String(i),left:String(i+1),right:String(i*3)})),
    bindings={keys:"keys",rows:"rows"},req=[namedRequest("report",bindings)];
  for(const schema of ["gs-code/native-v0",nativeGraphSchema]){
    const p=compileNative(source,{schema}),rows=initialRows.slice(),
      d=createNativeRevisionDemand({resources:false,maxMemoBytes:8*1024*1024});
    function oracle(){
      const matched=keys.map(k=>rows[Number(k)]),
        values=matched.map(v=>BigInt(v.active?v.left:v.right));
      return [{total:String(values.reduce((a,b)=>a+b,0n)),values:values.map(String),
        enabled:keys.filter((_,i)=>matched[i].active&&BigInt(matched[i].left)>0n)}];
    }
    const check=r=>assert.deepEqual(r.epochs[0].values.map(encodeNativeValue),oracle());
    try{
      const warm=d.run(p,[namedRequest("warm",bindings)],{initial:{keys,rows:{type:items,values:rows}}});
      let r=d.run(p,req,{baseSequenceRevision:warm.sequenceRevision});check(r);
      assert.equal(r.execution.keyedOuterDemands,3);
      assert.ok(r.execution.observedDynamicFieldOmissions>0);
      assert.ok(r.execution.observedFieldFactHits>0);
      function change(patch){
        rows[7]={...rows[7],...patch};
        r=d.run(p,req,{baseSequenceRevision:r.sequenceRevision,deltas:[{rows:{length:rows.length,edits:[[7,1,[rows[7]]]]}}]});
        check(r);return r.execution;
      }
      assert.equal(change({left:"777"}).keyedOuterLookups,0);
      assert.equal(change({right:"333"}).observedPatchedRows,128);
      assert.equal(change({active:true}).observedPatchedRows,192);
      assert.equal(change({right:"999"}).keyedOuterLookups,0);
      assert.equal(change({left:"-1"}).observedPatchedRows,192);
      assert.equal(change({active:false}).observedPatchedRows,192);
      assert.equal(change({left:"555"}).keyedOuterLookups,0);
      const small={keys:keys.slice(0,40),rows:{type:items,values:rows.slice(0,64)}};
      parity(runNativeSequenceDemand(p,req,{initial:small},{resources:false,maxMemoBytes:8*1024*1024}),
        runNativeSequenceDemand(p,req,{initial:small},{resources:false,maxMemoBytes:0}).epochs.map(e=>e.values));
    }finally{d.close();}
  }
});

test("field demand follows admitted equality queries across multi-hop record captures",()=>{
  const item="record(id:int,price:int,tier:int)",rate="record(fee:int,note:text,tier:int)",
    it="seq("+item+")",rt="seq("+rate+")",source=[
      "fn item_for(rows:"+it+",k:int)->"+item+"=seq_get(rows,find_index(rows,fn(v)=>v.id==k),record(id:k,price:0,tier:-1));",
      "fn rate_for(rates:"+rt+",item:"+item+")->"+rate+"=seq_get(rates,find_index(rates,fn(v)=>v.tier==item.tier),record(fee:0,note:\"missing\",tier:item.tier));",
      "fn warm(keys:ints,rows:"+it+",rates:"+rt+")->int=sum(keys,fn(k)=>count(rows,fn(v)=>v.id==k)+count(rates,fn(v)=>v.tier==k));",
      "fn fee_only(keys:ints,rows:"+it+",rates:"+rt+")->int=sum(keys,fn(k)=>let p=item_for(rows,k),r=rate_for(rates,p) in r.fee);"
    ].join("\n"),p=graph(source),n=2048,
    keys=Array.from({length:n},(_,i)=>String(i%64)),
    rows=Array.from({length:1024},(_,i)=>({id:String(i),price:String(i*10),tier:String(i%64)})),
    rates=Array.from({length:1024},(_,i)=>({fee:String(i*7),note:"rate"+i,tier:String(i)})),
    bindings={keys:"keys",rows:"rows",rates:"rates"},req=[namedRequest("fee_only",bindings)],
    d=createNativeRevisionDemand({resources:false,maxMemoBytes:16*1024*1024});
  const oracle=()=>keys.reduce((sum,k)=>sum+BigInt(rates.find(v=>v.tier===rows.find(r=>r.id===k)?.tier)?.fee??0),0n);
  try{
    const warm=d.run(p,[namedRequest("warm",bindings)],{initial:{keys,rows:{type:it,values:rows},rates:{type:rt,values:rates}}});
    let r=d.run(p,req,{baseSequenceRevision:warm.sequenceRevision});
    assert.equal(r.epochs[0].values[0],oracle());
    assert.equal(r.execution.keyedOuterDemands,1);
    function change(name,at,value){
      const values=name==="rows"?rows:rates;values[at]=value;
      r=d.run(p,req,{baseSequenceRevision:r.sequenceRevision,deltas:[{[name]:{length:values.length,edits:[[at,1,[value]]]}}]});
      assert.equal(r.epochs[0].values[0],oracle());return r.execution;
    }
    assert.equal(change("rows",7,{...rows[7],price:"99999"}).keyedOuterLookups,0);
    assert.equal(change("rates",7,{...rates[7],note:"irrelevant"}).keyedOuterLookups,0);
    const moved=change("rows",7,{...rows[7],tier:"31"});
    assert.equal(moved.observedPatchedRows,32);
    assert.equal(moved.keyedOuterLookups,64);
    assert.equal(change("rates",7,{...rates[7],fee:"999"}).keyedOuterLookups,0);
    const fee=change("rates",31,{...rates[31],fee:"777"});
    assert.equal(fee.observedPatchedRows,64);
    assert.equal(fee.keyedOuterLookups,128);
  }finally{d.close();}
});

test("typed direct reads preserve exact missing values and record equality across repairs",()=>{
  const item="record(active:bool,id:int,tag:text)",items="seq("+item+")",
    p=graph("fn rows(keys:ints,items:"+items+")->"+items+"=map(keys,fn(k)=>seq_get(items,k,record(active:false,id:k,tag:\"missing\"))); "+
      "fn total(keys:ints,items:"+items+")->int=sum(keys,fn(k)=>let v=seq_get(items,k,record(active:false,id:k,tag:\"missing\")) in v.active?v.id:0); "+
      "fn report(keys:ints,items:"+items+")=record(rows:rows(keys,items),total:total(keys,items));"),
    n=2048,state={keys:Array.from({length:n},(_,i)=>String(i%512-1)),
      items:Array.from({length:510},(_,i)=>({active:i%2===0,id:String(i),tag:i%3===0?"中文":"abc"}))},
    req=[namedRequest("report",{keys:"keys",items:"items"})],
    d=createNativeRevisionDemand({resources:false,maxMemoBytes:8*1024*1024});
  function oracle(){
    const rows=state.keys.map(k=>state.items[Number(k)]??{active:false,id:k,tag:"missing"});
    return [{rows,total:String(rows.reduce((sum,v)=>sum+(v.active?BigInt(v.id):0n),0n))}];
  }
  try{
    let r=d.run(p,req,{initial:{keys:state.keys,items:{type:items,values:state.items}}});
    assert.deepEqual(r.epochs[0].values.map(encodeNativeValue),oracle());
    function update(at,remove,insert){
      const patch={length:state.items.length,edits:[[at,remove,insert]]};
      state.items.splice(at,remove,...insert);
      r=d.run(p,req,{baseSequenceRevision:r.sequenceRevision,deltas:[{items:patch}]});
      assert.deepEqual(r.epochs[0].values.map(encodeNativeValue),oracle());
      return r.execution;
    }
    const appeared=update(510,0,[{active:true,id:"999",tag:"😀"}]);
    assert.equal(appeared.observedPatchedRows,8);
    const changed=update(31,1,[{...state.items[31],tag:"changed"}]);
    // Only the escaping record projection observes tag. The additive
    // consumer observes the exact active/id product.
    assert.equal(changed.observedPatchedRows,4);
    assert.ok(changed.observedFieldChecks>0);
    update(510,1,[]);
    update(0,0,[{active:true,id:"-1",tag:"shift"}]);
    update(0,1,[]);
  }finally{d.close();}
});

test("typed composite keys use canonical field paths and preserve exact text and large integers",()=>{
  const type="record(active:bool,id:int,tag:text)",seq="seq("+type+")",
    p=graph([
      "fn locate(rows:"+seq+",k:"+type+")->int=find_index(rows,fn(v)=>v==k);",
      "fn hits(rows:"+seq+",k:"+type+")->int=count(rows,fn(v)=>record(tag:v.tag,active:v.active,id:v.id)==k);",
      "fn matched(rows:"+seq+",keys:"+seq+")=record(pos:map(keys,fn(k)=>locate(rows,k)),counts:map(keys,fn(k)=>hits(rows,k)));",
      "fn partial(k:int)->int requires k>=0=k;",
      "fn rejected(rows:ints,keys:ints)->ints=map(keys,fn(k)=>find_index(rows,fn(v)=>partial(v)==k));"
    ].join("\n")),base=10n**60n,n=4096,
    make=i=>({id:String(base+BigInt(i%13)),tag:["a","中文","\u0000","😀"][i%4],active:i%3===0}),
    rows=Array.from({length:n},(_,i)=>make(i)),
    keys=Array.from({length:36},(_,i)=>make(i*17)),
    state={rows:{type:seq,values:rows},keys:{type:seq,values:keys}},
    req=[namedRequest("matched",{rows:"rows",keys:"keys"})],
    d=createNativeRevisionDemand({resources:false,maxMemoBytes:8*1024*1024});
  keys.push({id:String(base+999n),tag:"none",active:false});
  const equal=(a,b)=>a.id===b.id&&a.tag===b.tag&&a.active===b.active;
  const oracle=()=>[{pos:keys.map(k=>BigInt(rows.findIndex(v=>equal(v,k)))),counts:keys.map(k=>BigInt(rows.filter(v=>equal(v,k)).length))}];
  try{
    let r=d.run(p,req,{initial:state});
    assert.deepEqual(r.epochs[0].values.map(encodeNativeValue),oracle().map(encodeNativeValue));
    assert.equal(r.execution.keyedFoldIndexBuilds,1);
    assert.equal(r.execution.keyedFoldLoadedCells,n);
    const edit={rows:{length:n,edits:[[77,1,[keys.at(-1)]]]}};
    rows[77]=keys.at(-1);
    r=d.run(p,req,{baseSequenceRevision:r.sequenceRevision,deltas:[edit]});
    assert.deepEqual(r.epochs[0].values.map(encodeNativeValue),oracle().map(encodeNativeValue));
    assert.equal(r.execution.keyedFoldIndexUpdates,1);
    assert.ok(r.execution.keyedFoldLoadedCells<=128);
    assert.throws(()=>runNativeSequenceDemand(p,[namedRequest("rejected",{rows:"rows",keys:"keys"})],
      {initial:{rows:["1","-1"],keys:["2","3","4","5"]}},{resources:false,maxMemoBytes:8*1024*1024}),/precondition/);
  }finally{d.close();}
});

test("data-defined filters repair only dependent decisions and preserve unchanged output ancestors",()=>{
  const source=[
    "fn visible(k:int,table:ints)->bool=ints_get(table,k,0)>0;",
    "fn selected(keys:ints,table:ints)->ints=filter(keys,fn(v)=>visible(v,table));",
    "fn stats(keys:ints,table:ints)=record(n:ints_len(selected(keys,table)),total:sum(selected(keys,table),fn(v)=>v),first:find_index(selected(keys,table),fn(v)=>v==77));",
    "fn read_selected(keys:ints,table:ints,probe:ints)->int=let chosen=selected(keys,table) in sum(probe,fn(v)=>ints_get(chosen,v,-100));"
  ].join("\n");
  for(const schema of ["gs-code/native-v0",nativeGraphSchema]){
    const p=compileNative(source,{schema}),n=8192,keys=Array.from({length:n},(_,i)=>String((i*17)%1024)),
      table=Array.from({length:1024},(_,i)=>String(i%7-3)),probe=["0","5","77","-1","4000"],
      requests=[namedRequest("stats",{keys:"keys",table:"table"}),namedRequest("selected",{keys:"keys",table:"table"})],
      d=createNativeRevisionDemand({resources:false,maxMemoBytes:8*1024*1024});
    const state={keys,table,probe};
    const oracle=(reverse=false)=>{
      const selected=state.keys.map(BigInt).filter(v=>{
        const value=BigInt(state.table[Number(v)]??0);return reverse?value<0n:value>0n;
      });
      return [{n:BigInt(selected.length),total:selected.reduce((a,v)=>a+v,0n),first:BigInt(selected.findIndex(v=>v===77n))},selected];
    };
    function check(r,expected=oracle()){
      assert.deepEqual(r.epochs[0].values.map(encodeNativeValue),expected.map(encodeNativeValue));
    }
    try{
      let r=d.run(p,requests,{initial:state});check(r);
      assert.equal(r.execution.observedFilterDemands,1);
      assert.equal(r.execution.observedStepEvaluations,n);
      for(const [value,unchanged] of [["9",false],["11",true],["-11",false],["-7",true]]){
        const patch={table:{length:table.length,edits:[[77,1,[value]]]}};
        state.table=applyNativeSequenceDelta(state.table,patch.table);
        r=d.run(p,requests,{baseSequenceRevision:r.sequenceRevision,deltas:[patch]});check(r);
        assert.equal(r.execution.observedStepEvaluations,8);
        assert.equal(r.execution.observedPatchedRows,8);
        assert.equal(r.execution.observedPhysicalReads,8);
        if(unchanged){
          assert.equal(r.execution.observedFilterUnchangedBlocks,8);
          assert.equal(r.execution.orderedEvaluatedElements,0);
        }
      }
      const reordered=d.run(p,[...requests].reverse(),{baseSequenceRevision:r.sequenceRevision});
      check(reordered,oracle().reverse());
      assert.equal(reordered.execution.observedStepEvaluations,0);
      const changed=compileNative(source.replace("table,k,0)>0","table,k,0)<0"),{schema});
      check(d.run(changed,requests,{baseSequenceRevision:r.sequenceRevision}),oracle(true));
      check(d.run(p,requests,{baseSequenceRevision:r.sequenceRevision}));
      const probes=[namedRequest("read_selected",{keys:"keys",table:"table",probe:"probe"})],
        probeOracle=()=>probe.reduce((sum,k)=>sum+(oracle()[1][Number(k)]??-100n),0n);
      assert.equal(d.run(p,probes,{baseSequenceRevision:r.sequenceRevision}).epochs[0].values[0],probeOracle());
      const edit={table:{length:table.length,edits:[[0,1,["99"]]]}};
      state.table=applyNativeSequenceDelta(state.table,edit.table);
      r=d.run(p,requests,{baseSequenceRevision:r.sequenceRevision,deltas:[edit]});check(r);
      assert.equal(d.run(p,probes,{baseSequenceRevision:r.sequenceRevision}).epochs[0].values[0],probeOracle());
      const small={keys:state.keys.slice(0,33),table:state.table,probe};
      parity(runNativeSequenceDemand(p,requests,{initial:small},{resources:false,maxMemoBytes:8*1024*1024}),
        runNativeSequenceDemand(p,requests,{initial:small},{resources:false,maxMemoBytes:0}).epochs.map(e=>e.values));
    }finally{d.close();}
  }
});

test("observed filter repairs follow changing two-hop references, lazy branches and missing coordinates",()=>{
  const p=graph([
    "fn selected(keys:ints,links:ints,values:ints)->ints=filter(keys,fn(v)=>v>=0&&ints_get(values,ints_get(links,v,-1),0)>0);",
    "fn total(keys:ints,links:ints,values:ints)->int=sum(selected(keys,links,values),fn(v)=>v);",
    "fn count_ok(keys:ints,links:ints,values:ints)->int=ints_len(selected(keys,links,values));",
    "fn checked(k:int)->int requires k>=0=k;",
    "fn partial(keys:ints,values:ints)->ints=filter(keys,fn(v)=>ints_get(values,checked(v),0)>0);"
  ].join("\n")),n=4096,
    state={keys:Array.from({length:n},(_,i)=>String(i%256-1)),
      links:Array.from({length:255},(_,i)=>String(i*2)),values:Array.from({length:510},(_,i)=>String(i%3-1))},
    requests=["total","count_ok","selected"].map(name=>namedRequest(name,{keys:"keys",links:"links",values:"values"})),
    d=createNativeRevisionDemand({resources:false,maxMemoBytes:8*1024*1024});
  function oracle(){
    const s=state.keys.map(BigInt).filter(v=>v>=0n&&BigInt(state.values[Number(state.links[Number(v)]??-1)]??0)>0n);
    return [s.reduce((a,v)=>a+v,0n),BigInt(s.length),s];
  }
  function check(r){assert.deepEqual(r.epochs[0].values.map(encodeNativeValue),oracle().map(encodeNativeValue));}
  try{
    let r=d.run(p,requests,{initial:state});check(r);
    const update=(name,edits)=>{
      const patch={length:state[name].length,edits};
      state[name]=applyNativeSequenceDelta(state[name],patch);
      r=d.run(p,requests,{baseSequenceRevision:r.sequenceRevision,deltas:[{[name]:patch}]});check(r);
      return r.execution;
    };
    // Odd coordinates are not read by any currently admitted row.
    assert.equal(update("values",[[17,1,["9"]]]).observedStepEvaluations,0);
    assert.equal(update("links",[[8,1,["17"]]]).observedPatchedRows,16);
    assert.equal(update("values",[[16,1,["99"]]]).observedStepEvaluations,0);
    assert.equal(update("values",[[17,1,["-9"]]]).observedPatchedRows,16);
    // The exact absent read becomes present, then shifts again.
    assert.equal(update("links",[[9,1,["510"]]]).observedPatchedRows,16);
    assert.equal(update("values",[[510,0,["7"]]]).observedPatchedRows,16);
    update("keys",[[0,0,["9","-7"]]]);
    update("keys",[[0,2,[]]]);
    // A partial predicate is never admitted as a total observation.
    assert.throws(()=>runNativeSequenceDemand(p,[namedRequest("partial",{keys:"keys",values:"values"})],
      {initial:{keys:["1","-1"],values:["0","1"]}},{resources:false,maxMemoBytes:8*1024*1024}),/precondition/);
  }finally{d.close();}
});

test("observed projections carry data-defined dependencies through derived captures and driver roots",()=>{
  const p=graph([
    "fn gather(x:int,i:int,t:ints)->int=ints_get(t,x,-1);",
    "fn lookup(s:ints,t:ints)->ints=map_ints(gather,s,t);",
    "fn step(a:int,v:int,i:int,t:ints)->int=a+ints_get(t,v,0)*i;",
    "fn f(s:ints,t:ints,u:ints)->int=fold(step,lookup(s,t),7,u);",
    "fn g(s:ints,t:ints,u:ints)->int=fold(step,s,11,lookup(t,u));"
  ].join("\n")),n=8192,s=Array.from({length:n},(_,i)=>String(i%1024)),
    t=Array.from({length:n},(_,i)=>String(i%2048)),u=Array.from({length:n},(_,i)=>String(i%19-9)),
    state={s,t,u},req=["f","g"].map(fn=>namedRequest(fn,{s:"s",t:"t",u:"u"})),
    resources=createNativeResourcePool({maxBytes:24*1024*1024}),
    demand=createNativeRevisionDemand({resources,maxMemoBytes:20*1024*1024,observedPull:false});
  const get=(a,x,f)=>BigInt(a[Number(x)]??f);
  function check(r){
    const derived=t.map(v=>get(u,v,-1n)),expected=[
      s.reduce((a,v,i)=>a+get(u,get(t,v,-1n),0n)*BigInt(i),7n),
      s.reduce((a,v,i)=>a+get(derived,v,0n)*BigInt(i),11n)];
    assert.deepEqual(r.epochs[0].values,expected);
    assert.ok(r.execution.retainedBytes<=20*1024*1024);return r.epochs[0].execution;
  }
  function edit(r,name,i,value){
    state[name][i]=value;return demand.run(p,req,{baseSequenceRevision:r.sequenceRevision,
      deltas:[{[name]:{length:n,edits:[[i,1,[value]]]}}]});
  }
  try{
    let r=demand.run(p,req,{initial:state}),e=check(r);
    assert.equal(e.observedProjectionDemands,2);assert.equal(e.observedFoldDemands,2);
    r=edit(r,"u",5000,"99");assert.equal(check(r).observedStepEvaluations,0);
    r=edit(r,"u",17,"99");e=check(r);
    assert.equal(e.observedStepEvaluations,20);assert.equal(e.observedPatchedRows,20);
    // An input-only revision with identical projected storage must not
    // introduce a new derived token or force every observed point to be
    // checked when the next revision actually changes a projection.
    assert.equal(e.observedPointChecks,2);
    assert.ok(e.observedProofValidationHits>=18);
    r=edit(r,"t",17,"77");assert.ok(check(r).observedStepEvaluations<n);
    r=edit(r,"s",7,"21");check(r);
    r=edit(r,"u",77,"19");check(r);
    const changed=graph([
      "fn gather(x:int,i:int,t:ints)->int=ints_get(t,x,-1)+1;",
      "fn lookup(s:ints,t:ints)->ints=map_ints(gather,s,t);",
      "fn step(a:int,v:int,i:int,t:ints)->int=a+ints_get(t,v,0)*i;",
      "fn f(s:ints,t:ints,u:ints)->int=fold(step,lookup(s,t),7,u);",
      "fn g(s:ints,t:ints,u:ints)->int=fold(step,s,11,lookup(t,u));"
    ].join("\n"));
    r=demand.run(changed,req,{baseSequenceRevision:r.sequenceRevision});
    const derived=t.map(v=>get(u,v,-1n)+1n);
    assert.deepEqual(r.epochs[0].values,[
      s.reduce((a,v,i)=>a+get(u,get(t,v,-1n)+1n,0n)*BigInt(i),7n),
      s.reduce((a,v,i)=>a+get(derived,v,0n)*BigInt(i),11n)]);
  }finally{demand.close();}
  assert.equal(resources.stats().estimatedBytes,0);
});

test("sealed observation columns preserve arbitrary integer widths, absence and sparse or dense row incidence",async()=>{
  const {packNativeObservation,packNativeObservationRows,unpackNativeObservationRows,
    nativePackedObservationEntries,nativePackedObservationInfo,nativePackedObservationIntersects,
    mergeNativePackedObservation,repairNativePackedObservation,equalNativeObservationPayload,
    stripNativeObservationIncidence,validNativePackedObservation}=await import("../src/native-read-observation.mjs");
  const cases=[
    [0n,255n,128n,undefined],[-128n,127n,-1n,undefined],
    [0n,65535n,65536n,undefined],[-2147483648n,2147483647n,0n,undefined],
    [0n,(1n<<64n)-1n,1n<<63n,undefined],
    [-(1n<<100n),-(1n<<100n)+17n,-(1n<<100n)+255n,undefined],
    [-(1n<<180n),1n<<192n,3n,undefined],[undefined,undefined],[7n,7n,7n]
  ];
  for(const values of cases){
    const packed=packNativeObservationRows(values);
    assert.deepEqual(unpackNativeObservationRows(packed),values);
    assert.ok(equalNativeObservationPayload(packed,packNativeObservationRows(values)));
    for(const dense of [false,true]){
      const points=new Map(values.map((v,i)=>[i*8191,v])),
        masks=new Map(values.map((_,i)=>[i*8191,dense?((1n<<256n)-1n)^(1n<<BigInt(i)):1n<<BigInt(255-i)])),
        reads={whole:false,length:4294967295,points},
        payload=packNativeObservation(reads,masks,1n<<255n,256),
        entries=[...points].map(([i,v])=>[i,v,masks.get(i)]);
      assert.deepEqual([...nativePackedObservationEntries(payload)],entries);
      assert.deepEqual([...nativePackedObservationEntries(payload,[[8191,8192]])],entries.slice(1,2));
      assert.equal(nativePackedObservationInfo(payload).lengthUses,1n<<255n);
      assert.ok(equalNativeObservationPayload(payload,packNativeObservation({...reads,points:new Map([...points].reverse())},masks,1n<<255n,256)));
      assert.equal(nativePackedObservationIntersects(payload,[[1,8191]]),false);
      assert.equal(nativePackedObservationIntersects(mergeNativePackedObservation(payload,payload),[[8191,8192]]),true);
      const stripped=stripNativeObservationIncidence(payload);
      assert.deepEqual([...nativePackedObservationEntries(stripped)],entries.map(([i,v])=>[i,v,0n]));
      assert.equal(nativePackedObservationInfo(stripped).incidence,false);
    }
  }
  const old=packNativeObservation({whole:false,points:new Map([[1,5n],[3,undefined],[8,9n]])},
    new Map([[1,1n],[3,3n],[8,4n]]),0n,3),
    next=repairNativePackedObservation(old,1n,{whole:false,points:new Map([[2,7n],[3,11n]])},
      new Map([[2,1n],[3,1n]]),0n,3);
  assert.deepEqual([...nativePackedObservationEntries(next)],[[2,7n,1n],[3,11n,3n],[8,9n,4n]]);
  const array=Object.freeze([0n,0n,7n,11n,0n,0n,0n,0n,9n]);
  assert.equal(validNativePackedObservation(next,array),true);
  assert.equal(validNativePackedObservation(old,array),false);
});

test("unchanged packed parent coverage is reused exactly while changed geometry replaces it",async()=>{
  const {packNativeObservation,repairNativePackedObservation,mergeNativePackedObservation,
    nativePackedObservationIntersects,equalNativeObservationPayload}=await import("../src/native-read-observation.mjs");
  const points=Array.from({length:128},(_,i)=>[i,BigInt(i)]),
    a=packNativeObservation({whole:false,length:256,points:new Map(points)},new Map(points.map(([i])=>[i,1n<<BigInt(i)])),1n,128),
    b=packNativeObservation({whole:false,points:new Map([[130,7n],[170,9n]])}),
    old=mergeNativePackedObservation(a,b),
    next=repairNativePackedObservation(a,1n<<17n,{whole:false,points:new Map([[17,999n]])},new Map([[17,1n<<17n]]),0n,128);
  assert.equal(mergeNativePackedObservation(next,b,128,old),old);
  const moved=repairNativePackedObservation(next,1n<<17n,{whole:false,points:new Map([[129,-111n]])},new Map([[129,1n<<17n]]),0n,128),
    changed=mergeNativePackedObservation(moved,b,128,old);
  assert.notEqual(changed,old);
  assert.equal(nativePackedObservationIntersects(changed,[[17,18]]),false);
  assert.equal(nativePackedObservationIntersects(changed,[[129,130]]),true);
  assert.ok(equalNativeObservationPayload(changed,mergeNativePackedObservation(moved,b)));
  // Compaction and arbitrary nonconsecutive coordinates keep the
  // canonical coverage, including gaps and independently changed keys.
  const sparse=packNativeObservation({whole:false,points:new Map(Array.from({length:256},(_,i)=>[i*3,BigInt(i)]))});
  const compact=mergeNativePackedObservation(sparse,b,16);
  assert.equal(mergeNativePackedObservation(sparse,b,16,compact),compact);
  assert.ok(nativePackedObservationIntersects(compact,[[765,766]]));
  const keyed=packNativeObservation({keyed:true,whole:false,points:new Map([["a",1n],["b",2n]])}),
    other=packNativeObservation({keyed:true,whole:false,points:new Map([["c",3n]])}),
    keyCoverage=mergeNativePackedObservation(keyed,other);
  const changedKeyed=packNativeObservation({keyed:true,whole:false,points:new Map([["a",11n],["b",22n]])});
  assert.equal(mergeNativePackedObservation(changedKeyed,other,128,keyCoverage),keyCoverage);
  const changedKeys=packNativeObservation({keyed:true,whole:false,points:new Map([["a",11n],["d",22n]])});
  const keyNext=mergeNativePackedObservation(changedKeys,other,128,keyCoverage);
  assert.notEqual(keyNext,keyCoverage);
  assert.equal(nativePackedObservationIntersects(keyNext,["b"]),false);
  assert.equal(nativePackedObservationIntersects(keyNext,["d"]),true);
});

test("revision proof sharing keeps equal relations from independently edited sources distinct",()=>{
  const p=graph("fn step(a:int,v:int,i:int,t:ints)->int=a+ints_get(t,v,0)*i; "+
    "fn sum(s:ints,t:ints)->int=fold(step,s,7,t);"),n=8192,
    initial={s:Array.from({length:n},(_,i)=>String(i%1024)),
      t:Array.from({length:n},(_,i)=>String(i%19-9))};
  initial.u=initial.t.slice();
  const req=[namedRequest("sum",{s:"s",t:"t"}),namedRequest("sum",{s:"s",t:"u"})];
  for(const enabled of [false,true]){
    const s=initial.s.slice(),t=initial.t.slice(),u=initial.u.slice(),
      resources=createNativeResourcePool({maxBytes:16*1024*1024}),
      d=createNativeRevisionDemand({resources,maxMemoBytes:12*1024*1024,
        observedProofReuse:enabled,observedPull:false}),
      expected=()=>[t,u].map(xs=>s.reduce((a,v,i)=>a+BigInt(xs[Number(v)])*BigInt(i),7n));
    try{
      let r=d.run(p,req,{initial:{s,t,u}});
      assert.deepEqual(r.epochs[0].values,expected());
      t[17]="999";u[17]="-111";
      r=d.run(p,req,{baseSequenceRevision:r.sequenceRevision,deltas:[{t:{length:n,edits:[[17,1,[t[17]]]]},u:{length:n,edits:[[17,1,[u[17]]]]}}]});
      assert.deepEqual(r.epochs[0].values,expected());
      assert.equal(r.execution.observedPatchedRows,16);
      assert.equal(r.execution.observedPointChecks,enabled?2:16);
      if(enabled){
        assert.ok(r.execution.observedProofValidationHits>=14);
        assert.ok(r.execution.observedProofCoverageReuses>0);
      }
      t[17]="-111";
      r=d.run(p,req.slice().reverse(),{baseSequenceRevision:r.sequenceRevision,deltas:[{t:{length:n,edits:[[17,1,[t[17]]]]}}]});
      assert.deepEqual(r.epochs[0].values,expected().reverse());
      assert.equal(r.execution.observedPatchedRows,8);
      assert.equal(r.execution.observedPointChecks,enabled?1:8);
      assert.equal(resources.stats().pinnedBytes,0);
    }finally{d.close();}
    assert.equal(resources.stats().estimatedBytes,0);
  }
});

test("shared packed evidence respects a tight budget while retaining exact repeated row repairs",()=>{
  const p=graph("fn step(a:int,v:int,i:int,t:ints)->int=a+ints_get(t,v,0)*i; "+
    "fn sum(s:ints,t:ints)->int=fold(step,s,7,t);"),n=16384,
    s=Array.from({length:n},(_,i)=>String(i%1024)),
    t=Array.from({length:n},(_,i)=>String(i%19-9)),budget=1024*1024,
    resources=createNativeResourcePool({maxBytes:2*budget}),
    demand=createNativeRevisionDemand({resources,maxMemoBytes:budget}),
    req=[namedRequest("sum",{s:"s",t:"t"})];
  const expected=()=>s.reduce((a,v,i)=>a+BigInt(t[Number(v)]??0)*BigInt(i),7n);
  const check=r=>{assert.equal(r.epochs[0].values[0],expected());assert.ok(r.execution.retainedBytes<=budget);return r;};
  try{
    let r=check(demand.run(p,req,{initial:{s,t}}));
    assert.ok(r.execution.sharedEvidenceHits>0);assert.ok(r.execution.sharedEvidenceBytes>0);
    t[17]="99";
    r=check(demand.run(p,req,{baseSequenceRevision:r.sequenceRevision,deltas:[{t:{length:n,edits:[[17,1,["99"]]]}}]}));
    assert.equal(r.epochs[0].execution.observedStepEvaluations,n/1024);
    assert.equal(r.epochs[0].execution.observedPointChecks,1);
    assert.ok(r.epochs[0].execution.observedProofValidationHits>=n/1024-1);
    t[n-1]="71";
    r=check(demand.run(p,req,{baseSequenceRevision:r.sequenceRevision,deltas:[{t:{length:n,edits:[[n-1,1,["71"]]]}}]}));
    assert.equal(r.epochs[0].execution.observedStepEvaluations,0);
    demand.resize(96*1024);
    t[17]="-93";
    r=check(demand.run(p,req,{baseSequenceRevision:r.sequenceRevision,deltas:[{t:{length:n,edits:[[17,1,["-93"]]]}}]}));
    assert.ok(r.execution.retainedBytes<=96*1024);
    demand.resize(0);
    r=check(demand.run(p,req,{baseSequenceRevision:r.sequenceRevision}));
    assert.equal(r.execution.retainedBytes,0);assert.equal(r.execution.sharedEvidenceBytes??0,0);
    demand.resize(budget);
    r=check(demand.run(p,req,{baseSequenceRevision:r.sequenceRevision}));
    assert.ok(r.execution.sharedEvidenceNodes>0);
  }finally{demand.close();}
  assert.equal(resources.stats().estimatedBytes,0);
});

test("prepared observed scalar plans preserve strict reads, lazy branches and arbitrary integer values",async()=>{
  const {compileNativeObservedTerm}=await import("../src/native-read-observation.mjs");
  const {nativeArguments,evaluateNative}=await import("../src/native-language.mjs");
  const p=graph([
    "fn f(v:int,i:int,t:ints,u:ints,k:int)->int=(v<0 || i<0)?ints_get(t,v,ints_get(u,i,7)):(v==0 && k!=0?ints_len(t):-(ints_get(t,ints_get(u,v,-1),k)*k)+v-i);"
  ].join("\n")),fn=p.functions[0],run=compileNativeObservedTerm(fn.body,fn.parameters);
  assert.equal(typeof run,"function");
  const wide=1n<<210n,values=[-wide,-7n,-1n,0n,1n,3n,5n,wide],t=[wide,0n,-wide,17n],u=[3n,2n,-1n,wide],
    functions=new Map(p.functions.map(f=>[f.name,f]));
  for(const v of values)for(const i of [-1n,0n,3n,wide])for(const k of [0n,-7n,wide]){
    const env=nativeArguments(fn,{v,i,t,u,k}),read=[],ordinary=[];
    const expected=evaluateNative(fn.body,env,functions,{observe(op,args){
      if(op==="ints_get")ordinary.push(["point",args[0],Number(args[1]),args[0][Number(args[1])]]);
      else if(op==="ints_len")ordinary.push(["length",args[0],args[0].length]);
    }});
    const actual=run([...env.values()],{
      point:(s,i,v)=>read.push(["point",s,i,v]),
      length:(s,n)=>read.push(["length",s,n])
    });
    assert.equal(actual,expected);
    assert.deepEqual(read,ordinary);
    assert.equal(run([...env.values()]),expected);
  }
});

test("resident prepared plans and one-shot direct execution select evidence only for a useful owner",()=>{
  const p=graph([
    "fn gather(x:int,i:int,t:ints)->int=ints_get(t,x,-1);",
    "fn lookup(s:ints,t:ints)->ints=map_ints(gather,s,t);",
    "fn step(a:int,v:int,i:int,t:ints)->int=a+ints_get(t,v,0)*i;",
    "fn direct(s:ints,t:ints)->int=fold(step,s,7,t);",
    "fn chain(s:ints,t:ints,u:ints)->int=fold(step,s,11,lookup(t,u));"
  ].join("\n")),n=4096,
    s=Array.from({length:n},(_,i)=>String(i%512)),
    t=Array.from({length:n},(_,i)=>String(i%1024)),
    u=Array.from({length:n},(_,i)=>String(i%19-9)),
    initial={s,t,u},req=[namedRequest("chain",{s:"s",t:"t",u:"u"})],
    reference=()=>s.reduce((a,v,i)=>a+BigInt(u[Number(t[Number(v)])]??0)*BigInt(i),11n);
  const options={resources:false,maxMemoBytes:4*1024*1024,observedPull:false};
  const direct=runNativeSequenceDemand(p,req,{initial},options),e=direct.epochs[0].execution;
  assert.equal(direct.epochs[0].values[0],reference());
  assert.equal(e.observedDirectDemands,2);assert.equal(e.observedDirectRows,2*n);
  assert.equal(e.observedPackedPoints,0);assert.equal(direct.execution.sharedEvidenceBytes??0,0);
  const previous=runNativeSequenceDemand(p,req,{initial},{...options,observedScalarPlans:false});
  assert.deepEqual(previous.epochs[0].values,direct.epochs[0].values);
  assert.equal(previous.epochs[0].execution.observedStepEvaluations,2*n);
  const demand=createNativeRevisionDemand(options);
  try{
    let r=demand.run(p,req,{initial});
    assert.equal(r.epochs[0].values[0],reference());
    assert.equal(r.epochs[0].execution.observedScalarPlanRows,2*n);
    assert.equal(r.epochs[0].execution.observedPhysicalReads,2*n);
    assert.ok(r.execution.sharedEvidenceBytes>0);
    u[17]="99";
    r=demand.run(p,req,{baseSequenceRevision:r.sequenceRevision,deltas:[{u:{length:n,edits:[[17,1,["99"]]]}}]});
    assert.equal(r.epochs[0].values[0],reference());
    assert.equal(r.epochs[0].execution.observedScalarPlanRows,12);
    assert.equal(r.epochs[0].execution.observedPhysicalReads,12);
    demand.resize(0);
    r=demand.run(p,req,{baseSequenceRevision:r.sequenceRevision});
    assert.equal(r.epochs[0].values[0],reference());
    assert.equal(r.epochs[0].execution.observedDirectRows,2*n);
    assert.equal(r.execution.retainedBytes,0);
  }finally{demand.close();}
});

test("request-local immutable cursors read exact values across leaf boundaries and revisions",async()=>{
  const {createNativeSequenceReader,persistentNativeSequence,nativeSequenceAt,nativeSequenceSplice,lazyNativeSequence}
    =await import("../src/native-persistent-sequence.mjs");
  const raw=Array.from({length:4167},(_,i)=>i%73===0?1n<<190n:BigInt(i-1000));
  const base=persistentNativeSequence(raw),
    next=nativeSequenceSplice(base,127,257,[17n,-19n,1n<<256n]),
    lazy=lazyNativeSequence(raw.length,(start,count)=>raw.slice(start,start+count));
  for(const value of [base,next,lazy,Object.freeze([1n,2n]),persistentNativeSequence([])]){
    const read=createNativeSequenceReader(value);
    let seed=0x127e73d5;
    const indices=[-1,NaN,Infinity,0,127,128,129,255,256,257,value.length-1,value.length,4294967295,
      ...Array.from({length:1500},()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed%(value.length+3)-1;})];
    for(const index of indices)assert.equal(read(index),nativeSequenceAt(value,index));
    for(let index=value.length-1;index>=0;index--)assert.equal(read(index),nativeSequenceAt(value,index));
  }
});

test("pull observations eliminate unused projection rows and retain only base dependencies",()=>{
  const p=graph([
    "fn gather(x:int,i:int,t:ints)->int=ints_get(t,x,-1);",
    "fn lookup(s:ints,t:ints)->ints=map_ints(gather,s,t);",
    "fn step(a:int,v:int,i:int,t:ints)->int=a+ints_get(t,v,0)*i;",
    "fn chain(s:ints,t:ints,u:ints)->int=fold(step,s,11,lookup(t,u));"
  ].join("\n")),n=4096,m=16384,
    s=Array.from({length:n},(_,i)=>String(i%64)),
    t=Array.from({length:m},(_,i)=>String(i%2048)),
    u=Array.from({length:m},(_,i)=>String(i%19-9)),
    initial={s,t,u},req=[namedRequest("chain",{s:"s",t:"t",u:"u"})],
    resources=createNativeResourcePool({maxBytes:8*1024*1024}),
    options={resources,maxMemoBytes:4*1024*1024};
  const expected=()=>s.reduce((a,v,i)=>a+BigInt(u[Number(t[Number(v)])]??-1)*BigInt(i),11n);
  const once=runNativeSequenceDemand(p,req,{initial},options);
  assert.equal(once.epochs[0].values[0],expected());
  assert.equal(once.execution.observedPullDemands,1);
  assert.equal(once.execution.observedPullProjectedRows,64);
  assert.equal(once.execution.observedPullCacheHits,n-64);
  assert.equal(once.execution.observedDirectRows,n);
  assert.equal(once.execution.observedPackedPoints,0);
  assert.equal(once.execution.retainedBytes,0);
  assert.equal(resources.stats().pinnedBytes,0);
  const demand=createNativeRevisionDemand(options);
  try{
    let r=demand.run(p,req,{initial});
    assert.equal(r.epochs[0].values[0],expected());
    assert.equal(r.execution.observedPullProjectedRows,64);
    assert.equal(r.execution.observedPhysicalReads,128);
    assert.equal(r.execution.observedStepEvaluations,n);
    assert.equal(r.execution.observedProjectionDemands,0);
    assert.ok(r.execution.sharedEvidenceBytes>0);
    function edit(name,i,value){
      initial[name][i]=value;
      r=demand.run(p,req,{baseSequenceRevision:r.sequenceRevision,deltas:[{[name]:{length:initial[name].length,edits:[[i,1,[value]]]}}]});
      assert.equal(r.epochs[0].values[0],expected());
      assert.equal(resources.stats().pinnedBytes,0);
      return r.epochs[0].execution;
    }
    assert.equal(edit("u",m-1,"97").observedStepEvaluations,0);
    const unused=edit("t",m-1,"17");
    assert.equal(unused.observedStepEvaluations,0);assert.equal(unused.observedPullMemoBytes,0);
    const used=edit("u",17,"99");
    assert.equal(used.observedStepEvaluations,n/64);
    assert.equal(used.observedPullProjectedRows,1);
    assert.equal(used.observedPhysicalReads,2);
    edit("t",17,"101");
    assert.equal(edit("u",17,"-33").observedStepEvaluations,0);
    assert.equal(edit("u",101,"-81").observedStepEvaluations,n/64);
    demand.resize(0);
    r=demand.run(p,req,{baseSequenceRevision:r.sequenceRevision});
    assert.equal(r.epochs[0].values[0],expected());
    assert.equal(r.execution.observedPullProjectedRows,n);
    assert.equal(r.execution.observedPullCacheHits,0);
    assert.equal(r.execution.retainedBytes,0);
  }finally{demand.close();}
  assert.equal(resources.stats().estimatedBytes,0);
  assert.equal(resources.stats().pinnedBytes,0);
});

test("nested pull observations preserve lazy branches, absent ordinals, lengths, splices and code revisions",()=>{
  const source=fallback=>[
    "fn gather(x:int,i:int,t:ints)->int=x<0?ints_len(t):ints_get(t,x,"+fallback+");",
    "fn lookup(s:ints,t:ints)->ints=map_ints(gather,s,t);",
    "fn step(a:int,v:int,i:int,t:ints)->int=a+(v<0?ints_len(t):ints_get(t,v,7))*i;",
    "fn chain(s:ints,t:ints,u:ints,v:ints)->int=fold(step,s,11,lookup(lookup(t,u),v));",
    "fn forward(s:ints,t:ints,u:ints,v:ints)->int=chain(s,t,u,v);"
  ].join("\n");
  let p=graph(source("-1"));
  const n=2048,m=1024,state={
    s:Array.from({length:n},(_,i)=>String([-1,0,1,2,m,4294967295,17,3][i%8])),
    t:Array.from({length:m},(_,i)=>String(i%5===0?-1:i%19)),
    u:Array.from({length:1024},(_,i)=>String(i%7-2)),
    v:Array.from({length:1024},(_,i)=>String(i%23-11))
  };
  const req=[namedRequest("forward",{s:"s",t:"t",u:"u",v:"v"})],
    options={resources:false,maxMemoBytes:4*1024*1024},
    demand=createNativeRevisionDemand(options);
  let fallback=-1n;
  const get=(xs,i,d)=>Number.isSafeInteger(Number(i))&&i>=0n&&i<BigInt(xs.length)?BigInt(xs[Number(i)]):d;
  const project=(x,xs)=>x<0n?BigInt(xs.length):get(xs,x,fallback);
  const expected=()=>state.s.reduce((a,x,i)=>{
    const index=BigInt(x),value=index<0n?BigInt(state.t.length):index>=BigInt(state.t.length)?7n:
      project(project(BigInt(state.t[Number(index)]),state.u),state.v);
    return a+value*BigInt(i);
  },11n);
  try{
    let r=demand.run(p,req,{initial:state});
    assert.equal(r.epochs[0].values[0],expected());
    assert.equal(r.execution.observedPullDemands,1);
    assert.ok(r.execution.observedPullProjectedRows<32);
    function edit(name,at,remove,insert){
      const length=state[name].length;
      state[name].splice(at,remove,...insert);
      r=demand.run(p,req,{baseSequenceRevision:r.sequenceRevision,deltas:[{[name]:{length,edits:[[at,remove,insert]]}}]});
      assert.equal(r.epochs[0].values[0],expected());
      assert.equal(r.execution.observedPullDemands,1);
    }
    edit("t",m,0,["3"]); // previously absent ordinal becomes present
    edit("u",state.u.length,0,["0"]); // negative input observes length
    edit("v",state.v.length,0,["99","-81"]);
    edit("t",1,1,["-2"]); // branch changes from point to length
    edit("u",5,2,["123"]); // ordinal shifts
    edit("t",0,1,["900719925474099300000"]); // exact out-of-domain fallback
    p=graph(source("-3"));fallback=-3n;
    r=demand.run(p,req,{baseSequenceRevision:r.sequenceRevision});
    assert.equal(r.epochs[0].values[0],expected());
    assert.equal(r.execution.observedPullDemands,1);
    const ordinary=runNativeSequenceDemand(p,req,{initial:state},{...options,observedPull:false});
    assert.deepEqual(ordinary.epochs[0].values,r.epochs[0].values);
    const multiple=runNativeSequenceDemand(p,[...req,namedRequest("lookup",{s:"t",t:"u"})],{initial:state},options);
    assert.equal(multiple.epochs[0].values[0],expected());
    assert.equal(multiple.execution.observedPullDemands,0);
  }finally{demand.close();}
});

test("pull capture selection preserves eager partial-map failures and nonlinear ordered state",()=>{
  const n=2048,s=Array.from({length:n},(_,i)=>String(i%11)),
    t=Array.from({length:n},(_,i)=>String(i%13)),
    u=Array.from({length:n},(_,i)=>String(i%7-3)),
    initial={s,t,u},req=[namedRequest("chain",{s:"s",t:"t",u:"u"})],
    options={resources:false,maxMemoBytes:4*1024*1024};
  const p=graph([
    "fn gather(x:int,i:int,t:ints)->int=ints_get(t,x,-1);",
    "fn lookup(s:ints,t:ints)->ints=map_ints(gather,s,t);",
    "fn step(a:int,v:int,i:int,t:ints)->int=a<0?ints_get(t,v,0):a-ints_get(t,v,0);",
    "fn chain(s:ints,t:ints,u:ints)->int=fold(step,s,11,lookup(t,u));"
  ].join("\n"));
  const d=createNativeRevisionDemand(options);
  const expected=()=>s.reduce((a,x)=>{const v=BigInt(u[Number(t[Number(x)])]??-1);return a<0n?v:a-v;},11n);
  try{
    let r=d.run(p,req,{initial});
    assert.equal(r.epochs[0].values[0],expected());
    assert.equal(r.execution.observedPullDemands,1);
    assert.equal(r.execution.observedTransitionDemands,1);
    u[3]="100";
    r=d.run(p,req,{baseSequenceRevision:r.sequenceRevision,deltas:[{u:{length:n,edits:[[3,1,["100"]]]}}]});
    assert.equal(r.epochs[0].values[0],expected());
  }finally{d.close();}
  const partial=graph([
    "fn gather(x:int,i:int,t:ints)->int requires x>=0=ints_get(t,x,-1);",
    "fn lookup(s:ints,t:ints)->ints=map_ints(gather,s,t);",
    "fn step(a:int,v:int,i:int,t:ints)->int=a+ints_get(t,v,0);",
    "fn chain(s:ints,t:ints,u:ints)->int=fold(step,s,11,lookup(t,u));"
  ].join("\n"));
  t[n-1]="-1"; // never selected by the consuming fold, but eager partial map must fail
  assert.throws(()=>runNativeSequenceDemand(partial,req,{initial},options),/precondition/i);
});

test("one epoch shares exact virtual coordinates between roots, compound scalar demands and direct reads",()=>{
  const source=offset=>[
    "fn gather(x:int,i:int,t:ints)->int=ints_get(t,x,-1)+"+offset+";",
    "fn lookup(s:ints,t:ints)->ints=map_ints(gather,s,t);",
    "fn step(a:int,v:int,i:int,t:ints)->int=a+ints_get(t,v,0)*i;",
    "fn step2(a:int,v:int,i:int,t:ints)->int=a+ints_get(t,v,0)*(i+1);",
    "fn first(s:ints,t:ints,u:ints)->int=fold(step,s,7,lookup(t,u));",
    "fn second(s:ints,t:ints,u:ints)->int=fold(step2,s,11,lookup(t,u));",
    "fn peek(t:ints,u:ints,j:int)->int=ints_get(lookup(t,u),j,-7);",
    "fn size(t:ints,u:ints)->int=ints_len(lookup(t,u));",
    "fn compound(s:ints,t:ints,u:ints,flag:bool)->int=first(s,t,u)+(flag?second(s,t,u):size(t,u));",
    "fn lazy(s:ints,t:ints,u:ints,flag:bool)->int=flag?first(s,t,u):size(t,u);"
  ].join("\n");
  let p=graph(source("0"));
  const n=4096,m=8192,
    s=Array.from({length:n},(_,i)=>String(i%64)),
    q=Array.from({length:n},(_,i)=>String(i%64+32)),
    t=Array.from({length:m},(_,i)=>String(i%2048)),
    u=Array.from({length:m},(_,i)=>String(i%19-9)),
    initial={s,q,t,u},req=[
      namedRequest("peek",{t:"t",u:"u"},{j:17}),
      namedRequest("first",{s:"s",t:"t",u:"u"}),
      namedRequest("second",{s:"q",t:"t",u:"u"}),
      namedRequest("compound",{s:"s",t:"t",u:"u"},{flag:false})
    ],options={resources:false,maxMemoBytes:4*1024*1024};
  let offset=0n;
  const cell=i=>BigInt(u[Number(t[i])]??-1)+offset,
    first=()=>s.reduce((a,v,i)=>a+cell(Number(v))*BigInt(i),7n),
    second=()=>q.reduce((a,v,i)=>a+cell(Number(v))*BigInt(i+1),11n),
    expected=()=>[cell(17),first(),second(),first()+BigInt(t.length)];
  let r=runNativeSequenceDemand(p,req,{initial},options);
  assert.deepEqual(r.epochs[0].values,expected());
  assert.equal(r.execution.observedPullDemands,4);
  assert.equal(r.execution.observedPullFolds,2);
  assert.equal(r.execution.observedPullFoldHits,1);
  assert.equal(r.execution.observedPullProjectedRows,96);
  assert.ok(r.execution.observedPullSharedViews>=3);
  assert.ok(r.execution.observedPullSharedHits>=96);
  assert.equal(r.execution.observedPhysicalReads,192);
  assert.equal(r.execution.observedPackedPoints,0);
  const lazyReq=[namedRequest("lazy",{s:"s",t:"t",u:"u"},{flag:false})];
  r=runNativeSequenceDemand(p,lazyReq,{initial},options);
  assert.deepEqual(r.epochs[0].values,[BigInt(m)]);
  assert.equal(r.execution.observedPullDemands,1);
  assert.equal(r.execution.observedPullFolds,0);
  assert.equal(r.execution.observedPullProjectedRows,0);
  assert.equal(r.execution.observedPullWorkspaceBytes,0);
  const d=createNativeRevisionDemand(options);
  try{
    r=d.run(p,req,{initial});
    assert.deepEqual(r.epochs[0].values,expected());
    assert.equal(r.execution.observedPullProjectedRows,96);
    assert.equal(r.execution.observedPhysicalReads,192);
    assert.ok(r.execution.observedPullSharedHits>0);
    assert.ok(r.execution.observedPullEvidenceReplays>0);
    u[17]="123";
    r=d.run(p,req,{baseSequenceRevision:r.sequenceRevision,deltas:[{u:{length:m,edits:[[17,1,["123"]]]}}]});
    assert.deepEqual(r.epochs[0].values,expected());
    assert.equal(r.execution.observedPullProjectedRows,1);
    assert.equal(r.execution.observedPatchedRows,n/64);
    assert.equal(r.execution.observedPhysicalReads,2);
    u[m-1]="87";
    r=d.run(p,req,{baseSequenceRevision:r.sequenceRevision,deltas:[{u:{length:m,edits:[[m-1,1,["87"]]]}}]});
    assert.deepEqual(r.epochs[0].values,expected());
    // The direct scalar read has no persistent block; the folds reuse
    // their established original-source certificates without any row work.
    assert.equal(r.execution.observedStepEvaluations,0);
    assert.equal(r.execution.observedPullProjectedRows,1);
    assert.ok(r.execution.observedPullWorkspaceBytes<=4096);
    p=graph(source("9"));offset=9n;
    r=d.run(p,req,{baseSequenceRevision:r.sequenceRevision});
    assert.deepEqual(r.epochs[0].values,expected());
    assert.equal(r.execution.observedPullProjectedRows,96);
    d.resize(0);
    r=d.run(p,req,{baseSequenceRevision:r.sequenceRevision});
    assert.deepEqual(r.epochs[0].values,expected());
    assert.equal(r.execution.observedPullCacheHits,0);
    assert.equal(r.execution.observedPullWorkspaceBytes,0);
    assert.equal(r.execution.retainedBytes,0);
  }finally{d.close();}
});

test("equal-valued distinct source identities cannot alias in the shared pull graph",()=>{
  const p=graph([
    "fn gather(x:int,i:int,t:ints)->int=ints_get(t,x,-1);",
    "fn lookup(s:ints,t:ints)->ints=map_ints(gather,s,t);",
    "fn step(a:int,v:int,i:int,t:ints)->int=a+ints_get(t,v,0);",
    "fn sum(s:ints,t:ints,u:ints)->int=fold(step,s,0,lookup(t,u));"
  ].join("\n")),n=2048,s=Array.from({length:n},(_,i)=>String(i%32)),
    t=Array.from({length:n},(_,i)=>String(i%64)),raw=Array.from({length:n},(_,i)=>String(i%13)),
    initial={s,t,u:raw,v:raw},req=[
      namedRequest("sum",{s:"s",t:"t",u:"u"}),namedRequest("sum",{s:"s",t:"t",u:"v"})
    ],d=createNativeRevisionDemand({resources:false,maxMemoBytes:4*1024*1024});
  const expected=s.reduce((a,x)=>a+BigInt(raw[Number(t[Number(x)])]),0n);
  try{
    let r=d.run(p,req,{initial});
    assert.deepEqual(r.epochs[0].values,[expected,expected]);
    assert.equal(r.execution.observedPullProjectedRows,64);
    assert.equal(r.execution.observedPullSharedHits,0);
    r=d.run(p,req,{baseSequenceRevision:r.sequenceRevision,deltas:[{u:{length:n,edits:[[7,1,["101"]]]}}]});
    assert.deepEqual(r.epochs[0].values,[expected+BigInt(n/32)*(101n-BigInt(raw[7])),expected]);
    assert.equal(r.execution.observedPullProjectedRows,1);
    assert.equal(r.execution.observedPatchedRows,n/32);
  }finally{d.close();}
});

test("cold projection coordinates earn retention on reuse without accumulating a dense stream",()=>{
  const p=graph([
    "fn gather(x:int,i:int,t:ints)->int=ints_get(t,x,-1);",
    "fn lookup(s:ints,t:ints)->ints=map_ints(gather,s,t);",
    "fn step(a:int,v:int,i:int,t:ints)->int=a+ints_get(t,v,0);",
    "fn total(s:ints,t:ints,u:ints)->int=fold(step,s,0,lookup(t,u));"
  ].join("\n")),n=8192,
    t=Array.from({length:n},(_,i)=>String(i)),u=t.map((_,i)=>String(i%23)),
    req=[namedRequest("total",{s:"s",t:"t",u:"u"})],
    options={resources:false,maxMemoBytes:4*1024*1024};
  const dense={s:t,t,u};
  const a=runNativeSequenceDemand(p,req,{initial:dense},options),
    b=runNativeSequenceDemand(p,req,{initial:dense},{...options,observedPullAdaptive:false});
  assert.deepEqual(a.epochs[0].values,b.epochs[0].values);
  assert.equal(a.execution.observedPullProjectedRows,n);
  assert.equal(b.execution.observedPullProjectedRows,n);
  assert.equal(a.execution.observedPullCacheHits,0);
  assert.equal(a.execution.observedPullProbationNodes,1);
  assert.equal(a.execution.observedPullProbationBytes,0);
  assert.ok(a.execution.observedPullMemoBytes<b.execution.observedPullMemoBytes/2);
  assert.ok(a.execution.observedPullMemoSkips>n/2);
  const mixed={s:t.slice(0,2048).concat(Array(n-2048).fill("1500")),t,u},
    r=runNativeSequenceDemand(p,req,{initial:mixed},options);
  assert.equal(r.epochs[0].values[0],mixed.s.reduce((sum,i)=>sum+BigInt(u[Number(i)]),0n));
  assert.equal(r.execution.observedPullProjectedRows,2049);
  assert.equal(r.execution.observedPullCacheHits,n-2049);
  const scattered={s:t.slice(0,1024).concat(["4096","6144","3072"],Array(n-1027).fill("3072")),t,u},
    other=runNativeSequenceDemand(p,req,{initial:scattered},options);
  assert.equal(other.epochs[0].values[0],scattered.s.reduce((sum,i)=>sum+BigInt(u[Number(i)]),0n));
  assert.ok(other.execution.observedPullProbationBytes>0);
  assert.equal(other.execution.observedPullProjectedRows,1028);
});

test("a later partial request releases a previously admitted shared pull workspace on failure",()=>{
  const p=graph([
    "fn gather(x:int,i:int,t:ints)->int=ints_get(t,x,-1);",
    "fn lookup(s:ints,t:ints)->ints=map_ints(gather,s,t);",
    "fn step(a:int,v:int,i:int,t:ints)->int=a+ints_get(t,v,0);",
    "fn first(s:ints,t:ints,u:ints)->int=fold(step,s,0,lookup(t,u));",
    "fn partial(x:int,i:int,t:ints)->int requires x>=0=ints_get(t,x,-1);",
    "fn invalid(s:ints,t:ints)->ints=map_ints(partial,s,t);"
  ].join("\n")),n=2048,
    s=Array.from({length:n},(_,i)=>String(i%32)),t=s.slice(),u=s.slice(),bad=s.slice(),
    resources=createNativeResourcePool({maxBytes:8*1024*1024}),
    d=createNativeRevisionDemand({resources,maxMemoBytes:4*1024*1024});
  bad[n-1]="-1";
  try{
    assert.throws(()=>d.run(p,[
      namedRequest("first",{s:"s",t:"t",u:"u"}),
      namedRequest("invalid",{s:"bad",t:"u"})
    ],{initial:{s,t,u,bad}}),/precondition/i);
    assert.equal(resources.stats().pinnedBytes,0);
    const r=d.run(p,[namedRequest("first",{s:"s",t:"t",u:"u"})],{initial:{s,t,u}});
    assert.equal(r.epochs[0].values[0],s.reduce((a,v)=>a+BigInt(v),0n));
    assert.ok(r.execution.observedPullWorkspaceBytes>0);
    assert.equal(resources.stats().pinnedBytes,0);
  }finally{d.close();}
  assert.equal(resources.stats().estimatedBytes,0);
});

test("aligned pull computes dense coordinates once and shares exact transfer evidence across seeds",()=>{
  const p=graph([
    "fn gather(x:int,i:int,t:ints)->int=ints_get(t,x,-1);",
    "fn lookup(s:ints,t:ints)->ints=map_ints(gather,s,t);",
    "fn step(a:int,v:int,i:int,t:ints)->int=a+ints_get(t,v,0)*i;",
    "fn step2(a:int,v:int,i:int,t:ints)->int=a+ints_get(t,v,0)*(i+1);",
    "fn first(s:ints,t:ints,u:ints,seed:int)->int=fold(step,s,seed,lookup(t,u));",
    "fn second(s:ints,t:ints,u:ints)->int=fold(step2,s,11,lookup(t,u));"
  ].join("\n")),n=16384,
    s=Array.from({length:n},(_,i)=>String(i)),q=s.slice(),
    t=s.slice(),u=s.map((_,i)=>String(i%37-19)),
    initial={s,q,t,u},req=[
      namedRequest("first",{s:"s",t:"t",u:"u"},{seed:7}),
      namedRequest("second",{s:"q",t:"t",u:"u"}),
      namedRequest("first",{s:"s",t:"t",u:"u"},{seed:-13})
    ],resources=createNativeResourcePool({maxBytes:12*1024*1024}),
    options={resources,maxMemoBytes:8*1024*1024};
  const value=x=>{
    const j=Number(x);
    return j>=0&&j<t.length?BigInt(u[Number(t[j])]??-1):0n;
  };
  const expected=()=>{
    const a=s.reduce((sum,x,i)=>sum+value(x)*BigInt(i),7n),
      b=q.reduce((sum,x,i)=>sum+value(x)*BigInt(i+1),11n);
    return [a,b,a-20n];
  };
  const previous=runNativeSequenceDemand(p,req,{initial},{resources:false,maxMemoBytes:8*1024*1024,observedPullAligned:false}),
    once=runNativeSequenceDemand(p,req,{initial},options);
  assert.deepEqual(once.epochs[0].values,expected());
  assert.deepEqual(previous.epochs[0].values,expected());
  assert.equal(once.execution.observedPullAlignedGroups,1);
  assert.equal(once.execution.observedPullAlignedSinks,3);
  assert.equal(once.execution.observedPullTransferShares,1);
  assert.equal(once.execution.observedPullFolds,2);
  assert.equal(once.execution.observedPullProjectedRows,n);
  assert.equal(once.execution.observedPhysicalReads,2*n);
  assert.equal(once.execution.observedPullRowHits,n);
  assert.ok(previous.execution.observedPullProjectedRows>n);
  assert.ok(once.execution.observedPullMemoSkips>n/2);
  assert.equal(once.execution.retainedBytes,0);
  assert.equal(resources.stats().pinnedBytes,0);
  const d=createNativeRevisionDemand(options);
  try{
    let r=d.run(p,req,{initial});
    assert.deepEqual(r.epochs[0].values,expected());
    assert.equal(r.execution.observedPullProjectedRows,n);
    assert.equal(r.execution.observedPhysicalReads,2*n);
    assert.equal(r.execution.observedPullTransferShares,1);
    assert.ok(r.execution.observedPullEvidenceShares>0);
    assert.equal(r.execution.observedPullLawSharedRows,n);
    assert.equal(r.execution.observedReads,2*n);
    assert.equal(resources.stats().pinnedBytes,0);
    function edit(name,edits,apply){
      const length=initial[name].length;
      apply();
      r=d.run(p,req,{baseSequenceRevision:r.sequenceRevision,deltas:[{[name]:{length,edits}}]});
      assert.deepEqual(r.epochs[0].values,expected());
      assert.equal(resources.stats().pinnedBytes,0);
      return r.epochs[0].execution;
    }
    const warm=edit("u",[[17,1,["101"]]],()=>{u[17]="101";});
    assert.equal(warm.observedPatchedRows,2);
    assert.equal(warm.observedPullProjectedRows,1);
    assert.equal(warm.observedPullLawSharedRows,1);
    assert.ok(warm.observedPullEvidenceValidationHits>0);
    // Equal lengths no longer imply equal physical leaf geometry.
    edit("q",[[7,0,["-1"]],[n-1,1,[]]],()=>{q.splice(7,0,"-1");q.pop();});
    edit("u",[[255,2,["-117","99"]]],()=>{u[255]="-117";u[256]="99";});
    edit("q",[[7,1,[]],[n,0,[String(n-1)]]],()=>{q.splice(7,1);q.push(String(n-1));});
    edit("t",[[n-1,1,[]]],()=>{t.pop();});
    edit("t",[[n-1,0,[String(n-1)]]],()=>{t.push(String(n-1));});
    d.resize(0);
    r=d.run(p,req,{baseSequenceRevision:r.sequenceRevision});
    assert.deepEqual(r.epochs[0].values,expected());
    assert.equal(r.execution.observedPullAlignedGroups,0);
    assert.equal(r.execution.retainedBytes,0);
  }finally{d.close();}
  assert.equal(resources.stats().estimatedBytes,0);
});

test("aligned pull admits mandatory scalar branches but never evaluates an optional fold",()=>{
  const p=graph([
    "fn gather(x:int,i:int,t:ints)->int=ints_get(t,x,-1);",
    "fn lookup(s:ints,t:ints)->ints=map_ints(gather,s,t);",
    "fn step(a:int,v:int,i:int,t:ints)->int=a+ints_get(t,v,0);",
    "fn step2(a:int,v:int,i:int,t:ints)->int=a+ints_get(t,v,0)*2;",
    "fn first(s:ints,t:ints,u:ints)->int=fold(step,s,7,lookup(t,u));",
    "fn second(s:ints,t:ints,u:ints)->int=fold(step2,s,11,lookup(t,u));",
    "fn optional(s:ints,t:ints,u:ints,flag:bool)->int=first(s,t,u)+(flag?second(s,t,u):ints_len(lookup(t,u)));",
    "fn strict(s:ints,t:ints,u:ints)->int=first(s,t,u)+second(s,t,u);"
  ].join("\n")),n=4096,s=Array.from({length:n},(_,i)=>String(i)),t=s.slice(),u=s.map((_,i)=>String(i%23)),
    initial={s,t,u},args={s:"s",t:"t",u:"u"},options={resources:false,maxMemoBytes:4*1024*1024},
    total=u.reduce((a,x)=>a+BigInt(x),0n);
  const optional=runNativeSequenceDemand(p,[namedRequest("optional",args,{flag:false})],{initial},options);
  assert.deepEqual(optional.epochs[0].values,[total+7n+BigInt(n)]);
  assert.equal(optional.execution.observedPullAlignedGroups,0);
  assert.equal(optional.execution.observedPullFolds,1);
  assert.equal(optional.execution.observedPullProjectedRows,n);
  const strict=runNativeSequenceDemand(p,[namedRequest("strict",args)],{initial},options);
  assert.deepEqual(strict.epochs[0].values,[3n*total+18n]);
  assert.equal(strict.execution.observedPullAlignedGroups,1);
  assert.equal(strict.execution.observedPullAlignedDriverReads,n);
  assert.equal(strict.execution.observedPullProjectedRows,n);
  assert.equal(strict.execution.observedPullBasisConsumers,2);
  assert.equal(strict.execution.observedPullBasisTerms,1);
  assert.equal(strict.execution.observedPullBasisRows,n);
  const independent=runNativeSequenceDemand(p,[namedRequest("strict",args)],{initial},{...options,observedPullMoments:false});
  assert.deepEqual(independent.epochs[0].values,strict.epochs[0].values);
  assert.equal(independent.execution.observedPullRowHits,n);
});

test("aligned nested observations keep distinct branches, absence and source lengths exact after splices",()=>{
  const p=graph([
    "fn gather(x:int,i:int,t:ints)->int=x<0?ints_len(t):ints_get(t,x,-1);",
    "fn lookup(s:ints,t:ints)->ints=map_ints(gather,s,t);",
    "fn step(a:int,v:int,i:int,t:ints)->int=a+(v<0?ints_len(t):ints_get(t,v,0))*i;",
    "fn step2(a:int,v:int,i:int,t:ints)->int=a+(v<0?ints_len(t):ints_get(t,v,5))*(i+1);",
    "fn first(s:ints,t:ints,u:ints,v:ints)->int=fold(step,s,7,lookup(lookup(t,u),v));",
    "fn second(s:ints,t:ints,u:ints,v:ints)->int=fold(step2,s,11,lookup(lookup(t,u),v));"
  ].join("\n")),n=2048,
    s=Array.from({length:n},(_,i)=>String([-1,0,1,2,4,255,256,4294967295][i%8])),
    q=Array.from({length:n},(_,i)=>String([0,-1,1,3,4,255,256,4294967295][i%8])),
    t=Array.from({length:256},(_,i)=>String(i%7-2)),
    u=["-1","0","2","3","999"],v=["11","-13","17","19","23","29"],
    initial={s,q,t,u,v},req=[
      namedRequest("first",{s:"s",t:"t",u:"u",v:"v"}),
      namedRequest("second",{s:"q",t:"t",u:"u",v:"v"})
    ],options={resources:false,maxMemoBytes:4*1024*1024};
  const get=(xs,x,f)=>x>=0n&&x<BigInt(xs.length)?BigInt(xs[Number(x)]):f;
  const project=(xs,input)=>input.map(x=>BigInt(x)<0n?String(xs.length):String(get(xs,BigInt(x),-1n)));
  const expected=()=>{
    const lookup=project(v,project(u,t));
    return [s.reduce((a,x,i)=>a+(BigInt(x)<0n?BigInt(lookup.length):get(lookup,BigInt(x),0n))*BigInt(i),7n),
      q.reduce((a,x,i)=>a+(BigInt(x)<0n?BigInt(lookup.length):get(lookup,BigInt(x),5n))*BigInt(i+1),11n)];
  };
  const d=createNativeRevisionDemand(options);
  try{
    let r=d.run(p,req,{initial});
    assert.deepEqual(r.epochs[0].values,expected());
    assert.equal(r.execution.observedPullAlignedGroups,1);
    function edit(name,at,remove,insert){
      const xs=initial[name],length=xs.length;
      xs.splice(at,remove,...insert);
      r=d.run(p,req,{baseSequenceRevision:r.sequenceRevision,deltas:[{[name]:{length,edits:[[at,remove,insert]]}}]});
      assert.deepEqual(r.epochs[0].values,expected());
      assert.equal(r.execution.observedPullAlignedGroups,1);
    }
    edit("t",256,0,["-1"]);
    edit("u",0,1,["4","-1"]);
    edit("v",5,1,[]);
    edit("q",4,1,["-1"]);
    edit("v",2,1,[String(1n<<180n)]);
    const ordinary=runNativeSequenceDemand(p,req,{initial},{...options,observedPull:false});
    assert.deepEqual(r.epochs[0].values,ordinary.epochs[0].values);
  }finally{d.close();}
});


test("canonical read laws share only identical actual reads across lazy arithmetic and independent driver edits",()=>{
  const p=graph([
    "fn gather(x:int,i:int,t:ints)->int=ints_get(t,x,-1);",
    "fn lookup(s:ints,t:ints)->ints=map_ints(gather,s,t);",
    "fn a(acc:int,x:int,i:int,t:ints)->int=acc+(x<0?ints_len(t):ints_get(t,x,ints_get(t,0,0)))*i;",
    "fn b(sum:int,y:int,j:int,z:ints)->int=sum+(y<0?ints_len(z)+1:ints_get(z,y,ints_get(z,0,9)))*(j+1);",
    "fn c(acc:int,x:int,i:int,t:ints)->int=acc+(x<=0?ints_len(t):ints_get(t,x,ints_get(t,0,0)))*i;",
    "fn first(s:ints,t:ints,u:ints)->int=fold(a,s,7,lookup(t,u));",
    "fn second(s:ints,t:ints,u:ints)->int=fold(b,s,11,lookup(t,u));",
    "fn third(s:ints,t:ints,u:ints)->int=fold(c,s,13,lookup(t,u));"
  ].join("\n")),n=4096,m=1024,
    s=Array.from({length:n},(_,i)=>String([-1,0,1,3,m,m+3,5,7][i%8])),
    q=s.slice(),t=Array.from({length:m},(_,i)=>String(i%127)),
    u=Array.from({length:128},(_,i)=>String(i%23-11)),
    initial={s,q,t,u},req=[
      namedRequest("first",{s:"s",t:"t",u:"u"}),
      namedRequest("second",{s:"q",t:"t",u:"u"}),
      namedRequest("third",{s:"s",t:"t",u:"u"})
    ],resources=createNativeResourcePool({maxBytes:12*1024*1024}),
    options={resources,maxMemoBytes:8*1024*1024};
  const get=(xs,i,f)=>i>=0n&&i<BigInt(xs.length)?BigInt(xs[Number(i)]):f;
  function expected(){
    const v=t.map(x=>get(u,BigInt(x),-1n)),len=BigInt(v.length);
    return [
      s.reduce((a,x,i)=>a+(BigInt(x)<0n?len:get(v,BigInt(x),get(v,0n,0n)))*BigInt(i),7n),
      q.reduce((a,x,i)=>a+(BigInt(x)<0n?len+1n:get(v,BigInt(x),get(v,0n,9n)))*BigInt(i+1),11n),
      s.reduce((a,x,i)=>a+(BigInt(x)<=0n?len:get(v,BigInt(x),get(v,0n,0n)))*BigInt(i),13n)
    ];
  }
  const d=createNativeRevisionDemand(options);
  try{
    let r=d.run(p,req,{initial});
    assert.deepEqual(r.epochs[0].values,expected());
    assert.equal(r.execution.observedPullLawSharedRows,n);
    assert.equal(r.execution.observedPullLawComparedRows,n);
    assert.ok(r.execution.observedPullLawSharedLeaves>0);
    function edit(name,at,remove,insert){
      const xs=initial[name],length=xs.length;
      xs.splice(at,remove,...insert);
      r=d.run(p,req,{baseSequenceRevision:r.sequenceRevision,deltas:[{[name]:{length,edits:[[at,remove,insert]]}}]});
      assert.deepEqual(r.epochs[0].values,expected());
      assert.equal(resources.stats().pinnedBytes,0);
      return r.epochs[0].execution;
    }
    edit("u",0,1,["99"]);
    edit("q",17,1,["5"]);
    edit("u",5,1,["-101"]);
    edit("t",0,m,[]);
    edit("t",0,0,["0","1","2","5"]);
    edit("q",17,1,["0"]);
    edit("u",1,1,[String(1n<<180n)]);
    const baseline=runNativeSequenceDemand(p,req,{initial},{resources:false,maxMemoBytes:8*1024*1024,observedPullReadLaws:false});
    assert.deepEqual(r.epochs[0].values,baseline.epochs[0].values);
    d.resize(0);
    r=d.run(p,req,{baseSequenceRevision:r.sequenceRevision});
    assert.deepEqual(r.epochs[0].values,expected());
    assert.equal(r.execution.retainedBytes,0);
  }finally{d.close();}
  assert.equal(resources.stats().estimatedBytes,0);
});


test("a driver-independent read law shares evidence without comparing different input values",()=>{
  const p=graph([
    "fn gather(x:int,i:int,t:ints)->int=ints_get(t,x,-1);",
    "fn lookup(s:ints,t:ints)->ints=map_ints(gather,s,t);",
    "fn a(acc:int,x:int,i:int,t:ints)->int=acc+x*ints_get(t,i,0);",
    "fn b(acc:int,y:int,j:int,t:ints)->int=acc+(y+1)*ints_get(t,j,7);",
    "fn first(s:ints,t:ints,u:ints)->int=fold(a,s,7,lookup(t,u));",
    "fn second(s:ints,t:ints,u:ints)->int=fold(b,s,11,lookup(t,u));"
  ].join("\n")),n=4096,
    s=Array.from({length:n},(_,i)=>String(i%19-9)),
    q=s.map(x=>String(BigInt(x)*-3n+7n)),
    t=s.map((_,i)=>String(i%128)),u=t.slice(0,128),
    initial={s,q,t,u},req=[
      namedRequest("first",{s:"s",t:"t",u:"u"}),
      namedRequest("second",{s:"q",t:"t",u:"u"})
    ],options={resources:false,maxMemoBytes:8*1024*1024};
  const get=(i,f)=>i<t.length?BigInt(u[Number(t[i])]??-1):f;
  const expected=()=>[
    s.reduce((a,x,i)=>a+BigInt(x)*get(i,0n),7n),
    q.reduce((a,x,i)=>a+(BigInt(x)+1n)*get(i,7n),11n)
  ];
  const d=createNativeRevisionDemand(options);
  try{
    let r=d.run(p,req,{initial});
    assert.deepEqual(r.epochs[0].values,expected());
    assert.equal(r.execution.observedPullLawSharedRows,n);
    assert.equal(r.execution.observedPullLawComparedRows,0);
    assert.equal(r.execution.observedReads,2*n);
    u[7]="-117";
    r=d.run(p,req,{baseSequenceRevision:r.sequenceRevision,deltas:[{u:{length:u.length,edits:[[7,1,["-117"]]]}}]});
    assert.deepEqual(r.epochs[0].values,expected());
    assert.equal(r.execution.observedPullLawSharedRows,n/128);
    assert.equal(r.execution.observedPullLawComparedRows,0);
    q[7]="111";
    r=d.run(p,req,{baseSequenceRevision:r.sequenceRevision,deltas:[{q:{length:n,edits:[[7,1,["111"]]]}}]});
    assert.deepEqual(r.epochs[0].values,expected());
  }finally{d.close();}
});

test("canonical observed moments serve different coefficients, code revisions and sparse repairs",()=>{
  const source=c=>[
    "fn gather(x:int,i:int,t:ints)->int=ints_get(t,x,-1);",
    "fn lookup(s:ints,t:ints)->ints=map_ints(gather,s,t);",
    "fn a(acc:int,x:int,i:int,t:ints,k:int)->int=acc+k*ints_get(t,x,0)*i+"+c+"*ints_get(t,x,0)+i*i+5;",
    "fn b(sum:int,y:int,j:int,z:ints,k:int)->int=sum-2*j*ints_get(z,y,0)+k*ints_get(z,y,0)+2*j*j-7;",
    "fn c(acc:int,x:int,i:int,t:ints)->int=acc+ints_get(t,x,0)*i+ints_get(t,x,0)-i*i+9;",
    "fn first(s:ints,t:ints,u:ints,k:int,seed:int)->int=fold(a,s,seed,lookup(t,u),k);",
    "fn second(s:ints,t:ints,u:ints,k:int)->int=fold(b,s,11,lookup(t,u),k);",
    "fn third(s:ints,t:ints,u:ints)->int=fold(c,s,13,lookup(t,u));"
  ].join("\n");
  let p=graph(source("3")),c=3n,k=2n,h=7n,seed=5n;
  const n=8192,s=Array.from({length:n},(_,i)=>String(i)),t=s.slice(),
    u=s.map((_,i)=>String(i%37-19)),initial={s,t,u},bindings={s:"s",t:"t",u:"u"},
    requests=()=>[namedRequest("first",bindings,{k:String(k),seed:String(seed)}),
      namedRequest("second",bindings,{k:String(h)}),namedRequest("third",bindings)],
    resources=createNativeResourcePool({maxBytes:16*1024*1024}),
    options={resources,maxMemoBytes:12*1024*1024};
  function expected(){
    let a=seed,b=11n,d=13n;
    for(let i=0;i<s.length;i++){
      const at=Number(s[i]),v=at>=0&&at<t.length?BigInt(u[Number(t[at])]??-1):0n,j=BigInt(i);
      a+=k*v*j+c*v+j*j+5n;
      b+=-2n*j*v+h*v+2n*j*j-7n;
      d+=v*j+v-j*j+9n;
    }
    return [a,b,d];
  }
  const baseline=runNativeSequenceDemand(p,requests(),{initial},{resources:false,maxMemoBytes:12*1024*1024,observedPullMoments:false}),
    once=runNativeSequenceDemand(p,requests(),{initial},options);
  assert.deepEqual(once.epochs[0].values,expected());
  assert.deepEqual(baseline.epochs[0].values,expected());
  assert.equal(once.execution.observedPullBasisConsumers,3);
  assert.equal(once.execution.observedPullBasisTerms,2);
  assert.equal(once.execution.observedPullBasisPrefixes,3);
  assert.equal(once.execution.observedPullBasisRows,2*n);
  assert.equal(once.execution.observedDirectRows,2*n);
  assert.equal(baseline.execution.observedDirectRows,3*n);
  assert.equal(once.execution.retainedBytes,0);
  assert.equal(resources.stats().pinnedBytes,0);
  const d=createNativeRevisionDemand(options);
  try{
    let r=d.run(p,requests(),{initial});
    assert.deepEqual(r.epochs[0].values,expected());
    assert.equal(r.execution.observedPullBasisRows,2*n);
    assert.equal(r.execution.observedStepEvaluations,2*n);
    assert.equal(r.execution.observedPhysicalReads,2*n);
    k=-19n;h=23n;seed=999n;
    r=d.run(p,requests(),{baseSequenceRevision:r.sequenceRevision});
    assert.deepEqual(r.epochs[0].values,expected());
    assert.equal(r.execution.observedPullBasisRows,0);
    assert.equal(r.execution.observedPhysicalReads,0);
    p=graph(source("37"));c=37n;
    r=d.run(p,requests(),{baseSequenceRevision:r.sequenceRevision});
    assert.deepEqual(r.epochs[0].values,expected());
    assert.equal(r.execution.observedPullBasisRows,0);
    assert.equal(r.execution.observedPhysicalReads,0);
    function edit(name,at,remove,insert){
      const xs=initial[name],length=xs.length;
      xs.splice(at,remove,...insert);
      r=d.run(p,requests(),{baseSequenceRevision:r.sequenceRevision,deltas:[{[name]:{length,edits:[[at,remove,insert]]}}]});
      assert.deepEqual(r.epochs[0].values,expected());
      assert.equal(resources.stats().pinnedBytes,0);
      return r.epochs[0].execution;
    }
    const repaired=edit("u",17,1,["-117"]);
    assert.equal(repaired.observedPullBasisRows,2);
    assert.equal(repaired.observedPhysicalReads,2);
    edit("s",7,1,["-1"]);
    edit("t",n-1,1,[]);
    edit("t",n-1,0,[String(n-1)]);
    edit("s",13,0,["7"]);
    edit("s",15,1,[]);
    edit("u",3,1,[String(1n<<180n)]);
    d.resize(0);
    r=d.run(p,requests(),{baseSequenceRevision:r.sequenceRevision});
    assert.deepEqual(r.epochs[0].values,expected());
    assert.equal(r.execution.retainedBytes,0);
  }finally{d.close();}
  assert.equal(resources.stats().estimatedBytes,0);
});

test("driver-independent observed moments and exact ordinal prefixes share across unequal input values",()=>{
  const p=graph([
    "fn gather(x:int,i:int,t:ints)->int=ints_get(t,x,-1);",
    "fn lookup(s:ints,t:ints)->ints=map_ints(gather,s,t);",
    "fn a(acc:int,x:int,i:int,t:ints)->int=acc+2*ints_get(t,i,0)+i*i;",
    "fn b(sum:int,y:int,j:int,z:ints)->int=sum-3*ints_get(z,j,0)+2*j*j;",
    "fn cancel(a:int,x:int,i:int,t:ints)->int=a+ints_get(t,i,0)-ints_get(t,i,0)+i*i*i;",
    "fn first(s:ints,t:ints,u:ints)->int=fold(a,s,7,lookup(t,u));",
    "fn second(s:ints,t:ints,u:ints)->int=fold(b,s,11,lookup(t,u));",
    "fn third(s:ints,t:ints,u:ints)->int=fold(cancel,s,13,lookup(t,u));"
  ].join("\n")),n=4096,s=Array.from({length:n},(_,i)=>String(i%19-9)),
    q=s.map(x=>String(BigInt(x)*-3n+7n)),t=s.map((_,i)=>String(i%128)),u=t.slice(0,128),
    initial={s,q,t,u},req=[
      namedRequest("first",{s:"s",t:"t",u:"u"}),
      namedRequest("second",{s:"q",t:"t",u:"u"}),
      namedRequest("third",{s:"q",t:"t",u:"u"})
    ],options={resources:false,maxMemoBytes:8*1024*1024};
  const expected=()=>{
    let a=7n,b=11n,c=13n;
    for(let i=0;i<n;i++){
      const j=BigInt(i),v=BigInt(u[Number(t[i])]??-1);
      a+=2n*v+j*j;b+=-3n*v+2n*j*j;c+=j*j*j;
    }
    return [a,b,c];
  };
  const d=createNativeRevisionDemand(options);
  try{
    let r=d.run(p,req,{initial});
    assert.deepEqual(r.epochs[0].values,expected());
    assert.equal(r.execution.observedPullBasisConsumers,3);
    assert.equal(r.execution.observedPullBasisTerms,1);
    assert.equal(r.execution.observedPullBasisPrefixes,3);
    assert.equal(r.execution.observedPullBasisRows,n);
    assert.equal(r.execution.observedPullLawComparedRows,0);
    assert.equal(r.execution.observedPhysicalReads,2*n);
    u[7]="-117";
    r=d.run(p,req,{baseSequenceRevision:r.sequenceRevision,deltas:[{u:{length:u.length,edits:[[7,1,["-117"]]]}}]});
    assert.deepEqual(r.epochs[0].values,expected());
    assert.equal(r.execution.observedPullBasisRows,n/128);
    q[7]="111";
    r=d.run(p,req,{baseSequenceRevision:r.sequenceRevision,deltas:[{q:{length:n,edits:[[7,1,["111"]]]}}]});
    assert.deepEqual(r.epochs[0].values,expected());
    assert.equal(r.execution.observedPullBasisRows,0);
    const ordinary=runNativeSequenceDemand(p,req,{initial},{...options,observedPullMoments:false});
    assert.deepEqual(r.epochs[0].values,ordinary.epochs[0].values);
  }finally{d.close();}
});

test("non-polynomial lazy observed atoms remain intact while their coefficients share",()=>{
  const p=graph([
    "fn gather(x:int,i:int,t:ints)->int=x<0?ints_len(t):ints_get(t,x,-1);",
    "fn lookup(s:ints,t:ints)->ints=map_ints(gather,s,t);",
    "fn a(acc:int,x:int,i:int,t:ints)->int=acc+2*(x<0?ints_len(t):ints_get(t,x,ints_get(t,0,0)));",
    "fn b(sum:int,y:int,j:int,z:ints)->int=sum-3*(y<0?ints_len(z):ints_get(z,y,ints_get(z,0,0)));",
    "fn first(s:ints,t:ints,u:ints,v:ints)->int=fold(a,s,7,lookup(lookup(t,u),v));",
    "fn second(s:ints,t:ints,u:ints,v:ints)->int=fold(b,s,11,lookup(lookup(t,u),v));"
  ].join("\n")),n=2048,s=Array.from({length:n},(_,i)=>String([-1,0,1,2,4,255,256][i%7])),
    t=Array.from({length:256},(_,i)=>String(i%7-2)),u=["-1","0","2","3","999"],v=["11","-13","17","19","23","29"],
    initial={s,t,u,v},bindings={s:"s",t:"t",u:"u",v:"v"},req=[
      namedRequest("first",bindings),namedRequest("second",bindings)
    ],options={resources:false,maxMemoBytes:4*1024*1024};
  const get=(xs,i,f)=>i>=0n&&i<BigInt(xs.length)?BigInt(xs[Number(i)]):f;
  const expected=()=>{
    const project=(xs,input)=>input.map(x=>BigInt(x)<0n?String(xs.length):String(get(xs,BigInt(x),-1n))),
      lookup=project(v,project(u,t)),sum=s.reduce((a,x)=>a+(BigInt(x)<0n?BigInt(lookup.length):
        get(lookup,BigInt(x),get(lookup,0n,0n))),0n);
    return [7n+2n*sum,11n-3n*sum];
  };
  const d=createNativeRevisionDemand(options);
  try{
    let r=d.run(p,req,{initial});
    assert.deepEqual(r.epochs[0].values,expected());
    assert.equal(r.execution.observedPullBasisTerms,1);
    assert.equal(r.execution.observedPullBasisRows,n);
    function edit(name,at,remove,insert){
      const xs=initial[name],length=xs.length;
      xs.splice(at,remove,...insert);
      r=d.run(p,req,{baseSequenceRevision:r.sequenceRevision,deltas:[{[name]:{length,edits:[[at,remove,insert]]}}]});
      assert.deepEqual(r.epochs[0].values,expected());
    }
    edit("t",256,0,["-1"]);
    edit("u",0,1,["4","-1"]);
    edit("v",5,1,[]);
    edit("v",2,1,[String(1n<<180n)]);
  }finally{d.close();}
});

test("exact observed row-space basis combines different powers and survives coefficient revisions",()=>{
  // Two independent polynomials of four separate data moments.
  const weights=[[2,3],[-1,5],[7,-2],[1,1],[3,4],[5,1]],
    changed=weights.map(([a,b],i)=>[a+2*b+i,b-a-3]),
    source=ws=>[
      "fn gather(x:int,i:int,t:ints)->int=ints_get(t,x,-1);",
      "fn lookup(s:ints,t:ints)->ints=map_ints(gather,s,t);",
      ...ws.flatMap(([a,b],i)=>[
        "fn rank_step_"+i+"(acc:int,x:int,j:int,z:ints)->int=acc+("+2*a+")*ints_get(z,x,0)+("+3*a+")*ints_get(z,x,0)*ints_get(z,x,0)+("+5*b+")*j*ints_get(z,x,0)+("+7*b+")*j*j*ints_get(z,x,0);",
        "fn rank_root_"+i+"(s:ints,t:ints,u:ints)->int=fold(rank_step_"+i+",s,"+(i+7)+",lookup(t,u));"
      ])
    ].join("\n");
  let active=weights,p=graph(source(active));
  const n=8192,s=Array.from({length:n},(_,i)=>String(i)),t=s.slice(),
    u=s.map((_,i)=>String(i%37-19)),initial={s,t,u},
    req=weights.map((_,i)=>namedRequest("rank_root_"+i,{s:"s",t:"t",u:"u"})),
    resources=createNativeResourcePool({maxBytes:16*1024*1024}),
    options={resources,maxMemoBytes:12*1024*1024};
  const expected=()=>active.map(([a,b],k)=>s.reduce((sum,x,i)=>{
    const at=Number(x),v=at>=0&&at<t.length?BigInt(u[Number(t[at])]??-1):0n,j=BigInt(i);
    return sum+BigInt(a)*(2n*v+3n*v*v)+BigInt(b)*(5n*j*v+7n*j*j*v);
  },BigInt(k+7)));
  const ordinary=runNativeSequenceDemand(p,req,{initial},{resources:false,maxMemoBytes:12*1024*1024,observedPullSpan:false});
  assert.deepEqual(ordinary.epochs[0].values,expected());
  assert.equal(ordinary.execution.observedPullBasisTerms,4);
  const d=createNativeRevisionDemand(options);
  try{
    let r=d.run(p,req,{initial});
    assert.deepEqual(r.epochs[0].values,expected());
    assert.equal(r.execution.observedPullSpanGroups,1);
    assert.equal(r.execution.observedPullSpanRank,2);
    assert.equal(r.execution.observedPullSpanWidth,4);
    assert.equal(r.execution.observedPullBasisRows,2*n);
    p=graph(source(changed));active=changed;
    r=d.run(p,req,{baseSequenceRevision:r.sequenceRevision});
    assert.deepEqual(r.epochs[0].values,expected());
    assert.equal(r.execution.observedPullSpanRank,2);
    assert.equal(r.execution.observedPullBasisRows,0);
    assert.equal(r.execution.observedPhysicalReads,0);
    r=d.run(p,req.slice().reverse(),{baseSequenceRevision:r.sequenceRevision});
    assert.deepEqual(r.epochs[0].values,expected().reverse());
    assert.equal(r.execution.observedPullBasisRows,0);
    assert.ok(r.execution.observedPullSpanProofReuses>0);
    assert.equal(r.execution.observedPullSpanProofBuilds,0);
    assert.ok(r.execution.observedScalarPlanReuses>0);
    function edit(name,at,remove,insert){
      const xs=initial[name],length=xs.length;
      xs.splice(at,remove,...insert);
      r=d.run(p,req,{baseSequenceRevision:r.sequenceRevision,deltas:[{[name]:{length,edits:[[at,remove,insert]]}}]});
      assert.deepEqual(r.epochs[0].values,expected());
      assert.equal(resources.stats().pinnedBytes,0);
      return r.execution;
    }
    assert.equal(edit("u",17,1,["-117"]).observedPullBasisRows,2);
    edit("s",7,1,["-1"]);edit("s",9,0,["3"]);edit("s",10,1,[]);
    edit("u",3,1,[String(1n<<180n)]);
    d.resize(0);
    r=d.run(p,req,{baseSequenceRevision:r.sequenceRevision});
    assert.deepEqual(r.epochs[0].values,expected());
    assert.equal(r.execution.retainedBytes,0);
  }finally{d.close();}
  assert.equal(resources.stats().estimatedBytes,0);
});

test("large factored observed polynomials avoid distributive expansion and retain coefficient-free summaries",()=>{
  const factor="(ints_get(t,x,0)+j+1)",body=Array(6).fill(factor).join("*"),
    source=weights=>[
      "fn gather(x:int,i:int,t:ints)->int=ints_get(t,x,-1);",
      "fn lookup(s:ints,t:ints)->ints=map_ints(gather,s,t);",
      ...weights.flatMap((c,i)=>[
        "fn factored_step_"+i+"(a:int,x:int,j:int,t:ints)->int=a+("+c+")*("+body+")+"+(i+3)+";",
        "fn factored_root_"+i+"(s:ints,t:ints,u:ints)->int=fold(factored_step_"+i+",s,"+(i+7)+",lookup(t,u));"
      ])
    ].join("\n");
  let weights=[2,-3,5],p=graph(source(weights));
  const n=4096,s=Array.from({length:n},(_,i)=>String(i)),t=s.slice(),
    u=s.map((_,i)=>String(i%31-15)),initial={s,t,u},
    req=weights.map((_,i)=>namedRequest("factored_root_"+i,{s:"s",t:"t",u:"u"})),
    options={resources:false,maxMemoBytes:8*1024*1024};
  const expected=()=>{
    const sum=s.reduce((a,x,i)=>{
      const at=Number(x),v=at>=0&&at<t.length?BigInt(u[Number(t[at])]??-1):0n;
      return a+(v+BigInt(i)+1n)**6n;
    },0n);
    return weights.map((c,i)=>BigInt(i+7)+BigInt(c)*sum+BigInt(i+3)*BigInt(s.length));
  };
  const d=createNativeRevisionDemand(options);
  try{
    let r=d.run(p,req,{initial});
    assert.deepEqual(r.epochs[0].values,expected());
    assert.equal(r.execution.observedPullFactoredConsumers,3);
    assert.equal(r.execution.observedPullBasisTerms,1);
    assert.equal(r.execution.observedPullBasisRows,n);
    assert.equal(r.execution.observedPhysicalReads,2*n);
    weights=[19,7,-2];p=graph(source(weights));
    r=d.run(p,req,{baseSequenceRevision:r.sequenceRevision});
    assert.deepEqual(r.epochs[0].values,expected());
    assert.equal(r.execution.observedPullBasisRows,0);
    assert.equal(r.execution.observedPhysicalReads,0);
    u[17]=String(1n<<180n);
    r=d.run(p,req,{baseSequenceRevision:r.sequenceRevision,deltas:[{u:{length:n,edits:[[17,1,[u[17]]]]}}]});
    assert.deepEqual(r.epochs[0].values,expected());
    assert.equal(r.execution.observedPullBasisRows,1);
    s.splice(9,0,"-1");
    r=d.run(p,req,{baseSequenceRevision:r.sequenceRevision,deltas:[{s:{length:n,edits:[[9,0,["-1"]]]}}]});
    assert.deepEqual(r.epochs[0].values,expected());
    const ordinary=runNativeSequenceDemand(p,req,{initial},{...options,observedPullMoments:false});
    assert.deepEqual(r.epochs[0].values,ordinary.epochs[0].values);
  }finally{d.close();}
});

test("observed economy reuses established original laws before creating a redundant basis",()=>{
  const weights=[2,-3,5],source=ws=>[
    "fn gather(x:int,i:int,t:ints)->int=ints_get(t,x,-1);",
    "fn lookup(s:ints,t:ints)->ints=map_ints(gather,s,t);",
    ...ws.flatMap((c,i)=>[
      "fn econ_step_"+i+"(a:int,x:int,j:int,t:ints)->int=a+("+c+")*ints_get(t,x,0);",
      "fn econ_root_"+i+"(s:ints,t:ints,u:ints)->int=fold(econ_step_"+i+",s,"+(i+7)+",lookup(t,u));"
    ])
  ].join("\n"),p=graph(source(weights)),n=8192,
    s=Array.from({length:n},(_,i)=>String(i)),t=s.slice(),u=s.map((_,i)=>String(i%31-15)),
    initial={s,t,u},req=weights.map((_,i)=>namedRequest("econ_root_"+i,{s:"s",t:"t",u:"u"})),
    options={resources:false,maxMemoBytes:16*1024*1024};
  const expected=(ws=weights)=>{
    const sum=s.reduce((a,x)=>a+BigInt(u[Number(t[Number(x)])]),0n);
    return ws.map((c,i)=>BigInt(i+7)+BigInt(c)*sum);
  };
  for(const enabled of [false,true]){
    const d=createNativeRevisionDemand({...options,observedPullEconomy:enabled});
    try{
      let r;
      for(let i=0;i<req.length;i++){
        r=d.run(p,[req[i]],i?{baseSequenceRevision:r.sequenceRevision}:{initial});
        assert.deepEqual(r.epochs[0].values,[expected()[i]]);
      }
      r=d.run(p,req,{baseSequenceRevision:r.sequenceRevision});
      assert.deepEqual(r.epochs[0].values,expected());
      if(enabled){
        assert.equal(r.execution.observedPullEconomyDirect,3);
        assert.equal(r.execution.observedPullEconomyQuotedRows,3*n);
        assert.equal(r.execution.observedPullBasisRows,0);
        assert.equal(r.execution.observedPhysicalReads,0);
      }else{
        assert.equal(r.execution.observedPullBasisRows,n);
        assert.equal(r.execution.observedPhysicalReads,2*n);
      }
      // A change of the formulas destroys original-law identities, but
      // does not change the underlying coefficient-free mathematical sum.
      const next=[19,-7,11],revised=graph(source(next));
      r=d.run(revised,req,{baseSequenceRevision:r.sequenceRevision});
      assert.deepEqual(r.epochs[0].values,expected(next));
      assert.equal(r.execution.observedPullBasisTerms,1);
      r=d.run(revised,req.slice().reverse(),{baseSequenceRevision:r.sequenceRevision});
      assert.deepEqual(r.epochs[0].values,expected(next).reverse());
      assert.equal(r.execution.observedPullBasisRows,0);
      assert.equal(r.execution.observedPhysicalReads,0);
    }finally{d.close();}
  }
});

test("observed physical economy learns only from executed cold groups and preserves warm exact reuse",()=>{
  const p=graph([
    "fn gather(x:int,i:int,t:ints)->int=ints_get(t,x,-1);",
    "fn lookup(s:ints,t:ints)->ints=map_ints(gather,s,t);",
    ...[2,-3,5].flatMap((c,i)=>[
      "fn feedback_step_"+i+"(a:int,x:int,j:int,t:ints)->int=a+("+c+")*ints_get(t,x,0);",
      "fn feedback_root_"+i+"(s:ints,t:ints,u:ints)->int=fold(feedback_step_"+i+",s,"+(i+7)+",lookup(t,u));"
    ])
  ].join("\n")),n=8192,
    s=Array.from({length:n},(_,i)=>String(i)),t=s.slice(),u=s.map((_,i)=>String(i%37-19)),
    req=[0,1,2].map(i=>namedRequest("feedback_root_"+i,{s:"s",t:"t",u:"u"})),
    resources=createNativeResourcePool({maxBytes:32*1024*1024}),
    options={resources,maxMemoBytes:24*1024*1024};
  const expected=()=>{
    const sum=s.reduce((a,x)=>a+BigInt(u[Number(t[Number(x)])]),0n);
    return [7n+2n*sum,8n-3n*sum,9n+5n*sum];
  };
  const d=createNativeRevisionDemand(options);
  try{
    let r=d.run(p,req,{initial:{s,t,u}}),samples=r.execution.observedPullCostSamples;
    assert.deepEqual(r.epochs[0].values,expected());
    assert.equal(r.execution.observedPullBasisRows,n);
    for(let round=1;round<=4;round++){
      const inserted=s.map((_,i)=>String((i+round*7919)%n));
      s.splice(0,n,...inserted);
      r=d.run(p,req,{baseSequenceRevision:r.sequenceRevision,deltas:[{s:{length:n,edits:[[0,n,inserted]]}}]});
      assert.deepEqual(r.epochs[0].values,expected());
      assert.equal(r.execution.observedPullBasisRows,n);
      assert.equal(r.execution.observedPhysicalReads,2*n);
      assert.ok(r.execution.observedPullCostProfileBytes<64*1024);
      samples+=r.execution.observedPullCostSamples;
    }
    assert.ok(samples>=3,"real cold groups supply passive measurements");
    r=d.run(p,req,{baseSequenceRevision:r.sequenceRevision});
    assert.deepEqual(r.epochs[0].values,expected());
    assert.equal(r.execution.observedPullCostSamples,0);
    assert.equal(r.execution.observedPullBasisRows,0);
    assert.equal(r.execution.observedPhysicalReads,0);
    d.resize(0);
    r=d.run(p,req,{baseSequenceRevision:r.sequenceRevision});
    assert.deepEqual(r.epochs[0].values,expected());
    assert.equal(r.execution.observedPullCostSamples,0);
    assert.equal(r.execution.retainedBytes,0);
  }finally{d.close();}
  assert.equal(resources.stats().estimatedBytes,0);
  assert.equal(resources.stats().pinnedBytes,0);
});

test("sparse observed repair traverses only the union of exact consumer incidence masks",()=>{
  const p=graph([
    "fn gather(x:int,i:int,t:ints)->int=ints_get(t,x,-1);",
    "fn lookup(s:ints,t:ints)->ints=map_ints(gather,s,t);",
    "fn a(acc:int,x:int,j:int,t:ints)->int=acc+ints_get(t,x,0);",
    "fn b(acc:int,x:int,j:int,t:ints)->int=acc+2*ints_get(t,x+1,0);",
    "fn first(s:ints,t:ints,u:ints)->int=fold(a,s,7,lookup(t,u));",
    "fn second(s:ints,t:ints,u:ints)->int=fold(b,s,11,lookup(t,u));"
  ].join("\n")),n=8192,initial={s:Array.from({length:n},(_,i)=>String(i)),
    t:Array.from({length:n},(_,i)=>String(i)),u:Array.from({length:n},(_,i)=>String(i%37-19))},
    req=["first","second"].map(name=>namedRequest(name,{s:"s",t:"t",u:"u"}));
  for(const sparse of [false,true]){
    const s=initial.s.slice(),t=initial.t.slice(),u=initial.u.slice(),
      d=createNativeRevisionDemand({resources:false,maxMemoBytes:16*1024*1024,observedPullMoments:false,
        observedPullFeedback:false,observedSparseRepair:sparse});
    const expected=()=>{
      let a=7n,b=11n;
      for(const x of s){
        a+=BigInt(u[Number(t[Number(x)])]??0);
        b+=2n*BigInt(u[Number(t[Number(x)+1])]??0);
      }
      return [a,b];
    };
    try{
      let r=d.run(p,req,{initial:{s,t,u}});
      assert.deepEqual(r.epochs[0].values,expected());
      u[17]="-117";u[31]="311";
      r=d.run(p,req,{baseSequenceRevision:r.sequenceRevision,deltas:[{u:{length:n,edits:[[17,1,[u[17]]],[31,1,[u[31]]]]}}]});
      assert.deepEqual(r.epochs[0].values,expected());
      assert.equal(r.execution.observedPatchedRows,4);
      assert.equal(r.execution.observedRepairBlocks,2);
      if(sparse){
        assert.equal(r.execution.observedRepairVisitedRows,4);
        assert.ok(r.execution.observedRepairAvoidedRows>=60);
      }else{
        assert.ok(r.execution.observedRepairVisitedRows>=64);
        assert.equal(r.execution.observedRepairAvoidedRows,0);
      }
      u[127]="1234";u[128]="5678";
      r=d.run(p,req,{baseSequenceRevision:r.sequenceRevision,deltas:[{u:{length:n,edits:[[127,2,[u[127],u[128]]]]}}]});
      assert.deepEqual(r.epochs[0].values,expected());
      assert.equal(r.execution.observedPatchedRows,4);
      // The masks overlap at ordinal 127, so that driver position
      // is dispatched just once for both consumers.
      if(sparse)assert.equal(r.execution.observedRepairVisitedRows,3);
      r=d.run(p,req,{baseSequenceRevision:r.sequenceRevision});
      assert.deepEqual(r.epochs[0].values,expected());
      assert.equal(r.execution.observedRepairVisitedRows,0);
      assert.equal(r.execution.observedPhysicalReads,0);
    }finally{d.close();}
  }
});

test("observed physical economy learns localized repairs separately from complete cold work",()=>{
  const p=graph([
    "fn gather(x:int,i:int,t:ints)->int=ints_get(t,x,-1);",
    "fn lookup(s:ints,t:ints)->ints=map_ints(gather,s,t);",
    ...[2,-3,5].flatMap((c,i)=>[
      "fn repair_feedback_step_"+i+"(a:int,x:int,j:int,t:ints)->int=a+("+c+")*ints_get(t,x,0);",
      "fn repair_feedback_root_"+i+"(s:ints,t:ints,u:ints)->int=fold(repair_feedback_step_"+i+",s,"+(i+7)+",lookup(t,u));"
    ])
  ].join("\n")),n=8192,s=Array.from({length:n},(_,i)=>String(i)),t=s.slice(),
    u=s.map((_,i)=>String(i%37-19)),
    req=[0,1,2].map(i=>namedRequest("repair_feedback_root_"+i,{s:"s",t:"t",u:"u"})),
    resources=createNativeResourcePool({maxBytes:32*1024*1024}),
    d=createNativeRevisionDemand({resources,maxMemoBytes:24*1024*1024});
  const expected=()=>{
    const sum=u.reduce((a,x)=>a+BigInt(x),0n);
    return [7n+2n*sum,8n-3n*sum,9n+5n*sum];
  };
  try{
    let r=d.run(p,req,{initial:{s,t,u}});
    assert.deepEqual(r.epochs[0].values,expected());
    assert.equal(r.execution.observedPullRepairCostSamples,0);
    let samples=0,forecasts=0;
    for(let round=0;round<6;round++){
      const at=17+round*1024;u[at]=String(1234+round);
      r=d.run(p,req,{baseSequenceRevision:r.sequenceRevision,deltas:[{u:{length:n,edits:[[at,1,[u[at]]]]}}]});
      assert.deepEqual(r.epochs[0].values,expected());
      assert.equal(r.execution.observedPatchedRows,1);
      assert.equal(r.execution.observedRepairVisitedRows,1);
      assert.ok(r.execution.observedRepairAvoidedRows>0);
      samples+=r.execution.observedPullRepairCostSamples;
      forecasts+=r.execution.observedPullRepairCostForecasts;
    }
    assert.ok(samples>=3,"localized repairs supply comparable passive evidence");
    assert.ok(forecasts>0,"measured repair geometry supports a separate forecast");
    r=d.run(p,req,{baseSequenceRevision:r.sequenceRevision});
    assert.deepEqual(r.epochs[0].values,expected());
    assert.equal(r.execution.observedPullRepairCostSamples,0);
    assert.equal(r.execution.observedRepairVisitedRows,0);
    assert.equal(r.execution.observedPhysicalReads,0);
  }finally{d.close();}
  assert.equal(resources.stats().estimatedBytes,0);
  assert.equal(resources.stats().pinnedBytes,0);
});

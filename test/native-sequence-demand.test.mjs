import test from "node:test";
import assert from "node:assert/strict";
import {mkdtempSync,rmSync,writeFileSync} from "node:fs";
import path from "node:path";
import {tmpdir} from "node:os";
import {fileURLToPath} from "node:url";
import {Client} from "@modelcontextprotocol/client";
import {StdioClientTransport} from "../scripts/stdio-fixture.mjs";
import {compileNative,runNativeProgram} from "../src/native-language.mjs";
import {nativeGraphSchema} from "../src/native-program-codec.mjs";
import {applyNativeSequenceDelta} from "../src/native-sequence-delta.mjs";
import {runNativeSequenceDemand} from "../src/native-sequence-demand.mjs";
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
  assert.equal(r.epochs[0].execution.outputSnapshotElements,6);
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
  assert.equal(r.execution.summaryBuilds,2);
  assert.equal(r.execution.updatedSummaries,4);
  assert.equal(r.execution.deltaOffsetEvaluations,6);
  assert.equal(r.execution.fallbackFolds,9);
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
  const source="fn add(a:int,v:int,i:int)->int=a+v; fn total(xs:ints)->int=fold(add,xs,0);";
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
  }finally{await client.close();}
});

import test from "node:test";
import assert from "node:assert/strict";
import {mkdtempSync,writeFileSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {fileURLToPath} from "node:url";
import {execFileSync} from "node:child_process";
import {createNativeTensorBatchPortfolio} from "../src/native-tensor-portfolio.mjs";
import {compileNativeTensor,runNativeTensor,calibrateNativeTensorLocalPlacement} from "../src/native-tensor.mjs";
import {createNativeResourcePool} from "../src/native-resources.mjs";
import {openNativeExecutionKnowledge} from "../src/native-execution-knowledge.mjs";
import {createNativeWorkCoordinator} from "../src/native-work.mjs";

const model=compileNativeTensor("input x:f32(8,16);input w:f32(16,32);input b:f32(32);let a=matmul(x,w);output y=relu(add(a,b));"),
  bindings=seed=>Object.fromEntries(model.inputs.map((n,j)=>[n.name,Float32Array.from({length:n.shape.reduce((a,b)=>a*b,1)},(_,i)=>Math.fround(Math.sin(i*.19+j+seed)*.3))])),
  batch=seed=>[bindings(seed),bindings(seed),bindings(seed+1)],
  raw=a=>Buffer.from(a.buffer,a.byteOffset,a.byteLength),
  work=createNativeWorkCoordinator(undefined,false);
function verify(result,cases,m=model,outputs){
  assert.equal(result.results.length,cases.length);
  for(let i=0;i<cases.length;i++){
    const reference=runNativeTensor(m,cases[i],{outputs,backend:"js",reuseBuffers:false,outputFormat:"f32"});
    assert.deepEqual(Object.keys(result.results[i].outputs),Object.keys(reference.outputs));
    for(const [name,o] of Object.entries(reference.outputs))
      assert.ok(raw(o.data).equals(raw(result.results[i].outputs[name].data)),name+" "+i);
  }
}
function fixture(t){
  const directory=mkdtempSync(join(tmpdir(),"gs-tensor-portfolio-"));
  t.after(()=>rmSync(directory,{recursive:true,force:true}));
  return directory;
}
test("whole batch admission projects demanded inputs and preserves raw results and recurrence",()=>{
  const pool=createNativeResourcePool({maxBytes:4*1024*1024}),portfolio=createNativeTensorBatchPortfolio(model,{resources:pool,knowledge:false,memoBytes:65536}),
    cases=batch(1),before=Object.fromEntries(Object.entries(cases[0]).map(([k,v])=>[k,v.slice()])),result=portfolio.run(cases);
  verify(result,cases);assert.equal(result.selected,"prepared-auto");
  assert.deepEqual(result.inputRecurrence,[[0,0,2],[0,0,2],[0,0,2]]);
  assert.equal(result.metrics.memoHits,0);assert.equal(pool.stats().pinnedBytes,0);assert.equal(pool.stats().estimatedBytes,0);
  assert.equal(result.uniqueRequests,2);assert.equal(result.metrics.requestEvaluations,2);assert.equal(result.metrics.requestReuses,1);
  assert.equal(result.metrics.requestScalarProductsEliminated,8*16*32);
  assert.equal(result.results[1].metrics.batchReuse.sourceIndex,0);
  assert.equal(result.results[1].metrics.kernelCalls,0);
  assert.ok(result.routes.every(r=>!r.name.includes("memo")));
  const unchanged=result.results[1].outputs.y.data[0];
  result.results[0].outputs.y.data[0]=1234;
  assert.equal(result.results[1].outputs.y.data[0],unchanged);
  assert.equal(result.metrics.admittedInputBytes,2*portfolio.describe().inputBytes);
  assert.equal(result.metrics.inputSnapshotBytesAvoided,portfolio.describe().inputBytes);
  for(const name of Object.keys(before))assert.ok(raw(before[name]).equals(raw(cases[0][name])));
  const independent=portfolio.run([bindings(1),bindings(2),bindings(3)]);
  assert.notEqual(independent.caseKey,result.caseKey);
  assert.ok(independent.routes.every(r=>!r.name.includes("memo")));
  const graph=compileNativeTensor("input x:f32(4);input ignored:f32(4);output y=relu(x);output z=ignored;");
  const projected=createNativeTensorBatchPortfolio(graph,{outputs:["y"],resources:pool,knowledge:false,memoBytes:0}),
    special=[{x:new Float32Array([-0,NaN,Infinity,-2])}],p=projected.run(special);
  verify(p,special,graph,["y"]);assert.deepEqual(p.numericClass,[7]);
  assert.notEqual(p.caseKey,projected.run([{x:[0,1,2,3]}]).caseKey);
  assert.throws(()=>projected.run([{x:[1]}]),/wrong input length/);
  assert.equal(pool.stats().pinnedBytes,0);
  // Reusing an object does not authorize reusing its old content.
  const shared=new Float32Array([1,2,3,4]),changed=projected.run([{x:shared},{get x(){shared[0]=-9;return shared;}}]);
  assert.deepEqual(changed.inputRecurrence,[[0,1]]);
  assert.equal(changed.results[0].outputs.y.data[0],1);
  assert.equal(changed.results[1].outputs.y.data[0],0);
  assert.equal(pool.stats().estimatedBytes,0);
});
test("request equivalence is bit-exact on the demanded projection and preserves output ownership",()=>{
  const graph=compileNativeTensor("input x:f32(2);input ignored:f32(2);output a=x;output b=x;output c=relu(ignored);"),
    portfolio=createNativeTensorBatchPortfolio(graph,{outputs:["a","b"],knowledge:false,resources:false});
  const value=(zero,nan)=>new Float32Array(new Uint32Array([zero,nan]).buffer);
  const a=value(0,0x7fc00001),b=value(0x80000000,0x7fc00001),c=value(0,0x7fc00002);
  const cases=[a,b,new Float32Array(a),c,new Float32Array(b)].map((x,i)=>({x,ignored:[i,i]}));
  const result=portfolio.run(cases);
  verify(result,cases,graph,["a","b"]);
  assert.equal(result.uniqueRequests,3);assert.equal(result.metrics.requestEvaluations,3);
  assert.equal(result.metrics.requestReuses,2);
  assert.equal(result.results[2].metrics.batchReuse.sourceIndex,0);
  assert.equal(result.results[4].metrics.batchReuse.sourceIndex,1);
  for(const r of result.results)assert.equal(r.outputs.a.data,r.outputs.b.data);
  assert.notEqual(result.results[0].outputs.a.data,result.results[2].outputs.a.data);
  result.results[0].outputs.a.data[0]=9;
  assert.equal(result.results[2].outputs.a.data[0],0);
  assert.equal(result.results[4].outputs.a.data[0],-0);
});
test("actual paired whole-batch experiments persist and replay without storing input payloads",async t=>{
  const dir=fixture(t),pool=createNativeResourcePool({maxBytes:8*1024*1024}),knowledge=openNativeExecutionKnowledge(dir),
    options={resources:pool,knowledge,memoBytes:65536,samples:3,validationSamples:3},
    profile=calibrateNativeTensorLocalPlacement(model,bindings(1),{resources:pool,samples:3}),
    portfolio=createNativeTensorBatchPortfolio(model,{...options,localPlacement:{profile}});
  assert.ok(portfolio.describe().routes.some(r=>r.name==="measured-placement"));
  const trained=await portfolio.tune(batch(1),batch(19),{work});
  assert.equal(trained.status,"measured");assert.ok(trained.checkedValues>0&&trained.measurements>0);
  assert.ok(trained.trials.some(r=>r.status==="stored"));
  assert.ok(trained.trials.some(r=>r.route==="measured-placement"&&r.status==="stored"));
  assert.equal(pool.stats().estimatedBytes,0);
  const heldOut=batch(41),first=portfolio.run(heldOut),reopened=createNativeTensorBatchPortfolio(model,
    {...options,knowledge:openNativeExecutionKnowledge(dir),localPlacement:{profile}}),second=reopened.run(heldOut);
  verify(first,heldOut);verify(second,heldOut);assert.equal(first.caseKey,second.caseKey);assert.equal(first.selected,second.selected);
  assert.equal(first.routes.length,second.routes.length);
  const revision=knowledge.describe().revision,reused=await reopened.tune(batch(2),batch(11),{work});
  assert.equal(reused.status,"reused");assert.equal(knowledge.describe().revision,revision);
  assert.ok(reused.trials.every(r=>r.status==="reused"));
  assert.equal(pool.stats().pinnedBytes,0);
  await assert.rejects(portfolio.tune(batch(1),batch(1),{work}),/distinct validation/);
  await assert.rejects(portfolio.tune(batch(1),[bindings(1),bindings(2),bindings(3)],{work}),/matching recurrence/);
  assert.equal(pool.stats().pinnedBytes,0);
});
test("verified timing fixtures rank a memo route, but shared memory utility can make baseline preferable",t=>{
  // Synthetic receipts only test deterministic replay/ranking mechanics;
  // actual timing and numerical validation are tested independently above.
  // Distinct full requests share an actual contraction; a quotient
  // alone cannot eliminate it, so the existing memo still has a role.
  const common=bindings(7),cases=[common,{...common,b:bindings(8).b},{...common,b:bindings(9).b}];
  const dir=fixture(t),pool=createNativeResourcePool({maxBytes:256*1024,policy:"adaptive",halfLife:100000}),
    knowledge=openNativeExecutionKnowledge(dir),portfolio=createNativeTensorBatchPortfolio(model,{resources:pool,knowledge,memoBytes:65536}),
    initial=portfolio.run(cases),base=initial.routes.find(r=>r.name==="prepared-auto"),candidate=initial.routes.find(r=>r.name==="prepared-auto-eager-memo");
  assert.equal(initial.uniqueRequests,3);
  const context={key:initial.caseKey,choices:[base.id,candidate.id],objective:"latency",samples:3,validationSamples:3,minGainBps:500},
    receipt=ns=>Array.from({length:3},()=>({wallNs:ns,cpuNs:ns,work:cases.length}));
  const saved=knowledge.record({context,measurements:[receipt(1000000),receipt(100000)],validation:{route:candidate.id,samples:[receipt(1000000),receipt(100000)]}});
  assert.equal(saved.status,"stored");
  const [known,absent]=knowledge.lookupMany([context,{...context,key:"absent"}]);
  assert.equal(known.id,saved.id);assert.equal(absent,undefined);
  known.decision.selected="not-a-route";
  assert.equal(knowledge.lookup(context).decision.selected,candidate.id);
  const selected=portfolio.run(cases);verify(selected,cases);assert.equal(selected.selected,candidate.name);
  assert.equal(selected.selection,"validated-whole-batch");assert.ok(selected.metrics.memoHits>0);
  assert.equal(selected.metrics.requestReuses,0);
  assert.ok(selected.metrics.scalarProductsEliminated>0);
  const hot=pool.register("expensive-existing-cache",()=>0,{atomic:true,retainHistory:true});
  try{
    // Leaves enough free memory for the ordinary arena, but the memo
    // alternative would have to displace the measured resident cache.
    hot.run(()=>{hot.reserve(208*1024);hot.observe(1e10);});
    const constrained=portfolio.run(cases);verify(constrained,cases);
    assert.equal(constrained.selected,"prepared-auto");
    assert.equal(pool.stats().estimatedBytes,208*1024);
  }finally{hot.close();}
  assert.equal(pool.stats().pinnedBytes,0);
  const again=portfolio.run(cases);assert.equal(again.selected,candidate.name);verify(again,cases);
});
test("optional tuning defers under CPU or useful-memory pressure and never leaks a lease",async t=>{
  const dir=fixture(t),knowledge=openNativeExecutionKnowledge(dir),pool=createNativeResourcePool({maxBytes:4*1024*1024}),
    coordinator=createNativeWorkCoordinator(undefined,{maxConcurrent:1}),portfolio=createNativeTensorBatchPortfolio(model,{resources:pool,knowledge,memoBytes:65536});
  await coordinator.compute(async()=>{
    const r=await portfolio.tune(batch(1),batch(2),{work:coordinator});
    assert.equal(r.status,"deferred");assert.equal(r.reason,"compute-busy");
  });
  assert.equal(pool.stats().pinnedBytes,0);assert.equal(knowledge.describe().revision,0);
  const hot=pool.register("valuable",()=>0,{atomic:true,retainHistory:true});
  try{
    hot.run(()=>{hot.reserve(pool.budget()-1024);hot.observe(1e12);});
    const r=await portfolio.tune(batch(1),batch(2),{work});
    assert.equal(r.status,"deferred");assert.equal(pool.stats().estimatedBytes,pool.budget()-1024);
  }finally{hot.close();}
  assert.equal(pool.stats().pinnedBytes,0);
  const tiny=createNativeTensorBatchPortfolio(model,{resources:pool,knowledge:false,workspaceCapacityBytes:1});
  assert.throws(()=>tiny.run(batch(1)),/no admitted tensor batch route/);
  assert.equal(pool.stats().estimatedBytes,0);
});
test("CLI and native tensor MCP share the same batch evidence and execution entry point",async t=>{
  const {Client}=await import("../src/zero-dep-mcp-client.mjs"),{StdioClientTransport}=await import("../scripts/dev-js-tests/stdio-fixture.mjs");
  const dir=fixture(t),file=join(dir,"model.gs"),requestFile=join(dir,"request.json"),research=join(dir,"research"),
    root=fileURLToPath(new URL("../",import.meta.url)),cli=join(root,"src/cli.mjs"),source="input x:f32(4);output y=relu(x);",
    cases=[{x:[1,-2,3,-4]},{x:[1,-2,3,-4]}],validationCases=[{x:[-1,2,-3,4]},{x:[-1,2,-3,4]}],
    options={memoBytes:0,samples:3,validationSamples:3};
  writeFileSync(file,source);
  const call=request=>{
    writeFileSync(requestFile,JSON.stringify(request));
    return JSON.parse(execFileSync(process.execPath,[cli,"native-tensor-batch",file,requestFile,"--evolution-store",research],{encoding:"utf8"}));
  };
  const client=new Client({name:"tensor-batch-test",version:"1"});
  try{
    const description=call({op:"describe",options});assert.ok(description.routes.length>1);
    const trained=call({op:"tune",cases,validationCases,options});
    assert.equal(trained.status,"measured");
    const cliResult=call({op:"run",cases,options});
    assert.deepEqual(cliResult.results.map(x=>x.outputs.y.data),[[1,0,3,0],[1,0,3,0]]);
    await client.connect(new StdioClientTransport({command:process.execPath,args:[join(root,"src/mcp-stdio.mjs"),"--native-tensor",file,"--evolution-store",research]}));
    const r=await client.callTool({name:"gs_tensor_batch",arguments:{request:{op:"run",cases,options}}});
    assert.notEqual(r.isError,true,JSON.stringify(r));assert.deepEqual(r.structuredContent.results.map(x=>x.outputs),cliResult.results.map(x=>x.outputs));
    assert.equal(r.structuredContent.caseKey,cliResult.caseKey);assert.equal(r.structuredContent.selected,cliResult.selected);
    const reused=await client.callTool({name:"gs_tensor_batch",arguments:{request:{op:"tune",cases,validationCases,options}}});
    assert.notEqual(reused.isError,true,JSON.stringify(reused));assert.equal(reused.structuredContent.status,"reused");
  }finally{await client.close();}
});

test("a pinned workspace can return unused capacity without relinquishing its live remainder",()=>{
  const pool=createNativeResourcePool({maxBytes:128}),lease=pool.reserveWorkspace("dense-snapshots",96);
  assert.equal(lease.status,"reserved");assert.equal(lease.bytes,96);
  lease.shrink(32);assert.equal(lease.bytes,32);assert.equal(pool.stats().pinnedBytes,32);
  assert.equal(pool.quoteWorkspace(96).feasible,true);
  assert.throws(()=>lease.shrink(33),/workspace shrink/);
  lease.release();assert.equal(pool.stats().estimatedBytes,0);
  assert.throws(()=>lease.shrink(0),/workspace shrink/);
});

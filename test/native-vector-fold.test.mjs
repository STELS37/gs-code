import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {availableParallelism} from "node:os";
import {compileNative,runNativeProgram,validateNativeProgram} from "../src/native-language.mjs";
import {nativeGraphSchema} from "../src/native-program-codec.mjs";
import {compileNativeModule,describeNativeOptimization} from "../src/native-codegen.mjs";
import {nativeCollectionPlans} from "../src/native-collection-opt.mjs";
import {synthesizeVectorFold,verifyVectorFoldPlan,summarizeVectorFold,applyVectorFold,executeVectorFold} from "../src/native-sequence-demand.mjs";
import {applyExactMatrix,multiplyExactMatrices,identityExactMatrix,powerExactMatrix} from "../src/native-sequence-demand.mjs";
import {runNativeAffineFold,describeNativeAffineFold} from "../src/native-edit-session.mjs";
const source=readFileSync(new URL("../examples/native-vector-fold.gs",import.meta.url),"utf8"),program=compileNative(source);
const fn=(n,p=program)=>p.functions.find(f=>f.name===n);
const load=async r=>(await import("data:text/javascript,"+encodeURIComponent(r.source))).nativeFunctions;
const seeded=n=>{let s=0x568d12b3;return Array.from({length:n},()=>BigInt((s=(Math.imul(s,1664525)+1013904223)>>>0)%101)-50n);};
test("independent row verifier proves vector coefficients and rejects forged sparse matrices",()=>{
  for(const name of ["coupled","drift","variable","reset"]){
    const step=fn(name),plan=synthesizeVectorFold(step);
    assert.equal(plan.width,2);assert.deepEqual(verifyVectorFoldPlan(step,plan),plan.evidence);
    assert.equal(synthesizeVectorFold(step),plan);
    const bad=structuredClone(plan);bad.rows[0][0][1][0][0]="1234567";
    assert.throws(()=>verifyVectorFoldPlan(step,bad),/refinement/);
    assert.throws(()=>verifyVectorFoldPlan(step,{...plan,fixedMultiplier:!plan.fixedMultiplier}),/classification/);
    assert.throws(()=>verifyVectorFoldPlan(step,{...plan,key:"wrong"}),/identity/);
    const bottom=structuredClone(plan);bottom.rows[2]=[];
    assert.throws(()=>verifyVectorFoldPlan(step,bottom),/constant coordinate/);
  }
  assert.equal(synthesizeVectorFold(fn("coupled")).fixedMultiplier,true);
  assert.equal(synthesizeVectorFold(fn("drift")).constantTransfer,true);
  assert.equal(synthesizeVectorFold(fn("variable")).fixedMultiplier,false);
  assert.equal(synthesizeVectorFold(fn("reset")).zeroMultiplier,true);
  const p=compileNative("fn nonlinear(a:ints,v:int,i:int)->ints=ints(ints_get(a,0,0)*ints_get(a,1,0),v);fn partial(a:ints,v:int,i:int)->ints requires v>=0=ints(v,i);fn dynamic(a:ints,v:int,i:int)->ints=ints(ints_get(a,v,0));");
  for(const name of ["nonlinear","partial","dynamic"])assert.equal(synthesizeVectorFold(fn(name,p)),undefined);
});
test("shared sparse exact operators compose in order and agree with an independent dense implementation",()=>{
  let seed=419;const next=()=>BigInt((seed=(Math.imul(seed,1664525)+1013904223)>>>0)%11)-5n;
  const sparse=a=>a.map(row=>row.flatMap((v,i)=>v===0n?[]:[[i,v]]));
  const dense=a=>a.map(row=>Array.from({length:a.length},(_,i)=>row.find(([j])=>i===j)?.[1]??0n));
  const product=(a,b)=>a.map(row=>b[0].map((_,j)=>row.reduce((s,v,k)=>s+v*b[k][j],0n)));
  const apply=(a,x)=>a.map(row=>row.reduce((s,v,i)=>s+v*x[i],0n));
  for(let k=0;k<40;k++){
    const w=1+k%5,A=Array.from({length:w},()=>Array.from({length:w},next)),B=A.map(r=>r.map(next)),C=A.map(r=>r.map(next)),x=A.map(next);
    const a=sparse(A),b=sparse(B),c=sparse(C);
    assert.deepEqual(dense(multiplyExactMatrices(a,b)),product(A,B));
    assert.deepEqual(multiplyExactMatrices(multiplyExactMatrices(c,b),a),multiplyExactMatrices(c,multiplyExactMatrices(b,a)));
    assert.deepEqual(applyExactMatrix(multiplyExactMatrices(b,a),x),apply(B,apply(A,x)));
    let p=identityExactMatrix(w);for(let n=0;n<8;n++){assert.deepEqual(powerExactMatrix(a,BigInt(n)),p);p=multiplyExactMatrices(a,p);}
  }
});
test("portable vector folds preserve arbitrary seeds, signs, captures, lengths and global indices",async()=>{
  const report=compileNativeModule(program),fast=await load(report),plain=await load(compileNativeModule(program,{collections:false}));
  assert.deepEqual(report.optimization,describeNativeOptimization(program));
  assert.equal(report.optimization.composedFolds,2);
  assert.ok(report.optimization.changes.some(c=>c.function==="accumulated"&&c.source==="length-only"&&c.demand==="state-power"));
  assert.ok(report.optimization.changes.some(c=>c.function==="packed"&&c.width===2&&c.demand==="vector-affine-composition"));
  const seeds=[[],[1n],[3n,-7n],[2n,3n,5n]];
  for(const n of [0,1,2,127,128,255,256,257,511,512,513,1024]){
    const x=seeded(n);
    for(const s of seeds){
      for(const k of [-3n,-1n,0n,1n,2n,4294967296n]){
        assert.deepEqual(fast.packed(x,s,k),plain.packed(x,s,k));
      }
      for(const name of ["accumulated","last"])assert.deepEqual(fast[name](x,s),plain[name](x,s));
    }
  }
  const x=seeded(4096),s=[3n,5n],k=4294967296n,plan=synthesizeVectorFold(fn("coupled")),metrics={};
  const summary=summarizeVectorFold(plain.coupled,x,[k],plan,0,0,metrics);
  assert.deepEqual(applyVectorFold(summary,s),plain.packed(x,s,k));assert.equal(metrics.blocks,32);assert.equal(metrics.compositions,31);assert.ok(metrics.maxLiveSummaries<=6);
  const n=131072,drift=synthesizeVectorFold(fn("drift")),clock={},values=Array(n).fill(0n);
  const got=executeVectorFold(plain.drift,values,[3n,5n],[],drift,clock),N=BigInt(n);
  assert.deepEqual(got,[3n+7n*N+3n*N*(N-1n)/2n,5n+3n*N]);assert.ok(clock.matrixProducts<=2*Math.ceil(Math.log2(n))+2);
});
test("vector workers compose data-dependent noncommuting matrices across true chunk boundaries",async()=>{
  const workers=Math.min(4,availableParallelism()),x=seeded(513);
  for(const schema of ["gs-code/native-v0",nativeGraphSchema]){
    const p=compileNative(source,{schema});
    for(const s of [[],[2n,3n,5n],[3n,5n]]){
      const args={x,s,k:2n},r=await runNativeAffineFold(p,"transform",args,{workers});
      assert.deepEqual(r.result,runNativeProgram(p,"transform",args));assert.equal(r.evidence.status,"verified");
      if(workers>1){assert.equal(r.execution.workers,workers);assert.equal(r.execution.stateWidth,2);assert.equal(r.execution.initialSteps,s.length===2?0:1);assert.equal(r.execution.copiedInputElements,x.length-r.execution.initialSteps);assert.equal(r.execution.chunks[0].start,r.execution.initialSteps);assert.equal(r.execution.chunks.at(-1).end,x.length);}
    }
  }
  const p=compileNative("fn step(a:ints,v:int,i:int)->ints=ints((v-65)*ints_get(a,0,0)+i,ints_get(a,0,0)-v);fn f(x:text,s:ints)->ints=fold(step,x,s);");
  const args={x:"A\ud800B🙂\u0000".repeat(43),s:[1n]},r=await runNativeAffineFold(p,"f",args,{workers});
  assert.deepEqual(r.result,runNativeProgram(p,"f",args));
  const d=await runNativeAffineFold(program,"accumulated",{x,s:[3n,5n]},{workers});
  assert.equal(d.execution.strategy,"local");assert.deepEqual(d.result,runNativeProgram(program,"accumulated",{x,s:[3n,5n]}));
  assert.equal(describeNativeAffineFold(program,"transform").width,2);
});
test("eager admission and shape-dependent prefix remain exact",async()=>{
  const p=compileNative("fn step(a:ints,v:int,i:int)->ints=ints(v,i);fn partial(v:int,i:int)->int requires v>=0=v;fn f(x:ints)->ints=fold(step,map_ints(partial,x),ints(9));fn non(a:ints,v:int,i:int)->ints=ints(ints_get(a,0,0)*ints_get(a,0,0)+v);fn g(x:ints)->ints=fold(non,x,ints(1));");
  await assert.rejects(runNativeAffineFold(p,"f",{x:[-1]},{workers:2}),e=>e.callee==="partial");
  const r=await runNativeAffineFold(p,"g",{x:[1,2,3]},{workers:2});
  assert.equal(r.status,"not-applicable");assert.deepEqual(r.result,runNativeProgram(p,"g",{x:[1,2,3]}));
  const old=compileNative("fn step(a:ints,v:int,i:int)->ints=ints(2*ints_get(a,0,0)+v);fn f(x:ints,s:ints)->ints=fold(step,x,s);fn g(x:int)->int=x+1;");
  const plans=nativeCollectionPlans(old),before=plans.get(old.functions[1]),unrelated=plans.get(old.functions[2]);
  const step=compileNative("fn step(a:ints,v:int,i:int)->ints=ints(3*ints_get(a,0,0)+v);").functions[0],
    changed=validateNativeProgram({schema:old.schema,functions:[step,...old.functions.slice(1)]});
  assert.notEqual(nativeCollectionPlans(changed).get(changed.functions[1]),before);
  assert.equal(nativeCollectionPlans(changed).get(changed.functions[2]),unrelated);
});

test("existing CLI and MCP execute vector fold workers with unchanged program identity",async()=>{
  const {mkdtempSync,writeFileSync,rmSync}=await import("node:fs"),{tmpdir}=await import("node:os"),
    {join}=await import("node:path"),{fileURLToPath}=await import("node:url"),{execFileSync}=await import("node:child_process"),
    {Client}=await import("../src/zero-dep-mcp-client.mjs"),{StdioClientTransport}=await import("../scripts/dev-js-tests/stdio-fixture.mjs");
  const root=fileURLToPath(new URL("../",import.meta.url)),file=join(root,"examples/native-vector-fold.gs"),dir=mkdtempSync(join(tmpdir(),"gs-vector-api-")),args=join(dir,"args.json"),
    client=new Client({name:"gs-vector-test",version:"1.0.0"}),input={x:seeded(33).map(String),s:["3","5"],k:"2"};
  try{
    writeFileSync(args,JSON.stringify(input));
    const plain=JSON.parse(execFileSync(process.execPath,[join(root,"src/cli.mjs"),"native-run",file,"transform",args],{encoding:"utf8"}));
    const parallel=JSON.parse(execFileSync(process.execPath,[join(root,"src/cli.mjs"),"native-run",file,"transform",args,"--workers","2"],{encoding:"utf8"}));
    assert.deepEqual(parallel.value,plain.value);assert.equal(parallel.status,"verified");
    await client.connect(new StdioClientTransport({command:process.execPath,args:[join(root,"src/mcp-stdio.mjs"),"--native",file,"--evolution-store",join(dir,"research")]}));
    const call=async(name,args)=>{const r=await client.callTool({name,arguments:args});assert.ok(!r.isError,JSON.stringify(r));return r.structuredContent;};
    const {revision}=await call("gs_native_status",{});
    const r=await call("gs_native_run",{expectedRevision:revision,function:"transform",arguments:input,workers:2});
    assert.deepEqual(r.value,plain.value);assert.equal(r.evidence.width,2);assert.equal(r.revision,revision);
    assert.equal((await call("gs_native_status",{})).revision,revision);
  }finally{await client.close();rmSync(dir,{recursive:true,force:true});}
});

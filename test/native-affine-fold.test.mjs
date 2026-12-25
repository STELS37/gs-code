import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync,writeFileSync,mkdtempSync,rmSync} from "node:fs";
import {availableParallelism,tmpdir} from "node:os";
import {join} from "node:path";
import {fileURLToPath} from "node:url";
import {execFileSync} from "node:child_process";
import {Client} from "../src/zero-dep-mcp-client.mjs";
import {StdioClientTransport} from "../scripts/dev-js-tests/stdio-fixture.mjs";
import {compileNative,runNativeProgram,validateNativeProgram} from "../src/native-language.mjs";
import {nativeGraphSchema} from "../src/native-program-codec.mjs";
import {compileNativeModule,describeNativeOptimization} from "../src/native-codegen.mjs";
import {nativeCollectionPlans} from "../src/native-collection-opt.mjs";
import {synthesizeAffineFold,verifyAffineFoldPlan,affineFoldFactor,composeAffineTransfers,applyAffineTransfer,summarizeAffineFold} from "../src/native-fold-synthesis.mjs";
import {describeNativeAffineFold,runNativeAffineFold} from "../src/native-fold-parallel.mjs";

const source=readFileSync(new URL("../examples/native-affine-fold.gs",import.meta.url),"utf8"),program=compileNative(source);
const byName=(p,n)=>p.functions.find(f=>f.name===n);
const load=async r=>(await import("data:text/javascript,"+encodeURIComponent(r.source))).nativeFunctions;
const seeded=n=>{let s=0x3817ef29;return Array.from({length:n},()=>BigInt((s=(Math.imul(s,1664525)+1013904223)>>>0)%101)-50n);};
test("affine synthesis separates exact coefficients, proves ordered composition, rejects forged plans",()=>{
  for(const name of ["digit","variable","scale"]){
    const fn=byName(program,name),p=synthesizeAffineFold(fn);
    assert.equal(p.evidence.status,"verified");
    assert.deepEqual(verifyAffineFoldPlan(fn,p),p.evidence);
    assert.equal(synthesizeAffineFold(fn),p);
    assert.throws(()=>verifyAffineFoldPlan(fn,{...p,fixedMultiplier:!p.fixedMultiplier}),/classification/);
    assert.throws(()=>verifyAffineFoldPlan(fn,{...p,offset:{op:"literal",type:"int",value:"12345"}}),/refinement/);
    assert.throws(()=>verifyAffineFoldPlan(fn,{...p,key:"incorrect"}),/identity/);
  }
  assert.equal(synthesizeAffineFold(byName(program,"digit")).fixedMultiplier,true);
  assert.equal(synthesizeAffineFold(byName(program,"variable")).fixedMultiplier,false);
  assert.equal(synthesizeAffineFold(byName(program,"scale")).zeroOffset,true);
  const p=compileNative("fn nonlinear(a:int,v:int,i:int)->int=a*a+v; fn partial(a:int,v:int,i:int)->int requires v>=0=a+v; fn cancel(a:int,v:int,i:int)->int=a*a-a*a+v*a+i;");
  assert.equal(synthesizeAffineFold(byName(p,"nonlinear")),undefined);
  assert.equal(synthesizeAffineFold(byName(p,"partial")),undefined);
  assert.ok(synthesizeAffineFold(byName(p,"cancel")));
  const x={multiplier:2n,offset:3n},y={multiplier:5n,offset:7n},z={multiplier:-3n,offset:1n};
  assert.notDeepEqual(composeAffineTransfers(x,y),composeAffineTransfers(y,x));
  assert.deepEqual(composeAffineTransfers(composeAffineTransfers(x,y),z),composeAffineTransfers(x,composeAffineTransfers(y,z)));
  assert.equal(applyAffineTransfer(composeAffineTransfers(x,y),11n),applyAffineTransfer(y,applyAffineTransfer(x,11n)));
});
test("portable compiler selects balanced fixed-multiplier composition and preserves exact edge cases",async()=>{
  const report=compileNativeModule(program),fast=await load(report),plain=await load(compileNativeModule(program,{collections:false}));
  assert.deepEqual(report.optimization,describeNativeOptimization(program));
  assert.equal(report.optimization.composedFolds,1);
  assert.ok(report.optimization.changes.some(c=>c.function==="pack"&&c.method==="fold-composition"));
  // The value-independent scale step has the stronger length-only
  // counted recurrence. It must not read the collection's elements.
  assert.ok(report.optimization.changes.some(c=>c.function==="power"&&c.method==="state-recurrence"&&c.source==="length-only"&&c.removedFullPasses===1));
  for(const n of [0,1,2,127,128,255,256,257,511,512,513,1024]){
    const x=seeded(n);
    for(const k of [-3n,-1n,0n,1n,2n,16n,4294967296n]){
      const expected=plain.pack(x,k);
      assert.equal(fast.pack(x,k),expected);
      assert.equal(fast.pack(x,k),runNativeProgram(program,"pack",{x,k}));
      assert.equal(fast.power(x,k,-7n),plain.power(x,k,-7n));
      assert.equal(fast.power(x,k,0n),0n);
    }
  }
  const x=seeded(16384),k=4294967296n,metrics={},step=plain.digit;
  const r=summarizeAffineFold(step,x,[k],affineFoldFactor(step,[k],1),1,0,metrics);
  assert.equal(applyAffineTransfer(r,3n),fast.pack(x,k));
  assert.equal(metrics.blocks,128);assert.equal(metrics.compositions,127);assert.ok(metrics.maxLiveSummaries<=8);
  const huge=10n**90n;
  assert.equal(fast.pack([huge,-huge],huge),plain.pack([huge,-huge],huge));
});
test("fixed and variable transfers preserve global indices across actual worker chunks",async()=>{
  const workers=Math.min(4,availableParallelism());
  for(const schema of ["gs-code/native-v0",nativeGraphSchema]){
    const p=compileNative(source,{schema}),x=seeded(513);
    for(const [name,args] of [["pack",{x,k:4294967296n}],["transform",{x,k:3n,s:-123n}]]){
      const r=await runNativeAffineFold(p,name,args,{workers});
      assert.equal(r.result,runNativeProgram(p,name,args));
      assert.equal(r.evidence.status,"verified");
      if(workers>1){
        assert.equal(r.execution.strategy,"ordered-affine-workers");
        assert.equal(r.execution.workers,workers);assert.equal(r.execution.copiedInputElements,x.length);
        assert.equal(r.execution.chunks[0].start,0);assert.equal(r.execution.chunks.at(-1).end,x.length);
      }
    }
  }
  const p=compileNative("fn step(a:int,v:int,i:int)->int=(v-65)*a+i; fn f(x:text)->int=fold(step,x,3);");
  const x="A\ud800B🙂\u0000".repeat(43),r=await runNativeAffineFold(p,"f",{x},{workers});
  assert.equal(r.result,runNativeProgram(p,"f",{x}));
  assert.equal((await runNativeAffineFold(program,"pack",{x:[],k:2},{workers:4})).result,3n);
  assert.equal((await runNativeAffineFold(program,"pack",{x:[1,2,3],k:2})).execution.strategy,"local");
});
test("eager operands, contracts and ineligible nonlinear folds preserve their original behavior",async()=>{
  const p=compileNative(`
    fn step(a:int,v:int,i:int,k:int)->int=k*a+v+i;
    fn partial(v:int,i:int)->int requires v>=0=v;
    fn capture(k:int)->int requires k>0=k;
    fn mapped(x:ints,k:int)->int=fold(step,map_ints(partial,x),3,capture(k));
    fn outer(x:ints,k:int)->int requires k>0=fold(step,x,3,k);
    fn non(a:int,v:int,i:int)->int=a*a+v;
    fn fallback(x:ints)->int=fold(non,x,0);
    fn guarded(a:int,v:int,i:int)->int requires v>=0=a+v;
    fn guarded_fold(x:ints)->int=fold(guarded,x,0);
  `),fast=await load(compileNativeModule(p));
  assert.throws(()=>fast.mapped([-1n],-1n),e=>e.callee==="partial");
  assert.throws(()=>fast.mapped([],0n),e=>e.callee==="capture");
  await assert.rejects(runNativeAffineFold(p,"mapped",{x:[-1],k:-1},{workers:2}),e=>e.callee==="partial");
  await assert.rejects(runNativeAffineFold(p,"mapped",{x:[],k:0},{workers:2}),e=>e.callee==="capture");
  await assert.rejects(runNativeAffineFold(p,"outer",{x:[],k:0},{workers:2}),/precondition/);
  assert.equal(describeNativeAffineFold(p,"fallback").status,"not-applicable");
  const r=await runNativeAffineFold(p,"fallback",{x:[1,2,3]},{workers:4});
  assert.equal(r.status,"not-applicable");assert.equal(r.result,runNativeProgram(p,"fallback",{x:[1,2,3]}));
  await assert.rejects(runNativeAffineFold(p,"guarded_fold",{x:[-1]},{workers:2}),e=>e.callee==="guarded");
});
test("a changed affine coefficient invalidates the dependent plan, preserving unrelated cached plans",()=>{
  const before=compileNative("fn step(a:int,v:int,i:int)->int=2*a+v; fn f(x:ints)->int=fold(step,x,0);fn g(x:int)->int=x+1;");
  const plans=nativeCollectionPlans(before),f=plans.get(before.functions[1]),g=plans.get(before.functions[2]);
  assert.equal(f.changes[0].method,"fold-composition");
  const step=compileNative("fn step(a:int,v:int,i:int)->int=3*a+v;").functions[0],
    after=validateNativeProgram({schema:before.schema,functions:[step,...before.functions.slice(1)]});
  assert.notEqual(nativeCollectionPlans(after).get(after.functions[1]),f);
  assert.equal(nativeCollectionPlans(after).get(after.functions[2]),g);
});
test("native CLI and MCP expose actual fold execution without changing program revision",async()=>{
  const root=fileURLToPath(new URL("../",import.meta.url)),file=join(root,"examples/native-affine-fold.gs"),
    dir=mkdtempSync(join(tmpdir(),"gs-affine-fold-api-")),args=join(dir,"args.json"),
    client=new Client({name:"gs-affine-test",version:"1.0.0"}),x=seeded(17).map(String);
  try{
    writeFileSync(args,JSON.stringify({x,k:2,s:7}));
    const plain=JSON.parse(execFileSync(process.execPath,[join(root,"src/cli.mjs"),"native-run",file,"transform",args],{encoding:"utf8"}));
    const parallel=JSON.parse(execFileSync(process.execPath,[join(root,"src/cli.mjs"),"native-run",file,"transform",args,"--workers","2"],{encoding:"utf8"}));
    assert.equal(plain.value,parallel.value);assert.equal(parallel.status,"verified");
    await client.connect(new StdioClientTransport({command:process.execPath,args:[join(root,"src/mcp-stdio.mjs"),"--native",file,"--evolution-store",join(dir,"research")]}));
    const call=async(name,args)=>{const r=await client.callTool({name,arguments:args});assert.ok(!r.isError,JSON.stringify(r));return r.structuredContent;};
    const head=await call("gs_native_status",{}),revision=head.revision;
    const r=await call("gs_native_run",{expectedRevision:revision,function:"transform",arguments:{x,k:2,s:7},workers:2});
    assert.equal(r.value,plain.value);assert.equal(r.status,"verified");assert.equal(r.revision,revision);
    assert.equal((await call("gs_native_status",{})).revision,revision);
  }finally{await client.close();rmSync(dir,{recursive:true,force:true});}
});

test("exact integer row-space basis is canonical and reconstructs rational weights",async()=>{
  const {exactIntegerRowBasis}=await import("../src/native-exact-matrix.mjs");
  const base=[[2n,1n,4n],[0n,3n,1n],[4n,5n,9n]],p=exactIntegerRowBasis(base);
  assert.deepEqual(p.basis,[[6n,0n,11n],[0n,3n,1n]]);
  assert.deepEqual(exactIntegerRowBasis(base.slice().reverse()).basis,p.basis);
  assert.equal(p.recipes[0].denominator,3n);
  let state=17;
  const random=()=>BigInt((state=(Math.imul(state,1664525)+1013904223)>>>0)%29)-14n;
  for(let trial=0;trial<80;trial++){
    const generators=Array.from({length:3},()=>Array.from({length:7},random)),
      rows=Array.from({length:6},()=>{
        const weights=generators.map(random);
        return generators[0].map((_,j)=>generators.reduce((a,r,i)=>a+weights[i]*r[j],0n));
      });
    const p=exactIntegerRowBasis(rows);
    assert.ok(p&&p.basis.length<=3);
    assert.deepEqual(exactIntegerRowBasis(rows.slice().reverse()).basis,p.basis);
    for(let i=0;i<rows.length;i++)for(let j=0;j<7;j++){
      const {weights,denominator}=p.recipes[i];
      assert.equal(p.basis.reduce((a,r,k)=>a+weights[k]*r[j],0n),rows[i][j]*denominator);
    }
  }
});

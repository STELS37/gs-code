import test from "node:test";
import assert from "node:assert/strict";
import {compileNative,runNativeProgram,validateNativeProgram} from "../src/native-language.mjs";
import {compileNativeModule,describeNativeOptimization} from "../src/native-codegen.mjs";
import {nativeProgramArithmeticPlans} from "../src/native-arithmetic-opt.mjs";
import {applyNativeEdits,nativeNode} from "../src/native-edit-session.mjs";

const load=async p=>(await import("data:text/javascript,"+encodeURIComponent(compileNativeModule(p).source))).nativeFunctions;
const source=`
fn product(x:int,y:int) -> int = x*y;
fn cancel(x:int,y:int) -> int = product(x,y)+y-product(x,y);
fn plus(x:int) -> int = x+1;
fn forwarded(x:int) -> int = plus(x);
fn delta(x:int) -> int = forwarded(x)-x;
fn twice(x:int) -> int = plus(x)+plus(x);
fn product_square(x:int,y:int) -> int = product(x,y)*product(x,y);
fn partial(x:int) -> int requires x>=0 = x+1;
fn zero(x:int) -> int = partial(x)*0;
fn via_partial(x:int) -> int = partial(x)-x;
fn unused(x:int,y:int) -> int = x;
fn strict_arg(x:int) -> int = unused(1,partial(x));
fn safe(x:int) -> int = x<0 ? delta(x) : partial(x);
fn other(x:int) -> int = (x+1)*(x+1)-(x*x+2*x);
`;
test("global arithmetic specialization eliminates invocations without suppressing partial evaluation",async()=>{
  const p=compileNative(source),compiled=compileNativeModule(p);
  assert.deepEqual(compiled.optimization,describeNativeOptimization(p));
  const rows=Object.fromEntries(compiled.optimization.changes.map(r=>[r.function,r]));
  assert.equal(rows.cancel.beforeCalls,2);assert.equal(rows.cancel.afterOperations,0);
  assert.equal(rows.cancel.instantiatedCalls,1);
  assert.equal(rows.delta.afterOperations,0);assert.equal(rows.delta.instantiatedCalls,1);assert.equal(rows.delta.reusedTemplates,1);
  assert.equal(rows.forwarded.afterOperations,1);assert.equal(rows.twice.afterCalls,0);
  assert.equal(rows.zero,undefined);assert.equal(rows.via_partial,undefined);assert.equal(rows.strict_arg,undefined);
  const functions=await load(p);
  const old=(await import("data:text/javascript,"+encodeURIComponent(compileNativeModule(p,{optimize:false}).source))).nativeFunctions;
  for(const x of [-100n,-1n,0n,2n,10n**80n])for(const y of [-7n,0n,11n,10n**40n]){
    for(const name of ["cancel","product_square"]){
      assert.equal(functions[name](x,y),old[name](x,y));
      assert.equal(functions[name](x,y),runNativeProgram(p,name,{x:x.toString(),y:y.toString()}));
    }
    for(const name of ["delta","twice","safe","other"])assert.equal(functions[name](x),old[name](x));
  }
  assert.throws(()=>functions.zero(-1n),e=>e.callee==="partial"&&e.argumentsMap.get("x")===-1n);
  assert.throws(()=>functions.strict_arg(-1n),e=>e.callee==="partial");
  assert.equal(functions.safe(-1n),1n);
});
test("changing a shared callee invalidates exactly the dependent arithmetic plans",async()=>{
  const a=compileNative(source),plans=nativeProgramArithmeticPlans(a),fn=name=>a.functions.find(f=>f.name===name);
  const prior=Object.fromEntries(a.functions.map(f=>[f.name,plans.get(f)]));
  const target={function:"plus",section:"body",path:[1]},node=nativeNode(a,target);
  const b=applyNativeEdits(a,[{kind:"replace-expression",target,expectedNode:node.nodeHash,expression:{op:"literal",value:2}}]);
  const next=nativeProgramArithmeticPlans(b);
  for(const name of ["product","cancel","other","partial","zero","strict_arg"]){
    const unchanged=b.functions.find(f=>f.name===name);
    assert.equal(unchanged,fn(name));
    assert.equal(next.get(unchanged),prior[name]);
  }
  for(const name of ["plus","forwarded","delta","twice","safe"]){
    const dependent=b.functions.find(f=>f.name===name);
    assert.notEqual(next.get(dependent),prior[name]);
  }
  assert.equal((await load(a)).delta(123n),1n);
  assert.equal((await load(b)).delta(123n),2n);
  // Re-entering a historical immutable revision must retain its own plan.
  assert.equal((await load(a)).delta(123n),1n);
});
test("shared transitive calls stay a compact DAG, not an expanded call tree",async()=>{
  const n=42;
  const source=["fn leaf(x:int) -> int = x;",
    ...Array.from({length:n},(_,i)=>"fn level"+i+"(x:int) -> int = "+(i?"level"+(i-1):"leaf")+"(x) + "+(i?"level"+(i-1):"leaf")+"(x);")].join("\n");
  const p=compileNative(source),compiled=compileNativeModule(p);
  const row=compiled.optimization.changes.find(r=>r.function==="level"+(n-1));
  assert.equal(row.afterCalls,0);assert.equal(row.afterOperations,1);
  assert.equal(row.instantiatedCalls,1);assert.equal(row.reusedTemplates,1);
  assert.ok(compiled.source.length<14000);
  assert.equal(compiled.source.includes("new Map()"),false);
  const m=await import("data:text/javascript,"+encodeURIComponent(compiled.source));
  assert.equal(m.nativeFunctions["level"+(n-1)](7n),7n*2n**BigInt(n));
});


test("totality changes cannot leave an old call-elimination plan active",async()=>{
  const a=compileNative("fn helper(x:int)->int=x+1; fn f(x:int)->int=helper(x)-x;");
  const compiled=compileNativeModule(a);
  assert.equal(compiled.optimization.beforeCalls,1);
  const partial=compileNative("fn helper(x:int)->int requires x>=0=x+1;").functions[0];
  const b=validateNativeProgram({schema:a.schema,functions:[partial,a.functions[1]]});
  assert.equal(a.functions[1],b.functions[1]);
  assert.equal(compileNativeModule(b).optimization.beforeCalls,0);
  const functions=await load(b);
  assert.throws(()=>functions.f(-1n),e=>e.callee==="helper");
  assert.equal(functions.f(5n),1n);
  assert.equal((await load(a)).f(-1n),1n);
});

test("invocation caches are allocated only when a shared entry can repeat the dependency",async()=>{
  const source="fn checked(x:int) -> int requires x>=0 = x+1; fn left(x:int)->int=checked(x); fn right(x:int)->int=checked(x-1);";
  const separate=compileNative(source),optimized=compileNativeModule(separate);
  assert.equal(optimized.source.includes("new Map()"),false);
  assert.equal(optimized.source.includes("ctx.get("),false);
  const a=await load(separate);
  assert.equal(a.left(7n),8n);assert.equal(a.right(7n),7n);
  assert.throws(()=>a.right(0n),e=>e.callee==="checked");
  const joined=compileNative(source+" fn combined(x:int)->int=left(x)+right(x);");
  const generated=compileNativeModule(joined);
  assert.equal(generated.source.includes("ctx.get("),true);
  const b=await load(joined);
  assert.equal(b.combined(7n),15n);
  assert.throws(()=>b.combined(0n),e=>e.callee==="checked"&&e.argumentsMap.get("x")===-1n);
});

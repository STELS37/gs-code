import test from "node:test";
import assert from "node:assert/strict";
import {compileNative,runNativeProgram} from "../src/native-language.mjs";
import {compileNativeModule,emitNativeModule,describeNativeOptimization} from "../src/native-codegen.mjs";
import {createNativeEditSession} from "../src/native-edit-session.mjs";
const load=source=>import("data:text/javascript,"+encodeURIComponent(source));
const source=`
fn square(x:int,y:int) -> int = x*x+2*x*y+y*y;
fn translated(x:int,y:int) -> int = 8*x*x+24*x*y+18*y*y+8*x+12*y+7;
fn cancel(x:int,y:int) -> int = x*y+y-x*y;
fn shared(x:int,y:int) -> int = (x*y)*(x*y)+(x*y);
fn factor(x:int,y:int,z:int) -> int = x*y+x*z;
fn cubic(x:int,y:int) -> int = x*x*x+3*x*x*y+3*x*y*y+y*y*y;
fn conditional(x:int,y:int) -> int = x>=0 ? x*x+2*x*y+y*y : (x*y)*(x*y)+(x*y);
fn bounded(x:int) -> int requires x*x-x-x*x+x == 0 = x;
fn partial(x:int) -> int requires x>=0 = x;
fn strict(x:int) -> int = partial(x)*0;
fn safe(x:int) -> bool = x<0 || partial(x)>=0;
fn first_error(x:int) -> int = partial(x)+partial(x-1);
fn text_size(x:text) -> int = text_len(x)+0;
`;
test("cost-directed arithmetic extraction preserves exact values, source identity and error semantics",async()=>{
  const p=compileNative(source),optimized=compileNativeModule(p),baseline=compileNativeModule(p,{optimize:false});
  const a=await load(optimized.source),b=await load(baseline.source);
  assert.equal(a.semanticHash,p.semanticHash);assert.equal(b.semanticHash,p.semanticHash);
  assert.equal(emitNativeModule(p),optimized.source);
  assert.deepEqual(describeNativeOptimization(p),optimized.optimization);
  assert.equal(describeNativeOptimization(p,{functionName:"square"}).afterOperations,2);
  const rows=Object.fromEntries(optimized.optimization.changes.filter(r=>r.section==="body").map(r=>[r.function,r]));
  assert.equal(rows.square.method,"polynomial-square");
  assert.equal(rows.square.beforeOperations,6);assert.equal(rows.square.afterOperations,2);
  assert.equal(rows.cancel.afterOperations,0);
  assert.equal(rows.shared.beforeOperations,5);assert.equal(rows.shared.afterOperations,3);
  assert.equal(rows.factor.afterOperations,2);
  assert.equal(rows.strict,undefined);assert.equal(rows.text_size,undefined);
  const values=[-3n,-1n,0n,2n,123456789012345678901234567890n];
  for(const x of values)for(const y of values){
    for(const f of ["square","translated","cancel","shared","cubic","conditional"]){
      assert.equal(a.nativeFunctions[f](x,y),b.nativeFunctions[f](x,y));
      assert.equal(a.nativeFunctions[f](x,y),runNativeProgram(p,f,{x:x.toString(),y:y.toString()}));
    }
    assert.equal(a.nativeFunctions.factor(x,y,7n),b.nativeFunctions.factor(x,y,7n));
  }
  assert.equal(a.nativeFunctions.bounded(-7n),-7n);
  assert.equal(a.nativeFunctions.safe(-7n),true);
  assert.throws(()=>a.nativeFunctions.strict(-1n),e=>e.callee==="partial"&&e.argumentsMap.get("x")===-1n);
  assert.throws(()=>a.nativeFunctions.first_error(-1n),e=>e.callee==="partial"&&e.argumentsMap.get("x")===-1n);
  assert.throws(()=>a.nativeFunctions.first_error(0n),e=>e.callee==="partial"&&e.argumentsMap.get("x")===-1n);
  assert.equal(a.nativeFunctions.text_size("abc"),3n);
});
test("a rejected polynomial candidate cannot replace an unrelated quadratic",async()=>{
  const p=compileNative("fn f(x:int,y:int) -> int = x*x+2*x*y+2*y*y;");
  const a=await load(emitNativeModule(p));
  for(let x=-4n;x<=4n;x++)for(let y=-4n;y<=4n;y++)assert.equal(a.nativeFunctions.f(x,y),x*x+2n*x*y+2n*y*y);
});
test("the agent can inspect optimization without changing the program or returning emitted source",async()=>{
  const session=await createNativeEditSession({source:"fn f(x:int,y:int) -> int = x*x+2*x*y+y*y;"});
  try{
    const report=await session.export({expectedRevision:0,format:"optimization",function:"f",limit:1});
    assert.equal(report.optimization.changes[0].afterOperations,2);
    assert.equal(report.optimization.total,1);assert.equal(report.source,undefined);
    assert.equal((await session.status({limit:0})).revision,0);
  }finally{await session.close();}
});

import test from "node:test";
import assert from "node:assert/strict";
import {compileNative,runNativeProgram,nativeDependencies} from "../src/native-language.mjs";
import {renderNativeSource} from "../src/native-source.mjs";
import {emitNativeModule} from "../src/native-codegen.mjs";
import {createNativeVerifier} from "../src/native-proof.mjs";
import {createNativeEditSession} from "../src/native-edit-session.mjs";
const source=`fn step(v:int,i:int,a:int) -> int ensures result == a*v+i = a*v+i;
  fn total(a:int,v:int,i:int) -> int ensures result == a+v = a+v;
  fn transform(x:ints) -> ints ensures ints_len(result) == ints_len(x) = map_ints(step,x,2);
  fn sum(x:ints) -> int = fold(total,x,0);
  fn codes(x:text) -> int = fold(total,x,0);
  fn equality() -> bool ensures result = ints(1,2)==ints(1,2);`;
test("collection and iteration semantics agree in the interpreter, source and compiled backend",async()=>{
  const p=compileNative(source),m=await import("data:text/javascript,"+encodeURIComponent(emitNativeModule(p)));
  assert.deepEqual(compileNative(renderNativeSource(p)),p);
  assert.deepEqual(nativeDependencies(p.functions.find(f=>f.name==="transform")),["step"]);
  assert.deepEqual(m.nativeFunctions.transform([2n,3n]),[4n,7n]);
  assert.deepEqual(runNativeProgram(p,"transform",{x:[2,3]}),[4n,7n]);
  assert.equal(m.nativeFunctions.sum([2n,3n]),5n);
  assert.equal(m.nativeFunctions.codes("ab"),195n);
  assert.equal(m.nativeFunctions.equality(),true);
  assert.throws(()=>runNativeProgram(p,"transform",{x:[1.2]}),/invalid ints element/);
  const s=await createNativeEditSession({program:p});
  try{assert.deepEqual(await s.run({expectedRevision:0,function:"transform",arguments:{x:[2,3]}}),{revision:0,type:"ints",value:["4","7"]});}
  finally{await s.close();}
});
test("iteration proof identity includes its step and does not infer totality from a partial contract",async()=>{
  const v=await createNativeVerifier({solver:"native"});
  try{
    const a=await v.check(source);
    assert.equal(a.functions[2].status,"proven");assert.equal(a.functions[2].proofMethod,"collection-construction");
    const b=await v.check(source.replace("= a*v+i;","= a*v+i+1;"));
    assert.notEqual(a.functions[2].executionHash,b.functions[2].executionHash);
    const partial=source.replace("-> int ensures result == a*v+i","-> int requires v >= 0 ensures result == a*v+i");
    const c=await v.check(partial);
    assert.equal(c.functions[2].status,"unknown");
    assert.throws(()=>runNativeProgram(compileNative(partial),"transform",{x:[-1]}),/precondition/);
    assert.throws(()=>compileNative("fn f(x:ints) -> ints = map_ints(f,x);"),/argument types|recursive/);
  }finally{await v.close();}
});

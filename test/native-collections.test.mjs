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

// Indexed value updates use the same semantics in canonical IR, generated
// code, interpreter and the private builder specialization.
test("indexed updates retain immutable values and exact old-state reads",async()=>{
  const code=[
    "fn put(s:ints,i:int,v:int,j:int,d:int)->ints ensures ints_len(result)==ints_len(s) ensures ints_get(result,j,d)==(i>=0 && i<ints_len(s) && j==i ? v : ints_get(s,j,d))=ints_set(s,i,v);",
    "fn step(s:ints,v:int,i:int)->ints ensures ints_len(result)==ints_len(s)=ints_set(s,v,ints_get(s,v,0)+i+1);",
    "fn apply(a:ints,s:ints)->ints ensures ints_len(result)==ints_len(s)=fold(step,a,s);",
    "fn count(s:ints,i:int)->ints ensures ints_len(result)==ints_len(s)=ints_set(s,i,ints_get(s,i,0)+1);",
    "fn repeat(n:int,s:ints)->ints ensures ints_len(result)==ints_len(s)=iterate(count,n,s);",
    "fn partial(s:ints,i:int)->ints requires i<2=ints_set(s,i,9);",
    "fn fail(n:int)->ints=iterate(partial,n,ints(0));"
  ].join("\n");
  const p=compileNative(code);
  const load=async optimize=>(await import("data:text/javascript,"+encodeURIComponent(emitNativeModule(p,{optimize})))).nativeFunctions;
  const fast=await load(true),slow=await load(false),seed=Object.freeze([4n,5n,6n]);
  for(const i of [-1n,0n,2n,3n,10n**80n]){
    const expect=seed.slice();if(i>=0n&&i<BigInt(expect.length))expect[Number(i)]=99n;
    assert.deepEqual(fast.put(seed,i,99n,0n,0n),expect);
    assert.deepEqual(slow.put(seed,i,99n,0n,0n),expect);
    assert.deepEqual(runNativeProgram(p,"put",{s:seed,i,v:99,j:0,d:0}),expect);
  }
  const input=Object.freeze([2n,0n,2n,-1n,2n,100n]);
  assert.deepEqual(fast.apply(input,seed),[6n,5n,15n]);
  assert.deepEqual(fast.apply(input,seed),slow.apply(input,seed));
  assert.deepEqual(runNativeProgram(p,"apply",{a:input,s:seed}),fast.apply(input,seed));
  assert.deepEqual(fast.repeat(4n,seed),[5n,6n,7n]);
  assert.equal(fast.repeat(0n,seed),seed);
  assert.equal(fast.apply([],seed),seed);
  assert.deepEqual(seed,[4n,5n,6n]);
  assert.ok(Object.isFrozen(fast.apply(input,seed)));
  assert.throws(()=>fast.fail(3n),/precondition/);
  assert.throws(()=>compileNative("fn f(s:ints)->ints=ints_set(s,true,1);"),/incompatible operands/);
  assert.deepEqual(compileNative(renderNativeSource(p)),p);
  const v=await createNativeVerifier({solver:"native"});
  try{
    const report=await v.checkProgram(p);
    for(const f of report.functions.slice(0,5))assert.equal(f.status,"proven",f.name);
    const wrong=await v.check("fn f(s:ints,i:int,v:int)->ints ensures ints_len(result)==ints_len(s)+1=ints_set(s,i,v);");
    assert.notEqual(wrong.functions[0].status,"proven");
  }finally{await v.close();}
});

import test from "node:test";
import assert from "node:assert/strict";
import {compileNative,validateNativeProgram,runNativeProgram} from "../src/native-language.mjs";
import {compileNativeModule,describeNativeOptimization} from "../src/native-codegen.mjs";
import {nativeCollectionPlans} from "../src/native-collection-opt.mjs";

const load=async compiled=>(await import("data:text/javascript,"+encodeURIComponent(compiled.source))).nativeFunctions;
const source=`
fn affine(v:int,i:int,k:int) -> int = k*v+i;
fn mix(v:int,i:int) -> int = v-i*3;
fn sum(a:int,v:int,i:int,k:int) -> int = a+v*k+i;
fn step_array(a:ints,v:int,i:int) -> ints = ints_concat(a,ints(v+i));
fn pipeline(x:ints,y:ints) -> int = fold(sum,map_ints(mix,ints_concat(map_ints(affine,x,2),map_ints(affine,y,3))),7,5);
fn full(x:ints,y:ints) -> ints = map_ints(mix,ints_concat(map_ints(affine,x,2),map_ints(affine,y,3)));
fn flatten(x:ints,y:ints,z:ints) -> ints = ints_concat(ints_concat(map_ints(mix,x),map_ints(mix,y)),z);
fn nested(x:ints,y:ints,z:ints) -> ints = map_ints(mix,ints_concat(x,map_ints(mix,ints_concat(y,map_ints(mix,z)))));
fn length(x:ints,y:ints) -> int = ints_len(map_ints(mix,ints_concat(map_ints(mix,x),map_ints(mix,y))));
fn element(x:ints,y:ints,i:int) -> int = ints_get(map_ints(mix,ints_concat(map_ints(affine,x,2),map_ints(affine,y,3))),i,-99);
fn array_fold(x:ints,y:ints) -> ints = fold(step_array,map_ints(mix,ints_concat(x,y)),ints(4));
fn capture(x:ints,y:ints) -> ints = map_ints(mix,map_ints(affine,x,ints_len(map_ints(mix,y))));
`;
test("fused stream, length and indexed demand preserve exact local and global indices",async()=>{
  const p=compileNative(source),compiled=compileNativeModule(p),plain=compileNativeModule(p,{collections:false});
  assert.deepEqual(compiled.optimization,describeNativeOptimization(p));
  const rows=Object.fromEntries(compiled.optimization.changes.filter(r=>r.method==="collection-demand").map(r=>[r.function,r]));
  assert.equal(rows.pipeline.removedMaterializations,4);assert.equal(rows.pipeline.finalMaterialization,false);
  assert.equal(rows.full.removedMaterializations,3);assert.equal(rows.full.finalMaterialization,true);
  assert.equal(rows.flatten.removedMaterializations,3);
  assert.equal(rows.length.demand,"length");assert.equal(rows.element.demand,"element");
  assert.equal(plain.optimization.collectionRegions,0);
  const a=await load(compiled),b=await load(plain);
  const samples=[[],[0n],[1n,2n],[-7n,3n,10n**70n]];
  for(const x of samples)for(const y of samples){
    for(const name of ["pipeline","full","length","array_fold","capture"]){
      const expected=runNativeProgram(p,name,{x,y});
      assert.deepEqual(a[name](x,y),expected,name);
      assert.deepEqual(b[name](x,y),expected,name);
    }
    for(const z of samples)for(const name of ["flatten","nested"]){
      assert.deepEqual(a[name](x,y,z),runNativeProgram(p,name,{x,y,z}),name);
    }
    for(const i of [-1n,0n,1n,2n,3n,5n,6n,10n**60n]){
      assert.equal(a.element(x,y,i),b.element(x,y,i));
      assert.equal(a.element(x,y,i),runNativeProgram(p,"element",{x,y,i}));
    }
    assert.equal(Object.isFrozen(a.full(x,y)),true);
    assert.equal(Object.isFrozen(a.flatten(x,y,[])),true);
  }
  assert.equal(compiled.source.includes("function map_ints("),false);
  assert.equal(compiled.source.includes("function fold("),false);
});

test("partial transformations remain eager and all captures, seeds and fallbacks preserve evaluation order",async()=>{
  const p=compileNative(`
    fn total(v:int,i:int,k:int)->int=v*k+i;
    fn partial(v:int,i:int)->int requires v>=0=v;
    fn indirect(v:int,i:int)->int=partial(v,i);
    fn seed(x:int)->int requires x>0=x;
    fn next(a:int,v:int,i:int)->int requires v>=0=a+v;
    fn outer(x:ints)->int=ints_len(map_ints(indirect,x));
    fn length(x:ints,k:int)->int=ints_len(map_ints(total,x,seed(k)));
    fn get(x:ints,k:int,i:int)->int=ints_get(map_ints(total,x,1),i,seed(k));
    fn guarded(x:ints,k:int)->int=fold(next,map_ints(total,x,1),seed(k));
    fn nested_partial(x:ints)->ints=map_ints(partial,map_ints(total,x,1));
    fn partial_first(x:ints,y:ints,k:int)->int=ints_len(ints_concat(map_ints(partial,x),map_ints(total,y,seed(k))));
    fn capture_first(x:ints,y:ints,k:int)->int=ints_len(ints_concat(map_ints(total,x,seed(k)),map_ints(partial,y)));
    fn seed_after_partial(x:ints,k:int)->int=fold(next,map_ints(partial,x),seed(k));
    fn no_element(x:ints,i:int)->int=ints_get(map_ints(partial,x),i,7);
  `),compiled=compileNativeModule(p),a=await load(compiled),b=await load(compileNativeModule(p,{collections:false}));
  const rows=compiled.optimization.changes.filter(r=>r.method==="collection-demand");
  for(const name of ["outer","seed_after_partial","no_element"])assert.equal(rows.some(r=>r.function===name),false);
  for(const name of ["length","get","guarded","nested_partial","partial_first","capture_first"])
    assert.ok(rows.some(r=>r.function===name),name);
  function failure(fn,callee,args){
    assert.throws(fn,e=>e.callee===callee&&Object.entries(args).every(([k,v])=>e.argumentsMap.get(k)===v));
  }
  for(const m of [a,b]){
    failure(()=>m.outer([-2n]),"partial",{v:-2n,i:0n});
    failure(()=>m.length([],0n),"seed",{x:0n});
    failure(()=>m.get([2n],0n,0n),"seed",{x:0n});
    failure(()=>m.guarded([-2n],0n),"seed",{x:0n});
    failure(()=>m.guarded([-2n],1n),"next",{a:1n,v:-2n,i:0n});
    failure(()=>m.nested_partial([1n,-3n]),"partial",{v:-2n,i:1n});
    failure(()=>m.partial_first([-3n],[],0n),"partial",{v:-3n,i:0n});
    failure(()=>m.capture_first([],[-3n],0n),"seed",{x:0n});
    failure(()=>m.seed_after_partial([-3n],0n),"partial",{v:-3n,i:0n});
    failure(()=>m.no_element([-3n],100n),"partial",{v:-3n,i:0n});
    assert.equal(m.get([],2n,9n),2n);
    assert.equal(m.length([],2n),0n);
  }
});

test("a transitive totality change invalidates demand plans without changing callers",async()=>{
  const a=compileNative("fn helper(v:int)->int=v; fn step(v:int,i:int)->int=helper(v)+i; fn f(x:ints)->int=ints_len(map_ints(step,x)); fn g(x:ints)->int=ints_len(x);");
  const plans=nativeCollectionPlans(a),prior=plans.get(a.functions[2]),unrelated=plans.get(a.functions[3]);
  assert.equal(prior.changes.length,1);
  const replacement=compileNative("fn helper(v:int)->int=v+1;").functions[0];
  const b=validateNativeProgram({schema:a.schema,functions:[replacement,...a.functions.slice(1)]});
  assert.equal(nativeCollectionPlans(b).get(b.functions[2]),prior);
  const partial=compileNative("fn helper(v:int)->int requires v>=0=v;").functions[0];
  const c=validateNativeProgram({schema:a.schema,functions:[partial,...a.functions.slice(1)]});
  const changed=nativeCollectionPlans(c);
  assert.equal(changed.get(c.functions[2]).changes.length,0);
  assert.equal(changed.get(c.functions[3]),unrelated);
  const m=await load(compileNativeModule(c));
  assert.throws(()=>m.f([-1n]),e=>e.callee==="helper");
  assert.equal((await load(compileNativeModule(a))).f([-1n]),1n);
});

test("an exact additive recurrence becomes a closed form while arbitrary folds remain iterative",async()=>{
  const source=`
    fn count(a:int,v:int,i:int)->int=a+1;
    fn progression(a:int,v:int,i:int,k:int)->int=a+k*k+i*k;
    fn cancel(a:int,v:int,i:int,k:int)->int=a+v*v-v*v+i*k;
    fn unchanged(a:int,v:int,i:int)->int=a;
    fn nonlinear(a:int,v:int,i:int)->int=a+i*i;
    fn dependent(a:int,v:int,i:int)->int=a+v;
    fn product(a:int,v:int,i:int)->int=a*2;
    fn mapped(v:int,i:int)->int=v+i;
    fn partial(v:int,i:int)->int requires v>=0=v;
    fn checked_seed(k:int)->int requires k>=0=k;
    fn f(x:ints,k:int)->int=fold(progression,x,7,k);
    fn g(x:text)->int=fold(count,x,0);
    fn h(x:ints,y:ints,k:int)->int=fold(cancel,map_ints(mapped,ints_concat(x,y)),2,k);
    fn no_change(x:ints,k:int)->int=fold(unchanged,x,checked_seed(k));
    fn eager(x:ints)->int=fold(count,map_ints(partial,x),0);
    fn n(x:ints)->int=fold(nonlinear,x,0);
    fn d(x:ints)->int=fold(dependent,x,0);
    fn m(x:ints)->int=fold(product,x,1);
  `;
  const p=compileNative(source),compiled=compileNativeModule(p),plain=compileNativeModule(p,{collections:false});
  const a=await load(compiled),b=await load(plain);
  const rows=Object.fromEntries(compiled.optimization.changes.filter(r=>r.method==="collection-recurrence").map(r=>[r.function,r]));
  assert.equal(compiled.optimization.closedFormFolds,5);
  assert.equal(rows.f.zeroBase,false);assert.equal(rows.f.zeroSlope,false);
  assert.equal(rows.g.zeroSlope,true);
  assert.equal(rows.h.zeroBase,true);assert.equal(rows.h.removedFullPasses,3);
  assert.equal(rows.no_change.zeroBase,true);assert.equal(rows.no_change.zeroSlope,true);
  assert.equal(rows.eager.removedMaterializations,0);
  assert.equal(rows.n,undefined);assert.equal(rows.d,undefined);assert.equal(rows.m,undefined);
  const arrays=[[],[0n],[1n,2n,3n],[-1n,10n**80n]];
  for(const x of arrays){
    for(const k of [-3n,0n,2n,10n**80n]){
      assert.equal(a.f(x,k),b.f(x,k));
      assert.equal(a.f(x,k),runNativeProgram(p,"f",{x,k}));
      assert.equal(a.h(x,[3n,4n],k),b.h(x,[3n,4n],k));
    }
    assert.equal(a.n(x),b.n(x));assert.equal(a.d(x),b.d(x));assert.equal(a.m(x),b.m(x));
    assert.equal(a.no_change(x,5n),5n);
  }
  for(const x of ["","a","a🙂b","\u0000\ud800"])assert.equal(a.g(x),b.g(x));
  assert.throws(()=>a.no_change([], -1n),e=>e.callee==="checked_seed");
  assert.throws(()=>a.eager([-1n]),e=>e.callee==="partial");
});
test("a change in recurrence semantics invalidates only the dependent closed-form plan",async()=>{
  const a=compileNative("fn step(a:int,v:int,i:int)->int=a+i; fn f(x:ints)->int=fold(step,x,0); fn g(x:ints)->int=ints_len(x);");
  const plans=nativeCollectionPlans(a),prior=plans.get(a.functions[1]),unrelated=plans.get(a.functions[2]);
  assert.equal(prior.changes[0].method,"collection-recurrence");
  const sameClass=compileNative("fn step(a:int,v:int,i:int)->int=a+i*3;").functions[0];
  const b=validateNativeProgram({schema:a.schema,functions:[sameClass,...a.functions.slice(1)]});
  assert.equal(nativeCollectionPlans(b).get(b.functions[1]),prior);
  assert.equal((await load(compileNativeModule(b))).f([100n,100n,100n]),9n);
  const changed=compileNative("fn step(a:int,v:int,i:int)->int=a+v;").functions[0];
  const c=validateNativeProgram({schema:a.schema,functions:[changed,...a.functions.slice(1)]});
  assert.equal(nativeCollectionPlans(c).get(c.functions[1]).changes.length,0);
  assert.equal(nativeCollectionPlans(c).get(c.functions[2]),unrelated);
  assert.equal((await load(compileNativeModule(c))).f([100n,100n,100n]),300n);
  assert.equal((await load(compileNativeModule(a))).f([100n,100n,100n]),3n);
});

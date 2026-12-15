import test from "node:test";
import assert from "node:assert/strict";
import {compileNative,validateNativeProgram,runNativeProgram} from "../src/native-language.mjs";
import {compileNativeModule,describeNativeOptimization} from "../src/native-codegen.mjs";
import {nativeCollectionPlans} from "../src/native-collection-opt.mjs";
import {createNativeVerifier} from "../src/native-proof.mjs";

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

test("shared branching streams preserve ordinals, stop completed demands, and admit eager operands",async()=>{
  const source=[
    "fn checked(x:int)->int requires x>0=x;",
    "fn first(xs:ints,k:int)->int=find_index(xs,fn(v)=>v==k);",
    "fn exists(xs:ints,k:int)->bool=any(xs,fn(v)=>v==k);",
    "fn positive(xs:ints)->bool=all(xs,fn(v)=>v>0);",
    "fn pair(xs:ints,j:int,k:int)->ints=let selected=filter(xs,fn(v,i)=>v>i) in ints(ints_get(selected,j,-1),ints_get(selected,k,-2));",
    "fn mixed(xs:ints,probe:ints)->record(total:int,first:int)=record(total:sum(xs,fn(v)=>v),first:find_index(map(xs,fn(v,i)=>v+ints_get(probe,i,0)),fn(v)=>v==7));",
    "fn partial(xs:ints,k:int)->int=find_index(map(xs,fn(v)=>checked(v)),fn(v)=>v==k);",
    "fn checked_step(a:bool,v:int,i:int,k:int)->bool=checked(v)==k||a;",
    "fn partial_step(xs:ints,k:int)->bool=fold(checked_step,xs,false,k);",
    "fn lazy_step(xs:ints,k:int)->bool=any(xs,fn(v)=>checked(v)==k);",
    "fn offset(v:int,i:int,k:int)->int=v+k;",
    "fn captures(xs:ints,k:int)->bool=any(map_ints(offset,xs,checked(k)),fn(v)=>v==0);",
    "fn eager(xs:ints,j:int,k:int)->ints=let selected=filter(xs,fn(v)=>v>0) in ints(ints_get(selected,j,checked(k)),ints_get(selected,0,2));",
    "fn branch(xs:ints,k:int,j:int)=let mapped=map(xs,fn(v,i)=>record(n:v*k+i)), selected=filter(mapped,fn(v,i)=>v.n>=i) in record(total:sum(selected,fn(v,i)=>v.n+i),n:seq_len(selected),one:seq_get(selected,j,record(n:-99)),copy:selected,again:selected,other:sum(filter(mapped,fn(v)=>v.n<0),fn(v,i)=>v.n-i),first:find_index(xs,fn(v)=>v==0));",
    "fn joined(xs:ints,ys:ints,j:int,k:int)->ints=let selected=filter(ints_concat(xs,ys),fn(v,i)=>v>i) in ints(ints_get(selected,j,-1),ints_get(selected,k,-2));"
  ].join("\n");
  for(const schema of ["gs-code/native-v0","gs-code/native-v1"]){
    const p=compileNative(source,{schema}),compiled=compileNativeModule(p),
      fast=await load(compiled),slow=await load(compileNativeModule(p,{collections:false}));
    const plans=new Map(compiled.optimization.changes.filter(r=>r.section==="body"&&r.path.length===0&&r.method==="collection-demand").map(r=>[r.function,r]));
    assert.equal(plans.get("branch").sourceGroups,1);
    assert.equal(plans.get("branch").sharedDemands,6);
    assert.equal(plans.get("branch").producerStages,3);
    assert.ok(plans.get("branch").sharedProducerStages>0);
    assert.equal(plans.get("pair").finiteDemands,2);
    assert.equal(plans.get("first").absorbingState,"nonnegative");
    assert.equal(plans.get("exists").absorbingState,"true");
    assert.equal(plans.get("positive").absorbingState,"false");
    assert.equal(plans.has("partial_step"),false);
    function observed(values){
      let reads=0;
      const xs=new Proxy(values,{get(t,k,r){if(typeof k==="string"&&/^[0-9]+$/.test(k))reads++;return Reflect.get(t,k,r);}});
      return {xs,reads:()=>reads};
    }
    const data=Array(10000).fill(7n);
    for(const [name,args,want,reads] of [["first",[7n],0n,1],["exists",[7n],true,1],
      ["pair",[0n,2n],[7n,7n],3],["pair",[-1n,-2n],[-1n,-2n],0]]){
      const input=observed(data);
      assert.deepEqual(fast[name](input.xs,...args),want);
      assert.equal(input.reads(),reads,name);
      const base=observed(data);assert.deepEqual(slow[name](base.xs,...args),want);
      assert.ok(base.reads()>reads,name);
    }
    const probe=observed(Array(10000).fill(0n)),base=observed(data);
    assert.deepEqual(fast.mixed(base.xs,probe.xs),{total:70000n,first:0n});
    assert.equal(base.reads(),10000);assert.equal(probe.reads(),1);
    const input=observed(data);
    assert.equal(fast.joined(input.xs,[],0n,2n)[1],7n);assert.equal(input.reads(),3);
    for(const xs of [[],[1n,-3n,0n,9n,-7n],[1n,2n,3n],[10n**70n,-4n,0n]])for(const k of [-2n,0n,3n])for(const j of [-1n,0n,1n,9n,10n**70n]){
      for(const [name,args] of [["first",{xs,k}],["exists",{xs,k}],["positive",{xs}],["pair",{xs,j,k}],["branch",{xs,k,j}],["joined",{xs,ys:xs,j,k}]]){
        const expected=runNativeProgram(p,name,args);
        assert.deepEqual(fast[name](...Object.values(args)),expected,name);
        assert.deepEqual(slow[name](...Object.values(args)),expected,name);
      }
      const result=fast.branch(xs,k,j);assert.equal(result.copy,result.again);
    }
    for(const m of [fast,slow]){
      assert.throws(()=>m.partial([7n,-1n],7n),/precondition/);
      assert.throws(()=>m.partial_step([7n,-1n],7n),/precondition/);
      assert.equal(m.lazy_step([7n,-1n],7n),true);
      assert.throws(()=>m.captures([],0n),/precondition/);
      assert.throws(()=>m.eager([1n],0n,0n),/precondition/);
    }
  }
});

test("modular total collection contracts compose into one stream without erasing partial arguments",async()=>{
  const source=[
    "fn checked(x:int)->int requires x>=0=x;",
    "fn transform(xs:ints,k:int)->ints ensures ints_len(result)==ints_len(xs) ensures all(xs,fn(v,i)=>ints_get(result,i,0)==v*k+i);",
    "fn selected(xs:ints,k:int)->ints ensures result==filter(transform(xs,k),fn(v,i)=>v>=i);",
    "fn total(xs:ints,k:int)->int ensures result==sum(selected(xs,k),fn(v,i)=>v+i);",
    "fn count_ok(xs:ints,k:int)->int=ints_len(selected(xs,k));",
    "fn first(xs:ints,k:int)->int=find_index(transform(xs,k),fn(v)=>v>=0);",
    "fn stats(xs:ints,k:int)=record(total:total(xs,k),n:count_ok(xs,k),first:first(xs,k),values:selected(xs,k));",
    "fn choose(xs:ints,unused:ints)->ints=map(xs,fn(v)=>v*2);",
    "fn partial(xs:ints)->int=ints_len(choose(xs,map(xs,fn(v)=>checked(v))));",
    "fn mixed(xs:ints,k:int)->record(total:int,checked:int)=record(total:total(xs,k),checked:checked(k));"
  ].join("\n");
  for(const schema of ["gs-code/native-v0","gs-code/native-v1"]){
    const program=compileNative(source,{schema}),compiled=compileNativeModule(program),
      local=compileNativeModule(program,{collectionComposition:false});
    const plan=compiled.optimization.changes.find(r=>r.function==="stats"&&r.path.length===0&&r.demand==="product-fold");
    assert.ok(plan?.callComposition);
    assert.equal(plan.sourceGroups,1);
    assert.equal(plan.sharedDemands,4);
    assert.equal(plan.producerStages,2);
    assert.ok(plan.callComposition.reused>0);
    assert.ok(!local.optimization.changes.some(r=>r.callComposition));
    assert.ok(!compiled.optimization.changes.some(r=>r.function==="partial"&&r.callComposition));
    assert.ok(compiled.optimization.changes.some(r=>r.function==="mixed"&&r.callComposition));
    const fast=await load(compiled),slow=await load(local);
    for(const xs of [[],[1n,-3n,0n,9n,-7n],[1n,2n,3n],[10n**70n,-1n,0n]])for(const k of [-2n,0n,3n]){
      const expected=runNativeProgram(program,"stats",{xs,k});
      assert.deepEqual(fast.stats(xs,k),expected);
      assert.deepEqual(slow.stats(xs,k),expected);
      if(k>=0n)assert.deepEqual(fast.mixed(xs,k),runNativeProgram(program,"mixed",{xs,k}));
      else assert.throws(()=>fast.mixed(xs,k),/precondition/);
    }
    for(const m of [fast,slow])assert.throws(()=>m.partial([1n,-1n]),/precondition/);
    function measured(fn){
      let reads=0;
      const xs=new Proxy(Array(10000).fill(7n),{get(t,k,r){if(typeof k==="string"&&/^[0-9]+$/.test(k))reads++;return Reflect.get(t,k,r);}});
      const value=fn(xs,3n);return {reads,value};
    }
    const a=measured(fast.stats),b=measured(slow.stats);
    assert.deepEqual(a.value,b.value);
    assert.equal(a.reads,10000);
    assert.ok(b.reads>a.reads);
  }
});

test("composed stream caches bind exact reachable names and retain unrelated plans",async()=>{
  const a=compileNative("fn oldstep(v:int,i:int)->int=v+i; fn producer(xs:ints)->ints=map_ints(oldstep,xs); fn relay(xs:ints)->ints=producer(xs); fn top(xs:ints)->int=ints_get(relay(xs),1,-99); fn unrelated(x:int)->int=x+1;");
  const old=nativeCollectionPlans(a),top=a.functions[3],unrelated=a.functions[4],
    plan=old.get(top),stable=old.get(unrelated);
  assert.ok(plan.changes.some(r=>r.callComposition));
  const replacements=compileNative("fn newstep(v:int,i:int)->int=v+i; fn producer(xs:ints)->ints=map_ints(newstep,xs);");
  const b=validateNativeProgram({schema:a.schema,functions:[...replacements.functions,...a.functions.slice(2)]});
  assert.equal(b.functions[3],top);
  const next=nativeCollectionPlans(b);
  assert.notEqual(next.get(top),plan);
  assert.equal(next.get(unrelated),stable);
  const f=await load(compileNativeModule(b));
  assert.equal(f.top([2n,9n]),10n);
  const c=validateNativeProgram({schema:a.schema,functions:[
    compileNative("fn newstep(v:int,i:int)->int=v+i+100;").functions[0],...b.functions.slice(1)]});
  assert.notEqual(nativeCollectionPlans(c).get(top),next.get(top));
  assert.equal((await load(compileNativeModule(c))).top([2n,9n]),110n);
});

test("a changed total transition invalidates an absorbing fold without changing callers",async()=>{
  const p=compileNative("fn step(a:bool,v:int,i:int)->bool=a||v>0; fn f(xs:ints)->bool=fold(step,xs,false);");
  const old=nativeCollectionPlans(p).get(p.functions[1]);
  assert.equal(old.changes[0].absorbingState,"true");
  const step=compileNative("fn step(a:bool,v:int,i:int)->bool=!a;").functions[0];
  const next=validateNativeProgram({schema:p.schema,functions:[step,p.functions[1]]});
  const plan=nativeCollectionPlans(next).get(next.functions[1]);
  assert.notEqual(plan,old);
  assert.equal(plan.changes.some(r=>r.absorbingState),false);
  const f=await load(compileNativeModule(next));
  assert.equal(f.f([1n,2n]),false);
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

test("guarded collection producers fuse without changing input and output indices or eager failures",async()=>{
  const p=compileNative([
    "fn checked(k:int)->int requires k>0=k;",
    "fn partial(v:int,i:int)->int requires v>=0=v;",
    "fn positive(xs:ints)=filter_ints(xs,fn(v)=>v>0);",
    "fn total(xs:ints)=sum(filter_ints(xs,fn(v)=>v>0),fn(v,i)=>v+i);",
    "fn length(xs:ints)=ints_len(filter_ints(map_ints(xs,fn(v,i)=>v+i),fn(v,i)=>v>i));",
    "fn nth(xs:ints,i:int)=ints_get(filter_ints(xs,fn(v)=>v>0),i,99);",
    "fn selected(xs:ints)=map_ints(filter_ints(xs,fn(v)=>v>0),fn(v,i)=>v+i);",
    "fn nested(xs:ints)=filter_ints(filter_ints(xs,fn(v)=>v>0),fn(v,i)=>i<2);",
    "fn joined(xs:ints,ys:ints)=sum(ints_concat(filter_ints(xs,fn(v)=>v>0),filter_ints(ys,fn(v)=>v>0)),fn(v,i)=>v+i);",
    "fn index_sum(xs:ints)=sum(filter_ints(xs,fn(v)=>v>0),fn(v,i)=>i);",
    "fn text_filter(s:text)=sum(filter_ints(s,fn(v)=>v>64),fn(v,i)=>v+i);",
    "fn wide(a:ints,v:int,i:int,k:int)=v>k?ints_concat(a,ints(v,i)):a;",
    "fn wide_sum(xs:ints,k:int)=sum(fold(wide,xs,ints(),k),fn(v,i)=>v-i);",
    "fn reverse(a:ints,v:int,i:int)=v<=0||i<0?a:ints_concat(a,ints(v));",
    "fn reverse_filter(xs:ints)=fold(reverse,xs,ints());",
    "fn reverse_sum(xs:ints)=sum(fold(reverse,xs,ints()),fn(v)=>v);",
    "fn dependent(a:ints,v:int,i:int)=ints_len(a)<2&&v>0?ints_concat(a,ints(v)):a;",
    "fn dependent_sum(xs:ints)=sum(fold(dependent,xs,ints()),fn(v)=>v);",
    "fn guarded_set(a:ints,v:int,i:int)=v>0?ints_set(a,i,v):a;",
    "fn updated(xs:ints,seed:ints)=fold(guarded_set,xs,seed);",
    "fn explicit(xs:ints,k:int)=sum(filter_ints(xs,checked(k),fn(v,i,c)=>v>c),fn(v)=>v);",
    "fn fallback(xs:ints,k:int)=ints_get(filter_ints(xs,fn(v)=>v>0),0,checked(k));",
    "fn invalid(xs:ints)=sum(filter_ints(xs,fn(v,i)=>partial(v,i)>0),fn(v)=>v);",
    "fn eager(xs:ints,k:int)=sum(filter_ints(map_ints(partial,xs),fn(v)=>v>0),checked(k),fn(v,i,c)=>v*c);",
    "fn every(xs:ints)=all(xs,fn(v,i)=>v!=0&&partial(v,i)>0);",
    "fn some(xs:ints)=any(xs,fn(v,i)=>v==0||partial(v,i)>0);"
  ].join("\n"));
  const compiled=compileNativeModule(p),a=await load(compiled),b=await load(compileNativeModule(p,{collections:false}));
  const rows=compiled.optimization.changes.filter(r=>r.strategy==="stream-guarded-append");
  for(const name of ["total","length","nth","selected","nested","joined","index_sum","text_filter","wide_sum","reverse_sum","explicit","fallback"])
    assert.ok(rows.some(r=>r.function===name),name);
  assert.equal(rows.some(r=>r.function==="dependent_sum"),false);
  assert.equal(rows.some(r=>r.function==="invalid"),false);
  assert.ok(compiled.optimization.changes.some(r=>r.function==="positive"&&r.strategy==="private-guarded-append"));
  assert.ok(compiled.optimization.changes.some(r=>r.function==="updated"&&r.strategy==="private-guarded-update"));
  const values=[[],[0n],[-9n,3n,-2n,8n,10n**70n],[3n,2n,1n,0n]];
  for(const xs of values){
    const positive=xs.filter(v=>v>0n);
    const cases=[
      ["positive",{xs},positive],
      ["total",{xs},positive.reduce((n,v,i)=>n+v+BigInt(i),0n)],
      ["length",{xs},BigInt(positive.length)],
      ["selected",{xs},positive.map((v,i)=>v+BigInt(i))],
      ["nested",{xs},positive.slice(0,2)],
      ["index_sum",{xs},BigInt(positive.length*(positive.length-1)/2)],
      ["wide_sum",{xs,k:2n},xs.flatMap((v,i)=>v>2n?[v,BigInt(i)]:[]).reduce((n,v,i)=>n+v-BigInt(i),0n)],
      ["reverse_filter",{xs},positive],
      ["reverse_sum",{xs},positive.reduce((n,v)=>n+v,0n)],
      ["dependent_sum",{xs},positive.slice(0,2).reduce((n,v)=>n+v,0n)],
      ["updated",{xs,seed:Object.freeze([0n,0n,0n])},[0n,0n,0n].map((v,i)=>xs[i]>0n?xs[i]:v)]
    ];
    for(const ys of values){
      const both=[...positive,...ys.filter(v=>v>0n)];
      cases.push(["joined",{xs,ys},both.reduce((n,v,i)=>n+v+BigInt(i),0n)]);
    }
    for(const i of [-1n,0n,2n,9n,10n**70n])cases.push(["nth",{xs,i},i>=0n&&i<BigInt(positive.length)?positive[Number(i)]:99n]);
    for(const [name,args,expected] of cases){
      assert.deepEqual(a[name](...Object.values(args)),expected,name);
      assert.deepEqual(b[name](...Object.values(args)),expected,name);
      assert.deepEqual(runNativeProgram(p,name,args),expected,name);
    }
  }
  for(const m of [a,b]){
    assert.equal(m.every([]),true);assert.equal(m.some([]),false);
    assert.equal(m.every([0n,-1n]),false);assert.equal(m.some([0n,-1n]),true);
    assert.throws(()=>m.every([-1n,0n]),e=>e.callee==="partial");
    assert.throws(()=>m.some([-1n,0n]),e=>e.callee==="partial");
    assert.throws(()=>m.explicit([],0n),e=>e.callee==="checked");
    assert.throws(()=>m.fallback([4n],0n),e=>e.callee==="checked");
    assert.throws(()=>m.invalid([-1n,4n]),e=>e.callee==="partial");
    assert.throws(()=>m.eager([-1n],0n),e=>e.callee==="partial");
    assert.throws(()=>m.eager([],0n),e=>e.callee==="checked");
  }
  assert.equal(a.text_filter("aZ!\ud83d\ude00"),b.text_filter("aZ!\ud83d\ude00"));
  const direct=compileNative("fn pick(a:ints,v:int,i:int)=v>0?ints_concat(a,ints(v)):a; fn sum_selected(xs:ints)=sum(fold(pick,xs,ints()),fn(v)=>v);");
  const before=nativeCollectionPlans(direct).get(direct.functions[1]);
  const updated=compileNative("fn pick(a:ints,v:int,i:int)=v<0?ints_concat(a,ints(v)):a; fn sum_selected(xs:ints)=sum(fold(pick,xs,ints()),fn(v)=>v);");
  const changed=validateNativeProgram({schema:direct.schema,functions:[updated.functions[0],...direct.functions.slice(1)]});
  assert.notEqual(nativeCollectionPlans(changed).get(changed.functions[1]),before);
  assert.equal((await load(compileNativeModule(changed))).sum_selected([-4n,3n]),-4n);
});

test("guarded append establishes length bounds but never substitutes a false fixed length",async()=>{
  const p=compileNative([
    "fn filter(xs:ints)->ints ensures 0<=ints_len(result)<=ints_len(xs)=filter_ints(xs,fn(v)=>v>0);",
    "fn wide(a:ints,v:int,i:int)=v>0?ints_concat(a,ints(v,i)):a;",
    "fn seeded(xs:ints,seed:ints)->ints ensures ints_len(seed)<=ints_len(result) ensures ints_len(result)<=ints_len(seed)+2*ints_len(xs)=fold(wide,xs,seed);",
    "fn update(a:ints,v:int,i:int)=v>0?ints_set(a,i,v):a;",
    "fn fixed(xs:ints,seed:ints)->ints ensures ints_len(result)==ints_len(seed)=fold(update,xs,seed);",
    "fn chars(s:text)->ints ensures ints_len(result)<=text_len(s)=filter_ints(s,fn(v)=>v>64);",
    "fn false_exact(xs:ints)->ints ensures ints_len(result)==ints_len(xs)=filter_ints(xs,fn(v)=>v>0);",
    "fn false_bound(xs:ints)->ints ensures ints_len(result)>=ints_len(xs)=filter_ints(xs,fn(v)=>v>0);",
    "fn false_negation(xs:ints)->ints ensures !(ints_len(result)<=ints_len(xs))=filter_ints(xs,fn(v)=>v>0);"
  ].join("\n"));
  const verifier=await createNativeVerifier({solver:"native"});
  try{
    const report=await verifier.checkProgram(p),byName=new Map(report.functions.map(f=>[f.name,f]));
    for(const name of ["filter","seeded","fixed","chars"])
      assert.equal(byName.get(name).status,"proven",JSON.stringify(byName.get(name)));
    for(const name of ["false_exact","false_bound","false_negation"])
      assert.notEqual(byName.get(name).status,"proven",JSON.stringify(byName.get(name)));
  }finally{await verifier.close();}
});

test("value-independent folds share the checked counted recurrence in the interpreter and emitted module",async()=>{
  const source=[
    "fn polynomial(a:int,v:int,i:int,c:int)->int=a+c*i*i+3*i+v-v;",
    "fn affine(a:int,v:int,i:int,c:int)->int=-a+c*i*i+3;",
    "fn vector(a:ints,v:int,i:int)->ints=ints(ints_get(a,0,0)+ints_get(a,1,0)+i,ints_get(a,1,0)+1);",
    "fn p(xs:ints,c:int)->int=fold(polynomial,xs,7,c);",
    "fn a(xs:ints,c:int)->int=fold(affine,xs,11,c);",
    "fn t(xs:text,c:int)->int=fold(affine,xs,11,c);",
    "fn v(xs:ints,s:ints)->ints=fold(vector,xs,s);",
    "fn data(a:int,v:int,i:int)->int=a+v;",
    "fn partial(a:int,v:int,i:int)->int requires v>=0=a+i;",
    "fn dependent(xs:ints)->int=fold(data,xs,0);",
    "fn guarded(xs:ints)->int=fold(partial,xs,0);"
  ].join("\n");
  for(const schema of ["gs-code/native-v0","gs-code/native-v1"]){
    const p=compileNative(source,{schema}),compiled=compileNativeModule(p),fast=await load(compiled),plain=await load(compileNativeModule(p,{collections:false}));
    const plans=compiled.optimization.changes.filter(r=>r.source==="length-only");
    assert.deepEqual(plans.map(r=>r.function).sort(),["a","p","t","v"]);
    assert.equal(plans.find(r=>r.function==="p").demand,"counted-polynomial");
    assert.equal(plans.find(r=>r.function==="v").demand,"state-power");
    for(const xs of [[],[3n],[0n,-1n,3n],Array.from({length:19},(_,i)=>BigInt(i%5-2))])for(const c of [-5n,0n,7n]){
      let sum=7n,affine=11n;
      for(let i=0;i<xs.length;i++){const j=BigInt(i);sum+=c*j*j+3n*j;affine=-affine+c*j*j+3n;}
      for(const [name,expected] of [["p",sum],["a",affine]]){
        assert.equal(runNativeProgram(p,name,{xs,c}),expected);assert.equal(fast[name](xs,c),expected);assert.equal(plain[name](xs,c),expected);
      }
      for(const seed of [[],[9n],[2n,3n],[2n,3n,4n]]){
        let result=seed;
        for(let i=0;i<xs.length;i++)result=[(result[0]??0n)+(result[1]??0n)+BigInt(i),(result[1]??0n)+1n];
        assert.deepEqual(runNativeProgram(p,"v",{xs,s:seed}),result);
        assert.deepEqual(fast.v(xs,seed),result);assert.deepEqual(plain.v(xs,seed),result);
      }
      const text="a💡z".slice(0,xs.length);
      let expected=11n;for(let i=0;i<text.length;i++)expected=-expected+c*BigInt(i)*BigInt(i)+3n;
      assert.equal(runNativeProgram(p,"t",{xs:text,c}),expected);assert.equal(fast.t(text,c),expected);
    }
    assert.equal(fast.dependent([1n,2n]),3n);
    assert.throws(()=>runNativeProgram(p,"guarded",{xs:[1,-1]}),/precondition failed/);
    assert.throws(()=>fast.guarded([1n,-1n]),/precondition failed/i);
  }
});

test("a length-only fold lowering invalidates its caller plan when the step acquires a data dependency",async()=>{
  const {compileNativeDelta}=await import("../src/native-language.mjs");
  const p=compileNative("fn step(a:int,v:int,i:int)->int=-a+i*i; fn f(xs:ints)->int=fold(step,xs,0);",{schema:"gs-code/native-v1"});
  const first=compileNativeModule(p);
  assert.ok(first.optimization.changes.some(r=>r.function==="f"&&r.source==="length-only"));
  const q=compileNativeDelta(p,"step=-a+i*i+v;");
  const changed=compileNativeModule(q),fn=await load(changed);
  assert.ok(!changed.optimization.changes.some(r=>r.function==="f"&&r.source==="length-only"));
  const xs=[3n,4n,7n];
  assert.equal(fn.f(xs),runNativeProgram(q,"f",{xs}));
  assert.notEqual(fn.f(xs),(await load(first)).f(xs));
});

test("independent integer aggregates share one traversal per source without changing eager failures",async()=>{
  const p=compileNative([
    "fn checked(k:int)->int requires k>0=k;",
    "fn partial(a:int,v:int,i:int)->int requires v>=0=a+v;",
    "fn stats(xs:ints,k:int)=ints(sum(xs,fn(v)=>v*k),count(xs,fn(v)=>v>0),sum(xs,fn(v)=>v*v),sum(xs,fn(v,i)=>i));",
    "fn filtered(xs:ints,k:int)=let ys=filter_ints(xs,fn(v)=>v>0) in ints(sum(ys,fn(v)=>v*k),count(ys,fn(v)=>v>k),sum(ys,fn(v,i)=>v*v+i));",
    "fn mapped(xs:ints)=let ys=map_ints(xs,fn(v,i)=>v+i) in ints(sum(ys,fn(v)=>v),sum(ys,fn(v)=>v*v));",
    "fn chars(s:text)=ints(sum(s,fn(v)=>v),count(s,fn(v)=>v>64));",
    "fn groups(xs:ints,ys:ints)=ints(sum(xs,fn(v)=>v),sum(ys,fn(v)=>v),count(xs,fn(v)=>v>0),count(ys,fn(v)=>v>0),sum(xs,fn(v)=>v));",
    "fn error_order(xs:ints,k:int)=ints(sum(xs,fn(v)=>v),fold(partial,xs,0),sum(xs,checked(k),fn(v,i,c)=>v*c));",
    "fn eager(xs:ints,k:int)=ints(sum(xs,checked(k),fn(v,i,c)=>v*c),fold(partial,xs,0),sum(xs,fn(v)=>v));"
  ].join("\n"));
  const compiled=compileNativeModule(p),a=await load(compiled),b=await load(compileNativeModule(p,{collections:false}));
  const rows=new Map(compiled.optimization.changes.filter(r=>r.strategy==="stream-product-fold").map(r=>[r.function,r]));
  for(const name of ["stats","filtered","mapped","chars","groups","error_order","eager"])
    assert.ok(rows.has(name),name);
  assert.equal(rows.get("stats").sharedFolds,3);
  assert.equal(rows.get("filtered").guardedProducers,1);
  assert.equal(rows.get("groups").sourceGroups,2);
  assert.equal(rows.get("groups").sharedFolds,4);
  assert.equal(rows.get("groups").removedFullPasses,3);
  const samples=[[],[0n],[-7n,3n,10n**80n],[4n,3n,2n,1n]];
  const sum=xs=>xs.reduce((n,v)=>n+v,0n),count=xs=>BigInt(xs.filter(v=>v>0n).length);
  for(const xs of samples){
    for(const k of [-3n,0n,7n]){
      const ys=xs.filter(v=>v>0n),mapped=xs.map((v,i)=>v+BigInt(i)),cases=[
        ["stats",{xs,k},[sum(xs)*k,count(xs),sum(xs.map(v=>v*v)),BigInt(xs.length*(xs.length-1)/2)]],
        ["filtered",{xs,k},[sum(ys)*k,BigInt(ys.filter(v=>v>k).length),sum(ys.map((v,i)=>v*v+BigInt(i)))]],
        ["mapped",{xs},[sum(mapped),sum(mapped.map(v=>v*v))]]
      ];
      for(const ys of samples)cases.push(["groups",{xs,ys},[sum(xs),sum(ys),count(xs),count(ys),sum(xs)]]);
      for(const [name,args,want] of cases){
        assert.deepEqual(a[name](...Object.values(args)),want,name);
        assert.deepEqual(b[name](...Object.values(args)),want,name);
        assert.deepEqual(runNativeProgram(p,name,args),want,name);
      }
    }
  }
  for(const s of ["","GS","A\ud83d\ude00","\u0000\ud800"]){
    const xs=s.split("").map(c=>BigInt(c.charCodeAt(0))),want=[sum(xs),BigInt(xs.filter(v=>v>64n).length)];
    assert.deepEqual(a.chars(s),want);assert.deepEqual(b.chars(s),want);
  }
  for(const m of [a,b]){
    assert.throws(()=>m.error_order([-1n],0n),e=>e.callee==="partial");
    assert.throws(()=>m.eager([-1n],0n),e=>e.callee==="checked");
    assert.throws(()=>m.error_order([],0n),e=>e.callee==="checked");
    assert.deepEqual(m.error_order([1n,2n],3n),[3n,3n,9n]);
  }
});

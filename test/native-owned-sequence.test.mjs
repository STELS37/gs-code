import test from "node:test";
import assert from "node:assert/strict";
import {compileNative,nativeArguments,runNativeProgram} from "../src/native-language.mjs";
import {tryNativeOwnedRegion} from "../src/native-owned-sequence.mjs";
import {createNativeResourcePool} from "../src/native-resources.mjs";

const project=(p,name,args,options={})=>{
  const functions=new Map(p.functions.map(f=>[f.name,f])),fn=functions.get(name);
  return tryNativeOwnedRegion(p,fn,nativeArguments(fn,args),functions,options);
};
const source=[
  "fn pair(s:ints,i:int,k:int)->ints=ints_set(ints_set(s,i,ints_get(s,i,0)+k),i+1,ints_get(s,i,0)-k);",
  "fn step(s:ints,i:int,k:int)->ints=i<0?s:pair(s,i,k);",
  "fn stage(s:ints,n:int,k:int)->ints=iterate(step,n,s,k);",
  "fn run(s:ints,n:int,k:int)->ints=stage(stage(s,n,k),n,k);"
].join("\n");

test("ordinary composed GS functions automatically execute in one private machine region",()=>{
  const p=compileNative(source),n=512,input=Array.from({length:n+1},(_,i)=>BigInt(i%17-8)),
    args={s:input,n,k:-3},expected=input.slice(),resources=createNativeResourcePool({maxBytes:1024*1024});
  for(let pass=0;pass<2;pass++)for(let i=0;i<n;i++){
    const old=expected[i];expected[i]=old-3n;expected[i+1]=old+3n;
  }
  const cold=project(p,"run",args,{resources}),warm=project(p,"run",args,{resources});
  assert.ok(cold);assert.equal(cold.execution.hostCalls,1);assert.equal(cold.execution.iterations,"1024");
  assert.equal(cold.execution.format,"s32");assert.equal(warm.execution.cached,true);
  assert.deepEqual(cold.value,expected);assert.deepEqual(warm.value,expected);
  assert.deepEqual(runNativeProgram(p,"run",args),expected);
  assert.deepEqual(runNativeProgram(p,"run",args,{physicalRegions:false}),expected);
  assert.deepEqual(input,Array.from({length:n+1},(_,i)=>BigInt(i%17-8)));
  assert.ok(Object.isFrozen(cold.value));
  assert.equal(resources.stats().pinnedBytes,0);
  assert.ok(resources.stats().kinds["native-owned-regions"].estimatedBytes>0);
  resources.setBudget(0);assert.equal(resources.stats().estimatedBytes,0);
  assert.equal(project(p,"run",args,{resources}),undefined);
  const constrained=createNativeResourcePool({maxBytes:65535});
  assert.equal(project(p,"run",args,{resources:constrained}),undefined);
  assert.equal(constrained.stats().pinnedBytes,0);
});

test("signed, unsigned and wider exact regions preserve values, including overflow fallback",()=>{
  const p=compileNative("fn step(s:ints,i:int,k:int)->ints=ints_set(s,0,ints_get(s,0,0)+k); fn run(s:ints,n:int,k:int)->ints=iterate(step,n,s,k);"),
    resources=createNativeResourcePool({maxBytes:1024*1024}),max=9007199254740991n;
  for(const [value,k,format] of [
    [-2147483648n,1,"s32"],[2147483647n,1,"safe64"],
    [4294967295n,-1,"u32"],[4294967295n,1,"safe64"],[-2147483648n,-1,"safe64"],
    [-max+10n,-1,"safe64"],[max,1,undefined],[max+1n,1,undefined]
  ]){
    const args={s:[value],n:4,k},expected=[value+4n*BigInt(k)];
    const result=project(p,"run",args,{resources,force:true});
    assert.equal(result?.execution.format,format);
    if(result)assert.deepEqual(result.value,expected);
    assert.deepEqual(runNativeProgram(p,"run",args),expected);
    assert.deepEqual(runNativeProgram(p,"run",args,{physicalRegions:false}),expected);
    assert.deepEqual(args.s,[value]);
  }
  const big={s:[max-3n],n:2048,k:1};
  assert.equal(project(p,"run",big,{resources}),undefined);
  assert.deepEqual(runNativeProgram(p,"run",big),[max+2045n]);
  assert.equal(resources.stats().pinnedBytes,0);
});

test("nonlinear ownership, partial helpers and unprofitable workloads retain mathematical execution",()=>{
  const p=compileNative([
    "fn partial(s:ints,i:int,k:int)->ints requires k>=0=ints_set(s,i,k);",
    "fn checked(s:ints,n:int,k:int)->ints=iterate(partial,n,s,k);",
    "fn append(s:ints,i:int)->ints=ints_concat(s,ints(i));",
    "fn append_many(s:ints,n:int)->ints=iterate(append,n,s);",
    "fn step(s:ints,i:int)->ints=ints_set(s,i+10,9999999999999999999999);",
    "fn outside(s:ints,n:int)->ints=iterate(step,n,s);",
    "fn noop(s:ints,i:int)->ints=ints_set(s,i,1);",
    "fn small(s:ints,n:int)->ints=iterate(noop,n,s);"
  ].join("\n"));
  assert.equal(project(p,"checked",{s:[0],n:2048,k:1},{force:true}),undefined);
  assert.throws(()=>runNativeProgram(p,"checked",{s:[0],n:2048,k:-1}),/precondition failed/);
  assert.equal(project(p,"append_many",{s:[0],n:10},{force:true}),undefined);
  assert.deepEqual(runNativeProgram(p,"append_many",{s:[0],n:3}),[0n,0n,1n,2n]);
  assert.equal(project(p,"small",{s:[0],n:1}),undefined);
  assert.deepEqual(runNativeProgram(p,"outside",{s:[0],n:10}),[0n]);
});

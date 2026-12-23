import test from "node:test";
import assert from "node:assert/strict";
import {compileNative,nativeArguments,runNativeProgram} from "../src/native-language.mjs";
import {tryNativeOwnedRegion} from "../src/native-owned-sequence.mjs";

import {runNativeBatch} from "../src/native-computation.mjs";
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


const demandSource=[
  "fn edit(s:ints,i:int,k:int)->ints=ints_set(ints_set(s,i,ints_get(s,i,0)+k),i+1,ints_get(s,i,0)-k);",
  "fn stage(s:ints,n:int,k:int)->ints=iterate(edit,n,s,k);",
  "fn metric(s:ints)->int=ints_get(s,0,0)+ints_get(s,1,0);",
  "fn report(s:ints,n:int,k:int)->int=metric(stage(s,n,k))+ints_get(stage(s,n,k),n,0);",
  "fn positive(a:ints,count:int,delta:int,j:int)->bool=ints_get(stage(a,count,delta),j,0)>0;",
  "fn read(n:int,k:int,a:ints,j:int)->int=ints_get(stage(a,n,k),j,-77);",
  "fn both(s:ints,n:int,k:int,b:bool)->int=b?metric(stage(s,n,k)):ints_get(stage(s,n,k),n,0);",
  "fn optional(s:ints,n:int,k:int,b:bool)->int=b?metric(stage(s,n,k)):17;",
  "fn old(s:ints,n:int,k:int)->int=metric(stage(s,n,k))+ints_get(s,0,0);",
  "fn different(s:ints,n:int,k:int)->int=metric(stage(s,n,k))+metric(stage(s,n,k+1));"
].join("\n");

test("scalar sinks consume one owned sequence directly without materializing the collection",()=>{
  const p=compileNative(demandSource),n=512,s=Array.from({length:n+1},(_,i)=>BigInt(i%17-8)),k=3,
    args={s,n,k},expected=s.slice();
  for(let i=0;i<n;i++){const old=expected[i];expected[i]=old+3n;expected[i+1]=old-3n;}
  const value=expected[0]+expected[1]+expected[n],
    report=project(p,"report",args);
  assert.equal(report.value,value);
  assert.equal(report.execution.hostCalls,1);
  assert.equal(report.execution.materializedElements,0);
  assert.equal(report.execution.iterations,String(n));
  assert.equal(runNativeProgram(p,"report",args),value);
  assert.equal(runNativeProgram(p,"report",args,{physicalRegions:false}),value);
  for(const b of [true,false]){
    const result=project(p,"both",{...args,b});
    assert.equal(result.value,b?expected[0]+expected[1]:expected[n]);
    assert.equal(result.execution.materializedElements,0);
  }
  const old=project(p,"old",args,{force:true});
  assert.ok(old);
  assert.equal(old.value,expected[0]+expected[1]+s[0]);
  assert.equal(old.execution.bytes,s.length*4);
  assert.equal(old.execution.materializedElements,0);
  assert.equal(old.execution.hostCalls,1);
  assert.equal(runNativeProgram(p,"old",args),runNativeProgram(p,"old",args,{physicalRegions:false}));
  assert.equal(project(p,"different",args,{force:true}),undefined);
  assert.equal(runNativeProgram(p,"different",args),runNativeProgram(p,"different",args,{physicalRegions:false}));
  assert.equal(project(p,"optional",{...args,b:false},{force:true}),undefined);
  assert.equal(runNativeProgram(p,"optional",{...args,n:9007199254740991n,b:false}),17n);
  assert.deepEqual(s,Array.from({length:n+1},(_,i)=>BigInt(i%17-8)));
});

test("last-use capture preserves old scalar observations, lazy choices and dependent indices",()=>{
  const p=compileNative(demandSource+"\n"+[
    "fn captured(s:ints,n:int,k:int,i:int,j:int)->int=ints_get(s,i,-77)+metric(stage(s,n,k))*2+ints_get(s,j,-88);",
    "fn conditional_old(s:ints,n:int,k:int,b:bool)->int=metric(stage(s,n,k))+(b?ints_get(s,0,0):ints_get(s,1,0));",
    "fn conditional_mix(s:ints,n:int,k:int,b:bool)->int=b?metric(stage(s,n,k))+ints_get(s,0,0):metric(stage(s,n,k));",
    "fn old_guard(s:ints,n:int,k:int)->int=ints_get(s,0,0)<0?metric(stage(s,n,k))+ints_get(s,1,0):metric(stage(s,n,k));",
    "fn post_guard(s:ints,n:int,k:int)->int=metric(stage(s,n,k))>0?metric(stage(s,n,k))+ints_get(s,0,0):metric(stage(s,n,k));",
    "fn dependent(s:ints,n:int,k:int)->int=ints_get(s,ints_get(stage(s,n,k),0,0),-99);",
    "fn old_bool(s:ints,n:int,k:int)->bool=(ints_get(s,0,0)<0)==(metric(stage(s,n,k))>0);"
  ].join("\n"));
  const s=Array.from({length:257},(_,i)=>BigInt(i%17-8)),original=s.slice(),args={s,n:256,k:3};
  for(const [name,bindings] of [
    ["captured",{...args,i:0,j:1}],["captured",{...args,i:-1,j:10000}],
    ["conditional_old",{...args,b:false}],["conditional_old",{...args,b:true}],
    ["conditional_mix",{...args,b:false}],["conditional_mix",{...args,b:true}],
    ["old_guard",args],["old_guard",{...args,s:s.map(x=>-x)}],
    ["old_bool",args]
  ]){
    const actual=project(p,name,bindings,{force:true});
    assert.ok(actual,name);
    assert.equal(actual.value,runNativeProgram(p,name,bindings,{physicalRegions:false}));
    assert.equal(actual.execution.bytes,s.length*4);
    assert.equal(actual.execution.materializedElements,0);
    assert.equal(actual.execution.hostCalls,1);
    assert.ok(actual.execution.capturedOldScalars>0);
    assert.deepEqual(s,original);
  }
  for(const [name,bindings] of [
    ["post_guard",args],["dependent",args]
  ]){
    // The old observation's demand or coordinate depends on the new version.
    // A destructive projection may not force it or read overwritten data.
    assert.equal(project(p,name,bindings,{force:true}),undefined);
    assert.equal(runNativeProgram(p,name,bindings),runNativeProgram(p,name,bindings,{physicalRegions:false}));
  }
});

test("independent scalar roots share an alpha-normalized producer with exact input bindings",()=>{
  const p=compileNative(demandSource),n=512,k=-3,s=Array.from({length:n+1},(_,i)=>i%17-8),
    requests=[
      {function:"report",arguments:{s,n,k}},
      {function:"positive",arguments:{a:s.map(String),count:n,delta:k,j:1}},
      {function:"read",arguments:{n,k,a:s.slice(),j:n}},
      {function:"read",arguments:{n,k,a:s.slice(),j:-1}}
    ],resources=createNativeResourcePool({maxBytes:1024*1024});
  const baseline=runNativeBatch(p,requests,{physicalRegions:false}),
    cold=runNativeBatch(p,requests,{resources}),warm=runNativeBatch(p,requests,{resources});
  assert.deepEqual(cold.values,baseline.values);assert.deepEqual(warm.values,baseline.values);
  const region=cold.execution.ownedRegion;
  assert.equal(region.producerExecutions,1);
  assert.equal(region.consumers,4);
  assert.equal(region.hostCalls,5);
  assert.equal(region.materializedElements,0);
  assert.equal(region.iterations,String(n));
  assert.equal(warm.execution.ownedRegion.cached,true);
  const reversed=runNativeBatch(p,requests.slice().reverse(),{resources});
  assert.deepEqual(reversed.values,baseline.values.slice().reverse());
  assert.equal(reversed.execution.ownedRegion.cached,true);
  assert.equal(resources.stats().pinnedBytes,0);
  for(const changed of [
    {...requests[1],arguments:{...requests[1].arguments,delta:k+1}},
    {...requests[1],arguments:{...requests[1].arguments,count:n-1}},
    {...requests[1],arguments:{...requests[1].arguments,a:s.map((v,i)=>i===n?v+1:v)}}
  ]){
    const rs=[requests[0],changed],result=runNativeBatch(p,rs,{resources});
    assert.equal(result.execution.ownedRegion,undefined);
    assert.deepEqual(result.values,runNativeBatch(p,rs,{physicalRegions:false}).values);
  }
  assert.equal(runNativeBatch(p,requests,{sharing:false}).execution.ownedRegion,undefined);
  assert.equal(runNativeBatch(p,requests,{maxMemoBytes:0}).execution.ownedRegion,undefined);
  assert.equal(runNativeBatch(p,requests,{resources:createNativeResourcePool({maxBytes:65535})}).execution.ownedRegion,undefined);
  resources.setBudget(0);assert.equal(resources.stats().estimatedBytes,0);
});

test("guarded capture never forces an inactive old recurrence, including batched consumers",()=>{
  const p=compileNative(demandSource+"\n"+[
    "fn sample(a:int,i:int,s:ints)->int=ints_get(s,i,a);",
    "fn guarded(s:ints,n:int,k:int,b:bool,count:int)->int=b?metric(stage(s,n,k))+iterate(sample,count,0,s):metric(stage(s,n,k));",
    "fn nested(s:ints,n:int,k:int,b:bool,c:bool,count:int)->int=b?(c?metric(stage(s,n,k))+iterate(sample,count,0,s):metric(stage(s,n,k))):metric(stage(s,n,k));",
    "fn guarded_bool(s:ints,n:int,k:int,b:bool)->bool=(metric(stage(s,n,k))>0)&&(b?true:ints_get(s,0,0)<0);"
  ].join("\n")),s=Array.from({length:513},(_,i)=>BigInt(i%17-8)),args={s,n:512,k:3};
  for(const [name,bindings] of [
    ["guarded",{...args,b:false,count:9007199254740991n}],
    ["guarded",{...args,b:true,count:7}],
    ["nested",{...args,b:false,c:true,count:9007199254740991n}],
    ["nested",{...args,b:true,c:false,count:9007199254740991n}],
    ["nested",{...args,b:true,c:true,count:7}]
  ]){
    const r=project(p,name,bindings,{force:true});
    assert.ok(r,name);
    assert.equal(r.value,runNativeProgram(p,name,bindings,{physicalRegions:false}));
    assert.equal(r.execution.materializedElements,0);assert.equal(r.execution.hostCalls,1);
  }
  const requests=[
    {function:"guarded",arguments:{...args,b:false,count:9007199254740991n}},
    {function:"guarded",arguments:{...args,b:true,count:7}},
    {function:"nested",arguments:{...args,b:true,c:false,count:9007199254740991n}},
    {function:"report",arguments:args}
  ];
  const r=runNativeBatch(p,requests),expected=runNativeBatch(p,requests,{physicalRegions:false});
  assert.deepEqual(r.values,expected.values);
  assert.equal(r.execution.ownedRegion.producerExecutions,1);
  assert.equal(r.execution.ownedRegion.captureUses,3);
  assert.equal(r.execution.ownedRegion.fallbackRequests,0);
});

test("batch last-use captures share exact old observations and a single transformed region",()=>{
  const p=compileNative(demandSource+"\n"+[
    "fn old_at(s:ints,n:int,k:int,j:int)->int=metric(stage(s,n,k))+ints_get(s,j,-77);",
    "fn old_again(a:ints,count:int,delta:int,i:int)->int=metric(stage(a,count,delta))-ints_get(a,i,-77);",
    "fn old_positive(s:ints,n:int,k:int)->bool=(metric(stage(s,n,k))>0)==(ints_get(s,0,0)>0);"
  ].join("\n")),s=Array.from({length:513},(_,i)=>BigInt(i%17-8)),original=s.slice(),n=512,k=3,
    requests=[{function:"old_at",arguments:{s,n,k,j:0}},
      {function:"old_again",arguments:{a:s.slice(),count:n,delta:k,i:0}},
      {function:"old_at",arguments:{s,n,k,j:1}},
      {function:"old_at",arguments:{s,n,k,j:-1}},
      {function:"old_positive",arguments:{s,n,k}},
      {function:"report",arguments:{s,n,k}}];
  const resources=createNativeResourcePool({maxBytes:1024*1024});
  const expected=runNativeBatch(p,requests,{physicalRegions:false}).values;
  const r=runNativeBatch(p,requests,{resources}),e=r.execution.ownedRegion;
  assert.deepEqual(r.values,expected);
  assert.equal(e.producerExecutions,1);assert.equal(e.consumers,6);
  assert.equal(e.captureUses,5);assert.equal(e.capturedOldScalars,4);
  assert.equal(e.hostCalls,11);assert.equal(e.bytes,s.length*4);
  assert.equal(e.materializedElements,0);assert.equal(e.fallbackRequests,0);
  assert.deepEqual(s,original);
  const reversed=runNativeBatch(p,requests.slice().reverse(),{resources});
  assert.deepEqual(reversed.values,expected.slice().reverse());
  assert.equal(reversed.execution.ownedRegion.cached,true);
  assert.equal(reversed.execution.ownedRegion.capturedOldScalars,4);
  assert.equal(resources.stats().pinnedBytes,0);
  const limited=createNativeResourcePool({maxBytes:65535});
  assert.deepEqual(runNativeBatch(p,requests,{resources:limited}).values,expected);
  assert.equal(limited.stats().pinnedBytes,0);
});

test("branching version graph captures original scalars once before destructive prefix transfer",()=>{
  const p=compileNative(demandSource+"\n"+[
    "fn next(s:ints,n:int,k:int,m:int,d:int)->ints=stage(stage(s,n,k),m,d);",
    "fn branch(s:ints,n:int,k:int,m:int,d:int,j:int)->int=ints_get(next(s,n,k,m,d),0,0)+ints_get(s,j,-99);",
    "fn root_old(s:ints,n:int,k:int,j:int)->int=ints_get(stage(s,n,k),0,0)-ints_get(s,j,-99);"
  ].join("\n")),s=Array.from({length:513},(_,i)=>BigInt(i%17-8)),args={s,n:512,k:3,m:128};
  const requests=[{function:"branch",arguments:{...args,d:2,j:0}},
    {function:"branch",arguments:{...args,d:-3,j:1}},
    {function:"root_old",arguments:{s,n:512,k:3,j:0}},
    {function:"branch",arguments:{...args,d:2,j:1}}];
  const resources=createNativeResourcePool({maxBytes:1024*1024});
  const r=runNativeBatch(p,requests,{resources}),e=r.execution.ownedRegion,g=e.versionGraph;
  assert.deepEqual(r.values,runNativeBatch(p,requests,{physicalRegions:false}).values);
  assert.equal(g.stages,3);assert.equal(g.avoidedStages,2);
  assert.equal(e.captureUses,4);assert.equal(e.capturedOldScalars,2);
  assert.equal(e.hostCalls,9);assert.equal(e.materializedElements,0);
  assert.equal(g.requiredBytes,2*Math.ceil(s.length*4/8)*8);
  assert.equal(resources.stats().pinnedBytes,0);
  assert.deepEqual(runNativeBatch(p,requests.slice().reverse(),{resources}).values,r.values.slice().reverse());
});

test("split capture words retain wide exact values and fall back atomically on overflow",()=>{
  const p=compileNative([
    "fn step(s:ints,i:int,k:int)->ints=ints_set(s,0,ints_get(s,0,0)+k);",
    "fn stage(s:ints,n:int,k:int)->ints=iterate(step,n,s,k);",
    "fn wide(s:ints,n:int,k:int)->int=2*ints_get(s,0,0)+ints_get(stage(s,n,k),0,0);",
    "fn difference(s:ints,n:int,k:int)->int=ints_get(stage(s,n,k),0,0)-2*ints_get(s,0,0);"
  ].join("\n")),max=9007199254740991n,resources=createNativeResourcePool({maxBytes:1024*1024});
  const requests=(s,k)=>["wide","difference"].map(f=>({function:f,arguments:{s,n:2048,k}}));
  for(const s of [[max-8192n],[-max+8192n],[4294967295n]]){
    const rs=requests(s,1),expected=runNativeBatch(p,rs,{physicalRegions:false}).values,r=runNativeBatch(p,rs,{resources});
    assert.deepEqual(r.values,expected);
    assert.equal(r.execution.ownedRegion.capturedOldScalars,1);
    assert.equal(r.execution.ownedRegion.captureUses,2);
    assert.equal(r.execution.ownedRegion.producerExecutions,1);
    assert.equal(r.execution.ownedRegion.fallbackRequests,0);
  }
  const rs=requests([max-3n],1),r=runNativeBatch(p,rs,{resources});
  assert.deepEqual(r.values,runNativeBatch(p,rs,{physicalRegions:false}).values);
  assert.equal(r.execution.ownedRegion,undefined);
  assert.equal(resources.stats().pinnedBytes,0);
});

test("scalar region results preserve signedness, wide integers and atomic overflow fallback",()=>{
  const p=compileNative([
    "fn step(s:ints,i:int,k:int)->ints=ints_set(s,0,ints_get(s,0,0)+k);",
    "fn stage(s:ints,n:int,k:int)->ints=iterate(step,n,s,k);",
    "fn read(s:ints,n:int,k:int)->int=ints_get(stage(s,n,k),0,0);",
    "fn double(a:ints,count:int,delta:int)->int=2*ints_get(stage(a,count,delta),0,0);",
    "fn positive(a:ints,count:int,delta:int)->bool=ints_get(stage(a,count,delta),0,0)>0;"
  ].join("\n")),max=9007199254740991n;
  for(const [value,k,format] of [
    [-2147483648n,1,"s32"],[2147483647n,1,"safe64"],
    [4294967295n,0,"u32"],[-max+10n,0,"safe64"],
    [max-3n,1,undefined]
  ]){
    const n=2048,s=[value],expected=value+BigInt(n*k),
      args={s,n,k},requests=[{function:"read",arguments:args},
        {function:"double",arguments:{a:s,count:n,delta:k}},
        {function:"positive",arguments:{a:s,count:n,delta:k}}];
    const scalar=project(p,"read",args),batch=runNativeBatch(p,requests);
    assert.equal(scalar?.execution.format,format);
    if(scalar)assert.equal(scalar.value,expected);
    assert.deepEqual(batch.values,[expected,2n*expected,expected>0n]);
    assert.equal(runNativeProgram(p,"read",args),expected);
    if(format)assert.equal(batch.execution.ownedRegion.producerExecutions,1);
    else assert.equal(batch.execution.ownedRegion,undefined);
    assert.deepEqual(s,[value]);
  }
});


test("sequence admission reuses only exact owned immutable witnesses",()=>{
  const p=compileNative("fn f(s:ints)->ints=s;"),fn=p.functions[0],
    raw=[1n,"2",3],first=nativeArguments(fn,{s:raw}).get("s");
  const admit=s=>nativeArguments(fn,{s},{sequenceWitness:first}).get("s");
  assert.equal(admit([1,2n,"3"]),first);
  assert.ok(Object.isFrozen(first));
  raw[2]=4n;
  assert.deepEqual(admit(raw),[1n,2n,4n]);
  assert.deepEqual(admit([1,2]),[1n,2n]);
  assert.deepEqual(admit([1,2,3,4]),[1n,2n,3n,4n]);
  assert.throws(()=>admit([1,2,3.5]),/invalid ints element/);
  const fake=Object.freeze([1n,2n,3n]);
  assert.notEqual(nativeArguments(fn,{s:raw},{sequenceWitness:fake}).get("s"),fake);
  let witnessed;
  const selected=nativeArguments(fn,{s:raw},{sequenceWitness:value=>{
    witnessed=value;return first;
  }}).get("s");
  assert.equal(witnessed,raw);assert.deepEqual(selected,[1n,2n,4n]);
  assert.notEqual(selected,first);
  assert.deepEqual(first,[1n,2n,3n]);
});

test("interleaved GS versions share producers and retire one physical workspace",()=>{
  const p=compileNative(demandSource+"\nfn plain(x:int)->int=x+1;"),
    small=Array.from({length:513},(_,i)=>BigInt(i%17-8)),
    changed=small.map((v,i)=>i===7?v+1n:v),
    large=Array.from({length:17000},(_,i)=>BigInt(i%19-9)),
    resources=createNativeResourcePool({maxBytes:2*1024*1024});
  // The second snapshot has the same sampled cells and length as the
  // first. The exact comparison must distinguish their internal cells.
  const read=(s,n,k,j)=>({function:"read",arguments:{a:s,n,k,j}});
  const positive=(s,n,k,j)=>({function:"positive",arguments:{a:s,count:n,delta:k,j}});
  const requests=[
    read(small,512,3,7),read(large,128,-2,16999),read(changed,512,3,7),
    positive(small,512,3,512),read(small,512,4,512),
    positive(large,128,-2,128),read(changed,512,3,512),
    read(small,512,4,16999),
    {function:"plain",arguments:{x:19}},
    read(small,512,-3,0),positive(small,512,-3,512)
  ];
  const expected=requests.map(r=>{
    if(r.function==="plain")return 20n;
    const a=r.arguments.a.slice(),n=r.arguments.n??r.arguments.count,k=BigInt(r.arguments.k??r.arguments.delta);
    for(let i=0;i<n;i++){const old=a[i];a[i]=old+k;if(i+1<a.length)a[i+1]=old-k;}
    const j=r.arguments.j;
    return r.function==="positive"?(a[j]??0n)>0n:a[j]??-77n;
  });
  const result=runNativeBatch(p,requests,{resources});
  assert.deepEqual(result.values,expected);
  const e=result.execution.ownedRegion;
  assert.equal(e.schema,"gs-code/native-owned-schedule-v1");
  assert.equal(e.producerExecutions,5);
  assert.equal(e.consumers,10);
  assert.equal(e.fallbackRequests,1);
  assert.equal(e.hostCalls,15);
  assert.equal(e.materializedElements,0);
  assert.equal(e.snapshots,4);
  assert.equal(e.workspace.allocations,2);
  assert.equal(e.workspace.growths,1);
  assert.equal(e.workspace.reuses,2);
  assert.equal(e.workspace.peakBytes,2*65536);
  assert.equal(resources.stats().pinnedBytes,0);
  assert.equal(small[7],-1n);assert.equal(changed[7],0n);
  assert.deepEqual(runNativeBatch(p,requests.slice(0,1).concat(requests[3]),{physicalRegions:false}).values,
    [expected[0],expected[3]]);
});

test("failed physical versions fall back independently and preserve subsequent regions",()=>{
  const p=compileNative([
    "fn edit(s:ints,i:int,k:int)->ints=ints_set(s,0,ints_get(s,0,0)+k);",
    "fn stage(s:ints,n:int,k:int)->ints=iterate(edit,n,s,k);",
    "fn read(s:ints,n:int,k:int)->int=ints_get(stage(s,n,k),0,0);",
    "fn flag(s:ints,n:int,k:int)->bool=ints_get(stage(s,n,k),0,0)>0;",
    "fn partial(x:int)->int requires x>0=x;"
  ].join("\n")),max=9007199254740991n,n=2048,
    resources=createNativeResourcePool({maxBytes:1024*1024});
  const request=(name,s,k)=>({function:name,arguments:{s,n,k}});
  const small=[-20n],overflow=[max-3n],wide=[2147483647n];
  const requests=[
    request("read",small,1),request("read",overflow,1),request("read",wide,1),
    request("flag",small,1),request("flag",overflow,1),request("flag",wide,1),
    request("read",small,-1),request("flag",small,-1)
  ];
  const result=runNativeBatch(p,requests,{resources});
  assert.deepEqual(result.values,[2028n,max+2045n,2147485695n,true,true,true,-2068n,false]);
  assert.deepEqual(result.values,runNativeBatch(p,requests,{physicalRegions:false}).values);
  const e=result.execution.ownedRegion;
  assert.equal(e.groups,3);assert.equal(e.consumers,6);assert.equal(e.fallbackRequests,2);
  assert.equal(e.workspace.allocations,1);assert.equal(e.workspace.growths,0);
  assert.equal(e.workspace.peakBytes,65536);
  assert.equal(resources.stats().pinnedBytes,0);
  let readLater=false;
  const late={function:"read",get arguments(){readLater=true;return {s:small,n,k:1};}};
  assert.throws(()=>runNativeBatch(p,[requests[0],requests[3],{function:"partial",arguments:{x:0}},late],{resources}),
    /precondition failed for partial/);
  assert.equal(readLater,false);
  assert.equal(resources.stats().pinnedBytes,0);
  const limited=createNativeResourcePool({maxBytes:64});
  assert.deepEqual(runNativeBatch(p,requests,{resources:limited}).values,result.values);
  assert.equal(limited.stats().pinnedBytes,0);
});

test("abandoned multi-version admission releases snapshots before reference execution",()=>{
  const p=compileNative(demandSource),s=Array.from({length:513},(_,i)=>i%17-8),
    resources=createNativeResourcePool({maxBytes:1024*1024}),
    requests=[{function:"read",arguments:{a:s,n:512,k:1,j:0}},
      {function:"read",arguments:{a:s,n:512,k:1,j:512}},
      {function:"read",arguments:{a:[1,2.5],n:512,k:1,j:0}}];
  assert.throws(()=>runNativeBatch(p,requests,{resources}),/invalid ints element/);
  assert.equal(resources.stats().pinnedBytes,0);
  resources.setBudget(0);assert.equal(resources.stats().estimatedBytes,0);
});

test("GS shares nested transition prefixes across distinct declarations and orders branches by pressure",()=>{
  const p=compileNative([
    "fn edit(s:ints,i:int,k:int)->ints=ints_set(ints_set(s,i,ints_get(s,i,0)+k),i+1,ints_get(s,i,0)-k);",
    "fn stage(s:ints,n:int,k:int)->ints=iterate(edit,n,s,k);",
    "fn prep(a:ints,count:int,delta:int)->ints=stage(a,count,delta);",
    "fn branch(a:ints,n:int,k:int,m:int,d:int)->ints=stage(prep(a,n,k),m,d+1);",
    "fn deep(a:ints,n:int,k:int,m:int,d:int,e:int)->ints=stage(branch(a,n,k,m,d),m,e);",
    "fn root(s:ints,n:int,k:int,j:int)->int=ints_get(prep(s,n,k),j,-77);",
    "fn leaf(s:ints,n:int,k:int,m:int,d:int,j:int)->int=ints_get(branch(s,n,k,m,d),j,-77);",
    "fn twig(s:ints,n:int,k:int,m:int,d:int,e:int,j:int)->int=ints_get(deep(s,n,k,m,d,e),j,-77);"
  ].join("\n")),s=Array.from({length:513},(_,i)=>BigInt(i%17-8)),n=512,k=3,m=128,
    args={s,n,k},resources=createNativeResourcePool({maxBytes:1024*1024});
  const requests=[
    {function:"twig",arguments:{...args,m,d:1,e:5,j:127}},
    {function:"leaf",arguments:{...args,m,d:9,j:128}},
    {function:"twig",arguments:{...args,m,d:1,e:-5,j:0}},
    {function:"root",arguments:{...args,j:512}},
    {function:"leaf",arguments:{...args,m,d:1,j:0}}
  ];
  function stage(a,count,delta){
    const copy=a.slice();
    for(let i=0;i<count;i++){
      const old=copy[i];copy[i]=old+BigInt(delta);if(i+1<copy.length)copy[i+1]=old-BigInt(delta);
    }
    return copy;
  }
  const prefix=stage(s,n,k),branchA=stage(prefix,m,2),branchB=stage(prefix,m,10),
    expected=[stage(branchA,m,5)[127],branchB[128],stage(branchA,m,-5)[0],prefix[512],branchA[0]];
  const result=runNativeBatch(p,requests,{resources}),graph=result.execution.ownedRegion.versionGraph;
  assert.deepEqual(result.values,expected);
  assert.deepEqual(result.values,runNativeBatch(p,requests,{physicalRegions:false}).values);
  assert.equal(graph.components,1);assert.equal(graph.stages,5);assert.equal(graph.avoidedStages,6);
  assert.equal(graph.avoidedIterations,String(4*n+2*m));
  assert.equal(graph.forkCopies,2);assert.equal(graph.transfers,3);
  assert.equal(graph.requiredBytes,2*Math.ceil(s.length*4/8)*8);
  assert.equal(graph.separateVersionBytes,6*Math.ceil(s.length*4/8)*8);
  assert.equal(graph.verifiedPlacements,3);
  assert.equal(result.execution.ownedRegion.workspace.allocations,1);
  assert.equal(result.execution.ownedRegion.materializedElements,0);
  assert.deepEqual(s,Array.from({length:513},(_,i)=>BigInt(i%17-8)));
  assert.equal(resources.stats().pinnedBytes,0);
  const reverse=runNativeBatch(p,requests.slice().reverse(),{resources});
  assert.deepEqual(reverse.values,expected.slice().reverse());
  assert.equal(reverse.execution.ownedRegion.versionGraph.requiredBytes,graph.requiredBytes);
  assert.equal(reverse.execution.ownedRegion.cached,true);
  resources.setBudget(0);assert.equal(resources.stats().estimatedBytes,0);
});

test("version graphs retry wide private regions and abandon overflowing or unadmitted graphs",()=>{
  const p=compileNative([
    "fn edit(s:ints,i:int,k:int)->ints=ints_set(s,0,ints_get(s,0,0)+k);",
    "fn stage(s:ints,n:int,k:int)->ints=iterate(edit,n,s,k);",
    "fn base(s:ints,n:int,k:int)->int=ints_get(stage(s,n,k),0,0);",
    "fn branch(s:ints,n:int,k:int,d:int)->int=ints_get(stage(stage(s,n,k),n,d),0,0);"
  ].join("\n")),n=2048,resources=createNativeResourcePool({maxBytes:2*1024*1024});
  function requests(s){return [{function:"branch",arguments:{s,n,k:1,d:2}},
    {function:"base",arguments:{s,n,k:1}},{function:"branch",arguments:{s,n,k:1,d:-2}}];}
  const s=[2147483647n],result=runNativeBatch(p,requests(s),{resources});
  assert.deepEqual(result.values,[s[0]+6144n,s[0]+2048n,s[0]-2048n]);
  assert.equal(result.execution.ownedRegion.formats.safe64,3);
  assert.equal(result.execution.ownedRegion.versionGraph.stages,3);
  assert.equal(result.execution.ownedRegion.versionGraph.requiredBytes,16);
  assert.equal(resources.stats().pinnedBytes,0);
  const large=Array(8193).fill(0n),limited=createNativeResourcePool({maxBytes:200000});
  const constrained=runNativeBatch(p,requests(large),{resources:limited});
  assert.deepEqual(constrained.values,[6144n,2048n,-2048n]);
  assert.equal(constrained.execution.ownedRegion,undefined);
  assert.equal(limited.stats().pinnedBytes,0);
  const max=9007199254740991n,overflow=runNativeBatch(p,requests([max-3n]),{resources});
  assert.deepEqual(overflow.values,[max+6141n,max+2045n,max-2051n]);
  assert.equal(overflow.execution.ownedRegion,undefined);
  assert.equal(resources.stats().pinnedBytes,0);
});

test("collection outputs and scalar demands share a prefix without aliasing later versions",()=>{
  const p=compileNative([
    "fn edit(s:ints,i:int,k:int)->ints=ints_set(s,i,ints_get(s,i,0)+k);",
    "fn stage(s:ints,n:int,k:int)->ints=iterate(edit,n,s,k);",
    "fn next(s:ints,n:int,k:int,d:int)->ints=stage(stage(s,n,k),n,d);",
    "fn read(s:ints,n:int,k:int,d:int,j:int)->int=ints_get(next(s,n,k,d),j,0);"
  ].join("\n")),s=Array(2048).fill(-5n),args={s,n:2048,k:7},
    requests=[{function:"next",arguments:{...args,d:3}},
      {function:"read",arguments:{...args,d:-9,j:0}},
      {function:"stage",arguments:args},{function:"next",arguments:{...args,d:3}},
      {function:"read",arguments:{...args,d:3,j:2047}}];
  const resources=createNativeResourcePool({maxBytes:1024*1024}),
    result=runNativeBatch(p,requests,{resources,denseFusion:false}),e=result.execution.ownedRegion;
  assert.deepEqual(result.values,[Array(2048).fill(5n),-7n,Array(2048).fill(2n),Array(2048).fill(5n),5n]);
  assert.deepEqual(result.values,runNativeBatch(p,requests,{physicalRegions:false}).values);
  assert.equal(result.values[0],result.values[3]);assert.ok(Object.isFrozen(result.values[0]));
  assert.equal(e.versionGraph.stages,3);assert.equal(e.versionGraph.avoidedStages,4);
  assert.equal(e.collectionOutputs,3);assert.equal(e.materializedElements,4096);
  assert.equal(e.intermediateMaterializedElements,0);assert.equal(e.hostCalls,5);
  assert.deepEqual(s,Array(2048).fill(-5n));assert.equal(resources.stats().pinnedBytes,0);
});


test("multi-input DAGs reuse prepared versions and retain captured originals",()=>{
  const p=compileNative([
    "fn edit(s:ints,i:int,k:int)->ints=ints_set(s,i,ints_get(s,i,0)+k);",
    "fn stage(s:ints,n:int,k:int)->ints=iterate(edit,n,s,k);",
    "fn combine(s:ints,i:int,t:ints)->ints=ints_set(s,i,ints_get(s,i,0)+ints_get(t,i,0));",
    "fn zip(s:ints,t:ints,n:int)->ints=iterate(combine,n,s,t);",
    "fn joined(a:ints,b:ints,n:int)->ints=zip(stage(a,n,3),stage(b,n,5),n);",
    "fn read(a:ints,b:ints,n:int)->int=ints_get(joined(a,b,n),0,0)+ints_get(stage(a,n,3),0,0);",
    "fn doubled(a:ints,n:int)->ints=zip(stage(a,n,3),stage(a,n,3),n);",
    "fn measure(a:ints,b:ints,n:int)->int=ints_len(joined(a,b,n))+ints_len(stage(b,n,5));"
  ].join("\n")),n=2048,a=Array(n).fill(1n),b=Array(n-1).fill(2n),args={a,b,n},
    requests=[{function:"read",arguments:args},{function:"joined",arguments:args},
      {function:"doubled",arguments:{a,n}},{function:"measure",arguments:args},
      {function:"joined",arguments:args}],
    resources=createNativeResourcePool({maxBytes:1024*1024});
  const cold=runNativeBatch(p,requests,{resources,denseFusion:false}),warm=runNativeBatch(p,requests,{resources,denseFusion:false});
  const expected=Array(n).fill(11n);expected[n-1]=4n;
  assert.deepEqual(cold.values,[15n,expected,Array(n).fill(8n),BigInt(2*n-1),expected]);
  assert.deepEqual(cold.values,runNativeBatch(p,requests,{physicalRegions:false}).values);
  assert.deepEqual(warm.values,cold.values);
  const e=cold.execution.ownedRegion,g=e.versionGraph;
  assert.equal(e.schema,"gs-code/native-owned-dag-v1");
  assert.equal(g.stages,4);assert.ok(g.avoidedStages>=5);
  assert.equal(e.snapshots,2);assert.equal(e.intermediateMaterializedElements,0);
  assert.equal(e.materializedElements,n*2);assert.equal(cold.values[1],cold.values[4]);
  assert.ok(g.forkCopies>=1);assert.ok(g.requiredBytes<g.separateVersionBytes);
  assert.equal(warm.execution.ownedRegion.cached,true);
  assert.equal(project(p,"read",args,{resources}).value,15n);
  assert.deepEqual(a,Array(n).fill(1n));assert.deepEqual(b,Array(n-1).fill(2n));
  assert.equal(resources.stats().pinnedBytes,0);
});

test("multi-input projection handles empty inputs, exact widening, and mathematical overflow fallback",()=>{
  const p=compileNative([
    "fn add(s:ints,i:int,t:ints)->ints=ints_set(s,i,ints_get(s,i,0)+ints_get(t,i,7));",
    "fn zip(s:ints,t:ints,n:int)->ints=iterate(add,n,s,t);",
    "fn answer(s:ints,t:ints,n:int)->int=ints_get(zip(s,t,n),0,-1);"
  ].join("\n")),n=2048,resources=createNativeResourcePool({maxBytes:1024*1024});
  for(const [s,t,format,expected] of [
    [Array(n).fill(2n),[],"s32",9n],
    [[],Array(n).fill(2n),"s32",-1n],
    [Array(n).fill(2147483647n),Array(n).fill(1n),"safe64",2147483648n],
    [Array(n).fill(9007199254740991n),Array(n).fill(1n),undefined,9007199254740992n]
  ]){
    const args={s,t,n},result=project(p,"answer",args,{resources,pointwiseDemand:false,denseFusion:false});
    assert.equal(result?.execution.format,format);
    if(result)assert.equal(result.value,expected);
    assert.equal(runNativeProgram(p,"answer",args),expected);
    assert.equal(resources.stats().pinnedBytes,0);
  }
});


test("pointwise demand eliminates intermediate versions and exact per-cell work across multi-input branches",()=>{
  const p=compileNative([
    "fn delta(x:int,k:int)->int=x+k;",
    "fn step(s:ints,i:int,k:int)->ints=i>=2?ints_set(s,i,delta(ints_get(s,i,-9),k)):s;",
    "fn prep(s:ints,n:int,k:int)->ints=iterate(step,n,s,k);",
    "fn join_step(s:ints,i:int,t:ints,k:int)->ints=ints_set(s,i,ints_get(s,i,0)+ints_get(t,i-1,7)+k);",
    "fn join(s:ints,t:ints,n:int,k:int)->ints=iterate(join_step,n,s,t,k);",
    "fn branch(a:ints,b:ints,n:int,k:int)->ints=join(prep(a,n,3),prep(b,n,5),n,k);",
    "fn read(a:ints,b:ints,n:int,k:int,j:int)->int=ints_get(branch(a,b,n,k),j,-77)+ints_get(prep(a,n,3),j,0);",
    "fn flag(a:ints,b:ints,n:int,k:int,j:int)->bool=ints_get(branch(a,b,n,k),j,0)>0;"
  ].join("\n")),n=2048,a=Array.from({length:n},(_,i)=>BigInt(i%17-8)),b=Array.from({length:n-1},(_,i)=>BigInt(i%11-5)),
    resources=createNativeResourcePool({maxBytes:1024*1024});
  const requests=[0,1,2,17,n-1,n,-1].flatMap(j=>[0,1].flatMap(k=>[
    {function:"read",arguments:{a,b,n,k,j}},{function:"flag",arguments:{a,b,n,k,j}}]));
  const before=[a.slice(),b.slice()],result=runNativeBatch(p,requests,{resources}),e=result.execution.ownedRegion;
  assert.deepEqual(result.values,runNativeBatch(p,requests,{pointwiseDemand:false,denseFusion:false}).values);
  assert.deepEqual(result.values,runNativeBatch(p,requests,{physicalRegions:false}).values);
  assert.equal(e.schema,"gs-code/native-pointwise-demand-v1");
  assert.equal(e.pointwise.stages,4);
  assert.ok(e.pointwise.cellHits>0);
  assert.ok(BigInt(e.pointwise.evaluatedUpdates)<40n);
  assert.ok(BigInt(e.pointwise.eliminatedIterations)>8000n);
  assert.equal(e.workspace.allocations,0);assert.equal(e.versionGraph.copiedBytes,0);
  assert.equal(e.materializedElements,0);assert.deepEqual([a,b],before);
  assert.equal(resources.stats().pinnedBytes,0);
});

test("pointwise projection admits arbitrary exact integers and skips unreachable updates",()=>{
  const p=compileNative([
    "fn step(s:ints,i:int,k:int)->ints=ints_set(s,i,ints_get(s,i,0)*k+i);",
    "fn stage(s:ints,n:int,k:int)->ints=iterate(step,n,s,k);",
    "fn read(s:ints,n:int,k:int,j:int)->int=ints_get(stage(s,n,k),j,-7);",
    "fn size(s:ints,n:int,k:int)->int=ints_len(stage(s,n,k));"
  ].join("\n")),n=10n**30n,k=2n**90n,s=[2n**100n,3n,-4n],resources=createNativeResourcePool({maxBytes:65536});
  // Keep the regression bounded even if the demand optimization is
  // removed: the public batch may otherwise execute the huge count.
  const count=2048;
  const result=runNativeBatch(p,[
    {function:"read",arguments:{s,n:count,k,j:0}},
    {function:"read",arguments:{s,n:count,k,j:2}},
    {function:"read",arguments:{s,n:count,k,j:3}},
    {function:"size",arguments:{s,n:count,k}}
  ],{resources});
  assert.deepEqual(result.values,[s[0]*k,-4n*k+2n,-7n,3n]);
  assert.equal(result.execution.ownedRegion.pointwise.evaluatedUpdates,"2");
  assert.equal(result.execution.ownedRegion.pointwise.plannedUpdates,"3");
  assert.equal(result.execution.ownedRegion.pointwise.eliminatedIterations,String(count-2));
  const huge=project(p,"read",{s,n,k,j:1},{resources});
  assert.equal(huge.value,3n*k+1n);
  assert.equal(huge.execution.pointwise.eliminatedIterations,String(n-1n));
  assert.equal(resources.stats().pinnedBytes,0);
});

test("pointwise projection combines maps and counted updates, including guarded identity cells",()=>{
  const p=compileNative([
    "fn m(x:int,i:int,t:ints)->int=x+ints_get(t,i+1,4)+i;",
    "fn mapped(s:ints,t:ints)->ints=map_ints(m,s,t);",
    "fn change(s:ints,i:int)->ints=i<2?s:i<4?ints_set(s,i,2*ints_get(s,i,0)):s;",
    "fn stage(s:ints,t:ints,n:int)->ints=iterate(change,n,mapped(s,t));",
    "fn prepared(s:ints,n:int)->ints=iterate(change,n,s);",
    "fn output(s:ints,t:ints,n:int)->ints=prepared(mapped(s,t),n);",
    "fn read(s:ints,t:ints,n:int,j:int)->int=ints_get(output(s,t,n),j,-7);"
  ].join("\n")),s=Array.from({length:128},(_,i)=>BigInt(i-5)),t=[1n,2n,3n,4n],n=100,
    requests=[-1,0,2,3,4,127,128].map(j=>({function:"read",arguments:{s,t,n,j}}));
  const result=runNativeBatch(p,requests);
  assert.deepEqual(result.values,runNativeBatch(p,requests,{physicalRegions:false}).values);
  assert.equal(result.execution.ownedRegion.schema,"gs-code/native-pointwise-demand-v1");
  assert.equal(result.execution.ownedRegion.pointwise.stages,2);
  assert.equal(result.execution.ownedRegion.workspace.peakBytes,0);
});

test("cross-cell dependence and optional branches preserve their mathematical evaluation",()=>{
  const p=compileNative([
    "fn local(s:ints,i:int)->ints=ints_set(s,i,ints_get(s,i,0)+1);",
    "fn prepare(s:ints,n:int)->ints=iterate(local,n,s);",
    "fn adjacent(s:ints,i:int)->ints=ints_set(s,i,ints_get(s,i-1,0)+1);",
    "fn dependent(s:ints,n:int)->ints=iterate(adjacent,n,s);",
    "fn read(s:ints,n:int,j:int)->int=ints_get(dependent(prepare(s,n),n),j,-1);",
    "fn optional(s:ints,n:int,b:bool)->int=b?ints_get(prepare(s,n),0,0):7;"
  ].join("\n")),s=Array(2048).fill(10n),args={s,n:2048,j:2047},
    r=project(p,"read",args);
  assert.equal(r.value,2048n);assert.notEqual(r.execution.schema,"gs-code/native-pointwise-demand-v1");
  const requests=[{function:"read",arguments:args},{function:"optional",arguments:{s,n:2048,b:false}}];
  assert.deepEqual(runNativeBatch(p,requests).values,[2048n,7n]);
  assert.equal(runNativeProgram(p,"optional",{s,n:10n**30n,b:false}),7n);
  const resources=createNativeResourcePool({maxBytes:64});
  const limited=runNativeBatch(p,requests,{resources});
  assert.deepEqual(limited.values,[2048n,7n]);assert.equal(resources.stats().pinnedBytes,0);
});


test("inline iterations, nested maps and selected collection branches use canonical pointwise stages",()=>{
  const p=compileNative([
    "fn m(x:int,i:int,k:int)->int=x+k+i;",
    "fn change(s:ints,i:int,k:int)->ints=ints_set(s,i,ints_get(s,i,0)*k);",
    "fn coupled(s:ints,i:int,k:int)->ints=ints_set(s,i,ints_get(s,i-1,0)+k);",
    "fn direct(s:ints,n:int,k:int,j:int)->int=ints_get(iterate(change,n,map_ints(m,s,k),k),j,-7);",
    "fn nested(s:ints,n:int,k:int)->ints=iterate(change,n,map_ints(m,s,k),k);",
    "fn read(s:ints,n:int,k:int,j:int)->int=ints_get(nested(s,n,k),j,-7);",
    "fn choose(s:ints,n:int,k:int,b:bool,j:int)->int=ints_get(b?iterate(change,n,map_ints(m,s,k),k):iterate(coupled,n,s,k),j,-7);"
  ].join("\n")),s=Array.from({length:512},(_,i)=>BigInt(i%17-8)),n=256,k=3,
    requests=[{function:"direct",arguments:{s,n,k,j:51}},
      {function:"read",arguments:{s,n,k,j:51}},{function:"choose",arguments:{s,n,k,b:true,j:300}}];
  const result=runNativeBatch(p,requests),e=result.execution.ownedRegion;
  assert.deepEqual(result.values,runNativeBatch(p,requests,{physicalRegions:false}).values);
  assert.equal(e.schema,"gs-code/native-pointwise-demand-v1");
  assert.equal(e.pointwise.stages,2);
  assert.equal(e.pointwise.uniqueCells,4);
  assert.ok(e.pointwise.cellHits>0);
  assert.equal(project(p,"choose",{s,n:10n**30n,k,b:true,j:0}).value,3n*(s[0]+3n));
  assert.equal(runNativeProgram(p,"choose",{s,n,k,b:false,j:51}),156n);
});


test("exact pointwise final outputs materialize only demanded cells and preserve duplicate identity",()=>{
  const p=compileNative([
    "fn change(s:ints,i:int,k:int)->ints=ints_set(s,i,ints_get(s,i,0)*k+i);",
    "fn stage(s:ints,n:int,k:int)->ints=iterate(change,n,s,k);",
    "fn read(s:ints,n:int,k:int,j:int)->int=ints_get(stage(s,n,k),j,-7);"
  ].join("\n")),s=[2n**90n,-3n,5n],n=4096,k=2n**70n,args={s,n,k},
    expected=[s[0]*k,-3n*k+1n,5n*k+2n],resources=createNativeResourcePool({maxBytes:65536});
  const result=runNativeBatch(p,[{function:"stage",arguments:args},
    {function:"read",arguments:{...args,j:1}},{function:"stage",arguments:args}],{resources});
  assert.deepEqual(result.values,[expected,expected[1],expected]);
  assert.equal(result.values[0],result.values[2]);assert.ok(Object.isFrozen(result.values[0]));
  const e=result.execution.ownedRegion;
  assert.equal(e.schema,"gs-code/native-pointwise-demand-v1");
  assert.equal(e.materializedElements,3);assert.equal(e.collectionOutputs,2);
  assert.equal(e.intermediateMaterializedElements,0);
  assert.equal(e.pointwise.evaluatedUpdates,"3");
  assert.equal(project(p,"stage",{...args,n:10n**30n},{resources}).execution.pointwise.eliminatedIterations,String(10n**30n-3n));
  const empty=project(p,"stage",{s:[],n:10n**30n,k},{resources});
  assert.deepEqual(empty.value,[]);assert.equal(empty.execution.pointwise.evaluatedUpdates,"0");
  assert.equal(resources.stats().pinnedBytes,0);
});

test("independent indexed demand matches randomized mathematical captures and branch guards",()=>{
  const p=compileNative([
    "fn m(x:int,i:int,t:ints,k:int)->int=x+ints_get(t,i-2,k)-i;",
    "fn step(s:ints,i:int,t:ints,k:int)->ints=i<k?s:ints_set(s,i,ints_get(s,i,0)*2+ints_get(t,i+1,-3));",
    "fn read(s:ints,t:ints,n:int,k:int,j:int)->int=ints_get(iterate(step,n,map_ints(m,s,t,k),t,k),j,-77);"
  ].join("\n"));
  let state=0x4a1081c7;
  const rnd=n=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return (state>>>8)%n;};
  const at=(s,i,d)=>i>=0&&i<s.length?s[i]:d;
  for(let trial=0;trial<48;trial++){
    const s=Array.from({length:rnd(40)},()=>BigInt(rnd(31)-15)),
      t=Array.from({length:rnd(40)},()=>BigInt(rnd(31)-15)),
      n=64+rnd(128),k=rnd(18)-5;
    const initial=s.map((x,i)=>x+at(t,i-2,BigInt(k))-BigInt(i)),
      expected=initial.map((x,i)=>i<n&&i>=k?2n*x+at(t,i+1,-3n):x),
      requests=[-1,0,rnd(42),s.length-1,s.length].map(j=>({function:"read",arguments:{s,t,n,k,j}}));
    const result=runNativeBatch(p,requests);
    assert.deepEqual(result.values,requests.map(r=>at(expected,r.arguments.j,-77n)));
    assert.equal(result.execution.ownedRegion.schema,"gs-code/native-pointwise-demand-v1");
    assert.equal(result.execution.ownedRegion.workspace.peakBytes,0);
  }
});

test("dense fusion composes maps and guarded independent updates into one machine traversal",()=>{
  const p=compileNative([
    "fn mapped_value(x:int,i:int,t:ints)->int=x+ints_get(t,i-1,3)+i;",
    "fn mapped(s:ints,t:ints)->ints=map_ints(mapped_value,s,t);",
    "fn scale_cell(s:ints,i:int,k:int)->ints=i>=2?ints_set(s,i,ints_get(s,i,0)*k+ints_len(s)):s;",
    "fn scale(s:ints,n:int,k:int)->ints=iterate(scale_cell,n,s,k);",
    "fn mix_cell(s:ints,i:int,t:ints,k:int)->ints=ints_set(s,i,ints_get(s,i,0)+ints_get(t,i+1,5)+k);",
    "fn mix(s:ints,t:ints,n:int,k:int)->ints=iterate(mix_cell,n,s,t,k);",
    "fn output(s:ints,t:ints,n:int,k:int)->ints=mix(scale(mapped(s,t),n,k),t,n+11,k);"
  ].join("\n")),s=Array.from({length:2048},(_,i)=>BigInt(i%17-8)),
    t=Array.from({length:1023},(_,i)=>BigInt(i%11-5)),n=1536,k=2,args={s,t,n,k},
    resources=createNativeResourcePool({maxBytes:2*1024*1024});
  const at=(a,i,d)=>a[i]??d,
    expected=s.map((v,i)=>{
      let x=v+at(t,i-1,3n)+BigInt(i);
      if(i>=2&&i<n)x=x*BigInt(k)+BigInt(s.length);
      return i<n+11?x+at(t,i+1,5n)+BigInt(k):x;
    });
  const r=project(p,"output",args,{resources,pointwiseDemand:false});
  assert.deepEqual(r.value,expected);
  assert.deepEqual(r.value,runNativeProgram(p,"output",args,{physicalRegions:false}));
  const e=r.execution;
  assert.equal(e.backend,"wasm");assert.equal(e.denseFusion.fusedStages,2);
  assert.equal(e.denseFusion.pointwiseKernels,1);assert.equal(e.hostCalls,1);
  assert.equal(e.denseFusion.machineIterations,String(s.length));
  assert.equal(e.denseFusion.eliminatedIterations,String(2*n+11));
  assert.equal(e.intermediateMaterializedElements,0);
  assert.deepEqual(s,Array.from({length:2048},(_,i)=>BigInt(i%17-8)));
  const warm=project(p,"output",args,{resources,pointwiseDemand:false});
  assert.equal(warm.execution.cached,true);assert.deepEqual(warm.value,expected);
  assert.equal(resources.stats().pinnedBytes,0);
});

test("dense branches write fresh results directly and preserve aliased immutable captures",()=>{
  const p=compileNative([
    "fn plus(s:ints,i:int,k:int)->ints=ints_set(s,i,ints_get(s,i,0)+k);",
    "fn prep(s:ints,n:int,k:int)->ints=iterate(plus,n,s,k);",
    "fn adjacent(s:ints,i:int,t:ints,k:int)->ints=ints_set(s,i,ints_get(s,i,0)+ints_get(t,i-1,5)+k);",
    "fn mix(s:ints,t:ints,n:int,k:int)->ints=iterate(adjacent,n,s,t,k);",
    "fn alias(s:ints,n:int,k:int)->ints=iterate(adjacent,n,s,s,k);",
    "fn branch(s:ints,t:ints,n:int,k:int)->ints=prep(mix(prep(s,n,2),t,n,k),n,3);"
  ].join("\n")),n=2048,s=Array.from({length:n},(_,i)=>BigInt(i%17-8)),
    t=Array.from({length:n-1},(_,i)=>BigInt(i%13-6)),
    requests=[{function:"branch",arguments:{s,t,n,k:1}},
      {function:"branch",arguments:{s,t,n,k:2}},
      {function:"prep",arguments:{s,n,k:2}},
      {function:"alias",arguments:{s,n,k:7}}],
    resources=createNativeResourcePool({maxBytes:2*1024*1024});
  const expected=[...([1,2].map(k=>s.map((v,i)=>v+5n+(t[i-1]??5n)+BigInt(k)))),
    s.map(v=>v+2n),s.map((v,i)=>v+(s[i-1]??5n)+7n)];
  const r=runNativeBatch(p,requests,{resources,pointwiseDemand:false,fanoutFusion:false}),e=r.execution.ownedRegion;
  assert.deepEqual(r.values,expected);assert.deepEqual(r.values,runNativeBatch(p,requests,{physicalRegions:false}).values);
  assert.equal(e.denseFusion.fusedStages,2);assert.ok(e.denseFusion.directWrites>=2);
  assert.equal(e.versionGraph.forkCopies,0);assert.equal(e.versionGraph.copiedBytes,0);
  assert.equal(e.denseFusion.avoidedCopyBytes,e.denseFusion.directWrites*n*4);
  assert.equal(e.intermediateMaterializedElements,0);
  assert.deepEqual(s,Array.from({length:n},(_,i)=>BigInt(i%17-8)));
  assert.equal(resources.stats().pinnedBytes,0);
});

test("dense extent clamping preserves exact counts and mathematical fallback",()=>{
  const p=compileNative([
    "fn edit(s:ints,i:int,k:int)->ints=ints_set(s,i,ints_get(s,i,0)+k);",
    "fn stage(s:ints,n:int,k:int)->ints=iterate(edit,n,s,k);",
    "fn finish(s:ints,n:int,k:int)->ints=stage(stage(s,n,k),n,k);",
    "fn coupled(s:ints,i:int)->ints=ints_set(s,i,ints_get(s,i-1,0)+1);",
    "fn unsafe_to_fuse(s:ints,n:int,k:int)->ints=iterate(coupled,n,stage(s,n,k));"
  ].join("\n")),s=Array(128).fill(4n),n=10n**30n,k=3,
    r=project(p,"finish",{s,n,k},{pointwiseDemand:false});
  assert.deepEqual(r.value,Array(128).fill(10n));
  assert.equal(r.execution.denseFusion.machineIterations,"128");
  assert.equal(r.execution.denseFusion.eliminatedIterations,String(2n*n-128n));
  const args={s:Array(2048).fill(2147483647n),n:2048,k:1},wide=project(p,"finish",args,{pointwiseDemand:false});
  assert.equal(wide.execution.format,"safe64");assert.deepEqual(wide.value,Array(2048).fill(2147483649n));
  const max=9007199254740991n,overflow={s:Array(128).fill(max),n:128,k:1};
  assert.equal(project(p,"finish",overflow,{pointwiseDemand:false}),undefined);
  assert.deepEqual(runNativeProgram(p,"finish",overflow),Array(128).fill(max+2n));
  const coupled={s:Array(2048).fill(4n),n:2048,k:3};
  const got=runNativeProgram(p,"unsafe_to_fuse",coupled);
  assert.deepEqual(got,runNativeProgram(p,"unsafe_to_fuse",coupled,{physicalRegions:false}));
  assert.equal(got[2047],2048n);
});

test("dense fusion matches independent integer references for varying prefix lengths and captures",()=>{
  const p=compileNative([
    "fn step(s:ints,i:int,t:ints,k:int)->ints=i<k?s:ints_set(s,i,ints_get(s,i,0)+ints_get(t,i-2,-4));",
    "fn stage(s:ints,t:ints,n:int,k:int)->ints=iterate(step,n,s,t,k);",
    "fn run(s:ints,t:ints,n:int,m:int,k:int)->ints=stage(stage(s,t,n,k),t,m,k+1);"
  ].join("\n"));
  let state=0x81bb4d12;
  const rnd=n=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return (state>>>8)%n;};
  for(let trial=0;trial<40;trial++){
    const s=Array.from({length:64+rnd(96)},()=>BigInt(rnd(31)-15)),
      t=Array.from({length:rnd(128)},()=>BigInt(rnd(31)-15)),
      n=64+rnd(128),m=64+rnd(128),k=rnd(140)-10,
      args={s,t,n,m,k};
    const expected=s.map((x,i)=>x+((i<n&&i>=k?1n:0n)+(i<m&&i>=k+1?1n:0n))*(t[i-2]??-4n));
    const r=project(p,"run",args,{pointwiseDemand:false});
    assert.deepEqual(r.value,expected);
    assert.equal(r.execution.denseFusion.fusedStages,1);
    assert.equal(r.execution.denseFusion.machineIterations,String(Math.min(s.length,Math.max(n,m))));
  }
});


test("dense arithmetic composition shares immutable reads and uses the exact ring optimizer",()=>{
  const p=compileNative([
    "fn cell(s:ints,i:int,t:ints,k:int)->ints=ints_set(s,i,ints_get(s,i,0)+ints_get(t,i,0)+k);",
    "fn stage(s:ints,t:ints,n:int,k:int)->ints=iterate(cell,n,s,t,k);",
    "fn pipeline(s:ints,t:ints,n:int,k:int)->ints=stage(stage(stage(stage(s,t,n,k),t,n,k+1),t,n,k+2),t,n,k+3);"
  ].join("\n")),n=2048,s=Array.from({length:n},(_,i)=>BigInt(i%17-8)),
    t=Array.from({length:n},(_,i)=>BigInt(i%23-11)),k=4,args={s,t,n,k};
  const r=project(p,"pipeline",args,{pointwiseDemand:false});
  assert.deepEqual(r.value,s.map((v,i)=>v+4n*t[i]+22n));
  assert.equal(r.execution.denseFusion.fusedStages,3);
  assert.equal(r.execution.denseFusion.algebraicKernels,1);
  assert.equal(r.execution.denseFusion.machineIterations,String(n));
  assert.equal(r.execution.denseFusion.eliminatedIterations,String(3*n));
  assert.equal(r.execution.versionGraph.edges,3);
  assert.deepEqual(r.value,runNativeProgram(p,"pipeline",args,{physicalRegions:false}));
});


test("tiled multi-output GS DAG shares derived values and returns distinct immutable versions",()=>{
  const p=compileNative([
    "fn adjust(s:ints,i:int,k:int)->ints=ints_set(s,i,ints_get(s,i,0)+k);",
    "fn stage(s:ints,n:int,k:int)->ints=iterate(adjust,n,s,k);",
    "fn combine(s:ints,i:int,t:ints,k:int)->ints=i<2?s:ints_set(s,i,ints_get(s,i,0)+ints_get(t,i,7)+k+ints_len(t));",
    "fn join(s:ints,t:ints,n:int,k:int)->ints=iterate(combine,n,s,t,k);",
    "fn map_cell(x:int,i:int,t:ints)->int=x+ints_get(t,i-1,5);",
    "fn mapped(s:ints,t:ints)->ints=map_ints(map_cell,s,t);",
    "fn branch(a:ints,b:ints,n:int,m:int,k:int)->ints=join(stage(a,n,3),stage(mapped(b,a),m,5),m,k);",
    "fn double(a:ints,n:int,k:int)->ints=join(stage(a,n,3),stage(a,n,3),n,k);"
  ].join("\n")),length=10001,n=9001,m=7003,
    a=Array.from({length},(_,i)=>BigInt(i%17-8)),b=Array.from({length},(_,i)=>BigInt(i%13-6)),
    args={a,b,n,m,k:4},
    requests=[{function:"branch",arguments:args},{function:"double",arguments:{a,n,k:7}},
      {function:"stage",arguments:{s:a,n,k:3}},{function:"branch",arguments:{...args,k:-2}},
      {function:"branch",arguments:args}],resources=createNativeResourcePool({maxBytes:4*1024*1024});
  const left=a.map((v,i)=>v+(i<n?3n:0n)),right=b.map((v,i)=>v+(a[i-1]??5n)+(i<m?5n:0n)),
    expected=[left.map((v,i)=>i>=2&&i<m?v+right[i]+4n+BigInt(length):v),
      left.map((v,i)=>i>=2&&i<n?2n*v+7n+BigInt(length):v),left,
      left.map((v,i)=>i>=2&&i<m?v+right[i]-2n+BigInt(length):v)];
  expected.push(expected[0]);
  const r=runNativeBatch(p,requests,{resources,pointwiseDemand:false}),e=r.execution.ownedRegion;
  assert.deepEqual(r.values,expected);assert.deepEqual(r.values,runNativeBatch(p,requests,{physicalRegions:false}).values);
  assert.equal(e.fanoutFusion.outputs,4);assert.ok(e.fanoutFusion.sharedVersions>=2);
  assert.ok(e.fanoutFusion.scalarCaptureEdges>=3);
  assert.equal(e.fanoutFusion.machineIterations,String(length));
  assert.equal(e.fanoutFusion.tiles,Math.ceil(length/e.fanoutFusion.pitch));
  assert.ok(e.fanoutFusion.tiles>1);assert.ok(e.fanoutFusion.tileBytes<=65536);
  assert.equal(e.materializedElements,4*length);assert.equal(e.versionGraph.forkCopies,0);
  assert.equal(e.intermediateMaterializedElements,0);assert.equal(r.values[0],r.values[4]);
  assert.ok(r.values.every(Object.isFrozen));assert.equal(resources.stats().pinnedBytes,0);
  const warm=runNativeBatch(p,requests,{resources,pointwiseDemand:false});
  assert.equal(warm.execution.ownedRegion.cached,true);assert.deepEqual(warm.values,expected);
});

test("tiled multi-output projection retries wide values and does not publish failed partial tiles",()=>{
  const p=compileNative([
    "fn add(s:ints,i:int,k:int)->ints=ints_set(s,i,ints_get(s,i,0)+k);",
    "fn stage(s:ints,n:int,k:int)->ints=iterate(add,n,s,k);",
    "fn branch(s:ints,n:int,k:int)->ints=stage(stage(s,n,1),n,k);"
  ].join("\n")),length=10001,resources=createNativeResourcePool({maxBytes:4*1024*1024});
  function requests(s){return [0,1].map(k=>({function:"branch",arguments:{s,n:length,k}}));}
  const a=Array(length).fill(0n);a[length-1]=2147483647n;
  const wide=runNativeBatch(p,requests(a),{resources,pointwiseDemand:false});
  assert.deepEqual(wide.values,[a.map(v=>v+1n),a.map(v=>v+2n)]);
  assert.equal(wide.execution.ownedRegion.format,"safe64");
  assert.ok(wide.execution.ownedRegion.fanoutFusion.tiles>1);
  assert.equal(a[length-1],2147483647n);
  const b=Array(length).fill(0n);b[length-1]=9007199254740991n;
  const exact=runNativeBatch(p,requests(b),{resources,pointwiseDemand:false});
  assert.deepEqual(exact.values,[b.map(v=>v+1n),b.map(v=>v+2n)]);
  assert.equal(exact.execution.ownedRegion?.fanoutFusion,undefined);
  assert.equal(resources.stats().pinnedBytes,0);
  // Mutable external arrays are never representation-cache witnesses.
  const c=Array(length).fill(1n);
  assert.equal(runNativeBatch(p,requests(c),{resources}).values[0][0],2n);
  c[0]=2147483647n;
  const changed=runNativeBatch(p,requests(c),{resources,pointwiseDemand:false});
  assert.equal(changed.values[0][0],2147483648n);
  assert.equal(changed.execution.ownedRegion.format,"safe64");
});

test("fanout keeps shifted derived captures on the ordinary immutable version route",()=>{
  const p=compileNative([
    "fn add(s:ints,i:int,k:int)->ints=ints_set(s,i,ints_get(s,i,0)+k);",
    "fn prep(s:ints,n:int,k:int)->ints=iterate(add,n,s,k);",
    "fn step(s:ints,i:int,t:ints,k:int)->ints=ints_set(s,i,ints_get(s,i,0)+ints_get(t,i-1,5)+k);",
    "fn mix(s:ints,t:ints,n:int,k:int)->ints=iterate(step,n,s,t,k);",
    "fn branch(s:ints,n:int,k:int)->ints=mix(prep(s,n,2),prep(s,n,2),n,k);"
  ].join("\n")),s=Array.from({length:2048},(_,i)=>BigInt(i%17-8)),n=s.length,
    requests=[0,1,2].map(k=>({function:"branch",arguments:{s,n,k}}));
  const base=s.map(v=>v+2n),r=runNativeBatch(p,requests,{pointwiseDemand:false});
  assert.deepEqual(r.values,[0n,1n,2n].map(k=>base.map((v,i)=>v+(base[i-1]??5n)+k)));
  assert.equal(r.execution.ownedRegion.fanoutFusion,undefined);
  assert.equal(r.execution.ownedRegion.backend,"wasm");
});


test("fanout scalar DAGs match randomized branches and changing input alias geometry",()=>{
  const p=compileNative([
    "fn adjust(s:ints,i:int,k:int)->ints=ints_set(s,i,ints_get(s,i,0)+k);",
    "fn prep(s:ints,n:int,k:int)->ints=iterate(adjust,n,s,k);",
    "fn mix(s:ints,i:int,t:ints,k:int)->ints=i<k?s:ints_set(s,i,ints_get(s,i,0)+2*ints_get(t,i,0));",
    "fn join(s:ints,t:ints,n:int,k:int)->ints=iterate(mix,n,s,t,k);",
    "fn joint(a:ints,b:ints,n:int,m:int,k:int)->ints=join(prep(a,n,k),prep(b,m,k+1),n,k);",
    "fn branch(a:ints,b:ints,n:int,m:int,k:int,d:int)->ints=prep(joint(a,b,n,m,k),m,d);"
  ].join("\n")),resources=createNativeResourcePool({maxBytes:4*1024*1024});
  let state=0x619cba21;
  const rnd=n=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return (state>>>8)%n;};
  for(let trial=0;trial<12;trial++){
    const length=8192+rnd(65),a=Array.from({length},(_,i)=>BigInt(i%17-8)),
      b=trial%3===0?a:trial%3===1?a.slice():Array.from({length},(_,i)=>BigInt(i%11-5)),
      n=rnd(length)+1,m=rnd(length)+1,k=rnd(17)-8,args={a,b,n,m,k};
    const expected=a.map((x,i)=>{
      const left=x+(i<n?BigInt(k):0n),right=b[i]+(i<m?BigInt(k+1):0n);
      return i<n&&i>=k?left+2n*right:left;
    });
    const requests=[{function:"branch",arguments:{...args,d:3}},
      {function:"branch",arguments:{...args,d:-5}},
      {function:"joint",arguments:args}];
    const r=runNativeBatch(p,requests,{resources,pointwiseDemand:false});
    assert.deepEqual(r.values,[expected.map((v,i)=>v+(i<m?3n:0n)),
      expected.map((v,i)=>v-(i<m?5n:0n)),expected]);
    if(2*n+3*m>=length){
      assert.equal(r.execution.ownedRegion.fanoutFusion.outputs,3);
      assert.equal(r.execution.ownedRegion.fanoutFusion.scalarCaptureEdges,1);
      assert.equal(r.execution.ownedRegion.snapshots,trial%3===2?2:1);
      assert.equal(r.execution.ownedRegion.versionGraph.forkCopies,0);
    }else assert.equal(r.execution.ownedRegion?.fanoutFusion,undefined);
    assert.equal(resources.stats().pinnedBytes,0);
  }
});

test("fanout normalizes an exclusive common arithmetic prefix once per row",()=>{
  const p=compileNative([
    "fn cell(s:ints,i:int,t:ints,k:int)->ints=ints_set(s,i,ints_get(s,i,0)+ints_get(t,i,0)+k);",
    "fn stage(s:ints,t:ints,n:int,k:int)->ints=iterate(cell,n,s,t,k);",
    "fn base(s:ints,t:ints,n:int)->ints=stage(stage(stage(stage(s,t,n,1),t,n,2),t,n,3),t,n,4);",
    "fn branch(s:ints,t:ints,n:int,k:int)->ints=stage(base(s,t,n),t,n,k);"
  ].join("\n")),n=8193,s=Array.from({length:n},(_,i)=>BigInt(i%17-8)),
    t=Array.from({length:n},(_,i)=>BigInt(i%23-11)),
    requests=[5,6,7].map(k=>({function:"branch",arguments:{s,t,n,k}})),
    result=runNativeBatch(p,requests,{pointwiseDemand:false}),e=result.execution.ownedRegion;
  assert.deepEqual(result.values,[5n,6n,7n].map(k=>s.map((v,i)=>v+5n*t[i]+10n+k)));
  assert.equal(e.fanoutFusion.algebraicChains,1);
  assert.equal(e.fanoutFusion.logicalStages,7);
  assert.equal(e.fanoutFusion.sharedVersions,1);
  assert.equal(e.fanoutFusion.machineIterations,String(n));
  assert.equal(e.versionGraph.stages,1);
});


test("mixed GS consumers share ordered folds, hidden samples and final collection lanes",()=>{
  const p=compileNative([
    "fn cell(x:int,i:int,k:int)->int=x+k;",
    "fn stage(s:ints,k:int)->ints=map_ints(cell,s,k);",
    "fn branch(s:ints,k:int)->ints=stage(stage(s,3),k);",
    "fn add(a:int,v:int,i:int)->int=a+v;",
    "fn total(s:ints)->int=fold(add,s,7);",
    "fn alternate(a:int,v:int,i:int)->int=v-a;",
    "fn positive(a:bool,v:int,i:int)->bool=a&&v>0;",
    "fn weighted(a:int,v:int,i:int,w:ints)->int=a+v*ints_get(w,i,0);",
    "fn report(s:ints,k:int,j:int)->int=total(branch(s,k))+ints_get(stage(s,3),j,-77);",
    "fn report_again(s:ints,k:int,j:int)->int=total(branch(s,k))+ints_get(branch(s,k),j,-77)+ints_len(branch(s,k));",
    "fn ordered(s:ints,k:int)->int=fold(alternate,branch(s,k),19);",
    "fn all(s:ints,k:int)->bool=fold(positive,branch(s,k),true);",
    "fn dot(s:ints,w:ints,k:int)->int=fold(weighted,branch(s,k),5,stage(w,2));"
  ].join("\n")),n=10001,s=Array.from({length:n},(_,i)=>BigInt(i%19-9)),
    w=Array.from({length:n},(_,i)=>BigInt(i%13-6)),args={s,k:4},j=n-2,
    requests=[{function:"report",arguments:{...args,j}},
      {function:"branch",arguments:args},{function:"report_again",arguments:{...args,j}},
      {function:"ordered",arguments:args},{function:"all",arguments:args},
      {function:"dot",arguments:{...args,w}},{function:"branch",arguments:args}],
    resources=createNativeResourcePool({maxBytes:8*1024*1024});
  const a=s.map(v=>v+7n),sum=a.reduce((x,v)=>x+v,7n),dot=a.reduce((x,v,i)=>x+v*(w[i]+2n),5n),
    expected=[sum+s[j]+3n,a,sum+a[j]+BigInt(n),a.reduce((x,v)=>v-x,19n),a.every(v=>v>0n),dot,a];
  const r=runNativeBatch(p,requests,{resources}),e=r.execution.ownedRegion;
  assert.deepEqual(r.values,expected);
  assert.deepEqual(r.values,runNativeBatch(p,requests,{physicalRegions:false}).values);
  assert.equal(r.values[1],r.values[6]);assert.ok(Object.isFrozen(r.values[1]));
  assert.equal(e.fanoutFusion.outputs,1);assert.equal(e.fanoutFusion.scalarConsumers,5);
  assert.equal(e.fanoutFusion.reductionSlots,4);assert.equal(e.fanoutFusion.sampleSlots,1);
  assert.equal(e.fanoutFusion.scalarCaptureEdges,1);assert.equal(e.fanoutFusion.stateBytes,20);
  assert.equal(e.fanoutFusion.reductionIterations,String(4*n));
  assert.equal(e.fanoutFusion.machineIterations,String(n));assert.ok(e.fanoutFusion.tiles>1);
  assert.equal(e.materializedElements,n);assert.equal(e.intermediateMaterializedElements,0);
  assert.equal(resources.stats().pinnedBytes,0);
  const warm=runNativeBatch(p,requests,{resources});
  assert.deepEqual(warm.values,expected);assert.equal(warm.execution.ownedRegion.cached,true);
});

test("aggregate-only streaming uses constant state, handles raw captures and preserves exact order",()=>{
  const p=compileNative([
    "fn cell(x:int,i:int,k:int)->int=x+k;",
    "fn stage(s:ints,k:int)->ints=map_ints(cell,s,k);",
    "fn step(a:int,v:int,i:int,w:ints)->int=v*ints_get(w,i-1,3)-a;",
    "fn calc(s:ints,w:ints)->int=fold(step,stage(s,4),11,w);"
  ].join("\n")),n=8193,s=Array.from({length:n},(_,i)=>BigInt(i%17-8)),w=[2n,-3n,4n],
    args={s,w},expected=s.reduce((a,v,i)=>(v+4n)*(w[i-1]??3n)-a,11n),
    resources=createNativeResourcePool({maxBytes:1024*1024});
  const r=project(p,"calc",args,{resources});
  assert.equal(r.value,expected);assert.equal(r.execution.fanoutFusion.outputs,0);
  assert.equal(r.execution.fanoutFusion.reductionSlots,1);
  assert.equal(r.execution.fanoutFusion.tileBytes,4);
  assert.equal(r.execution.fanoutFusion.tiles,1);
  assert.equal(r.execution.materializedElements,0);
  assert.equal(r.execution.fanoutFusion.estimatedFinalOutputBytes,0);
  assert.equal(runNativeProgram(p,"calc",args,{physicalRegions:false}),expected);
  assert.equal(resources.stats().pinnedBytes,0);
});

test("mixed streaming retries accumulator widths atomically and preserves unbounded integer results",()=>{
  const p=compileNative([
    "fn cell(x:int,i:int)->int=x+1;",
    "fn stage(s:ints)->ints=map_ints(cell,s);",
    "fn sumstep(a:int,v:int,i:int)->int=a+v;",
    "fn total(s:ints,k:int)->int=fold(sumstep,stage(s),k);"
  ].join("\n")),n=10001,s=Array(n).fill(0n),resources=createNativeResourcePool({maxBytes:4*1024*1024});
  s[n-1]=2147483646n;
  const requests=k=>[{function:"stage",arguments:{s}},{function:"total",arguments:{s,k}}];
  const wide=runNativeBatch(p,requests(0),{resources});
  assert.equal(wide.execution.ownedRegion.format,"safe64");
  assert.ok(wide.execution.ownedRegion.fanoutFusion.tiles>1);
  assert.equal(wide.values[1],BigInt(n-1)+2147483647n);
  assert.equal(wide.values[0][n-1],2147483647n);
  const max=9007199254740991n,exact=runNativeBatch(p,requests(max),{resources});
  assert.equal(exact.values[1],max+wide.values[1]);
  assert.deepEqual(exact.values[0],wide.values[0]);
  assert.equal(exact.execution.ownedRegion?.fanoutFusion,undefined);
  assert.equal(s[n-1],2147483646n);assert.equal(resources.stats().pinnedBytes,0);
});

test("mixed stream leaves optional folds and shifted derived captures to the original evaluator",()=>{
  const p=compileNative([
    "fn cell(x:int,i:int)->int=x+1;",
    "fn stage(s:ints)->ints=map_ints(cell,s);",
    "fn sumstep(a:int,v:int,i:int)->int=a+v;",
    "fn optional(s:ints,b:bool)->int=b?fold(sumstep,s,0):7;",
    "fn shifted(a:int,v:int,i:int,w:ints)->int=a+v*ints_get(w,i-1,0);",
    "fn dot(s:ints)->int=fold(shifted,stage(s),0,stage(s));"
  ].join("\n")),s=Array.from({length:8193},(_,i)=>BigInt(i%7-3)),a=s.map(v=>v+1n),
    requests=[{function:"stage",arguments:{s}},{function:"optional",arguments:{s,b:false}},
      {function:"dot",arguments:{s}}],r=runNativeBatch(p,requests);
  assert.deepEqual(r.values,[a,7n,a.reduce((x,v,i)=>x+v*(a[i-1]??0n),0n)]);
  assert.equal(r.execution.ownedRegion?.fanoutFusion,undefined);
});

test("derived polynomial reductions eliminate raw cells and split exact prefix intervals",()=>{
  const p=compileNative([
    "fn base(x:int,i:int,k:int)->int=i*i+k;",
    "fn indexed(s:ints,k:int)->ints=map_ints(base,s,k);",
    "fn update(s:ints,i:int,k:int)->ints=ints_set(s,i,ints_get(s,i,0)+k*i);",
    "fn prepare(s:ints,n:int,k:int)->ints=iterate(update,n,s,k);",
    "fn add(a:int,v:int,i:int)->int=a+v;",
    "fn total(s:ints,n:int,k:int)->int=fold(add,prepare(indexed(s,3),n,k),7);",
    "fn shift(x:int,i:int,k:int)->int=x+i*i+k;",
    "fn shifted(s:ints,k:int)->ints=map_ints(shift,s,k);",
    "fn subtract(s:ints,i:int,t:ints,k:int)->ints=ints_set(s,i,ints_get(s,i,0)-ints_get(t,i,0)+k*i);",
    "fn difference(s:ints,t:ints,n:int,k:int)->ints=iterate(subtract,n,s,t,k);",
    "fn cancel(s:ints,n:int,k:int)->int=fold(add,difference(shifted(s,7),shifted(s,2),n,k),11);",
    "fn report(s:ints,n:int,k:int,j:int)->int=total(s,n,k)+ints_get(shifted(s,7),j,0);"
  ].join("\n")),length=8193,s=Array.from({length},(_,i)=>(1n<<100n)+BigInt(i%19-9)),
    n=7001,k=-4,j=7000,args={s,n,k},resources=createNativeResourcePool({maxBytes:4*1024*1024});
  const sum=i=>i*(i-1n)/2n,square=i=>i*(i-1n)*(2n*i-1n)/6n,
    expected=7n+square(BigInt(length))+3n*BigInt(length)+BigInt(k)*sum(BigInt(n)),
    requests=[{function:"total",arguments:args},{function:"cancel",arguments:{s,n:10n**30n,k}}];
  const r=runNativeBatch(p,requests,{resources});
  assert.deepEqual(r.values,[expected,11n+5n*BigInt(length)+BigInt(k)*sum(BigInt(length))]);
  assert.equal(r.execution.ownedRegion.schema,"gs-code/native-algebraic-demand-v1");
  const e=r.execution.ownedRegion.algebraicDemand;
  assert.equal(e.closedReductions,2);assert.equal(e.closedIntervals,3);
  assert.equal(e.sourceReads,0);assert.equal(e.momentBuilds,0);
  assert.equal(e.eliminatedReductionIterations,String(2*length));
  assert.equal(r.execution.ownedRegion.workspace.peakBytes,0);
  const again=runNativeBatch(p,requests,{resources});
  assert.deepEqual(again.values,r.values);
  assert.equal(again.execution.ownedRegion.algebraicDemand.planHits,2);
  assert.equal(again.execution.ownedRegion.algebraicDemand.planBuilds,0);
  const report=runNativeBatch(p,[{function:"report",arguments:{...args,j}}],{resources});
  assert.equal(report.values[0],expected+s[j]+BigInt(j)*BigInt(j)+7n);
  assert.equal(report.execution.ownedRegion.algebraicDemand.samples,1);
  assert.equal(report.execution.ownedRegion.algebraicDemand.sourceReads,1);
  assert.equal(resources.stats().pinnedBytes,0);
});

test("ordered polynomial state uses the existing checked recurrence powers without a traversal",()=>{
  const p=compileNative([
    "fn by_index(x:int,i:int,k:int)->int=i*i+k;",
    "fn stage(s:ints,k:int)->ints=map_ints(by_index,s,k);",
    "fn step(a:int,v:int,i:int)->int=2*a+v;",
    "fn total(s:ints,k:int)->int=fold(step,stage(s,k),11);"
  ].join("\n")),s=Array(257).fill(2n**100n),k=7,args={s,k};
  const expected=s.reduce((a,_,i)=>2n*a+BigInt(i)*BigInt(i)+BigInt(k),11n);
  const r=project(p,"total",args);
  assert.equal(r.value,expected);
  assert.equal(r.execution.schema,"gs-code/native-algebraic-demand-v1");
  assert.equal(r.execution.algebraicDemand.closedReductions,1);
  assert.equal(r.execution.algebraicDemand.sourceReads,0);
  assert.ok(r.execution.algebraicDemand.matrixSquares>0);
  assert.equal(runNativeProgram(p,"total",args,{physicalRegions:false}),expected);
});

test("polynomial moment identities survive changing coefficients but not changed admitted values",()=>{
  const p=compileNative([
    "fn map_cell(x:int,i:int,k:int)->int=k*x*x+i*x+3;",
    "fn stage(s:ints,k:int)->ints=map_ints(map_cell,s,k);",
    "fn add(a:int,v:int,i:int)->int=a+v;",
    "fn total(s:ints,k:int)->int=fold(add,stage(s,k),17);",
    "fn plus(s:ints,k:int)->int=fold(add,stage(s,k),29);"
  ].join("\n")),n=8193,raw=Array.from({length:n},(_,i)=>BigInt(i%17-8)),
    s=nativeArguments(p.functions.find(f=>f.name==="total"),{s:raw,k:2}).get("s"),
    resources=createNativeResourcePool({maxBytes:4*1024*1024}),
    ref=(s,k,seed)=>s.reduce((a,x,i)=>a+BigInt(k)*x*x+BigInt(i)*x+3n,seed),
    run=requests=>runNativeBatch(p,requests,{resources});
  const first=run([{function:"total",arguments:{s,k:2}},{function:"plus",arguments:{s,k:3}}]),
    e=first.execution.ownedRegion.algebraicDemand;
  assert.deepEqual(first.values,[ref(s,2,17n),ref(s,3,29n)]);
  assert.equal(e.momentReductions,2);assert.equal(e.momentBuilds,2);
  assert.equal(e.momentHits,2);assert.equal(e.sourceReads,n);
  const warm=run([{function:"total",arguments:{s,k:5}}]);
  assert.equal(warm.values[0],ref(s,5,17n));assert.equal(warm.execution.ownedRegion.algebraicDemand.sourceReads,0);
  assert.equal(warm.execution.ownedRegion.algebraicDemand.momentHits,2);
  resources.withBudget(0,()=>assert.equal(resources.stats().estimatedBytes,0));
  const rebuilt=run([{function:"total",arguments:{s,k:6}}]);
  assert.equal(rebuilt.values[0],ref(s,6,17n));assert.equal(rebuilt.execution.ownedRegion.algebraicDemand.sourceReads,n);
  const before=run([{function:"total",arguments:{s:raw,k:4}}]).values[0];
  raw[17]+=123n;
  const changed=run([{function:"total",arguments:{s:raw,k:4}}]);
  assert.equal(changed.values[0],ref(raw,4,17n));assert.notEqual(changed.values[0],before);
  assert.equal(resources.stats().pinnedBytes,0);
});

test("closed reductions disappear from mixed streaming accumulator state",()=>{
  const p=compileNative([
    "fn idx(x:int,i:int,k:int)->int=i*i+k;",
    "fn independent(s:ints,k:int)->ints=map_ints(idx,s,k);",
    "fn add_cell(x:int,i:int,k:int)->int=x+k;",
    "fn stage(s:ints,k:int)->ints=map_ints(add_cell,s,k);",
    "fn sumstep(a:int,v:int,i:int)->int=a+v;",
    "fn total(s:ints,k:int)->int=fold(sumstep,independent(s,k),7);",
    "fn ordinary(s:ints,k:int)->int=fold(sumstep,stage(s,k),11);"
  ].join("\n")),n=8193,s=Array.from({length:n},(_,i)=>BigInt(i%19-9)),k=4,args={s,k},
    requests=["stage","total","ordinary"].map(functionName=>({function:functionName,arguments:args})),
    r=runNativeBatch(p,requests),e=r.execution.ownedRegion;
  assert.deepEqual(r.values,runNativeBatch(p,requests,{physicalRegions:false}).values);
  assert.equal(e.backend,"wasm");assert.equal(e.algebraicDemand.closedReductions,1);
  assert.equal(e.algebraicDemand.sourceReads,0);assert.equal(e.fanoutFusion.reductionSlots,1);
  assert.equal(e.fanoutFusion.stateBytes,4);assert.equal(e.materializedElements,n);
  const previous=runNativeBatch(p,requests,{algebraicDemand:false});
  assert.deepEqual(previous.values,r.values);assert.equal(previous.execution.ownedRegion.fanoutFusion.reductionSlots,2);
});

test("randomized prefix algebra matches exact independent references with shared and distinct inputs",()=>{
  const p=compileNative([
    "fn shift(x:int,i:int,k:int)->int=x+k*i*i;",
    "fn stage(s:ints,k:int)->ints=map_ints(shift,s,k);",
    "fn step(s:ints,i:int,t:ints,k:int)->ints=ints_set(s,i,ints_get(s,i,0)-ints_get(t,i,0)+k);",
    "fn diff(s:ints,t:ints,n:int,k:int)->ints=iterate(step,n,s,t,k);",
    "fn sumstep(a:int,v:int,i:int)->int=a+v;",
    "fn total(s:ints,t:ints,n:int,k:int)->int=fold(sumstep,diff(stage(s,2),stage(t,1),n,k),7);"
  ].join("\n"));
  let state=0x312cfa51;const rnd=n=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return (state>>>8)%n;};
  for(let trial=0;trial<24;trial++){
    const length=128+rnd(89),s=Array.from({length},(_,i)=>BigInt(i%19-9)),
      t=trial%3===0?s:trial%3===1?s.slice():Array.from({length},(_,i)=>BigInt(i%23-11)),
      n=rnd(length+100),k=rnd(21)-10,args={s,t,n,k},
      expected=s.reduce((a,v,i)=>{
        const j=BigInt(i),left=v+2n*j*j;
        return a+(i<n?left-t[i]-j*j+BigInt(k):left);
      },7n);
    const r=runNativeBatch(p,[{function:"total",arguments:args}]);
    assert.equal(r.values[0],expected);
    assert.equal(r.values[0],runNativeProgram(p,"total",args,{physicalRegions:false}));
    if(trial%3!==2){
      assert.equal(r.execution.ownedRegion.schema,"gs-code/native-algebraic-demand-v1");
      assert.equal(r.execution.ownedRegion.algebraicDemand.sourceReads,Math.max(0,length-n));
    }
  }
});

test("joint polynomial demands share sparse monomials across argument permutations and coefficients",()=>{
  const p=compileNative([
    "fn shift(x:int,i:int,k:int)->int=x+k;",
    "fn stage(s:ints,k:int)->ints=map_ints(shift,s,k);",
    "fn dot(a:int,v:int,i:int,t:ints,k:int)->int=a+k*v*ints_get(t,i,0);",
    "fn quadratic(a:int,v:int,i:int,t:ints,k:int)->int=a+k*v*v*ints_get(t,i,0)+i*v;",
    "fn unary(a:int,v:int,i:int,k:int)->int=a+k*v*v+i*v;",
    "fn cross(s:ints,t:ints,k:int)->int=fold(dot,stage(s,0),7,stage(t,0),k);",
    "fn higher(s:ints,t:ints,k:int)->int=fold(quadratic,stage(s,0),11,stage(t,0),k);",
    "fn single(s:ints,k:int)->int=fold(unary,stage(s,0),13,k);"
  ].join("\n")),n=8193,rawA=Array.from({length:n},(_,i)=>BigInt(i%17-8)),
    rawB=Array.from({length:n},(_,i)=>BigInt(i%23-11)),fn=p.functions.find(f=>f.name==="cross"),
    {s:a,t:b}=Object.fromEntries(nativeArguments(fn,{s:rawA,t:rawB,k:1})),
    resources=createNativeResourcePool({maxBytes:8*1024*1024}),
    cross=(s,t,k)=>s.reduce((a,x,i)=>a+BigInt(k)*x*t[i],7n),
    higher=(s,t,k)=>s.reduce((a,x,i)=>a+BigInt(k)*x*x*t[i]+BigInt(i)*x,11n),
    single=(s,k)=>s.reduce((a,x,i)=>a+BigInt(k)*x*x+BigInt(i)*x,13n),
    run=requests=>runNativeBatch(p,requests,{resources}),
    requests=[{function:"cross",arguments:{s:a,t:b,k:2}},
      {function:"higher",arguments:{s:a,t:b,k:3}},
      {function:"cross",arguments:{s:b,t:a,k:5}},
      {function:"single",arguments:{s:a,k:7}}];
  const first=run(requests),e=first.execution.ownedRegion.algebraicDemand;
  assert.deepEqual(first.values,[cross(a,b,2),higher(a,b,3),cross(b,a,5),single(a,7)]);
  assert.equal(e.momentReductions,4);assert.equal(e.momentBuilds,4);
  assert.equal(e.jointMomentBuilds,2);assert.equal(e.momentShares,2);
  assert.equal(e.momentPasses,1);assert.equal(e.momentRows,n);assert.equal(e.sourceReads,2*n);
  const warm=run(requests);assert.deepEqual(warm.values,first.values);
  assert.equal(warm.execution.ownedRegion.algebraicDemand.sourceReads,0);
  assert.equal(warm.execution.ownedRegion.algebraicDemand.momentBuilds,0);
  const reordered=run([{function:"cross",arguments:{s:b,t:a,k:19}}]);
  assert.equal(reordered.values[0],cross(b,a,19));
  assert.equal(reordered.execution.ownedRegion.algebraicDemand.sourceReads,0);
  // Change only one admitted column: unary families over a survive,
  // while every cross family involving the changed identity is rebuilt.
  const changedB=rawB.slice();changedB[17]+=1n<<70n;
  const {t:c}=Object.fromEntries(nativeArguments(fn,{s:a,t:changedB,k:1}));
  const changed=run([{function:"higher",arguments:{s:a,t:c,k:3}},
    {function:"single",arguments:{s:a,k:5}}]),m=changed.execution.ownedRegion.algebraicDemand;
  assert.deepEqual(changed.values,[higher(a,c,3),single(a,5)]);
  assert.equal(m.momentBuilds,1);assert.equal(m.jointMomentBuilds,1);
  assert.equal(m.sourceReads,2*n);assert.equal(m.momentHits,3);
  resources.withBudget(0,()=>assert.equal(resources.stats().estimatedBytes,0));
  const rebuilt=run(requests);assert.deepEqual(rebuilt.values,first.values);
  assert.equal(rebuilt.execution.ownedRegion.algebraicDemand.momentBuilds,4);
  assert.equal(resources.stats().pinnedBytes,0);
});

test("one symbolic plan never aliases independent numerical source tuples",()=>{
  const p=compileNative([
    "fn scale(x:int,i:int,k:int)->int=x*k+i;",
    "fn stage(s:ints,k:int)->ints=map_ints(scale,s,k);",
    "fn step(a:int,v:int,i:int,t:ints)->int=a+v*ints_get(t,i,0);",
    "fn total(s:ints,t:ints)->int=fold(step,stage(s,2),17,stage(t,3));"
  ].join("\n")),fn=p.functions.find(f=>f.name==="total"),n=8193,
    vectors=Array.from({length:4},(_,c)=>Array.from({length:n},(_,i)=>BigInt(i%(17+2*c)-8-c))),
    first=nativeArguments(fn,{s:vectors[0],t:vectors[1]}),
    second=nativeArguments(fn,{s:vectors[2],t:vectors[3]}),
    requests=[first,second].map(env=>({function:"total",arguments:Object.fromEntries(env)})),
    ref=(s,t)=>s.reduce((a,x,i)=>a+(2n*x+BigInt(i))*(3n*t[i]+BigInt(i)),17n);
  const r=runNativeBatch(p,requests),e=r.execution.ownedRegion.algebraicDemand;
  assert.deepEqual(r.values,[ref(...vectors.slice(0,2)),ref(...vectors.slice(2))]);
  assert.notEqual(r.values[0],r.values[1]);
  assert.equal(e.planBuilds,1);assert.equal(e.planHits,1);
  assert.equal(e.momentPasses,1);assert.equal(e.sourceReads,4*n);
  assert.equal(e.jointMomentBuilds,2);
});

test("joint moments preserve unequal extents, scalar fallback expressions and prefix geometry",()=>{
  const p=compileNative([
    "fn scale(x:int,i:int,k:int)->int=x*k+i;",
    "fn stage(s:ints,k:int)->ints=map_ints(scale,s,k);",
    "fn update(s:ints,i:int,t:ints,k:int)->ints=ints_set(s,i,ints_get(s,i,0)+k*ints_get(t,i,2*i+3)+ints_len(t));",
    "fn prep(s:ints,t:ints,n:int,k:int)->ints=iterate(update,n,s,t,k);",
    "fn dot(a:int,v:int,i:int,t:ints,k:int)->int=a+v*ints_get(t,i,k+i)+ints_len(t);",
    "fn total(s:ints,t:ints,n:int,k:int)->int=fold(dot,prep(stage(s,2),stage(t,3),n,k),11,stage(t,3),k);"
  ].join("\n")),fn=p.functions.find(f=>f.name==="total"),resources=createNativeResourcePool({maxBytes:8*1024*1024});
  let seed=0x745bc091;
  const rnd=n=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return (seed>>>8)%n;};
  for(let trial=0;trial<20;trial++){
    const n=8192+rnd(9),m=trial===0?0:trial===1?n+31:4096+rnd(40),
      a=Array.from({length:n},(_,i)=>BigInt(i%19-9)),b=Array.from({length:m},(_,i)=>BigInt(i%13-6)),
      prefix=trial%3===0?BigInt(n+17):BigInt(rnd(n+32)),
      k=BigInt(rnd(9)-4),args={s:a,t:b,n:prefix,k},
      expected=a.reduce((acc,x,i)=>{
        const j=BigInt(i),t=i<m?3n*b[i]+j:undefined;
        let v=2n*x+j;
        if(j<prefix)v+=k*(t??(2n*j+3n))+BigInt(m);
        return acc+v*(t??(k+j))+BigInt(m);
      },11n);
    const admitted=Object.fromEntries(nativeArguments(fn,args)),
      r=runNativeBatch(p,[{function:"total",arguments:admitted}],{resources});
    assert.equal(r.values[0],expected);
    assert.equal(r.execution.ownedRegion.backend,"exact-recurrence-graph");
    assert.equal(r.execution.ownedRegion.algebraicDemand.momentReductions,1);
    assert.ok(r.execution.ownedRegion.algebraicDemand.sourceReads<=n+Math.min(n,m));
    // The independent mathematical reference above covers the full input.
    // Compare the unoptimized immutable update path on bounded inputs too.
    const small={s:a.slice(0,41),t:b.slice(0,trial%3===0?0:trial%3===1?59:23),n:prefix>51n?51n:prefix,k};
    assert.equal(runNativeProgram(p,"total",small),runNativeProgram(p,"total",small,{physicalRegions:false}));
    assert.equal(resources.stats().pinnedBytes,0);
  }
});

test("joint moments keep exact high powers and preserve non-additive fallback",()=>{
  const p=compileNative([
    "fn base(x:int,i:int)->int=x;",
    "fn stage(s:ints)->ints=map_ints(base,s);",
    "fn triple(a:int,v:int,i:int,t:ints,u:ints)->int=a+v*v*ints_get(t,i,0)*ints_get(u,i,0)+v*ints_get(t,i,0)*i;",
    "fn calc(s:ints,t:ints,u:ints)->int=fold(triple,stage(s),3,stage(t),stage(u));",
    "fn ordered(a:int,v:int,i:int,t:ints)->int=v*ints_get(t,i,0)-a;",
    "fn exact_order(s:ints,t:ints)->int=fold(ordered,stage(s),5,stage(t));"
  ].join("\n")),n=8193,s=Array.from({length:n},(_,i)=>(1n<<100n)+BigInt(i%17-8)),
    t=Array.from({length:n},(_,i)=>BigInt(i%23-11)),u=Array.from({length:n},(_,i)=>BigInt(i%29-14)),
    expected=s.reduce((a,x,i)=>a+x*x*t[i]*u[i]+x*t[i]*BigInt(i),3n),
    ordered=s.reduce((a,x,i)=>x*t[i]-a,5n),
    r=runNativeBatch(p,[{function:"calc",arguments:{s,t,u}}]);
  assert.equal(r.values[0],expected);
  assert.equal(r.execution.ownedRegion.algebraicDemand.jointMomentBuilds,2);
  assert.equal(r.execution.ownedRegion.algebraicDemand.sourceReads,3*n);
  const ordinary=runNativeBatch(p,[{function:"exact_order",arguments:{s,t}}]);
  assert.equal(ordinary.values[0],ordered);
  assert.equal(ordinary.execution.ownedRegion?.algebraicDemand,undefined);
});

test("overlapping joint moment ranges share one sweep with exact local origins",()=>{
  const p=compileNative([
    "fn product(s:ints,i:int,t:ints,k:int)->ints=ints_set(s,i,ints_get(s,i,0)*ints_get(t,i,0)+k*i);",
    "fn prep(s:ints,t:ints,n:int,k:int)->ints=iterate(product,n,s,t,k);",
    "fn sumstep(a:int,v:int,i:int)->int=a+i*v;",
    "fn total(s:ints,t:ints,n:int,k:int)->int=fold(sumstep,prep(s,t,n,k),7);"
  ].join("\n")),length=8193,fn=p.functions.find(f=>f.name==="total"),
    s=Array.from({length},(_,i)=>BigInt(i%17-8)),t=Array.from({length},(_,i)=>BigInt(i%23-11)),
    {s:a,t:b}=Object.fromEntries(nativeArguments(fn,{s,t,n:0,k:0})),
    prefixes=[1023,4097,7001],requests=prefixes.map((n,i)=>({function:"total",arguments:{s:a,t:b,n,k:i-1}})),
    expected=prefixes.map((n,k)=>s.reduce((acc,v,i)=>acc+BigInt(i)*(i<n?v*t[i]+BigInt(k-1)*BigInt(i):v),7n)),
    resources=createNativeResourcePool({maxBytes:8*1024*1024});
  const r=runNativeBatch(p,requests,{resources}),e=r.execution.ownedRegion.algebraicDemand;
  assert.deepEqual(r.values,expected);
  assert.equal(e.momentReductions,3);
  assert.equal(e.momentSweeps,1);assert.equal(e.momentRows,length);
  assert.equal(e.momentPasses,4);assert.equal(e.sourceReads,length+prefixes.at(-1));
  assert.equal(e.jointMomentBuilds,3);assert.equal(e.momentBuilds,6);
  const warm=runNativeBatch(p,requests,{resources});
  assert.deepEqual(warm.values,expected);
  assert.equal(warm.execution.ownedRegion.algebraicDemand.sourceReads,0);
  assert.equal(resources.stats().pinnedBytes,0);
});

test("affine coordinate moments admit direct self and cross correlations over exact signed strides",()=>{
  const p=compileNative([
    "fn step(a:int,v:int,i:int,t:ints,m:int,b:int,k:int)->int=a+k*v*ints_get(t,m*i+b,2*i-3)+i*v;",
    "fn cross(s:ints,t:ints,m:int,b:int,k:int)->int=fold(step,s,7,t,m,b,k);",
    "fn self(s:ints,m:int,b:int,k:int)->int=fold(step,s,11,s,m,b,k);",
    "fn gather(a:int,v:int,i:int,t:ints)->int=a+v*ints_get(t,v,0);",
    "fn nonlinear(s:ints,t:ints)->int=fold(gather,s,3,t);"
  ].join("\n")),s=Array.from({length:257},(_,i)=>BigInt(i%17-8)),
    t=Array.from({length:193},(_,i)=>(1n<<75n)+BigInt(i%23-11)),
    resources=createNativeResourcePool({maxBytes:8*1024*1024});
  const ref=(s,t,m,b,k,seed)=>s.reduce((a,v,i)=>{
    const j=m*BigInt(i)+b,x=j>=0n&&j<BigInt(t.length)?t[Number(j)]:2n*BigInt(i)-3n;
    return a+k*v*x+BigInt(i)*v;
  },seed);
  let seed=0x750bc931;
  const rnd=n=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return (seed>>>8)%n;};
  const cases=[[1n,0n],[-1n,256n],[2n,-11n],[-3n,191n],[0n,17n],[0n,-1n],
    [10n**45n,0n],[-(10n**45n),192n],[1n,10n**45n],
    ...Array.from({length:18},()=>[BigInt(rnd(13)-6),BigInt(rnd(800)-300)])];
  for(const [m,b] of cases){
    const k=BigInt(1+rnd(7)),requests=[
      {function:"cross",arguments:{s,t,m,b,k}},
      {function:"self",arguments:{s,m,b,k}}
    ],r=runNativeBatch(p,requests,{resources});
    assert.deepEqual(r.values,[ref(s,t,m,b,k,7n),ref(s,s,m,b,k,11n)]);
    assert.equal(r.execution.ownedRegion.schema,"gs-code/native-algebraic-demand-v1");
    assert.equal(r.execution.ownedRegion.algebraicDemand.momentReductions,2);
    assert.deepEqual(r.values,runNativeBatch(p,requests,{physicalRegions:false,resources}).values);
  }
  const ordinary=runNativeBatch(p,[{function:"nonlinear",arguments:{s,t}}],{resources});
  assert.equal(ordinary.values[0],s.reduce((a,v)=>a+v*(v<0n?0n:t[Number(v)]??0n),3n));
  assert.equal(ordinary.execution.ownedRegion?.algebraicDemand,undefined);
  assert.equal(resources.stats().pinnedBytes,0);
});

test("composed affine reads cross reverse producer prefixes and exact unequal extents",()=>{
  const p=compileNative([
    "fn cell(v:int,i:int,t:ints,m:int,b:int)->int=v+ints_get(t,m*i+b,2*i-1);",
    "fn stage(s:ints,t:ints,m:int,b:int)->ints=map_ints(cell,s,t,m,b);",
    "fn edit(s:ints,i:int,t:ints,m:int,b:int)->ints=ints_set(s,i,2*ints_get(s,i,0)+ints_get(t,m*i+b,3));",
    "fn prefix(s:ints,t:ints,n:int,m:int,b:int)->ints=iterate(edit,n,s,t,m,b);",
    "fn agg(a:int,v:int,i:int,t:ints,m:int,b:int)->int=a+v*ints_get(t,m*i+b,i+5)+i*v;",
    "fn prep(s:ints,t:ints,n:int)->ints=prefix(stage(s,t,2,-3),stage(t,s,-1,ints_len(s)-1),n,-2,ints_len(t)-1);",
    "fn total(s:ints,t:ints,n:int,m:int,b:int)->int=fold(agg,stage(t,s,1,2),13,prep(s,t,n),m,b);"
  ].join("\n")),s=Array.from({length:257},(_,i)=>BigInt(i%19-9)),
    t=Array.from({length:193},(_,i)=>BigInt(i%13-6));
  const get=(a,i,f)=>i>=0n&&i<BigInt(a.length)?a[Number(i)]:f;
  const map=(a,t,m,b)=>a.map((x,i)=>x+get(t,m*BigInt(i)+b,2n*BigInt(i)-1n));
  for(const n of [0,1,87,193,257,300])for(const [m,b] of [[-1n,256n],[2n,-17n],[0n,17n]]){
    const base=map(s,t,2n,-3n),other=map(t,s,-1n,BigInt(s.length-1)),
      prepared=base.map((v,i)=>i<n?2n*v+get(other,-2n*BigInt(i)+BigInt(t.length-1),3n):v),
      expected=map(t,s,1n,2n).reduce((a,v,i)=>a+v*get(prepared,m*BigInt(i)+b,BigInt(i)+5n)+BigInt(i)*v,13n),
      args={s,t,n,m,b},r=runNativeBatch(p,[{function:"total",arguments:args}]);
    assert.equal(r.values[0],expected);
    assert.equal(r.execution.ownedRegion?.schema,"gs-code/native-algebraic-demand-v1");
    assert.equal(runNativeProgram(p,"total",args,{physicalRegions:false}),expected);
  }
});

test("constant affine coordinates factor out of numerical families and index power sums",()=>{
  const p=compileNative([
    "fn step(a:int,v:int,i:int,t:ints,j:int,k:int)->int=a+k*v*ints_get(t,j,0)+i*i*i*i*ints_get(t,j,0)*ints_get(t,j,0);",
    "fn f(s:ints,t:ints,j:int,k:int)->int=fold(step,s,7,t,j,k);"
  ].join("\n")),fn=p.functions.find(f=>f.name==="f"),n=8193,
    rawS=Array.from({length:n},(_,i)=>BigInt(i%17-8)),rawT=[3n,-7n,5n],
    {s,t}=Object.fromEntries(nativeArguments(fn,{s:rawS,t:rawT,j:1,k:2})),
    resources=createNativeResourcePool({maxBytes:8*1024*1024});
  const ref=(x,k)=>rawS.reduce((a,v,i)=>a+BigInt(k)*v*x+BigInt(i)**4n*x*x,7n);
  const run=(t,j,k)=>runNativeBatch(p,[{function:"f",arguments:{s,t,j,k}}],{resources});
  const first=run(t,1,2),e=first.execution.ownedRegion.algebraicDemand;
  assert.equal(first.values[0],ref(-7n,2));assert.equal(e.sourceReads,n+1);
  assert.equal(e.constantReads,1);assert.equal(e.constantOnlyFamilies,1);
  const warm=run(t,2,3);
  assert.equal(warm.values[0],ref(5n,3));assert.equal(warm.execution.ownedRegion.algebraicDemand.sourceReads,1);
  const {t:changed}=Object.fromEntries(nativeArguments(fn,{s,t:[3n,1n<<100n,5n],j:1,k:2}));
  const r=run(changed,1,11);
  assert.equal(r.values[0],ref(1n<<100n,11));
  assert.equal(r.execution.ownedRegion.algebraicDemand.sourceReads,1);
  const {t:zero}=Object.fromEntries(nativeArguments(fn,{s,t:[3n,0n,5n],j:1,k:2}));
  assert.equal(run(zero,1,3).values[0],7n);
  assert.equal(run(zero,100,3).values[0],7n);
});

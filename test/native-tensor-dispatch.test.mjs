import test from "node:test";
import assert from "node:assert/strict";
import {mkdtempSync,writeFileSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {hashObject} from "../src/snapshot.mjs";
import {tensorBackendCapabilities,createTensorBackend} from "../src/native-tensor-backend.mjs";
import {tensorDispatchHost,tensorDispatchKey,createTensorDispatchPolicy,createTensorDispatchProfile,normalizeTensorDispatchProfile} from "../src/native-tensor-dispatch.mjs";
import {createNativeTensorGGMLWeights,packedNativeTensorMatmul} from "../src/native-tensor-packed.mjs";
import {runNativeTensor,prepareNativeTensorExecution,createNativeTensorMemo} from "../src/native-tensor.mjs";

const caps=tensorBackendCapabilities(),native=caps.supported.filter(x=>x.startsWith("cpu-"));
const choice=(backend,threads,wallNs,cpuNs=wallNs)=>({backend,threads,wallNs,cpuNs,samples:5});
const bits=a=>Buffer.from(a.buffer,a.byteOffset,a.byteLength);
function exact(a,b){assert.ok(bits(a).equals(bits(b)));}
test("measured dispatch ranks only exact shapes, admitted targets and feasible thread budgets",()=>{
  const key=tensorDispatchKey("packed",1,64,128,"ggml-q8_0",0,8704),fake={...caps,supported:["js","cpu-scalar","cpu-avx2","cpu-avx512"],buildId:"test"};
  const host=tensorDispatchHost(fake),threads=Math.min(2,host.parallelism);
  const variants=[choice("cpu-scalar",1,1000,1000),choice("cpu-avx2",1,600,450),choice("cpu-avx512",1,800,800)];
  if(threads>1)variants.push(choice("cpu-avx512",threads,300,1200));
  const p=createTensorDispatchProfile(fake,[{key,choices:variants}]);
  assert.equal(normalizeTensorDispatchProfile(JSON.parse(JSON.stringify(p))).identity,p.identity);
  assert.ok(Object.isFrozen(p.cases[0].choices));
  const fallback={backend:"cpu-scalar",threads:1},latency=createTensorDispatchPolicy(p,fake),cpu=createTensorDispatchPolicy(p,fake,{objective:"cpu-time"});
  assert.equal(latency.choose(key,fallback,1).backend,"cpu-avx2");
  if(threads>1){assert.equal(latency.choose(key,fallback,threads).threads,threads);assert.equal(cpu.choose(key,fallback,threads).backend,"cpu-avx2");}
  assert.equal(latency.choose(tensorDispatchKey("packed",2,64,128,"ggml-q8_0",0,8704),fallback,threads),undefined);
  assert.equal(latency.choose(tensorDispatchKey("packed",1,64,128,"ggml-q4_k",0,8704),fallback,threads),undefined);
  assert.equal(createTensorDispatchPolicy(p,{...fake,buildId:"different"}).choose(key,fallback,threads),undefined);
  const near=createTensorDispatchProfile(fake,[{key,choices:[choice("cpu-avx2",1,100),choice("cpu-avx512",1,98)]}]);
  assert.equal(createTensorDispatchPolicy(near,fake).choose(key,{backend:"cpu-avx2",threads:1},1).backend,"cpu-avx2");
  assert.throws(()=>normalizeTensorDispatchProfile({...p,identity:"wrong"}),/identity mismatch/);
  assert.throws(()=>createTensorDispatchProfile(fake,[{key,choices:[choice("gpu",1,1)]}]),/invalid measured cost/);
  assert.throws(()=>createTensorDispatchProfile(fake,[{key,choices:[choice("cpu-avx2",host.parallelism+1,1)]}]),/invalid measured cost/);
  assert.throws(()=>createTensorDispatchProfile(fake,[{key,choices:[choice("cpu-avx2",1,0)]}]),/invalid measured cost/);
  assert.throws(()=>createTensorDispatchProfile(fake,[{key,choices:[choice("cpu-avx2",1,1),choice("cpu-avx2",1,2)]}]),/duplicate/);
  assert.throws(()=>createTensorDispatchProfile(fake,[{key,choices:[choice("cpu-avx2",1,1)]},{key,choices:[choice("cpu-avx2",1,2)]}]),/invalid measured choices/);
});
test("automatic dispatch consumes a host-bound profile without changing values or explicit backend routes",{skip:!native.length},()=>{
  const directory=mkdtempSync(join(tmpdir(),"gs-dispatch-test-")),path=join(directory,"profile.json"),old=process.env.GS_CODE_TENSOR_DISPATCH_PROFILE,
    oldObjective=process.env.GS_CODE_TENSOR_OBJECTIVE,oldThreads=process.env.GS_CODE_TENSOR_THREADS;
  const m=5,k=64,n=128,raw=Buffer.alloc(k*n/32*34);
  for(let i=0;i<raw.length;i+=34){
    raw.writeUInt16LE(0x3400,i);
    for(let j=0;j<32;j++)raw.writeInt8((i+j)%127-63,i+j+2);
  }
  const w=createNativeTensorGGMLWeights(raw,{shape:[k,n],format:"ggml-q8_0"}),a=Float32Array.from({length:m*k},(_,i)=>Math.fround(Math.sin(i)*.7)),
    key=tensorDispatchKey("packed",m,k,n,w.format,0,w.storageBytes),denseKey=tensorDispatchKey("matmul",m,k,n),
    desired=native[0],cases=[{key,choices:native.map(b=>choice(b,1,b===desired?100:1000))},{key:denseKey,choices:native.map(b=>choice(b,1,b===desired?100:1000))}],
    p=createTensorDispatchProfile(caps,cases),reference=new Float32Array(m*n),output=new Float32Array(m*n);
  try{
    writeFileSync(path,JSON.stringify(p));process.env.GS_CODE_TENSOR_DISPATCH_PROFILE=path;process.env.GS_CODE_TENSOR_OBJECTIVE="latency";process.env.GS_CODE_TENSOR_THREADS="1";
    packedNativeTensorMatmul(w,a,reference,m,k,n,createTensorBackend("js"));
    const auto=createTensorBackend("auto");
    packedNativeTensorMatmul(w,a,output,m,k,n,auto);exact(output,reference);
    assert.equal(auto.report().calibratedCalls,1);assert.equal(auto.report().dispatch[desired],1);
    assert.equal(auto.report().dispatchProfile.identity,p.identity);
    auto.resetMetrics();assert.equal(auto.report().calibratedCalls,0);
    const explicit=createTensorBackend(native.at(-1),{threads:1});
    packedNativeTensorMatmul(w,a,output,m,k,n,explicit);exact(output,reference);
    assert.equal(explicit.report().calibratedCalls,undefined);assert.equal(explicit.report().dispatch[native.at(-1)],1);
    const graph="input a:f32(5,64);input w:f32(64,128);output y=matmul(a,w);",
      baseline=runNativeTensor(graph,{a,w},{backend:"js",outputFormat:"f32"}),
      memo=createNativeTensorMemo(),prepared=prepareNativeTensorExecution(graph,{w},{backend:"auto",memo});
    try{
      const result=prepared.run({a}),cached=prepared.run({a});
      exact(result.outputs.y.data,baseline.outputs.y.data);exact(cached.outputs.y.data,baseline.outputs.y.data);
      assert.equal(result.metrics.hardware.calibratedCalls,1);assert.equal(cached.metrics.memo.hits,1);
      const alternatePath=join(directory,"other.json"),other=createTensorDispatchProfile(caps,[{key,choices:[choice(native.at(-1),1,100)]}]);
      writeFileSync(alternatePath,JSON.stringify(other));process.env.GS_CODE_TENSOR_DISPATCH_PROFILE=alternatePath;
      const changed=prepared.run({a});exact(changed.outputs.y.data,baseline.outputs.y.data);
      assert.equal(changed.metrics.memo.hits,0);assert.equal(changed.metrics.hardware.dispatchProfile.identity,other.identity);
    }finally{memo.close();}
    const small=createTensorBackend("auto");const dest=new Float32Array(4);
    small.matmul(new Float32Array(4),new Float32Array(4),dest,2,2,2);
    assert.equal(small.report().calibratedCalls,0);assert.equal(small.report().dispatch.js,1);
    const mismatch=join(directory,"foreign.json"),{identity,...host}=p.host;
    host.buildId="foreign";const foreign=normalizeTensorDispatchProfile({schema:p.schema,host:{...host,identity:hashObject(host)},cases:p.cases});
    writeFileSync(mismatch,JSON.stringify(foreign));process.env.GS_CODE_TENSOR_DISPATCH_PROFILE=mismatch;
    const fallback=createTensorBackend("auto");packedNativeTensorMatmul(w,a,output,m,k,n,fallback);exact(output,reference);
    assert.equal(fallback.report().dispatchProfile.compatible,false);assert.equal(fallback.report().calibratedCalls,0);
  }finally{
    for(const [key,value] of [["GS_CODE_TENSOR_DISPATCH_PROFILE",old],["GS_CODE_TENSOR_OBJECTIVE",oldObjective],["GS_CODE_TENSOR_THREADS",oldThreads]]){
      if(value===undefined)delete process.env[key];else process.env[key]=value;
    }
    rmSync(directory,{recursive:true,force:true});
  }
});

test("whole-workload admission rejects regressions and non-reproducible gains",async()=>{
  const {rankTensorDispatchTrials}=await import("../src/native-tensor-dispatch.mjs");
  const samples=(wall,cpu=wall)=>wall.map((wallNs,i)=>({wallNs,cpuNs:cpu[i],mismatches:0}));
  const base=samples([100,110,100]),trials=[
    {name:"local-kernels",samples:samples([130,125,140])},
    {name:"noisy",samples:samples([1,111,101])},
    {name:"near-tie",samples:samples([98,109,99])},
    {name:"fast",samples:samples([80,85,90],[120,125,130])},
    {name:"economical",samples:samples([90,95,92],[40,42,41])}
  ];
  const r=rankTensorDispatchTrials(base,trials);
  assert.equal(r.selected,"fast");
  assert.equal(r.reports.find(x=>x.name==="local-kernels").accepted,false);
  assert.equal(r.reports.find(x=>x.name==="noisy").accepted,false);
  assert.equal(r.reports.find(x=>x.name==="near-tie").accepted,false);
  assert.equal(rankTensorDispatchTrials(base,trials,{objective:"cpu-time"}).selected,"economical");
  assert.equal(rankTensorDispatchTrials(base,trials.slice(0,3)).selected,null);
  assert.throws(()=>rankTensorDispatchTrials(base,[{name:"wrong",samples:[...base.slice(0,2),{...base[2],mismatches:1}]}]),/invalid candidate receipts/);
});

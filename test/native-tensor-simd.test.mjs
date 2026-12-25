import test from "node:test";
import assert from "node:assert/strict";
import {compileNativeTensor,runNativeTensor,compareNativeTensor} from "../src/native-tensor.mjs";
import {selectTensorExecutionBackend} from "../src/native-tensor-backend.mjs";
import {emitNativeTensorSimd,nativeTensorSimdCapability,createTensorArenaAllocator,createNativeTensorSimdArena} from "../src/native-tensor-backend.mjs";
const caps=nativeTensorSimdCapability();
let seed=0x82601;
const data=n=>Float32Array.from({length:n},()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return (seed/2**32-.5)*8;});
const shape=(...dims)=>"("+dims.join(",")+")";
test("direct SIMD binary validates and is deterministic",()=>{
  const a=emitNativeTensorSimd(),b=emitNativeTensorSimd();
  assert.deepEqual(a,b);
  assert.equal(caps.lanesF32,4);
  assert.equal(caps.moduleBytes,a.length);
  assert.equal(caps.available,WebAssembly.validate(a));
});
test("automatic portable selection depends on available native kernels and vector work",()=>{
  const large={vectorProducts:100000,arenaUpperBytes:1000000},small={vectorProducts:32,arenaUpperBytes:64};
  const portable={supported:["js","wasm-simd"]},native={supported:["js","wasm-simd","cpu-avx2"]};
  assert.equal(selectTensorExecutionBackend("auto",large,portable),"wasm-simd");
  assert.equal(selectTensorExecutionBackend("auto",small,portable),"auto");
  assert.equal(selectTensorExecutionBackend("auto",large,native),"auto");
  assert.equal(selectTensorExecutionBackend("auto",large,{supported:["js"]}),"auto");
  assert.equal(selectTensorExecutionBackend("auto",{...large,arenaUpperBytes:2**32+1},portable),"auto");
  assert.equal(selectTensorExecutionBackend("js",large,portable),"js");
});
test("arena allocator shares non-overlapping aligned regions and coalesces releases",()=>{
  const a=createTensorArenaAllocator();
  const x=a.allocate(12),y=a.allocate(17),z=a.allocate(16);
  assert.deepEqual([x,y,z,a.byteLength],[0,16,48,64]);
  a.release(x,12);a.release(y,17);
  assert.equal(a.allocate(40),0);
  assert.equal(a.byteLength,64);
});
test("SIMD matmul preserves ordered binary32 operations for rectangular matrices and tails",{skip:!caps.available},()=>{
  const special=["-0",0,"Infinity","-Infinity","NaN",2**-149,2**-126,-(2**-149),3.4028234663852886e38];
  for(const [m,k,n] of [[1,1,1],[1,3,3],[3,5,4],[2,7,5],[3,17,7],[2,17,8],[5,7,16],[2,17,19],[4,31,33],[7,65,64]]){
    const s="input a:f32"+shape(m,k)+";input b:f32"+shape(k,n)+";output y=matmul(a,b);",model=compileNativeTensor(s);
    for(const edge of [false,true]){
      const inputs={a:Array.from(data(m*k)),b:Array.from(data(k*n))};
      if(edge)for(let j=0;j<special.length;j++){inputs.a[j%inputs.a.length]=special[j];inputs.b[(j*3)%inputs.b.length]=special[j];}
      const expected=runNativeTensor(model,inputs,{backend:"js"}),got=runNativeTensor(model,inputs,{backend:"wasm-simd"});
      assert.deepEqual(got.outputs,expected.outputs);
      assert.equal(got.semanticHash,expected.semanticHash);
      assert.equal(got.metrics.hardware.simdMatmulCalls,1);
      assert.equal(got.metrics.hardware.simdLaneProducts,m*k*(n-n%4));
      assert.equal(got.metrics.hardware.scalarTailProducts,m*k*(n%4));
      assert.equal(got.metrics.peakLiveBytes,expected.metrics.peakLiveBytes);
      assert.ok(got.metrics.hardware.arenaHighWaterBytes>=got.metrics.peakLiveBytes);
      assert.ok(got.metrics.hardware.arenaReservedBytes>=got.metrics.hardware.arenaHighWaterBytes);
    }
  }
});
test("one arena safely handles shared graphs, duplicate operands, released regions and demand",{skip:!caps.available},()=>{
  const model=compileNativeTensor("input a:f32(9,7);input b:f32(7,11);input s:f32();let x=matmul(a,b);let y=add(x,x);let z=mul(y,s);output original=x;output result=add(z,z);");
  const bindings={a:data(63),b:data(77),s:[.125]},saved=[...bindings.a];
  for(const reuseBuffers of [false,true])for(const outputs of [undefined,["result"],["original"]]){
    const a=runNativeTensor(model,bindings,{backend:"js",reuseBuffers,outputs}),b=runNativeTensor(model,bindings,{backend:"wasm-simd",reuseBuffers,outputs});
    assert.deepEqual(b.outputs,a.outputs);
    assert.equal(b.metrics.allocatedBytes,a.metrics.allocatedBytes);
    assert.equal(b.metrics.peakLiveBytes,a.metrics.peakLiveBytes);
    assert.deepEqual(runNativeTensor(model,bindings,{backend:"wasm-simd",reuseBuffers,outputs}),b);
  }
  assert.deepEqual([...bindings.a],saved);
});
test("causal row streaming shares memory with SIMD weighted reduction",{skip:!caps.available},()=>{
  for(const [m,n,d,dv] of [[1,1,1,1],[3,7,5,7],[7,3,4,9],[24,31,8,17]]){
    const model="input q:f32"+shape(m,d)+";input k:f32"+shape(n,d)+";input v:f32"+shape(n,dv)+";input s:f32();input o:f32();output y=causal_attention(q,k,v,s,o);";
    for(const o of [-n-1,0,2,100]){
      const i={q:data(m*d),k:data(n*d),v:data(n*dv),s:[Math.fround(1/Math.sqrt(d))],o:[o]};
      const report=compareNativeTensor(model,i,{backend:"wasm-simd",fuseAttention:true});
      assert.equal(report.equal,true);
      assert.equal(report.candidate.hardware.simdMatmulCalls,m);
      assert.equal(report.candidate.hardware.simdScoreCalls,m);
      assert.equal(report.candidate.hardware.simdLaneProducts,m*n*(dv-dv%4));
      assert.equal(report.candidate.estimated.peakLiveBytes,report.candidate.peakLiveBytes);
    }
  }
});
test("WASM views and output ownership are validated",{skip:!caps.available},()=>{
  const a=createNativeTensorSimdArena(128),x=a.view(0,4),y=a.view(16,4);
  assert.throws(()=>a.matmul(x,x,x,2,2,2),/overlapping/);
  assert.throws(()=>a.matmul(x,x,y,3,2,2),/Invalid/);
  assert.throws(()=>a.matmul(x,new Float32Array(4),y,2,2,2),/Invalid/);
});

import test from "node:test";
import assert from "node:assert/strict";
import {compileNativeTensor,runNativeTensor,compareNativeTensor} from "../src/native-tensor.mjs";
import {createTensorBackend,tensorBackendCapabilities} from "../src/native-tensor-backend.mjs";
import {packedTensorFormats,packNativeTensorWeights,decodeNativeTensorWeights,exportNativeTensorWeights,importNativeTensorWeights,
  encodeTensorFP16,decodeTensorFP16,encodeTensorBF16,decodeTensorBF16,packedNativeTensorMatmul} from "../src/native-tensor-packed.mjs";
const f=Math.fround;
let seed=362436069;
const data=n=>Float32Array.from({length:n},()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return (seed/4294967296-.5)*8;});
const options=(format,shape)=>({format,shape,...(format.startsWith("int")?{groupSize:7}:{})});
const caps=tensorBackendCapabilities(),backends=[...caps.supported,"auto"];

test("all finite half and bfloat encodings round trip including signed zeros and subnormals",()=>{
  for(const [decode,encode] of [[decodeTensorFP16,encodeTensorFP16],[decodeTensorBF16,encodeTensorBF16]]){
    for(let word=0;word<65536;word++){
      const value=decode(word);
      if(!Number.isNaN(value))assert.equal(encode(value),word);
      else assert.ok(Number.isNaN(decode(encode(value))));
    }
  }
  assert.equal(encodeTensorFP16(1+2**-11),0x3c00);
  assert.equal(encodeTensorFP16(1+3*2**-11),0x3c02);
  assert.equal(encodeTensorFP16(2**-25),0);
  assert.equal(encodeTensorFP16(3*2**-25),2);
  assert.equal(encodeTensorFP16(65520),0x7c00);
  assert.equal(encodeTensorBF16(1+2**-8),0x3f80);
  assert.equal(encodeTensorBF16(1+3*2**-8),0x3f82);
});
test("packing measures real weight error and validates portable content identity",()=>{
  const source=data(65);
  for(const format of packedTensorFormats){
    const w=packNativeTensorWeights(source,options(format,[5,13]));
    const decoded=decodeNativeTensorWeights(w),wire=exportNativeTensorWeights(w),restored=importNativeTensorWeights(JSON.parse(JSON.stringify(wire)));
    assert.equal(restored.identity,w.identity);assert.equal(restored.calibration,undefined);
    assert.deepEqual(decodeNativeTensorWeights(restored),decoded);
    assert.ok(w.storageBytes<w.denseBytes);
    assert.equal(w.calibration.maxAbsoluteError,Math.max(...decoded.map((x,i)=>Math.abs(x-source[i]))),format);
    assert.throws(()=>importNativeTensorWeights({...wire,identity:"0".repeat(64)}),/identity mismatch/);
    assert.throws(()=>importNativeTensorWeights({...wire,data:wire.data.slice(4)}),/byte length/);
    assert.throws(()=>packNativeTensorWeights(source,{...options(format,[5,13]),budget:{maxAbsoluteError:0}}),/error budget exceeded/);
    const a=decodeNativeTensorWeights(w);a.fill(0);
    assert.deepEqual(decodeNativeTensorWeights(w),decoded);
  }
  assert.throws(()=>packNativeTensorWeights([1e8],{format:"fp16",shape:[1,1]}),/format overflow/);
  assert.throws(()=>packNativeTensorWeights([NaN],{format:"bf16",shape:[1,1]}),/non-finite/);
  assert.throws(()=>packNativeTensorWeights([1],{format:"int4",shape:[1,1],groupSize:0}),/group size/);
});
test("groupwise integer storage handles odd nibbles, all-zero and tiny/large finite values",()=>{
  for(const format of ["int8","int4"]){
    const a=[0,-0,0,2**-149,-(2**-149),0,3.4028234663852886e38,-3.4028234663852886e38,0];
    const w=packNativeTensorWeights(a,{format,shape:[3,3],groupSize:3});
    const decoded=decodeNativeTensorWeights(w);
    assert.ok(decoded.every(Number.isFinite));
    assert.equal(decoded[0],0);assert.equal(decoded[3],2**-149);assert.equal(decoded[4],-(2**-149));
    assert.equal(w.calibration.signedZeroChanges,1);
    assert.deepEqual(decodeNativeTensorWeights(importNativeTensorWeights(exportNativeTensorWeights(w))),decoded);
  }
});
test("direct packed kernels exactly match dense decoded input on every available backend",()=>{
  for(const [m,k,n] of [[1,1,1],[2,3,7],[3,5,9],[1,17,19],[4,33,32]]){
    const s=compileNativeTensor(`input a:f32(${m},${k});input w:f32(${k},${n});output y=matmul(a,w);`);
    const source=data(k*n),a=Array.from(data(m*k));if(m>1){a[0]="NaN";a[1]="-0";}
    for(const format of packedTensorFormats){
      const w=packNativeTensorWeights(source,options(format,[k,n]));
      const reference=runNativeTensor(s,{a,w:decodeNativeTensorWeights(w)},{backend:"js",reuseBuffers:false});
      for(const backend of backends){
        const result=runNativeTensor(s,{a,w},{backend});
        assert.deepEqual(result.outputs,reference.outputs,backend+" "+format+" "+[m,k,n]);
        assert.equal(result.semanticHash,reference.semanticHash);
        assert.equal(result.metrics.packedWeights.directInputs,1);
        assert.equal(result.metrics.packedWeights.matmulCalls,1);
        assert.equal(result.metrics.packedWeights.materializedInputs,0);
        assert.equal(result.metrics.allocatedBytes,4*(m*k+m*n));
        assert.equal(result.metrics.estimated.allocatedBytes,result.metrics.allocatedBytes);
        assert.equal(result.metrics.estimated.peakLiveBytes,result.metrics.peakLiveBytes);
      }
    }
  }
});
test("direct ownership is inferred from demand; exported, left or non-matmul uses materialize once",()=>{
  const s="input a:f32(2,2);input w:f32(2,2);output y=matmul(a,w);output z=matmul(w,a);output weights=w;";
  const a=[1,2,3,4],w=packNativeTensorWeights([.5,1,2,3],{format:"fp16",shape:[2,2]});
  const only=runNativeTensor(s,{a,w},{outputs:["y"]}),both=runNativeTensor(s,{a,w});
  assert.equal(only.metrics.packedWeights.directInputs,1);
  assert.equal(both.metrics.packedWeights.materializedInputs,1);
  assert.deepEqual(only.outputs.y,both.outputs.y);
  assert.deepEqual(both.outputs.weights.data,[.5,1,2,3]);
  const report=compareNativeTensor(s,{a,w},{outputs:["y"]});
  assert.equal(report.equal,true);
  assert.equal(report.baseline.packedWeights.materializedInputs,1);
  assert.equal(report.candidate.packedWeights.directInputs,1);
  assert.throws(()=>runNativeTensor("input a:f32(2,1);output y=a;",{a:w}),/shape mismatch/);
});
test("shared packed handle is resident once and its private payload cannot escape",()=>{
  const w=packNativeTensorWeights([1,2,3,4],{shape:[2,2],format:"int4"});
  const source="input a:f32(1,2);input w:f32(2,2);input v:f32(2,2);output y=add(matmul(a,w),matmul(a,v));";
  const result=runNativeTensor(source,{a:[1,1],w,v:w},{backend:"js"});
  assert.equal(result.metrics.packedWeights.storageBytes,w.storageBytes);
  assert.equal(result.metrics.packedWeights.directInputs,2);
  assert.equal(result.metrics.packedWeights.matmulCalls,2);
  assert.throws(()=>packedNativeTensorMatmul(w,new Float32Array(2),new Float32Array(2),1,2,2,{packedMatmul(){throw Error("private payload escaped")}}),/invalid packed tensor backend/);
  const out=new Float32Array([999,999]);
  packedNativeTensorMatmul(w,new Float32Array([1,1]),out,1,2,2,createTensorBackend("js"));
  assert.deepEqual([...out],runNativeTensor("input a:f32(1,2);input w:f32(2,2);output y=matmul(a,w);",{a:[1,1],w},{backend:"js"}).outputs.y.data);
});

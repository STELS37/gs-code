import test from "node:test";
import assert from "node:assert/strict";
import {compileNativeTensor,runNativeTensor} from "../src/native-tensor.mjs";
import {tensorBackendCapabilities,createTensorBackend,tensorBackendNames} from "../src/native-tensor-backend.mjs";

const caps=tensorBackendCapabilities(),native=caps.supported.filter(x=>x.startsWith("cpu-"));
const f=Math.fround;
let seed=0x1361bd;
const values=n=>Array.from({length:n},()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return f((seed/4294967296-.5)*16);});
function mmModel(m,k,n){
  return compileNativeTensor(`input a:f32(${m},${k});input b:f32(${k},${n});output y=matmul(a,b);`);
}
test("hardware discovery and explicit reference dispatch",()=>{
  assert.ok(caps.supported.includes("js"));
  assert.deepEqual(tensorBackendNames,["auto","js","wasm-simd","cpu-scalar","cpu-avx2","cpu-avx512","wasm-hybrid"]);
  const model=mmModel(2,3,4),input={a:values(6),b:values(12)};
  const report=runNativeTensor(model,input,{backend:"js"});
  assert.deepEqual(report.metrics.hardware.dispatch,{js:1});
  assert.equal(report.semanticHash,model.semanticHash);
  assert.throws(()=>runNativeTensor(model,input,{backend:"unknown"}),/unknown tensor backend/);
  for(const backend of tensorBackendNames.filter(b=>b.startsWith("cpu-")&&!native.includes(b)))
    assert.throws(()=>runNativeTensor(model,input,{backend}),/unavailable tensor backend/);
});
test("native matrix kernels preserve exact f32 semantics including vector tails",{skip:!native.length},()=>{
  const special=["-0",0,"Infinity","-Infinity","NaN",2**-149,2**-126,-(2**-149),3.4028234663852886e38];
  for(const [m,k,n] of [[1,1,1],[3,5,7],[2,17,8],[3,19,9],[5,7,16],[2,17,19],[4,31,33],[7,65,64]]){
    const model=mmModel(m,k,n);
    for(const edge of [false,true]){
      const input={a:values(m*k),b:values(k*n)};
      if(edge)for(const [j,value] of special.entries()){input.a[j%input.a.length]=value;input.b[(j*3)%input.b.length]=value;}
      const reference=runNativeTensor(model,input,{backend:"js"});
      for(const backend of native){
        const got=runNativeTensor(model,input,{backend});
        assert.deepEqual(got.outputs,reference.outputs,backend+" "+[m,k,n]);
        assert.equal(got.semanticHash,reference.semanticHash);
        assert.equal(got.metrics.hardware.dispatch[backend],1);
        assert.equal(got.metrics.peakLiveBytes,reference.metrics.peakLiveBytes);
      }
    }
  }
});
test("native score and weighted-row kernels preserve streaming causal attention",{skip:!native.length},()=>{
  for(const [m,n,d,p] of [[1,3,1,1],[3,5,7,9],[2,21,17,19],[11,32,32,48]]){
    const model=compileNativeTensor(`input q:f32(${m},${d});input k:f32(${n},${d});input v:f32(${n},${p});input scale:f32();input offset:f32();output y=causal_attention(q,k,v,scale,offset);`);
    for(const offset of [-n-1,-1,0,3,n+1]){
      const input={q:values(m*d),k:values(n*d),v:values(n*p),scale:[f(1/Math.sqrt(d))],offset:[offset]};
      if(offset===3){input.k[0]="NaN";input.v[0]="Infinity";}
      const ref=runNativeTensor(model,input,{backend:"js",fuseAttention:false});
      for(const backend of native){
        const result=runNativeTensor(model,input,{backend,fuseAttention:true});
        assert.equal(result.metrics.fusedAttention,1);
        assert.deepEqual(result.outputs,ref.outputs,backend+" "+[m,n,d,p,offset]);
        assert.equal(result.metrics.hardware.dispatch[backend],2*m);
      }
    }
  }
});
test("native buffer boundary rejects wrong lengths and overlapping output",{skip:!native.length},()=>{
  const b=createTensorBackend(native[0]),a=new Float32Array(4),out=new Float32Array(4);
  assert.throws(()=>b.matmul(a,a,out,3,2,2),/invalid native matmul/);
  assert.throws(()=>b.matmul(a,a,a,2,2,2),/invalid native matmul/);
  assert.throws(()=>b.scores(a,a,out,4,1,2,1),/invalid native attention/);
});

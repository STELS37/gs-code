import test from "node:test";
import assert from "node:assert/strict";
import {compileNativeTensorMoE,routeNativeTensorMoE,runNativeTensorMoE} from "../src/native-tensor-moe.mjs";
import {tensorBackendCapabilities} from "../src/native-tensor-backend.mjs";
const f=Math.fround;
function mat(a,b,m,k,n){
  const y=new Float32Array(m*n);
  for(let i=0;i<m;i++)for(let j=0;j<n;j++)for(let t=0;t<k;t++)y[i*n+j]=f(y[i*n+j]+f(a[i*k+t]*b[t*n+j]));
  return y;
}
function independent(c,x,router,experts,shared){
  const {hiddenSize:h,expertCount:E,activeExperts:K,intermediateSize:d,sharedIntermediateSize:s}=c,m=x.length/h;
  const logits=mat(x,router,m,h,E),out=new Float32Array(m*h),ids=[],weights=[];
  function ff(input,p,width){
    const g=mat(input,p.gate,1,h,width),u=mat(input,p.up,1,h,width);
    const z=Float32Array.from(g,(v,i)=>f(f(v/f(1+f(Math.exp(-v))))*u[i]));
    return mat(z,p.down,1,width,h);
  }
  for(let i=0;i<m;i++){
    const probs=logits.slice(i*E,(i+1)*E),max=Math.max(...probs);
    let total=0;
    for(let j=0;j<E;j++){probs[j]=f(Math.exp(f(probs[j]-max)));total=f(total+probs[j]);}
    for(let j=0;j<E;j++)probs[j]=f(probs[j]/total);
    const order=Array.from({length:E},(_,j)=>j).sort((a,b)=>probs[b]-probs[a]||a-b).slice(0,K);
    let denom=0;for(const j of order)denom=f(denom+probs[j]);
    const input=x.subarray(i*h,(i+1)*h);
    for(const j of order){
      const w=c.normalize?f(probs[j]/denom):probs[j],result=ff(input,experts[j],d);
      ids.push(j);weights.push(w);
      for(let t=0;t<h;t++)out[i*h+t]=f(out[i*h+t]+f(w*result[t]));
    }
    if(s){
      const result=ff(input,shared,s),g=mat(input,shared.mix,1,h,1)[0],w=f(1/f(1+f(Math.exp(-g))));
      for(let t=0;t<h;t++)out[i*h+t]=f(out[i*h+t]+f(w*result[t]));
    }
  }
  return {out,ids,weights};
}
test("stable sparse routing normalizes selected probabilities and validates inputs",()=>{
  const m=compileNativeTensorMoE({hiddenSize:2,intermediateSize:2,expertCount:5,activeExperts:3});
  const p=new Float32Array([.2,.25,.25,.1,.2,.1,.15,.5,.15,.1]),r=routeNativeTensorMoE(m,p);
  assert.deepEqual([...r.ids],[1,2,0,2,1,3]);
  assert.equal(r.weights[0],f(f(.25)/f(f(f(.25)+f(.25))+f(.2))));
  assert.throws(()=>routeNativeTensorMoE(m,new Float32Array([0,0,0,0,0])),/weight sum/);
  assert.throws(()=>routeNativeTensorMoE(m,new Float32Array([0,.1,NaN,.2,.7])),/nonfinite/);
  assert.throws(()=>compileNativeTensorMoE({hiddenSize:2,intermediateSize:2,expertCount:1,activeExperts:2}),/configuration/);
});
test("grouped expert execution computes only demanded experts and preserves rank-ordered outputs",()=>{
  const model=compileNativeTensorMoE({hiddenSize:4,intermediateSize:7,expertCount:6,activeExperts:3,sharedIntermediateSize:5});
  const c=model.config,h=c.hiddenSize,E=c.expertCount,m=6;
  let seed=0x4571;
  const values=n=>Float32Array.from({length:n},()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return (seed/2**32-.5)*2;});
  const params=d=>({gate:values(h*d),up:values(h*d),down:values(d*h)});
  const experts=Array.from({length:E},()=>params(c.intermediateSize)),shared={...params(c.sharedIntermediateSize),mix:values(h)};
  const router=values(h*E),x=values(m*h);
  x.set(x.subarray(0,h),h);
  x.set(x.subarray(2*h,3*h),3*h);
  const reference=independent(c,x,router,experts,shared);
  for(const backend of tensorBackendCapabilities().supported)for(const groupTokens of [false,true]){
    const loaded=[],result=runNativeTensorMoE(model,x,{router,loadExpert(id){loaded.push(id);return experts[id];},loadShared:()=>shared},{backend,groupTokens});
    assert.deepEqual(result.data,reference.out,backend);
    assert.deepEqual([...result.routing.ids],reference.ids);
    assert.deepEqual([...result.routing.weights],reference.weights);
    assert.equal(loaded.length,new Set(reference.ids).size);
    assert.deepEqual(new Set(loaded),new Set(reference.ids));
    assert.equal(result.metrics.expertCalls,groupTokens?loaded.length:m*c.activeExperts);
    assert.equal(result.metrics.selectedExpertEvaluations,m*c.activeExperts);
    assert.equal(result.metrics.skippedExpertEvaluations,m*(E-c.activeExperts));
    assert.ok(result.metrics.peakPendingExpertOutputBytes<=result.metrics.expertOutputBytes);
  }
  const single=runNativeTensorMoE(model,x.subarray(0,h),{router,loadExpert:id=>experts[id],loadShared:()=>shared},{backend:"js"});
  assert.equal(single.metrics.peakPendingExpertOutputBytes,h*4);
  assert.deepEqual(single.data,reference.out.subarray(0,h));
  assert.throws(()=>runNativeTensorMoE(model,x,{router,loadExpert:id=>experts[id]}),/expert source/);
});

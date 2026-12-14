import test from "node:test";
import assert from "node:assert/strict";
import {compileNativeTensor,describeNativeTensor,runNativeTensor,compareNativeTensor} from "../src/native-tensor.mjs";
const f=Math.fround;
function source(m,n,d,dv,body="output y=causal_attention(q,k,v,s,o);"){
  return `input q:f32(${m},${d});input k:f32(${n},${d});input v:f32(${n},${dv});input s:f32();input o:f32();`+body;
}
function data(m,n,d,dv,offset){
  let seed=93871;const arr=n=>Array.from({length:n},()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return f((seed/2**32-.5)*4);});
  return {q:arr(m*d),k:arr(n*d),v:arr(n*dv),s:[f(1/Math.sqrt(d))],o:[offset]};
}
function oracle(a,m,n,d,dv){
  const out=[];
  for(let i=0;i<m;i++){
    const scores=Array.from({length:n},(_,j)=>j-i>a.o[0]?-Infinity:f(a.q.slice(i*d,(i+1)*d).reduce((sum,x,t)=>f(sum+f(x*a.k[j*d+t])),0)*a.s[0]));
    const max=Math.max(...scores),weights=scores.map(x=>f(Math.exp(f(x-max)))),total=weights.reduce((sum,x)=>f(sum+x),0);
    const probs=weights.map(x=>f(x/total));
    for(let j=0;j<dv;j++){const x=probs.reduce((sum,p,t)=>f(sum+f(p*a.v[t*dv+j])),0);out.push(Number.isNaN(x)?"NaN":Object.is(x,-0)?"-0":x);}
  }
  return out;
}
test("canonical shorthand is the expanded graph; causal streaming matches an independent ordered oracle",()=>{
  for(const [m,n,d,dv] of [[1,1,1,1],[3,7,5,2],[7,3,4,5],[9,13,9,3],[24,31,8,5]]){
    const model=source(m,n,d,dv),expanded=source(m,n,d,dv,"output y=matmul(softmax(causal_mask(mul(matmul(q,transpose(k)),s),o)),v);");
    assert.equal(compileNativeTensor(model).semanticHash,compileNativeTensor(expanded).semanticHash);
    for(const o of [-20,0,2,100]){
      const bindings=data(m,n,d,dv,o),report=compareNativeTensor(model,bindings,{fuseAttention:true});
      assert.equal(report.equal,true);assert.equal(report.candidate.fusedAttention,1);
      assert.deepEqual(runNativeTensor(model,bindings,{fuseAttention:true}).outputs.y.data,oracle(bindings,m,n,d,dv));
      for(const candidate of [report.baseline,report.candidate]){
        assert.equal(candidate.estimated.peakLiveBytes,candidate.peakLiveBytes);
        assert.equal(candidate.estimated.allocatedBytes,candidate.allocatedBytes);
      }
    }
  }
});
test("auto selection avoids peak-memory regressions and selects streaming for larger contexts",()=>{
  for(const [m,n,d,dv] of [[2,3,4,2],[96,128,8,4]]){
    const model=source(m,n,d,dv),bindings=data(m,n,d,dv,0);
    const baseline=runNativeTensor(model,bindings,{fuseAttention:false}),candidate=runNativeTensor(model,bindings);
    assert.deepEqual(candidate.outputs,baseline.outputs);
    assert.ok(candidate.metrics.peakLiveBytes<=baseline.metrics.peakLiveBytes);
    assert.ok(candidate.metrics.allocatedBytes<=baseline.metrics.allocatedBytes);
    if(m===96){
      assert.equal(candidate.metrics.fusedAttention,1);
      assert.ok(candidate.metrics.peakLiveBytes*4<baseline.metrics.peakLiveBytes);
      assert.ok(candidate.metrics.matmulScalarProducts<baseline.metrics.matmulScalarProducts);
    }
    assert.equal(describeNativeTensor(model).execution.estimated.peakLiveBytes,candidate.metrics.peakLiveBytes);
    assert.deepEqual(runNativeTensor(model,bindings),candidate);
  }
});
test("shared probabilities remain materialized, demand for attention alone may fuse",()=>{
  const m=12,n=24,d=3,dv=2,model=source(m,n,d,dv,"let p=softmax(causal_mask(mul(matmul(q,transpose(k)),s),o));output y=matmul(p,v);output probabilities=p;"),bindings=data(m,n,d,dv,5);
  assert.equal(runNativeTensor(model,bindings,{fuseAttention:true}).metrics.fusedAttention,0);
  const report=compareNativeTensor(model,bindings,{outputs:["y"],fuseAttention:true});
  assert.equal(report.equal,true);assert.equal(report.candidate.fusedAttention,1);
});
test("RMSNorm has explicit f32 primitive rounding and checked scalar contracts",()=>{
  const model="input x:f32(2,2);input w:f32(2);input eps:f32();output y=rmsnorm(x,w,eps);",x=[3,4,-3,-4],w=[2,1],eps=[1e-5];
  const denom=f(Math.sqrt(f(f(25/2)+f(eps[0]))));
  assert.deepEqual(runNativeTensor(model,{x,w,eps}).outputs.y.data,x.map((v,i)=>f(f(v/denom)*w[i%2])));
  assert.throws(()=>runNativeTensor(model,{x,w,eps:[0]}),/epsilon/);
  assert.throws(()=>compileNativeTensor("input x:f32(2,2);input w:f32(3);input eps:f32();output y=rmsnorm(x,w,eps);"),/weight vector/);
  const a=source(2,2,2,2),bindings=data(2,2,2,2,0);
  assert.throws(()=>runNativeTensor(a,{...bindings,o:[.5]}),/offset/);
  assert.throws(()=>runNativeTensor(a,{...bindings,o:[.5]},{fuseAttention:true}),/offset/);
});
test("nonfinite values and signed zero are not changed by fusion",()=>{
  const model=source(2,3,2,2),bindings={q:[1,0,"Infinity","-0"],k:[1,1,0,0,"NaN",1],v:[1,2,3,4,"Infinity","-0"],s:[.5],o:[0]};
  for(const o of [0,2,-5])assert.equal(compareNativeTensor(model,{...bindings,o:[o]},{fuseAttention:true}).equal,true);
});

import test from "node:test";
import assert from "node:assert/strict";
import {compileNativeTensor,compareNativeTensor,runNativeTensor} from "../src/native-tensor.mjs";
const f=Math.fround;
function oracle(q,k,v,m,n,d,p,scale,offset){
  const out=[];
  for(let i=0;i<m;i++){
    const scores=[];
    for(let j=0;j<n;j++){
      let dot=0;
      for(let t=0;t<d;t++)dot=f(dot+f(q[i*d+t]*k[j*d+t]));
      scores.push(j-i>offset?-Infinity:f(dot*scale));
    }
    const maximum=Math.max(...scores);
    const exps=scores.map(x=>f(Math.exp(f(x-maximum))));
    let total=0;for(const e of exps)total=f(total+e);
    const weights=exps.map(x=>f(x/total));
    for(let j=0;j<p;j++){
      let sum=0;
      for(let t=0;t<n;t++)sum=f(sum+f(weights[t]*v[t*p+j]));
      out.push(Number.isNaN(sum)?"NaN":Object.is(sum,-0)?"-0":sum);
    }
  }
  return out;
}
test("fused causal attention against independent scalar oracle across unequal dimensions and offsets",()=>{
  let seed=1329;
  const values=n=>Array.from({length:n},()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return f((seed/4294967296-.5)*6);});
  for(const [m,n,d,p] of [[1,1,1,1],[2,5,3,4],[5,2,4,3],[7,9,5,2],[16,32,8,6]]){
    const source=`input q:f32(${m},${d});input k:f32(${n},${d});input v:f32(${n},${p});input scale:f32();input offset:f32();output y=causal_attention(q,k,v,scale,offset);`;
    const model=compileNativeTensor(source);
    for(const offset of [-n-1,-1,0,1,n+1]){
      const q=values(m*d),k=values(n*d),v=values(n*p),scale=f(1/Math.sqrt(d));
      const input={q,k,v,scale:[scale],offset:[offset]};
      const result=runNativeTensor(model,input,{fuseAttention:true}),compare=compareNativeTensor(model,input,{fuseAttention:true});
      assert.equal(compare.equal,true);
      assert.equal(result.metrics.fusedAttention,1);
      assert.deepEqual(result.outputs.y.data,oracle(q,k,v,m,n,d,p,scale,offset));
    }
  }
});
test("fusion preserves exported intermediates and exact demand",()=>{
  const source="input q:f32(2,2);input k:f32(2,2);input v:f32(2,2);input s:f32();let a=softmax(mul(matmul(q,transpose(k)),s));output weights=a;output y=matmul(a,v);";
  const input={q:[1,2,3,4],k:[2,1,3,4],v:[1,2,3,4],s:[.5]};
  const result=runNativeTensor(source,input,{fuseAttention:true}),only=runNativeTensor(source,input,{outputs:["y"],fuseAttention:true});
  assert.equal(result.metrics.fusedAttention,0);
  assert.equal(only.metrics.fusedAttention,1);
  assert.deepEqual(only.outputs.y,result.outputs.y);
});
test("attention retains floating-point exceptional values and input aliases",()=>{
  const source="input x:f32(2,2);input s:f32();input o:f32();output y=causal_attention(x,x,x,s,o);";
  for(const x of [[1,2,3,4],["NaN",2,3,4],["Infinity",2,-3,4],["-0",0,-1,1]]){
    const result=compareNativeTensor(source,{x,s:[.5],o:[0]},{fuseAttention:true});
    assert.equal(result.equal,true);
    assert.equal(result.candidate.fusedAttention,1);
  }
});

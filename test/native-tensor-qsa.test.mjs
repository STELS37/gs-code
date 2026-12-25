import test from "node:test";
import assert from "node:assert/strict";
import {compileNativeTensorQSA,createNativeTensorQSASession,describeNativeTensorQSASessions,stepNativeTensorQSABatch} from "../src/native-tensor-qwen4.mjs";
import {createNativeTensorKVCache,nativeTensorKVCapabilities} from "../src/native-tensor-qwen4.mjs";
import {tensorBackendCapabilities} from "../src/native-tensor-qwen4.mjs";
const f=Math.fround;
let seed=0x7f6120;
const values=n=>Float32Array.from({length:n},()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return (seed/2**32-.5)*2;});
const params=model=>Object.fromEntries(Object.entries(model.parameterShapes).map(([k,s])=>[k,values(s.reduce((a,b)=>a*b,1))]));
function project(x,w,n){
  const k=x.length,y=new Float32Array(n);
  for(let j=0;j<n;j++)for(let i=0;i<k;i++)y[j]=f(y[j]+f(x[i]*w[i*n+j]));return y;
}
function normalizeRotate(x,w,c,pos){
  let sum=0;for(const v of x)sum=f(sum+f(v*v));
  const den=f(Math.sqrt(f(f(sum/x.length)+c.epsilon)));
  const out=x.map((v,i)=>f(f(v/den)*w[i]));
  let angle=f(pos);const factor=f(c.ropeTheta**(-2/c.rotaryWidth)),half=c.rotaryWidth/2;
  for(let j=0;j<half;j++){
    const a=out[j],b=out[j+half],cs=f(Math.cos(angle)),sn=f(Math.sin(angle));
    out[j]=f(f(a*cs)-f(b*sn));out[j+half]=f(f(b*cs)+f(a*sn));angle=f(angle*factor);
  }
  return out;
}
function dot(a,b){let s=0;for(let j=0;j<a.length;j++)s=f(s+f(a[j]*b[j]));return s;}
function oracle(model,x,p){
  const c=model.config,m=x.length/c.hiddenSize,d=c.headWidth,D=c.indexWidth,
    raw=[],pool=[],keys=[],values=[],all=[],selection=[];
  for(let i=0;i<m;i++){
    const input=x.subarray(i*c.hiddenSize,(i+1)*c.hiddenSize),
      qg=project(input,p.qGate,2*c.qWidth),k=project(input,p.k,c.kWidth),
      v=project(input,p.v,c.vWidth),iq=project(input,p.indexQ,c.iqWidth),rk=project(input,p.indexK,D);
    raw.push(rk);values.push(v);
    for(let h=0;h<c.kvHeads;h++)k.set(normalizeRotate(k.subarray(h*d,(h+1)*d),p.kNorm,c,i),h*d);
    keys.push(k);
    if((i+1)%c.compressionRatio===0){
      const start=i+1-c.compressionRatio,avg=new Float32Array(D);
      for(let j=0;j<D;j++){
        let s=raw[start][j];for(let t=start+1;t<=i;t++)s=f(s+raw[t][j]);avg[j]=f(s*f(1/c.compressionRatio));
      }
      pool.push(normalizeRotate(avg,p.indexKNorm,c,start));
    }
    const tail=(i+1)%c.compressionRatio,context=new Float32Array(c.qWidth);
    let active=Array.from({length:i+1},(_,j)=>j);
    if(active.length>c.budget){
      const queries=Array.from({length:c.indexHeads},(_,h)=>normalizeRotate(iq.subarray(h*D,(h+1)*D),p.indexQNorm,c,i));
      const scored=active.map(j=>{
        const id=Math.floor(j/c.compressionRatio);
        let score=0;if(id<pool.length)for(const q of queries)score=f(score+f(Math.max(0,dot(q,pool[id]))*f(1/f(Math.sqrt(D)))));
        return {j,score,tail:id===pool.length};
      });
      active=scored.sort((a,b)=>Number(b.tail)-Number(a.tail)||b.score-a.score||a.j-b.j).slice(0,c.topK+tail).map(z=>z.j).sort((a,b)=>a-b);
    }
    selection.push(active);
    for(let h=0;h<c.queryHeads;h++){
      const q=normalizeRotate(qg.subarray(2*h*d,2*h*d+d),p.qNorm,c,i),g=qg.subarray(2*h*d+d,2*(h+1)*d),
        kh=Math.floor(h/(c.queryHeads/c.kvHeads)),scores=active.map(t=>f(dot(q,keys[t].subarray(kh*d,(kh+1)*d))*c.scale));
      const max=Math.max(...scores);let sum=0;
      for(let j=0;j<scores.length;j++){scores[j]=f(Math.exp(f(scores[j]-max)));sum=f(sum+scores[j]);}
      for(let j=0;j<scores.length;j++)scores[j]=f(scores[j]/sum);
      for(let j=0;j<d;j++){
        let y=0;for(let t=0;t<active.length;t++)y=f(y+f(scores[t]*values[active[t]][kh*d+j]));
        context[h*d+j]=f(y*f(1/f(1+f(Math.exp(-g[j])))));
      }
    }
    all.push(...project(context,p.out,c.hiddenSize));
  }
  return {data:Float32Array.from(all),selection,pool:Float32Array.from(pool.flatMap(row=>[...row]))};
}
const expand=ranges=>ranges.flatMap(([start,end])=>Array.from({length:end-start},(_,i)=>start+i));
test("selected paged attention equals a dense gather oracle without context copies",()=>{
  const config={kvHeads:2,keyWidth:7,valueWidth:5,pageTokens:3},Q=4,n=11,c=createNativeTensorKVCache(config),
    k=values(n*14),v=values(n*10),q=values(2*Q*7),selection=[[[0,2],[4,7],[9,10]],[[2,5],[7,11]]];
  c.append(k,v);
  const ref=new Float32Array(2*Q*5);
  for(let i=0;i<2;i++){
    const oracle=createNativeTensorKVCache(config),ids=expand(selection[i]);
    oracle.append(Float32Array.from(ids.flatMap(j=>[...k.subarray(j*14,(j+1)*14)])),Float32Array.from(ids.flatMap(j=>[...v.subarray(j*10,(j+1)*10)])));
    ref.set(oracle.attend(q.subarray(i*Q*7,(i+1)*Q*7),{queryHeads:Q,causal:false,maskMode:"prefix",backend:"js"}).data,i*Q*5);
  }
  for(const backend of nativeTensorKVCapabilities().backends){
    const a=c.attend(q,{queryHeads:Q,selection,maskMode:"prefix",backend});
    assert.deepEqual(a.data,ref);assert.equal(a.metrics.selectedTokens,13);assert.equal(a.metrics.denseContextMaterializedBytes,0);
    assert.equal(a.metrics.scratchBytes,7*4);
  }
  assert.throws(()=>c.attend(q,{queryHeads:Q,selection,maskMode:"dense"}),/prefix/);
  assert.throws(()=>c.attend(q,{queryHeads:Q,selection:[[[0,11]],[[0,11]]],maskMode:"prefix"}),/noncausal/);
  assert.throws(()=>c.attend(q,{queryHeads:Q,selection:[[[0,3],[2,5]],[[0,3]]],maskMode:"prefix"}),/selected range/);
  const state=c.exportState();assert.deepEqual(state.keys,k);assert.deepEqual(state.values,v);
  state.keys.fill(0);assert.deepEqual(c.exportState().keys,k);
});
test("QSA exact original-style pooled block score, gated GQA, boundary tail, branch and batch parity",()=>{
  for(const pageTokens of [1,3,8]){
    const model=compileNativeTensorQSA({hiddenSize:5,queryHeads:4,kvHeads:2,headWidth:6,indexHeads:2,indexWidth:4,
      compressionRatio:4,topK:4,rotaryWidth:4,pageTokens}),c=model.config,p=params(model),x=values(21*c.hiddenSize),ref=oracle(model,x,p);
    for(const backend of tensorBackendCapabilities().supported){
      const a=createNativeTensorQSASession(model),b=createNativeTensorQSASession(model),r=a.step(x,p,{backend});
      assert.deepEqual(r.data,ref.data,backend);assert.deepEqual(r.selection.map(expand),ref.selection,backend);
      assert.deepEqual(a.exportState().index.pooled,ref.pool);
      assert.equal(r.metrics.rawIndexHistoryRetainedBytes,0);
      assert.equal(r.metrics.attendedTokens,ref.selection.reduce((n,v)=>n+v.length,0));
      const split=new Float32Array(x.length);
      for(let i=0;i<21;i++)split.set(b.step(x.subarray(i*c.hiddenSize,(i+1)*c.hiddenSize),p,{backend}).data,i*c.hiddenSize);
      assert.deepEqual(split,r.data);assert.deepEqual(b.exportState().kv.keys,a.exportState().kv.keys);assert.deepEqual(b.exportState().index.pooled,ref.pool);
      const checkpoint=b.fork(),snapshot=checkpoint.exportState(),before=describeNativeTensorQSASessions([b,checkpoint]);
      assert.equal(before.kv.sharedSavingsBytes,b.describe().kv.reservedBytes);
      const next=values(c.hiddenSize),t=b.step(next,p,{backend});assert.deepEqual(checkpoint.exportState(),snapshot);
      b.restore(checkpoint);assert.deepEqual(b.step(next,p,{backend}).data,t.data);
      const save=b.exportState();assert.throws(()=>b.step(new Float32Array(c.hiddenSize).fill(NaN),p),/nonfinite/);
      assert.deepEqual(b.exportState(),save);
    }
  }
});
test("QSA model budget of 2051 cells crosses the actual production threshold",()=>{
  const model=compileNativeTensorQSA({hiddenSize:2,queryHeads:2,kvHeads:1,headWidth:2,indexHeads:1,indexWidth:2,
    compressionRatio:4,topK:2048,rotaryWidth:2,pageTokens:64}),c=model.config,p=params(model),s=createNativeTensorQSASession(model);
  // The short path still populates index state, but never scores blocks.
  const a=s.step(values(2051*c.hiddenSize),p,{backend:"js"});
  assert.equal(a.metrics.scoredBlocks,0);assert.equal(a.metrics.indexQueryProjection,false);
  const b=s.step(values(4*c.hiddenSize),p,{backend:"js"});
  for(let i=0;i<4;i++){
    const chosen=expand(b.selection[i]),n=2052+i,tail=n%4;
    assert.equal(chosen.length,2048+tail);assert.ok(chosen.every(t=>t<n));
    if(tail)assert.deepEqual(chosen.slice(-tail),Array.from({length:tail},(_,j)=>n-tail+j));
  }
  assert.equal(b.metrics.skippedTokens,16);assert.ok(b.metrics.scoredBlocks>0);
  assert.equal(s.describe().index.blocks,513);assert.equal(s.describe().index.tailTokens,3);
  assert.ok(s.describe().index.pooledBytes<s.describe().index.originalRawBytes/3);
});

test("QSA batch shares projections but preserves independent causal positions and index demand",()=>{
  const model=compileNativeTensorQSA({hiddenSize:5,queryHeads:4,kvHeads:2,headWidth:6,indexHeads:2,indexWidth:4,
    compressionRatio:4,topK:4,rotaryWidth:4,pageTokens:3}),c=model.config,p=params(model),prefix=values(8*c.hiddenSize);
  for(const backend of tensorBackendCapabilities().supported){
    const one=createNativeTensorQSASession(model),two=createNativeTensorQSASession(model);
    two.step(prefix,p,{backend});
    const a=one.fork(),b=two.fork(),x=values(2*c.hiddenSize),y=values(3*c.hiddenSize);
    const expected=[a.step(x,p,{backend}),b.step(y,p,{backend})],
      got=stepNativeTensorQSABatch([{session:one,hidden:x},{session:two,hidden:y}],p,{backend});
    assert.equal(got.metrics.requests,2);assert.equal(got.metrics.tokens,5);assert.equal(got.metrics.indexQueryRows,3);
    for(let i=0;i<2;i++){
      assert.deepEqual(got.results[i].data,expected[i].data);
      assert.deepEqual(got.results[i].selection,expected[i].selection);
    }
    // Different fork orders may allocate a different number of physical pages.
    const payload=s=>{const r=s.exportState();return {length:r.length,parameterIdentity:r.parameterIdentity,index:r.index,
      keys:r.kv.keys,values:r.kv.values};};
    assert.deepEqual(payload(one),payload(a));assert.deepEqual(payload(two),payload(b));
    const snapshots=[one.exportState(),two.exportState()];
    assert.throws(()=>stepNativeTensorQSABatch([{session:one,hidden:x},{session:two,hidden:y,expectedRevision:0}],p,{backend}),/stale revision/);
    assert.throws(()=>stepNativeTensorQSABatch([{session:one,hidden:x},{session:one,hidden:y}],p,{backend}),/duplicate/);
    assert.throws(()=>stepNativeTensorQSABatch([{session:one,hidden:x},{session:two,hidden:y.map(()=>NaN)}],p,{backend}),/nonfinite/);
    assert.deepEqual([one.exportState(),two.exportState()],snapshots);
  }
});

test("QSA causal forest preserves sparse causal selection and exact branch state",()=>{
  const model=compileNativeTensorQSA({hiddenSize:5,queryHeads:4,kvHeads:2,headWidth:6,indexHeads:2,indexWidth:4,
    compressionRatio:4,topK:4,rotaryWidth:4,pageTokens:3}),c=model.config,p=params(model);
  for(const backend of tensorBackendCapabilities().supported){
    const seed=createNativeTensorQSASession(model);seed.step(values(5*c.hiddenSize),p,{backend});
    const prefix=values(3*c.hiddenSize),left=values(2*c.hiddenSize),right=values(4*c.hiddenSize),
      ref=seed.fork(),a=seed.fork(),b=seed.fork(),d=seed.fork(),first=ref.step(prefix,p,{backend}),
      ra=ref.fork(),rb=ref.fork(),expected=[first,ra.step(left,p,{backend}),rb.step(right,p,{backend})],
      batch=stepNativeTensorQSABatch([{session:a,hidden:prefix},{session:b,hidden:left,parent:0},{session:d,hidden:right,parent:0}],p,{backend});
    assert.equal(batch.metrics.tokens,9);
    const payload=s=>{const r=s.exportState();return {length:r.length,parameterIdentity:r.parameterIdentity,index:r.index,keys:r.kv.keys,values:r.kv.values};};
    for(const [i,s] of [a,b,d].entries()){
      assert.deepEqual(batch.results[i].data,expected[i].data);
      assert.deepEqual(batch.results[i].selection,expected[i].selection);
      assert.deepEqual(payload(s),payload([ref,ra,rb][i]));
    }
    const snapshots=[a,b,d].map(s=>s.exportState());
    assert.throws(()=>stepNativeTensorQSABatch([{session:a,hidden:left,parent:1},{session:b,hidden:right}],p,{backend}),/invalid QSA parent/);
    assert.throws(()=>stepNativeTensorQSABatch([{session:a,hidden:left},{session:b,hidden:right,parent:0}],p,{backend}),/incompatible QSA parent state/);
    assert.deepEqual([a,b,d].map(s=>s.exportState()),snapshots);
  }
});

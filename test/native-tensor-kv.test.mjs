import test from "node:test";
import assert from "node:assert/strict";
import {runNativeTensor} from "../src/native-tensor.mjs";
import {createNativeTensorKVCache,describeNativeTensorKVCaches,serializeNativeTensorKVResult,nativeTensorKVCapabilities,equalNativeTensorKVStates} from "../src/native-tensor-qwen4.mjs";
let seed=0x61788;
const values=n=>Array.from({length:n},()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return Math.fround((seed/2**32-.5)*4);});
const dims=(...d)=>"("+d.join(",")+")";
function denseOracle(config,k,v,q,{queryHeads=config.kvHeads,causal=true,offset,scale=Math.fround(1/Math.sqrt(config.keyWidth))}={}){
  const {kvHeads:H,keyWidth:d,valueWidth:dv=d}=config,m=q.length/(queryHeads*d),n=k.length/(H*d);
  const head=(data,h,tokens,heads,width)=>Array.from({length:tokens*width},(_,i)=>data[(Math.floor(i/width)*heads+h)*width+i%width]);
  const result=Array(m*queryHeads*dv);
  const source="input q:f32"+dims(m,d)+";input k:f32"+dims(n,d)+";input v:f32"+dims(n,dv)+";input s:f32();"+(causal?"input o:f32();output y=causal_attention(q,k,v,s,o);":"output y=attention(q,k,v,s);");
  for(let h=0;h<queryHeads;h++){
    const kh=Math.floor(h/(queryHeads/H)),args={q:head(q,h,m,queryHeads,d),k:head(k,kh,n,H,d),v:head(v,kh,n,H,dv),s:[scale],...(causal?{o:[offset??n-m]}:{})};
    const y=runNativeTensor(source,args,{backend:"js",reuseBuffers:false,fuseAttention:false}).outputs.y.data;
    for(let i=0;i<m;i++)for(let j=0;j<dv;j++)result[(i*queryHeads+h)*dv+j]=y[i*dv+j];
  }
  return result;
}
test("paged attention matches the canonical materialized graph across page sizes, GQA, offsets and backends",()=>{
  for(const config of [
    {kvHeads:1,keyWidth:3,valueWidth:5,pageTokens:1},
    {kvHeads:2,keyWidth:7,valueWidth:9,pageTokens:3},
    {kvHeads:2,keyWidth:17,valueWidth:19,pageTokens:4},
    {kvHeads:1,keyWidth:16,valueWidth:17,pageTokens:8}
  ]){
    const H=config.kvHeads,d=config.keyWidth,dv=config.valueWidth,n=11,m=3,Q=H*2;
    const k=values(n*H*d),v=values(n*H*dv),q=values(m*Q*d);
    const cache=createNativeTensorKVCache(config);
    cache.append(k.slice(0,5*H*d),v.slice(0,5*H*dv));
    cache.append(k.slice(5*H*d),v.slice(5*H*dv));
    assert.equal(cache.describe().length,n);
    for(const options of [{queryHeads:Q},{queryHeads:Q,offset:-20},{queryHeads:Q,offset:1},{queryHeads:Q,causal:false}]){
      const expected=denseOracle(config,k,v,q,options);
      for(const backend of nativeTensorKVCapabilities().backends){
        const result=serializeNativeTensorKVResult(cache.attend(q,{...options,backend}));
        assert.deepEqual(result.data,expected,backend+" "+JSON.stringify({config,options}));
        assert.equal(result.metrics.denseContextMaterializedBytes,0);
        assert.equal(result.metrics.scratchBytes,n*4);
        assert.deepEqual(result.shape,[m,Q,dv]);
      }
    }
  }
});
test("shared immutable prefix, copy-on-write divergent tail, truncate and stale revisions",()=>{
  const c={kvHeads:1,keyWidth:2,valueWidth:3,pageTokens:4},cache=createNativeTensorKVCache(c);
  const k=values(14),v=values(21),q=values(2);
  cache.append(k,v);
  const saved=cache.describe(),branch=cache.fork({expectedRevision:saved.revision});
  assert.equal(describeNativeTensorKVCaches([cache,branch]).uniquePages,2);
  const a=values(2),b=values(3),x=values(2),y=values(3);
  cache.append(a,b);
  assert.equal(cache.describe().copiedPrefixBytes,0);
  assert.equal(branch.describe().length,7);
  assert.deepEqual(serializeNativeTensorKVResult(branch.attend(q)).data,denseOracle(c,k,v,q));
  branch.append(x,y);
  assert.equal(branch.describe().copiedPrefixBytes,3*20);
  assert.equal(describeNativeTensorKVCaches([cache,branch]).uniquePages,3);
  assert.deepEqual(serializeNativeTensorKVResult(cache.attend(q)).data,denseOracle(c,[...k,...a],[...v,...b],q));
  assert.deepEqual(serializeNativeTensorKVResult(branch.attend(q)).data,denseOracle(c,[...k,...x],[...v,...y],q));
  assert.throws(()=>cache.append(a,b,{expectedRevision:saved.revision}),/stale revision/);
  cache.truncate(5);cache.append(x,y);
  assert.deepEqual(serializeNativeTensorKVResult(cache.attend(q)).data,denseOracle(c,[...k.slice(0,10),...x],[...v.slice(0,15),...y],q));
  assert.equal(branch.describe().length,8);
});
test("transactional append and step preserve visible history on failure",()=>{
  const c={kvHeads:1,keyWidth:2,pageTokens:4},cache=createNativeTensorKVCache(c);
  cache.append([1,2],[3,4]);
  const before=cache.describe(),branch=cache.fork(),q=[1,1];
  assert.throws(()=>cache.append([1,2],[3]),/length/);
  assert.throws(()=>cache.append([1,"invalid"],[3,4]),/elements/);
  assert.throws(()=>cache.step([3,4],[5,6],[1,2,3]),/query length/);
  assert.deepEqual(cache.describe(),before);
  assert.deepEqual(serializeNativeTensorKVResult(branch.attend(q)).data,[3,4]);
  const result=cache.step([3,4],[5,6],q,{expectedRevision:before.revision});
  assert.equal(result.cache.revision,before.revision+1);
  assert.deepEqual(serializeNativeTensorKVResult(result.attention).data,denseOracle(c,[1,2,3,4],[3,4,5,6],q));
  assert.throws(()=>cache.attend(q,{queryHeads:0}),/heads/);
  assert.throws(()=>cache.truncate(100),/length/);
  assert.throws(()=>createNativeTensorKVCache({kvHeads:0,keyWidth:2}),/dimensions/);
});
test("nonfinite values, all-masked rows, signed zero and caller ownership match dense semantics",()=>{
  const c={kvHeads:1,keyWidth:2,valueWidth:2,pageTokens:2},cache=createNativeTensorKVCache(c);
  const k=[1,0,"NaN",1,"Infinity","-0",1,1],v=[1,2,3,4,"Infinity","-0",7,8],q=["-0",1];
  cache.append(k,v);
  for(const options of [{offset:0},{offset:-100},{causal:false},{offset:2,scale:"Infinity"}]){
    const actual=serializeNativeTensorKVResult(cache.attend(q,{...options,backend:"js"}));
    assert.deepEqual(actual.data,denseOracle(c,k,v,q,options));
  }
  const a=new Float32Array([1,2]),b=new Float32Array([3,4]),other=createNativeTensorKVCache(c);
  other.append(a,b);a.fill(5);b.fill(7);
  assert.deepEqual(serializeNativeTensorKVResult(other.attend([1,2])).data,[3,4]);
});
test("full pages are shared across many speculative branches without copying history",()=>{
  const c={kvHeads:2,keyWidth:8,valueWidth:8,pageTokens:4},root=createNativeTensorKVCache(c);
  root.append(values(32*16),values(32*16));
  const branches=Array.from({length:8},()=>root.fork());
  for(const branch of branches)branch.append(values(16),values(16));
  const report=describeNativeTensorKVCaches([root,...branches]);
  assert.equal(report.uniquePages,16);
  assert.equal(report.reservedBytes,16*4*128);
  assert.equal(report.sharedSavingsBytes,8*8*4*128);
  assert.ok(branches.every(b=>b.describe().copiedPrefixBytes===0));
});

test("physical state equality compares visible page bits, not tail capacity or append counters",()=>{
  const config={kvHeads:2,keyWidth:2,valueWidth:3,pageTokens:4,scope:"exact"},
    a=createNativeTensorKVCache(config),b=createNativeTensorKVCache(config),
    keys=Float32Array.from([1,-0,2,3,4,5,6,7]),values=Float32Array.from({length:12},(_,i)=>i/8);
  a.append(keys,values);b.append(keys.subarray(0,4),values.subarray(0,6));b.append(keys.subarray(4),values.subarray(6));
  assert.equal(equalNativeTensorKVStates(a,b),true);
  const branch=a.fork();branch.append([20,21,22,23],[1,2,3,4,5,6]);
  assert.equal(equalNativeTensorKVStates(a,b),true);
  assert.equal(equalNativeTensorKVStates(a,branch),false);
  const sameBranch=b.fork();sameBranch.append([20,21,22,23],[1,2,3,4,5,6]);
  assert.equal(equalNativeTensorKVStates(branch,sameBranch),true);
  sameBranch.truncate(2);sameBranch.append([20,21,22,24],[1,2,3,4,5,6]);
  assert.equal(equalNativeTensorKVStates(branch,sameBranch),false);
  const different=createNativeTensorKVCache(config),plus=keys.slice();plus[1]=0;
  different.append(plus,values);
  assert.equal(equalNativeTensorKVStates(a,different),false);
  const foreign=createNativeTensorKVCache({...config,scope:"other"});foreign.append(keys,values);
  assert.equal(equalNativeTensorKVStates(a,foreign),false);
});

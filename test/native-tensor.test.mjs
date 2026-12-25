import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {compileNativeTensor,describeNativeTensor,runNativeTensor} from "../src/native-tensor.mjs";
const f=Math.fround,source=readFileSync(new URL("../examples/native-tensor.gs",import.meta.url),"utf8");
const run=(s,i,options)=>runNativeTensor(s,i,options).outputs;
function referenceMatmul(a,b,m,k,n){
  const result=[];
  for(let i=0;i<m;i++)for(let j=0;j<n;j++){
    let sum=0;for(let t=0;t<k;t++)sum=f(sum+f(f(a[i*k+t])*f(b[t*n+j])));
    result.push(sum);
  }
  return result;
}
function referenceSoftmax(row){
  const max=Math.max(...row),exps=row.map(x=>f(Math.exp(f(x-max))));
  const sum=exps.reduce((n,x)=>f(n+x),0);
  return exps.map(x=>f(x/sum));
}
test("native tensor attention agrees with independent row-major scalar oracle",()=>{
  let state=93871;
  function data(n){return Array.from({length:n},()=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return f((state/4294967296-.5)*4);});}
  for(let sample=0;sample<40;sample++){
    const q=data(32),k=data(32),v=data(32),scale=f(1/Math.sqrt(8));
    const kt=Array.from({length:32},(_,i)=>k[(i%4)*8+Math.floor(i/4)]);
    const scores=referenceMatmul(q,kt,4,8,4).map(x=>f(x*scale)),weights=[];
    for(let i=0;i<4;i++)weights.push(...referenceSoftmax(scores.slice(i*4,i*4+4)));
    const expected=referenceMatmul(weights,v,4,4,8);
    const values={q,k,v,scale:[scale]};
    const a=runNativeTensor(source,values),b=runNativeTensor(source,values,{reuseBuffers:false});
    assert.deepEqual(a.outputs,b.outputs);
    assert.deepEqual(a.outputs.weights.data,weights);
    assert.deepEqual(a.outputs.attention.data,expected);
    assert.equal(a.metrics.operations.softmax,1);
    assert.equal(a.metrics.operations.matmul,2);
    assert.equal(a.metrics.matmulScalarProducts,256);
    assert.ok(a.metrics.allocatedBytes<b.metrics.allocatedBytes);
    assert.ok(a.metrics.peakLiveBytes<=b.metrics.peakLiveBytes);
    assert.ok(a.metrics.inPlaceReuses>=1);
  }
});
test("aliases and independent identical expressions share one canonical operation",()=>{
  const a="input x:f32(2,2); input y:f32(2,2); let h=matmul(x,y); output a=h; output b=matmul(x,y);";
  const b="input y:f32(2,2); input x:f32(2,2); output b=matmul(x,y); output a=matmul(x,y);";
  assert.equal(compileNativeTensor(a).semanticHash,compileNativeTensor(b).semanticHash);
  const result=runNativeTensor(a,{x:[1,2,3,4],y:[2,1,3,2]});
  assert.equal(result.metrics.operations.matmul,1);
  assert.deepEqual(result.outputs.a.data,[8,5,18,11]);
  assert.deepEqual(result.outputs.a,result.outputs.b);
  assert.notEqual(compileNativeTensor(a).semanticHash,compileNativeTensor(a.replace("matmul(x,y); output a","matmul(y,x); output a")).semanticHash);
});
test("broadcast and last-use transfer preserve multi-use, exported and caller-owned values",()=>{
  const s="input x:f32(2,3); input y:f32(3); input z:f32(); let h=add(x,y); output orig=h; output result=relu(mul(add(h,h),z)); output sums=sum(h);";
  const x=new Float32Array([-3,2,4,1,-7,3]),y=[1,2,3],z=[2],saved=[...x];
  const result=runNativeTensor(s,{x,y,z}),baseline=runNativeTensor(s,{x,y,z},{reuseBuffers:false});
  assert.deepEqual(result.outputs,baseline.outputs);
  assert.deepEqual(result.outputs.orig.data,[-2,4,7,2,-5,6]);
  assert.deepEqual(result.outputs.result.data,[0,16,28,8,0,24]);
  assert.deepEqual(result.outputs.sums.data,[9,3]);
  assert.deepEqual([...x],saved);
  assert.deepEqual(runNativeTensor("input a:f32(2,1,2); input b:f32(1,3,1); output y=add(a,b);",{a:[1,2,3,4],b:[10,20,30]}).outputs.y.data,[11,12,21,22,31,32,13,14,23,24,33,34]);
});
test("demand execution avoids unrelated input and computation",()=>{
  const result=runNativeTensor(source,{q:new Array(32).fill(0),k:new Array(32).fill(0),scale:[.5]},{outputs:["weights"]});
  assert.deepEqual(Object.keys(result.outputs),["weights"]);
  assert.equal(result.metrics.operations.matmul,1);
  assert.deepEqual(result.outputs.weights.data,new Array(16).fill(.25));
});
test("f32 ordered reductions and exceptional values are explicit",()=>{
  assert.deepEqual(run("input a:f32(3); output s=sum(a);",{a:[16777216,1,-16777216]}).s.data,[0]);
  assert.deepEqual(run("input a:f32(4); input b:f32(); output m=mul(a,b);",{a:["-0","Infinity","-Infinity","NaN"],b:[0]}).m.data,["-0","NaN","NaN","NaN"]);
  assert.deepEqual(run("input a:f32(2); output r=relu(a);",{a:["-0","NaN"]}).r.data,[0,"NaN"]);
  assert.deepEqual(run("input a:f32(2); output p=softmax(a);",{a:["Infinity",1]}).p.data,["NaN","NaN"]);
});
test("shape inference and input contract fail closed",()=>{
  for(const s of [
    "input a:f32(0); output x=a;",
    "input a:f32(2,3); input b:f32(2,3); output x=matmul(a,b);",
    "input a:f32(2); input b:f32(3); output x=add(a,b);",
    "input a:f32(); output x=softmax(a);",
    "input a:f32(2); output x=bad(a);",
    "input a:f32(2); output a=a;",
    "input a:f32(2);"
  ])assert.throws(()=>compileNativeTensor(s),/GS tensor/);
  const s="input a:f32(2); output x=relu(a);";
  assert.throws(()=>run(s,{a:[1]}),/wrong input length/);
  assert.throws(()=>run(s,{a:[1,"wrong"]}),/tensor elements/);
  assert.throws(()=>run(s,{}),/missing input/);
  assert.throws(()=>run(s,{a:[1,2],b:[1]}),/unknown input/);
  assert.throws(()=>run(s,{a:[1,2]},{outputs:["y"]}),/unknown output/);
  const model=compileNativeTensor(s);
  assert.throws(()=>run({...model},{a:[1,2]}),/expected tensor source/);
  assert.throws(()=>{model.graph.nodes[0].shape[0]=3;},TypeError);
  assert.ok(describeNativeTensor(source).graphStats.expandedNodes>describeNativeTensor(source).graphStats.nodes);
});

test("incremental tensor wire encoding retains records only when their current coordinates match",async()=>{
  const {createNativeTensorSourceAnalysis}=await import("../src/native-tensor.mjs");
  const {hashObject,createCanonicalFragmentCache}=await import("../src/snapshot.mjs");
  const {encodeNativeExpressionGraph}=await import("../src/native-expression-graph.mjs");
  const source="input a:f32(2); input b:f32(2); let x=add(a,b); output first=relu(x); output second=mul(a,b);";
  const session=createNativeTensorSourceAnalysis();
  const first=session.compile(source),next=source.replace("let x=add","let x=sub"),changed=session.compile(next);
  assert.deepEqual(changed,compileNativeTensor(next));
  assert.equal(session.stats().wireRecordsEncoded,2);
  assert.equal(session.stats().wireRecordsReused,3);
  assert.equal(first.graph.nodes[0],changed.graph.nodes[0]);
  assert.equal(first.graph.nodes.at(-1),changed.graph.nodes.at(-1));
  const longer=next.replace("sub(a,b)","relu(sub(a,b))"),shifted=session.compile(longer);
  assert.deepEqual(shifted,compileNativeTensor(longer));
  assert.equal(shifted.graph.nodes.length,changed.graph.nodes.length+1);
  assert.deepEqual(session.compile(next),changed);
  const reordered=next.replace("output first=relu(x); output second=mul(a,b);","output second=mul(a,b); output first=relu(x);");
  assert.deepEqual(session.compile(reordered),compileNativeTensor(reordered));
  assert.equal(session.stats().graphReused,true);
  const {semanticHash,...body}=shifted;
  assert.equal(semanticHash,hashObject(body));
  // Generic encoding must not retain observations of mutable source nodes.
  const cache=createCanonicalFragmentCache(),shape=[2],node=Object.freeze({op:"tensor-input",type:"f32",name:"a",shape});
  const graph=encodeNativeExpressionGraph([node],{fragmentCache:cache});
  shape[0]=3;
  assert.deepEqual(encodeNativeExpressionGraph([node],{prior:graph,fragmentCache:cache}),encodeNativeExpressionGraph([node]));
  assert.throws(()=>encodeNativeExpressionGraph([node],{fragmentCache:{remember:()=>"forged"}}));
});

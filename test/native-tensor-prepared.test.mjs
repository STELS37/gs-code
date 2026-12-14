import test from "node:test";
import assert from "node:assert/strict";
import {compileNativeTensor,createNativeTensorParameter,prepareNativeTensorExecution,describeNativeTensorPreparedExecutions,runNativeTensor} from "../src/native-tensor.mjs";
import {tensorBackendCapabilities} from "../src/native-tensor-backend.mjs";
import {packNativeTensorWeights,createNativeTensorGGMLWeights} from "../src/native-tensor-packed.mjs";
import {compileNativeTensorDecoder,nativeTensorDecoderParameterShapes,createNativeTensorDecoderSession} from "../src/native-tensor-decoder.mjs";
const backends=tensorBackendCapabilities().supported;
test("prepared lifetime placement respects late inputs, reuses arenas across parameters, and exports independent results",()=>{
  const model=compileNativeTensor("input a:f32(1,2);input w:f32(2,2);input z:f32(1,2);output y=add(matmul(a,w),z);");
  const w1=createNativeTensorParameter([2,2],[1,2,3,4]),w2=createNativeTensorParameter([2,2],[-1,1,2,-2]);
  for(const backend of backends){
    const p=prepareNativeTensorExecution(model,{w:w1},{backend}),q=prepareNativeTensorExecution(model,{w:w2},{backend});
    assert.equal(p.describe().layoutEvidence.status,"verified");
    assert.equal(p.describe().layoutEvidence.layoutHash,q.describe().layoutEvidence.layoutHash);
    const sharing=describeNativeTensorPreparedExecutions([p,q]);
    assert.equal(sharing.uniqueArenas,1);
    assert.equal(sharing.separateArenaBytes,sharing.reservedArenaBytes*2);
    const first=p.run({a:[1,2],z:[10,20]});
    assert.deepEqual([...first.outputs.y.data],[17,30]);
    for(let i=0;i<8;i++){
      const inputs={a:[i,-i],z:[-i,i+1]},executor=i%2?p:q,w=i%2?w1:w2;
      const actual=executor.run(inputs),expected=runNativeTensor(model,{...inputs,w},{backend,outputFormat:"f32"});
      assert.deepEqual(actual.outputs,expected.outputs,backend);
      assert.equal(actual.metrics.allocatedBytes,expected.metrics.allocatedBytes);
      assert.equal(actual.metrics.peakLiveBytes,expected.metrics.peakLiveBytes);
      assert.deepEqual(actual.metrics.hardware.dispatch,expected.metrics.hardware.dispatch);
      assert.equal(actual.metrics.prepared.outputCopyBytes,8);
    }
    assert.deepEqual([...first.outputs.y.data],[17,30]);
    first.outputs.y.data.fill(0);
    assert.deepEqual([...p.run({a:[1,2],z:[10,20]}).outputs.y.data],[17,30]);
    assert.throws(()=>p.run({a:[1,2]}),/missing input z/);
    assert.deepEqual([...p.run({a:[1,2],z:[10,20]}).outputs.y.data],[17,30]);
    const reentrant={get a(){return q.run({a:[1,2],z:[3,4]}).outputs.y.data;},z:[1,2]};
    assert.throws(()=>p.run(reentrant),/reentrant/);
    assert.deepEqual([...q.run({a:[1,2],z:[3,4]}).outputs.y.data],[6,1]);
  }
});
test("prepared kernels preserve demand, aliases, exceptional numbers and immutable exported parameters",()=>{
  const source="input x:f32(2,4);input w:f32(4);input e:f32();input c:f32(2,2);input s:f32(2,2);let n=rmsnorm(x,w,e);let r=rotary_interleaved(n,c,s);output a=softmax(r);output b=sum(mul(r,r));output weights=w;output alias=w;";
  const model=compileNativeTensor(source),w=createNativeTensorParameter([4],[1,1,1,1]),parameters={w,e:[1e-5]};
  for(const backend of backends){
    const prepared=prepareNativeTensorExecution(model,parameters,{backend,outputFormat:"json"});
    for(const x of [[1,-2,3,4,0,-0,.1,.5],["NaN",1,2,3,0,1,2,"Infinity"]]){
      const input={x,c:[1,0,.5,1],s:[0,1,.5,0]},a=prepared.run(input),b=runNativeTensor(model,{...input,w,e:[1e-5]},{backend});
      assert.deepEqual(a.outputs,b.outputs,backend);assert.equal(a.metrics.inPlaceReuses,b.metrics.inPlaceReuses);
    }
    const outputOnly=prepareNativeTensorExecution(model,parameters,{backend,outputs:["weights","alias"]});
    const result=outputOnly.run({});
    assert.deepEqual([...result.outputs.weights.data],[1,1,1,1]);
    result.outputs.weights.data.fill(9);
    assert.deepEqual([...outputOnly.run({}).outputs.alias.data],[1,1,1,1]);
  }
});
test("prepared attention retains exact fused arithmetic and scratch reuse",()=>{
  const model=compileNativeTensor("input q:f32(2,3);input k:f32(5,3);input v:f32(5,2);input scale:f32();input offset:f32();output y=causal_attention(q,k,v,scale,offset);");
  const k=[1,2,3,4,5,6,7,8,9,1,0,-1,-2,3,4],v=[1,2,3,4,5,6,7,8,9,10],parameters={k:createNativeTensorParameter([5,3],k),v:createNativeTensorParameter([5,2],v),scale:createNativeTensorParameter([],[.5])};
  for(const backend of backends)for(const fuseAttention of [false,true,"auto"]){
    const prepared=prepareNativeTensorExecution(model,parameters,{backend,fuseAttention,outputFormat:"json"});
    for(const offset of [-2,0,2,10]){
      const inputs={q:[1,2,3,-1,0,1],offset:[offset]},a=prepared.run(inputs),b=runNativeTensor(model,{...parameters,...inputs},{backend,fuseAttention});
      assert.deepEqual(a.outputs,b.outputs,backend+" "+offset);
      assert.equal(a.metrics.matmulScalarProducts,b.metrics.matmulScalarProducts);
      assert.equal(a.metrics.fusedAttention,b.metrics.fusedAttention);
    }
  }
});
test("prepared compact formats dispatch directly or materialize according to canonical use",()=>{
  const model=compileNativeTensor("input a:f32(1,2);input w:f32(2,2);output y=matmul(a,w);");
  const w=packNativeTensorWeights([1,2,3,4],{shape:[2,2],format:"int4",groupSize:2});
  for(const backend of backends){
    for(const directPackedWeights of [true,false]){
      const p=prepareNativeTensorExecution(model,{w},{backend,directPackedWeights,outputFormat:"json"}),a=p.run({a:[2,3]}),b=runNativeTensor(model,{a:[2,3],w},{backend,directPackedWeights});
      assert.deepEqual(a.outputs,b.outputs);assert.equal(a.metrics.packedWeights.directInputs,directPackedWeights?1:0);
    }
  }
  const gather=compileNativeTensor("input w:f32(2,2);input id:f32(1);output y=gather_columns(w,id);");
  const raw=Buffer.alloc(16);[1,3,2,4].forEach((v,i)=>raw.writeFloatLE(v,i*4));
  const ggml=createNativeTensorGGMLWeights(raw,{shape:[2,2],format:"ggml-f32"});
  for(const backend of backends)for(const weight of [w,ggml,w,ggml]){
    const p=prepareNativeTensorExecution(gather,{w:weight},{backend,outputFormat:"json"});
    assert.deepEqual(p.run({id:[1]}).outputs,runNativeTensor(gather,{w:weight,id:[1]},{backend}).outputs);
    assert.throws(()=>p.run({id:[2]}),/index|column/);
    assert.deepEqual(p.run({id:[0]}).outputs,runNativeTensor(gather,{w:weight,id:[0]},{backend}).outputs);
  }
});
test("prepared multi-layer decoder shares scratch and preserves dynamic outputs, branching and packed weights",()=>{
  const config={hiddenSize:8,queryHeads:2,kvHeads:1,headWidth:4,intermediateSize:12,pageTokens:3,qkNorm:true};
  const shapes=nativeTensorDecoderParameterShapes(config);
  let seed=0x516791;
  const data=n=>Array.from({length:n},()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return Math.fround((seed/2**32-.5)*.5);});
  const layers=Array.from({length:3},()=>Object.fromEntries(Object.entries(shapes).map(([name,shape])=>{
    const n=shape.reduce((a,b)=>a*b,1),a=data(n);
    return [name,shape.length===2?packNativeTensorWeights(a,{shape,format:"int8",groupSize:8}):a.map(x=>Math.fround(1+x))];
  })));
  const model=compileNativeTensorDecoder({config,layers}),prefix=data(5*8),next=data(8),other=data(8);
  for(const backend of backends){
    const p=createNativeTensorDecoderSession(model),d=createNativeTensorDecoderSession(model);
    const a=p.step(prefix,{backend,execution:"prepared"}),b=d.step(prefix,{backend,execution:"dynamic"});
    assert.deepEqual(a.data,b.data,backend);assert.equal(a.metrics.preparedStorage.uniqueArenas,2);
    assert.equal(a.metrics.preparedStorage.separateArenaBytes,a.metrics.preparedStorage.reservedArenaBytes*3);
    const pf=p.fork(),df=d.fork();
    assert.deepEqual(p.step(next,{backend}).data,d.step(next,{backend,execution:"dynamic"}).data);
    assert.deepEqual(pf.step(other,{backend}).data,df.step(other,{backend,execution:"dynamic"}).data);
    assert.equal(p.describe().length,6);assert.equal(pf.describe().length,6);
  }
});

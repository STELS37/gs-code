import test from "node:test";
import assert from "node:assert/strict";
import {mkdtempSync,writeFileSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {fileURLToPath} from "node:url";
import {Client} from "@modelcontextprotocol/client";
import {StdioClientTransport} from "../scripts/stdio-fixture.mjs";
import {compileNativeTensor,createNativeTensorParameter,createNativeTensorMemo,runNativeTensor,prepareNativeTensorExecution,createNativeTensorWasmResidency} from "../src/native-tensor.mjs";
import {tensorBackendCapabilities} from "../src/native-tensor-backend.mjs";
import {packNativeTensorWeights} from "../src/native-tensor-packed.mjs";
import {createNativeResourcePool} from "../src/native-resources.mjs";
import {nativeTensorDecoderParameterShapes} from "../src/native-tensor-decoder.mjs";
import {compileNativeLanguageModel,createNativeLanguageModelSession,planNativeLanguageModelStep,generateNativeLanguageTokens,greedyNativeLanguageToken} from "../src/native-language-model.mjs";
const f=Math.fround,backends=tensorBackendCapabilities().supported;
function data(n){let x=0x5719ab;return Float32Array.from({length:n},()=>f(((x=(Math.imul(x,1664525)+1013904223)>>>0)/2**32-.5)*2));}
const raw=x=>Buffer.from(x.buffer,x.byteOffset,x.byteLength);
const exact=(a,b)=>assert.ok(raw(a).equals(raw(b)),"different output bits");
const graph="input x:f32(4,8);input w:f32(8,16);input b:f32(16);let p=matmul(x,w);output y=relu(add(p,b));output projection=p;";
const w=createNativeTensorParameter([8,16],data(128)),x=data(32),b=data(16);
test("memo follows ordered semantic dependencies across renamed graphs and mutable inputs",()=>{
  const memo=createNativeTensorMemo(),options={backend:"js",outputFormat:"f32",memo},binding={x,w,b};
  try{
    const first=runNativeTensor(graph,binding,options),second=runNativeTensor(graph,binding,options);
    assert.equal(first.metrics.memo.hits,0);assert.equal(second.metrics.memo.hits,3);
    assert.equal(second.metrics.matmulScalarProducts,0);assert.equal(second.metrics.kernelCalls,0);
    exact(first.outputs.y.data,second.outputs.y.data);exact(first.outputs.projection.data,second.outputs.projection.data);
    // Returned arrays are not cache-owned. Mutating them cannot poison hits.
    first.outputs.y.data.fill(9);second.outputs.projection.data.fill(8);
    const renamed="input a:f32(4,8);input m:f32(8,16);input z:f32(16);let h=matmul(a,m);output out=relu(add(h,z));";
    const other=runNativeTensor(renamed,{a:x,m:w,z:b},options);
    assert.equal(other.metrics.memo.hits,3);
    exact(other.outputs.out.data,runNativeTensor(renamed,{a:x,m:w,z:b},{backend:"js",outputFormat:"f32"}).outputs.out.data);
    const changed=b.slice();new Uint32Array(changed.buffer)[4]^=1;
    const partial=runNativeTensor(graph,{x,w,b:changed},options);
    assert.deepEqual(partial.metrics.memo.hitOperations,{matmul:1});
    exact(partial.outputs.y.data,runNativeTensor(graph,{x,w,b:changed},{backend:"js",outputFormat:"f32"}).outputs.y.data);
    const different=createNativeTensorParameter([8,16],new Float32Array(128).fill(2)),newWeight=runNativeTensor(graph,{x,w:different,b},options);
    assert.equal(newWeight.metrics.memo.hits,0);
    const order="input a:f32(2);input b:f32(2);output p=sub(a,b);";
    const left=runNativeTensor(order,{a:[0,2],b:[1,3]},options),right=runNativeTensor(order,{a:[1,3],b:[0,2]},options);
    assert.equal(right.metrics.memo.hits,0);assert.deepEqual([...left.outputs.p.data],[-1,-1]);assert.deepEqual([...right.outputs.p.data],[1,1]);
    const zero="input a:f32(1);input b:f32();output x=mul(a,b);";
    const pos=runNativeTensor(zero,{a:[0],b:[1]},options),neg=runNativeTensor(zero,{a:["-0"],b:[1]},options);
    assert.equal(neg.metrics.memo.hits,0);assert.ok(Object.is(pos.outputs.x.data[0],0));assert.ok(Object.is(neg.outputs.x.data[0],-0));
    assert.throws(()=>runNativeTensor(graph,{x,w},options),/missing input b/);
    assert.throws(()=>runNativeTensor(graph,binding,{...options,memo:{}}),/memo handle/);
  }finally{memo.close();}
});
test("prepared native and guarded WASM execution use the same exact memo, not a second interpreter",()=>{
  for(const backend of [...backends,"auto"])for(const compileWasm of [false,true]){
    const memo=createNativeTensorMemo();
    try{
      const baseline=prepareNativeTensorExecution(graph,{w},{backend,compileWasm}),fast=prepareNativeTensorExecution(graph,{w},{backend,compileWasm,memo});
      const expected=baseline.run({x,b}),cold=fast.run({x,b}),warm=fast.run({x,b});
      exact(cold.outputs.y.data,expected.outputs.y.data);exact(warm.outputs.y.data,expected.outputs.y.data);
      assert.equal(warm.metrics.memo.hits,3);assert.equal(warm.metrics.kernelCalls,0);assert.equal(warm.metrics.matmulScalarProducts,0);
      if(backend==="wasm-simd"&&compileWasm){
        assert.equal(warm.metrics.prepared.wasmProgram.guardedMemo,true);
        assert.equal(warm.metrics.hardware.simdMatmulCalls,0);
      }
      const another=prepareNativeTensorExecution(graph,{w},{backend,compileWasm});
      const hit=another.run({x,b},{memo});assert.equal(hit.metrics.memo.hits,3);
      const changed=x.slice();changed[0]+=1;
      const next=fast.run({x:changed,b});assert.equal(next.metrics.memo.hits,0);
      exact(next.outputs.y.data,baseline.run({x:changed,b}).outputs.y.data);
      // A second parameter set shares a physical workspace, never results.
      const q=prepareNativeTensorExecution(graph,{w:createNativeTensorParameter([8,16],new Float32Array(128).fill(1))},{backend,compileWasm,memo});
      assert.equal(q.run({x,b}).metrics.memo.hits,0);
    }finally{memo.close();}
  }
});
test("packed and resident parameter identities remain valid, and cached score kernels really disappear",()=>{
  for(const backend of backends){
    const memo=createNativeTensorMemo(),p=packNativeTensorWeights(data(128),{shape:[8,16],format:"int8",groupSize:8});
    try{
      const exec=prepareNativeTensorExecution(graph,{w:p},{backend,memo}),a=exec.run({x,b}),r=exec.run({x,b});
      exact(a.outputs.y.data,r.outputs.y.data);assert.equal(r.metrics.memo.hits,3);assert.equal(r.metrics.matmulScalarProducts,0);
      assert.equal(r.metrics.packedWeights.directInputs,1);
      if(backend==="wasm-simd"){
        const pool=createNativeTensorWasmResidency([w]),r0=prepareNativeTensorExecution(graph,{w},{backend,wasmResidency:pool,memo});
        const y=r0.run({x,b}),z=r0.run({x,b});exact(y.outputs.y.data,z.outputs.y.data);
        assert.equal(z.metrics.memo.hits,3);assert.equal(z.metrics.prepared.wasmProgram.guardedMemo,true);
        const scores="input a:f32(2,8);input b:f32(3,8);output y=matmul_rows(a,b);",s=prepareNativeTensorExecution(scores,{}, {backend,memo});
        const m=s.run({a:data(16),b:data(24)}),n=s.run({a:data(16),b:data(24)});
        exact(m.outputs.y.data,n.outputs.y.data);assert.equal(n.metrics.hardware.simdScoreCalls,0);assert.equal(n.metrics.memo.hits,1);
      }
    }finally{memo.close();}
  }
});
test("memo never stores failures and remains correct under eviction and shared budget pressure",()=>{
  const pool=createNativeResourcePool({maxBytes:1800}),memo=createNativeTensorMemo({maxBytes:3000,maxEntries:7,resources:pool}),
    norm="input x:f32(4,8);input w:f32(8);input e:f32();output y=rmsnorm(x,w,e);";
  try{
    for(let i=0;i<20;i++){
      const input=x.slice();input[0]=i;
      const bindings={x:input,w:data(8),e:[1e-5]},ref=runNativeTensor(norm,bindings,{backend:"js",outputFormat:"f32"}),got=runNativeTensor(norm,bindings,{backend:"js",outputFormat:"f32",memo});
      exact(ref.outputs.y.data,got.outputs.y.data);
      assert.ok(memo.describe().estimatedBytes<=1800);assert.ok(pool.stats().estimatedBytes<=1800);
    }
    assert.ok(memo.describe().evictions>0);
    for(let i=0;i<2;i++)assert.throws(()=>runNativeTensor(norm,{x,w:data(8),e:[0]},{memo,backend:"js"}),/epsilon/);
    assert.equal(memo.clear().entries,0);assert.equal(pool.stats().estimatedBytes,0);
    assert.throws(()=>createNativeTensorMemo({maxBytes:-1}),/capacity/);
  }finally{memo.close();}
  assert.equal(pool.stats().estimatedBytes,0);
});
const config={hiddenSize:16,intermediateSize:32,queryHeads:4,kvHeads:2,headWidth:4,pageTokens:4,vocabSize:64,maxSequenceLength:32,qkNorm:true};
function language(){
  let serial=0;
  const layers=Array.from({length:3},()=>Object.fromEntries(Object.entries(nativeTensorDecoderParameterShapes(config)).map(([name,shape])=>{
    const a=data(shape.reduce((n,v)=>n*v,1));for(let i=0;i<a.length;i++)a[i]=f(a[i]*.1+(shape.length===1?1:0)+(serial%17)*.0001);serial++;
    return [name,a];
  })));
  return compileNativeLanguageModel({config,layers,embedding:data(config.vocabSize*config.hiddenSize),finalNorm:new Float32Array(config.hiddenSize).fill(1)});
}
test("independent language contexts reuse pure layers, never another context's KV history",()=>{
  const model=language(),memo=createNativeTensorMemo({maxBytes:4*1024*1024});
  try{
    for(const backend of backends){
      const a=createNativeLanguageModelSession(model),b=createNativeLanguageModelSession(model),c=createNativeLanguageModelSession(model);
      const options={backend,logits:"all"},cached={...options,memo};
      const prompt=[1,7,3],baseline=a.step(prompt,options),cold=b.step(prompt,cached),warm=c.step(prompt,cached);
      exact(baseline.data,cold.data);exact(baseline.data,warm.data);
      assert.ok(warm.metrics.memo.hits>0);assert.equal(warm.metrics.memo.misses,0);
      assert.equal(warm.metrics.decoder.qkvScalarProducts,0);assert.equal(warm.metrics.decoder.postScalarProducts,0);assert.equal(warm.metrics.head.matmulScalarProducts,0);
      assert.equal(warm.metrics.decoder.scoreProducts,baseline.metrics.decoder.scoreProducts);
      assert.equal(warm.metrics.decoder.valueProducts,baseline.metrics.decoder.valueProducts);
      const next=greedyNativeLanguageToken(baseline.data.subarray(-config.vocabSize));
      exact(a.step([next],options).data,b.step([next],cached).data);
      const hot=c.step([next],cached);assert.equal(hot.metrics.memo.misses,0);
      const different=createNativeLanguageModelSession(model),oracle=createNativeLanguageModelSession(model);
      different.step([1,8,4],cached);oracle.step([1,8,4],options);
      const partial=different.step([next],cached),expected=oracle.step([next],options);
      exact(partial.data,expected.data);assert.ok(partial.metrics.memo.hits>0);assert.ok(partial.metrics.memo.misses>0);
      assert.equal(different.describe().length,4);assert.equal(a.describe().length,4);
    }
    const baseline=planNativeLanguageModelStep(model,{tokens:3,backend:"js",execution:"prepared"}).selected,
      reserved=planNativeLanguageModelStep(model,{tokens:3,backend:"js",execution:"prepared",memo}).selected;
    assert.equal(reserved.peakBytes-baseline.peakBytes,memo.describe().maxBytes);
    assert.equal(reserved.bytes.memoReservationBytes,memo.describe().maxBytes);
    const session=createNativeLanguageModelSession(model),before=session.describe();
    assert.throws(()=>session.step([1,2,3],{backend:"js",execution:"prepared",memo,memoryBudgetBytes:baseline.peakBytes}),/memory budget/);
    assert.deepEqual(session.describe(),before);
    const generated=generateNativeLanguageTokens(model,[1,7,3],{maxNewTokens:3,backend:"js",memo,stopTokens:[]}),
      reference=generateNativeLanguageTokens(model,[1,7,3],{maxNewTokens:3,backend:"js",stopTokens:[]});
    assert.deepEqual(generated.generatedTokens,reference.generatedTokens);assert.ok(generated.metrics.memo.hits>0);
  }finally{memo.close();}
});
test("tensor MCP explicitly opts in to scoped reuse and retains uncached baseline",async()=>{
  const dir=mkdtempSync(join(tmpdir(),"gs-tensor-memo-")),file=join(dir,"model.gs"),root=fileURLToPath(new URL("../",import.meta.url)),
    client=new Client({name:"gs-tensor-memo-test",version:"1.0.0"}),bindings={x:[...x],w:[...data(128)],b:[...b]};
  try{
    writeFileSync(file,graph);
    await client.connect(new StdioClientTransport({command:process.execPath,args:[join(root,"src/mcp-stdio.mjs"),"--native-tensor",file,"--evolution-store",join(dir,"research")]}));
    const run=async options=>{const r=await client.callTool({name:"gs_tensor_run",arguments:{bindings,backend:"js",...options}});assert.ok(!r.isError,JSON.stringify(r));return r.structuredContent;};
    const a=await run({reuseComputations:true}),b=await run({reuseComputations:true}),c=await run({baseline:true,reuseComputations:true});
    assert.deepEqual(a.outputs,b.outputs);assert.deepEqual(a.outputs,c.outputs);assert.equal(b.metrics.memo.hits,3);assert.equal(c.metrics.memo,undefined);
  }finally{await client.close();rmSync(dir,{recursive:true,force:true});}
});

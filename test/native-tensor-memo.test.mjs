import test from "node:test";
import assert from "node:assert/strict";
import {mkdtempSync,writeFileSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {fileURLToPath} from "node:url";
import {Client} from "../src/zero-dep-mcp-client.mjs";
import {StdioClientTransport} from "../scripts/dev-js-tests/stdio-fixture.mjs";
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
    const adaptive=await run({reuseComputations:"auto"});assert.deepEqual(adaptive.outputs,a.outputs);assert.equal(adaptive.metrics.memo.cache.policy,"adaptive");
  }finally{await client.close();rmSync(dir,{recursive:true,force:true});}
});

test("indexed resource utility queue has bounded identity and exact minimum order",async()=>{
  const {createNativeUtilityQueue}=await import("../src/native-resources.mjs");
  const q=createNativeUtilityQueue(),ref=new Map();let seed=31,order=0;
  const next=()=>seed=(Math.imul(seed,1664525)+1013904223)>>>0;
  for(let i=0;i<3000;i++){
    const key=next()%97,op=next()%3;
    if(op===0){const priority=next()%33;q.set(key,priority);ref.set(key,{key,priority,order:++order});}
    else if(op===1){q.remove(key);ref.delete(key);}
    else{
      const low=[...ref.values()].sort((a,b)=>a.priority-b.priority||a.order-b.order)[0];
      assert.deepEqual(q.pop(),low?{key:low.key,priority:low.priority}:undefined);
      if(low)ref.delete(low.key);
    }
    const low=[...ref.values()].sort((a,b)=>a.priority-b.priority||a.order-b.order)[0];
    assert.equal(q.size,ref.size);assert.deepEqual(q.peek(),low?{key:low.key,priority:low.priority}:undefined);
  }
});
test("adaptive contractions retain exact operand evidence independent of graph-local identities",async()=>{
  const {beginNativeTensorMemoRun}=await import("../src/native-tensor-memo.mjs");
  const pool=createNativeResourcePool({maxBytes:16384}),memo=createNativeTensorMemo({policy:"adaptive",maxBytes:16384,resources:pool});
  let now=0;
  const weight=createNativeTensorParameter([4,256],new Float32Array(1024).fill(1));
  function evaluate(value=[1,2,3,4],offset=0){
    const r=beginNativeTensorMemoRun(memo,["test-ordered"],{clock:()=>now}),x=Float32Array.from(value),cheap=new Float32Array(4),out=new Float32Array(256);
    r.bind(offset,[4],x);
    r.bind(offset+3,[4,256],undefined,weight);
    assert.equal(r.before(offset+1,{op:"relu",shape:[4]},[offset],[[4]],cheap,{variant:"test",values:[x]}),false);
    cheap.set(x);now+=100;r.after(offset+1,cheap);
    if(!r.before(offset+2,{op:"matmul",shape:[1,256]},[offset+1,offset+3],[[1,4],[4,256]],out,{variant:"test",products:1024,values:[cheap,undefined]})){
      out.fill(value.reduce((a,b)=>a+b,0));now+=300000;r.after(offset+2,out);
    }
    assert.ok(out.every(x=>x===value.reduce((a,b)=>a+b,0)));
    return r.finish();
  }
  try{
    const cold=evaluate(),warm=evaluate([1,2,3,4],20);
    assert.equal(cold.storedKernels,1);
    assert.deepEqual(warm.hitOperations,{matmul:1});assert.equal(warm.scalarProductsEliminated,1024);
    assert.equal(warm.measuredKernelNs,0);
    assert.equal(memo.describe().operandSnapshots,1);
    const changed=evaluate([2,2,3,4]);assert.equal(changed.hits,0);
    assert.equal(evaluate([1,2,3,4],40).hits,1);
    pool.setBudget(0);assert.equal(memo.describe().estimatedBytes,0);
    assert.equal(memo.describe().operandSnapshots,0);
    pool.setBudget(16384);assert.equal(evaluate().hits,0);assert.equal(evaluate().hits,1);
    assert.equal(memo.clear().estimatedBytes,0);
  }finally{memo.close();}
});
test("adaptive admission preserves valuable results and accounts shared operand evidence",async()=>{
  const {beginNativeTensorMemoRun}=await import("../src/native-tensor-memo.mjs");
  const memo=createNativeTensorMemo({policy:"adaptive",maxBytes:6500,maxEntries:64,resources:false});
  let now=0;const input=new Float32Array(16).fill(1),parameters=new Map();
  function run(name,length,cost){
    if(!parameters.has(name))parameters.set(name,createNativeTensorParameter([16,length],new Float32Array(16*length).fill(length/16)));
    const r=beginNativeTensorMemoRun(memo,["test-ordered"],{clock:()=>now});
    r.bind(0,[1,16],input);r.bind(1,[16,length],undefined,parameters.get(name));
    const out=new Float32Array(length);
    if(!r.before(2,{op:"matmul",shape:[1,length]},[0,1],[[1,16],[16,length]],out,{variant:"test",products:16*length,values:[input,undefined]})){
      out.fill(length);now+=cost;r.after(2,out);
    }
    assert.ok(out.every(x=>x===length));return r.finish();
  }
  try{
    assert.equal(run("expensive-a",256,1e6).storedKernels,1);
    assert.equal(run("expensive-b",256,1e6).storedKernels,1);
    const prior=memo.describe();assert.equal(prior.operandSnapshots,1);
    const candidate=run("low-density",1024,10000);
    assert.equal(candidate.retentionRejected,1);assert.equal(candidate.storedKernels,0);
    assert.equal(memo.describe().resultBytes,prior.resultBytes);
    assert.equal(memo.describe().resultEvictions,prior.resultEvictions);
    assert.equal(run("expensive-a",256,1e6).hits,1);assert.equal(run("expensive-b",256,1e6).hits,1);
    assert.equal(run("valuable-large",1024,1e8).storedKernels,1);
    assert.ok(memo.describe().resultEvictions>prior.resultEvictions);
    assert.equal(memo.describe().operandSnapshots,1);
    assert.ok(memo.describe().estimatedBytes<=6500);
    assert.equal(memo.clear().operandSnapshots,0);
  }finally{memo.close();}
});
test("adaptive retention is bit-exact under real backend execution, mutation and bounded pressure",()=>{
  const source="input a:f32(8,64);input w:f32(64,128);input b:f32(128);let p=matmul(a,w);output y=relu(add(p,b));",
    w=createNativeTensorParameter([64,128],data(8192)),a=data(512),b=data(128);
  for(const backend of backends){
    const memo=createNativeTensorMemo({policy:"adaptive",maxBytes:24000,maxEntries:32,resources:false}),
      baseline=prepareNativeTensorExecution(source,{w},{backend}),fast=prepareNativeTensorExecution(source,{w},{backend,memo});
    try{
      for(let i=0;i<8;i++){
        const input=a.slice();input[0]=i%3;
        const args={a:input,b},r=fast.run(args),ref=baseline.run(args);
        exact(r.outputs.y.data,ref.outputs.y.data);
        assert.equal(r.metrics.memo.cache.policy,"adaptive");assert.ok(r.metrics.matmulScalarProducts>=0);
        assert.ok(memo.describe().estimatedBytes<=24000);assert.ok(memo.describe().entries<=32);
      }
    }finally{memo.close();}
  }
});

test("adaptive finite contractions share one mathematical cache identity across admitted physical routes",()=>{
  const src="input x:f32(4,128);input w:f32(128,256);output y=matmul(x,w);",x=data(512),
    dense=createNativeTensorParameter([128,256],data(32768));
  for(const weight of [dense,...["fp16","bf16","int8","int4"].map(format=>packNativeTensorWeights(data(32768),{shape:[128,256],format,...(format.startsWith("int")?{groupSize:32}:{})}))]){
    const memo=createNativeTensorMemo({policy:"adaptive",maxBytes:1024*1024,resources:false,minGainNs:0});
    try{
      // Seed from the independent ordered JS implementation.
      const cold=prepareNativeTensorExecution(src,{w:weight},{backend:"js",memo}).run({x});
      assert.equal(cold.metrics.memo.sharedContractionStores,1);
      const retained=memo.describe().estimatedBytes;
      for(const backend of tensorBackendCapabilities().supported){
        const plain=prepareNativeTensorExecution(src,{w:weight},{backend}).run({x}),
          warm=prepareNativeTensorExecution(src,{w:weight},{backend,memo}).run({x});
        exact(plain.outputs.y.data,cold.outputs.y.data);exact(warm.outputs.y.data,plain.outputs.y.data);
        assert.equal(warm.metrics.memo.sharedContractionHits,1);
        if(backend!=="js")assert.equal(warm.metrics.memo.crossRouteHits,1);
        assert.equal(warm.metrics.matmulScalarProducts,0);
        assert.equal(memo.describe().estimatedBytes,retained);
      }
      const changed=x.slice();changed[0]+=1;
      const miss=prepareNativeTensorExecution(src,{w:weight},{backend:"js",memo}).run({x:changed});
      assert.equal(miss.metrics.memo.hits,0);
    }finally{memo.close();}
  }
});
test("exceptional contractions remain physically scoped and finite signed-zero results stay bit-exact",()=>{
  const src="input x:f32(2,64);input w:f32(64,128);output y=matmul(x,w);",
    w=createNativeTensorParameter([64,128],new Float32Array(8192).fill(1)),memo=createNativeTensorMemo({policy:"adaptive",resources:false,minGainNs:0});
  try{
    const x=new Float32Array(128);x[0]=Infinity;x[1]=-Infinity;
    const cold=prepareNativeTensorExecution(src,{w},{backend:"js",memo}).run({x});
    assert.equal(cold.metrics.memo.sharedContractionStores,0);
    for(const backend of tensorBackendCapabilities().supported.filter(b=>b!=="js")){
      const plain=prepareNativeTensorExecution(src,{w},{backend}).run({x}),result=prepareNativeTensorExecution(src,{w},{backend,memo}).run({x});
      exact(result.outputs.y.data,plain.outputs.y.data);
      assert.equal(result.metrics.memo.crossRouteHits,0);
      assert.equal(result.metrics.memo.sharedContractionStores,0);
    }
    const finite=new Float32Array(128).fill(-0);finite[0]=Math.fround(2**-149);
    const reference=prepareNativeTensorExecution(src,{w},{backend:"js",memo}).run({x:finite});
    for(const backend of tensorBackendCapabilities().supported){
      const expected=prepareNativeTensorExecution(src,{w},{backend}).run({x:finite}),
        result=prepareNativeTensorExecution(src,{w},{backend,memo}).run({x:finite});
      exact(expected.outputs.y.data,reference.outputs.y.data);exact(result.outputs.y.data,expected.outputs.y.data);
    }
  }finally{memo.close();}
});

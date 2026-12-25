import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync,writeFileSync,mkdtempSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {fileURLToPath} from "node:url";
import {execFileSync} from "node:child_process";
import {Client} from "../src/zero-dep-mcp-client.mjs";
import {StdioClientTransport} from "../scripts/dev-js-tests/stdio-fixture.mjs";
import {compileNativeTensor,runNativeTensor,prepareNativeTensorExecution,compareNativeTensor,createNativeTensorParameter,createNativeTensorWasmResidency} from "../src/native-tensor.mjs";
import {tensorBackendCapabilities} from "../src/native-tensor-backend.mjs";
import {packNativeTensorWeights,createNativeTensorGGMLWeights,decodeNativeTensorWeights} from "../src/native-tensor-packed.mjs";
import {planTensorRowReuse,verifyTensorRowReuse} from "../src/native-tensor-row-reuse.mjs";

const bits=a=>new Uint32Array(a.buffer,a.byteOffset,a.length);
const f=Math.fround;
function fixture(m,k,n,unique=4){
  let seed=0x79b1a2;
  const next=()=>f(((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/2**32-.5)*4);
  const rows=Float32Array.from({length:unique*k},next),a=new Float32Array(m*k),w=Float32Array.from({length:k*n},next);
  for(let i=0;i<m;i++)a.set(rows.subarray(i%unique*k,(i%unique+1)*k),i*k);
  const source="input a:f32("+m+","+k+"); input w:f32("+k+","+n+"); output y=matmul(a,w);";
  return {m,k,n,a,w,source};
}
function exact(a,b){
  assert.equal(a.length,b.length);
  for(let i=0;i<a.length;i++){
    assert.ok(Object.is(a[i],b[i]),"numerical mismatch at "+i);
    if(!Number.isNaN(a[i]))assert.equal(bits(a)[i],bits(b)[i],"bit mismatch at "+i);
  }
}
test("a candidate row signature cannot authorize approximate reuse",()=>{
  const {a,m,k,n}=fixture(32,64,64),plan=planTensorRowReuse(a,m,k,n);
  assert.equal(plan.evidence.uniqueRows,4);assert.equal(plan.evidence.reusedRows,28);
  assert.deepEqual(verifyTensorRowReuse(a,m,k,plan.representatives),plan.evidence);
  const wrong=new Int32Array(plan.representatives);wrong[1]=0;
  assert.throws(()=>verifyTensorRowReuse(a,m,k,wrong),/bitwise equal/);
  const modified=a.slice();bits(modified)[4*k+7]^=1;
  assert.throws(()=>verifyTensorRowReuse(modified,m,k,plan.representatives),/bitwise equal/);
  assert.equal(planTensorRowReuse(modified,m,k,n).evidence.uniqueRows,5);
  const zero=new Float32Array(m*k);bits(zero)[k+7]=0x80000000;bits(zero)[2*k+7]=0x7fc00001;bits(zero)[3*k+7]=0x7fc00002;
  const z=planTensorRowReuse(zero,m,k,n);
  assert.equal(z.evidence.uniqueRows,4);assert.equal(z.representatives[1],1);assert.equal(z.representatives[2],2);assert.equal(z.representatives[3],3);
  const collisions=new Float32Array(m*k);for(let i=0;i<m;i++)collisions[i*k+7]=i;
  assert.equal(planTensorRowReuse(collisions,m,k,n),undefined);
  assert.equal(planTensorRowReuse(fixture(m,k,n,m).a,m,k,n),undefined);
});
test("ordinary, prepared and generated WASM matmul eliminate only bitwise repeated rows",()=>{
  const {a,w,m,k,n,source}=fixture(32,65,67),model=compileNativeTensor(source);
  const baseline=runNativeTensor(model,{a,w},{backend:"js",reuseRows:false,outputFormat:"f32"});
  const expectedProducts=m*k*n,actualProducts=4*k*n;
  for(const backend of tensorBackendCapabilities().supported){
    const original=runNativeTensor(model,{a,w},{backend,reuseRows:false,outputFormat:"f32"});
    const fast=runNativeTensor(model,{a,w},{backend,outputFormat:"f32"});
    exact(original.outputs.y.data,baseline.outputs.y.data);exact(fast.outputs.y.data,original.outputs.y.data);
    assert.equal(original.metrics.matmulScalarProducts,expectedProducts);
    assert.equal(fast.metrics.matmulScalarProducts,actualProducts);assert.equal(fast.metrics.rowReuse.reusedRows,28);
    for(const compileWasm of [false,true]){
      const executor=prepareNativeTensorExecution(model,{w},{backend,compileWasm});
      const slow=prepareNativeTensorExecution(model,{w},{backend,compileWasm,reuseRows:false});
      for(const input of [a,fixture(m,k,n,m).a,a]){
        const out=executor.run({a:input}),reference=slow.run({a:input});
        exact(out.outputs.y.data,reference.outputs.y.data);
        assert.equal(out.metrics.matmulScalarProducts,input===a?actualProducts:expectedProducts);
        assert.equal(reference.metrics.matmulScalarProducts,expectedProducts);
        if(backend==="wasm-simd"){
          assert.equal(out.metrics.hardware.simdLaneProducts,(input===a?4:m)*k*(n-n%4));
          if(compileWasm)assert.ok(out.metrics.prepared.wasmProgram.nativeOperations);
        }
      }
    }
    assert.equal(compareNativeTensor(model,{a,w},{backend}).mismatches,0);
  }
});
test("nonfinite values, signed zeros, subnormals, overflow and cancellation keep ordered f32 semantics",()=>{
  const {a,w,m,k,n,source}=fixture(32,64,64),raw=bits(a);
  const patterns=[0,0x80000000,1,0x80000001,0x7f800000,0xff800000,0x7fc00001,0x7f7fffff,0x4b800000,0xcb800000];
  for(let i=0;i<m;i++)for(let j=0;j<patterns.length;j++)raw[i*k+j]=patterns[(j+i%4)%patterns.length];
  for(let j=0;j<patterns.length;j++)bits(w)[j]=patterns[j];
  const baseline=runNativeTensor(source,{a,w},{backend:"js",reuseRows:false,outputFormat:"f32"});
  for(const backend of tensorBackendCapabilities().supported){
    const fast=runNativeTensor(source,{a,w},{backend,outputFormat:"f32"});
    const original=runNativeTensor(source,{a,w},{backend,reuseRows:false,outputFormat:"f32"});
    exact(fast.outputs.y.data,original.outputs.y.data);exact(fast.outputs.y.data,baseline.outputs.y.data);
    assert.equal(fast.metrics.rowReuse.uniqueRows,4);
    const prepared=prepareNativeTensorExecution(source,{w},{backend}).run({a});
    exact(prepared.outputs.y.data,baseline.outputs.y.data);
  }
});
test("existing compact weights retain their precise decoded values and direct backend execution",()=>{
  const {a,w,k,n,source}=fixture(32,64,64);
  const raw=Buffer.alloc(k*n*4);
  for(let j=0;j<n;j++)for(let t=0;t<k;t++)raw.writeFloatLE(w[t*n+j],(j*k+t)*4);
  const weights=[...["fp16","bf16","int8","int4"].map(format=>packNativeTensorWeights(w,{shape:[k,n],format,...(format.startsWith("int")?{groupSize:32}:{})})),createNativeTensorGGMLWeights(raw,{shape:[k,n],format:"ggml-f32"})];
  for(const weight of weights){
    const reference=runNativeTensor(source,{a,w:decodeNativeTensorWeights(weight)},{backend:"js",reuseRows:false,outputFormat:"f32"});
    for(const backend of tensorBackendCapabilities().supported){
      const options={backend,outputFormat:"f32"},base=runNativeTensor(source,{a,w:weight},{...options,reuseRows:false}),fast=runNativeTensor(source,{a,w:weight},options);
      exact(fast.outputs.y.data,base.outputs.y.data);exact(fast.outputs.y.data,reference.outputs.y.data);
      assert.equal(fast.metrics.packedWeights.directInputs,1);assert.equal(fast.metrics.rowReuse.uniqueRows,4);
      exact(prepareNativeTensorExecution(source,{w:weight},options).run({a}).outputs.y.data,reference.outputs.y.data);
    }
  }
});
test("exact row reuse composes across nonlinear graph layers and resident WASM storage",()=>{
  const {a,w,k,n,m}=fixture(32,64,64);
  const source="input a:f32(32,64);input w:f32(64,64);input b:f32(64);input e:f32(); let z=rmsnorm(silu(matmul(a,w)),b,e);output y=matmul(z,w);output hidden=z;";
  const parameters={w:createNativeTensorParameter([k,n],w),b:createNativeTensorParameter([n],new Float32Array(n).fill(1)),e:createNativeTensorParameter([],[1e-5])};
  const expected=runNativeTensor(source,{a,...parameters},{backend:"js",reuseRows:false,outputFormat:"f32"});
  for(const backend of tensorBackendCapabilities().supported){
    const output=prepareNativeTensorExecution(source,parameters,{backend}).run({a});
    exact(output.outputs.y.data,expected.outputs.y.data);exact(output.outputs.hidden.data,expected.outputs.hidden.data);
    assert.equal(output.metrics.rowReuse.kernels,2);assert.equal(output.metrics.matmulScalarProducts,2*4*k*n);
  }
  if(tensorBackendCapabilities().supported.includes("wasm-simd")){
    const pool=createNativeTensorWasmResidency(Object.values(parameters));
    const output=prepareNativeTensorExecution(source,parameters,{backend:"wasm-simd",wasmResidency:pool}).run({a});
    exact(output.outputs.y.data,expected.outputs.y.data);exact(output.outputs.hidden.data,expected.outputs.hidden.data);
    assert.equal(output.metrics.rowReuse.kernels,2);
  }
});
test("existing CLI and MCP can independently disable row reuse for exact A/B verification",async()=>{
  const {a,w,source}=fixture(16,64,64),dir=mkdtempSync(join(tmpdir(),"gs-exact-rows-")),
    model=join(dir,"model.gs"),input=join(dir,"inputs.json"),root=fileURLToPath(new URL("../",import.meta.url)),client=new Client({name:"gs-row-reuse-test",version:"1.0.0"}),
    bindings={a:Array.from(a),w:Array.from(w)};
  try{
    writeFileSync(model,source);writeFileSync(input,JSON.stringify(bindings));
    const cli=(...flags)=>JSON.parse(execFileSync(process.execPath,[join(root,"src/cli.mjs"),"native-tensor-run",model,input,"--backend","js",...flags],{encoding:"utf8"}));
    const fast=cli(),slow=cli("--no-row-reuse");assert.deepEqual(fast.outputs,slow.outputs);assert.equal(fast.metrics.rowReuse.reusedRows,12);assert.equal(slow.metrics.rowReuse,undefined);
    await client.connect(new StdioClientTransport({command:process.execPath,args:[join(root,"src/mcp-stdio.mjs"),"--native-tensor",model,"--evolution-store",join(dir,"research")]}));
    const call=async(name,args)=>{const r=await client.callTool({name,arguments:args});assert.ok(!r.isError,JSON.stringify(r));return r.structuredContent;};
    assert.deepEqual((await call("gs_tensor_run",{bindings,backend:"js",reuseRows:false})).outputs,fast.outputs);
    const r=await call("gs_tensor_run",{bindings,backend:"js"});assert.equal(r.metrics.rowReuse.reusedRows,12);
    assert.equal((await call("gs_tensor_compare",{bindings,backend:"js"})).mismatches,0);
  }finally{await client.close();rmSync(dir,{recursive:true,force:true});}
});

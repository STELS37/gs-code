import test from "node:test";
import assert from "node:assert/strict";
import {mkdtempSync,writeFileSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {fileURLToPath} from "node:url";
import {execFileSync} from "node:child_process";
import {Client} from "../src/zero-dep-mcp-client.mjs";
import {StdioClientTransport} from "../scripts/dev-js-tests/stdio-fixture.mjs";
import {createNativeTensorParameter,compileNativeTensor,runNativeTensor,serializeNativeTensorResult} from "../src/native-tensor.mjs";
import {tensorBackendCapabilities,isTensorLinearBackend} from "../src/native-tensor-backend.mjs";
import {packNativeTensorWeights,decodeNativeTensorWeights} from "../src/native-tensor-packed.mjs";
import {createNativeTensorKVCache,serializeNativeTensorKVResult,nativeTensorKVCapabilities} from "../src/native-tensor-kv.mjs";
import {compileNativeTensorDecoder,nativeTensorDecoderParameterShapes,createNativeTensorDecoderSession,describeNativeTensorDecoderSessions,serializeNativeTensorDecoderStep} from "../src/native-tensor-decoder.mjs";
const f=Math.fround,cfg={hiddenSize:8,queryHeads:2,kvHeads:1,headWidth:4,intermediateSize:12,pageTokens:3,epsilon:1e-5,ropeTheta:10000};
let seed=0x169418;
const numbers=(n,scale=1)=>Array.from({length:n},()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return f((seed/2**32-.5)*2*scale);});
const layer=()=>Object.fromEntries(Object.entries(nativeTensorDecoderParameterShapes(cfg)).map(([name,shape])=>{
  const n=shape.reduce((a,b)=>a*b,1);return [name,name.endsWith("Norm")?numbers(n,.1).map(x=>f(1+x)):numbers(n,.2)];
}));
function mm(a,b,m,k,n){
  const out=[];
  for(let i=0;i<m;i++)for(let j=0;j<n;j++){
    let sum=0;for(let t=0;t<k;t++)sum=f(sum+f(a[i*k+t]*b[t*n+j]));out.push(sum);
  }
  return out;
}
function norm(a,w,m,h,epsilon){
  const result=[];
  for(let i=0;i<m;i++){
    let sum=0;for(let j=0;j<h;j++)sum=f(sum+f(a[i*h+j]**2));
    const denom=f(Math.sqrt(f(f(sum/h)+f(epsilon))));
    for(let j=0;j<h;j++)result.push(f(f(a[i*h+j]/denom)*w[j]));
  }
  return result;
}
function rotate(a,m,heads,d,theta){
  const result=[...a];
  for(let i=0;i<m;i++)for(let h=0;h<heads;h++)for(let j=0;j<d/2;j++){
    const pos=(i*heads+h)*d+j,other=pos+d/2,angle=i*theta**(-2*j/d),c=f(Math.cos(angle)),s=f(Math.sin(angle));
    result[pos]=f(f(a[pos]*c)-f(a[other]*s));
    result[other]=f(f(a[other]*c)+f(a[pos]*s));
  }
  return result;
}
function oracle(x,layers,c=cfg){
  const h=c.hiddenSize,d=c.headWidth,Q=c.queryHeads,K=c.kvHeads,I=c.intermediateSize,m=x.length/h;
  for(const p of layers){
    const z=norm(x,p.attentionNorm,m,h,c.epsilon);
    const q=rotate(mm(z,p.wq,m,h,Q*d),m,Q,d,c.ropeTheta);
    const k=rotate(mm(z,p.wk,m,h,K*d),m,K,d,c.ropeTheta);
    const v=mm(z,p.wv,m,h,K*d),context=[];
    for(let i=0;i<m;i++)for(let head=0;head<Q;head++){
      const kh=Math.floor(head/(Q/K)),scores=[];
      for(let t=0;t<=i;t++){
        let dot=0;for(let j=0;j<d;j++)dot=f(dot+f(q[(i*Q+head)*d+j]*k[(t*K+kh)*d+j]));
        scores.push(f(dot*f(1/Math.sqrt(d))));
      }
      const max=Math.max(...scores),exps=scores.map(s=>f(Math.exp(f(s-max))));
      let total=0;for(const e of exps)total=f(total+e);
      const weights=exps.map(e=>f(e/total));
      for(let j=0;j<d;j++){
        let sum=0;for(let t=0;t<=i;t++)sum=f(sum+f(weights[t]*v[(t*K+kh)*d+j]));context.push(sum);
      }
    }
    const projected=mm(context,p.wo,m,Q*d,h),residual=x.map((a,i)=>f(a+projected[i]));
    const z2=norm(residual,p.ffnNorm,m,h,c.epsilon),gate=mm(z2,p.gate,m,h,I),up=mm(z2,p.up,m,h,I);
    const activated=gate.map((a,i)=>f(f(a/f(1+f(Math.exp(-a))))*up[i]));
    const down=mm(activated,p.down,m,I,h);
    x=residual.map((a,i)=>f(a+down[i]));
  }
  return x;
}
const caps=tensorBackendCapabilities();
test("resident dense bindings are immutable, host-borrowed and explicitly copied only for arena or exported parameter",()=>{
  const source="input w:f32(2,2);input x:f32(2,2);output original=w;output y=add(w,x);";
  const w0=new Float32Array([1,2,3,4]),w=createNativeTensorParameter([2,2],w0),x=[2,3,4,5],model=compileNativeTensor(source);
  assert.equal(createNativeTensorParameter([2,2],w),w);
  assert.equal(createNativeTensorParameter([2,2],[1,2,3,4]).identity,w.identity);
  w0.fill(999);
  for(const backend of caps.supported){
    const result=runNativeTensor(model,{w,x},{backend,outputFormat:"f32"});
    const expected=runNativeTensor(model,{w:[1,2,3,4],x},{backend:"js"});
    assert.deepEqual(serializeNativeTensorResult(result).outputs,expected.outputs);
    assert.equal(result.metrics.estimated.allocatedBytes,result.metrics.allocatedBytes);
    assert.equal(result.metrics.estimated.peakLiveBytes,result.metrics.peakLiveBytes);
    assert.equal(result.metrics.residentParameters.parameterCopyBytes,isTensorLinearBackend(backend)?16:0);
    assert.equal(result.metrics.residentParameters.parameterOutputCopyBytes,isTensorLinearBackend(backend)?0:16);
    result.outputs.original.data.fill(0);
    assert.deepEqual(runNativeTensor(model,{w,x},{backend:"js"}).outputs.original.data,[1,2,3,4]);
  }
  const y=runNativeTensor("input w:f32(2,2);output y=relu(w);",{w},{backend:"js",outputFormat:"f32"});
  y.outputs.y.data.fill(100);assert.equal(y.metrics.inPlaceReuses,0);
  assert.deepEqual(runNativeTensor("input w:f32(2,2);output y=w;",{w}).outputs.y.data,[1,2,3,4]);
  assert.throws(()=>runNativeTensor("input w:f32(1,4);output y=w;",{w}),/parameter shape mismatch/);
});
test("causal prefix mode removes future value arithmetic without changing dense-mask contract",()=>{
  const cache=createNativeTensorKVCache({kvHeads:1,keyWidth:1,pageTokens:1});
  cache.append([1,1],[3,"Infinity"]);
  const prefix=serializeNativeTensorKVResult(cache.attend([1,1],{maskMode:"prefix",backend:"js"}));
  const dense=serializeNativeTensorKVResult(cache.attend([1,1],{backend:"js"}));
  assert.deepEqual(prefix.data,[3,"Infinity"]);assert.deepEqual(dense.data,["NaN","Infinity"]);
  assert.equal(prefix.metrics.valueProducts,3);assert.equal(dense.metrics.valueProducts,4);
  assert.deepEqual(serializeNativeTensorKVResult(cache.attend([1],{maskMode:"prefix",offset:-10})).data,["NaN"]);
});
test("two-layer GQA/RoPE/SwiGLU decoder matches independent scalar oracle across chunk partitions and hardware",()=>{
  const layers=[layer(),layer()],x=numbers(7*cfg.hiddenSize),expected=oracle(x,layers),model=compileNativeTensorDecoder({config:cfg,layers});
  const backends=nativeTensorKVCapabilities().backends;
  for(const backend of backends)for(const chunks of [[7],[3,1,3],[1,1,1,1,1,1,1]]){
    const session=createNativeTensorDecoderSession(model),actual=[];let offset=0;
    for(const n of chunks){
      const step=session.step(x.slice(offset*cfg.hiddenSize,(offset+n)*cfg.hiddenSize),{backend});
      actual.push(...step.data);offset+=n;
      assert.equal(step.metrics.evaluatedLayerRows,n*layers.length);
      assert.equal(step.metrics.parameterCopyBytes,0);
      assert.equal(step.metrics.qkvScalarProducts,n*layers.length*cfg.hiddenSize*(cfg.queryHeads+2*cfg.kvHeads)*cfg.headWidth);
    }
    assert.deepEqual(actual,expected,backend+" "+chunks);
    assert.equal(session.describe().length,7);
    assert.equal(session.describe().evaluatedTokenRows,14);
  }
});
test("packed decoder parameters reuse the same graph and exact decoded arithmetic",()=>{
  const dense=[layer(),layer()],decoded=[],packed=[];
  for(const source of dense){
    const p={},d={};
    for(const [name,shape] of Object.entries(nativeTensorDecoderParameterShapes(cfg))){
      if(shape.length===1){p[name]=d[name]=source[name];continue;}
      const format=name==="wv"?"bf16":name==="gate"?"int4":name==="down"?"fp16":"int8";
      p[name]=packNativeTensorWeights(source[name],{shape,format});
      d[name]=Array.from(decodeNativeTensorWeights(p[name]));
    }
    packed.push(p);decoded.push(d);
  }
  const x=numbers(5*cfg.hiddenSize),model=compileNativeTensorDecoder({config:cfg,layers:packed}),session=createNativeTensorDecoderSession(model);
  const step=session.step(x);
  assert.deepEqual([...step.data],oracle(x,decoded));
  assert.equal(step.metrics.packedMatmulCalls,14);
  assert.ok(model.parameterBytes<model.denseEquivalentBytes);
  assert.equal(step.metrics.parameterCopyBytes,0);
});
test("decoder context forks share parameters and KV pages; transactional failure, truncate and revision preserve identity",()=>{
  const layers=[layer(),layer()],model=compileNativeTensorDecoder({config:cfg,layers}),a=createNativeTensorDecoderSession(model);
  const prefix=numbers(5*cfg.hiddenSize),left=numbers(cfg.hiddenSize),right=numbers(cfg.hiddenSize);
  a.step(prefix);const before=a.describe(),b=a.fork({expectedRevision:before.revision});
  const shared=describeNativeTensorDecoderSessions([a,b]);
  assert.equal(shared.parameterBytes,model.parameterBytes);assert.equal(shared.sharedParameterSavingsBytes,model.parameterBytes);
  assert.equal(shared.cache.reservedBytes,before.cache.reservedBytes);
  assert.throws(()=>a.step(left,{attentionBackend:"invalid"}),/unknown tensor backend/);
  assert.deepEqual(a.describe(),before);
  assert.throws(()=>a.step(left,{expectedRevision:0}),/stale revision/);
  assert.deepEqual([...a.step(left).data],oracle([...prefix,...left],layers).slice(-cfg.hiddenSize));
  assert.deepEqual([...b.step(right).data],oracle([...prefix,...right],layers).slice(-cfg.hiddenSize));
  b.truncate(3);assert.equal(b.describe().length,3);assert.equal(a.describe().length,6);
  assert.deepEqual([...b.step(right).data],oracle([...prefix.slice(0,3*cfg.hiddenSize),...right],layers).slice(-cfg.hiddenSize));
});
test("future exceptional hidden values cannot contaminate earlier decoder outputs",()=>{
  const layers=[layer(),layer()],model=compileNativeTensorDecoder({config:cfg,layers}),x=numbers(cfg.hiddenSize),bad=["Infinity",...numbers(cfg.hiddenSize-1)];
  const a=serializeNativeTensorDecoderStep(createNativeTensorDecoderSession(model).step([...x,...bad],{backend:"js"}));
  const b=serializeNativeTensorDecoderStep(createNativeTensorDecoderSession(model).step(x,{backend:"js"}));
  assert.deepEqual(a.data.slice(0,cfg.hiddenSize),b.data);
  assert.ok(a.data.slice(cfg.hiddenSize).includes("NaN"));
});

test("CLI and independent MCP client reuse a loaded decoder model across contexts",async t=>{
  const root=fileURLToPath(new URL("../",import.meta.url)),dir=mkdtempSync(join(tmpdir(),"gs-decoder-"));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const layers=[layer(),layer()],a=numbers(2*cfg.hiddenSize),b=numbers(cfg.hiddenSize),expected=oracle([...a,...b],layers);
  const modelPath=join(dir,"model.json"),stepsPath=join(dir,"steps.json");
  writeFileSync(modelPath,JSON.stringify({config:cfg,layers}));
  writeFileSync(stepsPath,JSON.stringify([{hidden:a,backend:"js",expectedRevision:0},{hidden:b,backend:"js",expectedRevision:1}]));
  const cli=JSON.parse(execFileSync(process.execPath,[join(root,"src/cli.mjs"),"native-tensor-decoder",modelPath,stepsPath],{encoding:"utf8"}));
  assert.deepEqual(cli.steps.flatMap(s=>s.data),expected);assert.equal(cli.state.length,3);
  const client=new Client({name:"resident-decoder-test",version:"1.0.0"});
  await client.connect(new StdioClientTransport({command:process.execPath,args:[join(root,"src/mcp-stdio.mjs"),"--native-tensor",join(root,"examples/native-tensor-transformer.gs")],env:{GS_CODE_EVOLUTION_STORE:join(dir,"research")}}));
  try{
    assert.ok((await client.listTools()).tools.some(x=>x.name==="gs_tensor_decoder"));
    const call=async request=>{const r=await client.callTool({name:"gs_tensor_decoder",arguments:{request}});assert.notEqual(r.isError,true,JSON.stringify(r));return r.structuredContent;};
    const loaded=await call({op:"load",config:cfg,layers});
    assert.equal(loaded.description.identity,cli.model.identity);
    const ctx=await call({op:"open",model:loaded.model});
    const first=await call({op:"step",context:ctx.context,hidden:a,backend:"js",expectedRevision:0});
    assert.deepEqual(first.data,expected.slice(0,a.length));
    const fork=await call({op:"fork",context:ctx.context,expectedRevision:1});
    const sharing=await call({op:"describe"});
    assert.equal(sharing.sharing.parameterBytes,loaded.description.parameterBytes);
    assert.equal(sharing.sharing.sharedParameterSavingsBytes,loaded.description.parameterBytes);
    await call({op:"releaseModel",model:loaded.model});
    const next=await call({op:"step",context:fork.context,hidden:b,backend:"js"});
    assert.deepEqual(next.data,expected.slice(a.length));
    assert.equal((await call({op:"describe",context:ctx.context})).state.length,2);
    assert.equal((await call({op:"releaseContext",context:fork.context})).released,true);
  }finally{await client.close();}
});

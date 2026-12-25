import test from "node:test";
import assert from "node:assert/strict";
import {mkdtempSync,writeFileSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {fileURLToPath} from "node:url";
import {execFileSync} from "node:child_process";
import {planNativeDevicePlacement,traceNativeDevicePlacement,verifyNativeDevicePlacement} from "../src/native-device-placement.mjs";
import {compileNativeTensor,runNativeTensor,calibrateNativeTensorLocalPlacement,planNativeTensorLocalPlacement,
  prepareNativeTensorLocalPlacement,runNativeTensorLocalPlacement,createNativeTensorParameter} from "../src/native-tensor.mjs";
import {tensorBackendCapabilities} from "../src/native-tensor-backend.mjs";
import {createNativeResourcePool} from "../src/native-resources.mjs";

const model=compileNativeTensor("input x:f32(4,16);input w:f32(16,16);input v:f32(16,16);let a=matmul(x,w);let b=relu(a);let c=matmul(b,v);output y=relu(c);"),
  caps=tensorBackendCapabilities(),wasm=caps.supported.includes("wasm-simd"),
  bytes=n=>n.shape.reduce((a,b)=>a*b,4),
  bindings=seed=>Object.fromEntries(model.inputs.map((n,j)=>[n.name,Float32Array.from({length:bytes(n)/4},(_,i)=>Math.fround(Math.sin(i*.17+seed+j)*.3))])),
  links=[{from:"host",to:"linear",latencyNs:0,nsPerByte:1},{from:"linear",to:"host",latencyNs:0,nsPerByte:1}],
  bits=a=>Buffer.from(a.buffer,a.byteOffset,a.byteLength),
  exact=(a,b)=>{assert.deepEqual(Object.keys(a.outputs),Object.keys(b.outputs));for(const name of Object.keys(a.outputs)){
    assert.deepEqual(a.outputs[name].shape,b.outputs[name].shape);assert.ok(bits(a.outputs[name].data).equals(bits(b.outputs[name].data)),name);
  }};
function costs(mode,{alternatives=false}={}){
  let relu=0;
  return Object.fromEntries(model.graph.nodes.flatMap((node,id)=>{
    if(node.op==="tensor-input")return [];
    const chosen=node.op==="matmul"?"wasm-simd":++relu===1&&mode==="mapped"?"js@linear":"js";
    const choices=[{engine:chosen,computeNs:1}];
    if(alternatives&&chosen!=="js")choices.push({engine:"js",computeNs:10000000});
    return [[id,choices]];
  }));
}
test("measured transfer extents and independently verified allocation events",()=>{
  const numericPolicy=model.numericPolicy,problem={numericPolicy,
    domains:[{id:"h",capacityBytes:128},{id:"l",capacityBytes:128}],
    engines:[{id:"simd",available:true,numericPolicy,outputDomain:"l",readDomains:["l"]}],
    links:[{from:"h",to:"l",latencyNs:1000,nsPerByte:100,extents:[{bytes:32,ns:7}]},
      {from:"l",to:"h",latencyNs:1000,nsPerByte:100,extents:[{bytes:32,ns:9}]}],
    inputs:[{id:"x",domain:"h",bytes:32}],
    operations:[{id:"y",bytes:32,args:["x"],choices:[{engine:"simd",computeNs:2,scratchBytes:4}]}],
    outputs:[{id:"y",domain:"h"}]};
  const plan=planNativeDevicePlacement(problem),trace=traceNativeDevicePlacement(problem,plan);
  assert.equal(plan.estimatedNs,18);assert.equal(plan.transferNs,16);assert.equal(plan.peakBytes.l,68);
  assert.equal(trace.evidence.placementHash,verifyNativeDevicePlacement(problem,plan).placementHash);
  assert.deepEqual(trace.events.filter(e=>e.kind==="copy").map(e=>e.bytes),[32,32]);
  assert.deepEqual(trace.events.filter(e=>e.kind.startsWith("scratch")).map(e=>e.kind),["scratch-begin","scratch-end"]);
  assert.throws(()=>traceNativeDevicePlacement(problem,{...plan,transferBytes:0}),/cost receipt/);
  assert.throws(()=>planNativeDevicePlacement({...problem,links:[{...problem.links[0],extents:[{bytes:32,ns:1},{bytes:32,ns:2}]}]}),/measured transfer extent/);
});
test("physical candidate evaluation retains lower memory alternatives at the same live frontier",()=>{
  const numericPolicy=model.numericPolicy,problem={numericPolicy,domains:[{id:"h",capacityBytes:128},{id:"l",capacityBytes:128}],
    engines:[{id:"cpu",available:true,numericPolicy,readDomains:["h","l"],outputDomain:"h"},
      {id:"simd",available:true,numericPolicy,readDomains:["l"],outputDomain:"l"}],
    links:[{from:"h",to:"l",latencyNs:0,nsPerByte:0},{from:"l",to:"h",latencyNs:0,nsPerByte:0}],
    inputs:[{id:"x",domain:"h",bytes:32}],
    operations:[{id:"a",bytes:32,args:["x"],choices:[{engine:"cpu",computeNs:100},{engine:"simd",computeNs:1}]},
      {id:"y",bytes:32,args:["a"],choices:[{engine:"cpu",computeNs:1}]}],outputs:[{id:"y",domain:"h"}]};
  assert.equal(planNativeDevicePlacement(problem).actions[0].engine,"simd");
  const memory=planNativeDevicePlacement(problem,{evaluate:c=>c.peakBytes.l?undefined:0});
  assert.equal(memory.actions[0].engine,"cpu");assert.equal(memory.physicalSelection.rejected,1);
  const economy=planNativeDevicePlacement(problem,{evaluate:c=>c.peakBytes.l?1000:0});
  assert.equal(economy.actions[0].engine,"cpu");assert.equal(economy.physicalSelection.penaltyNs,0);
});
test("real mixed kernels share mapped memory and remove a round-trip without changing bits",{skip:!wasm},()=>{
  const input=bindings(1),original=Object.fromEntries(Object.entries(input).map(([k,v])=>[k,v.slice()])),
    mapped=prepareNativeTensorLocalPlacement(model,{kernelCosts:costs("mapped"),links,resources:false}),
    separated=prepareNativeTensorLocalPlacement(model,{kernelCosts:costs("separated"),links,resources:false}),
    m=mapped.describe(),s=separated.describe();
  assert.deepEqual(m.actions.map(a=>a.engine),["wasm-simd","js@linear","wasm-simd","js"]);
  assert.deepEqual(s.actions.map(a=>a.engine),["wasm-simd","js","wasm-simd","js"]);
  assert.equal(s.transferBytes-m.transferBytes,4*16*4);
  assert.equal(m.actions.at(-1).reads[0].domain,"linear");
  assert.equal(m.actions.at(-1).copies.length,0);
  assert.equal(m.local.layouts.host.evidence.status,"verified");assert.equal(m.local.layouts.linear.evidence.status,"verified");
  for(const seed of [1,2,3]){
    const b=seed===1?input:bindings(seed),reference=runNativeTensor(model,b,{backend:"js",reuseBuffers:false,outputFormat:"f32"});
    const a=mapped.run(b,{outputFormat:"f32"}),c=separated.run(b,{outputFormat:"f32"});
    exact(a,reference);exact(c,reference);
    assert.equal(a.metrics.devicePlacement.transferBytes,m.transferBytes);
    assert.equal(c.metrics.devicePlacement.transferBytes,s.transferBytes);
    assert.ok(a.metrics.devicePlacement.hardware["wasm-simd"].simdMatmulCalls>=2);
  }
  for(const k of Object.keys(input))assert.ok(bits(input[k]).equals(bits(original[k])));
  assert.ok(Object.isFrozen(m.local.layouts.host));
});
test("shared RAM and eviction utility select and reselect actual host or linear plans",{skip:!wasm},()=>{
  const pool=createNativeResourcePool({maxBytes:96*1024,policy:"adaptive",halfLife:100000}),
    options={kernelCosts:costs("mapped",{alternatives:true}),links,resources:pool},
    prepared=prepareNativeTensorLocalPlacement(model,options),input=bindings(7),
    reference=runNativeTensor(model,input,{backend:"js",reuseBuffers:false,outputFormat:"f32"});
  assert.ok(prepared.describe().local.reservedLinearBytes>=65536);
  const pinned=pool.reserveWorkspace("proof",80*1024);
  assert.equal(pinned.status,"reserved");
  try{
    const r=prepared.run(input,{outputFormat:"f32"});exact(r,reference);
    assert.equal(r.metrics.devicePlacement.replanned,true);assert.equal(prepared.describe().local.reservedLinearBytes,0);
    assert.equal(pool.stats().pinnedBytes,80*1024);
  }finally{pinned.release();}
  const free=prepared.run(input,{outputFormat:"f32"});exact(free,reference);
  assert.equal(free.metrics.devicePlacement.replanned,true);
  assert.ok(prepared.describe().local.reservedLinearBytes>=65536);
  const hot=pool.register("valuable-cache",()=>0,{atomic:true,retainHistory:true});
  hot.run(()=>{hot.reserve(80*1024);hot.observe(1e10);});
  try{
    const selected=planNativeTensorLocalPlacement(model,options);
    assert.equal(selected.local.reservedLinearBytes,0);
    const r=prepared.run(input,{outputFormat:"f32"});exact(r,reference);
    assert.equal(pool.stats().estimatedBytes,80*1024);
    assert.equal(prepared.describe().local.reservedLinearBytes,0);
  }finally{hot.close();}
  assert.equal(pool.stats().pinnedBytes,0);
  const tiny=planNativeTensorLocalPlacement(model,{...options,workspaceCapacityBytes:16});
  assert.equal(tiny.status,"no-plan-found");
});
test("a measured profile is graph/environment specific, immutable, and valid on held-out dense bindings",()=>{
  const pool=createNativeResourcePool({maxBytes:4*1024*1024}),profile=calibrateNativeTensorLocalPlacement(model,bindings(11),{samples:3,resources:pool});
  assert.equal(profile.schema,"gs-code/local-tensor-placement-profile-v1");
  assert.ok(profile.checkedValues>0&&profile.measuredKernels>=4);assert.equal(pool.stats().estimatedBytes,0);
  assert.ok(Object.isFrozen(profile.kernelCosts));
  if(wasm)assert.ok(profile.links.every(l=>l.extents.length>0&&l.extents.every(e=>e.bytes>0&&e.ns>0)));
  const portable=JSON.parse(JSON.stringify(profile)),prepared=prepareNativeTensorLocalPlacement(model,{profile:portable,resources:pool});
  for(const seed of [91,92]){
    const b=bindings(seed),reference=runNativeTensor(model,b,{backend:"js",reuseBuffers:false,outputFormat:"f32"});
    exact(prepared.run(b,{outputFormat:"f32"}),reference);
  }
  const altered=structuredClone(portable);Object.values(altered.kernelCosts)[0][0].computeNs+=1;
  assert.throws(()=>planNativeTensorLocalPlacement(model,{profile:altered}),/profile identity mismatch/);
  assert.throws(()=>planNativeTensorLocalPlacement("input z:f32(4);output y=relu(z);",{profile}),/incompatible local placement profile/);
  assert.throws(()=>prepared.run({...bindings(1),x:[0]}),/wrong input length/);
  assert.equal(pool.stats().pinnedBytes,0);
  const unavailable=Object.fromEntries(Object.keys(profile.kernelCosts).map(k=>[k,[{engine:"imaginary-gpu",computeNs:0}]]));
  assert.throws(()=>planNativeTensorLocalPlacement(model,{kernelCosts:unavailable,links}),/no eligible local kernel/);
  const host=calibrateNativeTensorLocalPlacement(model,bindings(1),{samples:3,linearCapacityBytes:0,resources:pool});
  assert.ok(Object.values(host.kernelCosts).flat().every(c=>!c.engine.includes("@linear")&&c.engine!=="wasm-simd"));
});
test("output projection and immutable dense parameter handles preserve input/output semantics",()=>{
  const graph=compileNativeTensor("input x:f32(4);input ignored:f32(4);output a=relu(x);output b=relu(ignored);output c=x;"),
    x=createNativeTensorParameter([4],["-0","NaN","Infinity",-2]),
    input={x},profile=calibrateNativeTensorLocalPlacement(graph,input,{outputs:["a","c"],samples:3,linearCapacityBytes:0,resources:false});
  const r=runNativeTensorLocalPlacement(graph,input,{profile,resources:false});
  const reference=runNativeTensor(graph,input,{outputs:["a","c"],backend:"js",reuseBuffers:false});
  assert.deepEqual(r.outputs,reference.outputs);
  assert.equal(r.outputs.c.data[0],"-0");assert.equal(r.outputs.c.data[1],"NaN");
});
test("CLI and existing tensor MCP expose measured profiles and execute selected local schedules",async()=>{
  const {Client}=await import("../src/zero-dep-mcp-client.mjs"),{StdioClientTransport}=await import("../scripts/dev-js-tests/stdio-fixture.mjs");
  const dir=mkdtempSync(join(tmpdir(),"gs-local-placement-")),file=join(dir,"model.gs"),input=join(dir,"input.json"),profilePath=join(dir,"profile.json"),
    root=fileURLToPath(new URL("../",import.meta.url)),cli=join(root,"src/cli.mjs"),
    source="input x:f32(4,4);input w:f32(4,4);output y=relu(matmul(x,w));",
    b={x:Array.from({length:16},(_,i)=>i/16),w:Array.from({length:16},(_,i)=>(i-8)/16)},
    reference=runNativeTensor(source,b,{backend:"js",reuseBuffers:false});
  const client=new Client({name:"local-placement-test",version:"1"});
  try{
    writeFileSync(file,source);writeFileSync(input,JSON.stringify(b));
    const invoke=(...args)=>JSON.parse(execFileSync(process.execPath,[cli,...args],{encoding:"utf8"}));
    const profile=invoke("native-tensor-placement-profile",file,input,"--samples","3");
    writeFileSync(profilePath,JSON.stringify(profile));
    const plan=invoke("native-tensor-ir",file,"--placement-profile",profilePath).devicePlacement;
    assert.equal(plan.status,"planned");
    const r=invoke("native-tensor-run",file,input,"--placement-profile",profilePath);
    assert.deepEqual(r.outputs,reference.outputs);
    await client.connect(new StdioClientTransport({command:process.execPath,args:[join(root,"src/mcp-stdio.mjs"),"--native-tensor",file,"--evolution-store",join(dir,"research")]}));
    const measured=await client.callTool({name:"gs_tensor_placement_profile",arguments:{bindings:b,samples:3}});
    assert.notEqual(measured.isError,true,JSON.stringify(measured));
    const localPlacement={profile:measured.structuredContent};
    const described=await client.callTool({name:"gs_tensor_describe",arguments:{includeGraph:false,localPlacement}});
    assert.notEqual(described.isError,true,JSON.stringify(described));
    const result=await client.callTool({name:"gs_tensor_run",arguments:{bindings:b,localPlacement}});
    assert.notEqual(result.isError,true,JSON.stringify(result));assert.deepEqual(result.structuredContent.outputs,reference.outputs);
    assert.equal(result.structuredContent.metrics.devicePlacement.placementHash,described.structuredContent.devicePlacement.evidence.placementHash);
  }finally{await client.close();rmSync(dir,{recursive:true,force:true});}
});

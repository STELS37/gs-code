import test from "node:test";
import assert from "node:assert/strict";
import {planNativeDevicePlacement,verifyNativeDevicePlacement} from "../src/native-device-placement.mjs";
import {compileNativeTensor,planNativeTensorDevices,runNativeTensor,prepareNativeTensorExecution,planNativeTensorPreparedExecution,createNativeTensorParameter,createNativeTensorMemo,createNativeTensorWasmResidency} from "../src/native-tensor.mjs";
import {tensorBackendCapabilities} from "../src/native-tensor-backend.mjs";
import {packNativeTensorWeights} from "../src/native-tensor-packed.mjs";
const model=compileNativeTensor("input x:f32(4);output y=relu(relu(x));"),numericPolicy=model.numericPolicy;
const engine=(id,domain,readDomains=[domain],extra={})=>({id,available:true,numericPolicy,outputDomain:domain,readDomains,...extra});
const c=(engine,computeNs,scratchBytes=0)=>({engine,computeNs,scratchBytes});
const d=(id,capacityBytes,pinnedBytes=0)=>({id,capacityBytes,pinnedBytes});
const base=()=>({numericPolicy,domains:[d("host",256),d("other",256)],engines:[engine("cpu","host"),engine("device","other")],
  links:[{from:"host",to:"other",latencyNs:100,nsPerByte:1},{from:"other",to:"host",latencyNs:100,nsPerByte:1}],
  inputs:[{id:"x",domain:"host",bytes:32}],
  operations:[{id:"a",args:["x"],bytes:32,choices:[c("cpu",200),c("device",1)]},
    {id:"b",args:["a"],bytes:32,choices:[c("cpu",200),c("device",1)]}],
  outputs:[{id:"b",domain:"host"}]});
test("device placement optimizes a whole chain, not individual operator latency",()=>{
  const p=base(),r=planNativeDevicePlacement(p);
  assert.equal(r.status,"planned");assert.deepEqual(r.actions.map(a=>a.engine),["device","device"]);
  assert.equal(r.transferBytes,64);assert.equal(r.estimatedNs,266);
  assert.deepEqual(r.peakBytes,{host:32,other:64});
  assert.equal(verifyNativeDevicePlacement(p,r).placementHash,r.evidence.placementHash);
  p.links.forEach(l=>l.latencyNs=1000);
  const local=planNativeDevicePlacement(p);assert.equal(local.transferBytes,0);assert.equal(local.estimatedNs,400);
  p.engines[1].readDomains.push("host");p.links[1].latencyNs=1;
  const mapped=planNativeDevicePlacement(p);assert.equal(mapped.transferBytes,32);
});
test("replicas are retained for fanout when profitable and capacity permits",()=>{
  const p=base();p.operations=[{id:"a",args:["x"],bytes:32,choices:[c("device",1)]},{id:"b",args:["x","a"],bytes:32,choices:[c("device",1)]}];
  const retained=planNativeDevicePlacement(p);
  assert.equal(retained.transferBytes,64);assert.equal(retained.peakBytes.other,96);
  p.domains[1].capacityBytes=95;
  assert.equal(planNativeDevicePlacement(p).status,"no-plan-found");
  p.domains[1].capacityBytes=96;p.domains[1].pinnedBytes=1;
  assert.equal(planNativeDevicePlacement(p).status,"no-plan-found");
  p.domains[1].pinnedBytes=0;p.engines[1].numericPolicy="approximate";
  assert.equal(planNativeDevicePlacement(p).status,"no-plan-found");
  p.engines[1].numericPolicy=numericPolicy;p.engines[1].available=false;
  assert.equal(planNativeDevicePlacement(p).status,"no-plan-found");
});
test("verification rejects missing copy, wrong engine, false peak and live-value loss",()=>{
  const p=base(),r=planNativeDevicePlacement(p);
  const bad=mutate=>{const x=structuredClone(r);mutate(x);return x;};
  assert.throws(()=>verifyNativeDevicePlacement(p,bad(x=>x.actions[0].copies=[])),/unavailable operand/);
  assert.throws(()=>verifyNativeDevicePlacement(p,bad(x=>x.actions[0].engine="cpu")),/invalid copy|unavailable operand/);
  assert.throws(()=>verifyNativeDevicePlacement(p,bad(x=>x.peakBytes.other=1)),/peak receipt/);
  assert.throws(()=>verifyNativeDevicePlacement(p,bad(x=>x.actions[0].releases=[{id:"a",domain:"other"}])),/last live copy/);
  assert.throws(()=>verifyNativeDevicePlacement(p,bad(x=>x.transferBytes=0)),/cost receipt/);
  assert.throws(()=>verifyNativeDevicePlacement(p,bad(x=>x.exports[0].from=undefined)),/unavailable export/);
});
test("canonical tensor graph projects exact byte extents into shared and separate memory domains",()=>{
  const m=compileNativeTensor("input x:f32(8,16);input w:f32(16,32);let a=matmul(x,w);output y=relu(a);");
  const kernelCosts=Object.fromEntries(m.graph.nodes.map((n,i)=>[i,n.op==="matmul"?[c("cpu",20)]:[c("wasm",5)]]));
  const r=planNativeTensorDevices(m,{domains:[d("host",4096)],engines:[engine("cpu","host"),engine("wasm","host")],
    inputDomains:{x:"host",w:"host"},outputDomain:"host",kernelCosts});
  assert.equal(r.semanticHash,m.semanticHash);assert.equal(r.transferBytes,0);
  assert.deepEqual(r.actions.map(a=>a.engine),["cpu","wasm"]);
  assert.equal(r.peakBytes.host,3584);
  assert.equal(verifyNativeDevicePlacement(r.problem,r).status,"verified");
});
test("shared CPU and compiled WASM engines preserve original packed weights and exact output bits",
  {skip:!tensorBackendCapabilities().supported.includes("wasm-hybrid")},()=>{
  const graph="input x:f32(4,64);input w:f32(64,128);input b:f32(128);let p=matmul(x,w);output y=relu(add(p,b));output p0=p;",
    w=packNativeTensorWeights(Float32Array.from({length:8192},(_,i)=>Math.fround(Math.sin(i)*.2)),{shape:[64,128],format:"fp16"}),
    x=Float32Array.from({length:256},(_,i)=>Math.fround(Math.cos(i))),b=createNativeTensorParameter([128],new Float32Array(128).fill(.1)),
    reference=runNativeTensor(graph,{x,w,b},{backend:"js",outputFormat:"f32"});
  const exact=r=>{for(const k of ["y","p0"])assert.ok(Buffer.from(r.outputs[k].data.buffer,r.outputs[k].data.byteOffset,r.outputs[k].data.byteLength).equals(Buffer.from(reference.outputs[k].data.buffer,reference.outputs[k].data.byteOffset,reference.outputs[k].data.byteLength)));};
  exact(runNativeTensor(graph,{x,w,b},{backend:"wasm-hybrid",outputFormat:"f32"}));
  const memo=createNativeTensorMemo(),residency=createNativeTensorWasmResidency([b]);
  try{
    for(const wasmResidency of [undefined,residency]){
      const options={backend:"wasm-hybrid",wasmResidency,memo},
        plan=planNativeTensorPreparedExecution(graph,{w,b},options),prepared=prepareNativeTensorExecution(graph,{w,b},options),r=prepared.run({x});
      exact(r);assert.equal(r.metrics.hardware.placement.intermediateTransferBytes,0);
      assert.ok(r.metrics.prepared.wasmProgram.nativeOperations>=2);
      assert.equal(r.metrics.prepared.layoutHash,prepared.describe().layoutEvidence.layoutHash);
      assert.equal(r.metrics.prepared.arenaBytes,plan.arenaBytes);
      const cold=prepared.run({x},{memo:undefined});exact(cold);
      const hit=prepared.run({x});exact(hit);assert.equal(hit.metrics.memo.hits,3);
      // Cold use of the explicitly shared native route is also verified
      // independently of any cache populated by another prepared graph.
      const direct=prepareNativeTensorExecution(graph,{w,b},{backend:"wasm-hybrid",wasmResidency}).run({x});
      exact(direct);assert.equal(direct.metrics.hardware.placement.sharedPackedCalls,1);
      assert.equal(direct.metrics.packedWeights.materializedInputs,0);
    }
  }finally{memo.close();}
});

test("transient copies keep a constrained device feasible without losing live values",()=>{
  const p=base();p.domains[1].capacityBytes=96;
  p.inputs.push({id:"y",domain:"host",bytes:32});
  p.operations=[
    {id:"a",args:["x"],bytes:32,choices:[c("device",1)]},
    {id:"b",args:["a","y"],bytes:32,choices:[c("device",1)]},
    {id:"z",args:["x","b"],bytes:32,choices:[c("cpu",1)]}
  ];p.outputs=[{id:"z",domain:"host"}];
  const r=planNativeDevicePlacement(p);
  assert.equal(r.status,"planned");assert.equal(r.peakBytes.other,96);
  assert.deepEqual(r.actions[0].releases,[{id:"x",domain:"other"}]);
  assert.equal(r.transferBytes,96);
  assert.equal(verifyNativeDevicePlacement(p,r).status,"verified");
});
test("existing tensor MCP exposes a verified placement without executing hypothetical hardware",async()=>{
  const {mkdtempSync,writeFileSync,rmSync}=await import("node:fs"),{tmpdir}=await import("node:os"),{join}=await import("node:path"),
    {fileURLToPath}=await import("node:url"),{Client}=await import("../src/zero-dep-mcp-client.mjs"),{StdioClientTransport}=await import("../scripts/dev-js-tests/stdio-fixture.mjs");
  const dir=mkdtempSync(join(tmpdir(),"gs-device-plan-")),file=join(dir,"model.gs"),root=fileURLToPath(new URL("../",import.meta.url)),
    source="input x:f32(8,16);input w:f32(16,32);let a=matmul(x,w);output y=relu(a);",m=compileNativeTensor(source);
  const client=new Client({name:"device-placement-test",version:"1.0.0"});
  try{
    writeFileSync(file,source);
    await client.connect(new StdioClientTransport({command:process.execPath,args:[join(root,"src/mcp-stdio.mjs"),"--native-tensor",file,"--evolution-store",join(dir,"research")]}));
    const placement={domains:[d("host",4096)],engines:[engine("cpu","host"),engine("wasm","host")],inputDomains:{x:"host",w:"host"},outputDomain:"host",
      kernelCosts:Object.fromEntries(m.graph.nodes.map((n,i)=>[i,n.op==="matmul"?[c("cpu",20)]:[c("wasm",5)]]))};
    const r=await client.callTool({name:"gs_tensor_describe",arguments:{includeGraph:false,placement}});
    assert.notEqual(r.isError,true,JSON.stringify(r));
    const p=r.structuredContent.devicePlacement;
    assert.equal(p.semanticHash,m.semanticHash);assert.equal(p.transferBytes,0);assert.equal(verifyNativeDevicePlacement(p.problem,p).status,"verified");
    assert.equal(p.evidence.placementHash,planNativeTensorDevices(m,placement).evidence.placementHash);
  }finally{await client.close();rmSync(dir,{recursive:true,force:true});}
});

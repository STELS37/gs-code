import test from "node:test";
import assert from "node:assert/strict";
import {mkdtempSync,writeFileSync,readFileSync,rmSync,existsSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {fileURLToPath} from "node:url";
import {execFileSync} from "node:child_process";
import {Client} from "../src/zero-dep-mcp-client.mjs";
import {StdioClientTransport} from "../scripts/dev-js-tests/stdio-fixture.mjs";
import {calibrateNativeTensorWeights,measureNativeTensorOutputError} from "../src/native-tensor-calibration.mjs";
import {runNativeTensor} from "../src/native-tensor.mjs";
import {exportNativeTensorWeights} from "../src/native-tensor-packed.mjs";
const root=fileURLToPath(new URL("../",import.meta.url));
const source="input a:f32(1,2);input w:f32(2,16);output y=matmul(a,w);";
const weights=Array.from({length:32},(_,i)=>Math.fround(Math.sin(i+1)));
const cases=[{a:[1,0]},{a:[0,1]}];
function workspace(t){
  const dir=mkdtempSync(join(tmpdir(),"gs-calibration-"));t.after(()=>rmSync(dir,{recursive:true,force:true}));return dir;
}
test("calibration chooses minimum actual storage under per-case error and exact execution constraints",()=>{
  for(const [limit,format] of [[0,"fp32"],[.002,"fp16"],[.01,"int8"],[.2,"int4"]]){
    const result=calibrateNativeTensorWeights(source,{binding:"w",weights,cases,outputBudget:{relativeL2Error:limit}});
    assert.equal(result.selected.format,format);
    assert.equal(result.caseCount,2);
    if(format==="fp32"){assert.equal(result.packed,undefined);continue;}
    const selected=result.reports.find(r=>r.identity===result.selected.identity);
    assert.equal(selected.status,"accepted");
    assert.ok(selected.observed.every(c=>Object.values(c.outputs).every(o=>o.accepted&&o.executionEqual&&o.error.relativeL2Error<=limit)));
    assert.deepEqual(runNativeTensor(source,{...cases[0],w:result.packed}).outputs,runNativeTensor(source,{...cases[0],w:exportNativeTensorWeights(result.packed)}).outputs);
    assert.ok(result.reports.every(r=>r.status!=="accepted"||r.storageBytes>=result.selected.storageBytes));
  }
});
test("calibration does not average away individual output failures or treat undefined relative error as zero",()=>{
  const s="input a:f32(1,2);input w:f32(2,1);output y=matmul(a,w);";
  const result=calibrateNativeTensorWeights(s,{binding:"w",weights:[1,1.1],cases:[{a:[1,0]},{a:[0,1]}],candidates:[{format:"int4"}],outputBudget:{maxAbsoluteError:0}});
  assert.equal(result.selected.format,"fp32");
  const observed=result.reports[0].observed;
  assert.ok(observed.some(c=>!c.outputs.y.accepted));
  assert.equal(measureNativeTensorOutputError([0],[1]).relativeL2Error,null);
  assert.equal(measureNativeTensorOutputError(["NaN"],[1]).nonfiniteMismatches,1);
  assert.equal(measureNativeTensorOutputError(["-0"],[0]).signedZeroChanges,1);
  assert.throws(()=>calibrateNativeTensorWeights(source,{binding:"w",weights,cases,outputBudget:{}}),/nonempty output error budget/);
});
test("CLI packs a portable binding, preserves special inputs, calibrates and executes it",t=>{
  const dir=workspace(t),model=join(dir,"m.gs"),input=join(dir,"input.json"),packed=join(dir,"packed.json"),cal=join(dir,"cal.json"),choice=join(dir,"choice.json");
  writeFileSync(model,source);
  writeFileSync(input,'{"a":[-0,1],"w":'+JSON.stringify(weights)+'}');
  const cli=(...args)=>JSON.parse(execFileSync(process.execPath,[join(root,"src/cli.mjs"),...args],{encoding:"utf8"}));
  const p=cli("native-tensor-pack",model,input,"w","int4",packed);
  assert.equal(p.weights.format,"int4");
  assert.equal(JSON.parse(readFileSync(packed,"utf8")).a[0],"-0");
  const compare=cli("native-tensor-compare",model,packed);
  assert.equal(compare.equal,true);
  assert.equal(compare.candidate.packedWeights.directInputs,1);
  assert.equal(compare.baseline.packedWeights.materializedInputs,1);
  writeFileSync(cal,JSON.stringify({binding:"w",weights,cases,outputBudget:{relativeL2Error:.01}}));
  const result=cli("native-tensor-calibrate",model,cal,"--output",choice);
  assert.equal(result.selected.format,"int8");assert.ok(existsSync(choice));
  assert.equal(JSON.parse(readFileSync(choice,"utf8")).w.identity,result.selected.identity);
});
test("independent MCP client discovers, calibrates and runs packed tensor bindings",async t=>{
  const dir=workspace(t),model=join(dir,"m.gs");writeFileSync(model,source);
  const client=new Client({name:"packed-test",version:"1.0.0"});
  await client.connect(new StdioClientTransport({command:process.execPath,args:[join(root,"src/mcp-stdio.mjs"),"--native-tensor",model],env:{GS_CODE_EVOLUTION_STORE:join(dir,"research")}}));
  try{
    const call=async(name,args)=>{const r=await client.callTool({name,arguments:args});assert.notEqual(r.isError,true,JSON.stringify(r));return r.structuredContent;};
    const tools=(await client.listTools()).tools.map(x=>x.name);
    assert.ok(tools.includes("gs_tensor_pack")&&tools.includes("gs_tensor_calibrate"));
    const p=await call("gs_tensor_pack",{binding:"w",weights,format:"fp16"});
    const c=await call("gs_tensor_compare",{bindings:{a:[1,0],w:p.packed}});
    assert.equal(c.equal,true);
    const cal=await call("gs_tensor_calibrate",{binding:"w",weights,cases,outputBudget:{relativeL2Error:.01}});
    assert.equal(cal.selected.format,"int8");
    const v=await call("gs_tensor_run",{bindings:{a:[1,0],w:cal.packed}});
    assert.equal(v.metrics.packedWeights.directInputs,1);
  }finally{await client.close();}
});

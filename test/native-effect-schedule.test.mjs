import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync,writeFileSync,mkdtempSync,rmSync} from "node:fs";
import {spawnSync,execFileSync} from "node:child_process";
import {availableParallelism,tmpdir} from "node:os";
import {join} from "node:path";
import {fileURLToPath} from "node:url";
import {Client} from "@modelcontextprotocol/client";
import {StdioClientTransport} from "../scripts/stdio-fixture.mjs";
import {planEffectWaves,verifyEffectWaves,planEffectComponents,verifyEffectComponents} from "../src/native-effect-schedule.mjs";
import {compileNativePhysical,runNativePhysical} from "../src/native-physical.mjs";
import {compileNativePhysicalCode} from "../src/native-physical-codegen.mjs";
import {planNativePhysicalBatch,verifyNativePhysicalBatch,runNativePhysicalBatch} from "../src/native-physical-batch.mjs";
import {runNativePhysicalBatchNative} from "../src/native-physical-parallel.mjs";
const source=readFileSync(new URL("../examples/native-physical-batch.gs",import.meta.url),"utf8"),
  lifetime=readFileSync(new URL("../examples/native-physical-lifetime.gs",import.meta.url),"utf8"),
  base=536870912,word=x=>String(BigInt.asUintN(32,BigInt(x)));
const native=process.platform==="linux"&&process.arch==="x64"&&spawnSync("gcc",["--version"]).status===0;
const call=(i,delta)=>({arguments:{i,delta}});
function pairConflict(a,b){return a.writes.some(k=>b.writes.includes(k)||b.reads.includes(k))||b.writes.some(k=>a.reads.includes(k));}
function serial(input,calls,initial={}){
  const model=compileNativePhysical(input),results=[],trace=[];let state=initial;
  for(const [i,c] of calls.entries()){
    const r=runNativePhysical(model,c.arguments,{initial:state,reads:c.reads??[]});
    results.push(r.result);trace.push(...r.trace.map(e=>({invocation:i+1,...e})));state=r.state;
  }
  return {results,state,trace};
}
const outputs=r=>({results:r.results,state:r.state,trace:r.trace});
test("shared schedule has minimum unbounded unit-task depth and rejects wrong order",()=>{
  let seed=781;const rand=()=>seed=(Math.imul(seed,1664525)+1013904223)>>>0;
  for(let k=0;k<100;k++){
    const effects=Array.from({length:24},()=>({reads:Array.from({length:rand()%4},()=>String(rand()%9)),writes:Array.from({length:rand()%4},()=>String(rand()%9))}));
    const p=planEffectWaves(effects),expected=[];
    for(let i=0;i<effects.length;i++){
      let w=0;
      for(let j=0;j<i;j++)if(pairConflict(effects[j],effects[i]))w=Math.max(w,expected[j]+1);
      expected.push(w);
    }
    p.waves.forEach((wave,w)=>wave.forEach(id=>assert.equal(w,expected[id-1])));
    assert.deepEqual(verifyEffectWaves(effects,p.waves),p.evidence);
    const groups=planEffectComponents(effects),owners=new Map();
    groups.components.forEach((g,k)=>g.forEach(id=>owners.set(id-1,k)));
    for(let i=0;i<effects.length;i++)for(let j=0;j<i;j++)if(pairConflict(effects[j],effects[i]))assert.equal(owners.get(i),owners.get(j));
    assert.deepEqual(verifyEffectComponents(effects,groups.components),groups.componentEvidence);
  }
  const e=[{reads:["x"],writes:[]},{reads:["x"],writes:[]},{reads:[],writes:["x"]},{reads:["x"],writes:[]}];
  assert.deepEqual(planEffectWaves(e).waves,[[1,2],[3],[4]]);
  assert.throws(()=>verifyEffectWaves(e,[[1,2,3],[4]]),/unordered/);
  assert.throws(()=>verifyEffectWaves(e,[[3],[1,2],[4]]),/unordered/);
  assert.throws(()=>verifyEffectWaves(e,[[1,2],[3]]),/coverage/);
  assert.throws(()=>verifyEffectWaves(e,[[1,2],[3],[4,4]]),/coverage/);
  assert.deepEqual(planEffectComponents(e).components,[[1,2,3,4]]);
  assert.deepEqual(planEffectComponents(e.slice(0,2)).components,[[1],[2]]);
  assert.throws(()=>verifyEffectComponents(e,[[1,2],[3,4]]),/conflicting components/);
  assert.throws(()=>verifyEffectComponents(e,[[2,1,3,4]]),/order/);
});
test("concrete address admission detects overlapping invocations and does not enumerate arrays",()=>{
  const calls=[0,1,2,3,0,1,2,3].map(i=>call(i,5));
  for(const target of ["armv7m-thumb","x86_64-sysv","riscv32-ilp32"]){
    const p=planNativePhysicalBatch(source,calls,{target});
    assert.deepEqual(p.waves,[[1,2,3,4],[5,6,7,8]]);
    assert.deepEqual(p.components,[[1,5],[2,6],[3,7],[4,8]]);
    assert.equal(p.machineAccesses,16);assert.equal(p.sourceAccesses,16);
    assert.equal(p.evidence.resources,4);
    assert.deepEqual(verifyNativePhysicalBatch(source,calls,p.waves,{target}),p);
    assert.throws(()=>verifyNativePhysicalBatch(source,calls,[calls.map((_,i)=>i+1)],{target}),/unordered/);
    assert.throws(()=>planNativePhysicalBatch(source,[call(1024,1)],{target}),/index argument/);
  }
  const bigger=source.replaceAll("1024","1000000");
  const p=planNativePhysicalBatch(bigger,calls);
  assert.deepEqual(p.waves,[[1,2,3,4],[5,6,7,8]]);assert.equal(p.evidence.resources,4);
});
test("batch resource proof includes every decoded machine access and local arena conflicts",()=>{
  const calls=[0,1,2,3,0].map(i=>({arguments:{i,j:i,x:7}}));
  const p=planNativePhysicalBatch(lifetime,calls);
  assert.deepEqual(p.waves,[[1,2,3,4],[5]]);
  assert.ok(p.layoutHash);
  const model=compileNativePhysical(lifetime),code=compileNativePhysicalCode(model);
  const report={hex:code.hex,evidence:{codeHash:"fake"},optimization:{physicalLoads:0,physicalStores:0}};
  const checked=planNativePhysicalBatch(model,calls,{report});
  assert.equal(checked.codeHash,p.codeHash);assert.deepEqual(checked.effects,p.effects);
  assert.throws(()=>planNativePhysicalBatch(model,calls,{report:{hex:"0000"}}));
});
test("read-read independence and cross-index read/write hazards preserve serial results",()=>{
  const input="cell a: exclusive = "+base+" count 16; physical f(i:index(16),j:index(16),x)->word32 load v=a(i);store a(j)=v+x;return v;";
  const calls=[{arguments:{i:0,j:2,x:1}},{arguments:{i:0,j:3,x:2}},{arguments:{i:2,j:0,x:3}},{arguments:{i:1,j:4,x:4}},{arguments:{i:0,j:5,x:5}}];
  const initial={[base]:10,[base+4]:11};
  const p=runNativePhysicalBatch(input,calls,{initial});
  assert.deepEqual(p.plan.waves,[[1,2,4],[3],[5]]);
  assert.deepEqual(outputs(p),serial(input,calls,initial));
  assert.throws(()=>runNativePhysicalBatch(input,calls,{initial:{}}),/missing initial/);
});
test("observable operations remain ordered across invocations even at distinct addresses",()=>{
  const input="cell a: observable = "+base+" count 8; physical f(i:index(8),x)->word32 load v=a(i);store a(i)=v+x;return v;";
  const calls=[0,1,2,3].map(i=>({arguments:{i,x:1},reads:[i+10]}));
  const p=runNativePhysicalBatch(input,calls);
  assert.deepEqual(p.plan.waves,[[1],[2],[3],[4]]);
  assert.deepEqual(outputs(p),serial(input,calls));
  assert.throws(()=>runNativePhysicalBatch(input,[{arguments:{i:0,x:1}}]),/observable input count/);
  if(native)assert.throws(()=>runNativePhysicalBatchNative(input,calls),/observable device/);
});
test("native parallel waves preserve thousands of updates, wraparound and input-order results",{skip:!native},t=>{
  const lanes=32,rounds=16,calls=[],initial={};
  for(let i=0;i<lanes;i++)initial[base+4*i]=word(4294967295n-BigInt(i));
  for(let r=0;r<rounds;r++)for(let i=0;i<lanes;i++)calls.push(call((i*13+r)%lanes,r+1));
  const expected=serial(source,calls,initial),workers=Math.min(8,availableParallelism());
  const a=runNativePhysicalBatchNative(source,calls,{initial,workers:1}),b=runNativePhysicalBatchNative(source,calls,{initial,workers}),
    w=runNativePhysicalBatchNative(source,calls,{initial,workers,strategy:"waves"}),auto=runNativePhysicalBatchNative(source,calls,{initial});
  assert.deepEqual(outputs(a),expected);assert.deepEqual(outputs(b),expected);
  assert.deepEqual(outputs(w),expected);assert.deepEqual(outputs(auto),expected);
  assert.equal(auto.execution.strategy,"serial");
  if(workers>1){
    assert.equal(b.execution.strategy,"components");assert.equal(b.execution.synchronizationPhases,1);
    assert.equal(w.execution.strategy,"waves");assert.equal(w.execution.synchronizationPhases,rounds);
  }
  assert.equal(b.plan.evidence.dependencyDepth,rounds);assert.equal(b.plan.evidence.maxWidth,lanes);
  assert.equal(a.execution.workers,1);
  if(workers>1)assert.ok(b.execution.workers>1);
  t.diagnostic(JSON.stringify({calls:calls.length,serialRounds:calls.length,waves:rounds,components:b.plan.componentEvidence.components,maxWidth:lanes,workers:b.execution.workers,serialSeconds:a.execution.kernelSeconds,wavesSeconds:w.execution.kernelSeconds,componentsSeconds:b.execution.kernelSeconds,automaticStrategy:auto.execution.strategy}));
});
test("native parallel scratch reuse stays correct for intersecting and disjoint invocations",{skip:!native},()=>{
  const calls=Array.from({length:128},(_,i)=>({arguments:{i:i%32,j:(i*7)%32,x:word(4294967290n+BigInt(i))}}));
  const expected=serial(lifetime,calls);
  for(const placement of ["reuse","separate"]){
    const r=runNativePhysicalBatchNative(lifetime,calls,{placement,workers:4});
    assert.deepEqual(outputs(r),expected);
  }
});

test("CLI and MCP expose the same hash-bound batch schedule and reference observations",async()=>{
  const root=fileURLToPath(new URL("../",import.meta.url)),model=join(root,"examples/native-physical-batch.gs"),
    cli=join(root,"src/cli.mjs"),dir=mkdtempSync(join(tmpdir(),"gs-batch-api-")),file=join(dir,"request.json");
  const calls=[call(0,5),call(1,7),call(0,3)],initial={[base]:10,[base+4]:20};
  const client=new Client({name:"gs-batch-test",version:"1.0.0"});
  try{
    writeFileSync(file,JSON.stringify({calls,initial}));
    const invoke=cmd=>JSON.parse(execFileSync(process.execPath,[cli,cmd,model,file],{encoding:"utf8"}));
    const plan=invoke("native-physical-batch-plan");
    assert.deepEqual(plan.waves,[[1,2],[3]]);
    writeFileSync(file,JSON.stringify({calls,initial,waves:plan.waves}));
    assert.deepEqual(invoke("native-physical-batch-check"),plan);
    const result=invoke("native-physical-batch-run");assert.deepEqual(result.results,["15","27","18"]);
    await client.connect(new StdioClientTransport({command:process.execPath,args:[join(root,"src/mcp-stdio.mjs"),"--native-physical",model,"--evolution-store",join(dir,"research")]}));
    const tool=async(name,args)=>{const r=await client.callTool({name,arguments:args});assert.ok(!r.isError,JSON.stringify(r));return r.structuredContent;};
    assert.deepEqual(await tool("gs_physical_batch_plan",{calls}),plan);
    assert.deepEqual(await tool("gs_physical_batch_check",{calls,waves:plan.waves}),plan);
    assert.deepEqual(await tool("gs_physical_batch_run",{calls,initial}),result);
    const wrong=await client.callTool({name:"gs_physical_batch_check",arguments:{calls,waves:[[1,2,3]]}});
    assert.equal(wrong.isError,true);
  }finally{await client.close();rmSync(dir,{recursive:true,force:true});}
});

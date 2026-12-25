import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync,writeFileSync,mkdtempSync,rmSync} from "node:fs";
import {spawnSync,execFileSync} from "node:child_process";
import {availableParallelism,tmpdir} from "node:os";
import {join} from "node:path";
import {fileURLToPath} from "node:url";
import {Client} from "../src/zero-dep-mcp-client.mjs";
import {StdioClientTransport} from "../scripts/dev-js-tests/stdio-fixture.mjs";
import {planEffectWaves,verifyEffectWaves,planEffectComponents,verifyEffectComponents} from "../src/native-effect-schedule.mjs";
import {compileNativePhysical,runNativePhysical} from "../src/native-physical.mjs";
import {compileNativePhysicalCode,verifyNativePhysicalCode} from "../src/native-physical-codegen.mjs";
import {compileMachineMemoryAuthority,createMachineMemory,mps2An385} from "../src/native-machine-memory.mjs";
import {preparePhysicalBatch,planNativePhysicalBatch,verifyNativePhysicalBatch,runNativePhysicalBatch} from "../src/native-physical-batch.mjs";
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

test("physical authority proves whole affine domains or admits exact concrete words without expanding arrays",()=>{
  const memory=mps2An385.memory,wide=source.replaceAll("1024","1000000"),
    a=compileMachineMemoryAuthority(memory,{read:[{address:base,bytes:4000000}],write:[{address:base,bytes:4000000}]}),
    split=compileMachineMemoryAuthority(memory,{read:[{address:base+4,bytes:3999996},{address:base,bytes:4}],write:[{address:base,bytes:4000000}]}),
    partial=compileMachineMemoryAuthority(memory,{read:[{address:base,bytes:4},{address:base+8,bytes:4}],write:[{address:base,bytes:4},{address:base+8,bytes:4}]}),
    reader=compileMachineMemoryAuthority(memory,{read:"*"}),
    narrow=compileMachineMemoryAuthority(memory,{read:[{address:base,bytes:3}],write:"*"});
  assert.equal(a.authorityHash,split.authorityHash);
  const args=[call(0,5),call(2,7),call(0,3)],initial={[base]:10,[base+8]:20},denied=e=>e.code==="access-denied";
  for(const target of ["armv7m-thumb","x86_64-sysv","riscv32-ilp32"]){
    const full=planNativePhysicalBatch(wide,args,{target,authority:a}),local=planNativePhysicalBatch(wide,args,{target,authority:partial});
    assert.equal(full.authority.mode,"symbolic-range");assert.equal(full.authority.concreteAccessChecks,0);
    assert.equal(local.authority.mode,"concrete");assert.equal(local.authority.concreteAccessChecks,4);
    assert.equal(full.semanticHash,local.semanticHash);assert.notEqual(full.batchHash,local.batchHash);
    assert.equal(full.batchHash,planNativePhysicalBatch(wide,args,{target,authority:split}).batchHash);
    assert.deepEqual(full.effects,local.effects);
    assert.deepEqual(outputs(runNativePhysicalBatch(wide,args,{target,initial,authority:partial})),serial(wide,args,initial));
    assert.throws(()=>planNativePhysicalBatch(wide,[...args,call(1,1)],{target,authority:partial}),denied);
    assert.throws(()=>runNativePhysicalBatch(wide,args,{target,initial,authority:reader}),denied);
    assert.throws(()=>planNativePhysicalBatch(wide,[call(0,1)],{target,authority:narrow}),denied);
    assert.throws(()=>planNativePhysicalBatch(wide,args,{target,authority:structuredClone(a)}),denied);
  }
  assert.throws(()=>runNativePhysical(wide,{i:1,delta:1},{initial,authority:partial}),denied);
  assert.equal(runNativePhysical(wide,{i:0,delta:1},{initial,authority:partial}).result,"11");
  const other=createMachineMemory({regions:memory.regions,registers:memory.registers,addressBits:memory.addressBits});
  assert.throws(()=>planNativePhysicalBatch(wide,args,{memory:other,authority:a}),denied);
  assert.throws(()=>compileMachineMemoryAuthority(memory,{read:[{address:4294967294,bytes:4}]}),/extent/);
  const device="cell a: observable = uart0.data; physical f(x)->word32 store a=x;return x;";
  assert.throws(()=>planNativePhysicalBatch(device,[{arguments:{x:1}}],{authority:partial}),denied);
  const deviceGrant=compileMachineMemoryAuthority(memory,{write:[{address:0x40004000,bytes:4}]});
  const d=runNativePhysicalBatch(device,[{arguments:{x:7}}],{authority:deviceGrant});
  assert.equal(d.trace[0].value,"7");
  if(native)assert.deepEqual(outputs(runNativePhysicalBatchNative(wide,args,{initial,authority:partial})),serial(wide,args,initial));
});

test("machine proof rejects uninitialized scratch and concrete admission checks even discarded external loads",()=>{
  const target="x86_64-sysv";
  const scratch="arena = "+base+" count 1; local tmp count 1; physical f(x)->word32 store tmp(0)=x; load v=tmp(0);return v;";
  const baseCode=compileNativePhysicalCode(scratch,{target,optimize:false}),raw=Buffer.from(baseCode.hex,"hex");
  // Independently decoded load of a proved scratch address before the first store.
  const prefix=Buffer.from("49bb0000002000000000418b03","hex");
  assert.throws(()=>verifyNativePhysicalCode(scratch,Buffer.concat([prefix,raw]),{target}),/scratch read before definite initialization/);
  assert.equal(verifyNativePhysicalCode(scratch,raw,{target}).status,"verified");
  const external="cell a: exclusive = "+base+" count 1; physical f(x)->word32 store a(0)=x;return x;";
  const original=compileNativePhysicalCode(external,{target,optimize:false}),withDeadRead=Buffer.concat([prefix,Buffer.from(original.hex,"hex")]);
  assert.equal(verifyNativePhysicalCode(external,withDeadRead,{target}).status,"verified");
  const calls=[{arguments:{x:9}}],report={hex:withDeadRead.toString("hex")};
  assert.throws(()=>runNativePhysicalBatch(external,calls,{target,report}),/missing initial physical word.*machine/);
  assert.equal(runNativePhysicalBatch(external,calls,{target,report,initial:{[base]:0}}).state[base],"9");
  const writeOnly=compileMachineMemoryAuthority(mps2An385.memory,{write:[{address:base,bytes:4}]});
  assert.equal(runNativePhysicalBatch(external,calls,{target,authority:writeOnly}).state[base],"9");
  assert.throws(()=>planNativePhysicalBatch(external,calls,{target,report,authority:writeOnly}),e=>e.code==="access-denied");
  if(native)assert.throws(()=>runNativePhysicalBatchNative(external,calls,{report}),/missing initial physical word.*machine/);
});

test("physical batch snapshots caller code bytes and verified schedule before execution",()=>{
  const target="x86_64-sysv",code=compileNativePhysicalCode(source,{target}),calls=[call(0,5),call(2,7)];
  let reads=0;
  const report={get hex(){return ++reads===1?code.hex:"00";}},waves=[[1,2]];
  const prepared=preparePhysicalBatch(source,calls,{target,report,waves});
  assert.equal(reads,1);assert.equal(prepared.code.hex,code.hex);assert.equal(prepared.plan.codeHash,code.evidence.codeHash);
  waves[0].reverse();waves.push([1]);assert.deepEqual(prepared.plan.waves,[[1,2]]);
  if(native){
    reads=0;
    const initial={[base]:10,[base+8]:20},actual=runNativePhysicalBatchNative(source,calls,{report,initial});
    assert.equal(reads,1);assert.deepEqual(outputs(actual),serial(source,calls,initial));
  }
});

test("machine memory boundaries remain exact at the 53-bit numeric endpoint",()=>{
  const edge=Number.MAX_SAFE_INTEGER;
  assert.throws(()=>createMachineMemory({addressBits:53,regions:[{name:"bad",base:edge,size:2,kind:"ram",permissions:"rw"}]}),/physical region/);
  const memory=createMachineMemory({addressBits:53,regions:[{name:"edge",base:edge,size:1,kind:"ram",permissions:"rw"}]});
  assert.equal(memory.range(edge,1,"r").name,"edge");
  assert.throws(()=>memory.range(edge,2,"r"),/physical access range/);
  assert.throws(()=>compileMachineMemoryAuthority(memory,{read:[{address:edge,bytes:2}]}),/authority extent/);
});

test("physical MCP host grant covers both direct and batch execution routes",async()=>{
  const root=fileURLToPath(new URL("../",import.meta.url)),modelPath=join(root,"examples/native-physical-batch.gs");
  const script=[
    'import {readFileSync} from "node:fs";',
    'import {serveZeroDepCompatStdio as serveStdio} from '+JSON.stringify(new URL("../src/zero-dep-mcp.mjs",import.meta.url).href)+';',
    'import {createNativePhysicalMcpServer} from '+JSON.stringify(new URL("../src/native-physical-mcp.mjs",import.meta.url).href)+';',
    'const input=readFileSync('+JSON.stringify(modelPath)+',"utf8");',
    'const range=[{address:'+base+',bytes:4}];',
    'await serveStdio(()=>createNativePhysicalMcpServer(input,{grant:{read:range,write:range}}));'
  ].join("\n");
  const client=new Client({name:"gs-physical-authority",version:"1.0.0"});
  try{
    await client.connect(new StdioClientTransport({command:process.execPath,args:["--input-type=module","--eval",script]}));
    const tool=async(name,args,denied=false)=>{
      const r=await client.callTool({name,arguments:args});
      if(denied){assert.equal(r.isError,true,JSON.stringify(r));return;}
      assert.notEqual(r.isError,true,JSON.stringify(r));return r.structuredContent;
    };
    const initial={[base]:10,[base+4]:20},allowed=call(0,5),outside=call(1,5);
    assert.equal((await tool("gs_physical_run",{...allowed,initial})).result,"15");
    await tool("gs_physical_run",{...outside,initial},true);
    const plan=await tool("gs_physical_batch_plan",{calls:[allowed,allowed]});
    assert.equal(plan.authority.mode,"concrete");assert.equal(plan.authority.concreteAccessChecks,2);
    assert.deepEqual(await tool("gs_physical_batch_check",{calls:[allowed,allowed],waves:plan.waves}),plan);
    assert.deepEqual((await tool("gs_physical_batch_run",{calls:[allowed,allowed],initial})).results,["15","20"]);
    await tool("gs_physical_batch_run",{calls:[allowed,outside],initial},true);
    await tool("gs_physical_batch_check",{calls:[outside],waves:[[1]]},true);
    await tool("gs_physical_batch_run",{calls:[outside],initial,authority:{read:"*",write:"*"}},true);
  }finally{await client.close();}
});

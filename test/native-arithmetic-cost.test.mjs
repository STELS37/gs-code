import test from "node:test";
import assert from "node:assert/strict";
import {mkdtempSync,rmSync,writeFileSync} from "node:fs";
import {tmpdir} from "node:os";
import path from "node:path";
import {fileURLToPath} from "node:url";
import {spawnSync} from "node:child_process";
import {Client} from "../src/zero-dep-mcp-client.mjs";
import {StdioClientTransport} from "../scripts/dev-js-tests/stdio-fixture.mjs";
import {compileNative,runNativeProgram} from "../src/native-language.mjs";
import {nativeGraphSchema} from "../src/native-program-codec.mjs";
import {compileNativeModule,compileNativeBundle,describeNativeOptimization} from "../src/native-codegen.mjs";
import {nativeIntegerBox} from "../src/native-arithmetic-cost.mjs";
import {machineDomain} from "../src/native-machine-domain.mjs";
import {normalizeArithmeticProfile,nativeArithmeticCostModel} from "../src/native-arithmetic-cost.mjs";
import {certifyNativeRewrite,createNativeRewriteSet} from "../src/native-rewrite.mjs";
import {openEvolutionStore} from "../src/evolution.mjs";

const graph=s=>compileNative(s,{schema:nativeGraphSchema});
const load=source=>import("data:text/javascript,"+encodeURIComponent(source));
const before="fn diff(x:int,y:int)->int=x*x-y*y;";
const after="fn diff(x:int,y:int)->int=(x-y)*(x+y);";
function profile(defaultBits=128,memoryWeight=0){
  // Deterministic ranking fixtures, not measurements. Independent
  // performance experiments use the actual local calibration instead.
  const widths=[64,128,256,1024,8192,16384],square=[16000,22000,30000,400000,15000000,50000000];
  const mul=[23000,80000,110000,420000,17000000,58000000];
  return {schema:"gs-code/arithmetic-cost-profile-v1",target:"javascript-bigint",
    runtime:{engine:"v8",node:"fixture",v8:"fixture",arch:"x64",platform:"fixture"},
    limbBits:64,widths,costs:{add:[10000,20000,25000,50000,200000,400000],
      sub:[10000,20000,25000,50000,200000,400000],neg:[5000,7000,10000,20000,100000,200000],
      square,multiply:widths.map((_,i)=>widths.map((_,j)=>Math.round(Math.sqrt(mul[i]*mul[j]))))},
    defaultBits,memoryWeight,minGainBps:1000};
}
const rule=certifyNativeRewrite(graph(before).functions[0],graph(after).functions[0]);
const rewrites=createNativeRewriteSet([{rule,experiment:"fixture",evidence:"fixture"}]);

test("one canonical integer box serves ABI admission and unbounded integer cost estimation",()=>{
  const fn=graph("fn f(x:int,y:int,z:int)->int requires -10<=x && x<20 requires y>=-8 && 7>=y requires z==2 || z==3=x+y+z;").functions[0];
  const {box,extracted,empty}=nativeIntegerBox(fn);
  assert.equal(extracted,4);assert.equal(empty,false);
  assert.deepEqual(box.get("x"),[-10n,19n]);assert.deepEqual(box.get("y"),[-8n,7n]);
  assert.deepEqual(box.get("z"),[undefined,undefined]);
  const abi=machineDomain(fn,"x86_64-sysv");
  assert.deepEqual(abi.box.get("x"),box.get("x"));assert.deepEqual(abi.box.get("y"),box.get("y"));
  assert.deepEqual(abi.box.get("z"),[-(1n<<63n),(1n<<63n)-1n]);
  const impossible=graph("fn f(x:int)->int requires x>9 && x<2=x;").functions[0];
  assert.equal(nativeIntegerBox(impossible).empty,true);
  assert.throws(()=>machineDomain(impossible),/Empty machine ABI input box/);
});

test("canonical profile validation, rectangular product costs and exact DAG occurrence accounting",()=>{
  const p=profile(),normalized=normalizeArithmeticProfile(p);
  assert.equal(normalizeArithmeticProfile(structuredClone(p)),normalized);
  assert.ok(Object.isFrozen(normalized.costs.multiply[0]));
  p.costs.add[0]=123;
  assert.notEqual(normalizeArithmeticProfile(p).identity,normalized.identity);
  assert.throws(()=>normalizeArithmeticProfile({...profile(),widths:[128,64]}),/dimensions/);
  assert.throws(()=>normalizeArithmeticProfile({...profile(),defaultBits:-1}));
  const fn=graph("fn f(x:int,y:int)->int requires 0<=x && x<=1 requires y>=0=(x+y)*(x+y);").functions[0];
  const model=nativeArithmeticCostModel(fn,normalizeArithmeticProfile(profile(8192)));
  const occurrence=model.measure(fn.body),shared=model.measure(fn.body,{shared:true});
  assert.ok(occurrence.work>shared.work);assert.ok(occurrence.payload>shared.payload);
  assert.ok(occurrence.peak>shared.peak);assert.ok(shared.peak<=shared.payload);
  const estimate=model.describe(occurrence,shared);
  assert.deepEqual(estimate.inputs,[{name:"x",bits:1,source:"contract-bound"},{name:"y",bits:8192,source:"workload-assumption"}]);
  assert.ok(Object.isFrozen(estimate.after));assert.ok(BigInt(estimate.after.temporaryPayloadBytes)>0n);
  const bound=1n<<2048n;
  const oneSided=graph("fn f(x:int)->int requires x>="+bound+"=x*x;").functions[0];
  const m=nativeArithmeticCostModel(oneSided,normalized);
  assert.equal(m.describe(m.measure(oneSided.body),m.measure(oneSided.body)).inputs[0].source,"contract-minimum");
});

test("same proved relation chooses different implementations by width and memory objective",async()=>{
  const p=graph(before),ordinary=compileNativeModule(p),staticLearned=compileNativeModule(p,{rewrites});
  const small=compileNativeModule(p,{rewrites,arithmeticProfile:profile(128)});
  const large=compileNativeModule(p,{rewrites,arithmeticProfile:profile(8192)});
  assert.equal(small.source,ordinary.source);
  assert.equal(large.source,staticLearned.source);
  assert.notEqual(small.optimization.arithmeticProfile.identity,large.optimization.arithmeticProfile.identity);
  const selected=large.optimization.changes.find(r=>r.method==="research-polynomial");
  assert.ok(selected?.arithmeticEstimate);
  assert.ok(BigInt(selected.arithmeticEstimate.after.objective)<BigInt(selected.arithmeticEstimate.before.objective));
  assert.ok(BigInt(selected.arithmeticEstimate.after.temporaryPayloadBytes)<BigInt(selected.arithmeticEstimate.before.temporaryPayloadBytes));
  assert.ok(BigInt(selected.arithmeticEstimate.after.peakLivePayloadBytes)<BigInt(selected.arithmeticEstimate.before.peakLivePayloadBytes));
  const memory=compileNativeModule(p,{rewrites,arithmeticProfile:profile(128,100000)});
  assert.equal(memory.source,staticLearned.source);
  const row=memory.optimization.changes.find(r=>r.method==="research-polynomial").arithmeticEstimate;
  assert.ok(BigInt(row.after.workPs)>BigInt(row.before.workPs));assert.ok(BigInt(row.after.objective)<BigInt(row.before.objective));
  for(const module of [small,large,memory]){
    const fn=(await load(module.source)).nativeFunctions.diff;
    for(const a of [0n,-7n,123n,(1n<<4097n)+93n])for(const b of [-3n,0n,(1n<<9000n)+7n])
      assert.equal(fn(a,b),a*a-b*b);
    assert.equal(module.optimization.semanticHash,p.semanticHash);
  }
  assert.equal(compileNativeModule(p,{rewrites}).source,staticLearned.source);
  assert.deepEqual(describeNativeOptimization(p,{rewrites,arithmeticProfile:profile(8192)}),large.optimization);
  assert.equal(compileNativeModule(p,{rewrites,arithmeticProfile:profile(8192),optimize:false}).source,
    compileNativeModule(p,{optimize:false}).source);
});

test("finite contracts override workload hints only after admission, and inlined/linked programs remain exact",async()=>{
  const p=graph("fn bounded(x:int,y:int)->int requires -63<=x && x<=63 && -63<=y && y<=63=x*x-y*y; "+
    "fn unbounded(a:int,b:int)->int=a*a-b*b; fn caller(a:int,b:int)->int=unbounded(a,b)+1;");
  const options={rewrites,arithmeticProfile:profile(8192)};
  const result=compileNativeModule(p,options);
  assert.equal(result.optimization.changes.some(r=>r.function==="bounded"&&r.researchRules),false);
  assert.ok(result.optimization.changes.some(r=>r.function==="unbounded"&&r.researchRules));
  const js=await load(result.source);
  for(const a of [-63n,0n,63n])for(const b of [-7n,1n,11n]){
    assert.equal(js.nativeFunctions.bounded(a,b),runNativeProgram(p,"bounded",{x:String(a),y:String(b)}));
    assert.equal(js.nativeFunctions.caller(a,b),a*a-b*b+1n);
  }
  assert.throws(()=>js.nativeFunctions.bounded(64n,0n),e=>e.callee==="bounded");
  const bundle=compileNativeBundle([graph(before),graph("fn f(a:int,b:int)->int=a*a-b*b;")],options);
  const loaded=await load(bundle.source);
  assert.equal(loaded.nativePrograms[0].nativeFunctions.diff(9n,4n),65n);
  assert.equal(loaded.nativePrograms[1].nativeFunctions.f(10n,4n),84n);
});

test("existing CLI and MCP export accept the same profile and preserve canonical revision",async t=>{
  const dir=mkdtempSync(path.join(tmpdir(),"gs-arithmetic-profile-"));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const storePath=path.join(dir,"research"),source=path.join(dir,"p.gs"),costFile=path.join(dir,"profile.json");
  const store=openEvolutionStore(storePath);
  const receipt=await store.contribute({proposal:{area:"compiler",problem:"Difference of squares profile",hypothesis:"Select exact factored arithmetic according to workload"},baseline:before,candidate:after});
  assert.equal(receipt.status,"positive");
  writeFileSync(source,before);writeFileSync(costFile,JSON.stringify(profile(8192)));
  const cli=fileURLToPath(new URL("../src/cli.mjs",import.meta.url)),run=spawnSync(process.execPath,[cli,
    "native-optimization",source,"--evolution-store",storePath,"--arithmetic-profile",costFile],{encoding:"utf8"});
  assert.equal(run.status,0,run.stderr);
  const result=JSON.parse(run.stdout);
  assert.equal(result.arithmeticProfile.identity,normalizeArithmeticProfile(profile(8192)).identity);
  assert.equal(result.changes[0].method,"research-polynomial");
  const client=new Client({name:"arithmetic-profile-test",version:"1.0.0"});
  try{
    await client.connect(new StdioClientTransport({command:process.execPath,args:[
      fileURLToPath(new URL("../src/mcp-stdio.mjs",import.meta.url)),"--native-graph",source,"--evolution-store",storePath,"--arithmetic-profile",costFile]}));
    const reply=await client.callTool({name:"gs_native_export",arguments:{expectedRevision:0,format:"optimization"}});
    assert.notEqual(reply.isError,true,JSON.stringify(reply));
    assert.equal(reply.structuredContent.revision,0);
    assert.equal(reply.structuredContent.optimization.arithmeticProfile.identity,result.arithmeticProfile.identity);
    assert.equal(reply.structuredContent.optimization.changes[0].method,"research-polynomial");
    const small=await client.callTool({name:"gs_native_export",arguments:{expectedRevision:0,format:"optimization",arithmeticProfile:profile(128)}});
    assert.notEqual(small.isError,true,JSON.stringify(small));
    assert.equal(small.structuredContent.optimization.arithmeticProfile.selectedRegions,0);
    const staticResult=await client.callTool({name:"gs_native_export",arguments:{expectedRevision:0,format:"optimization",arithmeticProfile:null}});
    assert.notEqual(staticResult.isError,true,JSON.stringify(staticResult));
    assert.equal(staticResult.structuredContent.optimization.arithmeticProfile,undefined);
    assert.equal(staticResult.structuredContent.optimization.changes[0].method,"research-polynomial");
  }finally{await client.close();}
});

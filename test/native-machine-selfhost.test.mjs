import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync,writeFileSync,mkdtempSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {spawnSync} from "node:child_process";
import {compileNative,runNativeProgram} from "../src/native-language.mjs";
import {compileNativeMachine} from "../src/native-machine.mjs";
import {compileNativeLinuxExecutable} from "../src/native-machine-linux.mjs";
import {verifyNativeLinuxExecutable} from "../src/native-machine-linux-verify.mjs";
import {compileNativeLinuxRegions} from "../src/native-machine-linux-regions.mjs";
import {verifyNativeLinuxRegions} from "../src/native-machine-linux-regions-verify.mjs";
import {linkNativeLinuxScalar} from "../src/native-machine-linux-container.mjs";
import {verifyNativeMachine} from "../src/native-machine-verify.mjs";
import {prepareNativeX86Codegen,decodeNativeX86Codegen,runNativeX86Compiler,
  nativeX86CompilerImage,packNativeX86Input,compileNativeSelfhostMachine} from "../src/native-machine-selfhost.mjs";

const native=process.platform==="linux"&&process.arch==="x64";
function temporary(run){
  const dir=mkdtempSync(join(tmpdir(),"gs-selfhost-machine-"));
  try{return run(dir);}finally{rmSync(dir,{recursive:true,force:true});}
}
function executable(dir,artifact){
  const file=join(dir,"program");writeFileSync(file,artifact.image,{mode:0o700});
  return input=>spawnSync(file,[],{input,env:{PATH:""},timeout:10000,maxBuffer:16*1024*1024});
}
function scalarInput(values){
  const b=Buffer.alloc(8*values.length);
  values.forEach((v,i)=>b.writeBigInt64LE(BigInt(v),8*i));return b;
}
test("native GS emitter and its bootstrap seed produce the same independently verified bytes",{skip:!native},()=>{
  const p=compileNative(readFileSync(new URL("../examples/native-machine.gs",import.meta.url),"utf8"));
  for(const f of p.functions){
    const native=compileNativeMachine(p,f.name,{selfhost:true}),seed=compileNativeSelfhostMachine(p,f.name,{execution:"seed"});
    assert.equal(native.hex,seed.hex,f.name);assert.equal(native.evidence.status,"verified",f.name);
    assert.equal(native.evidence.codeHash,seed.evidence.codeHash,f.name);
  }
  for(const source of ["fn f()->int=int(-9223372036854775808);","fn f()->int=9223372036854775807;",
    "fn f(x:int)->int=x-x;","fn f(x:int)->int requires x>=-100 && x<=100=-(x*x)+17;"]){
    const p=compileNative(source),a=compileNativeSelfhostMachine(p,"f"),b=compileNativeSelfhostMachine(p,"f",{execution:"seed"});
    assert.equal(a.hex,b.hex,source);
  }
  assert.throws(()=>compileNativeSelfhostMachine(compileNative("fn f(x:int)->int=x+1;"),"f"),/fit|range|exact/i);
});
test("GS native image assembly preserves the canonical wrapper and independently checked admission",{skip:!native},()=>temporary(dir=>{
  for(let n=0;n<=6;n++){
    const names=Array.from({length:n},(_,i)=>"x"+i),args=names.map(x=>x+":int").join(","),
      bound=n?" requires "+names.map(x=>x+">=-100 && "+x+"<=100").join(" && "):"",
      source="fn f("+args+")->int"+bound+" = "+(n?names.map((x,i)=>x+"*"+(i+1)).join("+"):"42")+";";
    const p=compileNative(source),a=compileNativeLinuxExecutable(p,"f",{selfhost:true});
    assert.equal(a.manifest.status,"verified");assert.deepEqual(verifyNativeLinuxExecutable(p,"f",a.image),a.manifest);
    assert.deepEqual(compileNativeLinuxExecutable(p,"f",{selfhost:true}).image,a.image);
    const run=executable(dir,a),values=names.map((_,i)=>i-4),r=run(scalarInput(values));
    assert.equal(r.status,0);assert.equal(r.stdout.readBigInt64LE(),runNativeProgram(p,"f",Object.fromEntries(names.map((x,i)=>[x,values[i]]))));
    if(n){assert.equal(run(scalarInput([101,...names.slice(1).map(()=>0)])).status,3);assert.equal(run(Buffer.alloc(8*n-1)).status,2);}
  }
  const p=compileNative("fn f()->int=42;"),plan=prepareNativeX86Codegen(p,"f"),code=runNativeX86Compiler(plan);
  const template=linkNativeLinuxScalar(0,Buffer.from([0xc3]),null).subarray(0,-1),
    image=runNativeX86Compiler(plan,{prefix:template});
  assert.deepEqual(image,linkNativeLinuxScalar(0,code,null));
  const mutated=Buffer.from(image);mutated[mutated.length-2]^=1;
  assert.throws(()=>verifyNativeLinuxExecutable(p,"f",mutated),/GS Linux executable/);
}));
test("last-use allocation reuses spilled slots and supports wide displacements",{skip:!native},()=>temporary(dir=>{
  const n=96,names=Array.from({length:n},(_,i)=>"p"+i),
    source="fn f(x:int,y:int)->int requires -10<=x<=10 && -10<=y<=10 = let "+
      names.map((v,i)=>v+"=x*"+(i+1)+"+y").join(",")+" in ("+names.join("+")+")+("+names.map(v=>v+"*"+v).join("+")+");";
  const p=compileNative(source),plan=prepareNativeX86Codegen(p,"f"),state=runNativeX86Compiler(plan,{compact:false}),
    emitted=decodeNativeX86Codegen(plan,state),proof=verifyNativeMachine(p,"f",emitted.bytes,{width:64,interpretation:"signed"});
  assert.ok(emitted.frame>127);assert.ok(emitted.writes>emitted.highWater);
  assert.equal(emitted.frame,proof.stackBytes);assert.equal(emitted.reads,proof.stackReads);
  assert.equal(emitted.writes,proof.stackWrites);assert.equal(emitted.instructions,proof.instructions);
  assert.deepEqual(runNativeX86Compiler(plan),emitted.bytes);
  const run=executable(dir,compileNativeLinuxExecutable(p,"f",{selfhost:true}));
  for(const [x,y] of [[2,-3],[-10,10],[0,0],[9,8]]){
    const r=run(scalarInput([x,y]));assert.equal(r.status,0);
    assert.equal(r.stdout.readBigInt64LE(),runNativeProgram(p,"f",{x,y}));
  }
}));
test("standalone generator rejects malformed graph geometry and byte values",{skip:!native},()=>temporary(dir=>{
  const p=compileNative("fn f()->int=42;"),plan=prepareNativeX86Codegen(p,"f"),
    artifact=nativeX86CompilerImage(),run=executable(dir,artifact),good=packNativeX86Input(plan);
  assert.deepEqual(run(good).stdout,runNativeX86Compiler(plan));
  assert.equal(good.length,24+4*plan.graph.length);
  for(const [at,value] of [[24,99],[24+4*3,256],[24+4*3,-1]]){
    const b=Buffer.from(good);b.writeInt32LE(value,at);
    const r=run(b);assert.equal(r.status,3);assert.equal(r.stdout.length,0);
  }
  assert.equal(run(good.subarray(0,-1)).status,2);
  const tiny=Buffer.from(good);tiny.writeBigUInt64LE(1n,0);assert.equal(run(tiny).status,3);
}));
test("generic compact byte projection checks extent, status and each source word before output",{skip:!native},()=>temporary(dir=>{
  const p=compileNative("fn f(s:ints,a:ints)->ints=ints_set(ints_set(ints_set(ints_set(ints_set(s,0,ints_get(a,0,0)),1,ints_get(a,1,0)),2,ints_get(a,2,0)),3,ints_get(a,3,0)),4,ints_get(a,4,0));");
  const options={kind:"s32",zeroOwned:true,outputSlice:{statusWord:0,successValue:1,startWord:1,lengthWord:2}},
    artifact=compileNativeLinuxRegions(p,"f",options),run=executable(dir,artifact);
  assert.deepEqual(verifyNativeLinuxRegions(p,"f",artifact.image,options),artifact.manifest);
  function input(values,n=5){
    const b=Buffer.alloc(16+4*values.length);b.writeBigUInt64LE(BigInt(n),0);b.writeBigUInt64LE(BigInt(values.length),8);
    values.forEach((v,i)=>b.writeInt32LE(v,16+4*i));return b;
  }
  assert.equal(run(input([1,3,2,65,66])).stdout.toString(),"AB");
  const empty=run(input([1,5,0,1,2]));assert.equal(empty.status,0);assert.equal(empty.stdout.length,0);
  for(const values of [[0,3,2,65,66],[1,-1,1,65,66],[1,3,-1,65,66],[1,4,2,65,66],[1,3,2,65,256],[1,3,2,-1,66]]){
    const r=run(input(values));assert.equal(r.status,3);assert.equal(r.stdout.length,0);
  }
  const changed=Buffer.from(artifact.image);const pattern=Buffer.from([0x8b,0x06,0x3d,0xff,0,0,0]),at=changed.indexOf(pattern);
  assert.ok(at>176);changed[at+3]=254;assert.throws(()=>verifyNativeLinuxRegions(p,"f",changed,options),/GS Linux regions image/);
}));
test("existing CLI builds self-hosted machine and ELF artifacts",{skip:!native},()=>temporary(dir=>{
  const cli=new URL("../src/cli.mjs",import.meta.url).pathname,source=join(dir,"f.gs"),file=join(dir,"f");
  writeFileSync(source,"fn f(x:int)->int requires -100<=x<=100 = x*x+1;");
  const call=(...args)=>spawnSync(process.execPath,[cli,...args],{env:{PATH:""},timeout:30000,maxBuffer:8*1024*1024});
  const machine=call("native-machine",source,"f","--selfhost");assert.equal(machine.status,0,machine.stderr.toString());
  assert.equal(JSON.parse(machine.stdout).selection.execution,"native");
  const a=call("native-linux",source,"f",file,"--selfhost"),b=call("native-linux-check",source,"f",file);
  assert.equal(a.status,0,a.stderr.toString());assert.equal(b.status,0,b.stderr.toString());
  assert.deepEqual(JSON.parse(a.stdout),JSON.parse(b.stdout));
}));

test("the actual MCP executable export selects native GS emission without changing revision",{skip:!native},async()=>{
  const {Client}=await import("../src/zero-dep-mcp-client.mjs");
  const {StdioClientTransport}=await import("../scripts/dev-js-tests/stdio-fixture.mjs");
  const dir=mkdtempSync(join(tmpdir(),"gs-selfhost-export-"));
  const client=new Client({name:"gs-selfhost-export-test",version:"1"});
  const source="fn f(x:int)->int requires x>=0 && x<=100 = x*x+1;",file=join(dir,"f.gs");
  writeFileSync(file,source);
  try{
    await client.connect(new StdioClientTransport({command:process.execPath,args:[
      new URL("../src/mcp-stdio.mjs",import.meta.url).pathname,"--native-graph",file,
      "--evolution-store",join(dir,"research")]}));
    const r=await client.callTool({name:"gs_native_export",arguments:{expectedRevision:0,
      format:"linux-executable",function:"f",reuseResearch:false,selfhost:true}});
    assert.notEqual(r.isError,true,JSON.stringify(r));
    const result=r.structuredContent;
    assert.equal(result.revision,0);
    assert.deepEqual(Buffer.from(result.image,"base64"),compileNativeLinuxExecutable(compileNative(source),"f",{selfhost:true}).image);
  }finally{await client.close();rmSync(dir,{recursive:true,force:true});}
});

import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync,writeFileSync,mkdtempSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {spawnSync} from "node:child_process";
import {compileNativeLinuxFrontend} from "../src/native-machine-linux-frontend.mjs";
import {verifyNativeLinuxFrontend} from "../src/native-machine-linux-frontend-verify.mjs";
import {compileNative,runNativeProgram} from "../src/native-language.mjs";
import {verifyNativeMachine} from "../src/native-machine-verify.mjs";
import {linkNativeLinuxScalar} from "../src/native-machine-linux-container.mjs";
import {verifyNativeLinuxExecutable} from "../src/native-machine-linux-verify.mjs";
import {selfhostModules,readSelfhostSource} from "../src/selfhost/modules.mjs";
const linux=process.platform==="linux"&&process.arch==="x64";
function temp(fn){
  const dir=mkdtempSync(join(tmpdir(),"gs-source-compiler-"));
  try{return fn(dir);}finally{rmSync(dir,{recursive:true,force:true});}
}
function input(source,ordinal=0){
  const b=Buffer.alloc(16+4*source.length);
  b.writeBigUInt64LE(BigInt(source.length));b.writeBigUInt64LE(BigInt(ordinal),8);
  for(let i=0;i<source.length;i++)b.writeInt32LE(source.charCodeAt(i),16+4*i);
  return b;
}
let compiled;
function compiler(dir){
  compiled??=compileNativeLinuxFrontend(undefined,{mode:"compiler"});
  const file=join(dir,"compiler");writeFileSync(file,compiled.image,{mode:0o700});
  const run=b=>spawnSync(file,[],{input:b,env:{PATH:""},timeout:15000,maxBuffer:2*1024*1024});
  return {...compiled,run};
}
function checked(p,name,bytes){
  return verifyNativeMachine(p,name,bytes,{width:64,interpretation:"signed"});
}
test("one native GS compiler turns original source units into independently verified arithmetic code",{skip:!linux},()=>temp(dir=>{
  const c=compiler(dir);
  assert.equal(c.manifest.runtime.recordEntries,8);
  assert.equal(c.manifest.runtime.processes,1);
  assert.equal(c.manifest.runtime.arenaMappings,1);
  assert.equal(c.manifest.runtime.intermediateTransfers,0);
  assert.equal(c.manifest.output.encoding,"u8");
  assert.deepEqual(verifyNativeLinuxFrontend(undefined,c.image,{mode:"compiler"}),c.manifest);
  const cases=[
    ["fn f()->int=42;","f",0],
    ["fn f(x:int)->int=x;","f",0],
    ["fn f(x:int)->int=x-x;","f",0],
    ["fn f(x:int,y:int)->int requires -100<=x<=100 && -100<=y<=100 = x*y+x-y;","f",0],
    ["fn a(x:int)->int=x; fn b(y:int)->int=y-y;","b",1],
    ["fn f(x:int)->int=(x*18446744073709551616+x)-x*18446744073709551616;","f",0],
    ["fn f()->int=-9223372036854775808;","f",0],
    ["fn f(x:int) ensures result==x;","f",0],
    ["fn f()->int ensures result==1 = 1;","f",0],
    ["fn f(a:int,b:int,c:int,d:int,e:int,f:int)->int requires -10<=a<=10 && -10<=b<=10 && -10<=c<=10 && -10<=d<=10 && -10<=e<=10 && -10<=f<=10 = (a+b)*(c+d)-(e*f);","f",0]
  ];
  for(const [source,name,ordinal] of cases){
    const data=input(source,ordinal),r=c.run(data);
    assert.equal(r.status,0,source);assert.equal(checked(compileNative(source),name,r.stdout).status,"verified");
    assert.deepEqual(c.run(data).stdout,r.stdout,source);
  }
}));
test("native source compiler emits a real GS-owned bootstrap function from its dependency closure",{skip:!linux},()=>temp(dir=>{
  const c=compiler(dir),target=selfhostModules.find(m=>m.source==="selfhost/frontend.gs"),
    source=readSelfhostSource(target),p=compileNative(source),name="frontend_grammar_words",
    ordinal=p.functions.findIndex(f=>f.name===name),r=c.run(input(source,ordinal));
  assert.ok(ordinal>=0);assert.equal(r.status,0);assert.equal(checked(p,name,r.stdout).status,"verified");
  const image=linkNativeLinuxScalar(0,r.stdout,null),manifest=verifyNativeLinuxExecutable(p,name,image);
  assert.equal(manifest.status,"verified");
  const file=join(dir,"component");writeFileSync(file,image,{mode:0o700});
  const v=spawnSync(file,[],{input:Buffer.alloc(0),env:{PATH:""},timeout:5000});
  assert.equal(v.status,0);assert.equal(v.stdout.readBigInt64LE(),runNativeProgram(p,name,{}));
}));
test("source compiler handles invalid geometry, names and unsupported semantic projections without output",{skip:!linux},()=>temp(dir=>{
  const c=compiler(dir);
  for(const [source,ordinal] of [
    ["fn f(x:int)->int=x;",1],["fn f(x:int)->int=y;",0],
    ["fn f(x:bool)->int=1;",0],["fn f(x:int)->bool=x;",0],
    ["fn f(x:int,x:int)->int=x;",0],["fn f()->int=1; fn f()->int=2;",0],
    ["fn f(x:int)->int=x<0?1:2;",0],["fn f(x:int)->int=x",0],
    ["fn f()->int ensures result>0;",0]
  ]){
    const r=c.run(input(source,ordinal));
    assert.equal(r.status,3,source);assert.equal(r.stdout.length,0,source);
  }
  const good=input("fn f()->int=1;"),short=c.run(good.subarray(0,-1));
  assert.equal(short.status,2);assert.equal(short.stdout.length,0);
  // Native source emission is a candidate: machine proof, not the
  // compiler's success status, establishes exact mathematical fit.
  const source="fn f(x:int)->int=x+1;",r=c.run(input(source));
  assert.equal(r.status,0);assert.throws(()=>checked(compileNative(source),"f",r.stdout),/exact result does not fit/);
}));
test("source compiler image decoder rejects protocol and embedded kernel mutations",{skip:!linux},()=>temp(dir=>{
  const c=compiler(dir);
  for(const at of [176,c.manifest.kernel.offset,c.manifest.grammar.offset]){
    const b=Buffer.from(c.image);b[at]^=1;
    assert.throws(()=>verifyNativeLinuxFrontend(undefined,b,{mode:"compiler"}),/GS Linux/);
  }
}));
test("existing CLI builds and verifies the standalone native source compiler",{skip:!linux},()=>temp(dir=>{
  const cli=new URL("../src/cli.mjs",import.meta.url).pathname,compiler=join(dir,"compiler"),
    source=join(dir,"f.gs"),kernel=join(dir,"f.bin"),text="fn f(x:int)->int=x-x;";
  writeFileSync(source,text);
  const call=(...args)=>spawnSync(process.execPath,[cli,...args],{env:{PATH:""},timeout:30000,maxBuffer:8*1024*1024});
  const a=call("native-linux-frontend",compiler,"--compiler"),
    b=call("native-linux-frontend-check",compiler,"--compiler");
  assert.equal(a.status,0,a.stderr.toString());assert.equal(b.status,0,b.stderr.toString());
  assert.deepEqual(JSON.parse(a.stdout),JSON.parse(b.stdout));
  const r=spawnSync(compiler,[],{input:input(text),env:{PATH:""},timeout:10000});
  assert.equal(r.status,0);writeFileSync(kernel,r.stdout);
  const proof=call("native-machine-check",source,"f",kernel,"64","signed");
  assert.equal(proof.status,0,proof.stderr.toString());
  assert.equal(JSON.parse(proof.stdout).status,"verified");
}));

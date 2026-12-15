import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync,writeFileSync,mkdtempSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {spawnSync} from "node:child_process";
import {compileNative,runNativeProgram,validateNativeProgram} from "../src/native-language.mjs";
import {compileNativeMachine} from "../src/native-machine.mjs";
import {compileNativeLinuxExecutable} from "../src/native-machine-linux.mjs";
import {verifyNativeLinuxExecutable} from "../src/native-machine-linux-verify.mjs";
import {verifyNativeMachine} from "../src/native-machine-verify.mjs";
import {prepareNativeX86,decodeNativeX86Control,runNativeX86Compiler,nativeX86CompilerImage,
  packNativeX86Input,compileNativeSelfhostMachine} from "../src/native-machine-selfhost.mjs";
const linux=process.platform==="linux"&&process.arch==="x64";
function temp(fn){const dir=mkdtempSync(join(tmpdir(),"gs-native-control-"));try{return fn(dir);}finally{rmSync(dir,{recursive:true,force:true});}}
function exec(dir,image,values){
  const file=join(dir,"program");writeFileSync(file,image,{mode:0o700});
  const input=Buffer.alloc(8*values.length);values.forEach((v,i)=>input.writeBigInt64LE(BigInt(v),8*i));
  return spawnSync(file,[],{input,env:{PATH:""},timeout:10000,maxBuffer:16*1024*1024});
}
function check(dir,p,name,samples){
  const a=compileNativeMachine(p,name,{selfhost:true}),b=compileNativeSelfhostMachine(p,name,{execution:"seed"});
  assert.equal(a.hex,b.hex,name);assert.equal(a.evidence.status,"verified");
  const img=compileNativeLinuxExecutable(p,name,{selfhost:true});
  assert.deepEqual(verifyNativeLinuxExecutable(p,name,img.image),img.manifest);
  const f=p.functions.find(f=>f.name===name);
  for(const values of samples){
    const r=exec(dir,img.image,values);
    assert.equal(r.status,0,String(r.signal??r.error));
    assert.equal(r.stdout.readBigInt64LE(),runNativeProgram(p,name,Object.fromEntries(f.parameters.map((v,i)=>[v.name,values[i]]))),name);
  }
  return {a,img};
}
test("native GS decision layout emits all comparison widths, boolean combinations and shared leaves",{skip:!linux},()=>temp(dir=>{
  const sources=[
    "fn f(x:int)->int=x<0?1:2;",
    "fn f(x:int)->int=x<-128?1:x<128?2:x<2147483647?3:4;",
    "fn f(x:int)->int=x<9223372036854775807?1:2;",
    "fn f(x:int,y:int)->int=x<y || x==0 ? 1 : y==0 && x>=0 ? 2 : 3;",
    "fn f(x:int,y:int,z:int)->int=(x<y?1:2)+(y<z?1:2)+(x<z?1:2);"
  ];
  for(const source of sources){
    const p=compileNative(source),n=p.functions[0].parameters.length,
      samples=[-9223372036854775808n,-129n,-128n,-1n,0n,1n,127n,128n,2147483647n,9223372036854775807n].map(x=>Array.from({length:n},(_,i)=>i?BigInt(i-1):x));
    check(dir,p,"f",samples);
  }
  const p=compileNative(sources[0]),a=compileNativeMachine(p,"f",{selfhost:true});
  assert.equal(a.evidence.bytes,28);
}));
test("computed decisions preserve all ABI arguments, with nested private arithmetic frames",{skip:!linux},()=>temp(dir=>{
  const p=compileNative("fn f(a:int,b:int,c:int,d:int,e:int,f:int)->int requires -100<=a<=100 && -100<=b<=100 && -100<=c<=100 && -100<=d<=100 && -100<=e<=100 && -100<=f<=100 = a*b+c*d+e*f<20 ? a+b+c+d+e+f : a-b+c-d+e-f;");
  const {a,img}=check(dir,p,"f",[[1,2,3,4,5,6],[0,0,0,0,0,0],[-100,100,-100,100,100,-100]]);
  assert.ok(a.evidence.stackBytes>=48);assert.ok(a.evidence.stackReads>=6);
  assert.equal(exec(dir,img.image,[101,0,0,0,0,0]).status,3);
}));
test("exact quotient and residue recurrence reductions emit native GS arithmetic and decision tails",{skip:!linux},()=>temp(dir=>{
  const p=compileNative("fn step(s:int,i:int)->int=s+i; fn f(x:int)->int requires 0<=x<=1000000 = iterate(step,x,0);");
  const {a}=check(dir,p,"f",[[0],[1],[2],[100],[1000000]]);
  assert.equal(a.evidence.recurrences.scale,"2");
  const c=compileNative(readFileSync(new URL("../examples/native-control-cycle.gs",import.meta.url),"utf8"));
  for(const name of ["cycle_arbitrary","cycle_any_three","cycle_signed_residue"]){
    const n=c.functions.find(f=>f.name===name).parameters.length,
      vals=[-10n,-3n,-1n,0n,1n,2n,3n,10n,99n].map(x=>Array.from({length:n},(_,i)=>i?2n:x));
    const r=check(dir,c,name,vals);
    assert.ok(r.a.evidence.recurrences,name);
  }
  const r=check(dir,c,"cycle_signed_residue",[[-(1n<<63n)],[(1n<<63n)-1n]]);
  assert.ok(r.a.evidence.control.decisions);
}));
test("reverse layout chooses long and short forward edges and produces a single compact byte stream",{skip:!linux},()=>temp(dir=>{
  const cases=Array.from({length:24},(_,i)=>"x<"+(i+1)+"?"+(100+i)+":").join("");
  const p=compileNative("fn f(x:int)->int="+cases+"999;"),plan=prepareNativeX86(p,"f");
  const raw=runNativeX86Compiler(plan),state=runNativeX86Compiler(plan,{compact:false});
  assert.deepEqual(raw,decodeNativeX86Control(plan,state).bytes);
  assert.ok(raw.length>127);assert.ok(raw.includes(0x0f));assert.ok(raw.includes(0xeb)||raw.some(b=>b>=0x70&&b<=0x7f));
  verifyNativeMachine(p,"f",raw,{width:64,interpretation:"signed"});
  const img=compileNativeLinuxExecutable(p,"f",{selfhost:true});
  for(let i=-1;i<=25;i++)assert.equal(exec(dir,img.image,[i]).stdout.readBigInt64LE(),runNativeProgram(p,"f",{x:i}));
}));
test("native decision compiler rejects backward edges, invalid payload and register geometry",{skip:!linux},()=>temp(dir=>{
  const p=compileNative("fn f(x:int)->int=x<0?1:2;"),plan=prepareNativeX86(p,"f"),
    artifact=nativeX86CompilerImage({control:true}),file=join(dir,"compiler");
  writeFileSync(file,artifact.image,{mode:0o700});
  const run=input=>spawnSync(file,[],{input,env:{PATH:""},timeout:10000});
  const good=packNativeX86Input(plan);
  assert.deepEqual(run(good).stdout,runNativeX86Compiler(plan));
  for(const [i,v] of [[1,1],[2,plan.blocks+1],[3,255],[4,4],[6,-1],[7,7]]){
    const bad=Buffer.from(good);bad.writeInt32LE(v,40+4*i);
    const r=run(bad);assert.equal(r.status,3,"field "+i);assert.equal(r.stdout.length,0);
  }
  const tiny=Buffer.from(good);tiny.writeBigUInt64LE(1n);assert.equal(run(tiny).status,3);
  assert.equal(run(good.subarray(0,-1)).status,2);
  const bytes=runNativeX86Compiler(plan),changed=Buffer.from(bytes);changed[changed.length-2]^=1;
  assert.throws(()=>verifyNativeMachine(p,"f",changed,{width:64,interpretation:"signed"}));
}));
test("standalone ELF admission uses the same self-hosted decision compiler",{skip:!linux},()=>temp(dir=>{
  const p=compileNative("fn f(x:int,y:int)->int requires x>=-100 && x<=100 && y>=-100 && y<=100 && x<y = x-y;");
  const img=compileNativeLinuxExecutable(p,"f",{selfhost:true});
  assert.equal(exec(dir,img.image,[2,3]).stdout.readBigInt64LE(),-1n);
  assert.equal(exec(dir,img.image,[9,9]).status,3);
  assert.equal(exec(dir,img.image,[101,0]).status,3);
}));

import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync,writeFileSync,mkdtempSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {spawnSync,execFileSync} from "node:child_process";
import {compileNative,validateNativeProgram,runNativeProgram} from "../src/native-language.mjs";
import {compileNativeModule} from "../src/native-codegen.mjs";
import {compileNativeMachine} from "../src/native-machine.mjs";
import {verifyNativeMachine} from "../src/native-machine-verify.mjs";
import {machineFunction,MachineLoweringUnsupported} from "../src/native-machine-domain.mjs";
import {additivePolynomialRecurrence} from "../src/native-recurrence.mjs";
import {compileNativeFirmware} from "../src/native-machine-firmware.mjs";
import {verifyNative} from "../src/native-proof.mjs";
const source=readFileSync(new URL("../examples/native-recurrence.gs",import.meta.url),"utf8"),p=compileNative(source);
const targets=["x86_64-sysv","armv7m-thumb","riscv32-ilp32"],raw=r=>Buffer.from(r.hex,"hex");
const options=r=>({target:r.target,width:r.evidence.width,interpretation:r.evidence.interpretation});
const load=async c=>(await import("data:text/javascript,"+encodeURIComponent(c.source))).nativeFunctions;
const T=n=>n*(n-1n)/2n,S=n=>n*(n-1n)*(2n*n-1n)/6n;
function expected(name,[n,c,s]){
  const k=n>0n?n:0n;
  switch(name){
    case "square":return k*k;
    case "triangle":case "huge_triangle":return T(k);
    case "negative":return -T(k);
    case "double_triangle":return 2n*T(k);
    case "squares":return S(k);
    case "cubes":return T(k)**2n;
    case "pairs":return k*(k-1n)*(k-2n)/3n;
    case "nested":return S(k)+T(k);
    case "captured":return s+c*T(k);
    default:throw Error(name);
  }
}
function cases(fn,limit){
  const nMax=BigInt(({square:65535,triangle:32768,negative:32768,double_triangle:32768,squares:1000,cubes:200,pairs:1000,nested:1000,captured:1000,huge_triangle:1000000000})[fn.name]);
  const nMin=fn.name==="triangle"?-100n:fn.name==="captured"?-10n:0n;
  let seed=0x5194a8e3n;
  const rng=()=>seed=BigInt.asUintN(64,seed*6364136223846793005n+1442695040888963407n);
  return Array.from({length:limit},(_,i)=>{
    const n=i===0?nMin:i===1?nMax:i===2?0n:i===3?1n:i===4?2n:nMin+rng()%(nMax-nMin+1n),
      values=fn.name==="captured"?[n,BigInt(i%17-8),BigInt(i%201-100)]:[n];
    return {values,arguments:Object.fromEntries(fn.parameters.map((p,j)=>[p.name,values[j].toString()])),function:fn.name,expected:expected(fn.name,values)};
  });
}
const entries=p.functions.filter(f=>!f.name.endsWith("_step"));
test("checked antiderivatives replace whole counted passes without changing exact semantics",async t=>{
  const opt=compileNativeModule(p),base=compileNativeModule(p,{optimize:false}),a=await load(opt),b=await load(base);
  assert.equal(opt.optimization.closedFormIterations,11);
  assert.equal(opt.source.includes("function iterate("),false);
  assert.ok(base.source.includes("function iterate("));
  for(const fn of entries)for(let n=0;n<=24;n++){
    const args=fn.name==="captured"?[BigInt(n),-7n,13n]:[BigInt(n)],want=expected(fn.name,args);
    assert.equal(b[fn.name](...args),want);
    assert.equal(a[fn.name](...args),want);
    assert.equal(runNativeProgram(p,fn.name,Object.fromEntries(fn.parameters.map((v,i)=>[v.name,args[i]]))),want);
  }
  const big=compileNative("fn step(a:int,i:int,c:int)->int=a+c*i*i; fn f(n:int,c:int)->int=iterate(step,n,17,c);"),
    bigOpt=await load(compileNativeModule(big)),n=1000000000000n;
  assert.equal(bigOpt.f(n,3n),17n+3n*S(n));assert.equal(runNativeProgram(big,"f",{n,c:3n}),17n+3n*S(n));
  assert.equal(bigOpt.f(-n,3n),17n);
  const rec=additivePolynomialRecurrence(p.functions.find(f=>f.name==="square_step"));
  assert.equal(rec.denominator,6n);assert.equal(rec.degree,2);assert.ok(Object.isFrozen(rec.numerator));
  t.diagnostic(JSON.stringify({eliminatedIterations:opt.optimization.closedFormIterations,logicalCount:String(n),exactResult:String(bigOpt.f(n,3n))}));
});
test("partial steps and eager captures retain the original failure and fallback",async()=>{
  const src="fn p(a:int,i:int)->int requires i<2 = a+i; fn f(n:int)->int=iterate(p,n,0); fn bad(x:int)->int requires x>0=x; fn same(a:int,i:int,c:int)->int=a; fn eager(n:int,x:int)->int=iterate(same,n,0,bad(x)); fn product(a:int,i:int)->int=a*(i+1); fn factorial(n:int)->int=iterate(product,n,1);";
  const v=compileNative(src),a=await load(compileNativeModule(v)),b=await load(compileNativeModule(v,{optimize:false}));
  for(const m of [a,b]){
    assert.equal(m.f(2n),1n);assert.equal(m.f(0n),0n);assert.throws(()=>m.f(3n),/precondition/);
    assert.throws(()=>m.eager(0n,-1n),/precondition/);assert.equal(m.factorial(10n),3628800n);
  }
  assert.throws(()=>runNativeProgram(v,"f",{n:3}),/precondition/);
  assert.throws(()=>runNativeProgram(v,"eager",{n:0,x:-1}),/precondition/);
  assert.throws(()=>compileNativeMachine(v,"eager"),MachineLoweringUnsupported);
  assert.throws(()=>compileNativeMachine(v,"factorial"),MachineLoweringUnsupported);
});
test("machine recurrence receipts bind dependencies and independently validate modular quotient tails",t=>{
  const dir=mkdtempSync(join(tmpdir(),"gs-recurrence-proof-")),metrics=[];
  try{
    for(const target of targets)for(const f of entries.filter(f=>target==="x86_64-sysv"||f.name!=="huge_triangle")){
      const r=compileNativeMachine(p,f.name,{target,proofCacheDir:dir}),v=verifyNativeMachine(p,f.name,raw(r),options(r));
      assert.equal(v.status,"verified");assert.equal(v.recurrences.method,"checked-discrete-antiderivative-v1");
      assert.equal(v.functionHash,f.semanticHash);assert.equal(compileNativeMachine(p,f.name,{target,proofCacheDir:dir}).evidence.cacheStatus,"hit");
      assert.ok(v.instructions<80);assert.ok(Object.isFrozen(machineFunction(p,f.name,target).fn.body));
      metrics.push({target,name:f.name,bytes:v.bytes,instructions:v.instructions,scale:v.recurrences.scale,width:v.width});
      if(f.name==="negative"){
        const corrupted=raw(r);
        if(target==="x86_64-sysv"){
          const idx=corrupted.indexOf(Buffer.from([0xc1,0xf8,1]));assert.ok(idx>=0);corrupted[idx+2]=2;
        }else if(target==="armv7m-thumb")corrupted.writeUInt16LE(corrupted.readUInt16LE(corrupted.length-4)^0x40,corrupted.length-4);
        else corrupted.writeUInt32LE(corrupted.readUInt32LE(corrupted.length-8)^0x100000,corrupted.length-8);
        assert.throws(()=>verifyNativeMachine(p,f.name,corrupted,options(r)));
      }
    }
    const old=compileNative("fn step(a:int,i:int)->int=a+i; fn f(n:int)->int requires n>=0 && n<=1000 = iterate(step,n,0);"),
      changed=compileNative("fn step(a:int,i:int)->int=a+2*i; fn f(n:int)->int requires n>=0 && n<=1000 = iterate(step,n,0);");
    const a=compileNativeMachine(old,"f",{proofCacheDir:dir}),b=compileNativeMachine(changed,"f",{proofCacheDir:dir});
    assert.equal(a.evidence.functionHash,b.evidence.functionHash);assert.notEqual(a.evidence.executionHash,b.evidence.executionHash);
    assert.throws(()=>verifyNativeMachine(changed,"f",raw(a),{...options(a),proofCacheDir:dir}));
    assert.equal(b.evidence.cacheStatus,"miss");
  }finally{rmSync(dir,{recursive:true,force:true});}
  t.diagnostic(JSON.stringify(metrics));
});
test("native proof verifies integral recurrence contracts",async()=>{
  const v=await verifyNative(source,{solver:"native"});
  for(const name of ["square","double_triangle"])assert.equal(v.functions.find(f=>f.name===name).status,"proven",name);
});
test("actual x86-64 machine code evaluates the closed forms including 64-bit quotient",{
  skip:process.platform!=="linux"||process.arch!=="x64"||spawnSync("gcc",["--version"]).status!==0
},t=>{
  const dir=mkdtempSync(join(tmpdir(),"gs-recurrence-x86-"));let calls=0;
  try{
    const objects=[],decls=[],checks=[];
    for(const f of entries)for(const optimize of [false,true]){
      const r=compileNativeMachine(p,f.name,{optimize}),symbol=r.symbol+(optimize?"_opt":"_base"),
        asm=join(dir,symbol+".s"),obj=join(dir,symbol+".o"),bin=join(dir,symbol+".bin");
      writeFileSync(asm,r.assembly.replaceAll(r.symbol,symbol));execFileSync("gcc",["-c",asm,"-o",obj]);
      execFileSync("objcopy",["-O","binary","-j",".text",obj,bin]);assert.deepEqual(readFileSync(bin),raw(r));
      objects.push(obj);decls.push("extern int64_t "+symbol+"("+f.parameters.map(()=>"int64_t").join(",")+");");
      const arg=v=>"(int64_t)UINT64_C("+BigInt.asUintN(64,v)+")";
      for(const c of cases(f,64)){
        checks.push("if("+symbol+"("+c.values.map(arg).join(",")+")!="+arg(c.expected)+")return "+(calls%250+1)+";");calls++;
      }
    }
    const file=join(dir,"test.c"),exe=join(dir,"test");
    writeFileSync(file,["#include <stdint.h>",...decls,"int main(void){",...checks,"return 0;}"].join("\n"));
    execFileSync("gcc",["-O1",file,...objects,"-o",exe]);execFileSync(exe);
  }finally{rmSync(dir,{recursive:true,force:true});}
  t.diagnostic(JSON.stringify({actualCalls:calls}));
});
test("actual Cortex-M3 firmware executes the same rational and integral recurrence kernels",{
  skip:spawnSync("qemu-system-arm",["--version"]).status!==0,timeout:30000
},t=>{
  const dir=mkdtempSync(join(tmpdir(),"gs-recurrence-arm-")),cs=entries.filter(f=>f.name!=="huge_triangle").flatMap(f=>cases(f,64)),
    expected=Buffer.alloc(cs.length*4);
  cs.forEach((c,i)=>expected.writeUInt32LE(Number(BigInt.asUintN(32,c.expected)),i*4));
  try{
    for(const optimize of [false,true]){
      const r=compileNativeFirmware(p,cs,{optimize,testExit:true}),file=join(dir,"image.bin");writeFileSync(file,r.image);
      const run=spawnSync("qemu-system-arm",["-M","mps2-an385","-display","none","-monitor","none","-serial","stdio","-semihosting-config","enable=on,target=native","-kernel",file],{timeout:20000,maxBuffer:1024*1024});
      assert.equal(run.error,undefined,run.stderr?.toString());assert.equal(run.status,0,run.stderr?.toString());assert.deepEqual(run.stdout,expected);
    }
  }finally{rmSync(dir,{recursive:true,force:true});}
  t.diagnostic(JSON.stringify({actualCalls:cs.length*2}));
});

test("counted recurrence plan identity includes capture positions across revisions",async()=>{
  const a=compileNative("fn step(a:int,i:int,c:int,d:int)->int=a+c; fn f(n:int)->int=iterate(step,n,0,3,7);");
  const b=validateNativeProgram({schema:a.schema,functions:[compileNative("fn step(a:int,i:int,d:int,c:int)->int=a+c;").functions[0],a.functions[1]]});
  assert.equal(a.functions[1],b.functions[1]);
  assert.equal((await load(compileNativeModule(a))).f(10n),30n);
  assert.equal((await load(compileNativeModule(b))).f(10n),70n);
});

import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync,writeFileSync,mkdtempSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {spawnSync,execFileSync} from "node:child_process";
import {compileNative,validateNativeProgram,runNativeProgram} from "../src/native-language.mjs";
import {compileNativeModule} from "../src/native-codegen.mjs";
import {affineStateRecurrence,executeStateRecurrence,polynomialStateRecurrence} from "../src/native-recurrence-state.mjs";
import {compileNativeMachine} from "../src/native-machine.mjs";
import {verifyNativeMachine} from "../src/native-machine-verify.mjs";
import {MachineLoweringUnsupported} from "../src/native-machine-domain.mjs";
import {compileNativeFirmware} from "../src/native-machine-firmware.mjs";
import {verifyNative,createNativeCertificate,verifyNativeCertificate} from "../src/native-proof.mjs";

const source=readFileSync(new URL("../examples/native-state-recurrence.gs",import.meta.url),"utf8"),program=compileNative(source);
const nonlinearSource=readFileSync(new URL("../examples/native-nonlinear-recurrence.gs",import.meta.url),"utf8"),
  nonlinearProgram=compileNative(nonlinearSource),machineSource=source+"\n"+nonlinearSource,machineProgram=compileNative(machineSource);
const nonlinearNames=["accumulated","accumulated6","mixed_result","cascade_result"];
const nonlinearRec=name=>affineStateRecurrence(nonlinearProgram.functions.find(f=>f.name===name));
const load=async m=>(await import("data:text/javascript,"+encodeURIComponent(m.source))).nativeFunctions;
const fn=name=>program.functions.find(f=>f.name===name),rec=name=>affineStateRecurrence(fn(name));
const raw=r=>Buffer.from(r.hex,"hex"),options=r=>({target:r.target,width:r.evidence.width,interpretation:r.evidence.interpretation});
const names=["position","velocity","integral_position","clock_position"],targets=["x86_64-sysv","armv7m-thumb","riscv32-ilp32"];
const T=n=>n*(n-1n)/2n,C=n=>n*(n-1n)*(n-2n)/6n,
  S2=n=>n*(n-1n)*(2n*n-1n)/6n,
  S4=n=>n*(n-1n)*(2n*n-1n)*(3n*n*n-3n*n-1n)/30n,
  cascadeSum=n=>(2n*S4(n)-3n*T(n)**2n+S2(n))/6n;
function expected(name,n){
  switch(name){case "position":return 3n*T(n);case "velocity":return 3n*n;case "integral_position":return 2n*T(n);case "clock_position":return C(n);
    case "accumulated":return S2(n);case "accumulated6":return 6n*S2(n);
    case "mixed_result":return 2n*S2(n);case "cascade_result":return cascadeSum(n);default:throw Error(name);}
}
function samples(name){
  const max=name==="cascade_result"?50n:nonlinearNames.includes(name)||name==="clock_position"?1000n:10000n;
  let seed=0x4c671d0bn;
  return Array.from({length:64},(_,i)=>{
    seed=BigInt.asUintN(64,seed*6364136223846793005n+1442695040888963407n);
    return i===0?0n:i===1?1n:i===2?2n:i===3?max:seed%(max+1n);
  });
}

test("exact affine state transitions preserve every coordinate, shape and evaluation order",async()=>{
  const optimized=compileNativeModule(program),a=await load(optimized),b=await load(compileNativeModule(program,{optimize:false}));
  assert.equal(optimized.optimization.acceleratedStateIterations,10);
  assert.ok(optimized.source.includes("function executeStateRecurrence("));
  assert.equal(optimized.source.match(/^const sr\d+=/gm).length,5);
  for(const n of [-2n,0n,1n,2n,3n,7n,31n,100n]){
    for(const c of [-3n,0n,1n,5n]){
      for(const name of ["motion","clock_state","geometric"]){
        const expected=b[name](n,c);
        assert.deepEqual(a[name](n,c),expected);
        assert.deepEqual(runNativeProgram(program,name,{n,c}),expected);
      }
      for(const s of [[],[7n],[3n,5n],[11n,13n,17n]]){
        const expected=b.motion_from(n,s,c);
        assert.deepEqual(a.motion_from(n,s,c),expected);
        assert.deepEqual(runNativeProgram(program,"motion_from",{n,s,c}),expected);
      }
    }
    for(const name of ["fibonacci","rotation"]){
      assert.deepEqual(a[name](n),b[name](n));
      assert.deepEqual(runNativeProgram(program,name,{n}),b[name](n));
    }
  }
  const empty=compileNative("fn step(s:ints,i:int)->ints=ints(); fn f(n:int,s:ints)->ints=iterate(step,n,s);"),
    generated=await load(compileNativeModule(empty));
  assert.deepEqual(generated.f(1000000000000n,[3n,5n]),[]);
  assert.deepEqual(generated.f(0n,[3n,5n]),[3n,5n]);
  assert.ok(Object.isFrozen(generated.f(3n,[3n,5n])));
});

test("finite differences, exact periods and binary powers eliminate repeated state steps",async t=>{
  const n=1000000000000n,a=await load(compileNativeModule(program)),motion=rec("motion_step"),clock=rec("clock_step"),
    rotation=rec("rotation_step"),fib=rec("fib_step");
  assert.equal(motion.nilpotentDepth,2);assert.equal(clock.nilpotentDepth,3);
  assert.equal(rotation.nilpotentDepth,undefined);assert.equal(fib.nilpotentDepth,undefined);
  const m={},c={},r={},f={};
  assert.deepEqual(executeStateRecurrence(n,[0n,0n],[3n],motion,undefined,m),[3n*T(n),3n*n]);
  assert.deepEqual(executeStateRecurrence(n,[0n,0n],[2n],clock,undefined,c),[2n*C(n),2n*T(n)]);
  const seed=[7n,13n,29n],i=Number(n%3n),rotated=seed.slice(i).concat(seed.slice(0,i));
  assert.deepEqual(executeStateRecurrence(n,seed,[],rotation,undefined,r),rotated);
  let x=0n,y=1n;for(let j=0;j<100000;j++)[x,y]=[y,x+y];
  assert.deepEqual(executeStateRecurrence(100000n,[0n,1n],[],fib,undefined,f),[x,y]);
  assert.deepEqual(a.motion(n,3n),[3n*T(n),3n*n]);
  assert.deepEqual(a.clock_state(n,2n),[2n*C(n),2n*T(n)]);
  assert.deepEqual(a.rotation(n),rotated);
  assert.equal(m.matrixVectorProducts,2);assert.equal(c.matrixVectorProducts,3);
  assert.equal(r.period,"3");assert.equal(r.remainingSteps,"1");assert.equal(r.matrixSquares,undefined);assert.equal(r.matrixVectorProducts,1);assert.ok(f.matrixSquares<=16);
  t.diagnostic(JSON.stringify({logicalSteps:String(n),motion:m,clock:c,rotation:r,fibonacci100000:f,fibonacciBits:x.toString(2).length}));
});

test("seed shape mismatch consumes one exact initial step and nonlinear or partial transitions fall back",async()=>{
  const plan=rec("motion_step"),metrics={};
  const result=executeStateRecurrence(1000000000000n,[5n],[2n],plan,
    (s,i,c)=>runNativeProgram(program,"motion_step",{s,i,c}),metrics);
  assert.deepEqual(result,[5n+2n*T(1000000000000n),2000000000000n]);assert.equal(metrics.initialSteps,1);
  const partial=compileNative("fn bad(x:int)->int requires x>0=x; fn step(s:ints,i:int,c:int)->ints=ints(ints_get(s,0,0)+c); fn eager(n:int,c:int)->ints=iterate(step,n,ints(0),bad(c)); fn nonlinear(s:ints,i:int)->ints=ints(ints_get(s,0,0)*ints_get(s,0,0)+1); fn nonlinear_run(n:int)->ints=iterate(nonlinear,n,ints(1)); fn limited(s:ints,i:int)->ints requires i<2=ints(i); fn limited_run(n:int)->ints=iterate(limited,n,ints(0));");
  const a=await load(compileNativeModule(partial)),b=await load(compileNativeModule(partial,{optimize:false}));
  assert.equal(affineStateRecurrence(partial.functions.find(f=>f.name==="nonlinear")),undefined);
  assert.equal(affineStateRecurrence(partial.functions.find(f=>f.name==="limited")),undefined);
  for(const m of [a,b]){
    assert.throws(()=>m.eager(0n,-1n),/precondition/);assert.throws(()=>m.limited_run(3n),/precondition/);
    assert.deepEqual(m.nonlinear_run(5n),[458330n]);assert.deepEqual(m.limited_run(2n),[1n]);
  }
});

test("state transition normal forms are positional, capture polynomial coefficients and preserve eager first-step shape",async()=>{
  const src="fn step(s:ints,i:int,c:int,d:int)->ints=ints_concat(ints(ints_get(s,0,ints_len(s))+c*c*ints_get(s,1,d)),ints(ints_get(s,1,d)+i)); fn f(n:int,s:ints,c:int,d:int)->ints=iterate(step,n,s,c,d);";
  const p=compileNative(src),a=await load(compileNativeModule(p)),b=await load(compileNativeModule(p,{optimize:false}));
  const plan=affineStateRecurrence(p.functions[0]);assert.equal(plan.nilpotentDepth,3);
  let seed=0x125abn;
  const next=()=>Number(seed=BigInt.asUintN(32,seed*1664525n+1013904223n));
  for(let j=0;j<100;j++){
    const n=BigInt(next()%15),s=Array.from({length:next()%4},()=>BigInt(next()%17-8)),c=BigInt(next()%7-3),d=BigInt(next()%9-4);
    assert.deepEqual(a.f(n,s,c,d),b.f(n,s,c,d));
  }
  const same=compileNative("fn other(v:ints,k:int,x:int,y:int)->ints=ints(ints_get(v,0,ints_len(v))+x*x*ints_get(v,1,y),ints_get(v,1,y)+k);");
  assert.equal(affineStateRecurrence(same.functions[0]).key,plan.key);
  const changed=validateNativeProgram({schema:p.schema,functions:[compileNative(src.split(" fn f")[0].replace("c*c*","d*d*")).functions[0],p.functions[1]]});
  assert.notEqual(affineStateRecurrence(changed.functions[0]).key,plan.key);
  const newModule=await load(compileNativeModule(changed));assert.notDeepEqual(newModule.f(10n,[0n,1n],2n,3n),a.f(10n,[0n,1n],2n,3n));
});

test("checked polynomial state components reach symbolic and machine proof with dependency-sensitive receipts",async t=>{
  assert.deepEqual(polynomialStateRecurrence(rec("motion_step")).components.map(x=>x.denominator),[2n,1n]);
  assert.equal(polynomialStateRecurrence(rec("fib_step")),undefined);
  const v=await verifyNative(machineSource,{solver:"auto"});
  for(const name of ["velocity","integral_position","accumulated6"])assert.equal(v.functions.find(f=>f.name===name).status,"proven",name);
  const dir=mkdtempSync(join(tmpdir(),"gs-state-proof-")),metrics=[];
  try{
    for(const target of targets)for(const name of [...names,...nonlinearNames]){
      const r=compileNativeMachine(machineProgram,name,{target,proofCacheDir:dir}),e=verifyNativeMachine(machineProgram,name,raw(r),options(r));
      assert.equal(e.recurrences.method,"checked-polynomial-state-refinement-v1");
      assert.equal(e.recurrences.steps[0].kind,"affine-state");assert.ok(e.instructions<40);
      assert.equal(compileNativeMachine(machineProgram,name,{target,proofCacheDir:dir}).evidence.cacheStatus,"hit");
      if(nonlinearNames.includes(name))assert.equal(e.recurrences.steps[0].representation,"polynomial-observables");
      metrics.push({target,name,bytes:e.bytes,instructions:e.instructions,scale:e.recurrences.scale});
      const corrupted=raw(r);corrupted[corrupted.length-1]^=0x80;assert.throws(()=>verifyNativeMachine(machineProgram,name,corrupted,options(r)));
    }
    const a=compileNativeMachine(program,"position",{proofCacheDir:dir}),changed=compileNative(source.replace("ints_get(s,1,0)+c);","ints_get(s,1,0)+2*c);"));
    const b=compileNativeMachine(changed,"position",{proofCacheDir:dir});
    assert.equal(a.evidence.functionHash,b.evidence.functionHash);assert.notEqual(a.evidence.executionHash,b.evidence.executionHash);
    assert.throws(()=>verifyNativeMachine(changed,"position",raw(a),{...options(a),proofCacheDir:dir}));
    const mismatched=compileNative("fn step(s:ints,i:int)->ints=ints(ints_get(s,0,7)+1); fn f(n:int)->int requires n>=0 && n<=10 = ints_get(iterate(step,n,ints()),0,0);");
    assert.throws(()=>compileNativeMachine(mismatched,"f"),MachineLoweringUnsupported);
  }finally{rmSync(dir,{recursive:true,force:true});}
  t.diagnostic(JSON.stringify(metrics));
});

test("proved operator periods reach mathematical observations and all machine targets",async t=>{
  const text="fn flip(x:int,i:int)->int=-x; "+
    "fn invariant(n:int,x:int)->int ensures result*result==x*x=iterate(flip,n,x); "+
    "fn even(k:int,x:int)->int ensures result==x=iterate(flip,2*k,x); "+
    "fn odd(k:int,x:int)->int requires k>=0 ensures result==-x=iterate(flip,2*k+1,x); "+
    "fn reset_step(s:ints,i:int,c:int)->ints=ints(0,c*ints_get(s,0,0)*ints_get(s,0,0)); "+
    "fn reset(n:int,x:int,y:int,c:int)->int ensures result==(n<1 ? y : n<2 ? c*x*x : 0)=ints_get(iterate(reset_step,n,ints(x,y),c),1,0); "+
    "fn alternating(n:int,x:int)->int requires n>=-1000000 && n<=1000000 && x>=-1000 && x<=1000=iterate(flip,n,x);";
  const p=compileNative(text),report=await verifyNative(text,{solver:"native",proofSpace:false}),metrics=[];
  for(const name of ["invariant","even","odd","reset"]){
    assert.equal(report.functions.find(f=>f.name===name).status,"proven",name);
    const c=createNativeCertificate(p,name);
    assert.equal(c.status,"proven",name);
    assert.equal(verifyNativeCertificate(p,name,c.certificate).status,"verified",name);
  }
  const plan=affineStateRecurrence(p.functions.find(f=>f.name==="reset_step"));
  assert.equal(plan.period,"1");assert.equal(plan.transient,2);
  const huge=10n**40n+1n;
  for(const n of [-huge,-2n,-1n,0n,1n,2n,3n,huge,huge+1n])
    for(const x of [-13n,0n,17n,1n<<129n]){
      assert.equal(runNativeProgram(p,"invariant",{n,x}),n>0n&&n%2n?-x:x);
      assert.equal(runNativeProgram(p,"reset",{n,x,y:7n,c:-3n}),n<1n?7n:n===1n?-3n*x*x:0n);
    }
  for(const target of targets){
    const r=compileNativeMachine(p,"alternating",{target}),e=verifyNativeMachine(p,"alternating",raw(r),options(r));
    assert.equal(e.recurrences.steps[0].representation,"proved-operator-period");
    assert.equal(e.recurrences.steps[0].period,"2");assert.equal(e.recurrences.steps[0].transient,0);
    assert.ok(e.instructions<20);metrics.push({target,bytes:e.bytes,instructions:e.instructions});
    const corrupted=raw(r);corrupted[corrupted.length-1]^=0x80;
    assert.throws(()=>verifyNativeMachine(p,"alternating",corrupted,options(r)));
  }
  if(process.platform==="linux"&&process.arch==="x64"&&spawnSync("gcc",["--version"]).status===0){
    const dir=mkdtempSync(join(tmpdir(),"gs-period-x86-"));
    try{
      const r=compileNativeMachine(p,"alternating"),asm=join(dir,"period.s"),obj=join(dir,"period.o"),bin=join(dir,"period.bin"),
        file=join(dir,"test.c"),exe=join(dir,"test");
      writeFileSync(asm,r.assembly);execFileSync("gcc",["-c",asm,"-o",obj]);
      execFileSync("objcopy",["-O","binary","-j",".text",obj,bin]);assert.deepEqual(readFileSync(bin),raw(r));
      writeFileSync(file,"#include <stdint.h>\nextern int64_t "+r.symbol+"(int64_t,int64_t);\nint main(void){for(int64_t n=-1000000;n<=1000000;n+=9973)for(int64_t x=-1000;x<=1000;x+=137){if("+r.symbol+"(n,x)!=(n>0 && n%2?-x:x))return 1;}return 0;}\n");
      execFileSync("gcc",["-O2",file,obj,"-o",exe]);execFileSync(exe);
      metrics.push({actualX86Calls:201*15});
    }finally{rmSync(dir,{recursive:true,force:true});}
  }
  t.diagnostic(JSON.stringify(metrics));
});

test("actual x86-64 executes scalar projections of the certified state",{
  skip:process.platform!=="linux"||process.arch!=="x64"||spawnSync("gcc",["--version"]).status!==0
},t=>{
  const dir=mkdtempSync(join(tmpdir(),"gs-state-x86-"));let calls=0;
  try{
    const objects=[],decls=[],checks=[];
    for(const name of [...names,...nonlinearNames])for(const optimize of [false,true]){
      const r=compileNativeMachine(machineProgram,name,{optimize}),symbol=r.symbol+(optimize?"_opt":"_base"),
        asm=join(dir,symbol+".s"),obj=join(dir,symbol+".o"),bin=join(dir,symbol+".bin");
      writeFileSync(asm,r.assembly.replaceAll(r.symbol,symbol));execFileSync("gcc",["-c",asm,"-o",obj]);
      execFileSync("objcopy",["-O","binary","-j",".text",obj,bin]);assert.deepEqual(readFileSync(bin),raw(r));
      objects.push(obj);decls.push("extern int64_t "+symbol+"(int64_t);");
      for(const n of samples(name)){checks.push("if("+symbol+"("+n+")!="+expected(name,n)+")return "+(calls%250+1)+";");calls++;}
    }
    const file=join(dir,"test.c"),exe=join(dir,"test");
    writeFileSync(file,["#include <stdint.h>",...decls,"int main(void){",...checks,"return 0;}"].join("\n"));
    execFileSync("gcc",["-O1",file,...objects,"-o",exe]);execFileSync(exe);
  }finally{rmSync(dir,{recursive:true,force:true});}
  t.diagnostic(JSON.stringify({actualCalls:calls}));
});

test("Cortex-M3 executes the verified state projections from the board reset image",{
  skip:spawnSync("qemu-system-arm",["--version"]).status!==0,timeout:30000
},t=>{
  const dir=mkdtempSync(join(tmpdir(),"gs-state-arm-")),cases=[...names,...nonlinearNames].flatMap(name=>samples(name).map(n=>({function:name,arguments:{n:String(n)},expected:expected(name,n)}))),
    wanted=Buffer.alloc(cases.length*4);
  cases.forEach((c,i)=>wanted.writeUInt32LE(Number(BigInt.asUintN(32,c.expected)),i*4));
  try{
    for(const optimize of [false,true]){
      const r=compileNativeFirmware(machineProgram,cases.map(({function:name,arguments:args})=>({function:name,arguments:args})),{optimize,testExit:true}),file=join(dir,"image.bin");
      writeFileSync(file,r.image);
      const run=spawnSync("qemu-system-arm",["-M","mps2-an385","-display","none","-monitor","none","-serial","stdio","-semihosting-config","enable=on,target=native","-kernel",file],{timeout:20000,maxBuffer:1024*1024});
      assert.equal(run.error,undefined,run.stderr?.toString());assert.equal(run.status,0,run.stderr?.toString());assert.deepEqual(run.stdout,wanted);
    }
  }finally{rmSync(dir,{recursive:true,force:true});}
  t.diagnostic(JSON.stringify({actualCalls:cases.length*2}));
});

test("finite polynomial observable closure handles nonlinear coupled states without approximation",async t=>{
  const optimized=compileNativeModule(nonlinearProgram),a=await load(optimized),b=await load(compileNativeModule(nonlinearProgram,{optimize:false}));
  assert.equal(optimized.optimization.acceleratedStateIterations,10);
  assert.equal(nonlinearRec("infinite_step"),undefined);
  assert.equal(a.infinite(4n),677n);
  const plans=["energy_step","mixed_step","cascade_step","involution_step","reset_step","growth_step"].map(nonlinearRec);
  assert.deepEqual(plans.map(p=>p.rows.length),[4,6,7,3,3,3]);
  assert.deepEqual(plans.slice(0,3).map(p=>p.nilpotentDepth),[3,3,5]);
  assert.deepEqual(plans.slice(3,5).map(p=>[p.period,p.transient]),[["2",0],["1",2]]);
  assert.deepEqual(polynomialStateRecurrence(plans[2]).components.map(c=>c.denominator),[1n,6n,120n]);
  assert.ok(plans.every(p=>Object.isFrozen(p.observables)&&p.observables.every(Object.isFrozen)));
  let seed=0x41cd7n;
  const next=()=>Number(seed=BigInt.asUintN(32,seed*1664525n+1013904223n));
  for(let j=0;j<100;j++){
    const n=BigInt(next()%35-3),state=Array.from({length:next()%5},()=>BigInt(next()%17-8)),c=BigInt(next()%9-4);
    for(const name of ["energy","mixed","involution","reset"]){
      const want=b[name](n,state,c);
      assert.deepEqual(a[name](n,state,c),want);
      assert.deepEqual(runNativeProgram(nonlinearProgram,name,{n,s:state,c}),want);
    }
    for(const name of ["cascade","growth"]){
      const want=b[name](n,state);
      assert.deepEqual(a[name](n,state),want);
      assert.deepEqual(runNativeProgram(nonlinearProgram,name,{n,s:state}),want);
    }
  }
  const n=1000000000000n,metrics=plans.map(()=>({}));
  const want=[n,S2(n)];
  assert.deepEqual(executeStateRecurrence(n,[0n,0n],[1n],plans[0],undefined,metrics[0]),want);
  assert.deepEqual(a.energy(n,[0n,0n],1n),want);
  assert.deepEqual(executeStateRecurrence(n,[0n,0n],[1n],plans[1],undefined,metrics[1]),[n,2n*S2(n)]);
  assert.deepEqual(executeStateRecurrence(n,[0n,0n,0n],[],plans[2],undefined,metrics[2]),[n,S2(n),cascadeSum(n)]);
  assert.deepEqual(a.cascade(n,[0n,0n,0n]),[n,S2(n),cascadeSum(n)]);
  const huge=10n**40n+1n;
  assert.deepEqual(executeStateRecurrence(huge,[2n,3n],[7n],plans[3],undefined,metrics[3]),[-2n,25n]);
  assert.deepEqual(a.involution(huge-1n,[2n,3n],7n),[2n,3n]);
  assert.deepEqual(executeStateRecurrence(huge,[2n,3n],[7n],plans[4],undefined,metrics[4]),[0n,0n]);
  const g=100000n,power=2n**g;
  assert.deepEqual(executeStateRecurrence(g,[3n,5n],[],plans[5],undefined,metrics[5]),[3n*power,5n+3n*(power*power-1n)]);
  assert.deepEqual(metrics.slice(0,3).map(m=>m.matrixVectorProducts),[3,3,5]);
  assert.equal(metrics[3].remainingSteps,"1");assert.equal(metrics[4].remainingSteps,"2");
  t.diagnostic(JSON.stringify({logicalSteps:String(n),basisSizes:plans.map(p=>p.rows.length),metrics}));
});

test("nonlinear observable identities bind capture positions and do not assume an unproved period",async()=>{
  const original=nonlinearRec("involution_step");
  const renamed=compileNative("fn f(v:ints,k:int,z:int)->ints=ints(-ints_get(v,0,0),z*ints_get(v,0,0)*ints_get(v,0,0)-ints_get(v,1,0));");
  assert.equal(affineStateRecurrence(renamed.functions[0]).key,original.key);
  const changed=compileNative("fn f(v:ints,k:int,z:int)->ints=ints(-ints_get(v,0,0),z*ints_get(v,0,0)*ints_get(v,0,0)+ints_get(v,1,0));");
  const rec=affineStateRecurrence(changed.functions[0]);
  assert.notEqual(rec.key,original.key);assert.equal(rec.period,undefined);
  assert.deepEqual(executeStateRecurrence(9n,[2n,3n],[7n],rec),[-2n,255n]);
  const step=nonlinearProgram.functions.find(f=>f.name==="energy_step"),
    changedStep=compileNative(nonlinearSource.split("fn energy(n")[0].replace("ints_get(s,0,0)*ints_get(s,0,0)","2*ints_get(s,0,0)*ints_get(s,0,0)")).functions[0],
    modified=validateNativeProgram({schema:nonlinearProgram.schema,functions:nonlinearProgram.functions.map(f=>f===step?changedStep:f)});
  const a=compileNativeMachine(nonlinearProgram,"accumulated"),b=compileNativeMachine(modified,"accumulated");
  assert.equal(a.evidence.functionHash,b.evidence.functionHash);assert.notEqual(a.evidence.executionHash,b.evidence.executionHash);
  assert.throws(()=>verifyNativeMachine(modified,"accumulated",raw(a),options(a)));
});

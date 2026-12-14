import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync,writeFileSync,mkdtempSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {execFileSync,spawnSync} from "node:child_process";
import {compileNative,runNativeProgram} from "../src/native-language.mjs";
import {compileNativeModule} from "../src/native-codegen.mjs";
import {countedRecurrence,executeStateRecurrence} from "../src/native-recurrence-state.mjs";
import {eventAffineFlip} from "../src/native-recurrence-event.mjs";
import {compileNativeMachine} from "../src/native-machine.mjs";
import {verifyNativeMachine} from "../src/native-machine-verify.mjs";
import {compileNativeFirmware} from "../src/native-machine-firmware.mjs";
import {verifyNative} from "../src/native-proof.mjs";

const source=readFileSync(new URL("../examples/native-event-recurrence.gs",import.meta.url),"utf8"),
  program=compileNative(source),targets=["x86_64-sysv","armv7m-thumb","riscv32-ilp32"];
const load=async m=>(await import("data:text/javascript,"+encodeURIComponent(m.source))).nativeFunctions;
const fn=name=>program.functions.find(f=>f.name===name),rec=name=>countedRecurrence(fn(name));
const raw=r=>Buffer.from(r.hex,"hex"),options=r=>({target:r.target,width:r.evidence.width,interpretation:r.evidence.interpretation});
const max=(a,b)=>a>b?a:b,min=(a,b)=>a<b?a:b,T=n=>n*(n-1n)/2n;
function call(name,values){return runNativeProgram(program,name,Object.fromEntries(fn(name).parameters.map((p,i)=>[p.name,values[i]])));}
function originalStep(name){return (...args)=>call(name,args);}

test("integer event distances are exact for strict inequalities and isolated equalities",()=>{
  for(const kind of ["lt","eq"])for(let x=-24;x<=24;x++)for(let d=-12;d<=12;d++){
    const v=BigInt(x),s=BigInt(d),truth=k=>kind==="lt"?v+k*s<0n:v+k*s===0n;
    let want;
    for(let k=1n;k<=50n;k++)if(truth(k)!==truth(0n)){want=k;break;}
    assert.equal(eventAffineFlip(kind,v,s),want,`${kind}:${x}:${d}`);
  }
});

test("event decisions preserve direct iteration, boolean guards, absolute clocks and changing seed shapes",async()=>{
  const optimized=compileNativeModule(program),a=await load(optimized),b=await load(compileNativeModule(program,{optimize:false}));
  assert.ok(optimized.source.includes("function executeEventRecurrence("));
  for(const f of program.functions.filter(f=>f.name.endsWith("_step"))){
    const r=rec(f.name);assert.ok(r?.events,f.name);
    assert.ok(Object.isFrozen(r.events)&&Object.isFrozen(r.events.nodes));
  }
  const timed=rec("timed_step").events;
  assert.deepEqual(timed.staticPhases.map(p=>[p.start,p.end]),[["0","10"],["10","20"],["20","21"],["21","30"],["30",null]]);
  assert.deepEqual(rec("saturate_step").events.oneCrossing,{moving:"yes",distance:"negate"});
  assert.deepEqual(rec("down_step").events.oneCrossing,{moving:"no",distance:"plus-one"});
  assert.deepEqual(rec("depart_step").events.oneCrossing,{moving:null});
  assert.deepEqual(rec("pulse_step").events.oneCrossing,{moving:"yes",distance:"one"});
  assert.equal(rec("mixed_step").events.nodes.filter(n=>n.kernel===null).length,1);
  let seed=0x92cf45n;
  const rand=m=>Number((seed=BigInt.asUintN(32,seed*1664525n+1013904223n))%BigInt(m));
  for(let j=0;j<200;j++){
    const n=BigInt(rand(81)-10),s=BigInt(rand(41)-20),c=BigInt(rand(41)-20),k=BigInt(rand(11)-5),
      state=Array.from({length:rand(5)},()=>BigInt(rand(21)-10)),bounded=max(-10n,min(10n,c));
    for(const [name,args] of [["stride",[n,s,c,k]],["charge",[n,state,c]],["compound",[n,s,c]],
      ["nested_guard",[n,s,c]],["delayed",[n,state]],["timed",[n]],
      ["saturated",[n,bounded]],["down_count",[n,bounded]],["dynamic_time",[n,bounded]],["pulse",[n,bounded]],["depart",[n,bounded]],["toggle",[n]]]){
      const want=b[name](...args);
      assert.deepEqual(a[name](...args),want,name);
      assert.deepEqual(call(name,args),want,name);
    }
    const small=BigInt(rand(4)),start=BigInt(rand(16));
    for(const name of ["mixed","stable"]){
      const want=b[name](small,start);
      assert.equal(a[name](small,start),want);
      assert.equal(call(name,[small,start]),want);
    }
  }
  const partial=compileNative("fn bad(x:int)->int requires x>0=x; fn step(a:int,i:int,c:int)->int=a<c?a+1:a; fn f(n:int,c:int)->int=iterate(step,n,0,bad(c));"),
    eager=await load(compileNativeModule(partial));
  assert.throws(()=>eager.f(0n,-1n),/precondition/);
  assert.throws(()=>runNativeProgram(partial,"f",{n:0,c:-1}),/precondition/);
  // A shape-changing branch is only reduced once the actual fixed
  // shape is reached, not after an assumed single initialization step.
  for(const n of [0n,1n,2n,3n,4n,100n])for(const state of [[],[7n],[7n,11n]])
    assert.deepEqual(a.delayed(n,state),b.delayed(n,state));
});

test("proved events and exact autonomous orbit repeats eliminate enormous conditional loops",async t=>{
  const n=1000000000000n,a=await load(compileNativeModule(program)),metrics={};
  function execute(name,seed,captures,count=n){
    const m={};metrics[name]=m;
    return executeStateRecurrence(count,seed,captures,rec(name),originalStep(name),m);
  }
  assert.equal(execute("saturate_step",0n,[1000000n]),1000000n);
  assert.equal(metrics.saturate_step.phases,2);
  assert.equal(execute("stride_step",-9n,[17n,4n]),19n);
  assert.equal(metrics.stride_step.phases,2);
  assert.deepEqual(execute("charge_step",[0n,0n],[1000n]),[1000n,T(1000n)+(n-1000n)*1000n]);
  assert.equal(metrics.charge_step.phases,2);
  assert.equal(execute("timed_step",0n,[]),285n+290n+7n+450n+3n*(n-30n));
  assert.equal(metrics.timed_step.phases,5);
  assert.equal(execute("dynamic_step",0n,[300n]),T(n)+T(300n));
  assert.equal(metrics.dynamic_step.phases,2);
  assert.equal(execute("stable_step",3n,[]),3n);
  assert.equal(metrics.stable_step.phases,1);
  const huge=10n**40n+1n;
  assert.equal(execute("toggle_step",0n,[],huge),1n);
  assert.equal(metrics.toggle_step.controlPeriod,2);
  assert.ok(BigInt(metrics.toggle_step.controlSteps)>huge-20n);
  assert.ok((metrics.toggle_step.originalSteps??0)<10);
  const orbit=compileNative("fn step(a:int,i:int)->int=a<10?a+1:0;"),om={};
  assert.equal(executeStateRecurrence(huge,0n,[],countedRecurrence(orbit.functions[0]),a=>a<10n?a+1n:0n,om),huge%11n);
  assert.equal(om.orbitPeriod,"11");
  assert.equal(a.toggle(huge),1n);assert.equal(call("toggle",[huge]),1n);
  assert.deepEqual(a.charge(n,[0n,0n],1000n),[1000n,T(1000n)+(n-1000n)*1000n]);
  assert.equal(a.timed_full(n),execute("timed_step",0n,[]));
  t.diagnostic(JSON.stringify({logicalIterations:String(n),metrics}));
});

test("unproved changing boundaries retain adaptive direct execution",async()=>{
  const p=compileNative("fn step(s:ints,i:int)->ints=ints(ints_get(s,0,0)+(ints_get(s,0,0)<i*i?i:2*i+1),ints_get(s,1,0)+(ints_get(s,0,0)<i*i?1:2)); fn f(n:int)->ints=iterate(step,n,ints(-1,0));"),
    plan=countedRecurrence(p.functions[0]),a=await load(compileNativeModule(p)),b=await load(compileNativeModule(p,{optimize:false})),n=20000n,m={};
  const step=(s,i)=>Object.freeze([s[0]+(s[0]<i*i?i:2n*i+1n),s[1]+(s[0]<i*i?1n:2n)]);
  assert.deepEqual(executeStateRecurrence(n,[-1n,0n],[],plan,step,m),[n*(n-1n)/2n-1n,n]);
  assert.deepEqual(a.f(n),b.f(n));assert.equal(m.originalSteps,Number(n));assert.ok(m.directWindows>=8);
  assert.ok(m.phases<2000);assert.equal(m.controlSteps,undefined);assert.equal(m.orbitSkipped,undefined);
});

// Independent scalar expectations shared across the real native
// execution paths. Counts deliberately include every phase boundary.
function eventMachineCases(){
  const names=["saturated","down_fixed","timed","dynamic_time","charged_sum","pulse","depart"],cases=[];
  let seed=0x8ac5fe2bn;
  const next=m=>Number((seed=BigInt.asUintN(32,seed*1664525n+1013904223n))%BigInt(m));
  const edge=[-10,-1,0,1,2,9,10,11,19,20,21,22,29,30,31,999,1000];
  for(const name of names){
    for(let j=0;j<64;j++){
      const n=BigInt(j<edge.length?edge[j]:name==="saturated"?next(1000011)-10:next(1011)-10),
        c=BigInt(j<edge.length?edge[edge.length-1-j]:name==="saturated"?next(1000011)-10:next(1011)-10),
        k=max(n,0n),cap=max(0n,c),m=min(k,cap);
      let values,want;
      if(name==="saturated"){values=[n,c];want=m;}
      else if(name==="down_fixed"){values=[n];want=-min(k,11n);}
      else if(name==="timed"){
        values=[n];want=0n;
        for(let i=0n;i<k;i++)want+=i<10n?i*i:i===20n?7n:i<30n?2n*i:3n;
      }else if(name==="dynamic_time"){values=[n,c];want=T(k)+T(m);}
      else if(name==="charged_sum"){values=[n,c];want=T(m)+(k-m)*m;}
      else if(name==="pulse"){const v=c%11n;values=[n,v];want=k>0n&&v===0n?1n:0n;}
      else {const v=c%11n;values=[n,v];want=v>0n?-k:k;}
      const args=Object.fromEntries(fn(name).parameters.map((p,i)=>[p.name,String(values[i])]));
      cases.push({name,values,args,want});
    }
  }
  return {names,cases};
}
const machine=eventMachineCases();

test("symbolic contracts and machine receipts bind conditional schedules and their dependencies",async t=>{
  const proof=await verifyNative("fn step(a:int,i:int,c:int)->int=a<c?a+1:a; fn f(n:int,c:int)->int requires n>=0 && c>=0 ensures result==(n<c?n:c)=iterate(step,n,0,c);",{solver:"auto"});
  assert.equal(proof.functions.find(f=>f.name==="f").status,"proven");
  const dir=mkdtempSync(join(tmpdir(),"gs-events-cache-")),metrics=[];
  try{
    for(const target of targets)for(const name of machine.names){
      const r=compileNativeMachine(program,name,{target,proofCacheDir:dir}),e=verifyNativeMachine(program,name,raw(r),options(r));
      assert.equal(e.recurrences.method,"checked-polynomial-state-refinement-v1");
      assert.equal(e.recurrences.steps[0].representation,name==="timed"?"clock-event-phases":"proved-single-crossing");
      assert.equal(compileNativeMachine(program,name,{target,proofCacheDir:dir}).evidence.cacheStatus,"hit");
      const corrupted=raw(r);corrupted[corrupted.length-1]^=0x80;
      assert.throws(()=>verifyNativeMachine(program,name,corrupted,options(r)));
      metrics.push({target,name,bytes:e.bytes,instructions:e.instructions,representation:e.recurrences.steps[0].representation});
    }
    const changed=compileNative(source.replace("i<c?a+2*i:a+i","i<c?a+3*i:a+i"));
    const old=compileNativeMachine(program,"dynamic_time",{proofCacheDir:dir}),
      next=compileNativeMachine(changed,"dynamic_time",{proofCacheDir:dir});
    assert.equal(old.evidence.functionHash,next.evidence.functionHash);
    assert.notEqual(old.evidence.executionHash,next.evidence.executionHash);
    assert.throws(()=>verifyNativeMachine(changed,"dynamic_time",raw(old),options(old)));
  }finally{rmSync(dir,{recursive:true,force:true});}
  t.diagnostic(JSON.stringify(metrics));
});

test("real x86-64 code executes static and input-dependent conditional phases",{
  skip:process.platform!=="linux"||process.arch!=="x64"||spawnSync("gcc",["--version"]).status!==0
},t=>{
  const dir=mkdtempSync(join(tmpdir(),"gs-events-x86-"));
  let calls=0;
  try{
    const objects=[],decls=[],checks=[];
    for(const name of machine.names)for(const optimize of [false,true]){
      const r=compileNativeMachine(program,name,{optimize}),symbol=r.symbol+(optimize?"_opt":"_base"),
        asm=join(dir,symbol+".s"),obj=join(dir,symbol+".o"),bin=join(dir,symbol+".bin");
      writeFileSync(asm,r.assembly.replaceAll(r.symbol,symbol));execFileSync("gcc",["-c",asm,"-o",obj]);
      execFileSync("objcopy",["-O","binary","-j",".text",obj,bin]);assert.deepEqual(readFileSync(bin),raw(r));
      objects.push(obj);decls.push("extern int64_t "+symbol+"("+fn(name).parameters.map(()=>"int64_t").join(",")+");");
      for(const c of machine.cases.filter(c=>c.name===name)){
        checks.push("if("+symbol+"("+c.values.join(",")+")!="+c.want+")return "+(calls%250+1)+";");calls++;
      }
    }
    const file=join(dir,"test.c"),exe=join(dir,"test");
    writeFileSync(file,["#include <stdint.h>",...decls,"int main(void){",...checks,"return 0;}"].join("\n"));
    execFileSync("gcc",["-O1",file,...objects,"-o",exe]);execFileSync(exe);
  }finally{rmSync(dir,{recursive:true,force:true});}
  t.diagnostic(JSON.stringify({actualEventCalls:calls}));
});

test("Cortex-M3 reset image executes verified event-phase kernels",{
  skip:spawnSync("qemu-system-arm",["--version"]).status!==0,timeout:30000
},t=>{
  const dir=mkdtempSync(join(tmpdir(),"gs-events-arm-")),wanted=Buffer.alloc(machine.cases.length*4);
  machine.cases.forEach((c,i)=>wanted.writeUInt32LE(Number(BigInt.asUintN(32,c.want)),i*4));
  try{
    for(const optimize of [false,true]){
      const r=compileNativeFirmware(program,machine.cases.map(c=>({function:c.name,arguments:c.args})),{optimize,testExit:true}),
        file=join(dir,"image.bin");writeFileSync(file,r.image);
      const run=spawnSync("qemu-system-arm",["-M","mps2-an385","-display","none","-monitor","none","-serial","stdio",
        "-semihosting-config","enable=on,target=native","-kernel",file],{timeout:20000,maxBuffer:1024*1024});
      assert.equal(run.error,undefined,run.stderr?.toString());assert.equal(run.status,0,run.stderr?.toString());assert.deepEqual(run.stdout,wanted);
    }
  }finally{rmSync(dir,{recursive:true,force:true});}
  t.diagnostic(JSON.stringify({actualEventCalls:machine.cases.length*2}));
});

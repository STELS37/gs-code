import test from "node:test";
import assert from "node:assert/strict";
import {mkdtempSync,writeFileSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {spawnSync} from "node:child_process";
import {compileNative,runNativeProgram} from "../src/native-language.mjs";
import {composeNativeTotalCalls,inlineNativeTotalEntry} from "../src/native-codegen.mjs";
import {composeNativeAdmittedCalls} from "../src/native-machine-domain.mjs";
import {machineFunction,admitNativeMachineArguments} from "../src/native-machine-domain.mjs";
import {compileNativeMachine} from "../src/native-machine.mjs";
import {verifyNativeMachine} from "../src/native-machine-verify.mjs";
import {compileNativeLinuxExecutable} from "../src/native-machine-linux.mjs";
import {verifyNativeLinuxExecutable} from "../src/native-machine-linux-verify.mjs";
const linux=process.platform==="linux"&&process.arch==="x64";
const targets=["x86_64-sysv","armv7m-thumb","riscv32-ilp32"];
const ring="fn f(x:int,y:int)->int requires -10<=x<=10 && -10<=y<=10 = twice(x,y)+twice(x,y); fn twice(a:int,b:int)->int=square(a)+square(b); fn square(v:int)->int=v*v;";
const temp=fn=>{const dir=mkdtempSync(join(tmpdir(),"gs-machine-calls-"));try{return fn(dir);}finally{rmSync(dir,{recursive:true,force:true});}};
function execute(dir,p,options,samples){
  const a=compileNativeLinuxExecutable(p,"f",options),file=join(dir,"program");
  assert.deepEqual(verifyNativeLinuxExecutable(p,"f",a.image),a.manifest);
  writeFileSync(file,a.image,{mode:0o700});
  for(const [x,y,expectedStatus=0] of samples){
    const b=Buffer.alloc(y===undefined?8:16);b.writeBigInt64LE(BigInt(x));
    if(y!==undefined)b.writeBigInt64LE(BigInt(y),8);
    const r=spawnSync(file,[],{input:b,env:{PATH:""},timeout:5000});
    assert.equal(r.status,expectedStatus);
    if(!expectedStatus)assert.equal(r.stdout.readBigInt64LE(),runNativeProgram(p,"f",y===undefined?{x}:{x,y}));
  }
  return a;
}
test("total call composition specializes identical applications once and preserves entry domain",()=>{
  const p=compileNative(ring),c=composeNativeTotalCalls(p,"f"),m=machineFunction(p,"f");
  assert.equal(c.status,"equivalent");assert.equal(c.calls,3);assert.equal(c.reused,1);
  assert.equal(c.body.args[0],c.body.args[1]);assert.equal(m.fn.body,c.body);
  assert.deepEqual(m.fn.requires,p.functions[0].requires);
  assert.deepEqual(m.callComposition.dependencies.map(d=>d.name),["square","twice"]);
  assert.equal(inlineNativeTotalEntry(p,"f").status,"unsupported");
  assert.throws(()=>admitNativeMachineArguments(p,"f",{x:11,y:0}),/precondition/);
  for(const target of targets){
    const a=compileNativeMachine(p,"f",{target});
    assert.equal(a.evidence.status,"verified");assert.equal(a.evidence.callComposition.reused,1);
    assert.ok(a.evidence.executionHash);
    assert.deepEqual(verifyNativeMachine(p,"f",Buffer.from(a.hex,"hex"),{target,width:a.evidence.width,interpretation:a.evidence.interpretation}),a.evidence);
  }
});
test("ordinary and GS-owned machine emitters execute nested helper calls and boolean helpers",{skip:!linux},()=>temp(dir=>{
  const p=compileNative("fn f(x:int,y:int)->int requires -10<=x<=10 && -10<=y<=10 = choose(x,y)+choose(x,y); fn choose(a:int,b:int)->int = smaller(a,b)?square(a):square(b); fn square(v:int)->int=v*v; fn smaller(a:int,b:int)->bool=a<b;");
  for(const selfhost of [false,true]){
    const a=execute(dir,p,{selfhost},[[-10,10],[10,-10],[0,0],[2,4],[4,2],[11,0,3]]);
    assert.equal(a.manifest.computation.evidence.callComposition.dependencies.length,3);
    assert.ok(a.manifest.computation.evidence.callComposition.reused>0);
  }
}));
test("the standalone admission and host argument checker preserve the caller domain after composition",{skip:!linux},()=>temp(dir=>{
  const p=compileNative("fn f(x:int)->int requires -10<=x<=10 = square(x); fn square(v:int)->int=v*v;");
  assert.deepEqual(admitNativeMachineArguments(p,"f",{x:10}),[10n]);
  assert.throws(()=>admitNativeMachineArguments(p,"f",{x:11}),/precondition/);
  const a=execute(dir,p,{selfhost:true},[[0],[-10],[10],[11,undefined,3]]);
  assert.ok(a.manifest.admission);assert.equal(a.manifest.computation.evidence.callComposition.dependencies[0].name,"square");
}));
test("a proof cache entry cannot survive a changed helper implementation under an unchanged caller",()=>temp(dir=>{
  const a=compileNative(ring),b=compileNative(ring.replace("v*v;","v*v+1;"));
  assert.equal(a.functions[0].semanticHash,b.functions[0].semanticHash);
  const old=compileNativeMachine(a,"f",{proofCacheDir:dir,wordWidth:64}),bytes=Buffer.from(old.hex,"hex"),opts={width:64,interpretation:"signed",proofCacheDir:dir};
  assert.equal(verifyNativeMachine(a,"f",bytes,opts).cacheStatus,"hit");
  assert.throws(()=>verifyNativeMachine(b,"f",bytes,opts),/differs/);
  const fresh=compileNativeMachine(b,"f",{proofCacheDir:dir,wordWidth:64});
  assert.notEqual(old.evidence.executionHash,fresh.evidence.executionHash);
}));
test("partial helper semantics cannot be silently removed by scalar composition",()=>{
  const p=compileNative("fn f(x:int)->int=partial(x); fn partial(v:int)->int requires v>0=v;");
  assert.equal(composeNativeTotalCalls(p,"f").status,"unknown");
  assert.equal(composeNativeAdmittedCalls(p,"f").reason,"call-admission-failed");
  for(const target of targets)assert.throws(()=>compileNativeMachine(p,"f",{target}),/call-admission-failed/);
});
test("call composition and exact recurrence lowering compose before physical target selection",{skip:!linux},()=>temp(dir=>{
  const p=compileNative("fn f(x:int)->int requires 0<=x<=1000 = triangular(x); fn triangular(n:int)->int=iterate(step,n,0); fn step(s:int,i:int)->int=s+i;");
  const a=execute(dir,p,{selfhost:true},[[0],[1],[10],[1000],[-1,undefined,3]]);
  assert.ok(a.manifest.computation.evidence.callComposition);
  assert.equal(a.manifest.computation.evidence.recurrences.scale,"2");
}));

test("portable call-safety certificates discharge nested helper conditions only on the original admitted domain",{skip:!linux},()=>temp(dir=>{
  const source="fn f(x:int)->int requires -10<=x<=10 = x<0?outer(-x):outer(x); fn outer(v:int)->int requires v>=0 = inner(v+1); fn inner(w:int)->int requires w>0 = w*w;",
    p=compileNative(source),composed=composeNativeAdmittedCalls(p,"f");
  assert.equal(composed.status,"equivalent");
  assert.equal(composed.admission.claim,"call-safe");
  assert.ok(Object.isFrozen(composed)&&Object.isFrozen(composed.dependencies)&&Object.isFrozen(composed.requires));
  assert.throws(()=>{composed.dependencies[0].semanticHash="invalid";},TypeError);
  for(const target of targets){
    const a=compileNativeMachine(p,"f",{target});
    assert.equal(a.evidence.callComposition.method,"admitted-typed-dag-substitution-v1");
    assert.equal(a.evidence.callComposition.admission.obligationHash,composed.admission.obligationHash);
  }
  for(const selfhost of [false,true]){
    const a=execute(dir,p,{selfhost},[[-10],[-1],[0],[1],[10],[11,undefined,3]]);
    assert.equal(a.manifest.computation.evidence.callComposition.admission.claim,"call-safe");
  }
}));
test("call admission depends on actual implementations and cannot borrow unchecked postconditions",()=>temp(dir=>{
  const source="fn f(x:int)->int requires 0<=x<=10 = outer(x); fn outer(v:int)->int requires v>=0 = inner(v+1); fn inner(w:int)->int requires w>0 = w;",
    p=compileNative(source),a=compileNativeMachine(p,"f",{wordWidth:64,proofCacheDir:dir}),
    options={width:64,interpretation:"signed",proofCacheDir:dir},bytes=Buffer.from(a.hex,"hex");
  assert.equal(verifyNativeMachine(p,"f",bytes,options).cacheStatus,"hit");
  for(const bad of [source.replace("requires w>0","requires w>1"),source.replace("inner(v+1)","inner(v-1)")]){
    const changed=compileNative(bad);
    assert.equal(changed.functions[0].semanticHash,p.functions[0].semanticHash);
    assert.throws(()=>verifyNativeMachine(changed,"f",bytes,options),/call-admission-failed/);
  }
  const falsePromise=compileNative("fn f(x:int)->int=guarded(promise(x)); fn promise(v:int)->int ensures result>=0=v; fn guarded(v:int)->int requires v>=0=1;");
  assert.equal(composeNativeAdmittedCalls(falsePromise,"f").status,"unknown");
}));

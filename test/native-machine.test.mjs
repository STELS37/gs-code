import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync,writeFileSync,mkdtempSync,rmSync,readdirSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {execFileSync,spawnSync} from "node:child_process";
import {compileNative,runNativeProgram} from "../src/native-language.mjs";
import {machineWord} from "../src/native-machine-values.mjs";
import {compileNativeMachine} from "../src/native-machine.mjs";
import {admitNativeMachineArguments,MachineLoweringUnsupported} from "../src/native-machine-domain.mjs";
import {verifyNativeMachine} from "../src/native-machine-verify.mjs";

const source=readFileSync(new URL("../examples/native-machine.gs",import.meta.url),"utf8"),p=compileNative(source);
const bytes=r=>Buffer.from(r.hex,"hex");
const options=r=>({width:r.evidence.width,interpretation:r.evidence.interpretation});
test("machine-word algebra agrees with independent small-width integer arithmetic exhaustively",()=>{
  for(let w=1;w<=6;w++){
    const m=machineWord(w),n=2**w,mask=n-1;
    const signed=a=>a<n/2?a:a-n;
    for(let a=0;a<n;a++)for(let b=0;b<n;b++){
      const A=BigInt(a),B=BigInt(b);
      assert.equal(m.add(A,B),BigInt((a+b)%n));
      assert.equal(m.sub(A,B),BigInt((a-b+n)%n));
      assert.equal(m.mul(A,B),BigInt(a*b%n));
      assert.equal(m.neg(A),BigInt((n-a)%n));
      assert.equal(m.not(A),BigInt(mask-a));
      assert.equal(m.and(A,B),BigInt(a&b));assert.equal(m.or(A,B),BigInt(a|b));assert.equal(m.xor(A,B),BigInt(a^b));
      assert.equal(m.shl(A,B),BigInt(b>=w?0:(a*2**b)%n));
      assert.equal(m.lshr(A,B),BigInt(b>=w?0:Math.floor(a/2**b)));
      assert.equal(m.ashr(A,B),BigInt((Math.floor(signed(a)/2**Math.min(b,w))+n)%n));
      assert.equal(m.ult(A,B),a<b);assert.equal(m.slt(A,B),signed(a)<signed(b));
      assert.equal(m.signExtend(A,w+1),BigInt((signed(a)+2*n)%(2*n)));
      assert.equal(m.zeroExtend(A,w+1),A);
      assert.equal(m.signed(A),BigInt(signed(a)));
    }
  }
  assert.throws(()=>machineWord(8).signExtend(255n,4));
  assert.throws(()=>machineWord(8).truncate(255n,16));
});
test("independent SMT bit-vector boundary oracle",async()=>{
  const {init}=await import("z3-solver");
  const {Context}=await init(),ctx=new Context("machine_words_test");
  for(const w of [1,8,32,64,127]){
    const m=machineWord(w),values=[0n,1n,m.mask,m.modulus/2n,BigInt(w)];
    for(let i=0;i<values.length;i++){
      const a=values[i],b=values[(i+2)%values.length],A=ctx.BitVec.val(a,w),B=ctx.BitVec.val(b,w);
      for(const [reference,actual] of [[A.add(B),m.add(a,b)],[A.sub(B),m.sub(a,b)],[A.mul(B),m.mul(a,b)],
        [A.and(B),m.and(a,b)],[A.or(B),m.or(a,b)],[A.xor(B),m.xor(a,b)],[A.shl(B),m.shl(a,b)],
        [A.lshr(B),m.lshr(a,b)],[A.shr(B),m.ashr(a,b)],[A.signExt(3),m.signExtend(a,w+3)]]){
        assert.equal((await ctx.simplify(reference)).value(),actual);
      }
    }
  }
});
test("verified machine lowering preserves source graph and chooses representation and instructions",()=>{
  const hash=p.semanticHash;
  for(const f of p.functions){
    const r=compileNativeMachine(p,f.name);
    assert.equal(r.evidence.status,"verified");assert.equal(r.codeHash,r.evidence.codeHash);
    assert.deepEqual(verifyNativeMachine(p,f.name,bytes(r),options(r)),r.evidence);
    assert.equal(p.semanticHash,hash);
    const a=compileNativeMachine(p,f.name,{optimize:false});
    assert.ok(r.selection.estimatedCost<=a.selection.estimatedCost);
    const corrupted=bytes(r);corrupted[corrupted.length-1]=0x90;
    assert.throws(()=>verifyNativeMachine(p,f.name,corrupted,options(r)));
    r.evidence.status="tampered";assert.equal(compileNativeMachine(p,f.name).evidence.status,"verified");
  }
  const cross=compileNativeMachine(p,"cross");
  assert.equal(cross.evidence.width,32);assert.equal(cross.evidence.interpretation,"unsigned");
  assert.equal(cross.evidence.range[1],"4186116");
  assert.ok(cross.evidence.bytes<compileNativeMachine(p,"cross",{optimize:false}).evidence.bytes);
  assert.equal(compileNativeMachine(p,"identity").evidence.width,64);
  assert.equal(compileNativeMachine(p,"signed_delta",{wordWidth:32}).evidence.interpretation,"signed");
  // Structurally valid but semantically wrong code must fail the proof.
  assert.throws(()=>verifyNativeMachine(p,"identity",Buffer.from("48b80000000000000000c3","hex"),{width:64,interpretation:"signed"}),/differs/);
  assert.throws(()=>verifyNativeMachine(p,"identity",Buffer.from("4889f8488900c3","hex"),{width:64,interpretation:"signed"}),/memory operand/);
  assert.throws(()=>compileNativeMachine(compileNative("fn f(x:int)->int=x*x;"),"f"),MachineLoweringUnsupported);
  assert.throws(()=>compileNativeMachine(compileNative("fn f(x:int)->int requires x<0 && x>=0=x;"),"f"),MachineLoweringUnsupported);
  assert.throws(()=>admitNativeMachineArguments(p,"cross",{x:"1024",y:1}),/precondition/);
  assert.throws(()=>admitNativeMachineArguments(p,"identity",{x:"9223372036854775808"}),/64-bit/);
});
test("machine lowering is independently exercised on a seeded corpus outside the benchmark examples",{
  skip:process.platform!=="linux"||process.arch!=="x64"||spawnSync("gcc",["--version"]).status!==0
},()=>{
  let seed=0x94c531df;const rng=n=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed%n;};
  const expr=d=>d===0||rng(5)===0?["a","b","c","d",String(rng(33)),String(rng(17))][rng(6)]:
    rng(4)===0?"(-"+expr(d-1)+")":"("+expr(d-1)+["+", "-", "*"][rng(3)]+expr(d-1)+")";
  const p=compileNative(Array.from({length:48},(_,i)=>"fn generated_"+i+"(a:int,b:int,c:int,d:int)->int requires a>=-4 && a<=4 && b>=-4 && b<=4 && c>=-4 && c<=4 && d>=-4 && d<=4 = "+expr(3)+";").join("\n"));
  const tmp=mkdtempSync(join(tmpdir(),"gs-machine-corpus-"));
  try{
    const asm=[],harness=["#include <stdint.h>","#include <stdio.h>"],checks=[];
    let cases=0,compiled=0;
    for(const f of p.functions){
      let r;try{r=compileNativeMachine(p,f.name);}catch(e){if(e instanceof MachineLoweringUnsupported)continue;throw e;}
      compiled++;asm.push(r.assembly);
      harness.push("extern int64_t "+r.symbol+"(int64_t,int64_t,int64_t,int64_t);");
      for(let i=0;i<64;i++){
        const vals=Array.from({length:4},()=>rng(9)-4),args=Object.fromEntries(f.parameters.map((v,j)=>[v.name,vals[j]]));
        const expected=runNativeProgram(p,f.name,args);
        checks.push("if("+r.symbol+"("+vals.join(",")+")!=("+expected+")){fprintf(stderr,\"generated case "+cases+"\\n\");return 1;}");
        cases++;
      }
    }
    assert.equal(compiled,p.functions.length);assert.equal(cases,3072);
    const s=join(tmp,"generated.s"),c=join(tmp,"generated.c"),exe=join(tmp,"check");
    writeFileSync(s,asm.join("\n"));writeFileSync(c,harness.concat(["int main(void){",...checks,"return 0;}"]).join("\n"));
    execFileSync("gcc",["-O0",s,c,"-o",exe]);execFileSync(exe);
  }finally{rmSync(tmp,{recursive:true,force:true});}
});
test("machine proofs reuse the existing authenticated persistent cache across unrelated program edits",()=>{
  const dir=mkdtempSync(join(tmpdir(),"gs-machine-proof-"));
  try{
    const a=compileNativeMachine(p,"cross",{proofCacheDir:dir});
    assert.equal(a.evidence.cacheStatus,"miss");
    const extended=compileNative(source+"\nfn extra(x:int)->int=x;");
    const b=compileNativeMachine(extended,"cross",{proofCacheDir:dir});
    assert.equal(b.evidence.cacheStatus,"hit");
    assert.equal(a.hex,b.hex);assert.equal(b.evidence.semanticHash,extended.semanticHash);
    assert.notEqual(a.evidence.semanticHash,b.evidence.semanticHash);
    const changed=compileNative(source.replace("x<=1023","x<=1022"));
    const c=compileNativeMachine(changed,"cross",{proofCacheDir:dir});
    assert.equal(c.evidence.cacheStatus,"miss");
    const corrupt=bytes(a);corrupt[0]^=1;
    assert.throws(()=>verifyNativeMachine(p,"cross",corrupt,{...options(a),proofCacheDir:dir}));
  }finally{rmSync(dir,{recursive:true,force:true});}
});
test("assembled x86-64 executes on CPU and matches exact GS interpreter",{
  skip:process.platform!=="linux"||process.arch!=="x64"||spawnSync("gcc",["--version"]).status!==0
},()=>{
  const tmp=mkdtempSync(join(tmpdir(),"gs-machine-test-"));
  try{
    const lines=["#include <stdint.h>","#include <stdio.h>","int main(void);"],checks=[];
    const c=v=>"(int64_t)UINT64_C("+BigInt.asUintN(64,v)+")";
    let state=1729n;const rng=()=>{state=BigInt.asUintN(64,state*6364136223846793005n+1442695040888963407n);return state;};
    let count=0;
    for(const f of p.functions){
      for(const variant of [undefined,32,64]){
        let r;
        try{r=compileNativeMachine(p,f.name,variant===undefined?{}:{wordWidth:variant});}catch(e){
          if(variant===32&&e instanceof MachineLoweringUnsupported)continue;throw e;
        }
        const symbol=r.symbol+"_"+(variant??"auto"),assembly=r.assembly.replaceAll(r.symbol,symbol);
        const obj=join(tmp,symbol+".o"),asm=join(tmp,symbol+".s"),raw=join(tmp,symbol+".bin");
        writeFileSync(asm,assembly);execFileSync("gcc",["-c",asm,"-o",obj]);
        execFileSync("objcopy",["-O","binary","-j",".text",obj,raw]);
        assert.deepEqual(readFileSync(raw),bytes(r));
        assert.equal(verifyNativeMachine(p,f.name,readFileSync(raw),options(r)).status,"verified");
        lines.push("extern int64_t "+symbol+"("+f.parameters.map(()=>"int64_t").join(",")+");");
        const ranges=f.parameters.map(param=>r.evidence.domain[param.name].map(BigInt));
        for(let i=0;i<100;i++){
          const vals=ranges.map(([lo,hi],j)=>i===0?lo:i===1?hi:i===2?lo+(hi-lo)/2n:
            i===3?j%2?hi:lo:lo+rng()%(hi-lo+1n));
          const args=Object.fromEntries(f.parameters.map((param,j)=>[param.name,vals[j]]));
          admitNativeMachineArguments(p,f.name,args);
          const expected=runNativeProgram(p,f.name,args);
          checks.push("if("+symbol+"("+vals.map(c).join(",")+")!="+c(expected)+"){fprintf(stderr,\"case "+count+" "+symbol+"\\n\");return 1;}");count++;
        }
      }
    }
    lines.push("int main(void){",...checks,"return 0;}");
    writeFileSync(join(tmp,"test.c"),lines.join("\n"));
    const exe=join(tmp,"check");execFileSync("gcc",["-O0",join(tmp,"test.c"),...readdirSync(tmp).filter(x=>x.endsWith(".o")).map(x=>join(tmp,x)),"-o",exe]);
    execFileSync(exe);assert.ok(count>=2500);
  }finally{rmSync(tmp,{recursive:true,force:true});}
});

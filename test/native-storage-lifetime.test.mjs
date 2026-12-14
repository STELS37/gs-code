import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {createStorageArena,planStorageLifetimes,verifyStorageLifetimes} from "../src/native-storage-lifetime.mjs";
import {compileNativePhysical,runNativePhysical,describeNativePhysical} from "../src/native-physical.mjs";
import {verifyPhysicalObjectLayout} from "../src/native-physical-address.mjs";
import {compileNativePhysicalCode,verifyNativePhysicalCode} from "../src/native-physical-codegen.mjs";
import {planNativePhysical} from "../src/native-physical-opt.mjs";
import {parseNativePhysicalSource} from "../src/native-language.mjs";

const source=readFileSync(new URL("../examples/native-physical-lifetime.gs",import.meta.url),"utf8");
const base=536870912;
test("shared arena coalesces adjacent holes, extends a free tail and checks releases",()=>{
  const a=createStorageArena({alignment:16,capacity:128});
  const x=a.allocate(17),y=a.allocate(16),z=a.allocate(16);
  assert.deepEqual([x,y,z],[0,32,48]);
  a.release(y,16);a.release(z,16);
  const w=a.allocate(80);assert.equal(w,32);assert.equal(a.byteLength,112);
  assert.throws(()=>a.release(w,16),/mismatched/);
  a.release(w,80);assert.throws(()=>a.release(w,80),/mismatched/);
  a.release(x,17);assert.equal(a.allocate(128),0);
  assert.throws(()=>a.allocate(1),/capacity/);
});
test("independent lifetime checker rejects overlaps, invalid offsets and incomplete coverage",()=>{
  const objects=[{id:"a",bytes:32,start:0,end:4},{id:"b",bytes:16,start:2,end:5},{id:"c",bytes:32,start:5,end:8}];
  const p=planStorageLifetimes(objects,{capacity:48,alignment:16});
  assert.equal(p.evidence.peakLiveBytes,48);assert.equal(p.evidence.requiredBytes,48);assert.equal(p.evidence.separateBytes,80);
  assert.deepEqual(verifyStorageLifetimes(objects,p.placements,{capacity:48,alignment:16}),p.evidence);
  assert.throws(()=>verifyStorageLifetimes(objects,p.placements.map(v=>({...v,offset:0})),{capacity:48,alignment:16}),/overlap/);
  assert.throws(()=>verifyStorageLifetimes(objects,p.placements.slice(1),{capacity:48,alignment:16}),/coverage/);
  assert.throws(()=>verifyStorageLifetimes(objects,p.placements.map(v=>({...v,offset:3})),{capacity:48,alignment:16}),/offset/);
});
test("placement is invariant under local names and source encoding, but layout identity differs",()=>{
  const reuse=compileNativePhysical(source),separate=compileNativePhysical(source,{placement:"separate"});
  assert.equal(reuse.semanticHash,separate.semanticHash);
  assert.equal(compileNativePhysical(source.replaceAll("first","alpha").replaceAll("second","beta")).semanticHash,reuse.semanticHash);
  assert.equal(compileNativePhysical(JSON.stringify(parseNativePhysicalSource(source))).semanticHash,reuse.semanticHash);
  assert.notEqual(reuse.allocation.evidence.layoutHash,separate.allocation.evidence.layoutHash);
  assert.equal(reuse.allocation.evidence.requiredBytes,4096);
  assert.equal(separate.allocation.evidence.requiredBytes,8192);
  assert.equal(reuse.allocation.evidence.initializedReads,2);
  assert.deepEqual(reuse.allocation.evidence,verifyPhysicalObjectLayout(reuse));
  assert.equal(describeNativePhysical(reuse).finalMemory[base],undefined);
  assert.equal(reuse.cells.find(c=>c.mode==="scratch").count,1024);
  const narrow=source.replace("count 2048;","count 1024;");
  assert.equal(compileNativePhysical(narrow).allocation.evidence.requiredBytes,4096);
  assert.throws(()=>compileNativePhysical(narrow,{placement:"separate"}),/capacity/);
  assert.throws(()=>verifyPhysicalObjectLayout({...reuse,steps:reuse.steps.map((s,i)=>i===0?{...s,address:base}:s)}),/address refinement/);
  assert.throws(()=>verifyPhysicalObjectLayout({...reuse,objects:reuse.objects.map((o,i)=>i===0?{...o,end:99}:o)}),/lifetime annotation/);
});
test("logical initialization, bounds, ownership, and overlapping lifetimes are enforced",()=>{
  const prefix="arena = "+base+" count 32; local a count 16; local b count 16; physical f(i:index(16),j:index(16),x)->word32 ";
  assert.throws(()=>compileNativePhysical(prefix+"load v=a(i);return v;"),/initialization/);
  assert.throws(()=>compileNativePhysical(prefix+"store a(i)=x;load v=b(i);return v;"),/initialization/);
  assert.throws(()=>compileNativePhysical(prefix+"store a(i)=x;load v=a(j);return v;"),/initialization/);
  assert.throws(()=>compileNativePhysical(prefix+"store a(i+1)=x;return x;"),/index bounds/);
  assert.throws(()=>compileNativePhysical("cell outside: exclusive = "+(base+4)+"; "+prefix+"return x;"),/overlaps external/);
  const m=compileNativePhysical(prefix+"store a(i)=x;store b(i)=x+1;load v=a(i);load w=b(i);return v+w;");
  assert.equal(m.allocation.evidence.requiredBytes,128);
  assert.equal(m.allocation.evidence.peakLiveBytes,128);
  assert.equal(m.allocation.evidence.comparedLivePairs,1);
  assert.throws(()=>verifyPhysicalObjectLayout({...m,allocation:{...m.allocation,placements:m.allocation.placements.map(p=>({...p,offset:0}))}}),/address refinement|overlap/);
  const p=planNativePhysical(m);
  assert.equal(p.evidence.stores,0);assert.equal(p.evidence.loads,0);
  assert.deepEqual(runNativePhysical(m,{i:0,j:0,x:4294967295}),{result:"4294967295",state:{},trace:[]});
});
test("both layouts preserve arbitrary word results and external observations",()=>{
  const augmented=source.replace("physical reuse","cell result_word: exclusive = "+(base+8192)+"; cell out: observable = uart0.data; physical reuse").replace("return w;","store result_word=w;store out=w;return w;");
  let seed=0x397af3n;const next=()=>seed=BigInt.asUintN(32,seed*1664525n+1013904223n);
  for(const placement of ["reuse","separate"]){
    const m=compileNativePhysical(augmented,{placement});
    for(let n=0;n<256;n++){
      const i=n===0?1023:Number(next()%1024n),j=n%2===0?i:Number(next()%1024n),x=n===0?4294967295n:next(),
        expected=String(BigInt.asUintN(32,x+(i===j?3n:0n)));
      assert.deepEqual(runNativePhysical(m,{i,j,x:String(x)},{initial:{[base+8192]:0}}),
        {result:expected,state:{[base+8192]:expected},trace:[{op:"store",address:0x40004000,value:expected}]});
    }
    assert.equal(compileNativePhysicalCode(m).evidence.observableEffects,1);
  }
});
test("lifetime reuse reduces physical bytes and verified machine code across three targets",t=>{
  const a=compileNativePhysical(source,{placement:"separate"}),b=compileNativePhysical(source);
  for(const target of ["armv7m-thumb","x86_64-sysv","riscv32-ilp32"]){
    const old=compileNativePhysicalCode(a,{target}),fast=compileNativePhysicalCode(b,{target});
    assert.equal(old.evidence.semanticHash,fast.evidence.semanticHash);
    assert.equal(fast.evidence.allocation.requiredBytes,4096);
    assert.equal(old.evidence.allocation.requiredBytes,8192);
    assert.ok(fast.evidence.bytes<old.evidence.bytes);
    assert.deepEqual(verifyNativePhysicalCode(b,Buffer.from(fast.hex,"hex"),{target}),fast.evidence);
    assert.throws(()=>verifyNativePhysicalCode(b,Buffer.from(old.hex,"hex"),{target}));
    t.diagnostic(JSON.stringify({target,separate:{bytes:old.evidence.bytes,instructions:old.evidence.instructions,arena:8192},reuse:{bytes:fast.evidence.bytes,instructions:fast.evidence.instructions,arena:4096}}));
  }
});

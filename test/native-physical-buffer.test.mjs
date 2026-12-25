import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync,writeFileSync,mkdtempSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {execFileSync,spawnSync} from "node:child_process";
import {compileNativePhysical,runNativePhysical} from "../src/native-physical.mjs";
import {compileNativePhysicalCode,verifyNativePhysicalCode} from "../src/native-physical-codegen.mjs";
import {compileNativePhysicalBuffer} from "../src/native-physical-buffer.mjs";
import * as rotation from "../scripts/legacy-archive/generated/native-storage-rotate.mjs";

const source=readFileSync(new URL("../src/selfhost/storage-rotate.gs",import.meta.url),"utf8");
const base=536870912;
const physical=compileNativePhysical(source);
const instantiate=(bytes,memory)=>new WebAssembly.Instance(new WebAssembly.Module(bytes),{env:{memory}}).exports.run;

test("GS physical rotation uses the same ordered effects in relocated WASM and typed buffers",()=>{
  const emitted=compileNativePhysicalBuffer(physical),offset=64,count=rotation.wordCount;
  assert.equal(emitted.source,readFileSync(new URL("../scripts/legacy-archive/generated/native-storage-rotate.mjs",import.meta.url),"utf8"));
  assert.equal(Buffer.from(emitted.bytes).toString("hex"),rotation.wasmHex);
  const memory=new WebAssembly.Memory({initial:Math.ceil((offset+4*count+64)/65536)});
  const words=new Uint32Array(memory.buffer,offset,count),reference=new Uint32Array(count);
  const run=instantiate(emitted.bytes,memory);
  let seed=0x9e3779b9;const rnd=()=>seed=(Math.imul(seed,1664525)+1013904223)>>>0;
  const guards=new Uint32Array(memory.buffer);
  guards[0]=0xdeadbeef;guards[(offset>>2)+count]=0xbadf00d;
  for(let i=0;i<2048;i++){
    const node=i===0?0:i===1?524287:rnd()%524288,pivot=i%5===0?node:rnd()%524288,side=i%2;
    const a=2*node+side,b=2*pivot+1-side;
    reference[a]=words[a]=rnd();reference[b]=words[b]=rnd();
    const middle=reference[b],initial={[base+4*a]:reference[a],[base+4*b]:reference[b]};
    if(i<48){
      const r=runNativePhysical(physical,{node,pivot,side},{initial});
      assert.equal(r.result,String(pivot));assert.equal(r.state[base+4*a],String(middle));
      assert.equal(r.state[base+4*b],String(node));
    }
    assert.equal(run(node,pivot,side,offset)>>>0,pivot);
    assert.equal(rotation.executeBuffer(reference,node,pivot,side),pivot);
    assert.equal(words[a],middle);assert.equal(words[b],node);
  }
  assert.deepEqual(words,reference);
  assert.equal(guards[0],0xdeadbeef);assert.equal(guards[(offset>>2)+count],0xbadf00d);
  // The portable projection uses exact relative word indices even when
  // the host region exceeds the board-specific physical admission domain.
  const wide=new Uint32Array(2*524291);wide[2*524290]=123;
  assert.equal(rotation.executeBuffer(wide,524289,524290,1),524290);
  assert.equal(wide[2*524289+1],123);assert.equal(wide[2*524290],524289);
});

test("physical buffer arithmetic agrees with modular word semantics",async()=>{
  const model=compileNativePhysical("cell data: exclusive = 536870912 count 64; physical arithmetic(i:index(64),x,y)->word32 load a=data(i); store data(i)=a*x+y; load b=data(i); return -b;");
  const emitted=compileNativePhysicalBuffer(model),portable=await import("data:text/javascript,"+encodeURIComponent(emitted.source));
  const memory=new WebAssembly.Memory({initial:1}),words=new Uint32Array(memory.buffer,128,64),other=new Uint32Array(64);
  const run=instantiate(emitted.bytes,memory);
  let seed=0x3456789a;const rnd=()=>seed=(Math.imul(seed,1664525)+1013904223)>>>0;
  for(let k=0;k<256;k++){
    const i=k%64,x=rnd(),y=rnd(),a=rnd(),expected=Number(BigInt.asUintN(32,BigInt(a)*BigInt(x)+BigInt(y)));
    words[i]=other[i]=a;
    const r=runNativePhysical(model,{i,x,y},{initial:{[base+4*i]:a}});
    assert.equal(words[i],a);
    assert.equal(run(i,x,y,128)>>>0,Number(r.result));
    assert.equal(portable.executeBuffer(other,i,x,y),Number(r.result));
    assert.equal(words[i],expected);assert.equal(other[i],expected);
  }
  assert.deepEqual(words,other);
});

test("the same GS physical rotation independently verifies decoded machine bytes on three architectures",()=>{
  for(const target of ["x86_64-sysv","armv7m-thumb","riscv32-ilp32"]){
    const code=compileNativePhysicalCode(physical,{target});
    assert.deepEqual(verifyNativePhysicalCode(physical,Buffer.from(code.hex,"hex"),{target}),code.evidence);
    assert.equal(code.optimization.physicalLoads,1);
    assert.equal(code.optimization.physicalStores,2);
  }
});

test("GS-generated x86-64 rotation executes natively on mapped word records",{
  skip:process.platform!=="linux"||process.arch!=="x64"||spawnSync("gcc",["--version"]).status!==0
},t=>{
  const dir=mkdtempSync(join(tmpdir(),"gs-storage-rotation-"));t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const code=compileNativePhysicalCode(physical,{target:"x86_64-sysv"}),asm=join(dir,"rotate.s"),file=join(dir,"check.c"),exe=join(dir,"check");
  writeFileSync(asm,code.assembly);
  writeFileSync(file,[
    "#define _GNU_SOURCE","#include <stdint.h>","#include <sys/mman.h>","#include <stdio.h>",
    "extern uint32_t "+code.symbol+"(uint32_t,uint32_t,uint32_t);",
    "int main(void){",
    "uint32_t *a=mmap((void*)(uintptr_t)536870912u,4194304,PROT_READ|PROT_WRITE,MAP_PRIVATE|MAP_ANONYMOUS|MAP_FIXED_NOREPLACE,-1,0);",
    "if(a==MAP_FAILED){perror(\"mmap\");return 2;}",
    "uint32_t seed=0x812f193u;",
    "for(unsigned i=0;i<2048;i++){",
    "seed=seed*1664525u+1013904223u;uint32_t n=i==0?524287u:seed%524288u;",
    "seed=seed*1664525u+1013904223u;uint32_t p=i%5==0?n:seed%524288u,d=i%2u;",
    "uint32_t x=2*n+d,y=2*p+1-d;seed=seed*1664525u+1013904223u;a[x]=seed;a[y]=seed^0xffffffffu;uint32_t middle=a[y];",
    "if("+code.symbol+"(n,p,d)!=p||a[x]!=middle||a[y]!=n)return 3;",
    "}munmap(a,4194304);return 0;}"
  ].join("\n"));
  execFileSync("gcc",["-O2",file,asm,"-o",exe]);execFileSync(exe);
});

import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync,writeFileSync,mkdtempSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import path from "node:path";
import {execFileSync,spawnSync} from "node:child_process";
import {compileNative,runNativeProgram} from "../src/native-language.mjs";
import {compileNativeRecordBuffer} from "../src/native-record-buffer.mjs";
import {bootstrapTargets,emitBootstrapTarget} from "../src/selfhost/bootstrap-targets.mjs";
import {readSelfhostSource,storageOwnershipModule} from "../src/selfhost/modules.mjs";
import {kernelHex,semanticHash} from "../scripts/legacy-archive/generated/native-storage-ownership.mjs";
import {createStorageOwnership,createStorageArena} from "../src/native-storage-lifetime.mjs";

const source=readSelfhostSource(storageOwnershipModule);
const program=compileNative(source);
const options={fields:[{base:0,stride:4,offset:0,kind:"u32"}],
  entries:["owner_retain","owner_begin","owner_drain","owner_drop"],minimumRecords:8,
  entryDomains:{owner_retain:{p:[8,1073741820]},owner_begin:{p:[8,1073741820]},owner_drain:{n:[0,65536]},owner_drop:{p:[8,1073741820],n:[0,65536]}},
  wordABI:true,relocatable:true,multiRegion:true};
const toWords=s=>Uint32Array.from(s,Number);
function fixture(seed,n){
  const random=max=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed%max;};
  const children=Array.from({length:n},(_,i)=>i?[...new Set(Array.from({length:random(5)},()=>random(i)))]:[]);
  const edges=children.reduce((sum,row)=>sum+row.length,0);
  const ids=Array.from({length:n},(_,i)=>8+4*i),incoming=new Uint32Array(n),
    edgeIds=Array.from({length:n},()=>[]),words=new Uint32Array(8+4*(n+edges));
  let at=8+4*n;
  for(let i=0;i<n;i++){
    let head=0;
    for(const child of children[i]){
      words[at]=ids[child];words[at+1]=head;head=at;edgeIds[i].push(at);at+=4;incoming[child]++;
    }
    words[ids[i]+1]=head;
  }
  const external=Array.from(incoming,(count,i)=>count?+(random(7)===0):1);
  for(let i=0;i<n;i++)words[ids[i]]=incoming[i]+external[i];
  const root=n-1,rootId=ids[root];
  assert.equal(external[root],1);
  external[root]--;
  const reachable=new Set(),pending=external.flatMap((count,i)=>count?[i]:[]);
  while(pending.length){
    const i=pending.pop();if(reachable.has(i))continue;
    reachable.add(i);pending.push(...children[i]);
  }
  const aliveCounts=external.slice(),dead=[],deadEdges=[];
  for(let i=0;i<n;i++){
    if(reachable.has(i)){for(const c of children[i])aliveCounts[c]++;}
    else{dead.push(ids[i]);deadEdges.push(...edgeIds[i]);}
  }
  return {words,ids,rootId,budget:n+edges+1,aliveCounts,dead,deadEdges};
}
function linked(words,head,next){
  const out=new Set();
  for(let p=words[head];p;p=words[p+next]){
    assert.ok(!out.has(p),"cycle in machine work list");out.add(p);
    assert.ok(p>=8&&p+3<words.length&&p%4===0);
  }
  return out;
}
function verifyResult(f,words){
  assert.equal(words[0],0);assert.equal(words[2],0);assert.equal(words[3],0);
  assert.deepEqual(linked(words,1,2),new Set(f.dead));
  assert.deepEqual(linked(words,4,0),new Set(f.deadEdges));
  assert.equal(words[5],f.deadEdges.length);
  assert.deepEqual(f.ids.map(p=>words[p]),f.aliveCounts);
}
function oracle(f){
  const begin=runNativeProgram(program,"owner_begin",{s:Array.from(f.words,BigInt),p:BigInt(f.rootId)});
  return toWords(runNativeProgram(program,"owner_drain",{s:begin,n:BigInt(f.budget)}));
}
test("one GS ownership source generates the seed and matches independent reachability and relocated WASM",t=>{
  const target=bootstrapTargets.find(t=>t.source===storageOwnershipModule.source);
  assert.equal(semanticHash,program.semanticHash);
  assert.equal(emitBootstrapTarget(program,target),readFileSync(new URL("../scripts/legacy-archive/generated/native-storage-ownership.mjs",import.meta.url),"utf8"));
  const wasm=compileNativeRecordBuffer(program,options);
  assert.equal(Buffer.from(wasm.bytes).toString("hex"),kernelHex);
  const memory=new WebAssembly.Memory({initial:2}),run=new WebAssembly.Instance(new WebAssembly.Module(wasm.bytes),{env:{memory}}).exports;
  const region=new Uint32Array(memory.buffer);
  let retired=0,edges=0;
  for(let k=0;k<48;k++){
    const f=fixture(k+0x12fd,12+k),base=32+16*k,at=base/4;
    region.fill(0xdecafbad);region.set(f.words,at);
    const first=k%9+1;
    assert.equal(run["owner_drop$word"](f.words.length,base,f.rootId,first),1);
    // Split the cascade at arbitrary work boundaries. Resumption uses
    // the same intrusive cursor, not a fresh graph traversal.
    let remaining=f.budget-first;
    while(remaining){const quantum=Math.min(remaining,k%9+1);
      assert.equal(run["owner_drain$word"](f.words.length,base,quantum),1);remaining-=quantum;}
    const actual=region.slice(at,at+f.words.length);
    verifyResult(f,actual);
    assert.deepEqual(actual,oracle(f));
    assert.equal(region[at-1],0xdecafbad);assert.equal(region[at+f.words.length],0xdecafbad);
    retired+=f.dead.length;edges+=f.deadEdges.length;
  }
  t.diagnostic(JSON.stringify({fixtures:48,retired,edges,wasmBytes:wasm.bytes.length}));
});
test("GS ownership machine bytes execute on Linux x86-64 without a JS runtime",{
  skip:process.platform!=="linux"||process.arch!=="x64"||spawnSync("gcc",["--version"]).status!==0
},t=>{
  const machine=compileNativeRecordBuffer(program,{...options,target:"x86_64-sysv"});
  const dir=mkdtempSync(path.join(tmpdir(),"gs-owner-machine-"));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const fixtures=Array.from({length:24},(_,i)=>fixture(0xabcd+i,16+i*2));
  const input=[];
  const pushWords=values=>{const b=Buffer.alloc(4*values.length);values.forEach((x,i)=>b.writeUInt32LE(x,i*4));input.push(b);};
  pushWords([fixtures.length]);
  for(const f of fixtures){const expected=oracle(f);verifyResult(f,expected);
    pushWords([f.words.length,f.rootId,f.budget]);pushWords(f.words);pushWords(expected);}
  writeFileSync(path.join(dir,"input"),Buffer.concat(input));writeFileSync(path.join(dir,"code"),machine.bytes);
  const begin=machine.entrypoints["owner_begin$word"],drain=machine.entrypoints["owner_drain$word"],drop=machine.entrypoints["owner_drop$word"];
  writeFileSync(path.join(dir,"harness.c"),`
#define _GNU_SOURCE
#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <sys/mman.h>
#include <sys/stat.h>
#include <unistd.h>
typedef struct { uint64_t value,status; } result;
typedef result (*entry)(void*,uint64_t,const uint64_t*);
static void readn(FILE *f,void *p,size_t n){if(fread(p,1,n,f)!=n)exit(10);}
int main(int argc,char **argv){
  if(argc!=3)return 1;
  FILE *code=fopen(argv[1],"rb"),*f=fopen(argv[2],"rb");struct stat st;
  if(!code||!f||fstat(fileno(code),&st)||!st.st_size)return 2;
  uint8_t *p=mmap(NULL,st.st_size,PROT_READ|PROT_WRITE,MAP_PRIVATE|MAP_ANONYMOUS,-1,0);
  if(p==MAP_FAILED)return 3;
  readn(code,p,st.st_size);fclose(code);
  if(mprotect(p,st.st_size,PROT_READ|PROT_EXEC))return 4;
  entry begin=(entry)(p+${begin}),drain=(entry)(p+${drain}),drop=(entry)(p+${drop});
  uint32_t cases;readn(f,&cases,4);
  for(uint32_t i=0;i<cases;i++){
    uint32_t header[3];readn(f,header,12);uint32_t n=header[0];
    uint32_t *buf=malloc(4*(n+8)),*expected=malloc(4*n);
    if(!buf||!expected)return 5;
    for(int j=0;j<4;j++)buf[j]=buf[n+4+j]=0xdecafbad;
    readn(f,buf+4,4*n);readn(f,expected,4*n);
    uint32_t first=i%2?1:0;
    uint64_t args[4]={n,16,header[1],first};
    result a=(first?drop:begin)(buf,4*(n+8),args);
    if(a.status||a.value!=1)return 6;
    args[2]=header[2]-first;
    result b=drain(buf,4*(n+8),args);
    if(b.status||b.value!=1||memcmp(buf+4,expected,4*n))return 7;
    for(int j=0;j<4;j++)if(buf[j]!=0xdecafbad||buf[n+4+j]!=0xdecafbad)return 8;
    free(buf);free(expected);
  }
  fclose(f);munmap(p,st.st_size);
  printf("%u exact native graph executions\\n",cases);
  return 0;
}`);
  const exe=path.join(dir,"harness");
  execFileSync("gcc",["-O2",path.join(dir,"harness.c"),"-o",exe]);
  const result=execFileSync(exe,[path.join(dir,"code"),path.join(dir,"input")],{encoding:"utf8"});
  assert.match(result,/24 exact native graph executions/);
  t.diagnostic(JSON.stringify({nativeCases:fixtures.length,machineBytes:machine.bytes.length}));
});
test("packed ownership retires a long graph in machine batches and releases its physical region",t=>{
  const arena=createStorageArena({capacity:65536}),g=createStorageOwnership({arena}),other=createStorageOwnership();
  try{
    const unrelated=other.acquire("isolated",{value:42});
    let chain=g.acquire("leaf",{bytes:8});
    for(let i=0;i<5000;i++){const next=g.acquire(i,{bytes:8,children:[chain]});chain.close();chain=next;}
    const before=g.storageMetrics();
    chain.close();
    const after=g.storageMetrics();
    assert.equal(after.liveRecords,0);assert.equal(after.regionBytes,0);
    assert.equal(after.retiredRecords-before.retiredRecords,5001);
    assert.ok(after.cascadeCalls-before.cascadeCalls<24);
    assert.equal(g.metrics().liveBytes,0);
    assert.equal(unrelated.value,42);
    const reused=g.acquire("reused",{bytes:8});assert.equal(reused.offset,0);reused.close();
    assert.equal(g.storageMetrics().regionBytes,0);
    unrelated.close();
    t.diagnostic(JSON.stringify({retired:5001,cascadeCalls:after.cascadeCalls-before.cascadeCalls,peakRegionBytes:after.peakRegionBytes,releasedRegionBytes:after.regionBytes}));
  }finally{g.close();other.close();}
});

import test from "node:test";
import assert from "node:assert/strict";
import {mkdtempSync,writeFileSync,rmSync} from "node:fs";
import {join} from "node:path";
import {tmpdir} from "node:os";
import {spawnSync} from "node:child_process";
import {compileNative,runNativeProgram} from "../src/native-language.mjs";
import {compileNativeLinuxFrontend} from "../src/native-machine-linux-frontend.mjs";
import {verifyNativeLinuxFrontend} from "../src/native-machine-linux-frontend-verify.mjs";
import {verifyNativeRegionMachine} from "../src/native-machine-linux-regions-verify.mjs";
import {withNativeSourceCompiler} from "../src/native-machine-linux-source.mjs";
const linux=process.platform==="linux"&&process.arch==="x64";
const temp=fn=>{const dir=mkdtempSync(join(tmpdir(),"gs-region-native-"));try{return fn(dir)}finally{rmSync(dir,{recursive:true,force:true})}};
const signedMin=-(1n<<63n),signedMax=(1n<<63n)-1n,edges=[signedMin,-1n,0n,1n,2n,3n,signedMax];
let compiler;
function candidate(dir,source){
  compiler??=compileNativeLinuxFrontend(undefined,{mode:"compiler-region"});
  const file=join(dir,"compiler");writeFileSync(file,compiler.image,{mode:0o700});
  const data=Buffer.alloc(16+source.length*4);data.writeBigUInt64LE(BigInt(source.length));
  for(let i=0;i<source.length;i++)data.writeInt32LE(source.charCodeAt(i),16+4*i);
  const r=spawnSync(file,[],{input:data,env:{PATH:""},timeout:15000,maxBuffer:2*1024*1024});
  assert.equal(r.status,0,source+": "+r.stderr);return r.stdout;
}
// Test-only native caller. Both ends of every region have inaccessible
// pages; empty regions point into a guard page. Real inputs are read-only.
// No unverified candidate is executed by this fixture.
const harness=`
#define _GNU_SOURCE
#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <sys/mman.h>
#include <unistd.h>
static void die(void){_exit(111);}
static void read_exact(void *p,size_t n){if(n&&fread(p,1,n,stdin)!=n)die();}
int main(int argc,char **argv){
 if(argc!=4)die();
 FILE *f=fopen(argv[1],"rb");if(!f)die();
 if(fseek(f,0,SEEK_END))die();long len=ftell(f);if(len<=0||len>65536)die();
 rewind(f);void *code=mmap(0,(size_t)len,PROT_READ|PROT_WRITE,MAP_PRIVATE|MAP_ANONYMOUS,-1,0);
 if(code==MAP_FAILED||fread(code,1,(size_t)len,f)!=(size_t)len)die();
 fclose(f);if(mprotect(code,(size_t)len,PROT_READ|PROT_EXEC))die();
 uint64_t lanes[6]={0};size_t used=0,page=(size_t)sysconf(_SC_PAGESIZE);
 for(const char *p=argv[2];*p;p++){
   uint64_t v;read_exact(&v,8);if(used>=6)die();
   if(*p=='I'||*p=='T'){
     size_t width=*p=='I'?8:2;if(v>1000000||used>=5)die();
     size_t bytes=(size_t)v*width,extent=((bytes+page-1)/page)*page;
     char *base=mmap(0,extent+2*page,PROT_NONE,MAP_PRIVATE|MAP_ANONYMOUS,-1,0);
     if(base==MAP_FAILED)die();
     char *start=base+page;
     if(bytes){
       if(mprotect(start,extent,PROT_READ|PROT_WRITE))die();
       char *data=argv[3][0]=='r'?start+extent-bytes:start;
       read_exact(data,bytes);if(mprotect(start,extent,PROT_READ))die();
       start=data;
     }
     lanes[used++]=(uint64_t)(uintptr_t)start;lanes[used++]=v;
   }else lanes[used++]=v;
 }
 typedef int64_t (*entry)(uint64_t,uint64_t,uint64_t,uint64_t,uint64_t,uint64_t);
 int64_t value=((entry)code)(lanes[0],lanes[1],lanes[2],lanes[3],lanes[4],lanes[5]);
 if(fwrite(&value,1,8,stdout)!=8)die();return 0;
}`;
function nativeCaller(dir){
  const c=join(dir,"caller.c"),exe=join(dir,"caller");
  writeFileSync(c,harness);
  const r=spawnSync("cc",["-O2","-Wall","-Wextra",c,"-o",exe],{encoding:"utf8",timeout:30000});
  assert.equal(r.status,0,r.stderr??String(r.error));
  function word(v){const b=Buffer.alloc(8);b.writeBigInt64LE(BigInt(v));return b;}
  return (p,bytes,args,side="r")=>{
    const file=join(dir,"candidate.bin");writeFileSync(file,bytes);
    const signature=p.functions[0].parameters.map(x=>({int:"i",bool:"b",ints:"I",text:"T"})[x.type]).join(""),
      chunks=[];
    for(const param of p.functions[0].parameters){
      const v=args[param.name];
      if(param.type==="ints")chunks.push(word(v.length),...v.map(word));
      else if(param.type==="text")chunks.push(word(v.length),Buffer.from(v,"utf16le"));
      else chunks.push(word(v));
    }
    const r=spawnSync(exe,[file,signature,side],{input:Buffer.concat(chunks),env:{PATH:""},timeout:5000});
    assert.equal(r.status,0,r.signal??r.stderr.toString());assert.equal(r.stdout.length,8);
    return r.stdout.readBigInt64LE();
  };
}
test("GS source region compiler emits bounded read-only machine observations independently of actual lengths",{skip:!linux},()=>temp(dir=>{
  const cases=[
    ["fn f(a:ints)->int=ints_len(a);",4],
    ["fn f(a:ints,i:int)->int=ints_get(a,i,99);",34],
    ["fn f(t:text)->int=text_len(t);",4],
    ["fn f(t:text,i:int)->int=text_at(t,i);",35],
    ["fn f(a:ints,i:int,z:int)->int=ints_get(a,i,z);"],
    ["fn f(t:text,i:int)->int=text_at(t,text_at(t,i));"],
    ["fn f(a:ints,i:int)->int=ints_get(a,ints_get(a,i,0),99);"],
    ["fn f(a:ints,i:int)->int=ints_get(ints_concat(a,ints(7)),i,99);"],
    ["fn f(a:ints,i:int)->int=ints_get(ints_set(a,i,7),i,99);"],
    ["fn f(a:ints,i:int)->int=ints_set(a,i,7)==a?1:0;"],
    ["fn f(a:ints,b:ints,i:int)->int=ints_get(a,i,0)==ints_get(b,i,0)?1:0;"],
    ["fn f(a:ints,b:ints)->int=ints_len(ints_concat(a,b));"],
    ["fn f(t:text,a:ints,i:int)->int=text_at(t,i)==ints_get(a,i,-1)?1:0;"],
    ["fn f(t:text,i:int)->int=g(t,i);fn g(t:text,i:int)->int=text_at(t,i);"],
    ["fn f(a:ints,i:int)->int requires -100<=i<=100=ints_get(a,i+1,99);"],
    ["fn f(t:text,i:int)->int=text_at(t,i)+1;"],
    ["fn f(a:ints,i:int,b:bool)->int=b?ints_get(a,i,0):ints_len(a);"],
    ["fn f(t:text,i:int)->int requires -100<=i<=100=let "+Array.from({length:9},(_,i)=>"a"+i+"=text_at(t,i+"+i+")").join(",")+" in "+Array.from({length:9},(_,i)=>"a"+i).join("+")+";"]
  ];
  for(const [source,size] of cases){
    const p=compileNative(source),bytes=candidate(dir,source),proof=verifyNativeRegionMachine(p,"f",bytes);
    assert.equal(proof.status,"verified",source);
    assert.equal(proof.abi.kind,"read-only-region-register-v1");
    if(size!==undefined)assert.equal(bytes.length,size,source);
  }
  assert.deepEqual(verifyNativeLinuxFrontend(undefined,compiler.image,{mode:"compiler-region"}),compiler.manifest);
}));
test("native region loads execute against protected pages and preserve exact UTF-16 units",{skip:!linux},()=>temp(dir=>{
  const run=nativeCaller(dir),texts=["","a","a\u0000\ud800\udc00\uffff","\udfff","a".repeat(8193)],
    arrays=[[],[signedMin],[signedMin,0n,signedMax],[0n,1n,2n,3n],Array.from({length:8193},(_,i)=>BigInt(i))],
    cases=[
      ["fn f(a:ints)->int=ints_len(a);",arrays.map(a=>({a}))],
      ["fn f(a:ints,i:int)->int=ints_get(a,i,99);",arrays.flatMap(a=>[...edges,BigInt(a.length)-1n,BigInt(a.length)].map(i=>({a,i})))],
      ["fn f(a:ints,i:int,z:int)->int=ints_get(a,i,z);",edges.map(i=>({a:[signedMax,0n,signedMin],i,z:signedMin}))],
      ["fn f(t:text)->int=text_len(t);",texts.map(t=>({t}))],
      ["fn f(t:text,i:int)->int=text_at(t,i);",texts.flatMap(t=>[...edges,BigInt(t.length)-1n,BigInt(t.length)].map(i=>({t,i})))],
      ["fn f(t:text,i:int)->int=text_at(t,text_at(t,i));",edges.map(i=>({t:"\u0001\u0000\ud800",i}))],
      ["fn f(a:ints,i:int)->int=ints_get(ints_concat(a,ints(7)),i,99);",arrays.slice(0,4).flatMap(a=>edges.map(i=>({a,i})))],
      ["fn f(a:ints,i:int)->int=ints_set(a,i,7)==a?1:0;",arrays.slice(0,4).flatMap(a=>edges.map(i=>({a,i})))],
      ["fn f(t:text,a:ints,i:int)->int=text_at(t,i)==ints_get(a,i,-1)?1:0;",edges.map(i=>({t:"\u0000\ud800",a:[0n,0xd800n],i}))],
      ["fn f(a:ints,b:ints,i:int)->int=ints_get(a,i,0)==ints_get(b,i,0)?1:0;",edges.map(i=>({a:[signedMin,0n],b:[signedMin,1n],i}))],
      ["fn f(a:ints,i:int,b:bool)->int=b?ints_get(a,i,0):ints_len(a);",edges.flatMap(i=>[true,false].map(b=>({a:[7n,8n],i,b})))],
      ["fn f(a:ints,i:int)->int requires -100<=i<=100=ints_get(a,i+1,99);",[-100n,-2n,-1n,0n,1n,100n].map(i=>({a:[signedMax,3n],i}))]
    ];
  for(const [source,samples] of cases){
    const p=compileNative(source),bytes=candidate(dir,source);
    assert.equal(verifyNativeRegionMachine(p,"f",bytes).status,"verified");
    for(const args of samples){
      const expected=runNativeProgram(p,"f",args);
      assert.equal(run(p,bytes,args,"l"),expected,source);
      assert.equal(run(p,bytes,args,"r"),expected,source);
    }
  }
}));
test("region proof rejects altered bounds branches, physical addressing and unproved exact indices",{skip:!linux},()=>temp(dir=>{
  const source="fn f(a:ints,i:int)->int=ints_get(a,i,99);",p=compileNative(source),bytes=candidate(dir,source),
    branch=bytes.indexOf(Buffer.from([0x49,0x39,0xc2,0x73])),read=bytes.indexOf(Buffer.from([0x4a,0x8b,0x04,0xd0]));
  assert.ok(branch>=0&&read>=0);
  for(const [at,value] of [[branch+3,0x72],[branch+4,0x7f],[read+3,0x50],[read-1,0xf0],[read+5,0x7f],[2,98]]){
    const bad=Buffer.from(bytes);bad[at]=value;
    assert.throws(()=>verifyNativeRegionMachine(p,"f",bad),/Invalid GS machine code|GS native region refinement|Machine control/);
  }
  assert.throws(()=>verifyNativeRegionMachine(compileNative("fn f(a:ints,i:int)->int=ints_get(a,i+1,99);"),"f",
    candidate(dir,"fn f(a:ints,i:int)->int=ints_get(a,i+1,99);")),/not proved exact/);
  const t="fn f(t:text,i:int)->int=text_at(t,i);";
  assert.throws(()=>verifyNativeRegionMachine(compileNative(t),"f",bytes),/region pair/);
  const scalar=compileNativeLinuxFrontend(undefined,{mode:"compiler"}),exe=join(dir,"scalar");
  writeFileSync(exe,scalar.image,{mode:0o700});
  const input=Buffer.alloc(16+source.length*4);input.writeBigUInt64LE(BigInt(source.length));
  for(let i=0;i<source.length;i++)input.writeInt32LE(source.charCodeAt(i),16+4*i);
  const rejected=spawnSync(exe,[],{input,env:{PATH:""},timeout:5000});
  assert.equal(rejected.status,3);assert.equal(rejected.stdout.length,0);
}));

test("region source compiler and independent raw region verifier are available through the CLI",{skip:!linux},()=>temp(dir=>{
  const source="fn f(t:text,i:int)->int=text_at(t,i);",p=compileNative(source),bytes=candidate(dir,source),
    input=join(dir,"source.gs"),raw=join(dir,"raw.bin"),exe=join(dir,"compiler");
  writeFileSync(input,source);writeFileSync(raw,bytes);
  const cli=(...args)=>{
    const r=spawnSync(process.execPath,["src/cli.mjs",...args],{encoding:"utf8",timeout:30000,maxBuffer:4*1024*1024});
    assert.equal(r.status,0,r.stderr);return JSON.parse(r.stdout);
  };
  assert.deepEqual(cli("native-machine-region-check",input,"f",raw),verifyNativeRegionMachine(p,"f",bytes));
  assert.equal(cli("native-linux-frontend-check",exe,"--region").output.mode,"compiler-region");
}));

test("whole-region equality is checked for independent extents and guarded immutable payloads",{skip:!linux},()=>temp(dir=>{
  const run=nativeCaller(dir),texts=["","a","b","aa","a\u0000","\ud800","\udfff","\uffff","\ud83d\ude00","a".repeat(8193)],
    arrays=[[],[0n],[1n],[signedMin],[signedMax],[signedMin,0n,signedMax],[0n,0n],Array.from({length:8193},(_,i)=>BigInt(i))];
  for(const [type,values] of [["text",texts],["ints",arrays]])for(const operator of ["==","!="]){
    const source=`fn f(a:${type},b:${type})->int=a${operator}b?1:0;`,p=compileNative(source),bytes=candidate(dir,source),
      proof=verifyNativeRegionMachine(p,"f",bytes);
    assert.equal(proof.status,"verified");assert.equal(proof.evidence.sourceEqualities,1);assert.equal(proof.evidence.machineEqualities,1);
    assert.ok(bytes.length<128,"whole-region code must not depend on runtime payload length");
    for(const a of values)for(const b of values){
      const args={a,b},expected=runNativeProgram(p,"f",args);
      for(const side of ["l","r"])assert.equal(run(p,bytes,args,side),expected,source+" "+side);
    }
  }
}));

test("counted equality preserves every live implicit register across six-lane programs",{skip:!linux},()=>temp(dir=>{
  const run=nativeCaller(dir),texts=["","a","b","\u0000\ud800\uffff"],cases=[
    ["fn f(x:int,a:text,b:text,y:int)->int=a==b?x:y;",
      texts.flatMap(a=>texts.map(b=>({a,b,x:signedMin,y:signedMax})))],
    ["fn f(a:text,x:int,b:text,y:int)->int=a!=b?x:y;",
      texts.flatMap(a=>texts.map(b=>({a,b,x:signedMin,y:signedMax})))],
    ["fn f(a:text,b:text,c:text)->int=(a==b?1:0)+(b==c?2:0)+(c==a?4:0);",
      texts.flatMap(a=>texts.flatMap(b=>texts.map(c=>({a,b,c}))))],
    ["fn f(a:text,b:text,i:int)->int=(a==b?7:11)+text_at(a,i)+text_at(b,i);",
      texts.flatMap(a=>texts.flatMap(b=>edges.map(i=>({a,b,i}))))],
    ["fn f(a:ints,b:ints,i:int)->int=a==b?ints_get(a,i,19):ints_get(b,i,23);",
      edges.flatMap(i=>[[],[signedMin,signedMax]].flatMap(a=>[[],[signedMin,signedMax],[signedMax,signedMin]].map(b=>({a,b,i}))))],
    ["fn f(a:text,b:text)->int=g(a,b)?1:0; fn g(a:text,b:text)->bool=a==b;",
      texts.flatMap(a=>texts.map(b=>({a,b})))],
    ["fn f(a:text,b:text)->int=record(value:a)==record(value:b)?1:0;",
      texts.flatMap(a=>texts.map(b=>({a,b})))],
    ["fn f(a:text,b:text,c:bool)->int=(c?a:b)==b?1:0;",
      texts.flatMap(a=>texts.flatMap(b=>[true,false].map(c=>({a,b,c}))))]
  ];
  for(const [source,samples] of cases){
    const p=compileNative(source),bytes=candidate(dir,source),proof=verifyNativeRegionMachine(p,"f",bytes);
    assert.equal(proof.status,"verified",source);
    for(const args of samples)assert.equal(run(p,bytes,args),runNativeProgram(p,"f",args),source);
  }
}));

test("region equality rejects altered counts, branch geometry, widths, direction and result normalization",{skip:!linux},()=>temp(dir=>{
  const source="fn f(a:text,b:text)->int=a==b?1:0;",p=compileNative(source),bytes=candidate(dir,source),
    branch=bytes.indexOf(Buffer.from([0x4c,0x39,0xd0,0x75])),repeat=bytes.indexOf(Buffer.from([0xfc,0xf3,0x66,0xa7]));
  assert.ok(branch>=0&&repeat>branch);const end=repeat+4;
  assert.equal(verifyNativeRegionMachine(p,"f",bytes).status,"verified");
  const mutations=[[branch+3,0x74],[branch+4,bytes[branch+4]+1],[branch+4,bytes[branch+4]-1],
    [branch+7,0xd1],[repeat,0xfd],[repeat+1,0xf2],[repeat+2,0x48],[repeat+3,0xa5],
    [end+1,0x95],[end+4,0xbe]];
  for(const [at,value] of mutations){
    const bad=Buffer.from(bytes);bad[at]=value;
    assert.throws(()=>verifyNativeRegionMachine(p,"f",bad),undefined,`mutation at ${at}`);
  }
  const integers="fn f(a:ints,b:ints)->int=a==b?1:0;";
  assert.throws(()=>verifyNativeRegionMachine(compileNative(integers),"f",bytes),/region pairs/);
  assert.throws(()=>verifyNativeRegionMachine(compileNative(source.replace("a==b","a!=b")),"f",bytes));
  assert.equal(verifyNativeRegionMachine(compileNative(source.replace("a==b","b==a")),"f",bytes).status,"verified");
  for(let length=branch;length<end+6;length++)assert.throws(()=>verifyNativeRegionMachine(p,"f",bytes.subarray(0,length)));
}));

test("equality decoder invalidates implicit registers until explicitly reloaded",{skip:!linux},()=>temp(dir=>{
  const source="fn f(a:text,b:text)->int=a==b?1:0;",p=compileNative(source),bytes=candidate(dir,source),
    receipt=verifyNativeRegionMachine(p,"f",bytes),end=bytes.indexOf(Buffer.from([0xfc,0xf3,0x66,0xa7]))+10,
    frame=receipt.evidence.stackBytes;
  assert.ok(end>10&&frame>0&&frame<128);
  for(const modrm of [0xc8,0xf0,0xf8]){
    const bad=Buffer.concat([bytes.subarray(0,end),Buffer.from([0x48,0x89,modrm,0x48,0x83,0xc4,frame,0xc3])]);
    assert.throws(()=>verifyNativeRegionMachine(p,"f",bad),/uninitialized or nonvolatile register/);
  }
}));

test("region equality matches deterministic randomized UTF-16 and full-width integers",{skip:!linux},()=>temp(dir=>{
  const run=nativeCaller(dir);let seed=0x834f219bn;
  function random(){seed=BigInt.asUintN(64,seed*6364136223846793005n+1442695040888963407n);return seed;}
  for(const type of ["text","ints"]){
    const source=`fn f(a:${type},b:${type})->int=a==b?1:0;`,p=compileNative(source),bytes=candidate(dir,source);
    assert.equal(verifyNativeRegionMachine(p,"f",bytes).status,"verified");
    for(let trial=0;trial<96;trial++){
      const count=Number(random()%80n),raw=Array.from({length:count},()=>type==="text"?Number(random()&65535n):BigInt.asIntN(64,random())),other=raw.slice();
      if(trial%3===1&&count)other[Number(random()%BigInt(count))]=type==="text"?Number(random()&65535n):BigInt.asIntN(64,random());
      if(trial%3===2)other.push(type==="text"?0:0n);
      const a=type==="text"?String.fromCharCode(...raw):raw,b=type==="text"?String.fromCharCode(...other):other,args={a,b};
      assert.equal(run(p,bytes,args,trial%2?"l":"r"),runNativeProgram(p,"f",args),`${type} trial ${trial}`);
    }
  }
}));

test("counted equality handles long stack displacements and retained observation values",{skip:!linux},()=>temp(dir=>{
  const run=nativeCaller(dir),count=32,bindings=Array.from({length:count},(_,i)=>`v${i}=text_at(a,${i})`).join(","),
    sum=Array.from({length:count},(_,i)=>`v${i}`).join("+"),
    source=`fn f(a:text,b:text,c:text)->int=let ${bindings},same=a==b in (same?7:11)+${sum}+text_at(c,0);`,
    p=compileNative(source),bytes=candidate(dir,source),proof=verifyNativeRegionMachine(p,"f",bytes);
  assert.equal(proof.status,"verified");assert.ok(proof.evidence.stackBytes>128,"exercise disp32 stack reloads");
  assert.equal(proof.evidence.semanticRefutation.method,"exact-integer-commutative-congruence-v1");
  const unified=withNativeSourceCompiler("compiler-region",undefined,compile=>compile(source,0));
  assert.deepEqual(unified,bytes,"installed UTF-8 compiler and dedicated region compiler agree");
  const values=["","\u0000\ud800\uffff",Array.from({length:65},(_,i)=>String.fromCharCode(i*997)).join("")];
  for(const a of values)for(const b of values){const args={a,b,c:"x"};assert.equal(run(p,bytes,args),runNativeProgram(p,"f",args));}
}));

import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync,writeFileSync,mkdtempSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {execFileSync,spawnSync} from "node:child_process";
import {compileNative,nativeArguments} from "../src/native-language.mjs";
import {prepareNativeMultiGraph} from "../src/native-owned-graph.mjs";
import {prepareNativeDenseGraph,prepareNativeFanoutGraph} from "../src/native-dense-fusion.mjs";
import {compileNativeRecordBuffer} from "../src/native-record-buffer.mjs";

import {machineControlStorage,machineParallelMoves} from "../src/native-machine-storage.mjs";

const harness=`
#define _GNU_SOURCE
#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <sys/mman.h>
#include <sys/stat.h>
typedef struct { uint64_t value,status; } result;
typedef result (*entry)(void*,uint64_t,const uint64_t*);
static void get(void *p,size_t n,FILE *f){if(fread(p,1,n,f)!=n)exit(10);}
int main(int argc,char **argv){
 if(argc!=3)return 11;
 FILE *code=fopen(argv[1],"rb"),*cases=fopen(argv[2],"rb");if(!code||!cases)return 12;
 struct stat st;if(fstat(fileno(code),&st)||!st.st_size)return 13;
 size_t n=st.st_size;uint8_t *machine=mmap(NULL,n,PROT_READ|PROT_WRITE,MAP_PRIVATE|MAP_ANONYMOUS,-1,0);
 if(machine==MAP_FAILED)return 14;get(machine,n,code);fclose(code);
 if(mprotect(machine,n,PROT_READ|PROT_EXEC))return 15;
 uint32_t count;get(&count,4,cases);
 for(uint32_t i=0;i<count;i++){
  uint32_t off,size,argsCount;uint64_t span,expected,status;
  get(&off,4,cases);get(&size,4,cases);get(&argsCount,4,cases);
  get(&span,8,cases);get(&expected,8,cases);get(&status,8,cases);
  if(off>=n||argsCount>32||span>size)return 16;
  uint64_t args[32];get(args,8*argsCount,cases);
  uint8_t *region=malloc(size+32),*want=malloc(size);
  if(!region||!want)return 17;memset(region,0x5a,size+32);
  get(region+16,size,cases);get(want,size,cases);
  result actual=((entry)(machine+off))(region+16,span,args);
  if(actual.value!=expected||actual.status!=status||memcmp(region+16,want,size)){
   fprintf(stderr,"case %u: result %llu/%llu expected %llu/%llu, memory %d\\n",i,(unsigned long long)actual.value,(unsigned long long)actual.status,(unsigned long long)expected,(unsigned long long)status,memcmp(region+16,want,size));return 18;
  }
  for(unsigned j=0;j<16;j++)if(region[j]!=0x5a||region[size+16+j]!=0x5a)return 19;
  free(region);free(want);
 }
 fclose(cases);munmap(machine,n);printf("%u cases\\n",count);return 0;
}
`;
function u32(n){const b=Buffer.alloc(4);b.writeUInt32LE(n);return b;}
function u64(n){const b=Buffer.alloc(8);b.writeBigUInt64LE(BigInt.asUintN(64,BigInt(n)));return b;}
function compileCases(program,options){
  const wasm=compileNativeRecordBuffer(program,options),
    machine=compileNativeRecordBuffer(program,{...options,target:"x86_64-sysv"}),
    baseline=compileNativeRecordBuffer(program,{...options,target:"x86_64-sysv",registerAllocation:false});
  assert.equal(machine.schema,"gs-code/native-record-machine-v1");
  assert.deepEqual(machine.addressEvidence,wasm.addressEvidence);
  assert.deepEqual(machine.bytes,compileNativeRecordBuffer(program,{...options,target:"x86_64-sysv"}).bytes);
  const memory=new WebAssembly.Memory({initial:1}),
    run=new WebAssembly.Instance(new WebAssembly.Module(wasm.bytes),{env:{memory}}).exports;
  const cap=128,size=cap*wasm.recordBytes,region=new Uint8Array(memory.buffer,0,size);
  const records=[],baselineRecords=[];
  function check(name,args,{span=size,trap=false}={}){
    const before=Buffer.from(region);
    let expected=0n,status=0n;
    if(trap)status=1n;
    else expected=BigInt(run[name](...args));
    const row=Buffer.concat([u32(size),u32(args.length),
      u64(span),u64(expected),u64(status),...args.map(u64),before,Buffer.from(region)]);
    records.push(Buffer.concat([u32(machine.entrypoints[name]),row]));
    baselineRecords.push(Buffer.concat([u32(baseline.entrypoints[name]),row]));
    return expected;
  }
  return {machine,baseline,baselineRecords,memory,cap,region,check,records};
}
function execute(dir,name,c){
  const bin=join(dir,name+".bin"),cases=join(dir,name+".cases");
  writeFileSync(bin,c.machine.bytes);
  writeFileSync(cases,Buffer.concat([u32(c.records.length),...c.records]));
  assert.match(execFileSync(join(dir,"check"),[bin,cases],{encoding:"utf8"}),new RegExp("^"+c.records.length+" cases"));
}
const canRun=process.platform==="linux"&&process.arch==="x64"&&spawnSync("gcc",["--version"]).status===0;
test("direct x86-64 record kernels execute the same GS transitions without a WASM engine",{
  skip:!canRun
},t=>{
  const dir=mkdtempSync(join(tmpdir(),"gs-record-machine-"));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  writeFileSync(join(dir,"check.c"),harness);
  execFileSync("gcc",["-O2",join(dir,"check.c"),"-o",join(dir,"check")]);
  const p=compileNative(readFileSync(new URL("../src/selfhost/storage-tree.gs",import.meta.url),"utf8"));
  for(const width of [4,8])for(const bySize of [false,true]){
    const kind=width===4?"u32":"exact64",
      fields=[0,width,2*width].map(base=>({base,stride:width,offset:0,kind}))
        .concat([0,4].map(offset=>({base:3*width,stride:8,offset,kind:"u32"})),[{base:3*width+8,stride:1,offset:0,kind:"u8"}]);
    const entries=["avl_find","avl_insert","avl_remove","avl_resize","avl_rekey","avl_take","avl_region"],
      maximum=width===4?4294967295:Number.MAX_SAFE_INTEGER,
      domains={root:[0,1000000],id:[0,1000000],limit:[0,65],need:[0,maximum],offset:[0,maximum],length:[0,maximum],start:[0,1000000],count:[0,1000000]};
    const entryDomains=Object.fromEntries(entries.map(name=>[name,Object.fromEntries(p.functions.find(f=>f.name===name)
      .parameters.filter(p=>p.type==="int").map(p=>[p.name,domains[p.name]]))]));
    const c=compileCases(p,{fields,entries,minimumRecords:66,entryDomains,wordABI:true}),
      {cap,memory,check}=c,Coord=width===4?Uint32Array:Float64Array;
    const o=new Coord(memory.buffer,0,cap),l=new Coord(memory.buffer,width*cap,cap),
      m=new Coord(memory.buffer,2*width*cap,cap),links=new Uint32Array(memory.buffer,3*width*cap,2*cap),
      heights=new Uint8Array(memory.buffer,(3*width+8)*cap,cap);
    let root=0,seed=0x57c18da1;
    const rnd=n=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return (seed>>>8)%n;};
    const live=new Set(),prefix=width===4?2**31:2**45;
    const limit=()=>BigInt(heights[root]+1),flag=bySize?1:0;
    for(let i=0;i<100;i++){
      const id=66+rnd(cap-66-16),offset=prefix+id*128+rnd(16),length=1+rnd(90);
      if(!live.has(id)){
        o[id]=offset;l[id]=m[id]=length;heights[id]=1;links[2*id]=links[2*id+1]=0;
        check("avl_insert",[cap,BigInt(root),BigInt(id),flag,limit()]);live.add(id);
      }else if(i%3===0){
        check("avl_remove",[cap,BigInt(root),BigInt(id),flag,limit()]);live.delete(id);
      }else if(bySize)check("avl_rekey",[cap,BigInt(root),BigInt(id),BigInt(offset),BigInt(length),flag,limit()]);
      else check("avl_resize",[cap,BigInt(root),BigInt(id),BigInt(offset),BigInt(length),limit()]);
      root=links[3];
      const sig=c.machine.wordSignatures.avl_find;
      const args=[root,50,Number(limit())].map((v,j)=>sig.parameters[j]==="i64"?BigInt(v):v);
      check("avl_find$word",[cap,...args]);
    }
    const start=cap-16,ids=[...live];
    for(let i=0;i<16;i++){
      const row=start+i;
      heights[row]=i%2?2:1;l[row]=1+rnd(90);
      if(i%2){const id=ids[rnd(ids.length)];links[2*row]=id;o[row]=prefix+id*128+rnd(16);}
    }
    check("avl_region",[cap,BigInt(root),BigInt(start),16n,flag]);root=links[3];
    check("avl_region",[cap,BigInt(root),BigInt(start),17n,flag]);
    check("avl_take",[cap,BigInt(root),1n,flag,limit()]);root=links[3];
    if(l[2]===1)live.delete(links[5]);
    for(const id of live){check("avl_remove",[cap,BigInt(root),BigInt(id),flag,limit()]);root=links[3];}
    assert.equal(root,0);
    // The native region span is exact, not rounded up to a WASM page.
    check("avl_find",[cap,0n,1n,1n],{span:c.region.length-1,trap:true});
    check("avl_find",[cap,0n,1n,66n],{trap:true});
    execute(dir,"tree-"+width+"-"+flag,c);
    execute(dir,"stack-"+width+"-"+flag,{machine:c.baseline,records:c.baselineRecords});
    assert.ok(c.machine.machine.registerSlots>0);
    assert.ok(c.machine.machine.registerCalls>0);
    assert.ok(c.machine.machine.stackReads+c.machine.machine.stackWrites<
      (c.baseline.machine.stackReads+c.baseline.machine.stackWrites)/2);
    assert.ok(c.machine.machine.stackBytes<c.baseline.machine.stackBytes);
    assert.ok(c.machine.bytes.length<c.baseline.bytes.length);
  }
  const scalar=compileNative("fn read(s:ints,i:int)->int=ints_get(s,2*i,99); fn sum(a:int,b:int)->int=a+b; fn write(s:ints,i:int,v:int)->ints=ints_set(s,2*i+1,v);");
  const c=compileCases(scalar,{fields:[{base:0,stride:4,offset:0,kind:"u32"},{base:4,stride:1,offset:0,kind:"u8"}]});
  new Uint32Array(c.memory.buffer,0,c.cap)[0]=4294967295;
  for(const i of [-1n,0n,1n,127n,128n,9007199254740991n])c.check("read",[c.cap,i]);
  c.check("sum",[c.cap,-9007199254740991n,9007199254740991n]);
  c.check("sum",[c.cap,4294967295n,4294967295n]);
  c.check("write",[c.cap,1n,255n]);c.check("write",[c.cap,1n,256n],{trap:true});
  c.check("read",[c.cap,0n],{span:0,trap:true});
  // Signed records use integer words, not unsigned binary64 conversion.
  const signed=compileNative("fn read(s:ints,i:int)->int=ints_get(s,i,-99); fn bump(s:ints,i:int,k:int)->ints=ints_set(s,0,ints_get(s,0,0)+k); fn run(s:ints,n:int,k:int)->ints=iterate(bump,n,s,k);");
  for(const kind of ["s32","safe64"]){
    const bytes=kind==="s32"?4:8,
      x=compileCases(signed,{fields:[{base:0,stride:bytes,offset:0,kind}]});
    const words=kind==="s32"?new Int32Array(x.memory.buffer,0,x.cap):new BigInt64Array(x.memory.buffer,0,x.cap),
      min=kind==="s32"?-2147483648n:-9007199254740991n,max=-min-(kind==="s32"?1n:0n);
    const set=v=>words[0]=kind==="s32"?Number(v):v;
    set(min);x.check("read",[x.cap,0n]);x.check("read",[x.cap,-1n]);
    x.check("run",[x.cap,4n,1n]);set(max);x.check("run",[x.cap,1n,1n],{trap:true});
    set(min);x.check("run",[x.cap,1n,-1n],{trap:true});
    set(-40n);x.check("run",[x.cap,5n,-2n]);x.check("read",[x.cap,0n]);
    execute(dir,kind,x);
    execute(dir,kind+"-stack",{machine:x.baseline,records:x.baselineRecords});
  }
  // A private transformed collection can feed independent scalar
  // consumers without returning any collection through the host.
  const demands=compileNative([
    "fn change(s:ints,i:int,k:int)->ints=ints_set(s,0,ints_get(s,0,0)+k);",
    "fn stage(s:ints,n:int,k:int)->ints=iterate(change,n,s,k);",
    "fn report(s:ints,n:int,k:int)->int=ints_get(stage(s,n,k),0,0)+ints_get(stage(s,n,k),1,0);",
    "fn positive(a:ints,count:int,delta:int)->bool=ints_get(stage(a,count,delta),0,0)>0;"
  ].join("\n"));
  for(const kind of ["s32","safe64"]){
    const fields=[{base:0,stride:kind==="s32"?4:8,offset:0,kind}],
      options={fields,entries:["report","positive"],entryDomains:{
        report:{n:[0,100],k:[-100,100]},positive:{count:[0,100],delta:[-100,100]}
      },wordABI:true};
    for(const mode of [true,"parts"]){
      const x=compileCases(demands,{...options,ownedScalarEntries:mode}),
        words=kind==="s32"?new Int32Array(x.memory.buffer,0,x.cap):new BigInt64Array(x.memory.buffer,0,x.cap);
      words[0]=kind==="s32"?-20:-20n;words[1]=kind==="s32"?7:7n;
      if(mode==="parts"){
        x.check("report$prepare",[x.cap,8n,3n]);
        assert.equal(x.check("report$consume",[x.cap,8n,3n]),11n);
        assert.equal(x.check("positive$consume",[x.cap,8n,3n]),1n);
      }else{
        assert.equal(x.check("report",[x.cap,8n,3n]),11n);
        words[0]=kind==="s32"?-20:-20n;
        assert.equal(x.check("positive",[x.cap,8n,3n]),1n);
      }
      execute(dir,kind+"-demand-"+mode,x);
      execute(dir,kind+"-demand-stack-"+mode,{machine:x.baseline,records:x.baselineRecords});
    }
  }
  // A shared allocation can contain several exact logical regions.
  // Both direct machine projections must respect each relocated span.
  const relocated=compileNative([
    "fn step(s:ints,i:int,k:int)->ints=ints_set(s,i,ints_get(s,i,0)+k);",
    "fn stage(s:ints,n:int,k:int)->ints=iterate(step,n,s,k);",
    "fn report(s:ints,n:int,k:int)->int=ints_get(stage(s,n,k),0,0)+ints_get(stage(s,n,k),1,0);",
    "fn read(s:ints,i:int)->int=ints_get(s,i,-77);"
  ].join("\n"));
  for(const kind of ["s32","safe64"]){
    const width=kind==="s32"?4:8,options={fields:[{base:0,stride:width,offset:0,kind}],
      entries:["stage","report"],entryDomains:{stage:{n:[0,100],k:[-100,100]},report:{n:[0,100],k:[-100,100]}},
      ownedScalarEntries:"consume",relocatable:true,wordABI:true};
    const x=compileCases(relocated,options),view=kind==="s32"?new Int32Array(x.memory.buffer,0,x.cap):
      new BigInt64Array(x.memory.buffer,0,x.cap);
    const word=v=>kind==="s32"?v:BigInt(v);
    view.fill(word(-100));view.set([word(10),word(20)],16);view.set([word(30),word(40)],48);
    x.check("stage",[8,16*width,2n,3n]);
    assert.equal(x.check("report",[8,16*width,2n,3n]),36n);
    assert.equal(x.check("report",[8,48*width,2n,3n]),70n);
    x.check("stage",[8,48*width,2n,-5n]);
    assert.equal(x.check("report",[8,48*width,2n,-5n]),60n);
    assert.equal(x.check("report",[8,16*width,2n,3n]),36n);
    assert.equal(view[15],word(-100));assert.equal(view[24],word(-100));
    x.check("stage",[8,127*width,2n,3n],{trap:true});
    x.check("stage",[8,0xfffffffc,2n,3n],{trap:true});
    x.check("stage",[8,16*width,2n,3n],{span:23*width,trap:true});
    execute(dir,kind+"-relocated",x);
    execute(dir,kind+"-relocated-stack",{machine:x.baseline,records:x.baselineRecords});
  }
  const joined=compileNative([
    "fn step(s:ints,i:int,t:ints,u:ints)->ints=ints_set(s,i,ints_get(s,i,0)+ints_get(t,i,0)-ints_get(u,i,0));",
    "fn mix(s:ints,n:int,t:ints,u:ints)->ints=iterate(step,n,s,t,u);",
    "fn read(a:ints,b:ints,i:int)->int=ints_get(a,i,100)+ints_get(b,i,200)+ints_len(a)-ints_len(b);"
  ].join("\n"));
  for(const kind of ["s32","safe64"]){
    const width=kind==="s32"?4:8,x=compileCases(joined,{fields:[{base:0,stride:width,offset:0,kind}],
      entries:["mix","read"],entryDomains:{mix:{n:[0,16]},read:{i:[-1,16]}},
      relocatable:true,multiRegion:true,wordABI:true});
    const view=kind==="s32"?new Int32Array(x.memory.buffer,0,x.cap):new BigInt64Array(x.memory.buffer,0,x.cap),
      word=v=>kind==="s32"?v:BigInt(v);
    view.fill(word(-99));view.set([1,2,3,4].map(word),0);
    view.set([10,20].map(word),8);view.set([5,7,9].map(word),16);
    x.check("mix",[4,0,2,8*width,3,16*width,4n]);
    assert.deepEqual([...view.slice(0,4)],[6,15,-6,4].map(word));
    assert.equal(x.check("read",[4,0,2,8*width,3n]),206n);
    assert.equal(x.check("read",[4,0,2,0,0n]),14n);
    x.check("mix",[4,0,2,8*width,2,8*width,4n]);
    x.check("mix",[4,0,2,width,3,16*width,4n],{trap:true});
    x.check("mix",[4,0,2,8*width,3,127*width,4n],{trap:true});
    x.check("mix",[4,0,2,8*width,3,16*width,4n],{span:18*width,trap:true});
    execute(dir,kind+"-multi-region",x);
    execute(dir,kind+"-multi-region-stack",{machine:x.baseline,records:x.baselineRecords});
  }
  // The dense graph emits ordinary typed GS. Verify that the same
  // fused and fresh-destination kernels execute directly on x86-64.
  const pipeline=compileNative([
    "fn map_step(x:int,i:int,t:ints)->int=x+ints_get(t,i-1,3);",
    "fn mapped(s:ints,t:ints)->ints=map_ints(map_step,s,t);",
    "fn next(s:ints,i:int,t:ints,k:int)->ints=ints_set(s,i,ints_get(s,i,0)+ints_get(t,i+1,5)+k);",
    "fn advance(s:ints,t:ints,n:int,k:int)->ints=iterate(next,n,s,t,k);",
    "fn finish(s:ints,t:ints,n:int,k:int)->ints=advance(mapped(s,t),t,n,k);"
  ].join("\n"));
  const entry=pipeline.functions.find(f=>f.name==="finish"),
    source=Array.from({length:32},(_,i)=>BigInt(i-7)),capture=Array.from({length:19},(_,i)=>BigInt(i%7-3)),
    env=nativeArguments(entry,{s:source,t:capture,n:32,k:4}),
    graph=prepareNativeMultiGraph(pipeline,[{fn:entry,env}],{snapshot:input=>({input}),admitScalar:()=>true,allowPointwise:true}),
    fused=prepareNativeDenseGraph(graph),node=fused.demands[0].node,
    expected=source.map((v,i)=>v+(capture[i-1]??3n)+(capture[i+1]??5n)+4n);
  assert.equal(fused.denseFusion.fusedStages,1);
  assert.equal(node.deps.length,2);
  for(const kind of ["s32","safe64"]){
    const width=kind==="s32"?4:8,entries=[node.fn.name,node.freshFn.name],
      entryDomains=Object.fromEntries([node.fn,node.freshFn].map(f=>[f.name,
        Object.fromEntries(f.parameters.filter(p=>p.type==="int").map((p,i)=>[p.name,[node.args[i],node.args[i]]]))])),
      x=compileCases(fused.executable,{fields:[{base:0,stride:width,offset:0,kind}],
        entries,entryDomains,relocatable:true,multiRegion:true,wordABI:true}),
      view=kind==="s32"?new Int32Array(x.memory.buffer,0,x.cap):new BigInt64Array(x.memory.buffer,0,x.cap),
      word=v=>kind==="s32"?Number(v):BigInt(v);
    view.fill(word(-99));view.set(source.map(word),0);view.set(capture.map(word),32);
    x.check(node.freshFn.name,[32,64*width,32,0,19,32*width,...node.args]);
    assert.deepEqual([...view.slice(64,96)],expected.map(word));
    assert.deepEqual([...view.slice(0,32)],source.map(word));
    assert.deepEqual([...view.slice(32,51)],capture.map(word));
    x.check(node.fn.name,[32,0,19,32*width,...node.args]);
    assert.deepEqual([...view.slice(0,32)],expected.map(word));
    x.check(node.freshFn.name,[32,0,32,0,19,32*width,...node.args],{trap:true});
    execute(dir,kind+"-dense-fused",x);
    execute(dir,kind+"-dense-fused-stack",{machine:x.baseline,records:x.baselineRecords});
  }
  // Execute the actual tiled multi-output projection on the processor.
  // The tile count is independent of the full source length and pitch.
  const fanoutSource=compileNative([
    "fn add(s:ints,i:int,k:int)->ints=ints_set(s,i,ints_get(s,i,0)+k);",
    "fn prep(s:ints,n:int,k:int)->ints=iterate(add,n,s,k);",
    "fn mix(s:ints,i:int,t:ints,k:int)->ints=ints_set(s,i,ints_get(s,i,0)+ints_get(t,i,0)+k);",
    "fn join(s:ints,t:ints,n:int,k:int)->ints=iterate(mix,n,s,t,k);",
    "fn branch(s:ints,n:int,k:int)->ints=join(prep(s,n,3),prep(s,n,3),n,k);"
  ].join("\n"));
  const branch=fanoutSource.functions.find(f=>f.name==="branch"),witness={input:Array(2048).fill(0n)},
    fg=prepareNativeMultiGraph(fanoutSource,[4,5].map(k=>({fn:branch,
      env:nativeArguments(branch,{s:witness.input,n:2048,k})})),
      {snapshot:()=>witness,admitScalar:()=>true,allowPointwise:true}),
    fanout=prepareNativeFanoutGraph(fg),name=fanout.fn.name;
  assert.equal(fanout.sharedVersions,1);assert.equal(fanout.scalarCaptureEdges,2);
  assert.equal(fanout.inputs.length,1);
  for(const kind of ["s32","safe64"]){
    const width=kind==="s32"?4:8,args=[27n,5n,8n,32n,...fanout.args],
      domains=Object.fromEntries(fanout.fn.parameters.filter(p=>p.type==="int").map((p,i)=>
        [p.name,i===0?[0,32]:i===1?[1,8]:[args[i],args[i]]])),
      x=compileCases(fanout.executable,{fields:[{base:0,stride:width,offset:0,kind}],
        entries:[name],entryDomains:{[name]:domains},relocatable:true,multiRegion:true,wordABI:true}),
      view=kind==="s32"?new Int32Array(x.memory.buffer,0,x.cap):new BigInt64Array(x.memory.buffer,0,x.cap),
      word=v=>kind==="s32"?Number(v):BigInt(v),input=Array.from({length:32},(_,i)=>word(i-15));
    view.fill(word(-99));view.set(input,0);
    x.check(name,[16,64*width,32,0,...args]);

    assert.ok(x.machine.optimization.sharedScalarReads>0);
    for(let lane=0;lane<2;lane++){
      assert.deepEqual([...view.slice(64+lane*8,69+lane*8)],
        input.slice(27).map(v=>word(2n*BigInt(v)+BigInt(10+lane))));
      assert.deepEqual([...view.slice(69+lane*8,72+lane*8)],Array(3).fill(word(-99)));
    }
    assert.deepEqual([...view.slice(0,32)],input);
    x.check(name,[16,0,32,0,...args],{trap:true});
    x.check(name,[16,64*width,32,0,...args],{span:79*width,trap:true});
    execute(dir,kind+"-fanout",x);
    execute(dir,kind+"-fanout-stack",{machine:x.baseline,records:x.baselineRecords});
  }
  // Ordered scalar consumers carry their state across output tiles in
  // the same record region. Exercise both machine register strategies.
  const mixedSource=compileNative([
    "fn inc(x:int,i:int,k:int)->int=x+k;",
    "fn stage(s:ints,k:int)->ints=map_ints(inc,s,k);",
    "fn alternate(a:int,v:int,i:int)->int=v-a;",
    "fn weighted(a:int,v:int,i:int,w:ints)->int=a+v+ints_get(w,i,0);",
    "fn ordered(s:ints)->int=fold(alternate,stage(s,3),19);",
    "fn dot(s:ints)->int=fold(weighted,stage(s,3),7,stage(s,5));",
    "fn output(s:ints)->ints=stage(s,3);"
  ].join("\n")),mw={input:Array(2048).fill(0n)},
    mg=prepareNativeMultiGraph(mixedSource,["output","ordered","dot"].map(name=>{
      const fn=mixedSource.functions.find(f=>f.name===name);
      return {fn,env:nativeArguments(fn,{s:mw.input})};
    }),{snapshot:()=>mw,admitScalar:()=>true,allowPointwise:true}),
    mixed=prepareNativeFanoutGraph(mg);
  assert.equal(mixed.outputs.length,1);assert.equal(mixed.slots.length,2);
  assert.equal(mixed.scalarCaptureEdges,1);
  for(const kind of ["s32","safe64"]){
    const width=kind==="s32"?4:8,args=[0n,8n,8n,29n,...mixed.args],name=mixed.fn.name,
      domains=Object.fromEntries(mixed.fn.parameters.filter(p=>p.type==="int").map((p,i)=>
        [p.name,i===0?[0,29]:i===1?[1,8]:[args[i],args[i]]])),
      x=compileCases(mixed.executable,{fields:[{base:0,stride:width,offset:0,kind}],
        entries:[name],entryDomains:{[name]:domains},relocatable:true,multiRegion:true,wordABI:true}),
      view=kind==="s32"?new Int32Array(x.memory.buffer,0,x.cap):new BigInt64Array(x.memory.buffer,0,x.cap),
      word=v=>kind==="s32"?Number(v):BigInt(v),input=Array.from({length:29},(_,i)=>BigInt(i-14));
    view.fill(word(-99));view.set(input.map(word),0);
    const seeds=mixed.slots.map(s=>s.seed);view.set(seeds.map(word),72);
    let ordered=19n,dot=7n;
    for(let start=0;start<29;start+=8){
      const count=Math.min(8,29-start);
      x.check(name,[10,64*width,29,0,BigInt(start),BigInt(count),...args.slice(2)]);
      for(let i=start;i<start+count;i++){ordered=input[i]+3n-ordered;dot+=input[i]+3n+input[i]+5n;}
      assert.deepEqual([...view.slice(64,64+count)],input.slice(start,start+count).map(v=>word(v+3n)));
      assert.deepEqual([...view.slice(72,74)],[ordered,dot].map(word));
    }
    assert.deepEqual([...view.slice(0,29)],input.map(word));
    assert.equal(view[74],word(-99));assert.ok(x.machine.optimization.sharedScalarReads>0);
    x.check(name,[10,0,29,0,...args],{trap:true});
    x.check(name,[10,64*width,29,0,...args],{span:73*width,trap:true});
    execute(dir,kind+"-mixed-stream",x);
    execute(dir,kind+"-mixed-stream-stack",{machine:x.baseline,records:x.baselineRecords});
  }
  execute(dir,"scalar",c);
  execute(dir,"scalar-stack",{machine:c.baseline,records:c.baselineRecords});
});


test("control-flow storage joins, loops and call clobbers preserve every live value",()=>{
  // Two alternative definitions of slot 3 meet before a call. Slots 0
  // and 3 survive the call and the loop backedge. Slot 4 is a dead write.
  const actions=[
    {writes:[0,1,2,3]},
    {reads:[0],successors:[2,4]},
    {reads:[1],writes:[3]},
    {successors:[5]},
    {reads:[2],writes:[3]},
    {reads:[3],call:true},
    {reads:[0,3],writes:[4],successors:[7,9]},
    {reads:[1,2],writes:[0]},
    {successors:[1]},
    {reads:[3]}
  ];
  const a=machineControlStorage(actions,5,{volatile:[8,9],preserved:[12,13]});
  assert.equal(a.deadWrites[6],a.bit(4));
  assert.equal(a.locations[4],undefined);
  for(const n of [0,3]){
    assert.ok(a.liveOut[5]&a.bit(n));
    assert.ok(a.locations[n].slot!==undefined||[12,13].includes(a.locations[n].register));
  }
  assert.notDeepEqual(a.locations[0],a.locations[3]);
  // All loop-carried values are live at the fixed point, including
  // those read on different branches.
  assert.equal(a.liveIn[1]&15n,7n);
  const registers=new Map([[0,100],[1,11],[2,22],[8,88],[9,99],[10,10]]);
  const mem=[123,456];
  const moves=[{dst:1,src:{register:8}},{dst:8,src:{register:9}},
    {dst:9,src:{register:1}},{dst:2,src:{slot:0}},{dst:10,src:{register:2}}];
  const cycles=machineParallelMoves(moves,0,(dst,src)=>registers.set(dst,src.register===undefined?mem[src.slot]:registers.get(src.register)));
  assert.equal(cycles,1);
  assert.deepEqual([1,8,9,2,10].map(r=>registers.get(r)),[88,99,11,123,22]);
});

test("typed record sequences lower directly to native numeric and Boolean reductions",{skip:!canRun},async t=>{
  const {runNativeProgram}=await import("../src/native-language.mjs");
  const dir=mkdtempSync(join(tmpdir(),"gs-typed-record-machine-"));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  writeFileSync(join(dir,"check.c"),harness);
  execFileSync("gcc",["-O2",join(dir,"check.c"),"-o",join(dir,"check")]);
  const p=compileNative([
    "fn len(xs:seq(record(info:record(n:int),ok:bool)))=seq_len(xs);",
    'fn at(xs:seq(record(info:record(n:int),ok:bool)),i:int)=field(field(seq_get(xs,i,record(info:record(n:99),ok:false)),"info"),"n");',
    'fn ok(xs:seq(record(info:record(n:int),ok:bool)),i:int)=field(seq_get(xs,i,record(info:record(n:99),ok:false)),"ok");',
    "fn total(xs:seq(record(info:record(n:int),ok:bool)))=sum(xs,fn(v)=>v.ok?v.info.n:0);",
    "fn allok(xs:seq(record(info:record(n:int),ok:bool)))=all(xs,fn(v)=>v.ok);",
    "fn maxval(xs:seq(record(info:record(n:int),ok:bool)))=fold(xs,0,fn(a,v)=>v.info.n>a?v.info.n:a);"
  ].join("\n"));
  const fields=[{kind:"u16",base:0,stride:4,offset:0},{kind:"u8",base:0,stride:4,offset:2}],
    entries=["len","at","ok","total","allok","maxval"];
  const c=compileCases(p,{fields,entries,entryDomains:{at:{i:[-128,128]},ok:{i:[-128,128]}}});
  assert.equal(c.machine.semanticHash,p.semanticHash);
  assert.deepEqual(c.machine.typedRecordLayout.coordinates,[{path:["info","n"],type:"int",field:0},{path:["ok"],type:"bool",field:1}]);
  const view=new DataView(c.memory.buffer);
  for(const xs of [[],[{info:{n:65535n},ok:true}],[{info:{n:3n},ok:true},{info:{n:7n},ok:false},{info:{n:19n},ok:true}],
    Array.from({length:128},(_,i)=>({info:{n:BigInt(i*511)},ok:i%3===0}))]){
    xs.forEach((v,i)=>{view.setUint16(i*4,Number(v.info.n),true);view.setUint8(i*4+2,+v.ok);});
    for(const name of entries)for(const i of ["at","ok"].includes(name)?[-1n,0n,1n,BigInt(xs.length),128n]:[null]){
      const args=i===null?{xs}:{xs,i},expected=BigInt(runNativeProgram(p,name,args));
      assert.equal(c.check(name,[xs.length,...(i===null?[]:[i])]),expected);
    }
  }
  execute(dir,"typed-records",c);
  const defaults=compileNativeRecordBuffer(p,{entries:["len","at","ok"]});
  assert.equal(defaults.fields[0].kind,"safe64");
  assert.equal(defaults.fields[1].kind,"u8");
});

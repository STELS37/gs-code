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
    "fn positive(a:ints,count:int,delta:int)->bool=ints_get(stage(a,count,delta),0,0)>0;",
    "fn difference(s:ints,n:int,k:int)->int=ints_get(stage(s,n,k),0,0)-ints_get(s,0,0);",
    "fn guarded(s:ints,n:int,k:int,b:bool)->int=b?ints_get(stage(s,n,k),0,0)-ints_get(s,0,0):ints_get(stage(s,n,k),0,0);"
  ].join("\n"));
  for(const kind of ["s32","safe64"]){
    const fields=[{base:0,stride:kind==="s32"?4:8,offset:0,kind}],
      options={fields,entries:["report","positive"],entryDomains:{
        report:{n:[0,100],k:[-100,100]},positive:{count:[0,100],delta:[-100,100]}
      },wordABI:true};
    for(const mode of [true,"parts"]){
      const x=compileCases(demands,{...options,ownedScalarEntries:mode,
        entries:[...options.entries,"difference","guarded"],entryDomains:{...options.entryDomains,difference:{n:[0,100],k:[-100,100]},guarded:{n:[0,100],k:[-100,100]}}}),
        words=kind==="s32"?new Int32Array(x.memory.buffer,0,x.cap):new BigInt64Array(x.memory.buffer,0,x.cap);
      words[0]=kind==="s32"?-20:-20n;words[1]=kind==="s32"?7:7n;
      if(mode==="parts"){
        const old=x.check("difference$capture$0",[x.cap,8n,3n]),
          inactive=x.check("guarded$capture$0",[x.cap,8n,3n,0]),
          active=x.check("guarded$capture$0",[x.cap,8n,3n,1]);
        assert.equal(old,-20n);assert.equal(inactive,0n);assert.equal(active,-20n);
        // Sorted host groups can choose any entry's identical producer.
        x.check("report$prepare",[x.cap,8n,3n]);
        assert.equal(x.check("report$consume",[x.cap,8n,3n]),11n);
        assert.equal(x.check("positive$consume",[x.cap,8n,3n]),1n);
        assert.equal(x.check("difference$consume",[x.cap,8n,3n,old]),24n);
        assert.equal(x.check("guarded$consume",[x.cap,8n,3n,0,inactive]),4n);
        assert.equal(x.check("guarded$consume",[x.cap,8n,3n,1,active]),24n);
      }else{
        assert.equal(x.check("report",[x.cap,8n,3n]),11n);
        words[0]=kind==="s32"?-20:-20n;
        assert.equal(x.check("positive",[x.cap,8n,3n]),1n);
        words[0]=kind==="s32"?-20:-20n;
        assert.equal(x.check("difference",[x.cap,8n,3n]),24n);
        words[0]=kind==="s32"?-20:-20n;
        assert.equal(x.check("guarded",[x.cap,8n,3n,0]),4n);
        words[0]=kind==="s32"?-20:-20n;
        assert.equal(x.check("guarded",[x.cap,8n,3n,1]),24n);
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
    "fn read(s:ints,i:int)->int=ints_get(s,i,-77);",
    "fn report_old(s:ints,n:int,k:int)->int=ints_get(stage(s,n,k),0,0)+ints_get(s,0,0);"
  ].join("\n"));
  for(const kind of ["s32","safe64"]){
    const width=kind==="s32"?4:8,options={fields:[{base:0,stride:width,offset:0,kind}],
      entries:["stage","report","report_old"],entryDomains:{stage:{n:[0,100],k:[-100,100]},report:{n:[0,100],k:[-100,100]},report_old:{n:[0,100],k:[-100,100]}},
      ownedScalarEntries:"consume",relocatable:true,wordABI:true};
    const x=compileCases(relocated,options),view=kind==="s32"?new Int32Array(x.memory.buffer,0,x.cap):
      new BigInt64Array(x.memory.buffer,0,x.cap);
    const word=v=>kind==="s32"?v:BigInt(v);
    view.fill(word(-100));view.set([word(10),word(20)],16);view.set([word(30),word(40)],48);
    const old=x.check("report_old$capture$0",[8,16*width,2n,3n]);
    assert.equal(old,10n);
    x.check("stage",[8,16*width,2n,3n]);
    assert.equal(x.check("report",[8,16*width,2n,3n]),36n);
    assert.equal(x.check("report_old",[8,16*width,2n,3n,old]),23n);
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

test("typed text views use UTF-16 units and fused native reductions",{skip:!canRun},async t=>{
  const {runNativeProgram}=await import("../src/native-language.mjs");
  const dir=mkdtempSync(join(tmpdir(),"gs-typed-text-machine-"));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  writeFileSync(join(dir,"check.c"),harness);
  execFileSync("gcc",["-O2",join(dir,"check.c"),"-o",join(dir,"check")]);
  const p=compileNative([
    'fn len(s:text)=text_len(s);',
    'fn at(s:text,i:int)=text_at(s,i);',
    'fn slice(s:text,a:int,b:int,i:int)=text_at(text_slice(s,a,b),i);',
    'fn concat(s:text,i:int)=text_at(text_concat(s,"XYZ"),i);',
    'fn lens(s:text,a:int,b:int)=text_len(text_slice(text_concat(s,"XYZ"),a,b));',
    'fn total(s:text)=sum(s,fn(v)=>v);',
    'fn subtotal(s:text,a:int,b:int)=sum(text_slice(s,a,b),fn(v,i)=>v+i);',
    'fn valid(s:text)=all(s,fn(v)=>0<=v<=65535);'
  ].join("\n"));
  const entries=["len","at","slice","concat","lens","total","subtotal","valid"],
    bounds=[-9007199254740991,9007199254740991],
    entryDomains=Object.fromEntries(entries.map(name=>[name,Object.fromEntries(p.functions.find(f=>f.name===name)
      .parameters.filter(p=>p.type==="int").map(p=>[p.name,bounds]))]));
  const c=compileCases(p,{entries,entryDomains}),units=new Uint16Array(c.memory.buffer);
  assert.equal(c.machine.fields[0].kind,"u16");
  assert.deepEqual(c.machine.typedRecordLayout.coordinates,[{path:[],type:"int",codeUnit:true,field:0}]);
  for(const s of ["","ABC","A😀Я\u0000","Привет мир",String.fromCharCode(0xd800,0xffff), "a".repeat(128)]){
    for(let i=0;i<s.length;i++)units[i]=s.charCodeAt(i);
    const length=BigInt(s.length);
    function compare(name,args){
      const expected=BigInt(runNativeProgram(p,name,{s,...args}));
      assert.equal(c.check(name,[s.length,...Object.values(args)]),expected,name);
    }
    for(const name of ["len","total","valid"])compare(name,{});
    for(const i of [-9007199254740991n,-1n,0n,1n,length-1n,length,length+2n,9007199254740991n]){
      compare("at",{i});compare("concat",{i});
    }
    for(const [a,b] of [[-9007199254740991n,9007199254740991n],[0n,0n],[1n,4n],[4n,1n],[length,length+3n],[-2n,2n]]){
      compare("lens",{a,b});compare("subtotal",{a,b});
      for(const i of [-1n,0n,1n,length,9007199254740991n])compare("slice",{a,b,i});
    }
  }
  execute(dir,"typed-text",c);
  // Check native frame bounds independently of interpreter/WASM.
  c.check("at",[2,1n],{span:2,trap:true});execute(dir,"typed-text-bounds",c);
});

test("packed choices check tags, compare only active payloads and reduce typed records",{skip:!canRun},async t=>{
  const {runNativeProgram}=await import("../src/native-language.mjs");
  const dir=mkdtempSync(join(tmpdir(),"gs-typed-choice-machine-"));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  writeFileSync(join(dir,"check.c"),harness);
  execFileSync("gcc",["-O2",join(dir,"check.c"),"-o",join(dir,"check")]);
  const choice="choice(error:bool,ok:record(n:int,valid:bool))",seq="seq("+choice+")",
    fallback='variant('+choice+',"error",false)',at='seq_get(xs,i,'+fallback+')',
    second='seq_get(xs,j,'+fallback+')';
  const p=compileNative([
    'fn amount(xs:'+seq+',i:int)=match('+at+',ok(v):v.n,error(e):0);',
    'fn valid(xs:'+seq+',i:int)=match('+at+',ok(v):v.valid,error(e):e);',
    'fn sumok(xs:'+seq+')=sum(xs,fn(v)=>match(v,ok(a):a.n,error(e):0));',
    'fn same(xs:'+seq+',i:int,j:int)='+at+'=='+second+';',
    'fn construct(xs:'+seq+',i:int)=is_case(variant('+choice+',"ok",record(n:i,valid:true)),"ok");'
  ].join("\n"));
  const fields=[{kind:"u8",base:0,stride:8,offset:0},{kind:"u8",base:0,stride:8,offset:1},
    {kind:"u16",base:0,stride:8,offset:2},{kind:"u8",base:0,stride:8,offset:4}],
    entries=["amount","valid","sumok","same","construct"],bounds=[-128,128],
    entryDomains={amount:{i:bounds},valid:{i:bounds},same:{i:bounds,j:bounds},construct:{i:bounds}};
  const c=compileCases(p,{fields,entries,entryDomains}),v=new DataView(c.memory.buffer);
  assert.deepEqual(c.machine.typedRecordLayout.coordinates,[
    {path:["$tag"],type:"int",maxTag:1,field:0},{path:["$case","error"],type:"bool",field:1},
    {path:["$case","ok","n"],type:"int",field:2},{path:["$case","ok","valid"],type:"bool",field:3}
  ]);
  const ok=(n,valid)=>({tag:"ok",value:{n:BigInt(n),valid}}),err=value=>({tag:"error",value});
  for(const xs of [[],[err(false),err(false),err(true),ok(4,true),ok(4,true),ok(4,false),ok(7,true)],
    Array.from({length:128},(_,i)=>i%3?ok(i*511,i%2===0):err(i%2===0))]){
    xs.forEach((x,i)=>{
      v.setUint8(i*8,x.tag==="ok"?1:0);
      // Different inactive payloads must have no semantic effect.
      v.setUint8(i*8+1,x.tag==="error"?+x.value:i%2);
      v.setUint16(i*8+2,x.tag==="ok"?Number(x.value.n):65535-i,true);
      v.setUint8(i*8+4,x.tag==="ok"?+x.value.valid:(i+1)%2);
    });
    const indices=[-1n,0n,1n,2n,3n,4n,5n,6n,BigInt(xs.length),128n];
    function compare(name,args){
      const expected=BigInt(runNativeProgram(p,name,{xs,...args}));
      assert.equal(c.check(name,[xs.length,...Object.values(args)]),expected,name);
    }
    compare("sumok",{});
    for(const i of indices){
      compare("amount",{i});compare("valid",{i});compare("construct",{i});
      for(const j of indices)compare("same",{i,j});
    }
  }
  execute(dir,"typed-choices",c);
  v.setUint8(0,2);
  c.check("amount",[1,0n],{trap:true});c.check("same",[1,0n,0n],{trap:true});
  execute(dir,"typed-choice-tags",c);
});

test("recursive packed spans share payloads and execute nested reductions with checked native addresses",{skip:!canRun},async t=>{
  const {runNativeProgram}=await import("../src/native-language.mjs");
  const {packNativeRecordRegion}=await import("../src/native-record-buffer.mjs");
  const dir=mkdtempSync(join(tmpdir(),"gs-recursive-packed-machine-"));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  writeFileSync(join(dir,"check.c"),harness);
  execFileSync("gcc",["-O2",join(dir,"check.c"),"-o",join(dir,"check")]);
  const E="choice(error:text,ok:record(amount:int,notes:seq(text)))",R="record(events:seq("+E+"),name:text,values:ints)",S="seq("+R+")",
    fallback='record(events:seq('+E+'),name:"fallback",values:ints(9,8))',
    row='seq_get(xs,i,'+fallback+')',
    item='seq_get(field('+row+',"events"),j,variant('+E+',"error","fallback"))';
  const p=compileNative([
    'fn total(xs:'+S+')=sum(xs,fn(r)=>sum(r.values,fn(v)=>v));',
    'fn amount(xs:'+S+')=sum(xs,fn(r)=>sum(r.events,fn(e)=>match(e,error(t):0,ok(p):p.amount)));',
    'fn chars(xs:'+S+')=sum(xs,fn(r)=>text_len(r.name)+sum(r.events,fn(e)=>match(e,error(t):text_len(t),ok(p):sum(p.notes,fn(n)=>text_len(n)))));',
    'fn read(xs:'+S+',i:int,j:int,k:int,l:int)=match('+item+',error(t):text_at(t,k),ok(p):text_at(seq_get(p.notes,k,""),l));',
    'fn size(xs:'+S+',i:int)=ints_len(field('+row+',"values"));',
    'fn value(xs:'+S+',i:int,j:int)=ints_get(field('+row+',"values"),j,-7);',
    'fn nested_sum(xs:'+S+',i:int)=sum(field('+row+',"values"),fn(v)=>v);',
    'fn sliced(xs:'+S+',i:int,j:int)=text_at(text_slice(field('+row+',"name"),1,4),j);'
  ].join("\n"));
  const entries=["total","amount","chars","read","size","value","nested_sum","sliced"],bounds=[-16,16];
  const options={entries,maximumRecords:8,entryDomains:Object.fromEntries(entries.map(name=>[name,
    Object.fromEntries(p.functions.find(f=>f.name===name).parameters.filter(p=>p.type==="int").map(p=>[p.name,bounds]))])),
    collectionDomains:{ints:{maximumRecords:16},text:{maximumRecords:128},["seq("+E+")"]:{maximumRecords:8},"seq(text)":{maximumRecords:8}}};
  const c=compileCases(p,options);
  const ok=(amount,notes)=>({tag:"ok",value:{amount:BigInt(amount),notes}}),err=value=>({tag:"error",value});
  const rows=[
    {name:"Общее😀",values:[1n,2n,-5n],events:[ok(12,["Общее😀","A😀"]),err("ошибка"),ok(2,[])]},
    {name:"Общее😀",values:[8n,7n],events:[err("ошибка"),ok(-4,["Общее😀",""])]},
    {name:"",values:[],events:[]}
  ];
  for(const xs of [[],rows.slice(0,1),rows]){
    const packed=packNativeRecordRegion(c.machine,xs);
    assert.equal(packed.count,xs.length);
    if(xs.length===3)assert.ok(packed.sharedSpans>=4);
    c.region.fill(0x6b);c.region.set(packed.bytes);
    const compare=(name,args)=>assert.equal(c.check(name,[xs.length,...Object.values(args)]),
      BigInt(runNativeProgram(p,name,{xs,...args})),name);
    for(const name of ["total","amount","chars"])compare(name,{});
    for(const i of [-1n,0n,1n,2n,3n]){
      compare("size",{i});compare("nested_sum",{i});
      for(const j of [-1n,0n,1n,2n,3n,8n]){
        compare("value",{i,j});compare("sliced",{i,j});
        for(const k of [0n,1n,3n])compare("read",{i,j,k,l:1n});
      }
    }
  }
  execute(dir,"recursive-spans",c);
  const packed=packNativeRecordRegion(c.machine,rows);
  c.region.set(packed.bytes);
  const view=new DataView(c.memory.buffer),
    field=name=>c.machine.fields[c.machine.typedRecordLayout.coordinates.findIndex(x=>x.path.join(".")===name)],
    address=(f,i=0)=>rows.length*f.base+i*f.stride+f.offset;
  const nameOffset=address(field("name.$offset")),valuesLength=address(field("values.$length")),valuesOffset=address(field("values.$offset"));
  view.setUint32(nameOffset,0xffffffff,true);
  c.check("chars",[rows.length],{trap:true});
  c.region.set(packed.bytes);view.setUint32(valuesLength,17,true);
  c.check("total",[rows.length],{trap:true});
  c.region.set(packed.bytes);
  const offset=view.getUint32(valuesOffset,true);
  view.setBigInt64(offset,9223372036854775807n,true);
  c.check("value",[rows.length,0n,0n],{trap:true});
  execute(dir,"recursive-span-bounds",c);
  assert.throws(()=>packNativeRecordRegion(c.machine,[{...rows[0],values:[10n**30n]}]),/field domain/);
  assert.throws(()=>packNativeRecordRegion(c.machine,[{...rows[0],values:Array(17).fill(0n)}]),/capacity/);
});

test("recursive value equality and fused scalar collection pipelines execute directly on x86-64",{skip:!canRun},async t=>{
  const {runNativeProgram}=await import("../src/native-language.mjs");
  const {packNativeRecordRegion}=await import("../src/native-record-buffer.mjs");
  const dir=mkdtempSync(join(tmpdir(),"gs-recursive-equality-"));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  writeFileSync(join(dir,"check.c"),harness);
  execFileSync("gcc",["-O2",join(dir,"check.c"),"-o",join(dir,"check")]);
  const C="choice(error:text,ok:seq(ints))",R="record(name:text,n:int,state:"+C+")",S="seq("+R+")",
    empty='record(name:"",n:0,state:variant('+C+',"ok",seq(ints)))',
    item=i=>'seq_get(xs,'+i+','+empty+')';
  const p=compileNative([
    'fn same(xs:'+S+',i:int,j:int)='+item("i")+'=='+item("j")+';',
    'fn diff(xs:'+S+',i:int,j:int)='+item("i")+'!='+item("j")+';',
    'fn total(xs:'+S+',k:int)=sum(map(filter(xs,fn(r)=>r.n>=0),fn(r,i)=>r.n*k+i),fn(v)=>v);',
    'fn maxval(xs:'+S+')=fold(filter(xs,fn(r)=>r.n>=0),0,fn(a,r)=>r.n>a?r.n:a);',
    'fn pick(xs:'+S+',i:int)=ints_get(map(filter(xs,fn(r)=>r.n>=0),fn(r,j)=>r.n+j),i,-9);'
  ].join("\n"));
  const entries=["same","diff","total","maxval","pick"],bounds=[-16,16],
    options={entries,maximumRecords:16,collectionDomains:{ints:{maximumRecords:8},"seq(ints)":{maximumRecords:8},text:{maximumRecords:32}},
      entryDomains:{same:{i:bounds,j:bounds},diff:{i:bounds,j:bounds},total:{k:[-3,3]},pick:{i:bounds}}};
  const c=compileCases(p,options);
  assert.ok(c.machine.optimization.streamedFolds>=2);
  const ok=value=>({tag:"ok",value}),err=value=>({tag:"error",value});
  const rows=[
    {name:"A😀",n:4n,state:ok([[1n,2n],[]])},{name:"A😀",n:4n,state:ok([[1n,2n],[]])},
    {name:"A😀",n:4n,state:ok([[1n],[]])},{name:"A😀",n:4n,state:ok([[1n,3n],[]])},
    {name:"Я",n:-1n,state:err("ошибка")},{name:"Я",n:-1n,state:err("ошибка")},
    {name:"Я",n:-1n,state:err("другая")},{name:"",n:0n,state:ok([])}
  ];
  for(const xs of [[],rows,rows.slice(2,5)]){
    c.region.fill(0);c.region.set(packNativeRecordRegion(c.machine,xs).bytes);
    const compare=(name,args)=>assert.equal(c.check(name,[xs.length,...Object.values(args)]),
      BigInt(runNativeProgram(p,name,{xs,...args})),name);
    for(const k of [-3n,0n,3n])compare("total",{k});
    compare("maxval",{});
    for(const i of [-1n,0n,1n,2n,3n,4n,5n,6n,7n,16n]){
      compare("pick",{i});
      for(const j of [-1n,0n,1n,2n,3n,4n,5n,6n,7n,16n]){
        compare("same",{i,j});compare("diff",{i,j});
      }
    }
  }
  execute(dir,"recursive-equality",c);
  const plain=compileNativeRecordBuffer(p,{...options,fuseStreams:false});
  assert.equal(plain.optimization.streamedFolds,undefined);
  const memory=new WebAssembly.Memory({initial:1});
  new Uint8Array(memory.buffer).set(packNativeRecordRegion(plain,rows).bytes);
  const run=new WebAssembly.Instance(new WebAssembly.Module(plain.bytes),{env:{memory}}).exports;
  assert.equal(run.total(rows.length,3n),runNativeProgram(p,"total",{xs:rows,k:3n}));
});

test("native materialization measures exactly, shares immutable spans and publishes only after preflight",{skip:!canRun},async t=>{
  const {runNativeProgram}=await import("../src/native-language.mjs");
  const {nativeEqual}=await import("../src/native-values.mjs");
  const {packNativeRecordRegion,unpackNativeRecordRegion}=await import("../src/native-record-buffer.mjs");
  const dir=mkdtempSync(join(tmpdir(),"gs-native-materialize-"));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  writeFileSync(join(dir,"check.c"),harness);
  execFileSync("gcc",["-O2",join(dir,"check.c"),"-o",join(dir,"check")]);
  const R="record(n:int,name:text,values:ints)",S="seq("+R+")",E="choice(error:text,ok:record(name:text,values:ints))";
  const p=compileNative([
    'fn transform(xs:'+S+')=map(filter(xs,fn(r)=>r.n>=0),fn(r,i)=>record(name:r.name,n:r.n+i,values:ints_concat(r.values,ints(i))));',
    'fn shared(xs:'+S+')=filter(xs,fn(r)=>r.n>=0);',
    'fn identity(xs:'+S+')=xs;',
    'fn labels(xs:'+S+')=map(xs,fn(r)=>text_concat(r.name,"!"));',
    'fn event(xs:'+S+')=map(xs,fn(r)=>r.n>=0?variant('+E+',"ok",record(name:r.name,values:r.values)):variant('+E+',"error","negative"));',
    'fn replace(xs:'+S+',i:int)=seq_set(xs,i,record(n:9,name:"new",values:ints(7,8)));',
    'fn append(xs:'+S+')=seq_concat(xs,seq('+R+',record(n:0,name:"last",values:ints())));'
  ].join("\n"));
  const entries=["transform","shared","identity","labels","event","replace","append"],
    options={entries,materialize:true,maximumRecords:16,entryDomains:{replace:{i:[-16,16]}},
      collectionDomains:{ints:{maximumRecords:16},text:{maximumRecords:32},"seq(text)":{maximumRecords:16},["seq("+E+")"]:{maximumRecords:16}}};
  const c=compileCases(p,options);
  assert.equal(c.machine.materialization.atomicPreflight,true);
  assert.ok(c.machine.optimization.reusedOutputSpans>=3);
  const rows=[{name:"A😀",n:4n,values:[1n,2n]},{name:"Я",n:-1n,values:[-5n]},{name:"A😀",n:5n,values:[6n]}];
  for(const xs of [[],rows.slice(0,1),rows]){
    const packed=packNativeRecordRegion(c.machine,xs),base=Math.ceil((packed.bytes.length+32)/8)*8;
    c.region.fill(0x6b);c.region.set(packed.bytes);
    assert.ok(nativeEqual(unpackNativeRecordRegion(c.machine,packed.bytes,{count:xs.length}),runNativeProgram(p,"identity",{xs})));
    for(const name of entries)for(const i of name==="replace"?[-1n,0n,2n,16n]:[null]){
      const extra=i===null?{}:{i},args=[xs.length,base,...Object.values(extra)],before=Buffer.from(c.region),
        measured=c.check(name+"$measure",args);
      assert.deepEqual(Buffer.from(c.region),before);
      const end=c.check(name,args),got=unpackNativeRecordRegion(c.machine,c.region,{entry:name,outputBase:base,endOffset:end});
      assert.equal(end,measured,name);
      assert.ok(nativeEqual(got,runNativeProgram(p,name,{xs,...extra})),name);
      assert.deepEqual(c.region.slice(0,packed.bytes.length),packed.bytes);
      if(name==="identity")assert.equal(end,BigInt(base+8));
      if(name==="transform"&&xs.length)c.check(name,args,{span:Number(end)-1,trap:true});
    }
  }
  execute(dir,"materialized-values",c);
  const packed=packNativeRecordRegion(c.machine,rows),base=1024;
  c.region.fill(0x6b);c.region.set(packed.bytes);
  const run=new WebAssembly.Instance(new WebAssembly.Module(compileNativeRecordBuffer(p,options).bytes),{env:{memory:c.memory}}).exports;
  const largeBase=65532,before=new Uint8Array(c.memory.buffer).slice();
  assert.ok(run.transform$measure(rows.length,largeBase)>65536n);
  assert.throws(()=>run.transform(rows.length,largeBase),WebAssembly.RuntimeError);
  assert.deepEqual(new Uint8Array(c.memory.buffer),before);
  // A reused nested block may never extend into the output arena.
  const field=c.machine.fields[c.machine.typedRecordLayout.coordinates.findIndex(c=>c.path.join(".")==="name.$offset")];
  new DataView(c.memory.buffer).setUint32(rows.length*field.base+field.offset,base,true);
  const malformed=Buffer.from(c.region);
  assert.throws(()=>run.identity(rows.length,base),WebAssembly.RuntimeError);
  assert.deepEqual(Buffer.from(c.region),malformed);
  c.check("identity",[rows.length,base],{trap:true});
  c.check("identity$measure",[rows.length,base],{trap:true});
  execute(dir,"materialization-preflight",c);
});

test("measured native WASM output grows pages after validation and before publication",async()=>{
  const {packNativeRecordRegion,unpackNativeRecordRegion}=await import("../src/native-record-buffer.mjs");
  const {runNativeProgram}=await import("../src/native-language.mjs");
  const p=compileNative([
    "fn select(xs:ints)=map_ints(filter_ints(xs,fn(v)=>v>=0),fn(v,i)=>v+i);",
    "fn overflow(xs:ints)=map_ints(xs,fn(v)=>v+1);"
  ].join("\n"));
  const options={entries:["select","overflow"],materialize:true,growMemory:true,maximumRecords:16384,
    fields:[{kind:"s32",base:0,stride:4,offset:0}]},
    a=compileNativeRecordBuffer(p,options);
  assert.equal(a.memoryGrowth.mode,"measured-output");
  assert.equal(a.memoryGrowth.atomicPreflight,true);
  function session(maximum,xs){
    const memory=new WebAssembly.Memory({initial:1,maximum}),bytes=packNativeRecordRegion(a,xs).bytes;
    new Uint8Array(memory.buffer).set(bytes);
    const f=new WebAssembly.Instance(new WebAssembly.Module(a.bytes),{env:{memory}}).exports;
    return {memory,f,base:bytes.length};
  }
  const dense=Array.from({length:10000},(_,i)=>BigInt(i)),
    sparse=dense.map((v,i)=>i%1000===0?v:-v),s=session(3,sparse);
  const measured=s.f.select$measure(sparse.length,s.base);
  assert.equal(s.memory.buffer.byteLength,65536);
  assert.equal(s.f.select(sparse.length,s.base),measured);
  assert.equal(s.memory.buffer.byteLength,65536);
  assert.deepEqual(unpackNativeRecordRegion(a,new Uint8Array(s.memory.buffer),
    {entry:"select",outputBase:s.base,endOffset:measured}),runNativeProgram(p,"select",{xs:sparse}));
  new Uint8Array(s.memory.buffer).set(packNativeRecordRegion(a,dense).bytes);
  const before=new Uint8Array(s.memory.buffer).slice(),end=s.f.select$measure(dense.length,s.base);
  assert.equal(s.memory.buffer.byteLength,65536);assert.ok(end>65536n);
  assert.equal(s.f.select(dense.length,s.base),end);
  assert.equal(s.memory.buffer.byteLength,131072);
  assert.deepEqual(new Uint8Array(s.memory.buffer,0,s.base),before.subarray(0,s.base));
  assert.deepEqual(unpackNativeRecordRegion(a,new Uint8Array(s.memory.buffer),
    {entry:"select",outputBase:s.base,endOffset:end}),runNativeProgram(p,"select",{xs:dense}));
  const denied=session(1,dense),snapshot=new Uint8Array(denied.memory.buffer).slice();
  assert.throws(()=>denied.f.select(dense.length,denied.base),WebAssembly.RuntimeError);
  assert.deepEqual(new Uint8Array(denied.memory.buffer),snapshot);
  assert.equal(denied.memory.buffer.byteLength,65536);
  assert.throws(()=>denied.f.select(16385,denied.base),WebAssembly.RuntimeError);
  assert.deepEqual(new Uint8Array(denied.memory.buffer),snapshot);
  // Neither an invalid output value nor an invalid input span is a
  // reason to allocate output pages or change a previous publication.
  const overflow=session(3,[2147483647n]),old=new Uint8Array(overflow.memory.buffer).slice();
  assert.throws(()=>overflow.f.overflow(1,65532),WebAssembly.RuntimeError);
  assert.deepEqual(new Uint8Array(overflow.memory.buffer),old);
  assert.throws(()=>overflow.f.select(1,2),WebAssembly.RuntimeError);
  assert.deepEqual(new Uint8Array(overflow.memory.buffer),old);
  for(const [base,expectedPages] of [[65528,1],[65529,2],[65536,2]]){
    const empty=session(2,[]),end=BigInt(Math.ceil((base+8)/4)*4);
    assert.equal(empty.f.select$measure(0,base),end);
    assert.equal(empty.f.select(0,base),end);
    assert.equal(empty.memory.buffer.byteLength,expectedPages*65536);
    assert.deepEqual(unpackNativeRecordRegion(a,new Uint8Array(empty.memory.buffer),
      {entry:"select",outputBase:base,endOffset:end}),[]);
  }
  assert.throws(()=>compileNativeRecordBuffer(p,{...options,target:"x86_64-sysv"}),/growing memory projection/);
});

test("native materialization reuses canonical integer builders and text views",{skip:!canRun},async t=>{
  const {runNativeProgram}=await import("../src/native-language.mjs");
  const {nativeEqual}=await import("../src/native-values.mjs");
  const {packNativeRecordRegion,unpackNativeRecordRegion}=await import("../src/native-record-buffer.mjs");
  const dir=mkdtempSync(join(tmpdir(),"gs-native-materialize-leaves-"));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  writeFileSync(join(dir,"check.c"),harness);
  execFileSync("gcc",["-O2",join(dir,"check.c"),"-o",join(dir,"check")]);
  const p=compileNative([
    "fn selected(xs:ints)=filter_ints(xs,fn(v,i)=>v>i);",
    "fn output(xs:ints)=map_ints(filter_ints(xs,fn(v)=>v>=0),fn(v,i)=>v+i);",
    "fn update(xs:ints,i:int)=ints_set(xs,i,17);",
    "fn append(xs:ints)=ints_concat(xs,ints(3,4));",
    "fn overflow(xs:ints)=map_ints(xs,fn(v)=>v+1);"
  ].join("\n"));
  const options={entries:["selected","output","update","append","overflow"],materialize:true,maximumRecords:32,
    fields:[{kind:"s32",base:0,stride:4,offset:0}],entryDomains:{update:{i:[-10,10]}}};
  const c=compileCases(p,options);
  for(const xs of [[],[4n,-1n,5n,0n]]){
    c.region.fill(0);c.region.set(packNativeRecordRegion(c.machine,xs).bytes);
    for(const [name,extra] of [["selected",{}],["output",{}],["update",{i:-1n}],["update",{i:1n}],["append",{}],["overflow",{}]]){
      const args=[xs.length,128,...Object.values(extra)],end=c.check(name,args);
      assert.ok(nativeEqual(unpackNativeRecordRegion(c.machine,c.region,{entry:name,outputBase:128,endOffset:end}),
        runNativeProgram(p,name,{xs,...extra})),name);
    }
  }
  c.region.set(packNativeRecordRegion(c.machine,[2147483647n]).bytes);
  const before=Buffer.from(c.region),
    run=new WebAssembly.Instance(new WebAssembly.Module(compileNativeRecordBuffer(p,options).bytes),{env:{memory:c.memory}}).exports;
  assert.throws(()=>run.overflow(1,128),WebAssembly.RuntimeError);
  assert.throws(()=>run.overflow$measure(1,128),WebAssembly.RuntimeError);
  assert.deepEqual(Buffer.from(c.region),before);
  c.check("overflow",[1,128],{trap:true});c.check("overflow$measure",[1,128],{trap:true});
  execute(dir,"integer-builders",c);
  const text=compileNative('fn change(s:text,a:int,b:int)=text_concat(text_slice(s,a,b),"!"); fn identity(s:text)=s;'),
    d=compileCases(text,{entries:["change","identity"],materialize:true,maximumRecords:64,entryDomains:{change:{a:[-16,16],b:[-16,16]}}});
  for(const s of ["","A😀Я","Привет",String.fromCharCode(0xd800,0xffff)]){
    d.region.fill(0);d.region.set(packNativeRecordRegion(d.machine,s).bytes);
    for(const [name,extra] of [["identity",{}],["change",{a:-3n,b:3n}],["change",{a:3n,b:1n}]]){
      const args=[s.length,64,...Object.values(extra)],end=d.check(name,args);
      assert.equal(unpackNativeRecordRegion(d.machine,d.region,{entry:name,outputBase:64,endOffset:end}),runNativeProgram(text,name,{s,...extra}));
    }
  }
  execute(dir,"text-builders",d);
});

test("ordinary GS expressions execute exact wide integer arithmetic in a liveness-allocated native arena",{skip:!canRun},async t=>{
  const {runNativeProgram}=await import("../src/native-language.mjs");
  const {compileNativeMachine}=await import("../src/native-machine.mjs");
  const {compileNativeIntegerArena,prepareNativeIntegerArena,packNativeIntegerArena,unpackNativeIntegerArena}=await import("../src/native-integer-arena.mjs");
  const dir=mkdtempSync(join(tmpdir(),"gs-wide-integer-machine-"));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  writeFileSync(join(dir,"check.c"),harness);
  execFileSync("gcc",["-O2",join(dir,"check.c"),"-o",join(dir,"check")]);
  const p=compileNative([
    "fn twice(x:int)=x+x;",
    "fn calculation(x:int,y:int)=let z=x*y in (z+x)*(z-y)+123456789012345678901234567890;",
    "fn shared(x:int,y:int)=twice(x*y)+twice(x*y);",
    "fn difference(x:int,y:int)=x-y;",
    "fn product(x:int,y:int)=x*y;",
    "fn choice(x:int,y:int,c:bool)=c?x-y:-(y*x);",
    "fn ordered(x:int,y:int)=x<y && x*y!=0 || x==y;",
    "fn identity(x:int)=x;",
    "fn constant()=-12345678901234567890123456789012345678901234567890;"
  ].join("\n"));
  const limit=(1n<<130n)-1n,values=[0n,1n,-1n,65535n,-65536n,65536n,65537n,
    (1n<<64n)-1n,-((1n<<64n)-1n),limit,-limit];
  let random=8191n;
  const sample=()=>{random=(random*6364136223846793005n+1442695040888963407n)&limit;return random&1n?-random:random;};
  const pairs=values.flatMap(x=>values.map(y=>[x,y])).concat(Array.from({length:32},()=>[sample(),sample()]));
  const nativeCases=(name,argumentBits,argumentRows)=>{
    const wasm=compileNativeIntegerArena(p,name,{target:"wasm",argumentBits}),
      machine=compileNativeMachine(p,name,{integerArena:{argumentBits}}),
      baseline=compileNativeIntegerArena(p,name,{argumentBits,registerAllocation:false});
    assert.equal(machine.schema,"gs-code/native-integer-arena-v1");
    assert.equal(machine.semanticHash,p.semanticHash);
    assert.deepEqual(machine.arena,wasm.arena);
    assert.deepEqual(machine.arena,baseline.arena);
    const size=wasm.arena.bytes,memory=new WebAssembly.Memory({initial:Math.max(1,Math.ceil(size/65536))}),
      region=new Uint8Array(memory.buffer,0,size),
      f=new WebAssembly.Instance(new WebAssembly.Module(wasm.bytes),{env:{memory}}).exports[wasm.entry],
      c={machine,records:[],baselineRecords:[]};
    function record(before,after,value,status=0,span=size){
      const row=Buffer.concat([u32(size),u32(1),u64(span),u64(value),u64(status),u64(wasm.arena.words),before,after]);
      c.records.push(Buffer.concat([u32(machine.entrypoints[machine.entry]),row]));
      c.baselineRecords.push(Buffer.concat([u32(baseline.entrypoints[baseline.entry]),row]));
    }
    for(const args of argumentRows){
      const before=Buffer.from(packNativeIntegerArena(wasm,args));region.set(before);
      assert.equal(f(wasm.arena.words),1);
      assert.equal(unpackNativeIntegerArena(wasm,region),runNativeProgram(p,name,args),name);
      record(before,Buffer.from(region),1);
    }
    if(wasm.arena.parameters.length){
      const before=Buffer.from(packNativeIntegerArena(wasm,argumentRows[0])),v=new DataView(before.buffer,before.byteOffset,before.byteLength);
      v.setUint16(2*wasm.arena.parameters[0].offset,2,true);region.set(before);
      assert.equal(f(wasm.arena.words),0);assert.deepEqual(Buffer.from(region),before);
      assert.throws(()=>unpackNativeIntegerArena(wasm,region),/not published/);
      record(before,before,0);
      record(before,before,0,1,size-1);
    }
    execute(dir,name,c);
    execute(dir,name+"-baseline",{machine:baseline,records:c.baselineRecords});
    return machine;
  };
  for(const name of ["calculation","difference","product","ordered"])
    nativeCases(name,130,pairs.map(([x,y])=>({x,y})));
  nativeCases("choice",130,pairs.filter((_,i)=>i%5===0).flatMap(([x,y])=>[{x,y,c:true},{x,y,c:false}]));
  const shared=nativeCases("shared",130,pairs.slice(0,24).map(([x,y])=>({x,y}))),
    plain=compileNativeIntegerArena(p,"shared",{argumentBits:130,reuse:false});
  assert.equal(shared.arena.operationCount,3);
  assert.ok(shared.arena.reusedWords>0);
  assert.ok(shared.arena.words<plain.arena.words);
  assert.throws(()=>packNativeIntegerArena(shared,{x:1n<<130n,y:0n}),/capacity/);
  nativeCases("identity",130,values.map(x=>({x})));
  nativeCases("constant",130,[{}]);
  const x=(1n<<2048n)-1n,y=-((1n<<1537n)+1n);
  const wide=nativeCases("product",{x:2048,y:1538},[{x,y}]);
  assert.ok(wide.arena.result.bits>3500);
  const prepared=prepareNativeIntegerArena(p,"product",{x,y},{target:"wasm"});
  assert.equal(prepared.artifact.arena.parameters[0].bits,2048);
  assert.equal(prepared.artifact.arena.parameters[1].bits,1538);
});

test("machine value arena preserves simultaneous operands and reclaims last-use extents",async()=>{
  const {machineValueArena}=await import("../src/native-machine-storage.mjs");
  const nodes=[
    {initial:true,words:5,inputs:[]},{initial:true,words:3,inputs:[]},
    {words:7,inputs:[0,1]},{words:2,inputs:[]},{words:4,inputs:[2,3]},
    {words:3,inputs:[4,4]}
  ];
  const layout=machineValueArena(nodes,5,{prefix:1}),plain=machineValueArena(nodes,5,{prefix:1,reuse:false});
  assert.ok(layout.words<plain.words);
  const live=new Set([0,1]),uses=nodes.map(()=>0);
  for(const n of nodes)for(const i of n.inputs)uses[i]++;
  uses[5]++;
  const overlap=(a,b)=>layout.offsets[a]<layout.offsets[b]+nodes[b].words&&layout.offsets[b]<layout.offsets[a]+nodes[a].words;
  assert.equal(overlap(0,1),false);
  for(let i=2;i<nodes.length;i++){
    for(const j of live)assert.equal(overlap(i,j),false);
    live.add(i);for(const j of nodes[i].inputs)if(!--uses[j])live.delete(j);
  }
  assert.deepEqual([...live],[5]);
});

test("GS integer limb source establishes shape contracts and the exact carry law",async()=>{
  const {integerArenaModule,readSelfhostSource,readRegisteredNativeSource}=await import("../src/selfhost/modules.mjs");
  const {createNativeVerifier}=await import("../src/native-proof.mjs");
  const source=readSelfhostSource(integerArenaModule);
  assert.equal(readRegisteredNativeSource(new URL("../src/selfhost/integer-limbs.gs",import.meta.url).pathname),source);
  const p=compileNative(source),declared=p.functions.filter(f=>f.name.startsWith("bi_")&&f.ensures.length),
    v=await createNativeVerifier({solver:"native"});
  try{
    const proof=await v.checkProgram(p);
    for(const f of declared.filter(f=>f.name!=="bi_high"))
      assert.equal(proof.functions.find(x=>x.name===f.name).status,"proven",f.name);
  }finally{await v.close();}
  // The carry equation crosses two exact byte-quotient decisions. The
  // current native linear budget is insufficient; use the existing SMT
  // verifier, without requiring it in generated arithmetic execution.
  const solver=await createNativeVerifier({solver:"z3",timeoutMs:8000});
  try{
    const proof=await solver.checkProgram(p);
    assert.equal(proof.functions.find(x=>x.name==="bi_high").status,"proven");
  }finally{await solver.close();}
});

test("wide integer machine demands omit unselected branch writes and preserve shared conditions",{skip:!canRun},async t=>{
  const {runNativeProgram}=await import("../src/native-language.mjs");
  const {compileNativeIntegerArena,packNativeIntegerArena,unpackNativeIntegerArena}=await import("../src/native-integer-arena.mjs");
  const dir=mkdtempSync(join(tmpdir(),"gs-wide-demand-"));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  writeFileSync(join(dir,"check.c"),harness);execFileSync("gcc",["-O2",join(dir,"check.c"),"-o",join(dir,"check")]);
  const p=compileNative([
    "fn lazy(x:int,y:int,c:bool)=c?let z=x*y in z*z:x-y;",
    "fn shared(x:int,y:int,c:bool,d:bool)=let z=x*y,q=z>x in (c&&q)?(d?z+x:y-z):(d?x-y:z);",
    "fn decision(x:int,y:int,c:bool,d:bool)=let z=x*y,q=z>x in (c||q)&&(d||!q);"
  ].join("\n"));
  for(const name of ["lazy","shared","decision"]){
    const options={argumentBits:129,reuse:false},wasm=compileNativeIntegerArena(p,name,{...options,target:"wasm"}),
      machine=compileNativeIntegerArena(p,name,options),eager=compileNativeIntegerArena(p,name,{...options,lazy:false,target:"wasm"});
    assert.ok(wasm.arena.guardedOperations>0,name);
    const c={machine,records:[]},size=wasm.arena.bytes,memory=new WebAssembly.Memory({initial:1}),
      bytes=new Uint8Array(memory.buffer,0,size),
      run=new WebAssembly.Instance(new WebAssembly.Module(wasm.bytes),{env:{memory}}).exports[wasm.entry],
      em=new WebAssembly.Memory({initial:1}),er=new Uint8Array(em.buffer,0,eager.arena.bytes),
      ef=new WebAssembly.Instance(new WebAssembly.Module(eager.bytes),{env:{memory:em}}).exports[eager.entry];
    for(const x of [0n,1n,-1n,(1n<<128n)-1n])for(const y of [-3n,0n,5n])for(const flag of [false,true])for(const d of name==="lazy"?[null]:[false,true]){
      const args={x,y,c:flag,...(d===null?{}:{d})},want=runNativeProgram(p,name,args);
      bytes.set(packNativeIntegerArena(wasm,args));er.set(packNativeIntegerArena(eager,args));
      // Non-live destinations start with nonzero garbage, not accidental
      // default values. A skipped multiply must leave every byte intact.
      for(const v of wasm.arena.values)if(!v.initial)bytes.fill(0x6b,2*v.offset,2*(v.offset+v.words));
      const before=Buffer.from(bytes);
      assert.equal(run(wasm.arena.words),1);assert.equal(ef(eager.arena.words),1);
      assert.equal(unpackNativeIntegerArena(wasm,bytes),want);assert.equal(unpackNativeIntegerArena(eager,er),want);
      if(name==="lazy"&&!flag)for(const v of wasm.arena.values.filter(v=>v.op==="mul")){
        assert.deepEqual(Buffer.from(bytes.slice(2*v.offset,2*(v.offset+v.words))),before.subarray(2*v.offset,2*(v.offset+v.words)));
      }
      const row=Buffer.concat([u32(size),u32(1),u64(size),u64(1),u64(0),u64(wasm.arena.words),before,Buffer.from(bytes)]);
      c.records.push(Buffer.concat([u32(machine.entrypoints[machine.entry]),row]));
    }
    execute(dir,name+"-demand",c);
  }
});

test("adaptive wide multiplication shares recursive scratch and chooses dense or sparse execution",{skip:!canRun},async t=>{
  const {compileNativeIntegerArena,packNativeIntegerArena,unpackNativeIntegerArena}=await import("../src/native-integer-arena.mjs");
  const {runNativeProgram}=await import("../src/native-language.mjs");
  const dir=mkdtempSync(join(tmpdir(),"gs-wide-adaptive-"));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  writeFileSync(join(dir,"check.c"),harness);execFileSync("gcc",["-O2",join(dir,"check.c"),"-o",join(dir,"check")]);
  const p=compileNative([
    "fn product(x:int,y:int)=x*y;",
    "fn square(x:int)=x*x;",
    "fn combination(x:int,y:int)=let z=x*y in (z+x)*(z-y);"
  ].join("\n"));
  let seed=0x634793cd;
  function dense(bits){
    let n=0n;
    for(let i=0;i<bits;i+=32){seed=(Math.imul(seed,1664525)+1013904223)>>>0;n=(n<<32n)|BigInt(seed);}
    return (n&((1n<<BigInt(bits))-1n))|(1n<<BigInt(bits-1));
  }
  for(const [name,xBits,yBits] of [
    ["product",128,128],["product",256,256],["product",513,514],["product",1024,769],
    ["product",2048,2048],["product",4096,129],["product",8192,8192],
    ["product",16384,16384],["square",1024,0],["combination",513,514]
  ]){
    const argumentBits=name==="square"?{x:xBits}:{x:xBits,y:yBits},options={argumentBits},
      wasm=compileNativeIntegerArena(p,name,{...options,target:"wasm"}),
      machine=compileNativeIntegerArena(p,name,options),
      school=compileNativeIntegerArena(p,name,{...options,multiplication:"schoolbook",target:"wasm"}),
      memory=new WebAssembly.Memory({initial:Math.max(1,Math.ceil(wasm.arena.bytes/65536))}),
      sm=new WebAssembly.Memory({initial:Math.max(1,Math.ceil(school.arena.bytes/65536))}),
      bytes=new Uint8Array(memory.buffer,0,wasm.arena.bytes),sb=new Uint8Array(sm.buffer,0,school.arena.bytes),
      f=new WebAssembly.Instance(new WebAssembly.Module(wasm.bytes),{env:{memory}}).exports[wasm.entry],
      g=new WebAssembly.Instance(new WebAssembly.Module(school.bytes),{env:{memory:sm}}).exports[school.entry],
      c={machine,records:[]},size=wasm.arena.bytes;
    assert.deepEqual(machine.arena,wasm.arena);
    const x=(1n<<BigInt(xBits))-1n,y=yBits?(1n<<BigInt(yBits))-1n:0n,
      argsFor=(x,y)=>name==="square"?{x}:{x,y};
    const rows=[argsFor(0n,y),argsFor(x,0n),argsFor(-x,-y),argsFor(x,-y),
      argsFor(1n<<BigInt(xBits-1),yBits?1n<<BigInt(yBits-1):0n),argsFor(1n,1n)];
    for(let i=0;i<5;i++)rows.push(argsFor(i%2?-dense(xBits):dense(xBits),yBits?i%3?dense(yBits):-dense(yBits):0n));
    const scratch=wasm.arena.multiplication.scratchWords*2,base=size-scratch;
    if(name==="product"&&Math.min(xBits,yBits)>=512&&Math.max(xBits,yBits)<=1.5*Math.min(xBits,yBits))
      assert.ok(wasm.arena.multiplication.splitKernels>0);
    if(name==="product"&&Math.min(xBits,yBits)<512)assert.equal(scratch,0);
    for(const [i,args] of rows.entries()){
      bytes.set(packNativeIntegerArena(wasm,args));sb.set(packNativeIntegerArena(school,args));
      if(scratch)bytes.fill(0x6b,base);
      const before=Buffer.from(bytes),expected=runNativeProgram(p,name,args);
      assert.equal(f(wasm.arena.words),1);assert.equal(g(school.arena.words),1);
      assert.equal(unpackNativeIntegerArena(wasm,bytes),expected,name+":"+xBits+":"+i);
      assert.equal(unpackNativeIntegerArena(school,sb),expected);
      if(scratch&&name==="product"&&[0,1,4,5].includes(i))
        assert.deepEqual(Buffer.from(bytes.slice(base)),before.subarray(base),"sparse product must leave split scratch unused");
      const record=Buffer.concat([u32(size),u32(1),u64(size),u64(1),u64(0),u64(wasm.arena.words),before,Buffer.from(bytes)]);
      c.records.push(Buffer.concat([u32(machine.entrypoints[machine.entry]),record]));
    }
    execute(dir,name+"-"+xBits+"-"+yBits,c);
  }
});

test("wide integer coordinate projection preserves nested records and active choices in machine results",{skip:!canRun},async t=>{
  const {runNativeProgram}=await import("../src/native-language.mjs");
  const {nativeEqual}=await import("../src/native-values.mjs");
  const {typedRecordCoordinates}=await import("../src/native-record-buffer.mjs");
  const {compileNativeIntegerArena,prepareNativeIntegerArena,packNativeIntegerArena,unpackNativeIntegerArena}=await import("../src/native-integer-arena.mjs");
  const dir=mkdtempSync(join(tmpdir(),"gs-wide-coordinates-"));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  writeFileSync(join(dir,"check.c"),harness);execFileSync("gcc",["-O2",join(dir,"check.c"),"-o",join(dir,"check")]);
  const R="record(meta:record(approved:bool,discount:int),price:int,quantity:int)",
    C="choice(error:int,ok:"+R+",retry:record(at:int,valid:bool))",O="choice(error:int,ok:record(net:int,verified:bool),retry:int)";
  const p=compileNative([
    'fn amount(x:'+R+')=x.meta.approved?x.price*x.quantity-x.meta.discount:0;',
    'fn report(x:'+R+')=let z=amount(x) in record(total:z,duplicate:z,meta:x.meta,previous:x.price);',
    'fn normalize(x:'+C+')=match(x,error(e):-e,ok(r):amount(r),retry(r):r.valid?r.at:0);',
    'fn same(x:'+C+',y:'+C+')=x==y;',
    'fn different(x:'+C+',y:'+C+')=x!=y;',
    'fn output(x:'+C+')=match(x,error(e):variant('+O+',"error",e),ok(r):variant('+O+',"ok",record(net:amount(r),verified:r.meta.approved)),retry(r):variant('+O+',"retry",r.at));',
    'fn identity(x:'+C+')=x;',
    'fn select(x:'+C+',y:'+C+',c:bool)=c?x:y;'
  ].join("\n"));
  const r0={price:(1n<<1023n)+5n,quantity:(1n<<512n)-3n,meta:{discount:(1n<<200n)+1n,approved:true}},
    r1={...r0,price:-r0.price},r2={...r0,meta:{...r0.meta,approved:false}},
    row=[r0,r1,r2,{price:0n,quantity:0n,meta:{discount:0n,approved:false}}],
    cases=[{tag:"error",value:-(1n<<700n)},{tag:"error",value:0n},...row.map(value=>({tag:"ok",value})),
      {tag:"retry",value:{at:1n<<512n,valid:true}},{tag:"retry",value:{at:-7n,valid:false}}],
    recordBits={"meta.discount":201,price:1024,quantity:513},
    choiceBits={"$case.error":701,"$case.ok.meta.discount":201,"$case.ok.price":1024,"$case.ok.quantity":513,"$case.retry.at":513};
  for(const name of ["amount","report","normalize","same","different","output","identity","select"]){
    const isRecord=name==="amount"||name==="report",two=["same","different","select"].includes(name),
      opts={argumentBits:{x:isRecord?recordBits:choiceBits,...(two?{y:choiceBits}:{}),...(name==="select"?{c:1}:{})}},
      wasm=compileNativeIntegerArena(p,name,{...opts,target:"wasm"}),machine=compileNativeIntegerArena(p,name,opts),
      memory=new WebAssembly.Memory({initial:Math.max(1,Math.ceil(wasm.arena.bytes/65536))}),
      bytes=new Uint8Array(memory.buffer,0,wasm.arena.bytes),
      f=new WebAssembly.Instance(new WebAssembly.Module(wasm.bytes),{env:{memory}}).exports[wasm.entry],
      c={machine,records:[]},size=wasm.arena.bytes;
    assert.deepEqual(machine.arena,wasm.arena);
    assert.deepEqual(wasm.arena.parameters.filter(p=>p.argument==="x").map(p=>({path:p.path,type:p.type,...(p.maxTag===undefined?{}:{maxTag:p.maxTag})})),
      typedRecordCoordinates(isRecord?R:C));
    const rows=isRecord?row.map(x=>({x})):two?cases.flatMap(x=>cases.map(y=>({x,y,...(name==="select"?{c:x.tag==="ok"}:{})}))):cases.map(x=>({x}));
    function record(before,after,value,status=0){
      const row=Buffer.concat([u32(size),u32(1),u64(size),u64(value),u64(status),u64(wasm.arena.words),before,after]);
      c.records.push(Buffer.concat([u32(machine.entrypoints[machine.entry]),row]));
    }
    for(const args of rows){
      bytes.set(packNativeIntegerArena(wasm,args));
      const before=Buffer.from(bytes),expected=runNativeProgram(p,name,args);
      assert.equal(f(wasm.arena.words),1);
      assert.ok(nativeEqual(unpackNativeIntegerArena(wasm,bytes),expected),name);
      record(before,Buffer.from(bytes),1);
    }
    if(name==="report"){
      const a=wasm.arena.result.coordinates.find(c=>c.path.join(".")==="duplicate").slot,
        b=wasm.arena.result.coordinates.find(c=>c.path.join(".")==="total").slot;
      assert.equal(a.offset,b.offset,"identical result coordinates must share a live slot");
    }
    if(!isRecord){
      // Raw invalid tag must be rejected even when the bits fit the
      // allocated tag word. The machine leaves the workspace intact.
      bytes.set(packNativeIntegerArena(wasm,rows[0]));
      const tag=wasm.arena.parameters.find(p=>p.argument==="x"&&p.path[0]==="$tag"),view=new DataView(memory.buffer);
      view.setUint16(2*(tag.offset+1),tag.maxTag+1,true);
      const before=Buffer.from(bytes);
      assert.equal(f(wasm.arena.words),0);assert.deepEqual(Buffer.from(bytes),before);
      record(before,before,0);
    }
    if(name==="same"){
      // Active equality is insensitive to canonical but unselected
      // payload coordinates in the raw physical representation.
      const args={x:{tag:"ok",value:r0},y:{tag:"ok",value:r0}};
      bytes.set(packNativeIntegerArena(wasm,args));
      const inactive=wasm.arena.parameters.find(p=>p.argument==="x"&&p.path.join(".")==="$case.error");
      new DataView(memory.buffer).setUint16(2*(inactive.offset+1),41,true);
      const before=Buffer.from(bytes);assert.equal(f(wasm.arena.words),1);assert.equal(unpackNativeIntegerArena(wasm,bytes),true);
      record(before,Buffer.from(bytes),1);
    }
    execute(dir,name+"-wide-coordinates",c);
  }
  const prepared=prepareNativeIntegerArena(p,"normalize",{x:{tag:"ok",value:r0}},{target:"wasm"}),slots=prepared.artifact.arena.parameters;
  assert.equal(slots.find(p=>p.path.join(".")==="$case.ok.price").bits,1024);
  assert.equal(slots.find(p=>p.path.join(".")==="$case.ok.quantity").bits,512);
  assert.equal(slots.find(p=>p.path.join(".")==="$case.error").bits,0);
  const a=compileNativeIntegerArena(p,"amount",{argumentBits:{x:recordBits},target:"wasm"});
  assert.throws(()=>packNativeIntegerArena(a,{x:{...r0,price:1n<<1024n}}),/capacity/);
});

test("exact wide collections execute variable-length typed pipelines and finite-horizon folds in one arena",{skip:!canRun},async t=>{
  const {runNativeProgram}=await import("../src/native-language.mjs");
  const {nativeEqual}=await import("../src/native-values.mjs");
  const {compileNativeMachine}=await import("../src/native-machine.mjs");
  const {compileNativeIntegerArena,prepareNativeIntegerArena,packNativeIntegerArena,unpackNativeIntegerArena}=await import("../src/native-integer-arena.mjs");
  const dir=mkdtempSync(join(tmpdir(),"gs-wide-collections-"));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  writeFileSync(join(dir,"check.c"),harness);execFileSync("gcc",["-O2",join(dir,"check.c"),"-o",join(dir,"check")]);
  const R="record(n:int,m:int,flag:bool)",C="choice(error:int,ok:"+R+",retry:int)";
  const p=compileNative([
    "fn eligible(v:int)=v>=0;",
    "fn selected(xs:ints)=filter_ints(xs,fn(v)=>eligible(v));",
    "fn pipeline(xs:ints)=sum(filter_ints(map_ints(selected(xs),fn(v,i)=>v*v+i),fn(v,i)=>v>i),fn(v,i)=>v+i);",
    "fn products(xs:ints)=map_ints(selected(xs),fn(v,i)=>v*v-i);",
    "fn pair(xs:ints)=fold(xs,record(total:0,maximum:0),fn(a,v)=>record(total:a.total+v,maximum:v>a.maximum?v:a.maximum));",
    "fn recurrence(xs:ints)=fold(xs,1,fn(a,v)=>a*v+1);",
    "fn transfer(xs:ints)=fold(xs,record(a:1,b:2),fn(s,v)=>record(a:s.b+v,b:s.a+s.b));",
    "fn sums(xs:ints)=record(n:count(xs,fn(v)=>v>0),total:sum(xs,fn(v)=>v));",
    "fn join_values(xs:ints,ys:ints)=ints_concat(xs,ys);",
    "fn replace(xs:ints,i:int,v:int)=ints_set(xs,i,v);",
    "fn pick(xs:ints,i:int)=ints_get(xs,i,-7);",
    "fn compare(xs:ints,ys:ints)=xs==ys;",
    "fn different(xs:ints,ys:ints)=xs!=ys;",
    "fn choose(xs:ints,ys:ints,c:bool)=c?xs:ys;",
    "fn has(xs:ints)=any(xs,fn(v)=>v<0);",
    "fn records(xs:seq("+R+"),k:int)=map(filter(xs,fn(r)=>r.flag),fn(r,i)=>record(n:r.n*k+i,m:r.m,flag:!r.flag));",
    "fn score(xs:seq("+R+"),k:int)=sum(map(filter(xs,fn(r)=>r.flag),fn(r,i)=>r.n*r.m*k+i),fn(v,i)=>v+i);",
    "fn events(xs:seq("+C+"))=map(xs,fn(r)=>match(r,error(e):-e,ok(v):v.n+v.m,retry(e):e));",
    "fn equal_events(xs:seq("+C+"),ys:seq("+C+"))=xs==ys;",
    "fn keep(xs:ints)=xs;",
    "fn local_value(x:int,i:int)=ints_get(ints_set(ints(x,7),1,x*x),i,9);"
  ].join("\n"));
  const B=(1n<<129n)-1n,values=[0n,-B,B,65535n,-65536n,1n<<100n,-3n,5n],
    lists=[[],[0n],[B],values,values.slice(1,5),[-B,-1n,-5n]],
    rows=values.map((n,i)=>({n,m:n-3n,flag:i%3!==1})),
    events=[{tag:"error",value:B},{tag:"ok",value:rows[1]},{tag:"retry",value:-B},{tag:"ok",value:rows[2]}],
    tests=[
      ["pipeline",lists.map(xs=>({xs}))],["products",lists.map(xs=>({xs}))],
      ["pair",lists.map(xs=>({xs}))],["recurrence",lists.map(xs=>({xs}))],
      ["transfer",lists.map(xs=>({xs}))],["sums",lists.map(xs=>({xs}))],
      ["join_values",lists.map((xs,i)=>({xs,ys:lists[(i+1)%lists.length]}))],
      ["replace",[-(1n<<139n),-1n,0n,3n,7n,8n,1n<<139n].flatMap(i=>[{xs:values,i,v:1n<<140n},{xs:[],i,v:1n<<140n}])],
      ["pick",[-(1n<<139n),-1n,0n,3n,7n,8n,1n<<139n].flatMap(i=>[{xs:values,i},{xs:[],i}])],
      ["compare",lists.flatMap(xs=>lists.map(ys=>({xs,ys})))],
      ["different",lists.flatMap(xs=>lists.map(ys=>({xs,ys})))],
      ["choose",lists.map((xs,i)=>({xs,ys:lists[(i+1)%lists.length],c:i%2===0}))],
      ["has",lists.map(xs=>({xs}))],
      ["records",[[],rows,rows.slice(1,3)].map(xs=>({xs,k:-(1n<<130n)}))],
      ["score",[[],rows,rows.slice(1,3)].map(xs=>({xs,k:-(1n<<130n)}))],
      ["events",[[],events,events.slice(1)].map(xs=>({xs}))],
      ["equal_events",[[],events,events.slice(1)].flatMap(xs=>[[],events,events.slice(1)].map(ys=>({xs,ys})))],
      ["keep",lists.map(xs=>({xs}))]
    ];
  for(const [name,inputs] of tests){
    const options={argumentBits:144,collectionLengths:12},
      wasm=compileNativeIntegerArena(p,name,{...options,target:"wasm"}),
      machine=compileNativeMachine(p,name,{integerArena:options}),
      memory=new WebAssembly.Memory({initial:Math.max(1,Math.ceil(wasm.arena.bytes/65536))}),
      bytes=new Uint8Array(memory.buffer,0,wasm.arena.bytes),
      run=new WebAssembly.Instance(new WebAssembly.Module(wasm.bytes),{env:{memory}}).exports[wasm.entry],
      c={machine,records:[]},size=wasm.arena.bytes;
    assert.equal(wasm.arena.collectionLayout,"gs-code/packed-exact-sequences-v1");
    assert.deepEqual(machine.arena,wasm.arena);
    function record(before,after,value,status=0,span=size){
      const data=Buffer.concat([u32(size),u32(1),u64(span),u64(value),u64(status),u64(wasm.arena.words),before,after]);
      c.records.push(Buffer.concat([u32(machine.entrypoints[machine.entry]),data]));
    }
    for(const args of inputs){
      bytes.set(packNativeIntegerArena(wasm,args));
      const before=Buffer.from(bytes);
      assert.equal(run(wasm.arena.words),1,name);
      assert.ok(nativeEqual(unpackNativeIntegerArena(wasm,bytes),runNativeProgram(p,name,args)),name);
      record(before,Buffer.from(bytes),1);
    }
    const argument=wasm.arena.parameters.find(p=>p.maxCount!==undefined),bad=packNativeIntegerArena(wasm,inputs[0]);
    new DataView(bad.buffer).setUint32(2*argument.offset,argument.maxCount+1,true);
    bytes.set(bad);assert.equal(run(wasm.arena.words),0);assert.deepEqual(bytes,bad);
    record(Buffer.from(bad),Buffer.from(bad),0);
    record(Buffer.from(bad),Buffer.from(bad),0,1,size-1);
    if(argument.shape.coordinates.some(c=>c.maxTag!==undefined)){
      const good=inputs.find(a=>a[argument.name].length>0),raw=packNativeIntegerArena(wasm,good),
        tag=argument.shape.coordinates.find(c=>c.maxTag!==undefined);
      new DataView(raw.buffer).setUint16(2*(argument.offset+2+tag.offset+1),tag.maxTag+1,true);
      bytes.set(raw);assert.equal(run(wasm.arena.words),0);assert.deepEqual(bytes,raw);record(Buffer.from(raw),Buffer.from(raw),0);
    }
    execute(dir,name+"-wide-collection",c);
    if(["pipeline","products","score"].includes(name)){
      const plain=compileNativeIntegerArena(p,name,{...options,fuseCollections:false,target:"wasm"}),
        pm=new WebAssembly.Memory({initial:Math.max(1,Math.ceil(plain.arena.bytes/65536))}),
        pb=new Uint8Array(pm.buffer,0,plain.arena.bytes),pr=new WebAssembly.Instance(new WebAssembly.Module(plain.bytes),{env:{memory:pm}}).exports[plain.entry];
      assert.ok(wasm.arena.fusedProducers>0);assert.equal(plain.arena.fusedProducers,0);
      for(const args of inputs){
        pb.set(packNativeIntegerArena(plain,args));assert.equal(pr(plain.arena.words),1);
        assert.ok(nativeEqual(unpackNativeIntegerArena(plain,pb),runNativeProgram(p,name,args)));
      }
    }
  }
  const prepared=prepareNativeIntegerArena(p,"score",{xs:rows,k:1n<<150n},{target:"wasm"});
  assert.equal(prepared.artifact.arena.parameters.find(p=>p.name==="xs").maxCount,rows.length);
  const narrow=compileNativeIntegerArena(p,"keep",{argumentBits:128,collectionLengths:2,target:"wasm"});
  assert.throws(()=>packNativeIntegerArena(narrow,{xs:[B]}),/bit capacity/);
  assert.throws(()=>packNativeIntegerArena(narrow,{xs:[0n,0n,0n]}),/collection capacity/);
  const small=compileNativeIntegerArena(p,"pipeline",{argumentBits:144,collectionLengths:16,target:"wasm"}),
    large=compileNativeIntegerArena(p,"pipeline",{argumentBits:144,collectionLengths:16384,target:"wasm"}),
    largePlain=compileNativeIntegerArena(p,"pipeline",{argumentBits:144,collectionLengths:16384,fuseCollections:false,target:"wasm"});
  assert.equal(small.arena.kernels,large.arena.kernels);
  assert.equal(small.arena.stages.length,large.arena.stages.length);
  assert.ok(large.bytes.length<small.bytes.length*2);
  assert.ok(large.arena.bytes<largePlain.arena.bytes/2);
  const local=compileNativeIntegerArena(p,"local_value",{argumentBits:144,target:"wasm"});
  assert.equal(local.arena.collectionLayout,undefined,"finite local view must retain fixed projection");
});

test("recursive exact arenas share nested GS collection kernels and preserve active variable values",{skip:!canRun},async t=>{
  const {runNativeProgram}=await import("../src/native-language.mjs");
  const {nativeEqual}=await import("../src/native-values.mjs");
  const {compileNativeIntegerArena,prepareNativeIntegerArena,packNativeIntegerArena,unpackNativeIntegerArena}=await import("../src/native-integer-arena.mjs");
  const {exactArgumentShape}=await import("../src/native-exact-layout.mjs");
  const dir=mkdtempSync(join(tmpdir(),"gs-recursive-arena-"));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  writeFileSync(join(dir,"check.c"),harness);execFileSync("gcc",["-O2",join(dir,"check.c"),"-o",join(dir,"check")]);
  const R="record(label:text,rows:seq(ints),n:int)",C="choice(error:text,ok:"+R+",retry:ints)",
    A="record(rows:ints,x:int)";
  const p=compileNative([
    "fn row_sums(xs:seq(ints))=map(xs,fn(r,i)=>sum(r,fn(v,j)=>v*v+i+j));",
    "fn grand_total(xs:seq(ints))=sum(xs,fn(r,i)=>sum(r,fn(v,j)=>v+i+j));",
    "fn flatten(xs:seq(ints))=fold(xs,ints(),fn(a,r)=>ints_concat(a,r));",
    "fn guarded_flatten(xs:seq(ints))=fold(xs,ints(9),fn(a,r,i)=>i>=1?ints_concat(a,r):a);",
    "fn flat_pipeline(xs:seq(ints))=fold(map(filter(xs,fn(r)=>ints_len(r)>0),fn(r,i)=>map_ints(r,fn(v,j)=>v+i+j)),ints(),fn(a,r)=>ints_concat(a,r));",
    "fn nested(xs:seq(ints))=map(filter(xs,fn(r)=>ints_len(r)>1),fn(r,i)=>map_ints(r,fn(v,j)=>v*v+i+j));",
    "fn builder(xs:ints)=fold(xs,seq(ints),fn(a,v)=>seq_concat(a,seq(ints,ints(v,v*v))));",
    "fn select_row(xs:seq(ints),i:int)=seq_get(xs,i,ints(7));",
    "fn replace_row(xs:seq(ints),i:int,v:ints)=seq_set(xs,i,v);",
    "fn equal_rows(xs:seq(ints),ys:seq(ints))=xs==ys;",
    "fn report(o:"+R+")=record(label:text_concat(o.label,\"!\"),rows:map(o.rows,fn(r)=>map_ints(r,fn(v)=>v+o.n)),n:grand_total(o.rows));",
    "fn equal_report(x:"+R+",y:"+R+")=x==y;",
    "fn choose(x:"+C+")=match(x,error(t):text_len(t),ok(r):grand_total(r.rows)+r.n,retry(v):sum(v,fn(n)=>n));",
    "fn make(o:"+R+",c:bool)=c?variant("+C+",\"ok\",o):variant("+C+",\"error\",o.label);",
    "fn equal_choice(x:"+C+",y:"+C+")=x==y;",
    "fn stable(xs:ints,a:"+A+")=fold(xs,a,fn(s,v)=>record(rows:ints_set(s.rows,0,v),x:s.x));",
    "fn text_join(xs:seq(text))=fold(xs,\"\",fn(a,v)=>text_concat(a,v));",
    "fn slice(x:text,a:int,b:int)=text_slice(x,a,b);",
    "fn character(x:text,i:int)=text_at(x,i);",
    "fn text_sum(x:text)=fold(x,0,fn(a,v,i)=>a+v+i);",
    "fn text_equal(x:text,y:text)=x==y;"
  ].join("\n"));
  const B=(1n<<200n)-1n,rows=[[B,3n],[],[-B,7n,5n],[0n]],lists=[[],[[]],rows,rows.slice(0,1),rows.slice(2)],
    text="A中文\u0000\ud83d\ude42\ud800Z",report={label:text,rows,n:B},other={label:"other",rows:[[-B]],n:-B},
    reports=[report,other,{label:"",rows:[],n:0n},{...report,rows:[...rows.slice(0,3),[1n]]}],
    choices=[{tag:"error",value:text},{tag:"retry",value:[B,-3n]},{tag:"ok",value:report},{tag:"ok",value:other}],
    indices=[-(1n<<220n),-1n,0n,1n,3n,7n,1n<<220n],
    examples=[
      ["row_sums",lists.map(xs=>({xs}))],["grand_total",lists.map(xs=>({xs}))],
      ["flatten",lists.map(xs=>({xs}))],["guarded_flatten",lists.map(xs=>({xs}))],
      ["flat_pipeline",lists.map(xs=>({xs}))],
      ["nested",lists.map(xs=>({xs}))],["builder",[[],[B],[-B,0n,7n]].map(xs=>({xs}))],
      ["select_row",indices.flatMap(i=>[{xs:rows,i},{xs:[],i}])],
      ["replace_row",indices.flatMap(i=>[{xs:rows,i,v:[B,5n,9n,10n]},{xs:[],i,v:[-B]}])],
      ["equal_rows",lists.flatMap(xs=>lists.map(ys=>({xs,ys})))],
      ["report",reports.map(o=>({o}))],["equal_report",reports.flatMap(x=>reports.map(y=>({x,y})))],
      ["choose",choices.map(x=>({x}))],["make",reports.flatMap(o=>[false,true].map(c=>({o,c})))],
      ["equal_choice",choices.flatMap(x=>choices.map(y=>({x,y})))],
      ["stable",[[],[B,-B,5n]].flatMap(xs=>[{xs,a:{rows:[1n,2n],x:B}},{xs,a:{rows:[],x:-B}}])],
      ["text_join",[[],[""],["A","中文","\u0000\ud83d\ude42",text]].map(xs=>({xs}))],
      ["slice",indices.flatMap(a=>indices.map(b=>({x:text,a,b})))],
      ["character",indices.map(i=>({x:text,i}))],["text_sum",["",text,"\ud83d\ude42","\ud800"].map(x=>({x}))],
      ["text_equal",["",text,"\ud800","中文"].flatMap(x=>["",text,"\ud800","中文"].map(y=>({x,y})))]
    ];
  for(const [name,inputs] of examples){
    const options={argumentBits:224,collectionLengths:16},
      wasm=compileNativeIntegerArena(p,name,{...options,target:"wasm"}),
      machine=compileNativeIntegerArena(p,name,options),size=wasm.arena.bytes,
      memory=new WebAssembly.Memory({initial:Math.max(1,Math.ceil(size/65536))}),bytes=new Uint8Array(memory.buffer,0,size),
      run=new WebAssembly.Instance(new WebAssembly.Module(wasm.bytes),{env:{memory}}).exports[wasm.entry],c={machine,records:[]};
    assert.deepEqual(machine.arena,wasm.arena);
    assert.equal(wasm.arena.collectionLayout,"gs-code/packed-exact-sequences-v2");
    if(name==="flat_pipeline")assert.ok(wasm.arena.fusedProducers>=2);
    function record(before,after,value,status=0,span=size){
      const data=Buffer.concat([u32(size),u32(1),u64(span),u64(value),u64(status),u64(wasm.arena.words),before,after]);
      c.records.push(Buffer.concat([u32(machine.entrypoints[machine.entry]),data]));
    }
    for(const args of inputs){
      bytes.set(packNativeIntegerArena(wasm,args));const before=Buffer.from(bytes);
      assert.equal(run(wasm.arena.words),1,name);
      assert.ok(nativeEqual(unpackNativeIntegerArena(wasm,bytes),runNativeProgram(p,name,args)),name);
      record(before,Buffer.from(bytes),1);
    }
    const arg=wasm.arena.parameters[0];
    if(arg.maxCount!==undefined&&arg.shape.kind==="sequence"){
      const args=inputs.find(a=>a[arg.name].length>0),raw=packNativeIntegerArena(wasm,args),view=new DataView(raw.buffer);
      view.setUint32(2*(arg.offset+2),arg.shape.maxCount+1,true);
      bytes.set(raw);assert.equal(run(wasm.arena.words),0);assert.deepEqual(bytes,raw);
      record(Buffer.from(raw),Buffer.from(raw),0);
    }
    if(arg.shape.kind==="choice"&&arg.maxCount===undefined){
      const raw=packNativeIntegerArena(wasm,inputs[0]),view=new DataView(raw.buffer);
      view.setUint16(2*(arg.offset+1),arg.shape.tag.maxTag+1,true);
      bytes.set(raw);assert.equal(run(wasm.arena.words),0);assert.deepEqual(bytes,raw);
      record(Buffer.from(raw),Buffer.from(raw),0);
    }
    if(arg.type==="text"){
      const raw=packNativeIntegerArena(wasm,inputs.find(a=>a[arg.name].length>0)),view=new DataView(raw.buffer);
      view.setUint32(2*arg.offset,arg.maxCount+1,true);
      assert.equal(arg.shape.words,1);
      bytes.set(raw);assert.equal(run(wasm.arena.words),0);assert.deepEqual(bytes,raw);
      record(Buffer.from(raw),Buffer.from(raw),0);
    }
    execute(dir,name+"-recursive",c);
  }
  const shape=exactArgumentShape(p.functions.find(f=>f.name==="choose").parameters[0].type,224,16);
  assert.equal(shape.words,shape.tag.words+Math.max(...shape.cases.map(c=>c.shape.words)));
  assert.ok(shape.cases.every(c=>c.offset===shape.tag.words));
  const prepared=prepareNativeIntegerArena(p,"report",{o:report},{target:"wasm"}),
    field=prepared.artifact.arena.parameters[0].shape.fields.find(f=>f.name==="rows").shape;
  assert.equal(field.maxCount,rows.length);assert.equal(field.element.maxCount,3);
  assert.equal(field.element.element.coordinates[0].bits,200);
  const narrow=compileNativeIntegerArena(p,"flatten",{target:"wasm",argumentBits:{xs:{"$item":224}},collectionLengths:{xs:{"":4,"$item":2}}});
  assert.throws(()=>packNativeIntegerArena(narrow,{xs:[[1n,2n,3n]]}),/collection capacity/);
  const wide=compileNativeIntegerArena(p,"grand_total",{target:"wasm",argumentBits:224,collectionLengths:{xs:{"":256,"$item":256}}}),
    small=compileNativeIntegerArena(p,"grand_total",{target:"wasm",argumentBits:224,collectionLengths:{xs:{"":16,"$item":16}}});
  assert.equal(wide.arena.kernels,small.arena.kernels);
  assert.ok(wide.bytes.length<small.bytes.length*2);
});

test("compact exact directories admit ragged rows, relocate their payloads and bound flattened results",{skip:!canRun},async t=>{
  const {runNativeProgram}=await import("../src/native-language.mjs");
  const {nativeEqual}=await import("../src/native-values.mjs");
  const {exactArgumentShape,compactAggregateCount,ExactArenaCapacityError}=await import("../src/native-exact-layout.mjs");
  const {compileNativeIntegerArena,prepareNativeIntegerArena,packNativeIntegerArena,unpackNativeIntegerArena,createNativeIntegerExecutor}=await import("../src/native-integer-arena.mjs");
  const dir=mkdtempSync(join(tmpdir(),"gs-ragged-machine-"));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  writeFileSync(join(dir,"check.c"),harness);execFileSync("gcc",["-O2",join(dir,"check.c"),"-o",join(dir,"check")]);
  const p=compileNative([
    "fn total(xs:seq(ints))=sum(xs,fn(r,i)=>sum(r,fn(v,j)=>v+i+j));",
    "fn flatten(xs:seq(ints))=fold(xs,ints(),fn(a,r)=>ints_concat(a,r));",
    "fn pipeline(xs:seq(ints))=fold(map(filter(xs,fn(r)=>ints_len(r)>0),fn(r,i)=>map_ints(r,fn(v)=>v+i)),ints(11),fn(a,r)=>ints_concat(a,r));",
    "fn pick(xs:seq(ints),i:int)=seq_get(xs,i,ints(-7));",
    "fn identity(xs:seq(ints))=xs;",
    "fn same(xs:seq(ints),ys:seq(ints))=xs==ys;",
    "fn different(xs:seq(ints),ys:seq(ints))=xs!=ys;",
    "fn joined(xs:seq(ints),ys:seq(ints))=seq_concat(xs,ys);",
    "fn replaced(xs:seq(ints),i:int,v:ints)=seq_set(xs,i,v);",
    "fn wrapped(xs:seq(ints))=record(rows:xs,n:sum(xs,fn(r)=>ints_len(r)));",
    "fn relocated(xs:seq(ints))=let r=record(rows:xs,n:0) in r.rows;",
    "fn captured(xs:seq(ints),ys:ints)=map(ys,fn(v)=>record(rows:xs,n:v));",
    "fn texts(xs:seq(text))=fold(xs,\"\",fn(a,r)=>text_concat(a,r));",
    "fn records(xs:seq(seq(record(n:int,b:bool))))=sum(xs,fn(r)=>sum(r,fn(v)=>v.b?v.n:0));"
  ].join("\n"));
  const B=1n<<125n,full=Array.from({length:64},(_,j)=>B+BigInt(j)),
    xs=Array.from({length:32},(_,i)=>i===17?full:i%3===0?[-B]:[]),
    ys=xs.map((r,i)=>i===17?[...r.slice(0,-1),-B]:r),
    rows=[[],[[]],xs,ys,xs.slice(0,12),[[-B]]],
    text=["","中文","\u0000\ud800","😀","", "x".repeat(64)],
    typed=xs.map(r=>r.map((n,i)=>({n,b:i%2===0}))),
    lengthSpec={"":32,"$item":64},
    cases=[
      ["total",rows.map(xs=>({xs}))],["flatten",rows.map(xs=>({xs}))],["pipeline",rows.map(xs=>({xs}))],
      ["pick",[-(1n<<130n),-1n,0n,17n,31n,32n,1n<<130n].map(i=>({xs,i}))],
      ["identity",rows.map(xs=>({xs}))],
      ["same",rows.flatMap(xs=>[[],ys,xs].map(ys=>({xs,ys})))],
      ["different",rows.flatMap(xs=>[[],ys,xs].map(ys=>({xs,ys})))],
      ["joined",[{xs,ys},{xs:[],ys:xs},{xs,ys:[]}]],
      ["replaced",[-1n,0n,17n,32n].map(i=>({xs,i,v:[-B,1n]}))],
      ["wrapped",rows.map(xs=>({xs}))],["relocated",rows.map(xs=>({xs}))],
      ["captured",[{xs,ys:[-7n,2n]},{xs:[],ys:[1n]},{xs,ys:[]}]],
      ["texts",[{xs:text},{xs:[]},{xs:["",""]},{xs:[text[5]]}]],
      ["records",[{xs:typed},{xs:[]},{xs:[[]]}]]
    ];
  for(const [name,inputs] of cases){
    const options={argumentBits:144,collectionLengths:name==="same"||name==="different"||name==="joined"?
      {xs:lengthSpec,ys:lengthSpec}:name==="captured"?{xs:lengthSpec,ys:4}:name==="replaced"?{xs:lengthSpec,v:8}:{xs:lengthSpec},
      compactInputs:{xs:2048,...(name==="joined"?{ys:2048}:{})}},
      wasm=compileNativeIntegerArena(p,name,{...options,target:"wasm"}),
      machine=compileNativeIntegerArena(p,name,options),size=wasm.arena.bytes,
      memory=new WebAssembly.Memory({initial:Math.ceil(size/65536)}),buf=new Uint8Array(memory.buffer,0,size),
      run=new WebAssembly.Instance(new WebAssembly.Module(wasm.bytes),{env:{memory}}).exports[wasm.entry],c={machine,records:[]};
    assert.equal(wasm.arena.collectionLayout,"gs-code/packed-exact-sequences-v3");
    assert.deepEqual(machine.arena,wasm.arena);
    function record(before,after,value,status=0,span=size){
      const data=Buffer.concat([u32(size),u32(1),u64(span),u64(value),u64(status),u64(wasm.arena.words),before,after]);
      c.records.push(Buffer.concat([u32(machine.entrypoints[machine.entry]),data]));
    }
    for(const args of inputs){
      buf.set(packNativeIntegerArena(wasm,args));const before=Buffer.from(buf);
      assert.equal(run(wasm.arena.words),1,name);
      assert.ok(nativeEqual(unpackNativeIntegerArena(wasm,buf),runNativeProgram(p,name,args)),name);
      record(before,Buffer.from(buf),1);
    }
    if(name==="flatten"||name==="pipeline"){
      const source=wasm.arena.parameters[0];
      assert.equal(wasm.arena.result.maxCount,source.aggregateCount+(name==="pipeline"?1:0));
      assert.ok(source.aggregateCount<32*64);
    }
    if(name==="total"||name==="identity"){
      const arg=wasm.arena.parameters[0],base=arg.offset,header=arg.compact.directoryWords;
      const valid=packNativeIntegerArena(wasm,{xs});
      const mutations=[
        v=>v.setUint32(2*base,arg.maxCount+1,true),
        v=>v.setUint32(2*(base+2),1,true),
        v=>v.setUint32(2*(base+4),1,true),
        v=>v.setUint32(2*(base+6),0,true),
        v=>v.setUint32(2*(base+2+2*xs.length),arg.compact.payloadWords+1,true),
        v=>v.setUint32(2*(base+header),arg.shape.maxCount+1,true),
        v=>v.setUint16(2*(base+header+2),2,true)
      ];
      for(const mutate of mutations){
        const bad=valid.slice();mutate(new DataView(bad.buffer));
        buf.set(bad);assert.equal(run(wasm.arena.words),0,name);
        assert.deepEqual(buf,bad);record(Buffer.from(bad),Buffer.from(bad),0);
        assert.throws(()=>unpackNativeIntegerArena(wasm,buf),/not published/);
      }
      record(Buffer.from(valid),Buffer.from(valid),0,1,size-1);
    }
    execute(dir,name+"-compact",c);
  }
  // Independently exhaust the small capacity inequality against all
  // feasible row counts and total element counts.
  for(let outer=0;outer<=6;outer++)for(let inner=0;inner<=6;inner++)for(let budget=0;budget<=60;budget++){
    const shape=exactArgumentShape("seq(ints)",16,{"":outer,"$item":inner},budget);
    let expected=0;
    for(let n=0;n<=outer;n++)for(let count=0;count<=n*inner;count++)
      if(2*n+2*count<=budget)expected=Math.max(expected,count);
    assert.equal(compactAggregateCount(shape),expected);
  }
  const args={xs},prepared=prepareNativeIntegerArena(p,"flatten",args,{target:"wasm",growMemory:true,inputOnly:true}),
    padded=prepareNativeIntegerArena(p,"flatten",args,{target:"wasm",growMemory:true,inputOnly:true,compactInputs:{}});
  assert.equal(prepared.artifact.arena.collectionLayout,"gs-code/packed-exact-sequences-v3");
  assert.ok(prepared.bytes.length<padded.bytes.length/8);
  assert.ok(prepared.artifact.arena.bytes<padded.artifact.arena.bytes/8);
  // The logical rectangle cannot fit even in the full 32-bit byte
  // address space. Its eliminated producer must not be allocated.
  const hugeOptions={target:"wasm",argumentBits:128,collectionLengths:{xs:{"":65536,"$item":65536}},compactInputs:{xs:128}},
    huge=compileNativeIntegerArena(p,"pipeline",hugeOptions),tiny={xs:[[1n,2n],[],[3n]]},
    mem=new WebAssembly.Memory({initial:Math.ceil(huge.arena.bytes/65536)}),
    region=new Uint8Array(mem.buffer,0,huge.arena.bytes);
  region.set(packNativeIntegerArena(huge,tiny));
  const executeHuge=new WebAssembly.Instance(new WebAssembly.Module(huge.bytes),{env:{memory:mem}}).exports[huge.entry];
  assert.equal(executeHuge(huge.arena.words),1);
  assert.deepEqual(unpackNativeIntegerArena(huge,region),runNativeProgram(p,"pipeline",tiny));
  assert.equal(huge.arena.fusedProducers,2);
  assert.equal(huge.arena.result.maxCount,huge.arena.parameters[0].aggregateCount+1);
  // Owned compact directories also make the unfused materialized
  // route viable. Neither route allocates a rectangular intermediate.
  const staged=compileNativeIntegerArena(p,"pipeline",{...hugeOptions,fuseCollections:false}),
    stagedMemory=new WebAssembly.Memory({initial:Math.ceil(staged.arena.bytes/65536)}),
    stagedRegion=new Uint8Array(stagedMemory.buffer,0,staged.arena.bytes);
  stagedRegion.set(packNativeIntegerArena(staged,tiny));
  const executeStaged=new WebAssembly.Instance(new WebAssembly.Module(staged.bytes),{env:{memory:stagedMemory}}).exports[staged.entry];
  assert.equal(executeStaged(staged.arena.words),1);
  assert.deepEqual(unpackNativeIntegerArena(staged,stagedRegion),runNativeProgram(p,"pipeline",tiny));
  assert.equal(staged.arena.fusedProducers,0);
  assert.ok(staged.arena.stages.filter(v=>["filter","map"].includes(v.kind)).every(v=>v.compact));
  assert.ok(staged.arena.bytes<8*1024*1024);
  const hint=compileNativeIntegerArena(p,"total",{target:"wasm",argumentBits:144,collectionLengths:{xs:lengthSpec},compactInputs:{xs:16}});
  assert.throws(()=>packNativeIntegerArena(hint,args),ExactArenaCapacityError);
  const resident=createNativeIntegerExecutor(p,"total");
  const expanded=xs.map((r,i)=>i===18||i===19?full:r);
  for(const xs of [rows[2],rows[2],expanded,rows[2],expanded])
    assert.equal(resident.run({xs}),runNativeProgram(p,"total",{xs}));
  assert.equal(resident.stats.compilations,2);
  assert.ok(resident.stats.capacityMisses>0);
});

test("recursive compact GS directories preserve nested extents and owned transformations",{skip:!canRun},async t=>{
  const {runNativeProgram}=await import("../src/native-language.mjs");
  const {nativeEqual}=await import("../src/native-values.mjs");
  const {compileNativeIntegerArena,prepareNativeIntegerArena,packNativeIntegerArena,unpackNativeIntegerArena}=await import("../src/native-integer-arena.mjs");
  const dir=mkdtempSync(join(tmpdir(),"gs-deep-compact-"));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  writeFileSync(join(dir,"check.c"),harness);execFileSync("gcc",["-O2",join(dir,"check.c"),"-o",join(dir,"check")]);
  const T="seq(seq(ints))",R="record(rows:"+T+",n:int)",C="choice(error:text,ok:"+R+")";
  const p=compileNative([
    "fn total(xs:"+T+")=sum(xs,fn(r,i)=>sum(r,fn(v,j)=>sum(v,fn(n,k)=>n+i+j+k)));",
    "fn identity(xs:"+T+")=xs;",
    "fn equal(xs:"+T+",ys:"+T+")=xs==ys;",
    "fn filter_rows(xs:"+T+")=filter(xs,fn(r,i)=>seq_len(r)>0&&i>=1);",
    "fn wrapped(xs:"+T+")=record(rows:xs,n:total(xs));",
    "fn relocated(xs:"+T+")=let r=record(rows:xs,n:0) in r.rows;",
    "fn alternative(xs:"+T+")=variant("+C+",\"ok\",wrapped(xs));",
    "fn observe(x:"+C+")=match(x,error(t):text_len(t),ok(r):total(r.rows)+r.n);",
    "fn selected(xs:seq(ints))=filter(xs,fn(r,i)=>ints_len(r)>0&&i>=1);",
    "fn changed(xs:seq(ints))=map(xs,fn(r,i)=>map_ints(r,fn(v,j)=>v+i+j));",
    "fn combined(xs:seq(ints))=map(filter(xs,fn(r)=>ints_len(r)>0),fn(r,i)=>map_ints(r,fn(v,j)=>v+i+j));",
    "fn joined(xs:seq(ints),ys:seq(ints))=seq_concat(xs,ys);",
    "fn replaced(xs:seq(ints),i:int)=seq_set(xs,i,ints(7,8));",
    "fn chosen(xs:seq(ints),ys:seq(ints),b:bool)=b?xs:ys;"
  ].join("\n"));
  const B=1n<<120n,flat=Array.from({length:32},(_,j)=>B+BigInt(j)),
    rows=Array.from({length:24},(_,i)=>i===13?flat:i%4===0?[-B]:[]),
    deep=Array.from({length:20},(_,i)=>i===13?rows:i%4===0?[[B]]:[]),
    altered=deep.map((r,i)=>i===13?[...r.slice(0,-1),[B]]:r),
    short=deep.slice(0,4),shortRows=rows.slice(0,4);
  const cases=[
    ["total",[{xs:deep},{xs:short},{xs:[]},{xs:[[]]}]],
    ["identity",[{xs:deep},{xs:short},{xs:[]}]],
    ["equal",[{xs:deep,ys:deep},{xs:deep,ys:altered},{xs:[],ys:deep},{xs:short,ys:short}]],
    ["filter_rows",[{xs:deep},{xs:short},{xs:[]}]],
    ["wrapped",[{xs:deep},{xs:short},{xs:[]}]],
    ["relocated",[{xs:deep},{xs:short},{xs:[]}]],
    ["alternative",[{xs:deep},{xs:short},{xs:[]}]],
    ["observe",[{x:{tag:"ok",value:{rows:deep,n:B}}},{x:{tag:"ok",value:{rows:short,n:-B}}},{x:{tag:"error",value:"\u0000中文"}}]],
    ["selected",[{xs:rows},{xs:shortRows},{xs:[]}]],
    ["changed",[{xs:rows},{xs:shortRows},{xs:[]}]],
    ["combined",[{xs:rows},{xs:shortRows},{xs:[]}]],
    ["joined",[{xs:rows,ys:rows},{xs:[],ys:rows},{xs:rows,ys:[]}]],
    ["replaced",[-1n,0n,13n,23n,24n,1n<<130n].map(i=>({xs:rows,i}))],
    ["chosen",[{xs:rows,ys:rows,b:true},{xs:shortRows,ys:rows,b:false},{xs:[],ys:rows,b:true}]]
  ];
  const deepLengths={"":20,"$item":24,"$item.$item":32},
    deepBudget={"":4096,"$item":1024},rowLengths={"":24,"$item":32};
  for(const [name,inputs] of cases){
    const deepCase=["total","identity","equal","filter_rows","wrapped","relocated","alternative","observe"].includes(name);
    const options=name==="observe"?{
      argumentBits:144,collectionLengths:{x:{"$case.error":32,"$case.ok.rows":20,"$case.ok.rows.$item":24,"$case.ok.rows.$item.$item":32}},
      compactInputs:{x:{"$case.ok.rows":4096,"$case.ok.rows.$item":1024}}
    }:{argumentBits:144,
      collectionLengths:name==="equal"?{xs:deepLengths,ys:deepLengths}:["joined","chosen"].includes(name)?{xs:rowLengths,ys:rowLengths}:{xs:deepCase?deepLengths:rowLengths},
      compactInputs:{xs:deepCase?deepBudget:1024,...(name==="equal"?{ys:deepBudget}:["joined","chosen"].includes(name)?{ys:1024}:{})}};
    const wasm=compileNativeIntegerArena(p,name,{...options,target:"wasm"}),machine=compileNativeIntegerArena(p,name,options),
      size=wasm.arena.bytes,memory=new WebAssembly.Memory({initial:Math.ceil(size/65536)}),buf=new Uint8Array(memory.buffer,0,size),
      run=new WebAssembly.Instance(new WebAssembly.Module(wasm.bytes),{env:{memory}}).exports[wasm.entry],c={machine,records:[]};
    assert.deepEqual(machine.arena,wasm.arena);
    if(deepCase)assert.equal(wasm.arena.collectionLayout,"gs-code/packed-exact-sequences-v4");
    if(["filter_rows","selected","changed","combined","joined","replaced","chosen"].includes(name))assert.ok(wasm.arena.result.compact,name);
    function record(before,after,value){
      const data=Buffer.concat([u32(size),u32(1),u64(size),u64(value),u64(0),u64(wasm.arena.words),before,after]);
      c.records.push(Buffer.concat([u32(machine.entrypoints[machine.entry]),data]));
    }
    for(const args of inputs){
      buf.set(packNativeIntegerArena(wasm,args));const before=Buffer.from(buf);
      assert.equal(run(wasm.arena.words),1,name);
      assert.ok(nativeEqual(unpackNativeIntegerArena(wasm,buf),runNativeProgram(p,name,args)),name);
      record(before,Buffer.from(buf),1);
    }
    if(name==="identity"){
      const arg=wasm.arena.parameters[0],valid=packNativeIntegerArena(wasm,{xs:deep}),
        v=new DataView(valid.buffer),base=arg.offset,
        outerHeader=4+2*deep.length,offset=i=>v.getUint32(2*(base+2+2*i),true),
        child=base+outerHeader+offset(13),childSpan=offset(14)-offset(13),
        innerHeader=4+2*rows.length,
        firstRow=child+innerHeader+v.getUint32(2*(child+2),true);
      const mutations=[
        x=>x.setUint32(2*(base+2+2*deep.length),arg.compact.payloadWords+1,true),
        x=>x.setUint32(2*child,arg.shape.maxCount+1,true),
        x=>x.setUint32(2*(child+2),1,true),
        x=>x.setUint32(2*(child+2+2*rows.length),childSpan,true),
        x=>x.setUint32(2*(child+4),childSpan,true),
        x=>x.setUint32(2*firstRow,33,true)
      ];
      for(const mutate of mutations){
        const bad=valid.slice();mutate(new DataView(bad.buffer));
        buf.set(bad);assert.equal(run(wasm.arena.words),0);
        assert.deepEqual(buf,bad);record(Buffer.from(bad),Buffer.from(bad),0);
        // A fabricated publication cannot make the host follow an
        // offset outside its parent row either.
        new DataView(buf.buffer).setUint16(0,1,true);
        assert.throws(()=>unpackNativeIntegerArena(wasm,buf),/invalid compact|invalid packed/);
      }
    }
    execute(dir,name+"-recursive",c);
  }
  const args={xs:deep},compact=prepareNativeIntegerArena(p,"total",args,{target:"wasm"}),
    padded=prepareNativeIntegerArena(p,"total",args,{target:"wasm",compactInputs:{}});
  assert.equal(compact.artifact.arena.collectionLayout,"gs-code/packed-exact-sequences-v4");
  assert.ok(compact.artifact.arena.bytes<padded.artifact.arena.bytes/5);
  assert.equal(compact.artifact.arena.parameters[0].shape.compact.variableHeader,true);
});

test("owned compact GS terminal payloads grow inside the machine and remain unpublished on failure",async()=>{
  const {runNativeProgram}=await import("../src/native-language.mjs");
  const {nativeEqual}=await import("../src/native-values.mjs");
  const {compileNativeIntegerArena,packNativeIntegerArena,unpackNativeIntegerArena,createNativeIntegerExecutor}=await import("../src/native-integer-arena.mjs");
  const p=compileNative("fn selected(xs:seq(ints))=filter(xs,fn(r)=>ints_len(r)>0&&ints_get(r,0,0)>0);");
  const B=1n<<120n,N=2048,L=8,dense=Array.from({length:N},(_,i)=>Array.from({length:L},(_,j)=>B+BigInt(i+j))),
    sparse=dense.map((r,i)=>i===513?r:r.map(n=>-n)),
    options={target:"wasm",growMemory:true,argumentBits:128,collectionLengths:{xs:{"":N,"$item":128}},compactInputs:{xs:N*(2+L*9)}};
  const a=compileNativeIntegerArena(p,"selected",options);
  assert.equal(a.memoryGrowth.mode,"owned-lazy-tail");assert.ok(a.arena.result.compact);
  const memory=new WebAssembly.Memory({initial:Math.ceil(a.arena.inputBytes/65536)}),
    run=new WebAssembly.Instance(new WebAssembly.Module(a.bytes),{env:{memory}}).exports[a.entry];
  let smallPages;
  for(const [i,xs] of [[],sparse,dense,sparse].entries()){
    new Uint8Array(memory.buffer).set(packNativeIntegerArena(a,{xs},{inputOnly:true}));
    assert.equal(run(a.arena.words),1);
    const actual=unpackNativeIntegerArena(a,new Uint8Array(memory.buffer,0,Math.min(a.arena.bytes,memory.buffer.byteLength)));
    assert.ok(nativeEqual(actual,runNativeProgram(p,"selected",{xs})));
    if(i===0)smallPages=memory.buffer.byteLength;
    if(i===1)assert.equal(memory.buffer.byteLength,smallPages);
    if(i===2)assert.ok(memory.buffer.byteLength>smallPages);
  }
  const limited=new WebAssembly.Memory({initial:smallPages/65536,maximum:smallPages/65536}),
    f=new WebAssembly.Instance(new WebAssembly.Module(a.bytes),{env:{memory:limited}}).exports[a.entry];
  new Uint8Array(limited.buffer).set(packNativeIntegerArena(a,{xs:dense},{inputOnly:true}));
  assert.throws(()=>f(a.arena.words),WebAssembly.RuntimeError);
  assert.equal(new DataView(limited.buffer).getUint16(0,true),0);
  new Uint8Array(limited.buffer).set(packNativeIntegerArena(a,{xs:sparse},{inputOnly:true}));
  assert.equal(f(a.arena.words),1);
  assert.ok(nativeEqual(unpackNativeIntegerArena(a,new Uint8Array(limited.buffer)),runNativeProgram(p,"selected",{xs:sparse})));
  const resident=createNativeIntegerExecutor(p,"selected",options);
  assert.ok(nativeEqual(resident.run({xs:sparse}),runNativeProgram(p,"selected",{xs:sparse})));
  const low=resident.stats;
  assert.ok(nativeEqual(resident.run({xs:dense}),runNativeProgram(p,"selected",{xs:dense})));
  assert.equal(resident.stats.compilations,low.compilations);assert.ok(resident.stats.machineGrowths>low.machineGrowths);
  assert.ok(resident.stats.arenaBytes>low.arenaBytes);
});

test("resident exact GS execution grows, reclaims and regrows one region without recompilation",async()=>{
  const {createNativeIntegerExecutor}=await import("../src/native-machine.mjs");
  const {runNativeProgram}=await import("../src/native-language.mjs");
  const p=compileNative("fn square(xs:ints)=map_ints(xs,fn(v)=>v*v);"),e=createNativeIntegerExecutor(p,"square");
  const small=[3n,-5n],large=Array.from({length:16384},(_,i)=>BigInt(i%2?-i:i)*((1n<<128n)+1n));
  const saved=e.run({xs:small}),expected=runNativeProgram(p,"square",{xs:large});
  assert.deepEqual(saved,[9n,25n]);
  assert.deepEqual(e.run({xs:large}),expected);
  const high=e.stats;
  assert.equal(high.compilations,2);assert.ok(high.memoryBytes>65536*4);
  assert.equal(high.cachedSpecializations,2);
  for(let i=0;i<8;i++)assert.deepEqual(e.run({xs:small}),saved);
  const low=e.stats;
  assert.equal(low.memoryBytes,65536);assert.equal(low.memoryTrims,1);
  assert.equal(low.compilations,high.compilations);assert.equal(low.cacheHits,8);
  assert.deepEqual(e.run({xs:large}),expected);
  assert.equal(e.stats.compilations,high.compilations);
  assert.equal(e.stats.memoryBytes,high.memoryBytes);assert.equal(e.stats.instances,3);
  assert.deepEqual(saved,[9n,25n]);
  // The returned logical value never aliases subsequently reused memory.
  assert.deepEqual(e.run({xs:[]}),[]);assert.deepEqual(saved,[9n,25n]);
  const before=e.stats;
  assert.throws(()=>e.run({xs:[1n,"not an integer"]}));
  assert.equal(e.stats.executions,before.executions);
  assert.equal(e.stats.compilations,before.compilations);
  assert.deepEqual(e.run({xs:small}),saved);
  e.release();
  assert.equal(e.stats.memoryBytes,0);assert.equal(e.stats.cachedSpecializations,0);
  assert.equal(e.stats.cachedCodeBytes,0);
  assert.deepEqual(e.run({xs:small}),saved);
});

test("resident exact admission handles evolving ragged shapes, choices and insufficient hints",async()=>{
  const {createNativeIntegerExecutor,compileNativeIntegerArena,packNativeIntegerArena}=await import("../src/native-integer-arena.mjs");
  const {ExactArenaCapacityError}=await import("../src/native-exact-layout.mjs");
  const {runNativeProgram}=await import("../src/native-language.mjs");
  const {nativeEqual}=await import("../src/native-values.mjs");
  const p=compileNative([
    "fn total(rows:seq(ints))=sum(rows,fn(r)=>sum(r,fn(v)=>v));",
    "fn choose(x:choice(error:text,ok:seq(ints)))=match(x,error(t):text_len(t),ok(r):total(r));",
    "fn wide(x:int,y:int,c:bool)=c?x*x+y:x-y;",
    "fn echo(x:choice(error:text,ok:seq(ints)))=x;"
  ].join("\n"));
  const rowsA=Array.from({length:512},(_,i)=>[BigInt(i)]),
    rowsB=[Array.from({length:512},(_,i)=>-BigInt(i))],e=createNativeIntegerExecutor(p,"total");
  for(const rows of [rowsA,rowsB,[],[[7n]],rowsA,rowsB]){
    assert.equal(e.run({rows}),runNativeProgram(p,"total",{rows}));
    // Orthogonal length maxima must not create a 512-by-512 arena.
    assert.ok(e.stats.arenaBytes<50000);
  }
  assert.equal(e.stats.compilations,2);
  const B=1n<<230n,choices=[
    {tag:"error",value:"\u0000中文\ud800"},
    {tag:"ok",value:[[B,-3n],[],[-B,17n]]},
    {tag:"error",value:"x"},
    {tag:"ok",value:[[],[0n]]},
    {tag:"error",value:""},
    {tag:"ok",value:[[B,-3n],[],[-B,17n]]}
  ];
  for(const name of ["choose","echo"]){
    const session=createNativeIntegerExecutor(p,name),retained=[];
    for(let i=0;i<4;i++)for(const x of choices){
      const actual=session.run({x}),expected=runNativeProgram(p,name,{x});
      assert.ok(nativeEqual(actual,expected),name);
      retained.push({actual,expected});
    }
    assert.equal(session.stats.compilations,2,name);
    assert.ok(retained.every(r=>nativeEqual(r.actual,r.expected)));
    assert.equal(session.stats.executions,24);
  }
  const narrow=compileNativeIntegerArena(p,"total",{target:"wasm",argumentBits:1,collectionLengths:1});
  assert.throws(()=>packNativeIntegerArena(narrow,{rows:[[0n],[0n]]}),ExactArenaCapacityError);
  assert.throws(()=>packNativeIntegerArena(narrow,{rows:[[B]]}),ExactArenaCapacityError);
  const hinted=createNativeIntegerExecutor(p,"total",{argumentBits:1,collectionLengths:1});
  assert.equal(hinted.run({rows:[[B,-B,7n]]}),7n);
  assert.equal(hinted.stats.exactFallbacks,1);
  assert.equal(hinted.stats.compilations,2);
  const invalid=createNativeIntegerExecutor(p,"total",{collectionLengths:{unknown:1}});
  assert.throws(()=>invalid.run({rows:[]}),/unknown collectionLengths/);
  const wide=createNativeIntegerExecutor(p,"wide",{cacheEntries:1});
  for(const [x,y,c] of [[0n,0n,false],[B,-B,true],[1n,-2n,false],[B,-B,false],[B,-B,true]]){
    const args={x,y,c};
    assert.equal(wide.run(args),runNativeProgram(p,"wide",args));
  }
  assert.equal(wide.stats.cachedSpecializations,1);
});

test("exact machine arenas commit only the actually written output tail",async()=>{
  const {runNativeProgram}=await import("../src/native-language.mjs");
  const {nativeEqual}=await import("../src/native-values.mjs");
  const {compileNativeIntegerArena,packNativeIntegerArena,unpackNativeIntegerArena,createNativeIntegerExecutor}=await import("../src/native-integer-arena.mjs");
  const p=compileNative([
    "fn square(xs:ints)=map_ints(filter_ints(xs,fn(v)=>v>0),fn(v,i)=>v*v+i);",
    "fn nested(xs:ints)=map(filter_ints(xs,fn(v)=>v>0),fn(v)=>ints(v,v*v));",
    "fn flatten(xs:seq(ints))=fold(xs,ints(),fn(a,r)=>ints_concat(a,r));",
    "fn sum_values(xs:ints)=sum(xs,fn(v)=>v*v);"
  ].join("\n"));
  const B=1n<<130n,capacity=16384,dense=Array.from({length:capacity},(_,i)=>B+BigInt(i)),
    sparse=dense.map((v,i)=>i%1000===0?v:-v);
  for(const [name,options,rows] of [
    ["square",{argumentBits:144,collectionLengths:capacity},[[],sparse,dense,[B,-B,B+1n]]],
    ["nested",{argumentBits:144,collectionLengths:capacity},[[],sparse,dense,[B,-B]]],
    ["flatten",{argumentBits:144,collectionLengths:{xs:{"":2048,"$item":16}}},
      [[],Array.from({length:2048},(_,i)=>i%100===0?[B,-B]:[]),
        Array.from({length:2048},(_,i)=>Array.from({length:16},(_,j)=>B+BigInt(i+j))),[[B],[],[-B]]]]
  ]){
    const a=compileNativeIntegerArena(p,name,{...options,target:"wasm",growMemory:true});
    assert.equal(a.memoryGrowth.mode,"owned-lazy-tail",name);
    assert.ok(a.arena.workspaceBytes<a.arena.bytes);
    assert.ok(a.arena.inputBytes<=a.arena.workspaceBytes);
    const pages=Math.ceil(a.arena.bytes/65536),memory=new WebAssembly.Memory({
        initial:Math.ceil(a.arena.inputBytes/65536),maximum:pages
      }),f=new WebAssembly.Instance(new WebAssembly.Module(a.bytes),{env:{memory}}).exports[a.entry];
    for(const [i,xs] of rows.entries()){
      const input=packNativeIntegerArena(a,{xs},{inputOnly:true});
      assert.equal(input.byteLength,a.arena.inputBytes);
      new Uint8Array(memory.buffer).set(input);
      assert.equal(f(a.arena.words),1,name);
      const actual=unpackNativeIntegerArena(a,new Uint8Array(memory.buffer,0,Math.min(a.arena.bytes,memory.buffer.byteLength)));
      assert.ok(nativeEqual(actual,runNativeProgram(p,name,{xs})),name);
      if(i<2)assert.ok(memory.buffer.byteLength<pages*65536,name+" sparse result must not reserve the full output");
      if(i===2)assert.equal(memory.buffer.byteLength,pages*65536,name);
    }
    const denied=new WebAssembly.Memory({initial:Math.ceil((a.arena.workspaceBytes+4)/65536),
        maximum:Math.ceil((a.arena.workspaceBytes+4)/65536)}),
      run=new WebAssembly.Instance(new WebAssembly.Module(a.bytes),{env:{memory:denied}}).exports[a.entry];
    new Uint8Array(denied.buffer).set(packNativeIntegerArena(a,{xs:rows[2]},{inputOnly:true}));
    assert.throws(()=>run(a.arena.words),WebAssembly.RuntimeError);
    assert.equal(new DataView(denied.buffer).getUint16(0,true),0);
    assert.throws(()=>unpackNativeIntegerArena(a,new Uint8Array(denied.buffer)),/not published/);
    // The failed private workspace is reusable after admission, even
    // when partially written output and scratch remain in its pages.
    new Uint8Array(denied.buffer).set(packNativeIntegerArena(a,{xs:[]},{inputOnly:true}));
    assert.equal(run(a.arena.words),1);
    assert.ok(nativeEqual(unpackNativeIntegerArena(a,new Uint8Array(denied.buffer,0,
      Math.min(a.arena.bytes,denied.buffer.byteLength))),runNativeProgram(p,name,{xs:[]})));
  }
  const a=compileNativeIntegerArena(p,"sum_values",{target:"wasm",argumentBits:144,collectionLengths:capacity,growMemory:true});
  assert.equal(a.memoryGrowth.mode,"owned-workspace");
  const session=createNativeIntegerExecutor(p,"square",{argumentBits:144,collectionLengths:capacity});
  assert.deepEqual(session.run({xs:sparse}),runNativeProgram(p,"square",{xs:sparse}));
  const low=session.stats;
  assert.ok(low.arenaBytes<400000);assert.ok(low.memoryBytes<500000);
  assert.deepEqual(session.run({xs:dense}),runNativeProgram(p,"square",{xs:dense}));
  assert.ok(session.stats.machineGrowths>0);assert.equal(session.stats.compilations,low.compilations);
  for(let i=0;i<8;i++)assert.deepEqual(session.run({xs:sparse}),runNativeProgram(p,"square",{xs:sparse}));
  assert.equal(session.stats.compilations,low.compilations);
});

test("guarded demand schedules evaluate only initialized dependencies across shared Boolean DAGs",async()=>{
  const {machineDemandSchedule}=await import("../src/native-machine-schedule.mjs");
  let seed=17;const random=n=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed%n;};
  for(let graph=0;graph<80;graph++){
    const nodes=Array.from({length:4},()=>({op:"var",type:"bool",initial:true,inputs:[]}));
    for(let i=4;i<24;i++){
      const op=["if","and","or","not","eq"][random(5)],arity=op==="if"?3:op==="not"?1:2;
      nodes.push({op,type:"bool",inputs:Array.from({length:arity},()=>random(i))});
    }
    const output=nodes.length-1,plan=machineDemandSchedule(nodes,output);
    assert.equal(new Set(plan.order).size,nodes.length);
    function evaluate(n,read){
      const a=n.inputs[0],b=n.inputs[1],c=n.inputs[2];
      return n.op==="if"?read(a)?read(b):read(c):n.op==="and"?read(a)&&read(b):
        n.op==="or"?read(a)||read(b):n.op==="not"?!read(a):read(a)===read(b);
    }
    for(let mask=0;mask<16;mask++){
      const initial=Array.from({length:4},(_,i)=>!!(mask&(1<<i))),eager=initial.slice();
      for(let i=4;i<nodes.length;i++)eager[i]=evaluate(nodes[i],j=>eager[j]);
      const actual=new Map(initial.map((x,i)=>[i,x])),read=i=>{assert.ok(actual.has(i),"uninitialized value "+i);return actual.get(i);};
      function guard(id){
        const g=plan.guards[id];
        return g.kind==="true"?true:g.kind==="false"?false:g.kind==="ref"?read(g.a):
          g.kind==="not"?!guard(g.a):g.kind==="and"?guard(g.a)&&guard(g.b):guard(g.a)||guard(g.b);
      }
      for(const i of plan.order)if(!nodes[i].initial&&guard(plan.demand[i]))actual.set(i,evaluate(nodes[i],read));
      assert.equal(read(output),eager[output]);
    }
  }
});

// Reproducible comparison of native register and stack projections of
// the same GS record kernel. GCC builds only the measurement harness.
import assert from "node:assert/strict";
import {readFileSync,writeFileSync,mkdtempSync,rmSync,existsSync} from "node:fs";
import {createRequire} from "node:module";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {execFileSync} from "node:child_process";
import {performance} from "node:perf_hooks";
import {compileNative} from "../src/native-language.mjs";
import {compileStorageTreeVariant} from "../src/selfhost/bootstrap-targets.mjs";

const regionMode=process.argv.includes("--region"),positional=process.argv.slice(2).filter(x=>x!=="--region");
const count=Number(positional[0]??20000),nodes=Number(positional[1]??4096);
if(process.arch!=="x64"||process.platform!=="linux")throw Error("This experiment measures Linux x86-64 machine code");
if(!Number.isSafeInteger(count)||count<1||!Number.isSafeInteger(nodes)||nodes<1)throw Error("Expected positive counts");
const source=readFileSync(new URL("../src/selfhost/storage-tree.gs",import.meta.url),"utf8"),program=compileNative(source);
const harness=`
#define _GNU_SOURCE
#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <sys/mman.h>
#include <sys/stat.h>
#include <time.h>
typedef struct { uint64_t value,status; } result;
typedef result (*entry)(void*,uint64_t,const uint64_t*);
typedef struct { uint64_t expected,args[8];uint32_t entry,padding; } row;
static void get(void *p,size_t n,FILE *f){if(fread(p,1,n,f)!=n)exit(10);}
static void *code(const char *path){
 FILE *f=fopen(path,"rb");struct stat s;if(!f||fstat(fileno(f),&s)||!s.st_size)exit(11);
 void *p=mmap(NULL,s.st_size,PROT_READ|PROT_WRITE,MAP_PRIVATE|MAP_ANONYMOUS,-1,0);
 if(p==MAP_FAILED)exit(12);get(p,s.st_size,f);fclose(f);
 if(mprotect(p,s.st_size,PROT_READ|PROT_EXEC))exit(13);return p;
}
static double now(void){struct timespec t;clock_gettime(CLOCK_MONOTONIC,&t);return 1000.0*t.tv_sec+t.tv_nsec/1e6;}
int main(int argc,char **argv){
 if(argc!=4)return 1;
 uint8_t *kernels[2]={code(argv[1]),code(argv[2])};
 FILE *f=fopen(argv[3],"rb");if(!f)return 2;
 uint32_t span,n;get(&span,4,f);get(&n,4,f);
 uint32_t offsets[2][2];get(offsets,sizeof(offsets),f);
 uint8_t *initial=malloc(span),*expected=malloc(span),*work=malloc(span);
 row *rows=malloc((size_t)n*sizeof(row));
 if(!initial||!expected||!work||!rows)return 3;
 get(initial,span,f);get(expected,span,f);get(rows,(size_t)n*sizeof(row),f);fclose(f);
 for(int sample=-2;sample<5;sample++)for(int j=0;j<2;j++){
   int k=(sample&1)?1-j:j;memcpy(work,initial,span);
   entry fn[2]={(entry)(kernels[k]+offsets[k][0]),(entry)(kernels[k]+offsets[k][1])};
   double start=now();
   for(uint32_t i=0;i<n;i++){
     result r=fn[rows[i].entry](work,span,rows[i].args);
     if(r.status||r.value!=rows[i].expected)return 4;
   }
   double ms=now()-start;
   if(memcmp(work,expected,span))return 5;
   if(sample>=0)printf("%d %.9f\\n",k,ms);
 }
 return 0;
}
`;
// A measurement-only host bridge. It binds a private linear region and
// a compiler-produced entry once, then measures normal synchronous N-API
// calls. This does not introduce a runtime dependency or install an addon.
const hostHarness=`
#define _GNU_SOURCE
#include <node_api.h>
#include <stdint.h>
#include <stdlib.h>
#include <string.h>
#include <math.h>
#include <sys/mman.h>
typedef struct { uint64_t value,status; } result;
typedef result (*entry)(void*,uint64_t,const uint64_t*);
typedef struct { void *code,*region;size_t codeSize,span;entry fn;uint32_t argc,bigMask,wide;napi_ref owner; } binding;
static napi_value error(napi_env e,const char *s){napi_throw_error(e,NULL,s);return NULL;}
static void destroy(napi_env e,void *data,void *hint){
 (void)hint;binding *b=data;if(b->owner)napi_delete_reference(e,b->owner);
 if(b->code&&b->code!=MAP_FAILED)munmap(b->code,b->codeSize);free(b);
}
static napi_value invoke(napi_env e,napi_callback_info info){
 size_t argc=8;napi_value argv[8],out;binding *b=NULL;
 if(napi_get_cb_info(e,info,&argc,argv,NULL,(void**)&b)!=napi_ok||argc!=b->argc)return error(e,"argument arity");
 uint64_t args[8];
 for(size_t i=0;i<argc;i++){
   if(b->bigMask&(1u<<i)){int64_t n;bool lossless;
     if(napi_get_value_bigint_int64(e,argv[i],&n,&lossless)!=napi_ok||!lossless)return error(e,"wide argument");args[i]=(uint64_t)n;
   }else{double n;if(napi_get_value_double(e,argv[i],&n)!=napi_ok||!isfinite(n)||n< -9007199254740991.0||n>9007199254740991.0||floor(n)!=n)return error(e,"word argument");args[i]=(uint64_t)(int64_t)n;}
 }
 result r=b->fn(b->region,b->span,args);
 if(r.status)return error(e,"native record admission");
 if(b->wide)napi_create_bigint_int64(e,(int64_t)r.value,&out);else napi_create_int32(e,(int32_t)r.value,&out);
 return out;
}
static napi_value bind(napi_env e,napi_callback_info info){
 size_t argc=6,size,span;void *bytes,*region;uint32_t offset,n,mask,wide;
 napi_value argv[6],fn;
 if(napi_get_cb_info(e,info,&argc,argv,NULL,NULL)!=napi_ok||argc!=6||
   napi_get_buffer_info(e,argv[0],&bytes,&size)!=napi_ok||!size||
   napi_get_value_uint32(e,argv[1],&offset)!=napi_ok||offset>=size||
   napi_get_arraybuffer_info(e,argv[2],&region,&span)!=napi_ok||!region||
   napi_get_value_uint32(e,argv[3],&n)!=napi_ok||n>8||
   napi_get_value_uint32(e,argv[4],&mask)!=napi_ok||
   napi_get_value_uint32(e,argv[5],&wide)!=napi_ok)return error(e,"invalid binding");
 binding *b=calloc(1,sizeof(*b));if(!b)return error(e,"allocation");
 b->codeSize=size;b->code=mmap(NULL,size,PROT_READ|PROT_WRITE,MAP_PRIVATE|MAP_ANONYMOUS,-1,0);
 if(b->code==MAP_FAILED){destroy(e,b,NULL);return error(e,"mapping");}
 memcpy(b->code,bytes,size);
 if(mprotect(b->code,size,PROT_READ|PROT_EXEC)){destroy(e,b,NULL);return error(e,"protection");}
 b->fn=(entry)((uint8_t*)b->code+offset);b->region=region;b->span=span;b->argc=n;b->bigMask=mask;b->wide=wide;
 if(napi_create_reference(e,argv[2],1,&b->owner)!=napi_ok||
   napi_create_function(e,"record",6,invoke,b,&fn)!=napi_ok||
   napi_add_finalizer(e,fn,b,destroy,NULL,NULL)!=napi_ok){destroy(e,b,NULL);return error(e,"binding");}
 return fn;
}
NAPI_MODULE_INIT(){napi_value f;napi_create_function(env,"bind",4,bind,NULL,&f);napi_set_named_property(env,exports,"bind",f);return exports;}
`;
const dir=mkdtempSync(join(tmpdir(),"gs-record-bench-"));
const median=xs=>xs.slice().sort((a,b)=>a-b)[Math.floor(xs.length/2)];
try{
  writeFileSync(join(dir,"run.c"),harness);
  execFileSync(process.env.CC??"cc",["-O2",join(dir,"run.c"),"-o",join(dir,"run")]);

  const include=process.env.NODE_INCLUDE??"/usr/include/node";
  let host;
  if(existsSync(join(include,"node_api.h"))){
    writeFileSync(join(dir,"host.c"),hostHarness);
    execFileSync(process.env.CC??"cc",["-O2","-shared","-fPIC","-I",include,join(dir,"host.c"),"-o",join(dir,"host.node"),"-lm"]);
    host=createRequire(import.meta.url)(join(dir,"host.node"));
  }
  for(const width of [4,8]){
    const wasm=compileStorageTreeVariant(program,width),
      baseline=compileStorageTreeVariant(program,width,{target:"x86_64-sysv",registerAllocation:false}),
      machine=compileStorageTreeVariant(program,width,{target:"x86_64-sysv"});
    writeFileSync(join(dir,"stack.bin"),baseline.bytes);writeFileSync(join(dir,"register.bin"),machine.bytes);
    for(const bySize of [false,true]){
      const commandStart=nodes+66,cap=commandStart+(regionMode?2*count:0),span=cap*wasm.recordBytes,memory=new WebAssembly.Memory({initial:Math.ceil(span/65536)}),
        run=new WebAssembly.Instance(new WebAssembly.Module(wasm.bytes),{env:{memory}}).exports,
        coord=width===4?Uint32Array:Float64Array,offsets=new coord(memory.buffer,0,cap),lengths=new coord(memory.buffer,width*cap,cap),
        maxima=new coord(memory.buffer,2*width*cap,cap),links=new Uint32Array(memory.buffer,3*width*cap,2*cap),
        heights=new Uint8Array(memory.buffer,(3*width+8)*cap,cap),region=new Uint8Array(memory.buffer,0,span);
      const prefix=width===4?2**31:2**45,flag=bySize?1:0;
      let root=0,seed=0x4a5910f1;
      const rand=n=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return (seed>>>8)%n;};
      function args(name,values){
        return [cap,...values.map((v,i)=>wasm.wordSignatures[name].parameters[i]==="i64"?BigInt(v):v)];
      }
      for(let id=66;id<commandStart;id++){
        offsets[id]=prefix+256*id;lengths[id]=maxima[id]=1+rand(97);heights[id]=1;
        run.avl_insert$word(...args("avl_insert",[root,id,flag,heights[root]+1]));root=links[3];
      }
      if(regionMode){
        const initialRoot=root,operations=count*2;
        const packStart=performance.now();
        for(let i=0;i<count;i++){
          const q=commandStart+2*i,r=q+1,id=66+rand(nodes);
          heights[q]=1;lengths[q]=1+rand(100);
          heights[r]=2;links[2*r]=id;offsets[r]=prefix+256*id+rand(16);lengths[r]=1+rand(97);
        }
        const packMs=performance.now()-packStart,initial=Buffer.from(region),
          find=run.avl_find$word,revise=bySize?run.avl_rekey$word:run.avl_resize$word,
          coordinate=width===8?BigInt:v=>v;
        function sequential(){
          let current=initialRoot;
          for(let i=0;i<operations;i++){
            const row=commandStart+i,limit=heights[current]+1;
            if(heights[row]===1)links[2*row+1]=Number(find(cap,current,coordinate(lengths[row]),limit));
            else{
              const id=links[2*row],offset=coordinate(offsets[row]),length=coordinate(lengths[row]);
              if(bySize)revise(cap,current,id,offset,length,flag,limit);
              else revise(cap,current,id,offset,length,limit);
              current=links[3];
            }
          }
        }
        sequential();
        const expected=Buffer.from(region),regionArgs=[cap,initialRoot,commandStart,operations,flag];
        const routes=[["sequential",sequential],["wasmRegion",()=>run.avl_region$word(...regionArgs)]];
        if(host){
          const sig=machine.wordSignatures.avl_region,
            mask=sig.parameters.reduce((bits,r,i)=>bits|(r==="i64"?1<<(i+1):0),0),
            native=host.bind(Buffer.from(machine.bytes),machine.entrypoints["avl_region$word"],
              memory.buffer,sig.parameters.length+1,mask,sig.result==="i64"?1:0);
          routes.push(["nativeRegion",()=>native(...regionArgs)]);
        }
        const timings=Object.fromEntries(routes.map(([name])=>[name,[]]));
        for(let sample=-2;sample<7;sample++){
          const order=sample%2?routes.slice().reverse():routes;
          for(const [name,fn] of order){
            region.set(initial);const t=performance.now();fn();const ms=performance.now()-t;
            assert.ok(Buffer.from(region).equals(expected),name+" differs from sequential");
            if(sample>=0)timings[name].push(ms);
          }
        }
        const measured=Object.fromEntries(Object.entries(timings).map(([name,ms])=>[name,median(ms)]));
        console.log(JSON.stringify({mode:"region",width,strategy:bySize?"best-fit":"first-fit",
          nodes,operations,hostCallsBefore:operations,hostCallsAfter:1,commandBytes:operations*wasm.recordBytes,
          packMs,...measured,checked:true}));
        continue;
      }
      const initial=Buffer.from(region),names=["avl_find",bySize?"avl_rekey":"avl_resize"],
        trace=[],rows=Buffer.alloc(count*2*80);
      function step(entry,values){
        const name=names[entry],argv=args(name,values),value=run[name+"$word"](...argv),i=trace.length*80;
        trace.push({name:name+"$word",argv,value});
        rows.writeBigUInt64LE(BigInt.asUintN(64,BigInt(value)),i);
        argv.forEach((x,j)=>rows.writeBigUInt64LE(BigInt.asUintN(64,BigInt(x)),i+8*(j+1)));
        rows.writeUInt32LE(entry,i+72);return value;
      }
      for(let i=0;i<count;i++){
        step(0,[root,1+rand(100),heights[root]+1]);
        const id=66+rand(nodes),values=[root,id,prefix+256*id+rand(16),1+rand(97)];
        if(bySize)values.push(flag);
        values.push(heights[root]+1);step(1,values);root=links[3];
      }
      const expected=Buffer.from(region),header=Buffer.alloc(24);
      header.writeUInt32LE(span,0);header.writeUInt32LE(trace.length,4);
      [baseline,machine].forEach((m,i)=>names.forEach((name,j)=>header.writeUInt32LE(m.entrypoints[name+"$word"],8+4*(i*2+j))));
      writeFileSync(join(dir,"trace.bin"),Buffer.concat([header,initial,expected,rows]));
      const output=execFileSync(join(dir,"run"),[join(dir,"stack.bin"),join(dir,"register.bin"),join(dir,"trace.bin")],{encoding:"utf8"}),
        native=[[],[]];
      for(const line of output.trim().split("\n")){const [k,ms]=line.split(" ").map(Number);native[k].push(ms);}
      const wasmTimes=[];
      for(let i=-2;i<5;i++){
        region.set(initial);const start=performance.now();
        for(const {name,argv,value} of trace)if(run[name](...argv)!==value)throw Error("WASM trace differs");
        const ms=performance.now()-start;
        assert.ok(Buffer.from(region).equals(expected));if(i>=0)wasmTimes.push(ms);
      }
      const hostTimes=[];
      if(host){
        // The region is private, fixed-size and cannot grow in this
        // experiment. Bind it once per operation, not once per call.
        const hostFns=Object.fromEntries(names.map(name=>{
          const sig=machine.wordSignatures[name],mask=sig.parameters.reduce((bits,r,i)=>bits|(r==="i64"?1<<(i+1):0),0);
          return [name+"$word",host.bind(Buffer.from(machine.bytes),machine.entrypoints[name+"$word"],
            memory.buffer,sig.parameters.length+1,mask,sig.result==="i64"?1:0)];
        }));
        for(let i=-2;i<5;i++){
          region.set(initial);const start=performance.now();
          for(const {name,argv,value} of trace)if(hostFns[name](...argv)!==value)throw Error("Native host trace differs");
          const ms=performance.now()-start;
          assert.ok(Buffer.from(region).equals(expected));if(i>=0)hostTimes.push(ms);
        }
      }
      console.log(JSON.stringify({width,strategy:bySize?"best-fit":"first-fit",nodes,operations:trace.length,
        stackMs:median(native[0]),registerMs:median(native[1]),wasmHostMs:median(wasmTimes),
        nativeHostMs:hostTimes.length?median(hostTimes):undefined,
        speedup:median(native[0])/median(native[1]),stackCodeBytes:baseline.bytes.length,registerCodeBytes:machine.bytes.length,
        stackTraffic:baseline.machine.stackReads+baseline.machine.stackWrites,
        registerTraffic:machine.machine.stackReads+machine.machine.stackWrites,
        stackDepthBytes:baseline.machine.stackBytes,registerDepthBytes:machine.machine.stackBytes,
        registerCalls:machine.machine.registerCalls,vectorCalls:machine.machine.vectorCalls,
        checked:true}));
    }
  }
}finally{rmSync(dir,{recursive:true,force:true});}

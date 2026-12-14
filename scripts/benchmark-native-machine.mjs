// Reproducible x86-64 comparison. Outputs observations, not a universal
// performance claim; all implementations use the same signed-i64 ABI.
import assert from "node:assert/strict";
import {readFileSync,writeFileSync,mkdtempSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {execFileSync} from "node:child_process";
import {performance} from "node:perf_hooks";
import {compileNative,runNativeProgram} from "../src/native-language.mjs";
import {compileNativeMachine} from "../src/native-machine.mjs";
import {admitNativeMachineArguments} from "../src/native-machine-domain.mjs";
import {verifyNativeMachine} from "../src/native-machine-verify.mjs";

if(process.platform!=="linux"||process.arch!=="x64")throw new Error("Requires Linux x86-64");
const count=Number(process.argv[2]??1000000),rounds=Number(process.argv[3]??5);
if(!Number.isSafeInteger(count)||count<1||!Number.isSafeInteger(rounds)||rounds<1)throw new Error("Expected positive count and rounds");
const gcc=process.env.CC??"gcc",run=(cmd,args)=>execFileSync(cmd,args,{encoding:"utf8",maxBuffer:8*1024*1024});
const program=compileNative(readFileSync(new URL("../examples/native-machine.gs",import.meta.url),"utf8"));
const tmp=mkdtempSync(join(tmpdir(),"gs-machine-bench-"));
const c64=v=>"(int64_t)UINT64_C("+BigInt.asUintN(64,v)+")";
const median=xs=>xs.slice().sort((a,b)=>a-b)[Math.floor(xs.length/2)];
const variants=["gs","gs_fixed","gcc_o3","gcc_os","gcc_narrow_o3","gcc_narrow_os"];
const rows=[],objects=[],harness=["#include <stdint.h>","#include <stdio.h>","#include <stdlib.h>","#include <time.h>",
  "static volatile uint64_t sink;",
  "static uint64_t now(void){struct timespec t;clock_gettime(CLOCK_THREAD_CPUTIME_ID,&t);return (uint64_t)t.tv_sec*1000000000+t.tv_nsec;}",
  "static uint64_t samples["+rounds+"];"];
const main=["int main(void){"];
let rngState=1729n;const rng=()=>{rngState=BigInt.asUintN(64,rngState*6364136223846793005n+1442695040888963407n);return rngState;};
function expression(e,width){
  const type="uint"+width+"_t";
  if(e.op==="literal")return "UINT"+width+"_C("+BigInt.asUintN(width,BigInt(e.value))+")";
  if(e.op==="var")return "(("+type+")"+e.name+")";
  if(e.op==="neg")return "(-"+expression(e.args[0],width)+")";
  return "("+expression(e.args[0],width)+({add:"+",sub:"-",mul:"*"})[e.op]+expression(e.args[1],width)+")";
}
function symbolInfo(obj,symbol){
  const line=run("nm",["-S","--defined-only",obj]).split("\n").find(l=>l.trim().split(/\s+/).at(-1)===symbol);
  assert.ok(line,"missing symbol "+symbol);
  const size=parseInt(line.trim().split(/\s+/)[1],16);
  const instructions=run("objdump",["-d","--no-show-raw-insn","--disassemble="+symbol,obj])
    .split("\n").filter(l=>/^\s*[0-9a-f]+:\s+\S/.test(l)).length;
  return {bytes:size,instructions};
}
try{
  for(const f of program.functions){
    const row={function:f.name,variants:{}},args=f.parameters.map(p=>"int64_t "+p.name).join(","),arity=f.parameters.length;
    for(const variant of variants){
      const symbol=variant+"_"+f.name,obj=join(tmp,symbol+".o");
      if(variant.startsWith("gs")){
        const start=performance.now(),result=compileNativeMachine(program,f.name,variant==="gs"?{}:{optimize:false,wordWidth:64}),
          compileMs=performance.now()-start,warmStart=performance.now();
        compileNativeMachine(program,f.name,variant==="gs"?{}:{optimize:false,wordWidth:64});
        const warmMs=performance.now()-warmStart;
        const asm=join(tmp,symbol+".s");writeFileSync(asm,result.assembly.replaceAll(result.symbol,symbol));run(gcc,["-c",asm,"-o",obj]);
        const raw=join(tmp,symbol+".bin");run("objcopy",["-O","binary","-j",".text",obj,raw]);const actual=readFileSync(raw);
        assert.equal(actual.toString("hex"),result.hex);
        verifyNativeMachine(program,f.name,actual,{width:result.evidence.width,interpretation:result.evidence.interpretation});
        row.variants[variant]={...symbolInfo(obj,symbol),compileMs,warmMs,width:result.evidence.width,interpretation:result.evidence.interpretation,
          proof:result.evidence.proof,method:result.selection.method,codeHash:result.codeHash};
        if(variant==="gs")row.domain=result.evidence.domain;
      }else{
        // Both GCC configurations receive the same admissible input box.
        // The narrowed baseline also receives the selected machine width
        // and signed interpretation, so it is not penalized for fixed types.
        const narrowed=variant.includes("narrow"),width=narrowed?row.variants.gs.width:64;
        const signed=!narrowed||row.variants.gs.interpretation==="signed";
        const bounds=f.parameters.flatMap(p=>{const [lo,hi]=row.domain[p.name].map(BigInt),checks=[];
          if(lo>-(1n<<63n))checks.push(p.name+">="+c64(lo));
          if(hi<(1n<<63n)-1n)checks.push(p.name+"<="+c64(hi));return checks;});
        const body="#include <stdint.h>\nint64_t "+symbol+"("+args+"){"+
          (bounds.length?"if(!("+bounds.join("&&")+"))__builtin_unreachable();":"")+
          "return (int64_t)("+ (signed?"int":"uint")+width+"_t)("+expression(f.body,width)+");}\n";
        const c=join(tmp,symbol+".c");writeFileSync(c,body);const start=performance.now();
        run(gcc,[variant.endsWith("o3")?"-O3":"-Os","-c",c,"-o",obj]);
        row.variants[variant]={...symbolInfo(obj,symbol),compileMs:performance.now()-start,width};
      }
      objects.push(obj);harness.push("extern int64_t "+symbol+"("+args+");");
    }
    const cases=[],expected=[];
    for(let i=0;i<256;i++){
      const vals=f.parameters.map(p=>{const [lo,hi]=row.domain[p.name].map(BigInt);
        return i===0?lo:i===1?hi:i===2?lo+(hi-lo)/2n:lo+rng()%(hi-lo+1n);});
      const argsMap=Object.fromEntries(f.parameters.map((p,j)=>[p.name,vals[j]]));
      admitNativeMachineArguments(program,f.name,argsMap);
      cases.push("{"+vals.map(c64).join(",")+"}");expected.push(c64(runNativeProgram(program,f.name,argsMap)));
    }
    harness.push("static const int64_t data_"+f.name+"[256]["+Math.max(1,arity)+"]={"+cases.join(",")+"};");
    harness.push("static const int64_t expected_"+f.name+"[256]={"+expected.join(",")+"};");
    const callArgs=f.parameters.map((_,i)=>"data_"+f.name+"[i&255]["+i+"]").join(",");
    const ptr="int64_t (*fn)("+f.parameters.map(()=>"int64_t").join(",")+")";
    harness.push("static uint64_t bench_"+f.name+"("+ptr+",uint64_t count){uint64_t acc=0,t=now();for(uint64_t i=0;i<count;i++)acc^=(uint64_t)fn("+callArgs+");uint64_t elapsed=now()-t;sink=acc;return elapsed;}");
    main.push("{", "int64_t (*functions[])("+f.parameters.map(()=>"int64_t").join(",")+")={"+variants.map(v=>v+"_"+f.name).join(",")+"};",
      "for(int k=0;k<"+variants.length+";k++)for(int i=0;i<256;i++)if(functions[k]("+callArgs+")!=expected_"+f.name+"[i]){fprintf(stderr,\"wrong result "+f.name+" variant %d case %d\\n\",k,i);return 1;}",
      "uint64_t times["+variants.length+"]["+rounds+"];",
      "for(int k=0;k<"+variants.length+";k++)bench_"+f.name+"(functions[k],10000);",
      "for(int r=0;r<"+rounds+";r++)for(int j=0;j<"+variants.length+";j++){int k=(j+r)%"+variants.length+";times[k][r]=bench_"+f.name+"(functions[k],UINT64_C("+count+"));}",
      "for(int k=0;k<"+variants.length+";k++)for(int r=0;r<"+rounds+";r++)printf(\""+f.name+" %d %llu\\n\",k,(unsigned long long)times[k][r]);","}");
    rows.push(row);
  }
  main.push("return 0;}");const source=join(tmp,"bench.c"),exe=join(tmp,"bench");
  writeFileSync(source,harness.concat(main).join("\n"));run(gcc,["-O3",source,...objects,"-o",exe]);
  for(const line of run(exe,[]).trim().split("\n")){
    const [name,index,ns]=line.split(" "),v=rows.find(r=>r.function===name).variants[variants[Number(index)]];
    (v.samplesNs??=[]).push(Number(ns));
  }
  for(const row of rows)for(const v of Object.values(row.variants))v.medianNsPerCall=median(v.samplesNs)/count;
  const totals=Object.fromEntries(variants.map(name=>[name,{bytes:rows.reduce((n,r)=>n+r.variants[name].bytes,0),
    instructions:rows.reduce((n,r)=>n+r.variants[name].instructions,0)}]));
  console.log(JSON.stringify({schema:"gs-code/native-machine-experiment-v1",semanticHash:program.semanticHash,
    compiler:run(gcc,["--version"]).split("\n")[0],count,rounds,kernels:rows.length,independentInputsPerKernel:256,
    checkedCalls:256*rows.length*variants.length,totals,results:rows,
    measurement:"CPU-thread time including indirect call, array loads and checksum; rotated order, median. GS compile includes in-process proof, GCC compile includes process and object creation. Static totals exclude padding and harness. No claim of global superiority."},null,2));
}finally{rmSync(tmp,{recursive:true,force:true});}

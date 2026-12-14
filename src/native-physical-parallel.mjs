// Hosted native execution of a certified physical batch. The child
// process uses anonymous RAM, never a live device mapping. The kernel
// bytes are exactly those independently decoded by preparePhysicalBatch.
import {mkdtempSync,writeFileSync,rmSync} from "node:fs";
import {availableParallelism,tmpdir} from "node:os";
import {join} from "node:path";
import {execFileSync} from "node:child_process";
import {machineAssembly} from "./native-machine-targets.mjs";
import {preparePhysicalBatch,physicalBatchState} from "./native-physical-batch.mjs";
import {verifyEffectComponents} from "./native-effect-schedule.mjs";
const fail=reason=>{throw new Error("GS native physical batch: "+reason);};
const cWord=x=>String(x)+"u";
function chooseDispatch(batch,workers,strategy){
  if(workers!=="auto"&&(!Number.isSafeInteger(workers)||workers<1))fail("invalid worker count");
  if(!["auto","serial","waves","components"].includes(strategy))fail("invalid dispatch strategy");
  const {plan,code}=batch,limit=Math.min(workers==="auto"?availableParallelism():workers,availableParallelism(),plan.evidence.maxWidth),
    work=plan.evidence.invocations*code.evidence.instructions;
  if(strategy==="serial"||limit===1||(strategy==="auto"&&workers==="auto"&&work<50000*limit))
    return {strategy:"serial",workers:1,groups:[Array.from({length:plan.evidence.invocations},(_,i)=>i+1)],estimatedInstructionWork:work};
  const lanes=Array.from({length:Math.min(limit,plan.components.length)},()=>[]);
  for(const component of [...plan.components].sort((a,b)=>b.length-a.length||a[0]-b[0])){
    const lane=lanes.reduce((a,b)=>a.length<=b.length?a:b);for(const id of component)lane.push(id);
  }
  lanes.forEach(lane=>lane.sort((a,b)=>a-b));
  verifyEffectComponents(plan.effects,lanes);
  const componentSlots=Math.max(...lanes.map(l=>l.length)),waveSlots=plan.waves.reduce((n,w)=>n+Math.ceil(w.length/limit),0);
  const chosen=strategy==="auto"?(componentSlots<=waveSlots?"components":"waves"):strategy;
  return {strategy:chosen,workers:chosen==="components"?lanes.length:limit,groups:chosen==="components"?lanes:plan.waves,
    estimatedInstructionWork:work,estimatedUnitSlots:{components:componentSlots,waves:waveSlots}};
}
function driver(batch,state,dispatch){
  const {model,invocations,plan}=batch,n=invocations.length,p=model.parameters.length;
  const addresses=[...new Set([...Object.keys(state.initial).map(Number),...state.final,
    ...invocations.flatMap(c=>[...c.source.accesses,...c.machine.accesses].map(a=>a.address))])].sort((a,b)=>a-b);
  const initial=Object.entries(state.initial),ordered=dispatch.groups.flat().map(i=>i-1),bounds=[0];
  for(const group of dispatch.groups)bounds.push(bounds.at(-1)+group.length);
  const invoke="uint32_t k=order[i];results[k]=gs_batch_kernel("+Array.from({length:p},(_,i)=>"arguments[k]["+i+"]").join(",")+");";
  const serial=["for(uint32_t i=0;i<"+n+"u;i++){"+invoke+"}"];
  const components=[
    "#pragma omp parallel num_threads("+dispatch.workers+")",
    "{","#pragma omp single nowait","team=omp_get_num_threads();",
    "#pragma omp for schedule(static,1) nowait",
    "for(size_t w=0;w<"+dispatch.groups.length+"u;w++)for(uint32_t i=bounds[w];i<bounds[w+1];i++){"+invoke+"}",
    "}"
  ];
  const waves=[
    "#pragma omp parallel num_threads("+dispatch.workers+")",
    "{","#pragma omp single nowait","team=omp_get_num_threads();",
    "for(size_t w=0;w<"+dispatch.groups.length+"u;w++){",
    "#pragma omp for schedule(static)",
    "for(uint32_t i=bounds[w];i<bounds[w+1];i++){"+invoke+"}",
    "}}"
  ];
  const array=(name,values,address=false)=>"static const "+(address?"uint64_t ":"uint32_t ")+name+"[]={"+(values.length?values.map(v=>address?"UINT64_C("+v+")":cWord(v)).join(","):"0u")+"};";
  const args=invocations.map(c=>"{"+(p?c.words.map(cWord).join(","):"0u")+"}").join(",");
  return [
    "#define _GNU_SOURCE","#include <stdint.h>","#include <inttypes.h>","#include <stdio.h>","#include <unistd.h>","#include <sys/mman.h>","#include <omp.h>",
    "extern uint32_t gs_batch_kernel("+ (p?Array(p).fill("uint32_t").join(","):"void")+");",
    array("addresses",addresses,true),array("initial_addresses",initial.map(([a])=>a),true),array("initial_values",initial.map(([,v])=>v)),array("final_addresses",state.final,true),
    array("order",ordered),array("bounds",bounds),
    "static const uint32_t arguments["+n+"]["+Math.max(1,p)+"]={"+args+"};",
    "static uint32_t results["+n+"];",
    "static uint32_t *word(uint64_t a){return (uint32_t*)(uintptr_t)a;}",
    "int main(void){",
    "long page=sysconf(_SC_PAGESIZE);if(page<=0)return 2;uintptr_t last=UINTPTR_MAX;",
    "for(size_t i=0;i<"+addresses.length+"u;i++){uintptr_t a=addresses[i],base=a-(a%(uintptr_t)page);if(base==last)continue;",
    "void *q=mmap((void*)base,(size_t)page,PROT_READ|PROT_WRITE,MAP_PRIVATE|MAP_ANONYMOUS|MAP_FIXED_NOREPLACE,-1,0);if(q==MAP_FAILED){perror(\"mmap\");return 3;}last=base;}",
    "for(size_t i=0;i<"+initial.length+"u;i++)*word(initial_addresses[i])=initial_values[i];",
    "int team=1;omp_set_dynamic(0);double start=omp_get_wtime();",
    ...(dispatch.strategy==="serial"?serial:dispatch.strategy==="components"?components:waves),
    "double elapsed=omp_get_wtime()-start;",
    "printf(\"%d %.9f\\n\",team,elapsed);",
    "for(size_t i=0;i<"+n+"u;i++)printf(\"%\" PRIu32 \"\\n\",results[i]);",
    "for(size_t i=0;i<"+state.final.length+"u;i++)printf(\"%\" PRIu32 \"\\n\",*word(final_addresses[i]));",
    "return 0;}"
  ].join("\n");
}
export function runNativePhysicalBatchNative(input,calls,{initial={},workers="auto",strategy="auto",...options}={}){
  if(process.platform!=="linux"||process.arch!=="x64")fail("hosted native runner requires Linux x86-64");
  if(options.target!==undefined&&options.target!=="x86_64-sysv")fail("hosted target differs from x86-64");
  const batch=preparePhysicalBatch(input,calls,{...options,target:"x86_64-sysv"});
  if(batch.invocations.some(c=>c.source.observable||c.machine.observable))fail("hosted RAM runner does not model live observable device operations; use the explicit reference inputs");
  const state=physicalBatchState(batch,initial),dispatch=chooseDispatch(batch,workers,strategy),requested=dispatch.workers;
  const dir=mkdtempSync(join(tmpdir(),"gs-native-batch-"));
  try{
    const source=join(dir,"batch.c"),asm=join(dir,"kernel.s"),exe=join(dir,"batch");
    writeFileSync(source,driver(batch,state,dispatch));
    writeFileSync(asm,machineAssembly("x86_64-sysv","gs_batch_kernel",Buffer.from(batch.code.hex,"hex")));
    const begin=process.hrtime.bigint();
    execFileSync("gcc",["-std=c11","-O2","-fopenmp",source,asm,"-o",exe],{timeout:60000,maxBuffer:1024*1024,stdio:["ignore","pipe","pipe"]});
    const buildSeconds=Number(process.hrtime.bigint()-begin)/1e9;
    const output=execFileSync(exe,[],{timeout:60000,maxBuffer:1024*1024+16*(calls.length+state.final.length),encoding:"utf8"}).trim().split("\n"),
      [teamText,timeText]=output.shift().split(" "),team=Number(teamText),kernelSeconds=Number(timeText);
    if(!Number.isSafeInteger(team)||team<1||team>requested||!Number.isFinite(kernelSeconds)||kernelSeconds<0||
      output.length!==calls.length+state.final.length||output.some(v=>!/^\d+$/.test(v)||BigInt(v)>4294967295n))fail("invalid native batch response");
    return {results:output.slice(0,calls.length),state:Object.fromEntries(state.final.map((a,i)=>[a,output[calls.length+i]])),trace:[],
      plan:batch.plan,execution:{backend:"native-x86-openmp",strategy:dispatch.strategy,workers:team,requestedWorkers:requested,buildSeconds,kernelSeconds,
        synchronizationPhases:dispatch.strategy==="serial"?0:dispatch.strategy==="components"?1:dispatch.groups.length,
        estimatedInstructionWork:dispatch.estimatedInstructionWork,...(dispatch.estimatedUnitSlots?{estimatedUnitSlots:dispatch.estimatedUnitSlots}:{}),
        scope:"Anonymous RAM in a child process; one OpenMP team for verified groups or waves; time includes dispatch and synchronization but not compilation."}};
  }finally{rmSync(dir,{recursive:true,force:true});}
}

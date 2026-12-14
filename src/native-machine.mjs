// Target-specific extraction from the existing canonical integer graph.
// Candidate schedules never alter the source program. Each accepted byte
// sequence is independently decoded and checked before it can be exported.
import {machineCandidateRoots,makeMachineGraph} from "./native-machine-plan.mjs";
import {createX86Emitter,prepareX86Arithmetic} from "./native-machine-x86.mjs";
import {scheduleThumb} from "./native-machine-thumb.mjs";
import {machineStorage} from "./native-machine-storage.mjs";
import {machineScheduleCandidates,machineSchedulePressure} from "./native-machine-schedule.mjs";
import {machineArguments,machineRegisters,machineFunction,machineDomain,machinePolynomial,machineResultRange,machineResultFits,MachineLoweringUnsupported,machineTarget} from "./native-machine-domain.mjs";
import {verifyNativeMachine} from "./native-machine-verify.mjs";
import {createHash} from "node:crypto";
const commutative=new Set(["add","mul"]);
const cache=new WeakMap();
const unsupported=reason=>{throw new MachineLoweringUnsupported(reason);};

function graph(root,width,immediates){
  const result=makeMachineGraph(root,width),order=[];
  // Immediate multiplication and shifts do not make their constant a live
  // register value. Preserve the ordinary schedule as an alternative.
  const reachable=new Set();
  function prepare(n){
    if(reachable.has(n))return;reachable.add(n);
    prepareX86Arithmetic(n,width,immediates);
    n.inputs.forEach(prepare);order.push(n);
  }
  prepare(result);return {result,order};
}
function schedule(fn,root,width,interpretation,immediates,preferLea=false,ordering="source",stack=false){
  const {result,order:sourceOrder}=graph(root,width,immediates);
  const chosen=ordering==="pressure"?machineScheduleCandidates(sourceOrder,result,{registers:machineRegisters.length}).at(-1):
    {name:"source",order:sourceOrder,...machineSchedulePressure(sourceOrder,result)};
  const {order}=chosen;
  const emitter=createX86Emitter(width),{constant,move,stackAccess}=emitter;
  const abi=machineTarget("x86_64-sysv"),storage=machineStorage(order,result,{registers:machineRegisters,
    arguments:new Map(fn.parameters.map((p,i)=>[p.name,machineArguments[i]])),
    wordBytes:width/8,stackAlignment:abi.stackAlignment,stackCapacity:stack?abi.maxStackBytes:0,constant,
    load:(r,offset)=>stackAccess(true,r,offset),store:(r,offset)=>stackAccess(false,r,offset)});
  for(const n of order){
    if(n.op==="var")continue;
    if(n.op==="literal"){storage.literal(n);continue;}
    const allocation=storage.operands(n),{dies,register,available}=allocation,inputs=n.inputs.slice();
    if(commutative.has(n.op)&&inputs.length===2&&dies(inputs[1])&&(!dies(inputs[0])||register(inputs[1])===0&&register(inputs[0])!==0))inputs.reverse();
    const dst=emitter.arithmetic(n,inputs,allocation,{immediates,preferLea,result:n===result});
    allocation.finish(dst);
  }
  move(0,storage.result());
  const info=storage.describe(),frame=emitter.finish(info,interpretation);
  return {...frame,schedule:chosen.name,...info,abstractPeakRegisters:chosen.peak};
}
function fitsHostResult(range){return machineResultFits(range,64,"signed");}
export function compileNativeMachine(input,name,{optimize=true,wordWidth="auto",proofCacheDir,target="x86_64-sysv",scheduling="auto",storage="auto"}={}){
  const abi=machineTarget(target),{program,fn}=machineFunction(input,name,target);
  if(!["auto",32,64].includes(wordWidth))throw new Error("Invalid machine word selection");
  if(!["auto","source"].includes(scheduling))throw new Error("Invalid machine scheduling selection");
  if(!["auto","registers"].includes(storage))throw new Error("Invalid machine storage selection");
  const key=JSON.stringify([target,name,optimize,wordWidth,scheduling,storage]);
  let entries=cache.get(program);if(!entries){entries=new Map();cache.set(program,entries);}
  // Only immutable strings/metadata are cached; callers cannot mutate the
  // accepted executable bytes or invalidate the evidence through a view.
  if(proofCacheDir===undefined&&entries.has(key))return structuredClone(entries.get(key));
  const domain=machineDomain(fn,target),[terms]=machinePolynomial(fn,[fn.body]),range=machineResultRange(fn,domain,terms);
  if(target==="x86_64-sysv"&&!fitsHostResult(range))unsupported("Cannot prove that the exact result fits the signed 64-bit ABI");
  const representations=[];
  if(wordWidth!==64){
    if(machineResultFits(range,32,"unsigned"))representations.push([32,"unsigned"]);
    else if(machineResultFits(range,32,"signed"))representations.push([32,"signed"]);
  }
  if(wordWidth!==32&&abi.abiWidth===64)representations.push([64,"signed"]);
  if(!representations.length)unsupported("Cannot prove that the exact result fits the requested machine word");
  const roots=machineCandidateRoots(fn,optimize);
  const candidates=[],failures=[];
  let selected,evidence;
  function search(stack){
    const start=candidates.length;
    for(const {root,method} of roots)for(const [width,interpretation] of representations)
      for(const [immediates,preferLea] of optimize?[[false,false],[true,false],[true,true]]:[[false,false]])
      for(const ordering of optimize&&scheduling==="auto"?["source","pressure"]:["source"]){
        try{
          const candidate=target==="armv7m-thumb"?scheduleThumb(fn,root,{immediates,preferWide:preferLea,ordering,stack}):
            schedule(fn,root,width,interpretation,immediates,preferLea,ordering,stack);
          if(ordering==="pressure"&&candidate.schedule==="source")continue;
          candidates.push({...candidate,width,interpretation,method,immediates,preferLea});
        }catch(error){
          if(!(error instanceof MachineLoweringUnsupported))throw error;
          failures.push(error.message);
        }
      }
    const ranked=candidates.slice(start).sort((a,b)=>a.cost-b.cost||a.bytes.length-b.bytes.length||
      a.instructions-b.instructions||a.width-b.width||(a.stackBytes??0)-(b.stackBytes??0)||a.peakRegisters-b.peakRegisters);
    candidates.splice(start,ranked.length,...ranked);
    for(const c of ranked){
      try{evidence=verifyNativeMachine(program,name,c.bytes,{...c,target,proofCacheDir});selected=c;return;}
      catch(error){failures.push(error.message);}
    }
  }
  // RAM is a fallback when no register-only candidate can be verified.
  // Do not pay the stack-search cost for already successful kernels.
  search(false);
  if(!selected&&storage==="auto")search(true);
  if(!selected)unsupported("No verified machine schedule: "+[...new Set(failures)].join("; "));
  const hex=Buffer.from(selected.bytes).toString("hex"),symbol="gs_machine_"+name;
  const assembly=[...(target==="armv7m-thumb"?[".syntax unified",".thumb",".cpu cortex-m3"]:[]),".text",".globl "+symbol,".type "+symbol+(target==="armv7m-thumb"?", %function":", @function"),...(target==="armv7m-thumb"?[".thumb_func"]:[]),symbol+":",
    ...Array.from({length:Math.ceil(selected.bytes.length/16)},(_,i)=>"  .byte "+Array.from(selected.bytes.slice(i*16,i*16+16),b=>"0x"+b.toString(16).padStart(2,"0")).join(", ")),
    ".size "+symbol+", .-"+symbol,...(target==="armv7m-thumb"?[]:['.section .note.GNU-stack,"",@progbits']),""].join("\n");
  const result={schema:"gs-code/native-machine-v1",target,symbol,hex,assembly,
    codeHash:createHash("sha256").update(selected.bytes).digest("hex"),
    evidence,selection:{method:selected.method,immediates:selected.immediates,estimatedCost:selected.cost,
      schedule:selected.schedule,peakRegisters:selected.peakRegisters,abstractPeakRegisters:selected.abstractPeakRegisters,
      storage:evidence.stackBytes?"private-stack":"registers",stackBytes:evidence.stackBytes,stackReads:evidence.stackReads,stackWrites:evidence.stackWrites,
      peakSlots:selected.peakSlots??0,rematerializations:selected.rematerializations??0,
      costModel:target==="armv7m-thumb"?"thumb-instruction-and-memory-access-count-v1":"scalar-instruction-weights-v2 (imul=3, stack-access=2, others=1)",candidates:candidates.length,
      rejected:[...new Set(failures)],alternatives:candidates.map(c=>({width:c.width,interpretation:c.interpretation,method:c.method,immediates:c.immediates,schedule:c.schedule,peakRegisters:c.peakRegisters,abstractPeakRegisters:c.abstractPeakRegisters,stackBytes:c.stackBytes??0,stackReads:c.stackReads??0,stackWrites:c.stackWrites??0,bytes:c.bytes.length,instructions:c.instructions,estimatedCost:c.cost}))}};
  if(proofCacheDir===undefined)entries.set(key,result);return structuredClone(result);
}

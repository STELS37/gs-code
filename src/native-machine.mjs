// Target-specific extraction from the existing canonical integer graph.
// Candidate schedules never alter the source program. Each accepted byte
// sequence is independently decoded and checked before it can be exported.
import {machineCandidateRoots,makeMachineGraph} from "./native-machine-plan.mjs";
import {createX86Emitter,prepareX86Arithmetic} from "./native-machine-x86.mjs";
import {scheduleRiscv} from "./native-machine-riscv.mjs";
import {machineAssembly} from "./native-machine-targets.mjs";
import {scheduleThumb} from "./native-machine-thumb.mjs";
import {machineStorage} from "./native-machine-storage.mjs";
import {machineScheduleCandidates,machineSchedulePressure} from "./native-machine-schedule.mjs";
import {machineArguments,machineRegisters,machineFunction,machineDomain,machinePolynomial,machineResultRange,machineResultFits,MachineLoweringUnsupported,machineTarget} from "./native-machine-domain.mjs";
import {isNativeArithmeticRegion} from "./native-polynomial.mjs";
import {nativeRewriteIdentity} from "./native-rewrite.mjs";
import {machineControlPlan,sharedMachineControlPlans} from "./native-machine-control.mjs";
import {encodeMachineControl} from "./native-machine-control-codegen.mjs";
import {machineScale,machineQuotientRange,quotientArithmeticRoot,finishMachineQuotient} from "./native-machine-quotient.mjs";
import {verifyNativeMachine,verifyMachineLeaf} from "./native-machine-verify.mjs";
import {createHash} from "node:crypto";
import {applyMachineTimingFeedback,machineScheduleFootprint} from "./native-machine-feedback.mjs";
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
function schedule(fn,root,width,interpretation,immediates,preferLea=false,ordering="source",stack=false,outputRegister,reservedRegisters=[]){
  const {result,order:sourceOrder}=graph(root,width,immediates);
  const chosen=ordering==="pressure"?machineScheduleCandidates(sourceOrder,result,{registers:machineRegisters.length}).at(-1):
    {name:"source",order:sourceOrder,...machineSchedulePressure(sourceOrder,result)};
  const {order}=chosen;
  const emitter=createX86Emitter(width),{constant,move,stackAccess}=emitter;
  const abi=machineTarget("x86_64-sysv"),storage=machineStorage(order,result,{registers:machineRegisters,
    arguments:new Map(fn.parameters.map((p,i)=>[p.name,machineArguments[i]])),
    preserveRegisters:outputRegister===undefined?[]:[...abi.arguments.slice(0,fn.parameters.length),outputRegister,...reservedRegisters],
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
  move(outputRegister??0,storage.result());
  const info=storage.describe(),frame=emitter.finish(info,interpretation);
  return {...frame,schedule:chosen.name,...info,abstractPeakRegisters:chosen.peak};
}
function fitsHostResult(range){return machineResultFits(range,64,"signed");}
export function compileNativeMachine(input,name,{optimize=true,wordWidth="auto",proofCacheDir,target="x86_64-sysv",scheduling="auto",storage="auto",objective="latency",rewrites,machineFeedback,collectCandidates,guideCandidates}={}){
  const abi=machineTarget(target),{program,fn,scale}=machineFunction(input,name,target);
  if(!["auto",32,64].includes(wordWidth))throw new Error("Invalid machine word selection");
  if(!["auto","source"].includes(scheduling))throw new Error("Invalid machine scheduling selection");
  if(!["auto","registers"].includes(storage))throw new Error("Invalid machine storage selection");
  if(!["latency","size"].includes(objective))throw new Error("Invalid machine selection objective");
  const key=JSON.stringify([target,name,optimize,wordWidth,scheduling,storage,objective,nativeRewriteIdentity(rewrites)]);
  let entries=cache.get(program);if(!entries){entries=new Map();cache.set(program,entries);}
  // Only immutable strings/metadata are cached; callers cannot mutate the
  // accepted executable bytes or invalidate the evidence through a view.
  const feedbackOptions={target,optimize,wordWidth,scheduling,storage,objective,rewrites,proofCacheDir};
  if(machineFeedback&&!collectCandidates){
    const measured=applyMachineTimingFeedback(program,name,{fn,scale},feedbackOptions,machineFeedback);
    if(measured)return measured;
  }
  if(!collectCandidates&&proofCacheDir===undefined&&entries.has(key))return structuredClone(entries.get(key));
  const control=!isNativeArithmeticRegion(fn.body),plan=control?machineControlPlan(fn,target):undefined;
  const domain=machineDomain(fn,target),range=machineQuotientRange(control?plan.range:machineResultRange(fn,domain,machinePolynomial(fn,[fn.body])[0]),scale);
  if(abi.abiWidth===64&&!fitsHostResult(range))unsupported("Cannot prove that the exact result fits the signed 64-bit ABI");
  const representations=[];
  const fits=(width,interpretation)=>{
    try{return machineResultFits(range,machineScale(scale,width).bits,interpretation);}catch{return false;}
  };
  if(wordWidth!==64){
    if(fits(32,"unsigned"))representations.push([32,"unsigned"]);
    else if(fits(32,"signed"))representations.push([32,"signed"]);
  }
  if(wordWidth!==32&&abi.abiWidth===64&&fits(64,"signed"))representations.push([64,"signed"]);
  if(!representations.length)unsupported("Cannot prove that the exact result fits the requested machine word");
  const controlPlans=control?(optimize?sharedMachineControlPlans(fn,target,plan):[plan]):[];
  const candidates=[],failures=[];
  const rank=(a,b)=>a.cost-b.cost||(a.pathCost??a.cost)-(b.pathCost??b.cost)||(a.shortPathCost??a.cost)-(b.shortPathCost??b.cost)||a.bytes.length-b.bytes.length||
    a.instructions-b.instructions||a.width-b.width||(a.stackBytes??0)-(b.stackBytes??0)||a.peakRegisters-b.peakRegisters;
  const arithmeticRank=objective==="size"?(a,b)=>a.bytes.length-b.bytes.length||rank(a,b):rank;
  function arithmeticCandidates(body,choices,stack,resultScale=scale,outputRegister,reservedRegisters=[]){
    const out=[];
    for(const [width,interpretation] of choices)
      for(const {root,method,researchRules} of machineCandidateRoots(resultScale===1n?body:{...body,body:quotientArithmeticRoot(body.body,resultScale,width)},optimize,rewrites))
      for(const [immediates,preferLea] of optimize?[[false,false],[true,false],[true,true]]:[[false,false]])
      for(const ordering of optimize&&scheduling==="auto"?["source","pressure"]:["source"]){
        try{
          const candidate=target==="armv7m-thumb"?scheduleThumb(body,root,{immediates,preferWide:preferLea,ordering,stack,outputRegister,reservedRegisters}):
            target==="riscv32-ilp32"?scheduleRiscv(body,root,{immediates,ordering,stack,outputRegister,reservedRegisters}):schedule(body,root,width,resultScale===1n?interpretation:"unsigned",immediates,preferLea,ordering,stack,outputRegister,reservedRegisters);
          if(ordering==="pressure"&&candidate.schedule==="source")continue;
          out.push({...finishMachineQuotient(candidate,target,width,interpretation,resultScale),width,interpretation,method,immediates,preferLea,...(researchRules?{researchRules}:{})});
        }catch(error){
          if(!(error instanceof MachineLoweringUnsupported))throw error;
          failures.push(error.message);
        }
      }
    return out.sort(arithmeticRank);
  }
  // Reuse the arithmetic scheduler with caller-owned registers pinned.
  // The final move publishes a value into an otherwise unused register;
  // the independent decoder checks every instruction before that move.
  function preservedKernel(body,terms,domain,outputRegister,modularObservation=false,reservedRegisters=[]){
    for(const c of arithmeticCandidates(body,[[abi.abiWidth,"signed"]],false,1n,outputRegister,reservedRegisters)){
      try{
        const checked=verifyMachineLeaf(body,c.bytes,{target,width:abi.abiWidth,interpretation:"signed",domain,terms,observationRegister:outputRegister,modularObservation,reservedRegisters});
        const retBytes=target==="x86_64-sysv"?1:target==="armv7m-thumb"?2:4;
        if(checked.consumed+retBytes!==c.bytes.length||checked.stackBytes)continue;
        return {...c,outputRegister};
      }catch(error){failures.push(error.message);}
    }
  }
  // All layout alternatives refer to the same immutable source leaves.
  // Retain each independently checked arithmetic schedule for this
  // compilation, rather than rescheduling it for every control layout.
  const leafKernels=new Map(),preservedKernels=new Map(),framedKernels=new Map();
  const observedLeafKernels=new Map();
  function leafKernel(n,width,interpretation,stack,domain){
    if(!leafKernels.has(n))leafKernels.set(n,new Map());
    const cache=leafKernels.get(n),key=JSON.stringify([width,interpretation,stack]);
    if(cache.has(key))return cache.get(key);
    const body={...fn,body:n.root};let result;
    for(const c of arithmeticCandidates(body,[[width,interpretation]],stack)){
      try{verifyMachineLeaf(body,c.bytes,{target,width,interpretation,domain,terms:n.terms,scale});result=c;break;}
      catch(error){failures.push(error.message);}
    }
    cache.set(key,result);return result;
  }
  function observedLeafKernel(n,plan,width,interpretation,stack){
    const ordinary=leafKernel(n,width,interpretation,stack,plan.domains.get(n)),rewrite=plan.leafBodies?.get(n);
    if(!rewrite)return ordinary;
    const layout=plan.observations;
    if(!observedLeafKernels.has(layout))observedLeafKernels.set(layout,new Map());
    const cache=observedLeafKernels.get(layout),key=JSON.stringify([n.id,width,interpretation,stack]);
    if(cache.has(key))return cache.get(key);
    const body={...fn,parameters:plan.controlParameters,body:rewrite.root},
      observationBindings=new Map(plan.observations.map(o=>[o.name,o.root]));
    let result=ordinary;
    for(const c of arithmeticCandidates(body,[[width,interpretation]],stack)){
      if(result&&arithmeticRank(result,c)<=0)break;
      try{
        verifyMachineLeaf(body,c.bytes,{target,width,interpretation,domain:plan.domains.get(n),terms:n.terms,scale,
          sourceFn:fn,observationBindings});
        result=c;break;
      }catch(error){failures.push(error.message);}
    }
    cache.set(key,result);return result;
  }
  function sharedPreservedKernel(body,terms,domain,register,modular=false,reservedRegisters=[]){
    const key=JSON.stringify([body.parameters.map(p=>p.name),register,modular,reservedRegisters,
      terms.map(t=>[String(t.coefficient),t.powers])]);
    if(!preservedKernels.has(key))preservedKernels.set(key,preservedKernel(body,terms,domain,register,modular,reservedRegisters));
    return preservedKernels.get(key);
  }
  let selected,evidence;
  function search(stack){
    const batch=[];
    if(!control)batch.push(...arithmeticCandidates(fn,representations,stack));
    else for(const plan of controlPlans)for(const [width,interpretation] of representations){
      const kernels=new Map();
      for(const n of plan.leaves){
        const k=observedLeafKernel(n,plan,width,interpretation,stack);
        if(!k)break;kernels.set(n,k);
      }
      if(kernels.size!==plan.leaves.length)continue;
      const observationKernels=[];
      for(const o of plan.observations??[]){
        const k=sharedPreservedKernel({...fn,body:o.root,parameters:plan.observationAt?fn.parameters:o.parameters},o.terms,
          plan.domain,o.register,!!o.modular,plan.observationAt?plan.observations.map(v=>v.register):[]);
        if(!k)break;observationKernels.push(k);
      }
      if(observationKernels.length!==(plan.observations?.length??0))continue;
      const guardKernels=new Map(),computed=plan.decisions.filter(n=>n.guard.computed);
      for(const n of computed){
        const guard=n.guard,body={...fn,parameters:plan.controlParameters??fn.parameters,body:guard.root},width=abi.abiWidth;
        if(guardKernels.has(guard.key))continue;
        const reg=target==="x86_64-sysv"?0:target==="armv7m-thumb"?12:31,
          preserved=optimize||storage==="registers"?sharedPreservedKernel(body,guard.terms,plan.domain,reg):undefined;
        if(preserved){guardKernels.set(guard.key,preserved);continue;}
        if(!stack){failures.push("Computed decision requires a private stack frame");break;}
        const key=JSON.stringify([guard.key,body.parameters.map(p=>p.name),stack]);
        if(!framedKernels.has(key)){
          let result;
          for(const c of arithmeticCandidates(body,[[width,"signed"]],stack,1n)){
            try{
              verifyMachineLeaf(body,c.bytes,{target,width,interpretation:"signed",domain:plan.domain,terms:guard.terms});
              result=c;break;
            }catch(error){failures.push(error.message);}
          }
          framedKernels.set(key,result);
        }
        const framed=framedKernels.get(key);
        if(framed)guardKernels.set(guard.key,framed);
      }
      if(computed.some(n=>!guardKernels.has(n.guard.key)))continue;
      try{
        const researchRules=[...new Map([...kernels.values()].flatMap(k=>(k.researchRules??[]).map(r=>[r.rule,r]))).values()];
        const controlCandidate=encodeMachineControl(plan,kernels,target,{compact:optimize,guardKernels,observationKernels});
        if(!stack&&controlCandidate.stackBytes){failures.push("Control decision requires a private stack frame");continue;}
        const positions=collectCandidates?new Map(plan.order.map((n,i)=>[n,i])):undefined;
        const layoutFootprint=collectCandidates?[
          (plan.observations??[]).map(o=>[!!o.modular,!!o.leafOnly,o.terms.map(t=>t.powers)]),
          plan.order.map(n=>n.kind==="leaf"?["leaf",machineScheduleFootprint(kernels.get(n))]:
            ["branch",n.guard.op,!!n.guard.computed,n.guard.left,n.guard.right?.kind,
              positions.get(n.yes),positions.get(n.no)]),
          [...(plan.observationAt??new Map())].map(([n,os])=>[positions.get(n),os.map(o=>o.register)]),
          observationKernels.map(machineScheduleFootprint)]:undefined;
        batch.push({...controlCandidate,width,interpretation,method:"conditional-dag",immediates:optimize,layoutFootprint,
          ...(researchRules.length?{researchRules}:{})});
      }
      catch(error){failures.push(error.message);}
    }
    // A control graph executes one path, not all its blocks. Prefer a
    // shorter worst weighted path, then the cheaper static layout and
    // shorter bypass path. Ordinary arithmetic retains its original
    // cost ordering. The independent verifier still accepts the bytes.
    const latency=(a,b)=>(a.pathCost??a.cost)-(b.pathCost??b.cost)||rank(a,b);
    batch.sort(objective==="size"?(a,b)=>a.bytes.length-b.bytes.length||latency(a,b):control?latency:rank);
    candidates.push(...batch);
    const checked=new Map();
    function verify(c){
      if(checked.has(c))return checked.get(c);
      let proof;
      try{
        proof=verifyNativeMachine(program,name,c.bytes,{...c,target,proofCacheDir});
        if(proof.control?.unusedArithmeticObservations)proof=undefined;
      }catch(error){failures.push(error.message);}
      checked.set(c,proof);return proof;
    }
    for(const c of batch){
      const proof=verify(c);
      if(proof){selected=c;evidence=proof;break;}
    }
    if(selected&&collectCandidates){
      // Sample distinct executable candidates from the same extraction
      // pass, covering latency, footprint, static and bypass costs.
      // No raw candidate leaves this boundary without its byte proof.
      const artifact=(c,proof)=>({
        hex:Buffer.from(c.bytes).toString("hex"),codeHash:proof.codeHash,
        width:c.width,interpretation:c.interpretation,
        bytes:proof.bytes,stackBytes:proof.stackBytes,instructions:proof.instructions,
        estimatedCost:c.cost,estimatedPathCost:c.pathCost??c.cost,
        estimatedShortPathCost:c.shortPathCost??c.cost,shape:machineScheduleFootprint(c)});
      const base=artifact(selected,evidence),measured=[base],seen=new Set([evidence.codeHash]);
      const orders=[(a,b)=>a.bytes.length-b.bytes.length||latency(a,b),rank,
        (a,b)=>(a.shortPathCost??a.cost)-(b.shortPathCost??b.cost)||latency(a,b),latency];
      const queues=orders.map(compare=>batch.slice().sort(compare)),cursors=queues.map(()=>0);
      function* nominations(){
        while(cursors.some((i,k)=>i<queues[k].length)){
          for(let k=0;k<queues.length;k++){
            for(let i=cursors[k];i<queues[k].length;i++){
              cursors[k]=i+1;
              const c=queues[k][i],hash=createHash("sha256").update(c.bytes).digest("hex");
              if(seen.has(hash)||c.bytes.length>16384)continue;
              seen.add(hash);yield {candidate:c,codeHash:hash,shape:machineScheduleFootprint(c)};break;
            }
          }
        }
      }
      const candidates=nominations(),nominees=[];
      for(let i=0;i<5;i++){const next=candidates.next();if(next.done)break;nominees.push(next.value);}
      const learned=guideCandidates?.(base,nominees),
        guided=Array.isArray(learned?.nominees)&&learned.nominees.length>0&&
          learned.nominees.length<nominees.length&&new Set(learned.nominees).size===learned.nominees.length&&
          learned.nominees.every(row=>nominees.includes(row))&&learned.guidance,
        ordered=guided?learned.nominees:nominees;
      let attempts=0,guidance=guided?learned.guidance:undefined;
      const tried=new Set();
      function check(row){
        if(tried.has(row)||attempts>=18)return;
        tried.add(row);attempts++;
        const proof=verify(row.candidate);
        if(proof)measured.push(artifact(row.candidate,proof));
      }
      for(const row of ordered)check(row);
      // If a nominated family member cannot be proved for this exact
      // program, fall back to ordinary bounded discovery. History never
      // relaxes byte verification or removes the static incumbent.
      if(!guidance||measured.length!==ordered.length+1||measured.length<2){
        guidance=undefined;
        for(const row of nominees){if(measured.length>=6)break;check(row);}
        for(const row of candidates){if(measured.length>=6||attempts>=18)break;check(row);}
      }
      collectCandidates(measured,guidance);
    }
  }
  // RAM is a fallback when no register-only candidate can be verified.
  search(false);
  if(!selected&&storage==="auto")search(true);
  if(!selected)unsupported("No verified machine schedule: "+[...new Set(failures)].join("; "));
  const hex=Buffer.from(selected.bytes).toString("hex"),symbol="gs_machine_"+name;
  const assembly=machineAssembly(target,symbol,selected.bytes);
  const result={schema:"gs-code/native-machine-v1",target,symbol,hex,assembly,
    codeHash:createHash("sha256").update(selected.bytes).digest("hex"),
    evidence,selection:{objective,method:selected.method,immediates:selected.immediates,estimatedCost:selected.cost,
      ...(selected.researchRules?{researchRules:selected.researchRules}:{}),
      schedule:selected.schedule,estimatedPathCost:selected.pathCost??selected.cost,estimatedShortPathCost:selected.shortPathCost??selected.cost,peakRegisters:selected.peakRegisters,abstractPeakRegisters:selected.abstractPeakRegisters,
      storage:evidence.stackBytes?"private-stack":"registers",stackBytes:evidence.stackBytes,stackReads:evidence.stackReads,stackWrites:evidence.stackWrites,
      peakSlots:selected.peakSlots??0,rematerializations:selected.rematerializations??0,
      costModel:target==="armv7m-thumb"?"thumb-instruction-and-memory-access-count-v1":target==="riscv32-ilp32"?"rv32im-static-weights-v1 (mul=3, stack-access=2, others=1)":"scalar-instruction-weights-v2 (imul=3, stack-access=2, others=1)",candidates:candidates.length,
      rejected:[...new Set(failures)],alternatives:candidates.map(c=>({width:c.width,interpretation:c.interpretation,method:c.method,immediates:c.immediates,schedule:c.schedule,peakRegisters:c.peakRegisters,abstractPeakRegisters:c.abstractPeakRegisters,stackBytes:c.stackBytes??0,stackReads:c.stackReads??0,stackWrites:c.stackWrites??0,bytes:c.bytes.length,instructions:c.instructions,estimatedCost:c.cost,estimatedPathCost:c.pathCost??c.cost,estimatedShortPathCost:c.shortPathCost??c.cost}))}};
  if(!collectCandidates&&proofCacheDir===undefined)entries.set(key,result);return structuredClone(result);
}

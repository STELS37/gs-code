import { machineAssembly, machineControlPlan, sharedMachineControlPlans, encodeMachineControl, machineScale, machineQuotientRange, quotientArithmeticRoot, finishMachineQuotient, machineResidueClass } from './native-machine-control.mjs';
import { machineArguments, machineRegisters, machineFunction, machineDomain, machinePolynomial, machineResultRange, machineResultFits, MachineLoweringUnsupported, machineTarget, polynomialIdentity, admitNativeMachineArguments } from './native-machine-domain.mjs';
import { isNativeArithmeticRegion } from './native-polynomial.mjs';
import { nativeRewriteIdentity, planNativeArithmetic } from './native-arithmetic-opt.mjs';
import { verifyNativeMachine, verifyMachineLeaf, verifyNativeFirmware, mps2An385, planMachineMemoryFlow } from './native-machine-verify.mjs';
import { createHash } from 'node:crypto';
import { compileNativeIntegerArena } from './native-integer-arena.mjs';
import { readFileSync, readdirSync, mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { hostname, cpus, tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { performance } from 'node:perf_hooks';
import { z } from './zero-dep-schema.mjs';
import { hashObject, digest } from './snapshot.mjs';
import { mapNativeExpressionGraph, encodeNativeExpressionGraph, decodeNativeExpressionGraph, evaluateNativeGraph } from './native-expression-graph.mjs';
import { selectMeasuredArithmetic } from './native-arithmetic-feedback.mjs';
import { createTimingFamilyIndex } from './native-arithmetic-economy.mjs';
import { compileNative, validateNativeProgram } from './native-language.mjs';
import { compileNativeLinuxRegions } from './native-machine-linux.mjs';
import { nativeFunctions as gs } from '../scripts/legacy-archive/generated/native-x86-codegen.mjs';
import { nativeFunctions as controlGS } from '../scripts/legacy-archive/generated/native-x86-control.mjs';
import { selfhostModules, readSelfhostSource } from './selfhost/modules.mjs';

// Target-specific extraction from the existing canonical integer graph.
// Candidate schedules never alter the source program. Each accepted byte
// sequence is independently decoded and checked before it can be exported.
export {createNativeIntegerExecutor} from "./native-integer-arena.mjs";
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
    machineScheduleNamed(sourceOrder,result,ordering);
  if(!chosen)unsupported("Unavailable arithmetic schedule");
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
export function compileNativeMachine(input,name,{optimize=true,wordWidth="auto",proofCacheDir,target="x86_64-sysv",scheduling="auto",storage="auto",objective="latency",rewrites,machineFeedback,collectCandidates,guideCandidates,replayRecipes,kernelFeedback,collectFragments,selfhost=false,integerArena}={}){
  // The packed exact ABI is explicit: a word-returning caller cannot
  // accidentally receive a region descriptor or a truncated wide result.
  if(integerArena!==undefined){
    if(!integerArena||typeof integerArena!=="object"||Array.isArray(integerArena))throw Error("Invalid integer arena options");
    return compileNativeIntegerArena(input,name,{...integerArena,target});
  }
  const abi=machineTarget(target),{program,fn,scale}=machineFunction(input,name,target);
  if(!["auto",32,64].includes(wordWidth))throw new Error("Invalid machine word selection");
  if(!["auto","source"].includes(scheduling))throw new Error("Invalid machine scheduling selection");
  if(!["auto","registers"].includes(storage))throw new Error("Invalid machine storage selection");
  if(!["latency","size"].includes(objective))throw new Error("Invalid machine selection objective");
  if(typeof selfhost!=="boolean")throw new Error("Invalid self-host machine selection");
  if(selfhost){
    if(target!=="x86_64-sysv"||wordWidth===32||collectCandidates||collectFragments||replayRecipes)
      unsupported("The self-host DAG emitter currently selects a single signed x86-64 scalar kernel");
    const result=compileNativeSelfhostMachine(program,name,{proofCacheDir});
    if(storage==="registers"&&result.evidence.stackBytes)unsupported("Self-host allocation needs private stack storage");
    return result;
  }
  const key=JSON.stringify([target,name,optimize,wordWidth,scheduling,storage,objective,nativeRewriteIdentity(rewrites)]);
  let entries=cache.get(program);if(!entries){entries=new Map();cache.set(program,entries);}
  // Only immutable strings/metadata are cached; callers cannot mutate the
  // accepted executable bytes or invalidate the evidence through a view.
  const feedbackOptions={target,optimize,wordWidth,scheduling,storage,objective,rewrites,proofCacheDir};
  if(machineFeedback&&!collectCandidates){
    const measured=applyMachineTimingFeedback(program,name,{fn,scale},feedbackOptions,machineFeedback);
    if(measured)return measured;
  }
  kernelFeedback??=machineFragmentLookup(machineFeedback?.fragments);
  const fragmentMode=!!(kernelFeedback||collectFragments);
  if(!collectCandidates&&!fragmentMode&&proofCacheDir===undefined&&entries.has(key))return structuredClone(entries.get(key));
  const control=!isNativeArithmeticRegion(fn.body),basePlan=control?machineControlPlan(fn,target):undefined;
  const domain=machineDomain(fn,target),range=machineQuotientRange(control?basePlan.range:machineResultRange(fn,domain,machinePolynomial(fn,[fn.body])[0]),scale);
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
  let controlPlans;
  const candidates=[],failures=[];
  const rank=(a,b)=>a.cost-b.cost||(a.pathCost??a.cost)-(b.pathCost??b.cost)||(a.shortPathCost??a.cost)-(b.shortPathCost??b.cost)||a.bytes.length-b.bytes.length||
    a.instructions-b.instructions||a.width-b.width||(a.stackBytes??0)-(b.stackBytes??0)||a.peakRegisters-b.peakRegisters;
  const arithmeticRank=objective==="size"?(a,b)=>a.bytes.length-b.bytes.length||rank(a,b):rank;
  let schedules=0,layouts=0,replayed=false;
  let fragmentHits=0,fragmentMisses=0,fragmentRejected=0,avoidedSchedules=0,fragmentRootHits=0;
  const discoveredFragments=new Map(),fragmentSemantics=new WeakMap(),fragmentBindings=new WeakMap();
  const construction=()=>({mode:replayed?"recipe-replay":"search",schedules,layouts,
    ...(fragmentMode?{fragmentHits,fragmentMisses,fragmentRejected,avoidedSchedules,fragmentRootHits}:{})});
  function rootsFor(body,resultScale,width){
    return machineCandidateRoots(resultScale===1n?body:{...body,body:quotientArithmeticRoot(body.body,resultScale,width)},optimize,rewrites);
  }
  function emitArithmetic(body,rootSpec,index,width,interpretation,stack,resultScale,outputRegister,reservedRegisters,immediates,preferLea,ordering){
    const {root,method,researchRules}=rootSpec;
    schedules++;
    const candidate=target==="armv7m-thumb"?scheduleThumb(body,root,{immediates,preferWide:preferLea,ordering,stack,outputRegister,reservedRegisters}):
      target==="riscv32-ilp32"?scheduleRiscv(body,root,{immediates,ordering,stack,outputRegister,reservedRegisters}):schedule(body,root,width,resultScale===1n?interpretation:"unsigned",immediates,preferLea,ordering,stack,outputRegister,reservedRegisters);
    if(ordering==="pressure"&&candidate.schedule==="source")return;
    return {...finishMachineQuotient(candidate,target,width,interpretation,resultScale),width,interpretation,method,immediates,preferLea,
      kernelRecipe:[index,method,immediates,preferLea,candidate.schedule],
      ...(collectFragments&&!researchRules?.length?{fragmentRoot:root}:{}),...(researchRules?{researchRules}:{})};
  }
  function arithmeticCandidates(body,choices,stack,resultScale=scale,outputRegister,reservedRegisters=[]){
    const out=[];
    for(const [width,interpretation] of choices)
      for(const [index,rootSpec] of rootsFor(body,resultScale,width).entries())
      for(const [immediates,preferLea] of optimize?[[false,false],[true,false],[true,true]]:[[false,false]])
      for(const ordering of optimize&&scheduling==="auto"?["source","pressure"]:["source"]){
        try{
          const candidate=emitArithmetic(body,rootSpec,index,width,interpretation,stack,resultScale,outputRegister,reservedRegisters,immediates,preferLea,ordering);
          if(candidate)out.push(candidate);
        }catch(error){
          if(!(error instanceof MachineLoweringUnsupported))throw error;
          failures.push(error.message);
        }
      }
    return out.sort(arithmeticRank);
  }
  // A recipe contains compiler choices, never executable bytes or
  // expressions from the training function. Every root and operand is
  // reconstructed from the new function using the ordinary extraction.
  function recipeKernel(body,recipe,width,interpretation,stack,resultScale=scale,outputRegister,reservedRegisters=[]){
    const [index,method,immediates,preferLea,ordering]=recipe,
      rootSpec=rootsFor(body,resultScale,width)[index];
    if(!rootSpec||rootSpec.method!==method)unsupported("Learned arithmetic root changed");
    const c=emitArithmetic(body,rootSpec,index,width,interpretation,stack,resultScale,outputRegister,reservedRegisters,immediates,preferLea,ordering);
    if(!c||JSON.stringify(c.kernelRecipe)!==JSON.stringify(recipe))unsupported("Learned arithmetic schedule changed");
    return outputRegister===undefined?c:{...c,outputRegister};
  }
  function fragmentIdentity(body,width,interpretation,stack,resultScale,outputRegister,reservedRegisters){
    return fragmentMode?machineFragmentIdentity(body,{target,width,interpretation,stack,scale:resultScale,outputRegister,reservedRegisters,
      optimize,scheduling,objective,rewrites,semanticCache:fragmentSemantics}):undefined;
  }
  function bindFragment(body,root){
    let entries=fragmentBindings.get(root);
    if(!entries){entries=new Map();fragmentBindings.set(root,entries);}
    const key=JSON.stringify(body.parameters.map(p=>p.name));
    if(!entries.has(key))entries.set(key,bindMachineFragmentRoot(body,root));
    return entries.get(key);
  }
  function rememberFragment(key,c,work,body){
    if(!collectFragments||!key||!work)return;
    const recipe=checkedMachineConstructionRecipe({width:c.width,interpretation:c.interpretation,
      stack:!!c.stackBytes,kernel:c.kernelRecipe});
    if(!recipe)return;
    const row=[key,machineScheduleFootprint(c),recipe.kernel,work],
      root=c.fragmentRoot?positionalMachineFragmentRoot(body,c.fragmentRoot):undefined,
      old=discoveredFragments.get(key);
    if(!old||old.row[3]<work)discoveredFragments.set(key,{row,root});
  }
  // Common local selection for returns, observations, and framed guards.
  // Reconstruct a known schedule, never a prior executable byte string.
  // Its result and register effects are checked in the NEW proof context.
  function localKernel(body,width,interpretation,stack,check,resultScale=scale,outputRegister,reservedRegisters=[],incumbent){
    const key=fragmentIdentity(body,width,interpretation,stack,resultScale,outputRegister,reservedRegisters);
    if(key&&kernelFeedback){
      let prior;
      try{prior=checkedMachineFragment(kernelFeedback(key),key);}catch{}
      if(prior){
        try{
          const [index,method,immediates,preferLea,ordering]=prior.kernel,
            c=prior.root?emitArithmetic(body,{root:bindFragment(body,prior.root),method},index,
              width,interpretation,stack,resultScale,outputRegister,reservedRegisters,immediates,preferLea,ordering):
              recipeKernel(body,prior.kernel,width,interpretation,stack,resultScale,outputRegister,reservedRegisters);
          if(c&&JSON.stringify(c.kernelRecipe)===JSON.stringify(prior.kernel)&&machineScheduleFootprint(c)===prior.shape&&check(c)){
            fragmentHits++;if(prior.root)fragmentRootHits++;
            avoidedSchedules+=Math.max(0,prior.schedules-1);
            return !incumbent||arithmeticRank(c,incumbent)<0?c:undefined;
          }
        }catch(error){failures.push(error.message);}
        fragmentRejected++;
      }else fragmentMisses++;
    }
    const start=schedules;
    for(const c of arithmeticCandidates(body,[[width,interpretation]],stack,resultScale,outputRegister,reservedRegisters)){
      const improves=!incumbent||arithmeticRank(c,incumbent)<0;
      // Discovery can retain the locally valid schedule even if the
      // present caller prefers its ordinary leaf. Future callers may
      // have a different competing layout. No unproved policy is stored.
      if(!improves&&!collectFragments)break;
      try{
        if(!check(c))continue;
        rememberFragment(key,c,schedules-start,body);
        return improves?c:undefined;
      }catch(error){failures.push(error.message);}
    }
  }
  // Reuse the arithmetic scheduler with caller-owned registers pinned.
  // The final move publishes a value into an otherwise unused register;
  // the independent decoder checks every instruction before that move.
  function preservedKernel(body,terms,domain,outputRegister,modularObservation=false,reservedRegisters=[]){
    const candidate=localKernel(body,abi.abiWidth,"signed",false,c=>{
      const checked=verifyMachineLeaf(body,c.bytes,{target,width:abi.abiWidth,interpretation:"signed",domain,terms,observationRegister:outputRegister,modularObservation,reservedRegisters}),
        retBytes=target==="x86_64-sysv"?1:target==="armv7m-thumb"?2:4;
      return checked.consumed+retBytes===c.bytes.length&&!checked.stackBytes;
    },1n,outputRegister,reservedRegisters);
    return candidate?{...candidate,outputRegister}:undefined;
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
    const body={...fn,body:n.root},result=localKernel(body,width,interpretation,stack,c=>
      !!verifyMachineLeaf(body,c.bytes,{target,width,interpretation,domain,terms:n.terms,scale}));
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
    const learned=localKernel(body,width,interpretation,stack,c=>
      !!verifyMachineLeaf(body,c.bytes,{target,width,interpretation,domain:plan.domains.get(n),terms:n.terms,scale,
        sourceFn:fn,observationBindings}),scale,undefined,[],ordinary),
      result=learned?{...learned,observed:true}:ordinary;
    cache.set(key,result);return result;
  }
  function domainSignature(domain){
    return [...domain.box].map(([p,[lo,hi]])=>[p,String(lo),String(hi)]);
  }
  function domainHull(a,b){
    if(!a)return b;if(!b)return a;
    const box=new Map();
    for(const [p,[lo,hi]] of a.box){
      const r=b.box.get(p);
      box.set(p,r?[lo<r[0]?lo:r[0],hi>r[1]?hi:r[1]]:[lo,hi]);
    }
    return {box};
  }
  function sharedPreservedKernel(body,terms,domain,register,modular=false,reservedRegisters=[]){
    const key=JSON.stringify([body.parameters.map(p=>p.name),register,modular,reservedRegisters,
      domainSignature(domain),terms.map(t=>[String(t.coefficient),t.powers])]);
    if(!preservedKernels.has(key))preservedKernels.set(key,preservedKernel(body,terms,domain,register,modular,reservedRegisters));
    return preservedKernels.get(key);
  }
  function controlCandidate(plan,kernels,guardKernels,observationKernels,width,interpretation,stack){
    const researchRules=[...new Map([...kernels.values()].flatMap(k=>(k.researchRules??[]).map(r=>[r.rule,r]))).values()];
    layouts++;
    const candidate=encodeMachineControl(plan,kernels,target,{compact:optimize,guardKernels,observationKernels});
    if(!stack&&candidate.stackBytes){failures.push("Control decision requires a private stack frame");return;}
    const positions=collectCandidates?new Map(plan.order.map((n,i)=>[n,i])):undefined;
    const layoutFootprint=collectCandidates?[
      (plan.observations??[]).map(o=>[!!o.modular,!!o.leafOnly,o.terms.map(t=>t.powers)]),
      plan.order.map(n=>n.kind==="leaf"?["leaf",machineScheduleFootprint(kernels.get(n))]:
        ["branch",n.guard.op,!!n.guard.computed,n.guard.left,n.guard.right?.kind,
          positions.get(n.yes),positions.get(n.no)]),
      [...(plan.observationAt??new Map())].map(([n,os])=>[positions.get(n),os.map(o=>o.register)]),
      observationKernels.map(machineScheduleFootprint),
      [...guardKernels.values()].map(machineScheduleFootprint)]:undefined;
    const recipe=collectCandidates?{
      width,interpretation,stack,layout:[plan.layoutChoice??-1,!!plan.layoutDeferred],
      leaves:plan.leaves.map(n=>[kernels.get(n).kernelRecipe,!!kernels.get(n).observed]),
      observations:observationKernels.map(k=>k.kernelRecipe),
      guards:[...guardKernels.values()].map(k=>[k.kernelRecipe,k.outputRegister!==undefined])
    }:undefined;
    return {...candidate,width,interpretation,method:"conditional-dag",immediates:optimize,layoutFootprint,recipe,
      ...(researchRules.length?{researchRules}:{})};
  }
  function reconstruct(recipe){
    const {width,interpretation,stack}=recipe;
    if(!representations.some(([w,i])=>w===width&&i===interpretation))unsupported("Learned representation changed");
    if(stack&&storage!=="auto")unsupported("Learned storage changed");
    if(!control){
      if(!recipe.kernel)unsupported("Learned arithmetic recipe expected");
      const c=recipeKernel(fn,recipe.kernel,width,interpretation,stack);
      return {...c,recipe};
    }
    if(!recipe.layout)unsupported("Learned decision recipe expected");
    const [choice,deferred]=recipe.layout;
    const layout=sharedMachineControlPlans(fn,target,basePlan,{choice,deferred}).find(p=>(p.layoutChoice??-1)===choice&&!!p.layoutDeferred===deferred);
    if(!layout||layout.leaves.length!==recipe.leaves.length||(layout.observations?.length??0)!==recipe.observations.length)
      unsupported("Learned control layout changed");
    const kernels=new Map(),observationKernels=[],guardKernels=new Map();
    for(let i=0;i<layout.leaves.length;i++){
      const n=layout.leaves[i],[policy,observed]=recipe.leaves[i],rewrite=layout.leafBodies?.get(n);
      if(observed&&!rewrite)unsupported("Learned observation use changed");
      const body=observed?{...fn,parameters:layout.controlParameters,body:rewrite.root}:{...fn,body:n.root};
      const c=recipeKernel(body,policy,width,interpretation,stack);
      kernels.set(n,observed?{...c,observed:true}:c);
    }
    for(const [i,o] of (layout.observations??[]).entries()){
      const body={...fn,body:o.root,parameters:layout.observationAt?fn.parameters:o.parameters};
      observationKernels.push(recipeKernel(body,recipe.observations[i],abi.abiWidth,"signed",false,1n,o.register,
        layout.observationAt?layout.observations.map(v=>v.register):[]));
    }
    for(const n of layout.decisions){
      const g=n.guard;if(!g.computed||guardKernels.has(g.key))continue;
      const entry=recipe.guards[guardKernels.size];
      if(!entry)unsupported("Learned guard set changed");
      const [policy,preserved]=entry,body={...fn,parameters:layout.controlParameters??fn.parameters,body:g.root},
        reg=target==="x86_64-sysv"?0:target==="armv7m-thumb"?12:31;
      if(!preserved&&!stack)unsupported("Learned guard storage changed");
      guardKernels.set(g.key,recipeKernel(body,policy,abi.abiWidth,"signed",preserved?false:stack,1n,preserved?reg:undefined));
    }
    if(guardKernels.size!==recipe.guards.length)unsupported("Learned guard set changed");
    return controlCandidate(layout,kernels,guardKernels,observationKernels,width,interpretation,stack);
  }
  let selected,evidence;
  function artifact(c,proof){
    const recipe=checkedMachineConstructionRecipe(c.recipe);
    return {hex:Buffer.from(c.bytes).toString("hex"),codeHash:proof.codeHash,
      width:c.width,interpretation:c.interpretation,bytes:proof.bytes,stackBytes:proof.stackBytes,instructions:proof.instructions,
      estimatedCost:c.cost,estimatedPathCost:c.pathCost??c.cost,estimatedShortPathCost:c.shortPathCost??c.cost,
      shape:machineScheduleFootprint(c),...(recipe?{recipe}:{})};
  }
  function verifyCandidate(c){
    try{
      const proof=verifyNativeMachine(program,name,c.bytes,{...c,target,proofCacheDir});
      if(!proof.control?.unusedArithmeticObservations)return proof;
    }catch(error){failures.push(error.message);}
  }
  function replay(){
    if(!collectCandidates||!replayRecipes||target!=="x86_64-sysv"||!optimize||
      wordWidth!=="auto"||scheduling!=="auto"||storage!=="auto"||objective!=="latency")return false;
    const {recipes,guidance}=replayRecipes;
    if(!Array.isArray(recipes)||recipes.length<2||recipes.length>6||guidance?.mode!=="recipe-replay")return false;
    const checked=recipes.map(r=>r&&typeof r.shape==="string"&&/^[a-f0-9]{64}$/.test(r.shape)?
      {shape:r.shape,recipe:checkedMachineConstructionRecipe(r.recipe)}:undefined);
    if(checked.some(r=>!r?.recipe))return false;
    const emitted=[],proofs=[],seen=new Set();
    try{
      for(const row of checked){
        const c=reconstruct(row.recipe);
        if(!c||machineScheduleFootprint(c)!==row.shape||c.bytes.length>16384)unsupported("Learned machine footprint changed");
        const proof=verifyCandidate(c);
        if(!proof||seen.has(proof.codeHash))unsupported("Learned candidate did not independently refine the new computation");
        seen.add(proof.codeHash);emitted.push(c);proofs.push(proof);
      }
    }catch(error){failures.push(error.message);return false;}
    replayed=true;selected=emitted[0];evidence=proofs[0];candidates.push(...emitted);
    collectCandidates(emitted.map((c,i)=>artifact(c,proofs[i])),guidance,construction());
    return true;
  }
  function search(stack){
    const batch=[];
    const scalarWork=new Map();
    if(!control){
      for(const [width,interpretation] of representations){
        const start=schedules,choices=collectCandidates||!kernelFeedback?
          arithmeticCandidates(fn,[[width,interpretation]],stack):
          [localKernel(fn,width,interpretation,stack,c=>!!verifyMachineLeaf(fn,c.bytes,{target,width,interpretation,domain,scale}))].filter(Boolean);
        scalarWork.set(width,schedules-start);
        batch.push(...choices.map(c=>({...c,recipe:collectCandidates?{
          width:c.width,interpretation:c.interpretation,stack,kernel:c.kernelRecipe}:undefined})));
      }
    }else for(const plan of (controlPlans??=optimize?sharedMachineControlPlans(fn,target,basePlan):[basePlan]))for(const [width,interpretation] of representations){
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
      const guardKernels=new Map(),computed=plan.decisions.filter(n=>n.guard.computed),guardDomains=new Map();
      for(const n of computed)guardDomains.set(n.guard.key,domainHull(guardDomains.get(n.guard.key),plan.domains.get(n)??plan.domain));
      for(const n of computed){
        const guard=n.guard,body={...fn,parameters:plan.controlParameters??fn.parameters,body:guard.root},width=abi.abiWidth,
          guardDomain=guardDomains.get(guard.key)??plan.domain;
        if(guardKernels.has(guard.key))continue;
        const reg=target==="x86_64-sysv"?0:target==="armv7m-thumb"?12:31,
          preserved=optimize||storage==="registers"?sharedPreservedKernel(body,guard.terms,guardDomain,reg):undefined;
        if(preserved){guardKernels.set(guard.key,preserved);continue;}
        if(!stack){failures.push("Computed decision requires a private stack frame");break;}
        const key=JSON.stringify([guard.key,body.parameters.map(p=>p.name),stack,domainSignature(guardDomain)]);
        if(!framedKernels.has(key)){
          const result=localKernel(body,width,"signed",stack,c=>
            !!verifyMachineLeaf(body,c.bytes,{target,width,interpretation:"signed",domain:guardDomain,terms:guard.terms}),1n);
          framedKernels.set(key,result);
        }
        const framed=framedKernels.get(key);
        if(framed)guardKernels.set(guard.key,framed);
      }
      if(computed.some(n=>!guardKernels.has(n.guard.key)))continue;
      try{
        const c=controlCandidate(plan,kernels,guardKernels,observationKernels,width,interpretation,stack);
        if(c)batch.push(c);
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
      const proof=verifyCandidate(c);
      checked.set(c,proof);return proof;
    }
    for(const c of batch){
      const proof=verify(c);
      if(proof){selected=c;evidence=proof;break;}
    }
    if(selected&&!control&&collectFragments&&(collectCandidates||!kernelFeedback)){
      const key=fragmentIdentity(fn,selected.width,selected.interpretation,stack,scale,undefined,[]);
      rememberFragment(key,selected,scalarWork.get(selected.width),fn);
    }
    if(selected&&collectCandidates){
      // Sample distinct executable candidates from the same extraction
      // pass, covering latency, footprint, static and bypass costs.
      // No raw candidate leaves this boundary without its byte proof.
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
      collectCandidates(measured,guidance,construction());
    }
  }
  // RAM is a fallback when no register-only candidate can be verified.
  if(!replay()){
    search(false);
    if(!selected&&storage==="auto")search(true);
  }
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
      ...(collectCandidates||fragmentMode?{construction:construction()}:{}),
      rejected:[...new Set(failures)],alternatives:candidates.map(c=>({width:c.width,interpretation:c.interpretation,method:c.method,immediates:c.immediates,schedule:c.schedule,peakRegisters:c.peakRegisters,abstractPeakRegisters:c.abstractPeakRegisters,stackBytes:c.stackBytes??0,stackReads:c.stackReads??0,stackWrites:c.stackWrites??0,bytes:c.bytes.length,instructions:c.instructions,estimatedCost:c.cost,estimatedPathCost:c.pathCost??c.cost,estimatedShortPathCost:c.shortPathCost??c.cost}))}};
  if(collectFragments){const {rows,graph}=packMachineFragments(discoveredFragments.values());collectFragments(rows,graph);}
  if(!collectCandidates&&!fragmentMode&&proofCacheDir===undefined)entries.set(key,result);return structuredClone(result);
}

// --- Merged from src/native-machine.mjs (GS-CODE-RETIRE-ROOT-MJS-MASS-CLUSTER-R13) ---
// Target-neutral scheduling of an already selected word-operation DAG.
// Nodes are private to the target candidate; inputs describe the actual
// instruction operands after folding immediates and addressing forms.
// ABI input registers are live from entry. Constants are materialized
// only when scheduled. The model permits reusing any last-use operand;
// the actual target allocator and byte checker remain authoritative.
function usesOf(order,result){
  const uses=new Map(order.map(n=>[n,0]));
  for(const n of order)for(const input of n.inputs)uses.set(input,uses.get(input)+1);
  uses.set(result,uses.get(result)+1);
  return uses;
}
function consumedBy(node){
  const counts=new Map();
  for(const input of node.inputs)counts.set(input,(counts.get(input)??0)+1);
  return counts;
}
export function machineSchedulePressure(order,result){
  const uses=usesOf(order,result);
  let live=order.filter(n=>n.op==="var").length,peak=live,area=0;
  for(const n of order){
    if(n.op==="var")continue;
    let dead=0;
    for(const [input,count] of consumedBy(n)){
      const remaining=uses.get(input)-count;uses.set(input,remaining);
      if(!remaining)dead++;
    }
    peak=Math.max(peak,live+(dead?0:1));
    live+=1-dead;area+=live;
  }
  return {peak,area};
}
function rankOrder(order,result,reverse){
  const weights=new Map();
  for(const n of order){
    const children=[...new Set(n.inputs)].map(a=>weights.get(a)).sort((a,b)=>b-a);
    weights.set(n,n.op==="var"?0:Math.max(1,...children.map((n,i)=>n+i)));
  }
  const seen=new Set(),out=[];
  function visit(n){
    if(seen.has(n))return;seen.add(n);
    const args=[...new Set(n.inputs)].sort((a,b)=>weights.get(b)-weights.get(a)||(reverse?b.id-a.id:a.id-b.id));
    for(const a of args)visit(a);
    out.push(n);
  }
  visit(result);return out;
}
function readyOrder(order,result){
  // Ready-list scheduling favors nodes which release input values, then
  // the remaining critical path. No source association or operand order
  // changes: this only chooses a linear extension of the dependency DAG.
  const uses=usesOf(order,result),parents=new Map(order.map(n=>[n,[]])),distance=new Map(),remaining=new Map(),ready=[];
  for(let i=order.length-1;i>=0;i--){
    const n=order[i],d=distance.get(n)??0;
    for(const a of new Set(n.inputs)){
      distance.set(a,Math.max(distance.get(a)??0,d+1));
      parents.get(a).push(n);
    }
    const count=new Set(n.inputs.filter(a=>a.op!=="var")).size;
    remaining.set(n,count);
    if(n.op!=="var"&&!count)ready.push(n);
  }
  const out=order.filter(n=>n.op==="var");
  let work=0;
  while(ready.length){
    // A bounded search on wide graphs; the linear-time DFS candidates
    // are retained even if this more expensive heuristic is abandoned.
    if((work+=ready.length)>200000)return undefined;
    let best=-1,score;
    for(let i=0;i<ready.length;i++){
      const n=ready[i],dead=[...consumedBy(n)].filter(([a,c])=>uses.get(a)===c).length;
      const candidate=[dead,n.op==="literal"?0:1,distance.get(n)??0,-n.id];
      if(!score||candidate.some((v,j)=>candidate.slice(0,j).every((x,k)=>x===score[k])&&v>score[j])){
        best=i;score=candidate;
      }
    }
    const [n]=ready.splice(best,1);out.push(n);
    for(const [a,c] of consumedBy(n))uses.set(a,uses.get(a)-c);
    for(const p of parents.get(n)){
      const count=remaining.get(p)-1;remaining.set(p,count);
      if(!count)ready.push(p);
    }
  }
  return out.length===order.length?out:undefined;
}
function exactOrder(order,result,maxStates){
  // For a small DAG, a set of scheduled vertices uniquely determines
  // liveness. Dynamic programming proves minimum peak in this abstract
  // register model. It does not claim optimal target instruction selection.
  const nodes=order.filter(n=>n.op!=="var"),vars=order.filter(n=>n.op==="var");
  if(nodes.length>18||!nodes.length)return undefined;
  const bits=new Map(nodes.map((n,i)=>[n,1<<i])),all=(1<<nodes.length)-1;
  const deps=nodes.map(n=>n.inputs.reduce((m,a)=>m|(bits.get(a)??0),0)),users=new Map(order.map(n=>[n,0]));
  for(const n of nodes)for(const a of n.inputs)users.set(a,users.get(a)|bits.get(n));
  const active=(n,state)=>n===result||Boolean(users.get(n)&(all^state));
  const memo=new Map();
  let exhausted=false;
  function solve(state){
    if(state===all)return {peak:1};
    if(memo.has(state))return memo.get(state);
    if(memo.size>=maxStates){exhausted=true;return undefined;}
    let live=0;
    for(const n of vars)if(active(n,state))live++;
    for(const n of nodes)if((bits.get(n)&state)&&active(n,state))live++;
    let best;
    for(let i=0;i<nodes.length;i++){
      const bit=1<<i;
      if(state&bit||(deps[i]&state)!==deps[i])continue;
      const n=nodes[i],next=state|bit,dead=n.inputs.some(a=>!active(a,next));
      const rest=solve(next);if(exhausted)return undefined;
      const peak=Math.max(live+(dead?0:1),rest.peak);
      if(!best||peak<best.peak)best={peak,index:i};
      // Every schedule must retain the current live set.
      if(peak===live)break;
    }
    memo.set(state,best);return best;
  }
  const best=solve(0);if(!best||exhausted)return undefined;
  const out=vars.slice();let state=0;
  while(state!==all){
    const {index}=memo.get(state);out.push(nodes[index]);state|=1<<index;
  }
  return out;
}
// Reinstantiate one learned linear extension without ranking all the
// other scheduling heuristics. The allocator still checks its liveness.
export function machineScheduleNamed(order,result,name,{maxStates=32768}={}){
  const nodes=name==="source"?order:name==="heavy-first"?rankOrder(order,result,false):
    name==="heavy-reverse"?rankOrder(order,result,true):name==="last-use"?readyOrder(order,result):
    name==="minimum-peak"?exactOrder(order,result,maxStates):undefined;
  return nodes?{name,order:nodes,...machineSchedulePressure(nodes,result)}:undefined;
}
// Guarded demand over a pure, total expression DAG. A condition is
// evaluated before any operation whose demand refers to it. When a
// shared value introduces a guard dependency cycle, its demand can be
// widened to unconditional: exact totality makes that widening safe.
// Guards form their own shared DAG, not an enumeration of branch paths.
export function machineDemandSchedule(nodes,result,{lazy=true}={}){
  const guards=[{kind:"false"},{kind:"true"}],intern=new Map(),forced=new Set();
  function make(kind,a,b){
    if(kind==="ref"&&nodes[a].op==="literal"&&nodes[a].type==="bool")return nodes[a].value?1:0;
    if(kind==="not"){
      if(a<2)return 1-a;
      if(guards[a].kind==="not")return guards[a].a;
    }
    const complementary=(x,y)=>guards[x].kind==="not"&&guards[x].a===y||
      guards[y].kind==="not"&&guards[y].a===x;
    if(kind==="and"){
      if(a===0||b===0)return 0;
      if(a===1)return b;if(b===1||a===b)return a;
      if(complementary(a,b))return 0;
    }
    if(kind==="or"){
      if(a===1||b===1)return 1;
      if(a===0)return b;if(b===0||a===b)return a;
      if(complementary(a,b))return 1;
      const x=guards[a],y=guards[b];
      if(x.kind==="and"&&y.kind==="and"&&x.a===y.a&&complementary(x.b,y.b))return x.a;
      // A demand already present at a dominator absorbs a narrower use.
      if(guards[a].kind==="and"&&(guards[a].a===b||guards[a].b===b))return b;
      if(guards[b].kind==="and"&&(guards[b].a===a||guards[b].b===a))return a;
    }
    const key=kind+":"+a+":"+b;
    if(!intern.has(key)){intern.set(key,guards.length);guards.push({kind,a,...(b===undefined?{}:{b})});}
    return intern.get(key);
  }
  function dependencies(id){
    const seen=new Set(),refs=new Set(),pending=[id];
    while(pending.length){
      const g=pending.pop();if(seen.has(g))continue;seen.add(g);
      const n=guards[g];
      if(n.kind==="ref")refs.add(n.a);
      else if(n.kind==="not")pending.push(n.a);
      else if(n.kind==="and"||n.kind==="or")pending.push(n.a,n.b);
    }
    return [...refs];
  }
  for(;;){
    const demand=nodes.map(()=>lazy?0:1);
    for(const i of Array.isArray(result)?result:[result])demand[i]=1;
    for(const i of forced)demand[i]=1;
    for(let i=nodes.length-1;i>=0;i--){
      const n=nodes[i],g=demand[i];
      for(const [j,child] of n.inputs.entries()){
        let use=g;
        if(n.op==="if"&&j>0||["and","or"].includes(n.op)&&j===1){
          const c=make("ref",n.inputs[0]),positive=n.op==="if"?j===1:n.op==="and";
          use=make("and",g,positive?c:make("not",c));
        }
        demand[child]=make("or",demand[child],use);
      }
    }
    const extra=nodes.map((n,i)=>n.initial?[]:dependencies(demand[i])),
      prerequisites=nodes.map((n,i)=>[...new Set([...n.inputs,...extra[i]])]),
      remaining=prerequisites.map(xs=>xs.length),users=nodes.map(()=>[]);
    for(const [i,xs] of prerequisites.entries())for(const x of xs)users[x].push(i);
    const order=[],ready=[];
    function release(i){
      order.push(i);for(const j of users[i])if(!--remaining[j])ready.push(j);
    }
    // Arguments are admitted together, before any effect.
    for(let i=0;i<nodes.length;i++)if(nodes[i].initial)release(i);
    for(let i=0;i<nodes.length;i++)if(!nodes[i].initial&&!prerequisites[i].length)ready.push(i);
    while(ready.length){
      ready.sort((a,b)=>b-a);
      const i=ready.pop();if(!nodes[i].initial)release(i);
    }
    if(order.length===nodes.length)return {order,guards,demand,extra,promoted:forced.size};
    const done=new Set(order);
    // Widen only the earliest blocked data-ready value. Its ordinary
    // operands are already available, so the next schedule progresses
    // without unnecessarily promoting unrelated lazy alternatives.
    const candidate=nodes.findIndex((n,i)=>!done.has(i)&&!forced.has(i)&&
      n.inputs.every(j=>done.has(j))&&extra[i].some(j=>!done.has(j)));
    if(candidate<0)throw Error("Invalid machine demand dependency graph");
    forced.add(candidate);
  }
}

export function machineScheduleCandidates(order,result,{registers,maxStates=32768}={}){
  const variants=[],keys=new Set();
  const add=(name,nodes)=>{
    if(!nodes)return;
    // Input registers are initialized at entry regardless of traversal
    // order. Compare only the real execution order to remove duplicates.
    const key=nodes.filter(n=>n.op!=="var").map(n=>n.id).join(",");
    if(keys.has(key))return;
    keys.add(key);variants.push({name,order:nodes,...machineSchedulePressure(nodes,result)});
  };
  add("source",order);
  add("heavy-first",rankOrder(order,result,false));
  add("heavy-reverse",rankOrder(order,result,true));
  add("last-use",readyOrder(order,result));
  const bestPeak=Math.min(...variants.map(v=>v.peak));
  if(registers!==undefined&&bestPeak>=registers)
    add("minimum-peak",exactOrder(order,result,maxStates));
  const source=variants[0],best=variants.slice(1).sort((a,b)=>a.peak-b.peak||a.area-b.area)[0];
  return best?[source,best]:[source];
}

// --- Merged from src/native-machine.mjs (GS-CODE-RETIRE-ROOT-MJS-MASS-CLUSTER-R13) ---
// The storage graph owns the physical locations of immutable computation
// values. Register assignment, eviction, reload and the lifetime of a RAM
// slot follow the same ordered uses of the selected operation graph.
// The target supplies actual load/store/rematerialization encodings.

export function machineStorage(order,result,{registers,arguments:argumentRegisters,wordBytes,stackAlignment,
  stackCapacity=0,store,load,constant,preserveRegisters=[]}){
  const preserved=new Set(preserveRegisters);
  const positions=new Map(order.map((n,i)=>[n,i])),future=new Map(order.map(n=>[n,[]]));
  for(const n of order)for(const a of n.inputs)future.get(a).push(positions.get(n));
  future.get(result).push(order.length);
  const cursor=new Map(order.map(n=>[n,0])),resident=new Map(),occupants=new Map(),slots=new Map(),freeSlots=[];
  let highWater=0,peakRegisters=0,peakSlots=0,stackReads=0,stackWrites=0,rematerializations=0;
  const unsupported=reason=>{throw new MachineLoweringUnsupported(reason);};
  function place(n,r){
    if(occupants.has(r)||resident.has(n))throw new Error("Conflicting machine storage location");
    occupants.set(r,n);resident.set(n,r);peakRegisters=Math.max(peakRegisters,occupants.size);
  }
  function releaseRegister(n){
    if(resident.has(n)){occupants.delete(resident.get(n));resident.delete(n);}
  }
  function release(n){
    releaseRegister(n);
    if(slots.has(n)){freeSlots.push(slots.get(n));slots.delete(n);}
  }
  for(const n of order)if(n.op==="var"){
    const r=argumentRegisters.get(n.name);
    if(!registers.includes(r))throw new Error("Unknown machine argument register");
    place(n,r);
  }
  const aligned=n=>Math.ceil(n/stackAlignment)*stackAlignment;
  function slot(n){
    if(slots.has(n))return slots.get(n);
    let offset;
    if(freeSlots.length)offset=freeSlots.pop();
    else{
      offset=highWater;
      if(aligned(highWater+wordBytes)>stackCapacity)unsupported("Machine stack storage exceeds encodable frame capacity");
      highWater+=wordBytes;
    }
    slots.set(n,offset);peakSlots=Math.max(peakSlots,slots.size);return offset;
  }
  function acquire(pinned){
    const free=registers.find(r=>!preserved.has(r)&&!occupants.has(r));
    if(free!==undefined)return free;
    if(!stackCapacity)unsupported("Machine register pressure exceeds the current stack-free ABI");
    // Prefer inexpensive rematerialization and values with an existing
    // RAM copy. Otherwise use farthest next use; ties are deterministic.
    let victim,score;
    for(const [r,n] of occupants){
      if(pinned.has(n)||preserved.has(r))continue;
      const next=future.get(n)[cursor.get(n)]??Infinity,
        candidate=[n.op==="literal"||slots.has(n)?1:0,next,-r];
      if(!score||candidate[0]>score[0]||candidate[0]===score[0]&&
        (candidate[1]>score[1]||candidate[1]===score[1]&&candidate[2]>score[2])){
        victim=n;score=candidate;
      }
    }
    if(!victim)unsupported("Machine operation needs more simultaneous operands than physical registers");
    const r=resident.get(victim);
    if(victim.op!=="literal"&&!slots.has(victim)){
      store(r,slot(victim));stackWrites++;
    }
    releaseRegister(victim);return r;
  }
  function ensure(n,pinned){
    if(resident.has(n))return resident.get(n);
    const r=acquire(pinned);
    if(n.op==="literal"){
      constant(r,n.value);rematerializations++;
    }else if(slots.has(n)){
      load(r,slots.get(n));stackReads++;
    }else throw new Error("Machine value has no physical storage");
    place(n,r);return r;
  }
  function operands(n){
    const counts=new Map(),pinned=new Set(n.inputs);
    for(const a of n.inputs)counts.set(a,(counts.get(a)??0)+1);
    for(const a of pinned)ensure(a,pinned);
    const dies=a=>!preserved.has(resident.get(a))&&future.get(a).length-cursor.get(a)===counts.get(a);
    return {register:a=>resident.get(a),dies,
      available:r=>!preserved.has(r)&&(!occupants.has(r)||counts.has(occupants.get(r))&&dies(occupants.get(r))),
      acquire:()=>acquire(pinned),
      finish(dst){
        for(const [a,count] of counts){
          cursor.set(a,cursor.get(a)+count);
          if(cursor.get(a)===future.get(a).length)release(a);
        }
        // A store has no SSA result, and an unused volatile load must
        // execute without retaining a dead register location.
        if(future.get(n).length){
          if(dst===undefined)throw new Error("Live machine value has no destination");
          place(n,dst);
        }
      }};
  }
  return Object.freeze({operands,
    literal(n){const r=acquire(new Set());constant(r,n.value);place(n,r);},
    result(){return ensure(result,new Set([result]));},
    describe(){return {peakRegisters,stackBytes:aligned(highWater),peakSlots,stackReads,stackWrites,rematerializations};}});
}


// Mutable control-flow slots have a different lifetime model from the
// immutable ordered DAG above. Both are allocated by actual future uses;
// this solver computes the least live-variable fixed point of the CFG.
// Every action supplies its explicit reads, writes and successor edges.
export function machineControlStorage(actions,slotCount,{volatile=[],preserved=[],optimize=true}={}){
  if(!Number.isSafeInteger(slotCount)||slotCount<0)throw Error("Invalid machine slot count");
  const n=actions.length,bit=i=>1n<<BigInt(i);
  const mask=xs=>{
    let m=0n;
    for(const i of xs??[]){
      if(!Number.isSafeInteger(i)||i<0||i>=slotCount)throw Error("Invalid control-flow storage slot");
      m|=bit(i);
    }
    return m;
  };
  const reads=actions.map(a=>mask(a.reads)),writes=actions.map(a=>mask(a.writes));
  const successors=actions.map((a,i)=>a.successors??(i+1<n?[i+1]:[]));
  const predecessors=Array.from({length:n},()=>[]);
  for(let i=0;i<n;i++)for(const j of successors[i]){
    if(!Number.isSafeInteger(j)||j<0||j>=n)throw Error("Invalid machine control-flow edge");
    predecessors[j].push(i);
  }
  const liveIn=Array(n).fill(0n),liveOut=Array(n).fill(0n),
    pending=Array.from({length:n},(_,i)=>i),queued=new Uint8Array(n).fill(1);
  while(pending.length){
    const i=pending.pop();queued[i]=0;
    let out=0n;for(const j of successors[i])out|=liveIn[j];
    const input=reads[i]|(out&~writes[i]);liveOut[i]=out;
    if(input===liveIn[i])continue;
    liveIn[i]=input;
    for(const j of predecessors[i])if(!queued[j]){queued[j]=1;pending.push(j);}
  }
  const locations=new Array(slotCount),conflicts=Array(slotCount).fill(0n),
    score=Array(slotCount).fill(0),used=Array(slotCount).fill(false);
  let acrossCalls=0n;
  function each(m,f){
    // Extract the lowest set bit, so sparse graphs do not repeatedly
    // scan the entire virtual slot universe.
    while(m){const b=m&-m,i=b.toString(2).length-1;f(i,b);m-=b;}
  }
  for(let i=0;i<n;i++){
    const weight=actions[i].weight??1;
    if(actions[i].call)acrossCalls|=liveOut[i];
    each(reads[i],j=>{used[j]=true;score[j]+=weight;});
    // A dead assignment is omitted by the emitter. Otherwise it must
    // not overwrite any other value that survives the assignment.
    each(writes[i]&liveOut[i],(j,b)=>{
      used[j]=true;score[j]+=weight;
      const others=liveOut[i]&~b;conflicts[j]|=others;
      each(others,k=>{conflicts[k]|=b;});
    });
  }
  // Entry live-ins are unusual for zero-initialized slot programs, but
  // treating them as simultaneous keeps this allocator reusable.
  if(n)each(liveIn[0],(j,b)=>{
    used[j]=true;conflicts[j]|=liveIn[0]&~b;
  });
  const order=Array.from({length:slotCount},(_,i)=>i).filter(i=>used[i])
    .sort((a,b)=>score[b]-score[a]||a-b);
  if(!optimize)return {locations:Array.from({length:slotCount},(_,slot)=>({slot})),
    liveIn,liveOut,bit,saved:[],memorySlots:slotCount,registerSlots:0,
    spilledSlots:slotCount,usedRegisters:0,deadWrites:Array(n).fill(0n)};
  const occupied=new Map(),saved=new Set(),memory=[];
  let registerSlots=0,spilledSlots=0;
  for(const i of order){
    const b=bit(i),crosses=Boolean(acrossCalls&b);
    if(optimize){
      const candidates=crosses?preserved:[...volatile,...preserved];
      const reg=candidates.find(r=>!(conflicts[i]&(occupied.get(r)??0n))&&
        (!preserved.includes(r)||saved.has(r)||score[i]>2));
      if(reg!==undefined){
        locations[i]={register:reg};occupied.set(reg,(occupied.get(reg)??0n)|b);
        if(preserved.includes(reg))saved.add(reg);
        registerSlots++;continue;
      }
    }
    let slot=optimize?memory.findIndex(m=>!(m&conflicts[i])):-1;
    if(slot<0){slot=memory.length;memory.push(0n);}
    memory[slot]|=b;locations[i]={slot};spilledSlots++;
  }
  // Check the actual simultaneous live sets, independently of the
  // interference edges used to choose the coloring. Both branch joins
  // and loop fixed points must have one distinct physical location per
  // live value; values crossing calls cannot inhabit volatile registers.
  for(const m of new Set([...liveIn,...liveOut])){
    const occupied=new Set();
    each(m,i=>{
      const loc=locations[i];
      if(!loc)throw Error("Live machine value has no location");
      const key=loc.register!==undefined?"r"+loc.register:"s"+loc.slot;
      if(occupied.has(key))throw Error("Interfering machine slots share storage");
      occupied.add(key);
    });
  }
  each(acrossCalls,i=>{
    if(volatile.includes(locations[i]?.register))throw Error("Live value in call-clobbered register");
  });
  return {locations,liveIn,liveOut,bit,saved:[...saved].sort((a,b)=>a-b),
    memorySlots:memory.length,registerSlots,spilledSlots,usedRegisters:occupied.size,
    deadWrites:writes.map((m,i)=>m&~liveOut[i])};
}


// Resolve simultaneous register assignments without destroying a live
// source. Memory sources are immutable during this transfer; a reserved
// scratch register breaks cycles in the register permutation.
// Variable-size immutable value lifetimes in a caller-owned packed arena.
// All initial inputs coexist. A destination is allocated before its
// last-use operands are released, so a transition cannot alias a source.
// Physical extent reuse is independent of the mathematical value type.
export function machineValueArena(values,result,{prefix=0,reuse=true}={}){
  const results=[...new Set(Array.isArray(result)?result:[result])];
  if(!Array.isArray(values)||!Number.isSafeInteger(prefix)||prefix<0||
    results.some(i=>!Number.isSafeInteger(i)||i<0||i>=values.length))throw Error("Invalid machine value arena");
  const uses=values.map(()=>0),offsets=new Array(values.length),free=[],active=new Set();
  let end=prefix,highWater=prefix,live=prefix,peak=prefix,reused=0;
  for(const [i,v] of values.entries()){
    if(!Number.isSafeInteger(v.words)||v.words<1||!Array.isArray(v.inputs)||
      v.inputs.some(j=>!Number.isSafeInteger(j)||j<0||j>=i)||v.initial&&v.inputs.length)
      throw Error("Invalid machine value lifetime");
    for(const j of v.inputs)uses[j]++;
  }
  for(const i of results)uses[i]++;
  function allocate(i){
    const n=values[i].words;
    let best=-1;
    if(reuse)for(let j=0;j<free.length;j++)if(free[j].words>=n&&
      (best<0||free[j].words<free[best].words||free[j].words===free[best].words&&free[j].offset<free[best].offset))best=j;
    let offset;
    if(best>=0){
      const gap=free[best];offset=gap.offset;gap.offset+=n;gap.words-=n;reused+=n;
      if(!gap.words)free.splice(best,1);
    }else{
      offset=end;end+=n;
      if(!Number.isSafeInteger(end))throw Error("Machine arena extent overflow");
      reused+=Math.max(0,Math.min(n,highWater-offset));
      highWater=Math.max(highWater,end);
    }
    offsets[i]=offset;active.add(i);live+=n;peak=Math.max(peak,live);
  }
  function release(i){
    if(!active.delete(i))throw Error("Invalid machine value release");
    live-=values[i].words;
    if(!reuse)return;
    const gap={offset:offsets[i],words:values[i].words};
    let j=0;while(j<free.length&&free[j].offset<gap.offset)j++;
    free.splice(j,0,gap);
    if(j&&free[j-1].offset+free[j-1].words===gap.offset){
      free[j-1].words+=gap.words;free.splice(j,1);j--;
    }
    if(j+1<free.length&&free[j].offset+free[j].words===free[j+1].offset){
      free[j].words+=free[j+1].words;free.splice(j+1,1);
    }
    const tail=free.at(-1);
    if(tail&&tail.offset+tail.words===end){end=tail.offset;free.pop();}
  }
  // Initial values are all resident before the first execution step.
  for(let i=0;i<values.length;i++)if(values[i].initial)allocate(i);
  for(let i=0;i<values.length;i++)if(values[i].initial&&!uses[i])release(i);
  for(let i=0;i<values.length;i++)if(!values[i].initial){
    if(values[i].inputs.some(j=>!active.has(j)))throw Error("Machine operand lifetime ended prematurely");
    allocate(i);
    for(const j of values[i].inputs)if(!--uses[j])release(j);
    if(!uses[i])release(i);
  }
  return Object.freeze({offsets:Object.freeze(offsets),words:highWater,peakLiveWords:peak,reusedWords:reused});
}

export function machineParallelMoves(assignments,scratch,move){
  if(new Set(assignments.map(a=>a.dst)).size!==assignments.length||
    assignments.some(a=>a.dst===scratch||a.src.register===scratch))
    throw Error("Invalid parallel register transfer");
  const pending=assignments.filter(a=>a.dst!==a.src.register).map(a=>({...a}));
  let cycles=0;
  while(pending.length){
    const sources=new Set(pending.map(a=>a.src.register));
    const i=pending.findIndex(a=>!sources.has(a.dst));
    if(i>=0){
      const [a]=pending.splice(i,1);move(a.dst,a.src);continue;
    }
    const r=pending[0].dst;move(scratch,{register:r});cycles++;
    for(const a of pending)if(a.src.register===r)a.src={register:scratch};
  }
  return cycles;
}

// --- Merged from src/native-machine.mjs (GS-CODE-RETIRE-ROOT-MJS-MASS-CLUSTER-R13) ---
// Local measured selection of independently verified native machine
// implementations. The evolution journal and proof memo own persistence;
// only a winning artifact (not every candidate) is retained.

const schema="gs-code/machine-timing-v1",sampleCount=256,repeatCount=9,minGainBps=500;
const corpusCount=2;
const id=z.string().regex(/^[a-f0-9]{64}$/),natural=z.number().int().min(0).max(Number.MAX_SAFE_INTEGER),
  positive=natural.min(1),ps=positive;
const kernelRecipe=z.tuple([natural.max(31),z.string().min(1).max(128),z.boolean(),z.boolean(),
  z.enum(["source","heavy-first","heavy-reverse","last-use","minimum-peak"])]),
  recipeHeader={width:z.union([z.literal(32),z.literal(64)]),interpretation:z.enum(["signed","unsigned"]),stack:z.boolean()},
  recipeShape=z.union([
    z.strictObject({...recipeHeader,kernel:kernelRecipe}),
    z.strictObject({...recipeHeader,layout:z.tuple([z.number().int().min(-1).max(63),z.boolean()]),
      leaves:z.array(z.tuple([kernelRecipe,z.boolean()])).min(1).max(512),
      observations:z.array(kernelRecipe).max(6),guards:z.array(z.tuple([kernelRecipe,z.boolean()])).max(512)})
  ]).refine(r=>JSON.stringify(r).length<=4096&&
    (r.width===32||r.interpretation==="signed"),"Machine construction recipe representation");
export function checkedMachineConstructionRecipe(value){
  const result=recipeShape.safeParse(value);
  return result.success?result.data:undefined;
}
// Fragment policies are stored once in a discovering receipt. Exact
// scheduling inputs identify the fragment; no parent-function identity
// or previous executable bytes are required for reconstruction.
const fragmentFields=[id,id,kernelRecipe,positive],
  fragmentShape=z.union([z.tuple(fragmentFields),z.tuple([...fragmentFields,natural])]),
  fragmentGraphShape=z.strictObject({schema:z.literal("gs-code/native-expression-dag-v1"),
    nodes:z.array(z.looseObject({})).min(1).max(2048),roots:z.array(natural).min(1).max(128)});
function decodeFragmentGraph(graph){
  if(JSON.stringify(graph).length>65536)throw new Error("Machine fragment graph capacity");
  const roots=decodeNativeExpressionGraph(graph,new Map(Array.from({length:6},(_,i)=>["$"+i,"int"])));
  if(!roots.every(isNativeArithmeticRegion))throw new Error("Machine fragment arithmetic graph");
  return roots;
}
const artifactShape=z.strictObject({
  hex:z.string().regex(/^(?:[a-f0-9]{2})+$/).max(32768),codeHash:id,
  width:z.union([z.literal(32),z.literal(64)]),interpretation:z.enum(["signed","unsigned"]),
  bytes:positive.max(16384),stackBytes:natural,instructions:positive,
  estimatedCost:positive,estimatedPathCost:positive,estimatedShortPathCost:positive,shape:id.optional(),recipe:recipeShape.optional()
});
export const machineTimingBody=z.strictObject({
  schema:z.literal(schema),key:id,environment:id,computation:id,workload:id,family:id.optional(),target:z.literal("x86_64-sysv"),
  incumbent:id,selected:id,outcome:z.enum(["retained","improved"]),artifact:artifactShape,
  samples:z.literal(sampleCount*corpusCount),repeats:z.literal(repeatCount),distribution:z.literal("admitted-abi-box"),
  measurements:z.array(z.strictObject({plan:id,medianPs:ps,lowerPs:ps,upperPs:ps,
    medianRatioBps:ps,upperRatioBps:ps,confirmationMedianRatioBps:ps,confirmationUpperRatioBps:ps,bytes:positive,estimatedCost:positive,estimatedPathCost:positive,shape:id.optional(),recipe:recipeShape.optional()})).min(2).max(6),
  guidance:z.strictObject({mode:z.enum(["family-guided","recipe-replay"]),nominees:positive.max(6),measured:positive.max(6),
    relatedComputations:positive,receipts:z.array(id).max(12)}).optional(),
  construction:z.strictObject({mode:z.enum(["search","recipe-replay"]),schedules:positive,layouts:natural,
    fragmentHits:natural.optional(),fragmentMisses:natural.optional(),fragmentRejected:natural.optional(),
    avoidedSchedules:natural.optional(),fragmentRootHits:natural.optional()}).optional(),
  fragments:z.array(fragmentShape).max(128).optional(),
  fragmentGraph:fragmentGraphShape.optional(),
  elapsedMs:z.number().finite().nonnegative()
}).superRefine((r,c)=>{
  const ids=new Set(r.measurements.map(m=>m.plan)),selected=r.measurements.find(m=>m.plan===r.selected);
  if(ids.size!==r.measurements.length||!ids.has(r.incumbent)||!selected||
     r.artifact.codeHash!==r.selected||r.artifact.hex.length!==2*r.artifact.bytes||
     digest(Buffer.from(r.artifact.hex,"hex"))!==r.selected||
     selected.bytes!==r.artifact.bytes||selected.estimatedCost!==r.artifact.estimatedCost||
     selected.estimatedPathCost!==r.artifact.estimatedPathCost||
     (r.selected!==r.incumbent)!==(r.outcome==="improved")||
     (r.outcome==="improved"&&(Math.max(selected.upperRatioBps,selected.confirmationUpperRatioBps)>10000-minGainBps||Math.max(selected.medianRatioBps,selected.confirmationMedianRatioBps)>=10000))||
     r.measurements.some(m=>m.lowerPs>m.medianPs||m.medianPs>m.upperPs||!!m.shape!==!!r.family)||
     !!r.artifact.shape!==!!r.family||selected.shape!==r.artifact.shape||
     (selected.recipe?hashObject(selected.recipe):null)!==(r.artifact.recipe?hashObject(r.artifact.recipe):null)||
     r.artifact.recipe&&(r.artifact.width!==r.artifact.recipe.width||r.artifact.interpretation!==r.artifact.recipe.interpretation)||
     r.guidance&&(r.guidance.measured!==r.measurements.length||r.guidance.measured>r.guidance.nominees||!r.family)||
     (r.guidance?.mode==="recipe-replay")!==(r.construction?.mode==="recipe-replay")||
     r.construction?.mode==="recipe-replay"&&r.measurements.some(m=>!m.recipe)||
     r.fragments&&new Set(r.fragments.map(f=>f[0])).size!==r.fragments.length)
    c.addIssue({code:"custom",message:"Inconsistent local machine timing receipt"});
  try{
    const roots=r.fragmentGraph?decodeFragmentGraph(r.fragmentGraph):[];
    const used=new Set();
    for(const f of r.fragments??[])if(f.length===5){
      if(f[4]>=roots.length)throw new Error("Missing machine fragment root");
      used.add(f[4]);
    }
    if(used.size!==roots.length)throw new Error("Unreferenced machine fragment root");
  }catch(error){c.addIssue({code:"custom",message:error.message});}
});
let environment;
function localEnvironment(){
  if(process.platform!=="linux"||process.arch!=="x64")return;
  if(environment!==undefined)return environment||undefined;
  const cc=spawnSync("gcc",["--version"],{encoding:"utf8",timeout:3000});
  if(cc.error||cc.status!==0){environment=null;return;}
  const root=new URL("./",import.meta.url),files=[...readdirSync(root).filter(f=>/^native-(?:machine|arithmetic|recurrence|polynomial|quadratic|expression|rewrite|integer-box|language|semantics|lexer|parser|program-codec|syntax|values|append|linear)/.test(f)&&f.endsWith(".mjs")),
    "../scripts/legacy-archive/generated/native-optimization.mjs","../scripts/legacy-archive/generated/native-graph.mjs"].sort();
  let cpu="";
  try{cpu=readFileSync("/proc/cpuinfo","utf8").split("\n\n")[0].split("\n").filter(l=>/^(vendor_id|cpu family|model\s|model name|stepping|microcode|flags)\s*:/.test(l)).join("\n");}catch{}
  environment=hashObject([schema,hostname(),cpus()[0]?.model??"",cpu,process.platform,process.arch,
    process.versions.node,cc.stdout,files.map(f=>[f,digest(readFileSync(new URL(f,root)))])]);
  return environment;
}
// Exact normalized arithmetic and control identity. The proof checker
// still validates actual bytes against the original source function.
const computationCache=new WeakMap();
function coefficientClass(value){
  const x=value<0n?-value:value,sign=value<0n?-1:1;
  // Encoding-relevant classes: unit, power of two, LEA scale, and
  // signed-immediate width. Constants of distinct magnitude may share
  // a cost footprint but never an exact executable identity.
  const kind=x===0n?"zero":x===1n?"unit":(x&(x-1n))===0n?"pow2:"+x.toString(2).length:
    [3n,5n,9n].includes(x)?"lea:"+x:x<=127n?"small":x<=2147483647n?"i32":x<=9223372036854775807n?"i64":"wide";
  return [sign,kind];
}
function termFootprint(terms){
  return terms.map(t=>[t.powers.join(","),coefficientClass(t.coefficient)]).sort(([a],[b])=>a<b?-1:a>b?1:0);
}
function machineComputation(fn,scale,target){
  let entries=computationCache.get(fn);
  if(!entries){entries=new Map();computationCache.set(fn,entries);}
  const k=target+":"+scale;
  if(entries.has(k))return entries.get(k);
  try{
    const names=new Map(fn.parameters.map((p,i)=>[p.name,"$"+i])),
      requirements=mapNativeExpressionGraph(fn.requires,(n,args)=>{
        if(n.op==="var"&&names.has(n.name))return {...n,name:names.get(n.name)};
        return args===undefined?n:{...n,args};
      }),
      contract=encodeNativeExpressionGraph(requirements),domain=machineDomain(fn,target),
      box=fn.parameters.map(p=>domain.box.get(p.name).map(String)),
      plan=isNativeArithmeticRegion(fn.body)?undefined:machineControlPlan(fn,target);
    let exact,shape;
    if(!plan){
      const [terms]=machinePolynomial(fn,[fn.body]);
      exact=polynomialIdentity(terms);shape=termFootprint(terms);
    }else{
      // Hash bottom-up, so construction IDs, traversal order and
      // redundant equivalent arithmetic spellings cannot change a key.
      // Keep actual guards in BOTH identities: their thresholds affect
      // the sampled distribution of taken control paths.
      const exactNodes=new Map(),shapeNodes=new Map();
      for(const n of plan.order.slice().reverse()){
        exactNodes.set(n,n.kind==="leaf"?hashObject(["leaf",polynomialIdentity(n.terms)]):
          hashObject(["branch",n.guard.key,exactNodes.get(n.yes),exactNodes.get(n.no)]));
        shapeNodes.set(n,n.kind==="leaf"?hashObject(["leaf",termFootprint(n.terms)]):
          hashObject(["branch",n.guard.key,shapeNodes.get(n.yes),shapeNodes.get(n.no)]));
      }
      exact=exactNodes.get(plan.root);shape=shapeNodes.get(plan.root);
    }
    const header=[target,fn.parameters.length,String(scale),contract,box,!!plan],
      computation=hashObject(["gs-code/machine-canonical-computation-v1",header,exact]),
      family=hashObject(["gs-code/machine-cost-family-v1",header,shape]);
    const result=Object.freeze({computation,family,box});
    entries.set(k,result);return result;
  }catch(error){
    if(!(error instanceof MachineLoweringUnsupported))throw error;
    entries.set(k,undefined);
  }
}
// Cost-family projection of the common local timing journal. Multiple
// variants with the same footprint are conservatively combined; the
// family identifies an opportunity, not transferable correctness.
function machinePairKey(context,family,from,to){
  return hashObject(["gs-code/machine-cost-pair-v1",context.environment,family,from,to]);
}
function machinePairs(record){
  const r=record.body;if(!r.family)return [];
  const base=r.measurements.find(m=>m.plan===r.incumbent);
  if(!base?.shape)return [];
  const result=new Map();
  for(const m of r.measurements){
    if(m.plan===base.plan||!m.shape||m.shape===base.shape)continue;
    const key=machinePairKey(r,r.family,base.shape,m.shape),upper=Math.max(m.upperRatioBps,m.confirmationUpperRatioBps),old=result.get(key);
    if(old&&old.upperRatioBps>=upper)continue;
    result.set(key,{context:r.key,computation:r.computation,receipt:record.id,lowerPs:base.lowerPs,
      upperRatioBps:upper,elapsedMs:r.elapsedMs,samples:r.samples,repeats:r.repeats,candidates:r.measurements.length});
  }
  return [...result];
}
// A second projection of the SAME receipts indexes compiler recipes by
// family. Only independently explored static incumbents can train the
// construction strategy; replayed searches never amplify their support.
function machineRecipeKey(context,family){
  return hashObject(["gs-code/machine-recipe-family-v1",context.environment,family]);
}
function recipeIdentity(row){return hashObject([row.shape,row.recipe]);}
function machineRecipeCases(record){
  const r=record.body;
  if(!r.family||r.construction?.mode!=="search"||r.construction.fragmentHits)return [];
  const incumbent=r.measurements.find(m=>m.plan===r.incumbent);
  if(!incumbent?.recipe||!incumbent.shape)return [];
  const base={shape:incumbent.shape,recipe:incumbent.recipe},alternatives=[];
  for(const m of r.measurements){
    if(m.plan===r.incumbent||!m.recipe||!m.shape||m.shape===base.shape)continue;
    alternatives.push({shape:m.shape,recipe:m.recipe,upperRatioBps:Math.max(m.upperRatioBps,m.confirmationUpperRatioBps)});
  }
  return [[machineRecipeKey(r,r.family),{context:r.key,computation:r.computation,
    receipt:record.id,receipts:[record.id],base,alternatives,nominees:r.guidance?.nominees??r.measurements.length}]];
}
function mergeMachineRecipeCase(a,b){
  // Rule snapshots of the same computation do not manufacture independent
  // experience. Conflicting incumbents prevent reuse; only common
  // alternatives survive and their less favorable measurements prevail.
  const receipts=[...new Set([...a.receipts,...b.receipts])].sort();
  if(a.conflict||b.conflict||recipeIdentity(a.base)!==recipeIdentity(b.base))return {...a,conflict:true,receipts};
  const rows=new Map(b.alternatives.map(r=>[recipeIdentity(r),r]));
  return {...a,receipts,nominees:Math.max(a.nominees,b.nominees),alternatives:a.alternatives.flatMap(r=>{
    const q=rows.get(recipeIdentity(r));return q?[{...r,upperRatioBps:Math.max(r.upperRatioBps,q.upperRatioBps)}]:[];
  })};
}
export function guideMachineRecipes(cases){
  if(!cases||cases.length<2||cases.some(r=>r.conflict))return;
  const base=cases[0].base,identity=recipeIdentity(base);
  if(cases.some(r=>recipeIdentity(r.base)!==identity))return;
  const groups=new Map();
  for(const c of cases){
    const unique=new Map();
    for(const r of c.alternatives){
      const key=recipeIdentity(r),old=unique.get(key);
      if(!old||r.upperRatioBps>old.upperRatioBps)unique.set(key,r);
    }
    for(const [key,r] of unique){
      const group=groups.get(key)??{row:{shape:r.shape,recipe:r.recipe},support:0,upper:0};
      group.support++;group.upper=Math.max(group.upper,r.upperRatioBps);groups.set(key,group);
    }
  }
  const rows=[...groups.values()].sort((a,b)=>a.upper-b.upper||b.support-a.support||
    recipeIdentity(a.row).localeCompare(recipeIdentity(b.row))),
    corroborated=rows.filter(r=>r.support>=2),lead=corroborated[0];
  // Retain the previous static construction as reference, and compare
  // two distinct alternatives on the new input corpora. One lane may
  // investigate a recipe seen only once rather than overfit the history.
  if(!lead)return;
  const exploration=rows.find(r=>r.support<2&&r.row.shape!==lead.row.shape)??corroborated.find(r=>r.row.shape!==lead.row.shape);
  if(!exploration)return;
  const nominees=Math.max(...cases.map(c=>c.nominees));
  if(nominees<=3)return;
  return {recipes:[base,lead.row,exploration.row],guidance:{mode:"recipe-replay",nominees,
    relatedComputations:cases.length,receipts:[...new Set(cases.flatMap(c=>c.receipts))].sort().slice(0,12)}};
}
// An exact local fragment is an independently selectable arithmetic
// kernel, not a prediction that the entire new function will be fast.
// Keep the cost-model environment in the index namespace. The source
// graph is positional and intentionally excludes the enclosing control
// path and function name; the new domain proof is performed at use.
export function machineFragmentIdentity(body,{target,width,interpretation,stack,scale,outputRegister,reservedRegisters,
    optimize,scheduling,objective,rewrites,semanticCache}){
  try{
    const signature=JSON.stringify(body.parameters.map(p=>[p.name,p.type]));
    let entries=semanticCache?.get(body.body);
    if(!entries&&semanticCache){entries=new Map();semanticCache.set(body.body,entries);}
    let polynomial=entries?.get(signature);
    if(polynomial===undefined){
      polynomial=polynomialIdentity(machinePolynomial(body,[body.body])[0]);
      entries?.set(signature,polynomial);
    }
    return hashObject(["gs-code/machine-fragment-v2",target,width,interpretation,stack,String(scale),
      outputRegister??null,reservedRegisters,body.parameters.map(p=>p.type),optimize,scheduling,objective,
      nativeRewriteIdentity(rewrites)??null,polynomial]);
  }catch(error){if(!(error instanceof MachineLoweringUnsupported))throw error;}
}
export function positionalMachineFragmentRoot(body,root){
  const names=new Map(body.parameters.map((p,i)=>[p.name,"$"+i]));
  return mapNativeExpressionGraph([root],(n,args)=>{
    if(n.op==="var"){
      if(!names.has(n.name))throw new Error("Unknown machine fragment operand");
      return {op:"var",type:"int",name:names.get(n.name)};
    }
    if(n.op==="literal")return {op:"literal",type:"int",value:String(n.value)};
    return {op:n.op,type:"int",args};
  })[0];
}
export function bindMachineFragmentRoot(body,root){
  if(!isNativeArithmeticRegion(root))throw new Error("Invalid arithmetic fragment root");
  const names=new Map(body.parameters.map((p,i)=>["$"+i,p.name]));
  return mapNativeExpressionGraph([root],(n,args)=>{
    if(n.op==="var"){
      if(!names.has(n.name))throw new Error("Invalid machine fragment operand");
      return {...n,name:names.get(n.name)};
    }
    return args===undefined?n:{...n,args};
  })[0];
}
export function packMachineFragments(fragments){
  const entries=[...fragments].sort((a,b)=>b.row[3]-a.row[3]||a.row[0].localeCompare(b.row[0])).slice(0,128),
    roots=[],rows=entries.map(({row,root})=>{
      if(!root)return row;
      const i=roots.length;roots.push(root);return [...row,i];
    });
  if(!roots.length)return {rows};
  const graph=encodeNativeExpressionGraph(roots);
  if(graph.nodes.length>2048||JSON.stringify(graph).length>65536)return {rows:entries.map(e=>e.row)};
  return {rows,graph};
}
// An incremental, replaceable projection, not another persistent store.
// Identical observations share one lookup entry. Disagreement disables
// replay for that exact key until the current receipts agree again.
function createMachineFragmentIndex(){
  const contexts=new Map(),buckets=new Map(),choices=new Map();
  const namespace=(env,key)=>env+":"+key;
  function add(record){
    const r=record.body,touched=new Set();
    for(const key of contexts.get(r.key)??[]){
      const bucket=buckets.get(key);bucket.delete(r.key);
      if(!bucket.size)buckets.delete(key);
      touched.add(key);
    }
    const keys=[],roots=r.fragmentGraph?decodeFragmentGraph(r.fragmentGraph):[];
    for(const [key,shape,kernel,schedules,root] of r.fragments??[]){
      const full=namespace(r.environment,key);
      if(!buckets.has(full))buckets.set(full,new Map());
      buckets.get(full).set(r.key,Object.freeze({key,shape,kernel:Object.freeze(kernel.slice()),schedules,receipt:record.id,
        ...(root===undefined?{}:{root:roots[root]})}));
      touched.add(full);keys.push(full);
    }
    if(keys.length)contexts.set(r.key,keys);else contexts.delete(r.key);
    for(const key of touched){
      choices.delete(key);
      const rows=buckets.get(key);if(!rows)continue;
      const first=rows.values().next().value,identity=hashObject([first.shape,first.kernel]);
      if([...rows.values()].every(row=>hashObject([row.shape,row.kernel])===identity))
        choices.set(key,[...rows.values()].find(row=>row.root)??first);
    }
  }
  return Object.freeze({add,lookup:(env,key)=>choices.get(namespace(env,key)),
    snapshot(){
      const pinned=new Map(choices);
      return (env,key)=>pinned.get(namespace(env,key));
    }});
}
export function createMachineEconomyIndex(){
  const comparisons=createTimingFamilyIndex(machinePairs,machinePairKey),
    constructions=createTimingFamilyIndex(machineRecipeCases,machineRecipeKey,mergeMachineRecipeCase),
    fragments=createMachineFragmentIndex();
  return Object.freeze({add(record){comparisons.add(record);constructions.add(record);fragments.add(record);},
    lookup:comparisons.lookup,replay:context=>guideMachineRecipes(constructions.lookup(context,context.family)),
    fragment:fragments.lookup,fragmentSnapshot:fragments.snapshot});
}
export function machineFragmentLookup(lookup){
  // Static recipes need not invoke GCC repeatedly: the existing local
  // timing environment is memoized for this compiler process.
  if(!lookup)return;
  const env=localEnvironment();
  return env?key=>lookup(env,key):undefined;
}
export function checkedMachineFragment(value,key){
  if(!value||value.key!==key||!id.safeParse(value.shape).success||!positive.safeParse(value.schedules).success)return;
  const kernel=kernelRecipe.safeParse(value.kernel);
  return kernel.success?{...value,kernel:kernel.data}:undefined;
}
export function machineScheduleFootprint(c){
  return hashObject(["gs-code/machine-schedule-footprint-v1",c.width,c.interpretation,c.method,c.immediates??null,c.preferLea??null,
    c.schedule??null,c.bytes.length,c.instructions,c.cost,c.pathCost??c.cost,c.shortPathCost??c.cost,
    c.stackBytes??0,c.peakRegisters??0,c.abstractPeakRegisters??0,c.peakSlots??0,c.rematerializations??0,c.layoutFootprint??null]);
}
// Keep incumbent and fresh evidence in every experiment. Two distinct
// computations are needed to narrow a trial; weak or contradictory
// histories rank opportunities conservatively, not as certain winners.
export function guideMachineNominees(context,base,nominees,lookup){
  if(!context?.family||!lookup)return {nominees};
  const rows=nominees.map(c=>{
    const related=lookup(context,context.family,base.shape,c.shape)??[],
      support=related.length,upper=support?Math.max(...related.map(r=>r.upperRatioBps)):undefined;
    return {c,related,support,upper};
  });
  const known=rows.filter(r=>r.support>=2),positive=known.filter(r=>r.upper<=10000-minGainBps)
    .sort((a,b)=>a.upper-b.upper||b.support-a.support);
  // If no strong lead exists, narrow only when two distinct candidate
  // footprints are covered. Preserve an unmeasured/weak alternative
  // as an exploration lane, rather than treating absence of gain as
  // a universal negative proof.
  if(!positive.length&&new Set(known.map(r=>r.c.shape)).size<2)return {nominees};
  const chosen=[],used=new Set();
  function add(row){
    if(!row||used.has(row.c.shape))return;
    chosen.push(row.c);used.add(row.c.shape);
  }
  add(positive[0]??known.slice().sort((a,b)=>a.upper-b.upper||b.support-a.support)[0]);
  add(rows.find(r=>r.support<2&&!used.has(r.c.shape))??rows.find(r=>!used.has(r.c.shape)));
  if(chosen.length>=nominees.length||!chosen.length)return {nominees};
  const computations=new Set(known.flatMap(r=>r.related.map(x=>x.computation))),
    receipts=[...new Set(known.flatMap(r=>r.related.map(x=>x.receipt)))].sort().slice(0,12);
  return {nominees:chosen,guidance:{mode:"family-guided",nominees:nominees.length+1,
    relatedComputations:computations.size,receipts}};
}
export function machineTimingContext(fn,scale,{target="x86_64-sysv",optimize=true,wordWidth="auto",scheduling="auto",storage="auto",objective="latency",rewrites}={}){
  // This experiment measures the default execution policy, not an
  // explicit size/width/storage choice or a cross-architecture emulator.
  if(target!=="x86_64-sysv"||!optimize||wordWidth!=="auto"||scheduling!=="auto"||storage!=="auto"||objective!=="latency")return;
  const env=localEnvironment();if(!env)return;
  const canonical=machineComputation(fn,scale,target);if(!canonical)return;
  const {computation,family,box}=canonical,
    workload=hashObject(["gs-code/machine-admitted-samples-v1",sampleCount,corpusCount,box,computation]),
    key=hashObject([schema,env,computation,workload,nativeRewriteIdentity(rewrites)??null]);
  return {key,environment:env,computation,family,workload,target};
}
export function machineTimingContextFor(program,name,options={}){
  const {fn,scale}=machineFunction(program,name,options.target);
  return machineTimingContext(fn,scale,options);
}
function checkedReceipt(receipt,context){
  const parsed=machineTimingBody.safeParse(receipt?.body);
  return parsed.success&&Object.entries(context).every(([k,v])=>parsed.data[k]===v)?parsed.data:undefined;
}
// Measurements never establish correctness. Even an altered local
// receipt cannot bypass the existing independent byte verifier.
export function applyMachineTimingFeedback(program,name,{fn,scale},options,lookup){
  const context=machineTimingContext(fn,scale,options);if(!context)return;
  const receipt=lookup(context.key),r=checkedReceipt(receipt,context);if(!r)return;
  const a=r.artifact,bytes=Buffer.from(a.hex,"hex");
  try{
    const evidence=verifyNativeMachine(program,name,bytes,{...options,width:a.width,interpretation:a.interpretation});
    if(evidence.codeHash!==a.codeHash||evidence.bytes!==a.bytes||evidence.stackBytes!==a.stackBytes||
      evidence.instructions!==a.instructions||evidence.control?.unusedArithmeticObservations)return;
    const symbol="gs_machine_"+name;
    return {schema:"gs-code/native-machine-v1",target:context.target,symbol,hex:a.hex,codeHash:a.codeHash,
      assembly:machineAssembly(context.target,symbol,bytes),evidence,
      selection:{objective:"latency",method:"measured-machine-artifact",storage:evidence.stackBytes?"private-stack":"registers",
        stackBytes:evidence.stackBytes,stackReads:evidence.stackReads,stackWrites:evidence.stackWrites,
        estimatedCost:a.estimatedCost,estimatedPathCost:a.estimatedPathCost,estimatedShortPathCost:a.estimatedShortPathCost,
        candidates:r.measurements.length,rejected:[],alternatives:[],
        timing:{receipt:receipt.id,key:context.key,outcome:r.outcome,incumbent:r.incumbent,selected:r.selected,
          measurements:r.measurements,distribution:r.distribution,...(r.construction?{construction:r.construction}:{}),
          ...(r.guidance?{guidance:r.guidance}:{}),reused:true}}};
  }catch{return;}
}

function polynomial(terms,values){
  let sum=0n;
  for(const t of terms){
    let v=t.coefficient;
    for(let i=0;i<t.powers.length;i+=2)v*=values[t.powers[i]]**BigInt(t.powers[i+1]);
    sum+=v;
  }
  return sum;
}
// Evaluate exact lowered GS semantics, independently of the emitted
// schedules. This also avoids executing enormous eliminated loops.
function reference(fn,target,scale){
  const plan=isNativeArithmeticRegion(fn.body)?undefined:machineControlPlan(fn,target),
    terms=plan?undefined:machinePolynomial(fn,[fn.body])[0];
  return values=>{
    let selected=terms;
    if(plan){
      let n=plan.root;
      while(n.kind==="branch"){
        const g=n.guard;let truth;
        if(g.computed){const v=polynomial(g.terms,values);truth=g.op==="lt"?v<0n:v===0n;}
        else if(g.op==="residue"){const p=BigInt(g.right.modulus);truth=(values[g.left]%p+p)%p===BigInt(g.right.value);}
        else{const a=values[g.left],b=g.right.kind==="parameter"?values[g.right.index]:BigInt(g.right.value);truth=g.op==="lt"?a<b:a===b;}
        n=truth?n.yes:n.no;
      }
      selected=n.terms;
    }
    const numerator=polynomial(selected,values);
    if(numerator%scale!==0n)throw new Error("Nonintegral machine timing reference");
    return numerator/scale;
  };
}
function samples(fn,scale,target,seed){
  const domain=machineDomain(fn,target),box=fn.parameters.map(p=>domain.box.get(p.name)),
    evaluate=reference(fn,target,scale),rows=[];
  let state=seed;
  function word(){state=BigInt.asUintN(64,state^(state<<13n));state^=state>>7n;state=BigInt.asUintN(64,state^(state<<17n));return state;}
  for(let j=0;j<sampleCount*32&&rows.length<sampleCount;j++){
    const values=box.map(([lo,hi],i)=>{
      const edges=[lo,lo<hi?lo+1n:lo,hi,hi>lo?hi-1n:hi,-1n,0n,1n,(lo+hi)/2n],
        edge=edges[(j+i*3)%edges.length];
      return j<32&&edge>=lo&&edge<=hi?edge:lo+word()%(hi-lo+1n);
    });
    const env=new Map(fn.parameters.map((p,i)=>[p.name,values[i]]));
    if(!evaluateNativeGraph(fn.requires,env).every(Boolean))continue;
    const expected=evaluate(values);
    if(expected<-(1n<<63n)||expected>=1n<<63n)throw new Error("Machine reference outside host ABI");
    rows.push({values,expected});
  }
  return rows.length===sampleCount?rows:undefined;
}
const cInt=v=>v===-(1n<<63n)?"(-9223372036854775807LL-1LL)":String(v)+"LL";
function harness(rows,artifacts){
  const names=artifacts.map((_,i)=>"gs_timing_"+i),args=Array.from({length:6},(_,i)=>"values[j]["+i+"]").join(","),
    data=rows.map(r=>"{"+[...r.values,...Array(6-r.values.length).fill(0n),r.expected].map(cInt).join(",")+"}").join(",\n");
  return [
    "#define _POSIX_C_SOURCE 200809L",
    "#include <stdint.h>","#include <stdio.h>","#include <time.h>","#include <stdlib.h>",
    "typedef int64_t (*fn)(int64_t,int64_t,int64_t,int64_t,int64_t,int64_t);",
    ...names.map(n=>"extern int64_t "+n+"(int64_t,int64_t,int64_t,int64_t,int64_t,int64_t);"),
    "static fn funcs[]={"+names.join(",")+"};",
    "static const int64_t corpus["+sampleCount*corpusCount+"][7]={"+data+"};",
    "static const int64_t (*values)[7];",
    "static volatile uint64_t sink;",
    "static uint64_t ns(void){struct timespec t;if(clock_gettime(CLOCK_MONOTONIC,&t))abort();return(uint64_t)t.tv_sec*1000000000ULL+t.tv_nsec;}",
    "static uint64_t batch(fn f,unsigned loops){uint64_t sum=0,t=ns();for(unsigned k=0;k<loops;k++)for(unsigned j=0;j<"+sampleCount+";j++)sum+=(uint64_t)f("+args+");uint64_t elapsed=ns()-t;sink=sum;return elapsed;}",
    "int main(void){",
    "for(unsigned c=0;c<"+corpusCount+";c++){values=corpus+c*"+sampleCount+";",
    "for(unsigned i=0;i<"+names.length+";i++)for(unsigned j=0;j<"+sampleCount+";j++)if(funcs[i]("+args+")!=values[j][6])return 3;",
    "unsigned loops=1;while(loops<65536&&batch(funcs[0],loops)<1500000)loops*=2;",
    "for(unsigned i=0;i<"+names.length+";i++)batch(funcs[i],loops);",
    "for(unsigned r=0;r<"+repeatCount+";r++)for(unsigned j=0;j<"+names.length+";j++){",
    "unsigned i=(r%2?("+names.length+"-1-j):j)+r;i%="+names.length+";",
    'printf("%u %u %u %.0f\\n",c,r,i,(double)batch(funcs[i],loops)*1000.0/(loops*'+sampleCount+'.0));',
    "}}return 0;}"].join("\n");
}
const quantile=(xs,q)=>xs.slice().sort((a,b)=>a-b)[Math.floor((xs.length-1)*q)];
const positiveInteger=n=>Math.max(1,Math.min(Number.MAX_SAFE_INTEGER,Math.round(n)));
export function selectConfirmedMachineTiming(corpora,incumbent){
    const first=selectMeasuredArithmetic(corpora[0],incumbent,minGainBps).ranked,
      second=new Map(selectMeasuredArithmetic(corpora[1],incumbent,minGainBps).ranked.map(r=>[r.entry.id,r])),
      paired=first.map(r=>({...r,confirmation:second.get(r.entry.id)}));
    // Require both deterministic input corpora to clear the shared
    // paired-ratio acceptance threshold. A single lucky batch cannot
    // select an otherwise slower implementation.
    const eligible=paired.filter(r=>r.entry.id!==incumbent&&
      Math.max(r.upper,r.confirmation.upper)<=10000-minGainBps&&Math.max(r.ratio,r.confirmation.ratio)<10000);
    eligible.sort((a,b)=>Math.max(a.ratio,a.confirmation.ratio)-Math.max(b.ratio,b.confirmation.ratio)||
      Math.max(a.upper,a.confirmation.upper)-Math.max(b.upper,b.confirmation.upper)||a.entry.id.localeCompare(b.entry.id));
    const selected=(eligible[0]??paired.find(r=>r.entry.id===incumbent)).entry;
    return {selected,paired};
}
export function benchmarkMachine(program,name,options={}){
  const start=performance.now(),{fn,scale}=machineFunction(program,name,options.target),
    context=machineTimingContext(fn,scale,options);
  if(!context)return {status:"not-applicable",reason:"Native host timing requires Linux x86-64, GCC and the default latency policy"};
  let inputs;
  try{
    const a=samples(fn,scale,context.target,0x4382bd9f7a39e7d5n),b=samples(fn,scale,context.target,0x15ad739e3779b9n);
    if(a&&b)inputs=[...a,...b];
  }catch(error){return {status:"not-applicable",reason:error.message};}
  if(!inputs)return {status:"not-applicable",reason:"Could not produce two complete admitted deterministic sample corpora"};
  let artifacts,guidance,construction,fragments,fragmentGraph;
  const incumbent=compileNativeMachine(program,name,{...options,machineFeedback:undefined,
    kernelFeedback:options.machineFragments?key=>options.machineFragments(context.environment,key):undefined,
    collectFragments:(rows,graph)=>{fragments=rows;fragmentGraph=graph;},
    replayRecipes:options.machineRecipes?.(context),
    guideCandidates:(base,nominees)=>guideMachineNominees(context,base,nominees,options.machineEconomy),
    collectCandidates:(rows,learned,work)=>{artifacts=rows;guidance=learned;construction=work;}});
  if(!artifacts||artifacts.length<2||artifacts[0].bytes>16384)return {status:"not-applicable",reason:"No distinct bounded verified alternatives"};
  const dir=mkdtempSync(join(tmpdir(),"gs-machine-timing-"));
  try{
    const source=join(dir,"measure.c"),binary=join(dir,"measure"),assembly=[];
    writeFileSync(source,harness(inputs,artifacts));
    for(let i=0;i<artifacts.length;i++){
      const file=join(dir,"candidate-"+i+".s");
      writeFileSync(file,machineAssembly(context.target,"gs_timing_"+i,Buffer.from(artifacts[i].hex,"hex")));assembly.push(file);
    }
    const built=spawnSync("gcc",["-O2","-fno-lto",source,...assembly,"-o",binary],{encoding:"utf8",timeout:15000,maxBuffer:1024*1024});
    if(built.error||built.status!==0)return {status:"not-applicable",reason:"Native timing harness compilation failed: "+String(built.stderr??built.error?.message??"").slice(0,1200)};
    const run=spawnSync(binary,[],{encoding:"utf8",timeout:15000,maxBuffer:1024*1024});
    if(run.error||run.status!==0)return {status:"not-applicable",reason:"Native timing execution or independent result check failed"};
    const corpora=Array.from({length:corpusCount},()=>artifacts.map(a=>({id:a.codeHash,artifact:a,penalty:0,times:[]})));
    for(const line of run.stdout.trim().split("\n")){
      const [c,r,i,t]=line.split(" ").map(Number),entry=corpora[c]?.[i];
      if(!Number.isInteger(r)||r<0||r>=repeatCount||!entry||entry.times[r]!==undefined||!Number.isFinite(t)||t<=0)
        return {status:"not-applicable",reason:"Incomplete native timing measurements"};
      entry.times[r]=positiveInteger(t);
    }
    if(corpora.some(entries=>entries.some(e=>Array.from({length:repeatCount},(_,i)=>e.times[i]).some(t=>!t))))
      return {status:"not-applicable",reason:"Incomplete native timing measurements"};
    const {selected,paired}=selectConfirmedMachineTiming(corpora,incumbent.codeHash);
    const body=machineTimingBody.parse({schema,...context,incumbent:incumbent.codeHash,selected:selected.id,
      outcome:selected.id===incumbent.codeHash?"retained":"improved",artifact:selected.artifact,
      samples:sampleCount*corpusCount,repeats:repeatCount,distribution:"admitted-abi-box",elapsedMs:performance.now()-start,
      construction,...(fragments?.length?{fragments}:{}),...(fragmentGraph?{fragmentGraph}:{}),
      ...(guidance?{guidance:{...guidance,measured:artifacts.length}}:{}),
      measurements:paired.map(({entry,ratio,upper,confirmation})=>{
        const times=[...entry.times,...confirmation.entry.times];
        return {plan:entry.id,medianPs:quantile(times,.5),lowerPs:quantile(times,.25),upperPs:quantile(times,.75),
          medianRatioBps:positiveInteger(ratio),upperRatioBps:positiveInteger(upper),
          confirmationMedianRatioBps:positiveInteger(confirmation.ratio),confirmationUpperRatioBps:positiveInteger(confirmation.upper),
          bytes:entry.artifact.bytes,estimatedCost:entry.artifact.estimatedCost,estimatedPathCost:entry.artifact.estimatedPathCost,shape:entry.artifact.shape,
          ...(entry.artifact.recipe?{recipe:entry.artifact.recipe}:{})};
      })});
    return {status:"measured",body};
  }finally{rmSync(dir,{recursive:true,force:true});}
}

// --- Merged from src/native-machine.mjs (GS-CODE-RETIRE-ROOT-MJS-MASS-CLUSTER-R13) ---
// Project canonical arithmetic and decision DAGs to the native GS
// emitter. Its machine output is always independently verified.

const source=kind=>readSelfhostSource(selfhostModules.find(m=>m.source==="selfhost/"+kind+".gs"));
const ops=Object.freeze({var:1,literal:2,add:3,sub:4,mul:5,neg:6});
const fail=m=>{throw new MachineLoweringUnsupported("GS self-host x86: "+m);};
const maximumNodes=65536;

function arithmeticRows(root,parameters){
  const top=makeMachineGraph(root,64),nodes=new Map(),pending=[top];
  while(pending.length){
    const n=pending.pop();if(nodes.has(n.id))continue;
    if(!Object.hasOwn(ops,n.op))fail("non-arithmetic node "+n.op);
    nodes.set(n.id,n);pending.push(...n.args);
  }
  const count=nodes.size,ordered=[...nodes.values()].sort((a,b)=>a.id-b.id);
  if(count<1||count>maximumNodes||top.id!==count)fail("graph exceeds current machine representation");
  const graph=ordered.flatMap((n,i)=>{
    if(n.id!==i+1||n.args.some(a=>a.id>=n.id))fail("invalid DAG order");
    const a=n.op==="var"?machineArguments[parameters.findIndex(p=>p.name===n.name)]:n.args[0]?.id??0,
      b=n.args[1]?.id??0;
    if(a===undefined)fail("invalid argument location");
    return [ops[n.op],a,b,...(n.op==="literal"?x86Immediate(n.value,8):Array(8).fill(0))];
  });
  return {count,graph};
}
export function prepareNativeX86Codegen(input,name){
  const {program,fn,scale}=machineFunction(input,name,"x86_64-sysv");
  if(scale!==1n)fail("scaled recurrence requires quotient lowering");
  const {count,graph}=arithmeticRows(fn.body,fn.parameters);
  return {program,fn,kind:"arithmetic",count,graph,workspace:Number(gs.xc_capacity(BigInt(count)))};
}
export function prepareNativeX86Control(input,name){
  const {program,fn,scale}=machineFunction(input,name,"x86_64-sysv");
  const {shift}=machineScale(scale,64);
  const plan=isNativeArithmeticRegion(fn.body)?{root:{kind:"leaf",root:fn.body}}:machineControlPlan(fn,"x86_64-sysv");
  if(!plan.order)plan.order=[plan.root];
  const blocks=plan.order.length,
    positions=new Map(plan.order.map((n,i)=>[n,i+1])),arity=fn.parameters.length;
  if(blocks<1||blocks>maximumNodes||positions.get(plan.root)!==1)fail("invalid decision DAG extent");
  const records=[],data=[],kernels=new Map();let maxn=1,count=0,bound=0;
  const append=words=>{const offset=8*blocks+data.length;for(const w of words)data.push(w);return offset;};
  function kernel(root){
    if(!kernels.has(root)){
      const p=arithmeticRows(root,fn.parameters);
      maxn=Math.max(maxn,p.count);count+=p.count;
      kernels.set(root,{offset:append(p.graph),count:p.count});
    }
    return kernels.get(root);
  }
  for(const [i,n] of plan.order.entries()){
    if(n.kind==="leaf"){
      const p=kernel(scale===1n?n.root:quotientArithmeticRoot(n.root,scale,64));
      records.push(0,0,0,shift,0,0,p.offset,p.count);
      bound+=32*p.count+36;continue;
    }
    const yes=positions.get(n.yes),no=positions.get(n.no),g=n.guard;
    if(yes<=i+1||no<=i+1||yes===undefined||no===undefined)fail("nonforward decision edge");
    const cond=g.op==="lt"?140:132;
    if(g.computed){
      const p=kernel(g.root);records.push(1,yes,no,cond,0,0,p.offset,p.count);
      bound+=32*p.count+32+12+10*arity+11;continue;
    }
    const a=machineArguments[g.left];
    if(a===undefined)fail("unknown comparison operand");
    if(g.op==="residue"){
      const residue=BigInt(g.right.value),c=machineResidueClass(BigInt(g.right.modulus),residue,64);
      if(c.mask!==undefined&&residue===0n&&c.mask<=2147483647n){
        records.push(6,yes,no,132,a,0,append(x86Immediate(c.mask,4)),4);
        bound+=18;
      }else{
        const words=(c.mask!==undefined?[c.mask,c.limit]:[c.offset,c.inverse,c.limit]).flatMap(v=>x86Immediate(v,8));
        records.push(c.mask!==undefined?4:5,yes,no,c.mask!==undefined?132:134,a,0,append(words),words.length);
        bound+=54;
      }
    }else if(g.right.kind==="parameter"){
      const b=machineArguments[g.right.index];if(b===undefined)fail("unknown comparison operand");
      records.push(2,yes,no,cond,a,b,0,0);bound+=14;
    }else{
      records.push(3,yes,no,cond,a,0,append(x86Immediate(g.right.value,8)),8);bound+=24;
    }
  }
  const floor=Number(controlGS.cc_floor(BigInt(blocks),BigInt(maxn))),
    workspace=floor+bound;
  if(!Number.isSafeInteger(workspace)||workspace*4>0xffffffff||8*blocks+data.length>0x3fffffff)
    fail("decision graph exceeds physical arena");
  return {program,fn,kind:"control",count,graph:records.concat(data),blocks,maxn,arity,workspace,floor};
}
export function prepareNativeX86(input,name){
  const {fn,scale}=machineFunction(input,name,"x86_64-sysv");
  return isNativeArithmeticRegion(fn.body)&&scale===1n?prepareNativeX86Codegen(input,name):prepareNativeX86Control(input,name);
}

export function decodeNativeX86Codegen(plan,state){
  if(state.length!==plan.workspace||Number(state[0])!==1)
    fail("emitter rejected graph at node "+String(state[10]));
  const [start,length,frame,writes,reads,instructions,highWater]=[8,9,3,6,7,5,2].map(i=>Number(state[i]));
  const base=Number(gs.xc_base(BigInt(plan.count)));
  if(!Number.isSafeInteger(start)||!Number.isSafeInteger(length)||start<base||start>base+7||
    length<1||length>65536||start+length>state.length||Number(state[1])!==start+length||
    !Number.isSafeInteger(highWater)||highWater<0||highWater>plan.count||
    frame!==Math.ceil(highWater/2)*16)fail("invalid emitter output geometry");
  const values=Array.from(state.slice(start,start+length),Number);
  if(values.some(v=>!Number.isInteger(v)||v<0||v>255))fail("invalid machine byte");
  const bytes=Buffer.from(values);
  return {bytes,frame,writes,reads,instructions,highWater};
}
export function decodeNativeX86Control(plan,state){
  const start=Number(state[8]),length=Number(state[9]);
  if(state.length!==plan.workspace||Number(state[0])!==1||!Number.isSafeInteger(start)||
    !Number.isSafeInteger(length)||start<plan.floor||length<1||length>65536||
    start+length!==state.length||Number(state[1])!==state.length)fail("invalid control emission at block "+state[10]);
  const words=Array.from(state.slice(start),Number);
  if(words.some(v=>!Number.isInteger(v)||v<0||v>255))fail("invalid control byte");
  return {bytes:Buffer.from(words)};
}

const projection=Object.freeze({statusWord:0,successValue:1,startWord:8,lengthWord:9});
const compilerPrograms=new Map(),compilerImages=new Map();
export function nativeX86CompilerImage({image=false,compact=true,control=false}={}){
  const kind=control?"x86-control":"x86-codegen",text=source(kind);
  if(compilerPrograms.get(kind)?.text!==text){
    compilerPrograms.set(kind,{text,program:compileNative(text)});
    for(const key of compilerImages.keys())if(key.startsWith(kind+":"))compilerImages.delete(key);
  }
  const key=kind+":"+JSON.stringify([image,compact]),
    entry=control?(image?"cc_build_image":"cc_build"):(image?"xc_build_image":"xc_build"),
    entryDomains=control?{blocks:[1,maximumNodes],maxn:[1,maximumNodes],arity:[0,6]}:{n:[1,maximumNodes]};
  if(!compilerImages.has(key))compilerImages.set(key,compileNativeLinuxRegions(compilerPrograms.get(kind).program,
    entry,{kind:"s32",zeroOwned:true,...(compact?{outputSlice:projection}:{}),entryDomains}));
  const artifact=compilerImages.get(key);
  return {image:Buffer.from(artifact.image),manifest:structuredClone(artifact.manifest)};
}
export function packNativeX86Input(plan,prefix){
  const image=prefix!==undefined,prefixBytes=image?Buffer.from(prefix):Buffer.alloc(0),
    scalars=plan.kind==="control"?[plan.blocks,plan.maxn,plan.arity]:[plan.count],
    regions=[plan.workspace+prefixBytes.length,plan.graph.length,...(image?[prefixBytes.length]:[])],
    header=8*(regions.length+scalars.length);
  const b=Buffer.alloc(header+4*(plan.graph.length+prefixBytes.length));
  regions.forEach((v,i)=>b.writeBigUInt64LE(BigInt(v),8*i));
  scalars.forEach((v,i)=>b.writeBigInt64LE(BigInt(v),8*(regions.length+i)));
  plan.graph.forEach((v,i)=>b.writeInt32LE(v,header+4*i));
  prefixBytes.forEach((v,i)=>b.writeInt32LE(v,header+4*(plan.graph.length+i)));
  return b;
}
export function runNativeX86Compiler(plan,{prefix,compact=true}={}){
  if(process.platform!=="linux"||process.arch!=="x64")fail("native generator needs Linux x86-64");
  const artifact=nativeX86CompilerImage({image:prefix!==undefined,compact,control:plan.kind==="control"}),
    dir=mkdtempSync(join(tmpdir(),"gs-x86-")),workspace=plan.workspace+(prefix?.length??0);
  try{
    const file=join(dir,"compiler");writeFileSync(file,artifact.image,{mode:0o700});
    const r=spawnSync(file,[],{input:packNativeX86Input(plan,prefix),env:{PATH:""},
      timeout:30000,maxBuffer:4*workspace+65536});
    if(r.status!==0||!compact&&r.stdout.length!==4*workspace)
      fail("native generator exit "+String(r.status??r.error?.message??r.signal));
    return compact?r.stdout:Array.from({length:workspace},(_,i)=>r.stdout.readInt32LE(4*i));
  }finally{rmSync(dir,{recursive:true,force:true});}
}
// Raw image construction. The shared ELF exporter independently checks
// the complete wrapper, admission kernel and computation before export.
export function compileNativeSelfhostImage(input,name,prefix){
  const plan=prepareNativeX86(input,name);
  return runNativeX86Compiler(plan,{prefix});
}
export function compileNativeSelfhostMachine(input,name,{proofCacheDir,execution="native"}={}){
  const plan=prepareNativeX86(input,name);
  const emitted=execution==="native"?{bytes:runNativeX86Compiler(plan)}:execution==="seed"?
    (plan.kind==="control"?decodeNativeX86Control(plan,controlGS.cc_build(Array(plan.workspace).fill(0n),plan.graph.map(BigInt),
      BigInt(plan.blocks),BigInt(plan.maxn),BigInt(plan.arity))):
      decodeNativeX86Codegen(plan,gs.xc_build(Array(plan.workspace).fill(0n),plan.graph.map(BigInt),BigInt(plan.count)))):
    fail("unknown execution selection");
  const evidence=verifyNativeMachine(plan.program,name,emitted.bytes,{width:64,interpretation:"signed",proofCacheDir});
  if(execution==="seed"&&plan.kind==="arithmetic"&&(evidence.stackBytes!==emitted.frame||evidence.stackReads!==emitted.reads||
    evidence.stackWrites!==emitted.writes||evidence.instructions!==emitted.instructions))
    fail("allocator receipt differs from independent decoder");
  const target="x86_64-sysv",symbol="gs_machine_"+name;
  return {schema:"gs-code/native-machine-v1",target,symbol,
    hex:emitted.bytes.toString("hex"),assembly:machineAssembly(target,symbol,emitted.bytes),
    codeHash:evidence.codeHash,evidence,selection:{method:"gs-selfhost-dag",schedule:plan.kind==="control"?"decision-dag-last-use":"last-use",
      execution,storage:evidence.stackBytes?"private-stack":"registers",stackBytes:evidence.stackBytes,
      stackReads:evidence.stackReads,stackWrites:evidence.stackWrites,
      ...(execution==="seed"&&plan.kind==="arithmetic"?{peakSlots:emitted.highWater}:{}),
      ...(plan.kind==="control"?{decisionBlocks:plan.blocks}:{}),
      candidates:1,graphNodes:plan.count}};
}

// --- Merged from src/native-machine.mjs (GS-CODE-RETIRE-ROOT-MJS-MASS-CLUSTER-R11) ---
// Compose independently verified Thumb kernels into a freestanding reset
// image. The board adapter emits an explicit ordered RAM/MMIO protocol.
// The independent protocol decoder checks the actual linked wrapper.
const _r13g4_digest=bytes=>createHash("sha256").update(bytes).digest("hex");
const board=mps2An385;
const _r11g1_fail=reason=>{throw new Error("GS firmware: "+reason);};

export function compileNativeFirmware(input,invocations,{testExit=false,optimize=true,optimizeMemory=optimize,proofCacheDir,objective="latency",rewrites}={}){
  const program=validateNativeProgram(input);
  if(!Array.isArray(invocations)||!invocations.length)_r11g1_fail("expected nonempty invocation list");
  const memory=board.memory,resultsBytes=invocations.length*4;
  memory.range(board.resultBase,resultsBytes+(testExit?8:0),"w",4);
  memory.range(board.stackTop-board.stackBytes,board.stackBytes,"w",8);
  if(board.resultBase+resultsBytes+(testExit?8:0)>board.stackTop-board.stackBytes)_r11g1_fail("results overlap stack");
  const uart=memory.device("uart0.data","w").address,
    control=memory.device("uart0.control","w"),baud=memory.device("uart0.bauddiv","w"),state=memory.device("uart0.state","r");
  const kernels=new Map(),calls=[];
  for(const invocation of invocations){
    if(!invocation||typeof invocation.function!=="string")_r11g1_fail("invalid invocation");
    const name=invocation.function,args=admitNativeMachineArguments(program,name,invocation.arguments,{target:board.target});
    if(!kernels.has(name))kernels.set(name,compileNativeMachine(program,name,{target:board.target,optimize,proofCacheDir,objective,rewrites}));
    calls.push({name,args});
  }
  // Every call result is a distinct SSA word. This reset protocol owns
  // its allocated result area; a kernel or a device call is a barrier
  // between adjacent result transfers. Preserve every stored result.
  const transfers=calls.flatMap((_,i)=>[
    {kind:"barrier"},{kind:"write",address:board.resultBase+i*4,bytes:4,value:"result:"+i},
    {kind:"read",address:board.resultBase+i*4,bytes:4}]);
  const plan=planMachineMemoryFlow(memory,transfers,{exclusive:[{address:board.resultBase,bytes:resultsBytes}]});
  const forwarded=new Set(optimizeMemory?plan.forwarded:[]);
  const half=[],labels=new Map(),fixups=[];
  const pc=()=>board.vectorBytes+half.length*2;
  const emit=(...hs)=>half.push(...hs);
  const label=name=>{if(labels.has(name))_r11g1_fail("duplicate label");labels.set(name,pc());};
  const constant=(r,v)=>emit(...thumbConstant(r,v));
  const bl=name=>{fixups.push({offset:half.length,address:pc(),name});emit(0,0);};
  const load=(dst,base,offset)=>emit(0x6800|((offset/4)<<6)|(base<<3)|dst);
  const store=(src,base,offset)=>emit(0x6000|((offset/4)<<6)|(base<<3)|src);
  const waitTx=()=>{
    const start=pc();
    load(3,1,state.address-uart);emit(0x4213); // TST r3,r2
    const delta=start-(pc()+4);emit(0xd100|((delta>>1)&255)); // BNE
  };
  label("reset");
  constant(1,uart);constant(0,16);store(0,1,baud.address-uart);
  constant(0,1);store(0,1,control.address-uart);
  constant(4,board.resultBase);
  for(let index=0;index<calls.length;index++){
    const call=calls[index];
    call.args.forEach((value,r)=>constant(r,value));
    bl("kernel:"+call.name);
    store(0,4,0);
    // A forwarded load uses the already resident result in r0. STR and
    // pointer advancement do not change that register.
    if(!forwarded.has(index*3+2))load(0,4,0);
    emit(0x3404);
    bl("uart.word");
  }
  // Drain transmitter before completion; hardware images then sleep forever.
  constant(1,uart);constant(2,1);waitTx();
  if(testExit){
    // QEMU semihosting SYS_EXIT_EXTENDED: only the optional test image.
    constant(0,0x20026);store(0,4,0);constant(0,0);store(0,4,4);
    emit(thumbMove(1,4));constant(0,0x20);emit(0xbeab);
  }
  label("halt");emit(0xbf30,0xe7fd); // WFI; B halt
  label("fault");emit(0xe7fe); // terminal fault loop
  label("uart.word");
  constant(1,uart);constant(2,1);
  for(let byte=0;byte<4;byte++){
    waitTx();emit(0xb2c3); // UXTB r3,r0
    store(3,1,0);
    if(byte!==3)emit(0x0a00); // LSRS r0,r0,#8
  }
  emit(0x4770);
  for(const [name,k] of kernels){
    label("kernel:"+name);
    const raw=Buffer.from(k.hex,"hex");for(let i=0;i<raw.length;i+=2)emit(raw.readUInt16LE(i));
  }
  for(const f of fixups){
    const target=labels.get(f.name),delta=target-(f.address+4);
    if(!Number.isInteger(target)||delta%2||delta<-(1<<24)||delta>=(1<<24))_r11g1_fail("branch relocation out of range");
    const v=delta&0x1ffffff,S=v>>>24&1,I1=v>>>23&1,I2=v>>>22&1;
    half[f.offset]=0xf000|(S<<10)|(v>>>12&1023);
    half[f.offset+1]=0xd000|((1^(I1^S))<<13)|((1^(I2^S))<<11)|(v>>>1&2047);
  }
  const image=Buffer.alloc(board.vectorBytes+half.length*2);
  memory.range(board.vectorBase,image.length,"x",2);
  image.writeUInt32LE(board.stackTop,0);image.writeUInt32LE(labels.get("reset")|1,4);
  // 16 core + 32 board interrupt vectors. Reserved entries remain zero.
  for(let i=2;i<48;i++)if(![7,8,9,10,13].includes(i))image.writeUInt32LE(labels.get("fault")|1,i*4);
  half.forEach((h,i)=>image.writeUInt16LE(h,board.vectorBytes+i*2));
  const entries=[];
  for(const [name,k] of kernels){
    const offset=labels.get("kernel:"+name),raw=image.subarray(offset,offset+k.evidence.bytes);
    if(_r13g4_digest(raw)!==k.codeHash)_r11g1_fail("kernel relocation changed bytes");
    entries.push({function:name,offset,bytes:raw.length,interpretation:k.evidence.interpretation});
  }
  const manifest=verifyNativeFirmware(program,invocations,image,{kernels:entries,testExit,proofCacheDir});
  return {schema:"gs-code/native-firmware-v1",board:board.id,target:board.target,semanticHash:program.semanticHash,image,manifest};
}

// --- Merged from src/native-machine.mjs (GS-CODE-RETIRE-ROOT-MJS-MASS-CLUSTER-R11) ---
// Thumb/Thumb-2 lowering for ARMv7-M (Cortex-M3).
// Values are words modulo 2^32. The common refinement checker establishes
// their exact signed/unsigned interpretation at the callable boundary.
const abi=machineTarget("armv7m-thumb"),low=r=>r<8;
export function thumbHalfwords(words){
  const bytes=new Uint8Array(words.length*2),view=new DataView(bytes.buffer);
  words.forEach((w,i)=>view.setUint16(i*2,w,true));return bytes;
}
export function thumbMove(dst,src){return 0x4600|((dst&8)<<4)|(src<<3)|(dst&7);}
export function thumbConstant(r,value){
  const v=Number(BigInt.asUintN(32,BigInt(value))),part=(top,imm)=>[
    (top?0xf2c0:0xf240)|((imm>>>11&1)<<10)|(imm>>>12&15),
    ((imm>>>8&7)<<12)|(r<<8)|(imm&255)];
  if(low(r)&&v<=255)return [0x2000|(r<<8)|v];
  return [...part(false,v&65535),...(v>>>16?part(true,v>>>16):[])];
}
// Shared target instruction selection for both scalar and physical effects.
export function prepareThumbArithmetic(n,immediates){
  n.inputs=n.args;
  if(immediates&&n.op==="mul"){
    const k=n.args.find(a=>a.op==="literal"&&a.value>0n&&(a.value&(a.value-1n))===0n);
    if(k){n.inputs=[n.args[0]===k?n.args[1]:n.args[0]];n.shift=k.value.toString(2).length-1;}
  }
  if(immediates&&(n.op==="add"||n.op==="sub")){
    const k=n.op==="sub"?n.args[1]:n.args.find(a=>a.op==="literal");
    if(k?.op==="literal"){
      const other=n.args[0]===k?n.args[1]:n.args[0],delta=BigInt.asIntN(32,k.value)*(n.op==="sub"?-1n:1n);
      if(delta>=-255n&&delta<=255n){n.inputs=[other];n.delta=Number(delta);}
    }
  }
}
export function emitThumbArithmetic(n,dst,ra,rb,{emit,move,preferWide=false}){
  if(n.shift!==undefined){
    if(n.shift===0)move(dst,ra);
    else if(low(dst)&&low(ra))emit((n.shift<<6)|(ra<<3)|dst);
    else emit(0xea4f,((n.shift>>>2)<<12)|(dst<<8)|((n.shift&3)<<6)|ra);
  }else if(n.delta!==undefined){
    if(n.delta===0)move(dst,ra);
    else if(low(dst)&&low(ra)&&Math.abs(n.delta)<=7)emit((n.delta>0?0x1c00:0x1e00)|(Math.abs(n.delta)<<6)|(ra<<3)|dst);
    else if(low(dst)&&low(ra)){move(dst,ra);emit((n.delta>0?0x3000:0x3800)|(dst<<8)|Math.abs(n.delta));}
    else {
      // ADDW/SUBW immediate (i:imm3:imm8), no flags.
      emit((n.delta>0?0xf200:0xf2a0)|ra,(dst<<8)|Math.abs(n.delta));
    }
  }else if(n.op==="neg"){
    if(low(dst)&&low(ra))emit(0x4240|(ra<<3)|dst);
    else emit(0xf1c0|ra,dst<<8); // RSB.W Rd,Rn,#0
  }else if(n.op==="add"||n.op==="sub"){
    if(low(dst)&&low(ra)&&low(rb))emit((n.op==="add"?0x1800:0x1a00)|(rb<<6)|(ra<<3)|dst);
    else emit((n.op==="add"?0xeb00:0xeba0)|ra,(dst<<8)|rb);
  }else if(n.op==="mul"){
    if(!preferWide&&low(dst)&&low(ra)&&low(rb)&&(dst===ra||dst===rb))
      emit(0x4340|((dst===ra?rb:ra)<<3)|dst);
    else emit(0xfb00|ra,0xf000|(dst<<8)|rb);
  }else throw new Error("Unknown Thumb arithmetic operation "+n.op);
}
export function emitThumbStackAccess(read,r,offset,emit){
  if(low(r)&&offset<=1020)emit((read?0x9800:0x9000)|(r<<8)|(offset>>2));
  else emit(read?0xf8dd:0xf8cd,(r<<12)|offset);
}
export function finishThumbFrame(words,instructions,info){
  const prologue=[],epilogue=[];
  for(let remaining=info.stackBytes;remaining;){
    const chunk=Math.min(remaining,504);remaining-=chunk;
    prologue.push(0xb080|(chunk>>2));epilogue.unshift(0xb000|(chunk>>2));
  }
  return {bytes:thumbHalfwords([...prologue,...words,...epilogue,0x4770]),
    instructions:instructions+prologue.length+epilogue.length+1};
}
export function scheduleThumb(fn,root,{immediates=true,preferWide=false,ordering="source",stack=false,outputRegister,reservedRegisters=[]}={}){
  const result=makeMachineGraph(root,32),sourceOrder=[],seen=new Set();
  const words=[];let instructions=0;
  function prepare(n){
    if(seen.has(n))return;seen.add(n);n.inputs=n.args;
    prepareThumbArithmetic(n,immediates);
    n.inputs.forEach(prepare);sourceOrder.push(n);
  }
  prepare(result);
  const chosen=ordering==="pressure"?machineScheduleCandidates(sourceOrder,result,{registers:abi.registers.length}).at(-1):
    {name:"source",order:sourceOrder,...machineSchedulePressure(sourceOrder,result)};
  const {order}=chosen;
  function emit(...halfwords){words.push(...halfwords);instructions++;}
  function move(dst,src){if(dst!==src)emit(thumbMove(dst,src));}
  function constant(r,v){
    const hs=thumbConstant(r,v);words.push(...hs);instructions+=hs.length===1?1:hs.length/2;
  }
  function access(read,r,offset){emitThumbStackAccess(read,r,offset,emit);}
  const storage=machineStorage(order,result,{registers:abi.registers,
    arguments:new Map(fn.parameters.map((p,i)=>[p.name,abi.arguments[i]])),
    preserveRegisters:outputRegister===undefined?[]:[...abi.arguments.slice(0,fn.parameters.length),outputRegister,...reservedRegisters],
    wordBytes:4,stackAlignment:abi.stackAlignment,stackCapacity:stack?abi.maxStackBytes:0,constant,
    load:(r,offset)=>access(true,r,offset),store:(r,offset)=>access(false,r,offset)});
  for(const n of order){
    if(n.op==="var")continue;
    if(n.op==="literal"){storage.literal(n);continue;}
    const allocation=storage.operands(n),inputs=n.inputs.slice(),{dies,register,available}=allocation;
    const commutative=n.op==="add"||n.op==="mul";
    if(commutative&&inputs.length===2&&dies(inputs[1])&&(!dies(inputs[0])||register(inputs[1])===0))inputs.reverse();
    const a=inputs[0],b=inputs[1],ra=register(a),rb=b===undefined?undefined:register(b);
    let dst;
    if(n===result&&available(0))dst=0;
    else if(dies(a))dst=ra;
    else if(b&&dies(b))dst=rb;
    else dst=allocation.acquire();
    emitThumbArithmetic(n,dst,ra,rb,{emit,move,preferWide});
    allocation.finish(dst);
  }
  move(outputRegister??0,storage.result());
  const info=storage.describe(),frame=finishThumbFrame(words,instructions,info);
  return {...frame,cost:frame.instructions+info.stackReads+info.stackWrites,schedule:chosen.name,
    ...info,abstractPeakRegisters:chosen.peak};
}

// --- Merged from src/native-machine.mjs (GS-CODE-RETIRE-ROOT-MJS-MASS-CLUSTER-R11) ---
// Shared x86-64 word instruction selection and emission. The scalar and
// physical backends consume the same target encodings and storage API.
const _r13g4_unsupported=reason=>{throw new MachineLoweringUnsupported(reason);};
export function prepareX86Arithmetic(n,width,immediates){
    n.inputs=n.args;
    if(immediates&&(n.op==="add"||n.op==="sub")){
      const k=n.op==="sub"?n.args[1]:n.args.find(a=>a.op==="literal");
      if(k?.op==="literal"){
        const other=n.args[0]===k?n.args[1]:n.args[0],signed=BigInt.asIntN(width,k.value);
        const displacement=n.op==="sub"?-signed:signed;
        if(displacement>=-2147483648n&&displacement<=2147483647n){
          n.inputs=[other];n.displacement=displacement;
          // Fuse affine offset and scaled addition into one LEA where
          // encodable. The independent decoder checks the resulting bytes.
          if(other.op==="mul"){
            const factor=other.args.find(a=>a.op==="literal"),base=factor&&(other.args[0]===factor?other.args[1]:other.args[0]);
            if(factor&&[3n,5n,9n].includes(factor.value)){
              n.inputs=[base];n.affineScale=Math.log2(Number(factor.value-1n));
            }
          }
        }
      }
    }
    if(immediates&&n.op==="mul"){
      const k=n.args.find(a=>a.op==="literal");
      if(k){
        const other=n.args[0]===k?n.args[1]:n.args[0],signed=BigInt.asIntN(width,k.value);
        const shift=k.value>0n&&(k.value&(k.value-1n))===0n?k.value.toString(2).length-1:undefined;
        if(shift!==undefined||signed>=-2147483648n&&signed<=2147483647n){
          n.inputs=[other];n.immediate=signed;n.shift=shift;
        }
      }
    }
}

// Shared exact little-endian immediate encoder for the machine targets.
export function x86Immediate(value,n){
  let v=BigInt.asUintN(n*8,BigInt(value));
  return Array.from({length:n},()=>{const b=Number(v&255n);v>>=8n;return b;});
}

export function createX86Emitter(width){
  const bytes=[];let instructions=0,cost=0;
  function emit(parts,weight=1){bytes.push(...parts);instructions++;cost+=weight;}
  function rex(r,b,x=0){const p=0x40+(width===64?8:0)+(r>=8?4:0)+(b>=8?1:0)+(x>=8?2:0);return p===0x40?[]:[p];}
  function modrm(r,b){return 0xc0+((r&7)<<3)+(b&7);}
  const imm=x86Immediate;
  function move(dst,src){if(dst!==src)emit([...rex(src,dst),0x89,modrm(src,dst)]);}
  function constant(dst,v){emit([...rex(0,dst),0xb8+(dst&7),...imm(v,width/8)]);}
  // LEA computes a register sum without accessing memory. The register
  // set excludes stack/frame encodings that would introduce displacement.
  function lea(dst,base,index,scale,displacement=0n){
    const mode=displacement===0n?0:displacement>=-128n&&displacement<=127n?1:2;
    emit([...rex(dst,base,index),0x8d,(mode<<6)+(modrm(dst,4)&0x3f),(scale<<6)+((index&7)<<3)+(base&7),...imm(displacement,mode===0?0:mode===1?1:4)]);
  }
  function leaOffset(dst,base,displacement){
    const mode=displacement===0n?0:displacement>=-128n&&displacement<=127n?1:2;
    emit([...rex(dst,base),0x8d,(mode<<6)+(modrm(dst,base)&0x3f),...imm(displacement,mode===0?0:mode===1?1:4)]);
  }
  function stackAccess(read,r,offset){
    // SIB with RSP base and no index, fixed-width word load/store.
    const mode=offset===0?0:offset<=127?1:2;
    emit([...rex(r,4),read?0x8b:0x89,(mode<<6)+((r&7)<<3)+4,0x24,
      ...imm(BigInt(offset),mode===0?0:mode===1?1:4)],2);
  }
  // A physical kernel uses R11 as a dedicated 64-bit address register.
  // The word arithmetic itself remains 32-bit. The decoder reconstructs
  // this address independently; no host pointers are passed as word values.
  let addressBase;
  function physicalAccess(read,r,address,pointer){
    if(pointer!==undefined){
      // The address-size override uses the zero-extended low 32 bits.
      emit([0x67,...rex(r,pointer),read?0x8b:0x89,((r&7)<<3)+(pointer&7)],2);return;
    }
    const base=Math.floor(address/4096)*4096,offset=address-base;
    if(base!==addressBase){
      emit([0x49,0xbb,...imm(BigInt(base),8)]);addressBase=base;
    }
    const mode=offset===0?0:offset<=127?1:2;
    emit([...rex(r,11),read?0x8b:0x89,(mode<<6)+((r&7)<<3)+3,
      ...imm(BigInt(offset),mode===0?0:mode===1?1:4)],2);
  }
  function arithmetic(n,inputs,allocation,{immediates=true,preferLea=false,result=false}={}){
    const {dies,register,available}=allocation;
    const a=inputs[0],b=inputs[1],ra=register(a),rb=b===undefined?undefined:register(b);
    const scale=immediates&&n.immediate!==undefined&&[3n,5n,9n].includes(n.immediate)?Math.log2(Number(n.immediate-1n)):undefined;
    const useLea=immediates&&(n.affineScale!==undefined||scale!==undefined||n.op==="add"&&inputs.length===2&&(!dies(a)||preferLea));
    // A final LEA or immediate multiply can target RAX directly; for
    // destructive instructions only overwrite a dead or free register.
    const offsetLea=immediates&&preferLea&&n.displacement!==undefined&&!useLea;
    const separate=useLea||offsetLea||n.immediate!==undefined&&n.shift===undefined;
    let dst;
    if((result||preferLea&&separate)&&available(0)&&(rb!==0||ra===0||separate))dst=0;
    else dst=dies(a)?ra:separate&&b&&dies(b)?rb:allocation.acquire();
    if(useLea){lea(dst,ra,n.affineScale!==undefined||scale!==undefined?ra:rb,n.affineScale??scale??0,n.affineScale!==undefined?n.displacement:0n);}
    else if(offsetLea){leaOffset(dst,ra,n.displacement);}
    else if(n.displacement!==undefined){
      move(dst,ra);
      if(n.displacement!==0n){const short=n.displacement>=-128n&&n.displacement<=127n;
        emit([...rex(0,dst),short?0x83:0x81,modrm(0,dst),...imm(n.displacement,short?1:4)]);}
    }
    else if(n.immediate!==undefined&&n.shift===undefined){
      const short=n.immediate>=-128n&&n.immediate<=127n;
      emit([...rex(dst,ra),short?0x6b:0x69,modrm(dst,ra),...imm(n.immediate,short?1:4)],3);
    }else{
      move(dst,ra);
      if(n.immediate!==undefined){
        if(n.shift!==0)emit([...rex(0,dst),0xc1,modrm(4,dst),n.shift]);
      }else if(n.op==="neg")emit([...rex(0,dst),0xf7,modrm(3,dst)]);
      else if(n.op==="add"||n.op==="sub")emit([...rex(rb,dst),n.op==="add"?0x01:0x29,modrm(rb,dst)]);
      else if(n.op==="mul")emit([...rex(dst,rb),0x0f,0xaf,modrm(dst,rb)],3);
      else _r13g4_unsupported("Unknown machine arithmetic operation "+n.op);
    }
    return dst;
  }
  function finish(info,interpretation){
  if(width===32&&interpretation==="signed")emit([0x48,0x63,0xc0]);
  const prologue=[];
  if(info.stackBytes){
    const short=info.stackBytes<=127,amount=imm(BigInt(info.stackBytes),short?1:4);
    prologue.push(0x48,short?0x83:0x81,0xec,...amount);instructions++;cost++;
    emit([0x48,short?0x83:0x81,0xc4,...amount]);
  }
  emit([0xc3]);
  return {bytes:Uint8Array.from([...prologue,...bytes]),instructions,cost};
  }
  return {constant,move,stackAccess,physicalAccess,arithmetic,finish};
}

// --- Merged from src/native-machine.mjs (GS-CODE-RETIRE-ROOT-MJS-MASS-CLUSTER-R11) ---
// RV32IM little-endian integer lowering. Scalar and physical graphs share
// this emitter, the ordinary expression scheduler and physical storage.
const _r11g4_abi=machineTarget("riscv32-ilp32"),ret=_r11g4_abi.resultRegister,sp=2,zero=0;
const fits12=n=>n>=-2048n&&n<=2047n;
const unsigned=n=>BigInt.asUintN(32,BigInt(n));
const signed=n=>BigInt.asIntN(32,BigInt(n));
const iType=(opcode,funct,rd,rs,imm)=>((Number(imm)&4095)<<20)|(rs<<15)|(funct<<12)|(rd<<7)|opcode;
const rType=(funct7,rd,rs1,rs2)=>funct7<<25|rs2<<20|rs1<<15|rd<<7|0x33;
const sType=(rs,base,imm)=>((imm&4064)<<20)|(rs<<20)|(base<<15)|(2<<12)|((imm&31)<<7)|0x23;
export function prepareRiscvArithmetic(n,immediates){
  n.inputs=n.args;
  if(!immediates)return;
  if(n.op==="add"||n.op==="sub"){
    const k=n.op==="sub"?n.args[1]:n.args.find(a=>a.op==="literal");
    if(k?.op==="literal"){
      const delta=signed(k.value)*(n.op==="sub"?-1n:1n);
      if(fits12(delta)){n.delta=Number(delta);n.inputs=[n.args[0]===k?n.args[1]:n.args[0]];}
    }
  }else if(n.op==="mul"){
    const k=n.args.find(a=>a.op==="literal"&&a.value>0n&&(a.value&(a.value-1n))===0n);
    if(k){n.shift=k.value.toString(2).length-1;n.inputs=[n.args[0]===k?n.args[1]:n.args[0]];}
  }
}
export function createRiscvEmitter(){
  const words=[];let instructions=0,cost=0,addressBase;
  function emit(w,weight=1){words.push(w>>>0);instructions++;cost+=weight;}
  function constant(dst,value){
    const v=signed(value);
    if(fits12(v)){emit(iType(0x13,0,dst,zero,Number(v)));return;}
    const high=(v+2048n)>>12n,low=v-(high<<12n);
    emit((Number(BigInt.asUintN(20,high))<<12)|(dst<<7)|0x37);
    if(low)emit(iType(0x13,0,dst,dst,Number(low)));
  }
  function move(dst,src){if(dst!==src)emit(iType(0x13,0,dst,src,0));}
  function access(read,r,base,offset){
    emit(read?iType(0x03,2,r,base,offset):sType(r,base,offset),2);
  }
  function stackAccess(read,r,offset){access(read,r,sp,offset);}
  function physicalAccess(read,r,address,pointer){
    if(pointer!==undefined){access(read,r,pointer,0);return;}
    // The signed displacement is independent of the modular data word.
    // Rounding to the nearest page also covers the final page below 2^32.
    const base=Math.floor((address+2048)/4096)*4096,offset=address-base;
    if(base!==addressBase){constant(31,unsigned(base));addressBase=base;}
    access(read,r,31,offset);
  }
  function arithmetic(n,inputs,allocation,result){
    const {register,dies,available}=allocation,[a,b]=inputs,ra=register(a),rb=b===undefined?undefined:register(b);
    const dst=result&&available(ret)?ret:dies(a)?ra:b&&dies(b)?rb:allocation.acquire();
    if(n.shift!==undefined){
      if(n.shift===0)move(dst,ra);else emit(iType(0x13,1,dst,ra,n.shift));
    }else if(n.delta!==undefined){
      if(n.delta===0)move(dst,ra);else emit(iType(0x13,0,dst,ra,n.delta));
    }else if(n.op==="neg")emit(rType(0x20,dst,zero,ra));
    else if(n.op==="add"||n.op==="sub"||n.op==="mul")
      emit(rType(n.op==="add"?0:n.op==="sub"?0x20:1,dst,ra,rb),n.op==="mul"?3:1);
    else throw new MachineLoweringUnsupported("Unknown RV32IM arithmetic operation "+n.op);
    return dst;
  }
  function finish(info){
    const prologue=[];
    if(info.stackBytes){
      prologue.push(iType(0x13,0,sp,sp,-info.stackBytes)>>>0);
      instructions++;cost++;
      emit(iType(0x13,0,sp,sp,info.stackBytes));
    }
    emit(0x00008067);
    const all=[...prologue,...words],bytes=new Uint8Array(all.length*4),view=new DataView(bytes.buffer);
    all.forEach((w,i)=>view.setUint32(i*4,w,true));
    return {bytes,instructions,cost};
  }
  return {constant,move,stackAccess,physicalAccess,arithmetic,finish};
}
export function scheduleRiscv(fn,root,{immediates=true,ordering="source",stack=false,outputRegister,reservedRegisters=[]}={}){
  const result=makeMachineGraph(root,32),sourceOrder=[],seen=new Set();
  function visit(n){if(seen.has(n))return;seen.add(n);prepareRiscvArithmetic(n,immediates);n.inputs.forEach(visit);sourceOrder.push(n);}
  visit(result);
  const chosen=ordering==="pressure"?machineScheduleCandidates(sourceOrder,result,{registers:_r11g4_abi.registers.length}).at(-1):
    {name:"source",order:sourceOrder,...machineSchedulePressure(sourceOrder,result)};
  const emitter=createRiscvEmitter(),{constant,move,stackAccess}=emitter,order=chosen.order;
  const storage=machineStorage(order,result,{registers:_r11g4_abi.registers,
    arguments:new Map(fn.parameters.map((p,i)=>[p.name,_r11g4_abi.arguments[i]])),preserveRegisters:outputRegister===undefined?[]:[...abi.arguments.slice(0,fn.parameters.length),outputRegister,...reservedRegisters],
    wordBytes:4,stackAlignment:_r11g4_abi.stackAlignment,
    stackCapacity:stack?_r11g4_abi.maxStackBytes:0,constant,
    load:(r,offset)=>stackAccess(true,r,offset),store:(r,offset)=>stackAccess(false,r,offset)});
  for(const n of order){
    if(n.op==="var")continue;
    if(n.op==="literal"){storage.literal(n);continue;}
    const allocation=storage.operands(n),dst=emitter.arithmetic(n,n.inputs,allocation,n===result);
    allocation.finish(dst);
  }
  move(outputRegister??ret,storage.result());
  const info=storage.describe(),frame=emitter.finish(info);
  return {...frame,...info,schedule:chosen.name,abstractPeakRegisters:chosen.peak};
}

// --- merged from src/native-machine-plan.mjs (R10) ---
// Shared target-neutral extraction candidates. Target schedulers consume the
// same immutable semantic roots and construct private, word-specific DAGs.
export function makeMachineGraph(root,width){
  const intern=new Map(),seen=new Map();let id=0;
  const mask=(1n<<BigInt(width))-1n;
  function visit(e){
    if(seen.has(e))return seen.get(e);
    const args=(e.args??[]).map(visit),value=e.op==="literal"?BigInt(e.value)&mask:undefined;
    const key=e.op==="literal"?"i:"+value:e.op==="var"?"v:"+e.name:e.op+":"+args.map(a=>a.id).join(",");
    let n=intern.get(key);
    if(!n){n={id:++id,op:e.op,args,value,name:e.name};intern.set(key,n);}
    seen.set(e,n);return n;
  }
  return visit(root);
}
export function machineCandidateRoots(fn,optimize,rewrites){
  const roots=[{root:fn.body,method:"canonical"}];
  if(!optimize)return roots;
  const plan=planNativeArithmetic(fn.body);
  if(plan)roots.push({root:plan.root,method:plan.method});
  if(rewrites){
    const learned=planNativeArithmetic(fn.body,rewrites);
    if(learned?.researchRules?.length)roots.push({root:learned.root,method:learned.method,researchRules:learned.researchRules});
  }
  for(const {root,method,researchRules} of roots.slice()){
    if(root.op!=="mul")continue;
    for(const [a,b] of [[root.args[0],root.args[1]],[root.args[1],root.args[0]]]){
      if(a.op!=="mul"||b.op==="literal")continue;
      const k=a.args.find(x=>x.op==="literal");
      if(k)roots.push({root:{op:"mul",args:[{op:"mul",args:[a.args[0]===k?a.args[1]:a.args[0],b]},k]},method:method+"+factor-last",...(researchRules?{researchRules}:{})});
    }
  }
  return roots;
}

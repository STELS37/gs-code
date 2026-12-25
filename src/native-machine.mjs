// Target-specific extraction from the existing canonical integer graph.
// Candidate schedules never alter the source program. Each accepted byte
// sequence is independently decoded and checked before it can be exported.
import {machineCandidateRoots,makeMachineGraph} from "./native-machine-selfhost.mjs";
import {createX86Emitter,prepareX86Arithmetic} from "./native-machine-selfhost.mjs";
import {scheduleRiscv} from "./native-machine-selfhost.mjs";
import {machineAssembly} from "./native-machine-control-codegen.mjs";
import {scheduleThumb} from "./native-machine-selfhost.mjs";
import {machineStorage} from "./native-machine-storage.mjs";
import {machineScheduleCandidates,machineScheduleNamed} from "./native-machine-schedule.mjs";
import {machineArguments,machineRegisters,machineFunction,machineDomain,machinePolynomial,machineResultRange,machineResultFits,MachineLoweringUnsupported,machineTarget} from "./native-machine-domain.mjs";
import {isNativeArithmeticRegion} from "./native-polynomial.mjs";
import {nativeRewriteIdentity} from "./native-arithmetic-opt.mjs";
import {machineControlPlan,sharedMachineControlPlans} from "./native-machine-control.mjs";
import {encodeMachineControl} from "./native-machine-control-codegen.mjs";
import {machineScale,machineQuotientRange,quotientArithmeticRoot,finishMachineQuotient} from "./native-machine-control-codegen.mjs";
import {verifyNativeMachine,verifyMachineLeaf} from "./native-machine-verify.mjs";
import {createHash} from "node:crypto";
import {compileNativeSelfhostMachine} from "./native-machine-selfhost.mjs";
import {compileNativeIntegerArena} from "./native-integer-arena.mjs";
export {createNativeIntegerExecutor} from "./native-integer-arena.mjs";
import {applyMachineTimingFeedback,machineScheduleFootprint,checkedMachineConstructionRecipe,machineFragmentIdentity,machineFragmentLookup,checkedMachineFragment,positionalMachineFragmentRoot,bindMachineFragmentRoot,packMachineFragments} from "./native-machine-feedback.mjs";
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

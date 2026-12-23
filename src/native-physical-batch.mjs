// Batch invocations are a serial specification plus a verified execution
// partial order. Concrete index admission specializes the same affine
// addresses used by the machine-byte verifier. No array is enumerated.
import {hashObject} from "./snapshot.mjs";
import {mps2An385,machineMemoryAuthorityHash,machineMemoryAuthorityCovers} from "./native-machine-memory.mjs";
import {compileNativePhysical,physicalArguments,physicalWord,runNativePhysical,physicalEffectsAuthorized} from "./native-physical.mjs";
import {evaluateAddress,physicalAddressCell} from "./native-physical-address.mjs";
import {compileNativePhysicalCode,verifyNativePhysicalCode} from "./native-physical-codegen.mjs";
import {planEffectWaves,verifyEffectWaves,planEffectComponents,NativeEffectAuthorityError} from "./native-effect-schedule.mjs";
const fail=reason=>{throw new Error("GS physical batch: "+reason);};
const wordKey=a=>"word:"+a,orderedIO="observable:ordered";
function invocationEffects(model,steps,args){
  const reads=new Set(),writes=new Set(),accesses=[];let observable=0;
  for(const s of steps){
    if(s.op==="let")continue;
    const address=evaluateAddress(s.address,args),cell=physicalAddressCell(model,address);
    if(s.op==="load")reads.add(wordKey(address));else writes.add(wordKey(address));
    if(cell.mode==="observable"){writes.add(orderedIO);observable++;}
    accesses.push({op:s.op,address,mode:cell.mode});
  }
  return {reads:[...reads],writes:[...writes],accesses,observable};
}
export function preparePhysicalBatch(input,calls,{memory=mps2An385.memory,placement,target="armv7m-thumb",optimize=true,report,waves,authority}={}){
  const model=compileNativePhysical(input,{memory,placement});
  if(!Array.isArray(calls)||!calls.length)fail("expected nonempty invocations");
  // Capture the byte stream once. Do not verify one caller-supplied
  // accessor value and later execute a different one.
  const hex=(report??compileNativePhysicalCode(model,{memory,target,optimize})).hex;
  if(typeof hex!=="string"||hex.length>131072||! /^(?:[a-fA-F0-9]{2})+$/.test(hex))fail("invalid machine bytes");
  const bytes=Buffer.from(hex,"hex");
  const evidence=verifyNativePhysicalCode(model,bytes,{memory,target,includeAccesses:true});
  const authorityHash=authority===undefined?undefined:machineMemoryAuthorityHash(memory,authority);
  const universal=authority===undefined||physicalEffectsAuthorized(model,model.steps,authority)&&
    physicalEffectsAuthorized(model,evidence.accesses,authority);
  const admitted=new Set();
  function admit(accesses){
    if(universal)return;
    for(const a of accesses){
      const key=a.op+":"+a.address;
      if(admitted.has(key))continue;
      if(!machineMemoryAuthorityCovers(memory,authority,a.address,4,a.op==="load"?"r":"w"))
        throw new NativeEffectAuthorityError();
      admitted.add(key);
    }
  }
  const invocations=Array.from(calls,c=>{
    if(!c||typeof c!=="object"||Array.isArray(c)||!Object.hasOwn(c,"arguments")||Object.keys(c).some(k=>k!=="arguments"&&k!=="reads"))fail("invalid invocation");
    const args=physicalArguments(model,c.arguments),source=invocationEffects(model,model.steps,args),machine=invocationEffects(model,evidence.accesses,args);
    admit(source.accesses);admit(machine.accesses);
    const suppliedReads=c.reads,reads=suppliedReads===undefined?[]:suppliedReads;
    if(!Array.isArray(reads))fail("invalid observable inputs");
    return {arguments:Object.fromEntries(model.parameterNames.map((n,i)=>[n,args[i].toString()])),
      words:args.map(String),reads:Array.from(reads,v=>physicalWord(v).toString()),source,machine,
      effects:{reads:[...new Set([...source.reads,...machine.reads])].sort(),writes:[...new Set([...source.writes,...machine.writes])].sort()}};
  });
  const effects=invocations.map(c=>c.effects);
  const claimed=waves===undefined?undefined:structuredClone(waves);
  const schedule=claimed===undefined?planEffectWaves(effects):{waves:claimed,evidence:verifyEffectWaves(effects,claimed)};
  const plan={schema:"gs-code/native-physical-batch-v1",semanticHash:model.semanticHash,memoryHash:model.memoryHash,target,
    codeHash:evidence.codeHash,...(model.allocation?{layoutHash:model.allocation.evidence.layoutHash}:{}),
    invocationHash:hashObject(invocations.map(c=>({words:c.words,reads:c.reads}))),effects,
    waves:schedule.waves,evidence:schedule.evidence,...planEffectComponents(effects),
    sourceAccesses:invocations.reduce((n,c)=>n+c.source.accesses.length,0),machineAccesses:invocations.reduce((n,c)=>n+c.machine.accesses.length,0),
    ...(authorityHash?{authority:{authorityHash,mode:universal?"symbolic-range":"concrete",concreteAccessChecks:admitted.size}}:{}),
    scope:"Concrete admitted arguments; union of source and independently decoded machine accesses; ordered observable operations share one resource; caller owns mapped memory and each worker has a disjoint private ABI stack."};
  plan.batchHash=hashObject({semanticHash:plan.semanticHash,memoryHash:plan.memoryHash,target,codeHash:plan.codeHash,
    layoutHash:plan.layoutHash??null,invocationHash:plan.invocationHash,scheduleHash:plan.evidence.scheduleHash,componentHash:plan.componentEvidence.componentHash,
    ...(authorityHash?{authorityHash}:{})});
  return {model,code:{hex:bytes.toString("hex"),evidence},invocations,plan};
}
export function planNativePhysicalBatch(input,calls,options={}){
  return preparePhysicalBatch(input,calls,options).plan;
}
export function verifyNativePhysicalBatch(input,calls,waves,options={}){
  if(!Array.isArray(waves))fail("expected claimed execution waves");
  return preparePhysicalBatch(input,calls,{...options,waves}).plan;
}
// Determine the exact initial word obligations and the sparse output domain
// in original program order. Scratch is private and initialized by source
// operations; its bytes are not returned as externally visible state.
export function physicalBatchState(batch,initial={}){
  const {model,invocations}=batch;
  if(!initial||typeof initial!=="object"||Array.isArray(initial))fail("invalid initial memory");
  const state=new Map();
  for(const [key,value] of Object.entries(initial)){
    const address=Number(key);
    if(!Number.isSafeInteger(address)||String(address)!==key||physicalAddressCell(model,address).mode!=="exclusive")fail("invalid initial memory word");
    state.set(address,physicalWord(value).toString());
  }
  if(!model.parameterLimits)for(const c of model.cells)if(c.mode==="exclusive"&&!state.has(c.address))fail("missing initial physical word "+c.address);
  const final=new Set(state.keys()),machineFinal=new Set(state.keys());
  function checkAccesses(accesses,available,kind){
    const scratch=new Set();let reads=0;
    for(const a of accesses){
      if(a.mode==="observable"){if(a.op==="load")reads++;continue;}
      const initialized=a.mode==="scratch"?scratch:available;
      if(a.op==="load"&&!initialized.has(a.address))
        fail(a.mode==="scratch"?"uninitialized "+kind+" scratch word":"missing initial physical word "+a.address+" ("+kind+")");
      if(a.op==="store")initialized.add(a.address);
    }
    return reads;
  }
  for(const c of invocations){
    // Both traces must be executable on the actual supplied words. A
    // dead machine read is still a memory effect, even if its result
    // disappears from the polynomial equivalence proof.
    if(checkAccesses(c.source.accesses,final,"source")!==c.reads.length||
       checkAccesses(c.machine.accesses,machineFinal,"machine")!==c.reads.length)
      fail("observable input count differs");
  }
  if(final.size!==machineFinal.size||[...final].some(a=>!machineFinal.has(a)))fail("machine final memory domain differs");
  return {initial:Object.fromEntries(state),final:[...final].sort((a,b)=>a-b)};
}
export function runNativePhysicalBatch(input,calls,{initial={},...options}={}){
  const batch=preparePhysicalBatch(input,calls,options),{model,invocations,plan}=batch;
  let state=physicalBatchState(batch,initial).initial;
  const results=Array(invocations.length),trace=[];
  // This reference executes each admitted wave in order; it does not
  // claim to launch worker threads. Results retain original call identity.
  for(const wave of plan.waves)for(const id of wave){
    const c=invocations[id-1],r=runNativePhysical(model,c.arguments,{memory:options.memory??mps2An385.memory,initial:state,reads:c.reads});
    state=r.state;results[id-1]=r.result;trace.push(...r.trace.map(e=>({invocation:id,...e})));
  }
  return {results,state,trace,plan,execution:{backend:"reference",workers:1}};
}

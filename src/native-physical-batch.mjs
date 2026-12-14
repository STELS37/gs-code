// Batch invocations are a serial specification plus a verified execution
// partial order. Concrete index admission specializes the same affine
// addresses used by the machine-byte verifier. No array is enumerated.
import {hashObject} from "./snapshot.mjs";
import {mps2An385} from "./native-machine-memory.mjs";
import {compileNativePhysical,physicalArguments,physicalWord,runNativePhysical} from "./native-physical.mjs";
import {evaluateAddress,physicalAddressCell} from "./native-physical-address.mjs";
import {compileNativePhysicalCode,verifyNativePhysicalCode} from "./native-physical-codegen.mjs";
import {planEffectWaves,verifyEffectWaves,planEffectComponents} from "./native-effect-schedule.mjs";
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
export function preparePhysicalBatch(input,calls,{memory=mps2An385.memory,placement,target="armv7m-thumb",optimize=true,report,waves}={}){
  const model=compileNativePhysical(input,{memory,placement});
  if(!Array.isArray(calls)||!calls.length)fail("expected nonempty invocations");
  const code=report??compileNativePhysicalCode(model,{memory,target,optimize});
  if(typeof code.hex!=="string"||! /^(?:[a-fA-F0-9]{2})+$/.test(code.hex))fail("invalid machine bytes");
  const evidence=verifyNativePhysicalCode(model,Buffer.from(code.hex,"hex"),{memory,target,includeAccesses:true});
  const invocations=Array.from(calls,c=>{
    if(!c||typeof c!=="object"||Array.isArray(c)||!Object.hasOwn(c,"arguments")||Object.keys(c).some(k=>k!=="arguments"&&k!=="reads"))fail("invalid invocation");
    const args=physicalArguments(model,c.arguments),source=invocationEffects(model,model.steps,args),machine=invocationEffects(model,evidence.accesses,args);
    if(c.reads!==undefined&&!Array.isArray(c.reads))fail("invalid observable inputs");
    return {arguments:Object.fromEntries(model.parameterNames.map((n,i)=>[n,args[i].toString()])),
      words:args.map(String),reads:(c.reads??[]).map(v=>physicalWord(v).toString()),source,machine,
      effects:{reads:[...new Set([...source.reads,...machine.reads])].sort(),writes:[...new Set([...source.writes,...machine.writes])].sort()}};
  });
  const effects=invocations.map(c=>c.effects),schedule=waves===undefined?planEffectWaves(effects):{waves,evidence:verifyEffectWaves(effects,waves)};
  const plan={schema:"gs-code/native-physical-batch-v1",semanticHash:model.semanticHash,memoryHash:model.memoryHash,target,
    codeHash:evidence.codeHash,...(model.allocation?{layoutHash:model.allocation.evidence.layoutHash}:{}),
    invocationHash:hashObject(invocations.map(c=>({words:c.words,reads:c.reads}))),effects,
    waves:schedule.waves,evidence:schedule.evidence,...planEffectComponents(effects),
    sourceAccesses:invocations.reduce((n,c)=>n+c.source.accesses.length,0),machineAccesses:invocations.reduce((n,c)=>n+c.machine.accesses.length,0),
    scope:"Concrete admitted arguments; union of source and independently decoded machine accesses; ordered observable operations share one resource; caller owns mapped memory and each worker has a disjoint private ABI stack."};
  plan.batchHash=hashObject({semanticHash:plan.semanticHash,memoryHash:plan.memoryHash,target,codeHash:plan.codeHash,
    layoutHash:plan.layoutHash??null,invocationHash:plan.invocationHash,scheduleHash:plan.evidence.scheduleHash,componentHash:plan.componentEvidence.componentHash});
  return {model,code:{...code,evidence},invocations,plan};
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
  const final=new Set(state.keys());
  for(const c of invocations){
    let reads=0;
    for(const a of c.source.accesses){
      if(a.mode==="observable"){if(a.op==="load")reads++;continue;}
      if(a.mode!=="exclusive")continue;
      if(a.op==="load"&&!final.has(a.address))fail("missing initial physical word "+a.address);
      if(a.op==="store")final.add(a.address);
    }
    if(reads!==c.reads.length)fail("observable input count differs");
  }
  return {initial:Object.fromEntries(state),final:[...final].sort((a,b)=>a-b)};
}
export function runNativePhysicalBatch(input,calls,{initial={},...options}={}){
  const batch=preparePhysicalBatch(input,calls,options),{model,invocations,plan}=batch;
  let state=physicalBatchState(batch,initial).initial;
  const results=Array(calls.length),trace=[];
  // This reference executes each admitted wave in order; it does not
  // claim to launch worker threads. Results retain original call identity.
  for(const wave of plan.waves)for(const id of wave){
    const c=invocations[id-1],r=runNativePhysical(model,c.arguments,{memory:options.memory??mps2An385.memory,initial:state,reads:c.reads});
    state=r.state;results[id-1]=r.result;trace.push(...r.trace.map(e=>({invocation:id,...e})));
  }
  return {results,state,trace,plan,execution:{backend:"reference",workers:1}};
}

import { createHash } from 'node:crypto';
import { compileNativePhysical, executePhysical, createPhysicalState, physicalDependencies, physicalMemory, physicalArguments, physicalWord, runNativePhysical, physicalEffectsAuthorized } from './native-physical.mjs';
import { addressExpression, physicalCellExtent, addressKey, addressRelation, addressDependencies, physicalAddressCell, addressBounds, physicalValueKey, createPhysicalAddressResolver, evaluateAddress } from './native-physical-address.mjs';
import { planNativeArithmetic } from './native-arithmetic-opt.mjs';
import { machineTarget, MachineLoweringUnsupported, machinePolynomial, polynomialIdentity } from './native-machine-domain.mjs';
import { machineStorage } from './native-machine-storage.mjs';
import { thumbConstant, thumbMove, prepareThumbArithmetic, emitThumbArithmetic, emitThumbStackAccess, finishThumbFrame, createRiscvEmitter, prepareRiscvArithmetic, createX86Emitter, prepareX86Arithmetic } from './native-machine-selfhost.mjs';
import { decodeRiscv, decodeThumb, decodeNativeMachine } from './native-machine-verify.mjs';
import { machineAssembly } from './native-machine-control-codegen.mjs';
import { mps2An385, machineMemoryAuthorityHash, machineMemoryAuthorityCovers } from './native-machine-memory.mjs';
import { hashObject } from './snapshot.mjs';
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { availableParallelism, tmpdir } from 'node:os';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';
import { verifyEffectComponents, planEffectWaves, verifyEffectWaves, planEffectComponents, NativeEffectAuthorityError } from './native-effect-schedule.mjs';

// Target extraction from the physical SSA graph. Hardware-specific encoders
// share the same graph, liveness allocator and semantic effect checker.
const defaultTarget="armv7m-thumb";
const unsupported=message=>{throw new MachineLoweringUnsupported(message);};
const sha=bytes=>createHash("sha256").update(bytes).digest("hex");

function physicalOperationGraph(model,steps,{optimize,prepare}){
  let id=0;const order=[],effects=[],env=new Map(),intern=new Map(),seen=new Map();
  const node=(op,fields={})=>{const n={id:++id,op,inputs:[],...fields};order.push(n);return n;};
  model.parameters.forEach(name=>env.set(name,node("var",{name})));
  function value(e){
    if(e.op==="var"){
      const n=env.get(e.name);if(!n)throw new Error("Unknown physical graph binding");return n;
    }
    if(seen.has(e))return seen.get(e);
    const args=(e.args??[]).map(value),constant=e.op==="literal"?BigInt.asUintN(32,BigInt(e.value)):undefined;
    const key=e.op==="literal"?"i:"+constant:e.op+":"+args.map(a=>a.id).join(",");
    let n=intern.get(key);
    if(!n){n=node(e.op,{args,value:constant});prepare(n,optimize);intern.set(key,n);}
    seen.set(e,n);return n;
  }
  const expression=e=>value(optimize?(planNativeArithmetic(e)?.root??e):e);
  for(const s of steps){
    if(s.op==="let")env.set(s.bind,expression(s.value));
    else if(s.op==="load"){
      const pointer=typeof s.address==="number"?[]:[expression(addressExpression(s.address,model.parameters))];
      const n=node("load",{address:s.address,inputs:pointer});effects.push(n);env.set(s.bind,n);
    }else if(s.op==="store"){
      const pointer=typeof s.address==="number"?[]:[expression(addressExpression(s.address,model.parameters))];
      effects.push(node("store",{address:s.address,inputs:[expression(s.value),...pointer]}));
    }
    else throw new Error("Invalid physical operation graph node");
  }
  const result=expression(model.result),needed=new Set(),pending=[result,...effects];
  while(pending.length){const n=pending.pop();if(needed.has(n))continue;needed.add(n);pending.push(...n.inputs);}
  // Filter, rather than reorder, the original dependency-respecting list.
  // Distinct effect occurrences survive even when their addresses coincide.
  return {result,order:order.filter(n=>needed.has(n)),effects};
}
// Only instruction encoding and the address-register convention are target
// dependent. The ordered semantic graph and allocation pass are universal.
function createPhysicalEmitter(target,optimize){
  if(target==="riscv32-ilp32"){
    const emitter=createRiscvEmitter();
    return {...emitter,prepare:prepareRiscvArithmetic,registers:machineTarget(target).registers.filter(r=>r!==31)};
  }
  if(target==="x86_64-sysv"){
    const emitter=createX86Emitter(32);
    return {...emitter,prepare:(n,enabled)=>prepareX86Arithmetic(n,32,enabled),
      registers:machineTarget(target).registers.filter(r=>r!==11),
      arithmetic:(n,inputs,allocation,result)=>emitter.arithmetic(n,inputs,allocation,{immediates:optimize,preferLea:optimize,result}),
      finish:info=>emitter.finish(info,"unsigned")};
  }
  const words=[];let instructions=0,addressBase;
  const emit=(...hs)=>{words.push(...hs);instructions++;};
  const move=(dst,src)=>{if(dst!==src)emit(thumbMove(dst,src));};
  const constant=(r,v)=>{const hs=thumbConstant(r,v);words.push(...hs);instructions+=hs.length===1?1:hs.length/2;};
  function physicalAccess(read,r,address,pointer){
    if(pointer!==undefined){
      emit((read?0xf8d0:0xf8c0)|pointer,r<<12);return;
    }
    const base=Math.floor(address/4096)*4096;
    if(base!==addressBase){constant(12,base);addressBase=base;}
    emit(read?0xf8dc:0xf8cc,(r<<12)|(address-base));
  }
  function arithmetic(n,inputs,allocation,result){
    const {register,dies,available}=allocation,[a,b]=inputs,ra=register(a),rb=b===undefined?undefined:register(b);
    const dst=result&&available(0)?0:dies(a)?ra:b&&dies(b)?rb:allocation.acquire();
    emitThumbArithmetic(n,dst,ra,rb,{emit,move});return dst;
  }
  return {prepare:prepareThumbArithmetic,registers:machineTarget(target).arguments,move,constant,physicalAccess,arithmetic,
    stackAccess:(read,r,offset)=>emitThumbStackAccess(read,r,offset,emit),
    finish(info){
      const frame=finishThumbFrame(words,instructions,info);
      return {...frame,cost:frame.instructions+info.stackReads+info.stackWrites};
    }};
}
function schedulePhysical(model,steps,{optimize,stack,target}){
  const abi=machineTarget(target),emitter=createPhysicalEmitter(target,optimize);
  const {result,order}=physicalOperationGraph(model,steps,{optimize,prepare:emitter.prepare});
  const {constant,move,physicalAccess,stackAccess}=emitter;
  let physicalLoads=0,physicalStores=0;
  const storage=machineStorage(order,result,{registers:emitter.registers,
    arguments:new Map(model.parameters.map((p,i)=>[p,abi.arguments[i]])),wordBytes:4,stackAlignment:abi.stackAlignment,
    stackCapacity:stack?abi.maxStackBytes:0,constant,
    load:(r,offset)=>stackAccess(true,r,offset),store:(r,offset)=>stackAccess(false,r,offset)});
  for(const n of order){
    if(n.op==="var")continue;
    if(n.op==="literal"){storage.literal(n);continue;}
    const allocation=storage.operands(n),{register,dies}=allocation;
    if(n.op==="store"){
      const [v,pointer]=n.inputs;physicalAccess(false,register(v),n.address,pointer===undefined?undefined:register(pointer));
      physicalStores++;allocation.finish();continue;
    }
    if(n.op==="load"){
      const pointer=n.inputs[0],dst=pointer&&dies(pointer)?register(pointer):allocation.acquire();
      physicalAccess(true,dst,n.address,pointer===undefined?undefined:register(pointer));
      physicalLoads++;allocation.finish(dst);continue;
    }
    const inputs=n.inputs.slice(),commutative=n.op==="add"||n.op==="mul";
    if(commutative&&inputs.length===2&&dies(inputs[1])&&(!dies(inputs[0])||register(inputs[1])===abi.resultRegister))inputs.reverse();
    const dst=emitter.arithmetic(n,inputs,allocation,n===result);allocation.finish(dst);
  }
  move(abi.resultRegister,storage.result());
  const info=storage.describe(),frame=emitter.finish(info);
  return {...frame,...info,physicalLoads,physicalStores,
    cost:frame.cost+(target==="armv7m-thumb"?physicalLoads+physicalStores:0)};
}
function physicalTarget(model,memory,target){
  const abi=machineTarget(target);
  if(memory.addressBits>abi.addressWidth)unsupported("physical "+target+" target needs a representable "+abi.addressWidth+"-bit address space");
  if(model.parameters.length>abi.arguments.length)unsupported("physical ABI needs up to "+abi.arguments.length+" register arguments");
  return abi;
}
export function verifyNativePhysicalCode(input,bytes,{memory=mps2An385.memory,target=defaultTarget,placement,includeAccesses=false}={}){
  // A proof describes a private byte snapshot, not a mutable view.
  if(!(bytes instanceof Uint8Array)||!bytes.length||bytes.length>65536)throw new Error("Invalid physical machine byte stream");
  bytes=Buffer.from(bytes);
  const model=compileNativePhysical(input,{memory,placement});
  physicalTarget(model,memory,target);
  const state=symbolicPhysicalState(model),accesses=[],fn={parameters:model.parameters.map(name=>({name}))};
  // Record the real decoded address operands, not emitter annotations.
  const physical=includeAccesses?{...state,
    load(address){const value=state.load(address);accesses.push({op:"load",address});return value;},
    store(address,value){state.store(address,value);accesses.push({op:"store",address});}
  }:state;
  const decoded=target==="armv7m-thumb"?decodeThumb(bytes,fn,{physical}):target==="riscv32-ilp32"?decodeRiscv(bytes,fn,{physical}):decodeNativeMachine(bytes,fn,32,"unsigned",{physical});
  const observation=verifyPhysicalObservation(model,{result:decoded.root,...physical.snapshot()});
  return {...observation,target,codeHash:sha(bytes),bytes:bytes.length,instructions:decoded.instructions,
    ...(includeAccesses?{accesses}:{}),
    stackBytes:decoded.stackBytes,stackReads:decoded.stackReads,stackWrites:decoded.stackWrites,
    abi:(target==="armv7m-thumb"?"AAPCS32":target==="riscv32-ilp32"?"RV32IM ILP32 uint32 arguments/result":"SysV AMD64 uint32 arguments/result")+"; exclusive cells and private frame disjoint from code and externally mutable memory"+(Boolean(model.parameterLimits)?"; index arguments satisfy parameterLimits (exclusive upper bounds)":""),
    ...(Boolean(model.parameterLimits)?{admission:{parameterLimits:model.parameterLimits,addressWidth:32}}:{}),
    scope:"Actual "+target+" bytes, modular word values, final exclusive words and ordered observable instruction trace; assumes declared mappings, appropriate device memory ordering, valid aligned private stack if used, and exclusive ownership."+(model.allocation?" The caller-owned local arena has no observable final contents; its object placement is independently checked.":"")};
}
export function compileNativePhysicalCode(input,{memory=mps2An385.memory,optimize=true,target=defaultTarget,placement}={}){
  const model=compileNativePhysical(input,{memory,placement});
  physicalTarget(model,memory,target);
  const baseline=planNativePhysical(model,{optimize:false}),optimized=optimize?planNativePhysical(model):baseline;
  const candidates=[],rejected=[],seen=new Set();
  // Retain the canonical schedule as a cost baseline. Forwarding a value
  // may increase its register lifetime; compare actual allocations rather
  // than declaring every reduction in source traffic a machine-level win.
  const variants=optimize?[[optimized,true],[optimized,false],[baseline,true],[baseline,false]]:[[baseline,false]];
  for(const [plan,arithmetic] of variants)for(const stack of [false,true]){
    try{
      const candidate=schedulePhysical(model,plan.steps,{optimize:arithmetic,stack,target}),key=sha(candidate.bytes);
      if(seen.has(key))continue;
      seen.add(key);
      const evidence=verifyNativePhysicalCode(model,candidate.bytes,{memory,target});
      candidates.push({...candidate,evidence,plan});
    }catch(error){if(!(error instanceof MachineLoweringUnsupported))throw error;rejected.push(error.message);}
  }
  candidates.sort((a,b)=>a.cost-b.cost||a.bytes.length-b.bytes.length||a.stackBytes-b.stackBytes);
  const selected=candidates[0];if(!selected)unsupported("No physical machine schedule: "+rejected.join("; "));
  const plan=selected.plan;
  const symbol="gs_physical_"+model.name,hex=Buffer.from(selected.bytes).toString("hex"),
    assembly=machineAssembly(target,symbol,selected.bytes);
  return {schema:"gs-code/native-physical-code-v1",target,symbol,hex,assembly,evidence:selected.evidence,
    ...(model.allocation?{allocation:model.allocation}:{}),
    optimization:{forwardedLoads:plan.forwardedLoads,deadStores:plan.deadStores,unusedLoads:plan.unusedLoads,deadValues:plan.deadValues,
      physicalLoads:selected.physicalLoads,physicalStores:selected.physicalStores,peakRegisters:selected.peakRegisters,
      stackBytes:selected.stackBytes,stackReads:selected.stackReads,stackWrites:selected.stackWrites,
      costModel:target==="armv7m-thumb"?"thumb-instructions-plus-memory-traffic-v1":target==="riscv32-ilp32"?"rv32im-weighted-instructions-plus-memory-traffic-v1":"x86-weighted-instructions-plus-memory-traffic-v1",estimatedCost:selected.cost,
      candidates:candidates.map(c=>({bytes:c.bytes.length,instructions:c.instructions,stackBytes:c.stackBytes,stackReads:c.stackReads,stackWrites:c.stackWrites,cost:c.cost})),
      rejected:[...new Set(rejected)]}};
}
// At a concrete board call site, establish the private-stack obligation
// and code residency against the same declared physical memory.
export function checkNativePhysicalPlacement(input,report,{codeBase,stackTop,memory=mps2An385.memory,target=report.target??report.evidence?.target??defaultTarget,placement=report.allocation?.mode}){
  const model=compileNativePhysical(input,{memory,placement}),raw=Buffer.from(report.hex,"hex"),abi=physicalTarget(model,memory,target),
    evidence=verifyNativePhysicalCode(model,raw,{memory,target});
  if(report.evidence?.codeHash!==evidence.codeHash)throw new Error("Physical code hash differs");
  memory.range(codeBase,raw.length,"x",abi.codeAlignment);
  const overlap=(a,n,b,m)=>a<b+m&&b<a+n;
  if(model.cells.some(c=>overlap(c.address,physicalCellExtent(c),codeBase,raw.length)))throw new Error("Physical word aliases executable code");
  const entryOffset=abi.entryStackOffset,accessAlignment=abi.returnAddressBytes||abi.stackAlignment;
  if(!Number.isSafeInteger(stackTop)||stackTop<0||stackTop>2**memory.addressBits||stackTop%abi.stackAlignment!==entryOffset)throw new Error("Invalid physical stack alignment or address");
  if(abi.returnAddressBytes){
    const n=abi.returnAddressBytes;
    if(memory.range(stackTop,n,"r",n).kind!=="ram"||memory.range(stackTop,n,"w",n).kind!=="ram")throw new Error("Physical return address is not RAM");
    if(model.cells.some(c=>overlap(c.address,physicalCellExtent(c),stackTop,n))||overlap(stackTop,n,codeBase,raw.length))
      throw new Error("Physical return address aliases code or declared word");
  }
  if(evidence.stackBytes){
    const bottom=stackTop-evidence.stackBytes;
    if(memory.range(bottom,evidence.stackBytes,"w",accessAlignment).kind!=="ram")throw new Error("Physical stack is not RAM");
    if(evidence.stackReads)memory.range(bottom,evidence.stackBytes,"r",accessAlignment);
    if(overlap(bottom,evidence.stackBytes,codeBase,raw.length)||model.cells.some(c=>overlap(c.address,physicalCellExtent(c),bottom,evidence.stackBytes)))
      throw new Error("Physical stack aliases code or declared word");
  }
  return {target,codeBase,codeBytes:raw.length,stackTop,stackBytes:evidence.stackBytes,semanticHash:model.semanticHash,codeHash:evidence.codeHash,...(model.allocation?{allocation:evidence.allocation}:{})};
}

// --- merged from src/native-physical-proof.mjs (R9) ---
// Translation validation compares the complete symbolic observation:
// returned word, final exclusive RAM, and ordered observable reads/writes.
const variable=name=>({op:"var",name}),literal=value=>({op:"literal",value}),
  operator=name=>(...args)=>({op:name,args});
const algebra={literal,add:operator("add"),sub:operator("sub"),mul:operator("mul"),neg:operator("neg")};
export function physicalSymbols(model){
  const parameters=model.parameters.map(variable),
    initial=new Map(model.cells.filter(c=>c.mode==="exclusive").map(c=>[c.address,variable("m"+c.address)]));
  const readObservable=index=>variable("io"+index);
  return {parameters,initial,readObservable,algebra};
}
export function symbolicPhysicalState(model){
  if(model.parameterLimits)return createIndexedPhysicalProofState(model);
  const s=physicalSymbols(model);return createPhysicalState(model,s.initial,s.readObservable);
}
function symbolicExecution(model,steps){
  const symbols=physicalSymbols(model);
  return executePhysical(model,steps,model.parameterLimits?
    {...symbols,physical:createIndexedPhysicalProofState(model),resolveAddress:address=>address}:symbols);
}
export function verifyPhysicalObservation(model,actual){
  const expected=symbolicExecution(model,model.steps);
  if(model.parameterLimits)return verifyIndexedPhysicalObservation(model,expected,actual);
  const mismatch=reason=>{throw new Error("GS physical refinement differs: "+reason);};
  if(actual.trace.length!==expected.trace.length||actual.trace.some((e,i)=>e.op!==expected.trace[i].op||e.address!==expected.trace[i].address))
    mismatch("ordered observable trace");
  if(actual.state.size!==expected.state.size||[...expected.state.keys()].some(a=>!actual.state.has(a)))mismatch("exclusive word coverage");
  const pairs=[[expected.result,actual.result,"return word"]];
  for(const [a,v] of expected.state)pairs.push([v,actual.state.get(a),"final word "+a]);
  expected.trace.forEach((e,i)=>pairs.push([e.value,actual.trace[i].value,"observable word "+i]));
  const names=[...model.parameters,...expected.state.keys()].map((n,i)=>i<model.parameters.length?n:"m"+n);
  for(let i=0;i<expected.trace.length;i++)if(expected.trace[i].op==="load")names.push("io"+i);
  const fn={parameters:names.map(name=>({name}))};
  const normalized=machinePolynomial(fn,pairs.flatMap(p=>p.slice(0,2))).map(terms=>polynomialIdentity(terms,32));
  for(let i=0;i<pairs.length;i++)if(normalized[i*2]!==normalized[i*2+1])mismatch(pairs[i][2]);
  return {status:"verified",proof:"physical-word-polynomial-and-ordered-effects-v1",semanticHash:model.semanticHash,
    memoryHash:model.memoryHash,exclusiveWords:expected.state.size,observableEffects:expected.trace.length,
    sourceLoads:expected.loads,sourceStores:expected.stores,loads:actual.loads,stores:actual.stores,
    observations:pairs.length};
}
export function verifyPhysicalPlan(model,steps){
  return verifyPhysicalObservation(model,symbolicExecution(model,steps));
}

// --- merged from src/native-physical-opt.mjs (R9) ---
// Memory SSA over canonical word addresses. Fixed cells and bounded
// indexed cells use one effect optimizer; only alias classification varies.
const _optVariable=name=>({op:"var",type:"int",name});
export function planNativePhysical(model,{optimize=true}={}){
  const exclusive=address=>physicalAddressCell(model,address).mode!=="observable",
    scratch=address=>physicalAddressCell(model,address).mode==="scratch",
    relation=(a,b)=>addressRelation(a,b,model.parameterLimits??[]),
    dynamic=model.steps.some(s=>s.address!==undefined&&typeof s.address!=="number");
  if(!optimize)return {steps:model.steps,evidence:verifyPhysicalPlan(model,model.steps),forwardedLoads:0,deadStores:0,unusedLoads:0,deadValues:0};
  const known=new Map(),forward=[];let forwardedLoads=0,deadStores=0,unusedLoads=0,deadValues=0;
  for(const s of model.steps){
    if(s.op==="load"&&exclusive(s.address)){
      const entry=known.get(addressKey(s.address));
      if(entry){forward.push({op:"let",bind:s.bind,value:entry.value});forwardedLoads++;}
      else{forward.push(s);known.set(addressKey(s.address),{address:s.address,value:_optVariable(s.bind)});}
    }else{
      forward.push(s);
      if(s.op==="store"&&exclusive(s.address)){
        if(dynamic){for(const [key,entry] of known)if(relation(entry.address,s.address)!=="disjoint")known.delete(key);}
        else known.delete(addressKey(s.address));
        known.set(addressKey(s.address),{address:s.address,value:s.value});
      }
    }
  }
  // Exit observes every exclusive word. An earlier write is dead only
  // when a retained later write definitely covers it and no needed
  // intervening read can observe that address.
  const covered=new Map(),neededScratch=new Map(),live=physicalDependencies(model.result),kept=[];
  for(let i=forward.length-1;i>=0;i--){
    const s=forward[i];
    if(s.op==="store"){
      if(exclusive(s.address)){
        const key=addressKey(s.address);
        if(scratch(s.address)){
          // A local object's final contents are not observable. A store
          // is live only if a retained future read may see its value.
          if(![...neededScratch.values()].some(a=>relation(a,s.address)!=="disjoint")){deadStores++;continue;}
          neededScratch.delete(key);
        }else{
          if(covered.has(key)){deadStores++;continue;}
          covered.set(key,s.address);
        }
      }
      physicalDependencies(s.value,live);
      addressDependencies(s.address,model.parameters).forEach(p=>live.add(p));
    }else if(s.op==="load"){
      const used=live.delete(s.bind);
      if(exclusive(s.address)){
        if(!used){unusedLoads++;continue;}
        if(scratch(s.address))neededScratch.set(addressKey(s.address),s.address);
        if(dynamic){for(const [key,address] of covered)if(relation(address,s.address)!=="disjoint")covered.delete(key);}
        else covered.delete(addressKey(s.address));
      }
      addressDependencies(s.address,model.parameters).forEach(p=>live.add(p));
    }else if(s.op==="let"){
      if(!live.delete(s.bind)){deadValues++;continue;}
      physicalDependencies(s.value,live);
    }
    kept.push(s);
  }
  const steps=kept.reverse(),evidence=verifyPhysicalPlan(model,steps);
  return {steps,evidence,forwardedLoads,deadStores,unusedLoads,deadValues};
}

// --- merged from src/native-physical-array-proof.mjs (R10) ---
// A functional symbolic word array, without expansion into individual cells.
// Each initial Select is an atom of the same arbitrary input memory. A
// potentially aliasing store contributes a read-over-write conditional;
// congruent branches and proved disjointness remove it. Treating distinct
// atoms as independent is conservative (may miss a proof, never add one).
const _papVar=name=>({op:"var",name});
const _papFail=message=>{throw new Error("GS indexed physical: "+message);};
export function createIndexedPhysicalProofState(model){
  const memory=physicalMemory(model),limits=model.parameterLimits,trace=[],writes=[],atoms=new Map(),keys=new WeakMap();
  const provedAddresses=new Map(model.steps.filter(s=>s.op!=="let").map(s=>[addressKey(s.address),s.address]));
  let loads=0,stores=0;
  function key(value){
    if(!value||typeof value!=="object")_papFail("missing symbolic word");
    if(!keys.has(value))keys.set(value,physicalValueKey(value));
    return keys.get(value);
  }
  function atom(definition){
    const id="physical_"+hashObject(definition);
    if(!atoms.has(id))atoms.set(id,_papVar(id));
    return atoms.get(id);
  }
  function select(address,scratch){
    // Unlike external RAM, scratch has no initial symbolic word. Walk
    // the same write history once for value provenance and initialization.
    let result=scratch?undefined:atom(["initial",addressKey(address)]);
    for(const w of writes){
      const relation=addressRelation(address,w.address,limits);
      if(relation==="same")result=w.value;
      else if(relation==="may-alias"&&result!==undefined){
        const yes=key(w.value),no=key(result);
        if(yes!==no)result=atom(["read-over-write",[addressKey(address),addressKey(w.address)].sort(),yes,no]);
      }
    }
    if(result===undefined)_papFail("scratch read before definite initialization");
    return result;
  }
  function access(op,address,value){
    // A candidate plan cannot supply invented bounds or cell ownership.
    // Recover the canonical source descriptor before reasoning about it.
    const key=addressKey(address);
    if(!provedAddresses.has(key))_papFail("address has no proved source provenance");
    address=provedAddresses.get(key);
    const cell=physicalAddressCell(model,address),mode=op==="load"?"r":"w";
    if(typeof address==="number")memory.access(address,4,mode);
    else{
      const [lo,hi]=addressBounds(address);
      if(cell.kind==="device")_papFail("dynamic device access has no register identity");
      memory.range(lo,hi-lo+4,mode,4);
    }
    if(op==="store"&&memory.regions.find(r=>r.name===cell.region).permissions.includes("x"))_papFail("self-modifying physical access");
    if(op==="load")loads++;else stores++;
    if(cell.mode==="observable"){
      if(op==="load")value=_papVar("io"+trace.length);
      trace.push({op,address,value});return value;
    }
    if(op==="load")return select(address,cell.mode==="scratch");
    // A final Store(Store(M,a,x),a,y) is Store(M,a,y). Intermediate
    // writes to other addresses remain, even if they may alias a. Their
    // computed values already capture reads at their original positions.
    for(let i=writes.length-1;i>=0;i--)if(addressRelation(writes[i].address,address,limits)==="same")writes.splice(i,1);
    const entry={address,value};writes.push(entry);
    // Canonicalize commuting adjacent stores when independence is proved.
    for(let i=writes.length-1;i>0;i--){
      if(addressKey(writes[i-1].address)<=addressKey(entry.address)||
         addressRelation(writes[i-1].address,entry.address,limits)!=="disjoint")break;
      writes[i]=writes[i-1];writes[i-1]=entry;
    }
  }
  return {load:address=>access("load",address),store:(address,value)=>access("store",address,value),
    symbolicAddress:createPhysicalAddressResolver(model),
    snapshot:()=>({state:new Map(),writes:writes.filter(w=>physicalAddressCell(model,w.address).mode==="exclusive"),trace:trace.slice(),loads,stores,symbolicAtoms:atoms.size})};
}
export function verifyIndexedPhysicalObservation(model,expected,actual){
  const mismatch=reason=>{throw new Error("GS physical refinement differs: "+reason);};
  if(!Array.isArray(actual.writes)||actual.writes.length!==expected.writes.length||
      actual.writes.some((w,i)=>addressKey(w.address)!==addressKey(expected.writes[i].address)))mismatch("final symbolic array writes");
  if(actual.trace.length!==expected.trace.length||actual.trace.some((e,i)=>e.op!==expected.trace[i].op||addressKey(e.address)!==addressKey(expected.trace[i].address)))mismatch("ordered observable trace");
  const pairs=[[expected.result,actual.result,"return word"]];
  expected.writes.forEach((w,i)=>pairs.push([w.value,actual.writes[i].value,"final array write "+i]));
  expected.trace.forEach((e,i)=>pairs.push([e.value,actual.trace[i].value,"observable word "+i]));
  for(const [a,b,label] of pairs)if(physicalValueKey(a)!==physicalValueKey(b))mismatch(label);
  return {status:"verified",proof:"bounded-affine-address-and-symbolic-array-refinement-v1",semanticHash:model.semanticHash,memoryHash:model.memoryHash,
    parameterLimits:model.parameterLimits,exclusiveWords:model.cells.filter(c=>c.mode==="exclusive").reduce((n,c)=>n+(c.count??1),0),
    symbolicWrites:expected.writes.length,symbolicAtoms:Math.max(expected.symbolicAtoms,actual.symbolicAtoms),
    observableEffects:expected.trace.length,sourceLoads:expected.loads,sourceStores:expected.stores,loads:actual.loads,stores:actual.stores,
    observations:pairs.length,...(model.allocation?{allocation:model.allocation.evidence}:{} )};
}

// --- Merged from src/native-physical-codegen.mjs (GS-CODE-RETIRE-ROOT-MJS-MASS-CLUSTER-R11) ---
// Hosted native execution of a certified physical batch. The child
// process uses anonymous RAM, never a live device mapping. The kernel
// bytes are exactly those independently decoded by preparePhysicalBatch.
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
  const state=physicalBatchState(batch,initial),dispatch=chooseDispatch(batch,workers,strategy),requested=dispatch.workers,n=batch.invocations.length;
  const dir=mkdtempSync(join(tmpdir(),"gs-native-batch-"));
  try{
    const source=join(dir,"batch.c"),asm=join(dir,"kernel.s"),exe=join(dir,"batch");
    writeFileSync(source,driver(batch,state,dispatch));
    writeFileSync(asm,machineAssembly("x86_64-sysv","gs_batch_kernel",Buffer.from(batch.code.hex,"hex")));
    const begin=process.hrtime.bigint();
    execFileSync("gcc",["-std=c11","-O2","-fopenmp",source,asm,"-o",exe],{timeout:60000,maxBuffer:1024*1024,stdio:["ignore","pipe","pipe"]});
    const buildSeconds=Number(process.hrtime.bigint()-begin)/1e9;
    const output=execFileSync(exe,[],{timeout:60000,maxBuffer:1024*1024+16*(n+state.final.length),encoding:"utf8"}).trim().split("\n"),
      [teamText,timeText]=output.shift().split(" "),team=Number(teamText),kernelSeconds=Number(timeText);
    if(!Number.isSafeInteger(team)||team<1||team>requested||!Number.isFinite(kernelSeconds)||kernelSeconds<0||
      output.length!==n+state.final.length||output.some(v=>!/^\d+$/.test(v)||BigInt(v)>4294967295n))fail("invalid native batch response");
    return {results:output.slice(0,n),state:Object.fromEntries(state.final.map((a,i)=>[a,output[n+i]])),trace:[],
      plan:batch.plan,execution:{backend:"native-x86-openmp",strategy:dispatch.strategy,workers:team,requestedWorkers:requested,buildSeconds,kernelSeconds,
        synchronizationPhases:dispatch.strategy==="serial"?0:dispatch.strategy==="components"?1:dispatch.groups.length,
        estimatedInstructionWork:dispatch.estimatedInstructionWork,...(dispatch.estimatedUnitSlots?{estimatedUnitSlots:dispatch.estimatedUnitSlots}:{}),
        scope:"Anonymous RAM in a child process; one OpenMP team for verified groups or waves; time includes dispatch and synchronization but not compilation."}};
  }finally{rmSync(dir,{recursive:true,force:true});}
}

// --- Merged from src/native-physical-codegen.mjs (GS-CODE-RETIRE-ROOT-MJS-MASS-CLUSTER-R11) ---
// Batch invocations are a serial specification plus a verified execution
// partial order. Concrete index admission specializes the same affine
// addresses used by the machine-byte verifier. No array is enumerated.
const _r11g2_fail=reason=>{throw new Error("GS physical batch: "+reason);};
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
  if(!Array.isArray(calls)||!calls.length)_r11g2_fail("expected nonempty invocations");
  // Capture the byte stream once. Do not verify one caller-supplied
  // accessor value and later execute a different one.
  const hex=(report??compileNativePhysicalCode(model,{memory,target,optimize})).hex;
  if(typeof hex!=="string"||hex.length>131072||! /^(?:[a-fA-F0-9]{2})+$/.test(hex))_r11g2_fail("invalid machine bytes");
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
    if(!c||typeof c!=="object"||Array.isArray(c)||!Object.hasOwn(c,"arguments")||Object.keys(c).some(k=>k!=="arguments"&&k!=="reads"))_r11g2_fail("invalid invocation");
    const args=physicalArguments(model,c.arguments),source=invocationEffects(model,model.steps,args),machine=invocationEffects(model,evidence.accesses,args);
    admit(source.accesses);admit(machine.accesses);
    const suppliedReads=c.reads,reads=suppliedReads===undefined?[]:suppliedReads;
    if(!Array.isArray(reads))_r11g2_fail("invalid observable inputs");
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
  if(!Array.isArray(waves))_r11g2_fail("expected claimed execution waves");
  return preparePhysicalBatch(input,calls,{...options,waves}).plan;
}
// Determine the exact initial word obligations and the sparse output domain
// in original program order. Scratch is private and initialized by source
// operations; its bytes are not returned as externally visible state.
export function physicalBatchState(batch,initial={}){
  const {model,invocations}=batch;
  if(!initial||typeof initial!=="object"||Array.isArray(initial))_r11g2_fail("invalid initial memory");
  const state=new Map();
  for(const [key,value] of Object.entries(initial)){
    const address=Number(key);
    if(!Number.isSafeInteger(address)||String(address)!==key||physicalAddressCell(model,address).mode!=="exclusive")_r11g2_fail("invalid initial memory word");
    state.set(address,physicalWord(value).toString());
  }
  if(!model.parameterLimits)for(const c of model.cells)if(c.mode==="exclusive"&&!state.has(c.address))_r11g2_fail("missing initial physical word "+c.address);
  const final=new Set(state.keys()),machineFinal=new Set(state.keys());
  function checkAccesses(accesses,available,kind){
    const scratch=new Set();let reads=0;
    for(const a of accesses){
      if(a.mode==="observable"){if(a.op==="load")reads++;continue;}
      const initialized=a.mode==="scratch"?scratch:available;
      if(a.op==="load"&&!initialized.has(a.address))
        _r11g2_fail(a.mode==="scratch"?"uninitialized "+kind+" scratch word":"missing initial physical word "+a.address+" ("+kind+")");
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
      _r11g2_fail("observable input count differs");
  }
  if(final.size!==machineFinal.size||[...final].some(a=>!machineFinal.has(a)))_r11g2_fail("machine final memory domain differs");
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

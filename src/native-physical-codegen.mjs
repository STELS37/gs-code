import { createHash } from "node:crypto";
import { compileNativePhysical, executePhysical, createPhysicalState, physicalDependencies } from "./native-physical.mjs";
import { addressExpression, physicalCellExtent, addressKey, addressRelation, addressDependencies, physicalAddressCell } from "./native-physical-address.mjs";
import { planNativeArithmetic } from "./native-arithmetic-opt.mjs";
import { machineTarget, MachineLoweringUnsupported, machinePolynomial, polynomialIdentity } from "./native-machine-domain.mjs";
import { machineStorage } from "./native-machine-storage.mjs";
import { thumbConstant, thumbMove, prepareThumbArithmetic, emitThumbArithmetic, emitThumbStackAccess, finishThumbFrame } from "./native-machine-thumb.mjs";
import { createRiscvEmitter, prepareRiscvArithmetic } from "./native-machine-riscv.mjs";
import { decodeRiscv } from "./native-machine-verify.mjs";
import { machineAssembly } from "./native-machine-control-codegen.mjs";
import { decodeThumb } from "./native-machine-thumb-verify.mjs";
import { decodeNativeMachine } from "./native-machine-verify.mjs";
import { createX86Emitter, prepareX86Arithmetic } from "./native-machine-x86.mjs";
import { mps2An385 } from "./native-machine-memory.mjs";
import {addressBounds, physicalValueKey, createPhysicalAddressResolver} from "./native-physical-address.mjs";
import {physicalMemory} from "./native-physical.mjs";
import {hashObject} from "./snapshot.mjs";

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

// Target extraction from the physical SSA graph. Uses the same Thumb
// instruction selector, liveness allocator and private frame as scalars.
import {createHash} from "node:crypto";
import {compileNativePhysical,physicalMemory} from "./native-physical.mjs";
import {planNativePhysical} from "./native-physical-opt.mjs";
import {verifyPhysicalObservation,symbolicPhysicalState} from "./native-physical-proof.mjs";
import {planNativeArithmetic} from "./native-arithmetic-opt.mjs";
import {machineTarget,MachineLoweringUnsupported} from "./native-machine-domain.mjs";
import {machineStorage} from "./native-machine-storage.mjs";
import {thumbConstant,thumbMove,prepareThumbArithmetic,emitThumbArithmetic,emitThumbStackAccess,finishThumbFrame} from "./native-machine-thumb.mjs";
import {decodeThumb} from "./native-machine-thumb-verify.mjs";
import {mps2An385} from "./native-machine-memory.mjs";
const target="armv7m-thumb",abi=machineTarget(target);
const unsupported=message=>{throw new MachineLoweringUnsupported(message);};
const sha=bytes=>createHash("sha256").update(bytes).digest("hex");

function physicalOperationGraph(model,steps,{optimize}){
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
    if(!n){n=node(e.op,{args,value:constant});prepareThumbArithmetic(n,optimize);intern.set(key,n);}
    seen.set(e,n);return n;
  }
  const expression=e=>value(optimize?(planNativeArithmetic(e)?.root??e):e);
  for(const s of steps){
    if(s.op==="let")env.set(s.bind,expression(s.value));
    else if(s.op==="load"){const n=node("load",{address:s.address});effects.push(n);env.set(s.bind,n);}
    else if(s.op==="store")effects.push(node("store",{address:s.address,inputs:[expression(s.value)]}));
    else throw new Error("Invalid physical operation graph node");
  }
  const result=expression(model.result),needed=new Set(),pending=[result,...effects];
  while(pending.length){const n=pending.pop();if(needed.has(n))continue;needed.add(n);pending.push(...n.inputs);}
  // Filter, rather than reorder, the original dependency-respecting list.
  // Distinct effect occurrences survive even when their addresses coincide.
  return {result,order:order.filter(n=>needed.has(n)),effects};
}
function schedulePhysical(model,steps,{optimize,stack}){
  const {result,order}=physicalOperationGraph(model,steps,{optimize});
  const words=[];let instructions=0,addressBase,physicalLoads=0,physicalStores=0;
  const emit=(...hs)=>{words.push(...hs);instructions++;};
  const move=(dst,src)=>{if(dst!==src)emit(thumbMove(dst,src));};
  const constant=(r,v)=>{const hs=thumbConstant(r,v);words.push(...hs);instructions+=hs.length===1?1:hs.length/2;};
  function physicalAccess(read,r,address){
    // One reserved caller-saved register is a reusable 4 KiB page base.
    // No symbolic pointer arithmetic is hidden in the target emitter.
    const base=Math.floor(address/4096)*4096;
    if(base!==addressBase){constant(12,base);addressBase=base;}
    emit(read?0xf8dc:0xf8cc,(r<<12)|(address-base));
    if(read)physicalLoads++;else physicalStores++;
  }
  const storage=machineStorage(order,result,{registers:abi.arguments,
    arguments:new Map(model.parameters.map((p,i)=>[p,abi.arguments[i]])),wordBytes:4,stackAlignment:abi.stackAlignment,
    stackCapacity:stack?abi.maxStackBytes:0,constant,
    load:(r,offset)=>emitThumbStackAccess(true,r,offset,emit),store:(r,offset)=>emitThumbStackAccess(false,r,offset,emit)});
  for(const n of order){
    if(n.op==="var")continue;
    if(n.op==="literal"){storage.literal(n);continue;}
    const allocation=storage.operands(n),{register,dies,available}=allocation;
    if(n.op==="store"){physicalAccess(false,register(n.inputs[0]),n.address);allocation.finish();continue;}
    if(n.op==="load"){const dst=allocation.acquire();physicalAccess(true,dst,n.address);allocation.finish(dst);continue;}
    const inputs=n.inputs.slice(),commutative=n.op==="add"||n.op==="mul";
    if(commutative&&inputs.length===2&&dies(inputs[1])&&(!dies(inputs[0])||register(inputs[1])===0))inputs.reverse();
    const [a,b]=inputs,ra=register(a),rb=b===undefined?undefined:register(b);
    const dst=n===result&&available(0)?0:dies(a)?ra:b&&dies(b)?rb:allocation.acquire();
    emitThumbArithmetic(n,dst,ra,rb,{emit,move});allocation.finish(dst);
  }
  move(0,storage.result());
  const info=storage.describe(),frame=finishThumbFrame(words,instructions,info);
  return {...frame,...info,physicalLoads,physicalStores,
    cost:frame.instructions+info.stackReads+info.stackWrites+physicalLoads+physicalStores};
}
export function verifyNativePhysicalCode(input,bytes,{memory=mps2An385.memory}={}){
  const model=compileNativePhysical(input,{memory});
  if(memory.addressBits!==32)unsupported("physical Thumb target requires a 32-bit address space");
  if(model.parameters.length>abi.arguments.length)unsupported("physical ARM ABI needs up to four register arguments");
  const physical=symbolicPhysicalState(model);
  const decoded=decodeThumb(bytes,{parameters:model.parameters.map(name=>({name}))},{physical});
  const observation=verifyPhysicalObservation(model,{result:decoded.root,...physical.snapshot()});
  return {...observation,target,codeHash:sha(bytes),bytes:bytes.length,instructions:decoded.instructions,
    stackBytes:decoded.stackBytes,stackReads:decoded.stackReads,stackWrites:decoded.stackWrites,
    abi:"AAPCS32 word arguments/result; exclusive cells and any private stack frame remain disjoint from code and externally mutable memory",
    scope:"Actual Thumb bytes, modular word values, final exclusive words and ordered observable trace; assumes the declared address map, valid aligned private stack if used, and no concurrent modification of exclusive cells."};
}
export function compileNativePhysicalCode(input,{memory=mps2An385.memory,optimize=true}={}){
  const model=compileNativePhysical(input,{memory});
  if(memory.addressBits!==32)unsupported("physical Thumb target requires a 32-bit address space");
  if(model.parameters.length>abi.arguments.length)unsupported("physical ARM ABI needs up to four register arguments");
  const baseline=planNativePhysical(model,{optimize:false}),optimized=optimize?planNativePhysical(model):baseline;
  const candidates=[],rejected=[],seen=new Set();
  // Retain the canonical schedule as a cost baseline. Forwarding a value
  // may increase its register lifetime; compare actual allocations rather
  // than declaring every reduction in source traffic a machine-level win.
  const variants=optimize?[[optimized,true],[optimized,false],[baseline,true],[baseline,false]]:[[baseline,false]];
  for(const [plan,arithmetic] of variants)for(const stack of [false,true]){
    try{
      const candidate=schedulePhysical(model,plan.steps,{optimize:arithmetic,stack}),key=sha(candidate.bytes);
      if(seen.has(key))continue;
      seen.add(key);
      const evidence=verifyNativePhysicalCode(model,candidate.bytes,{memory});
      candidates.push({...candidate,evidence,plan});
    }catch(error){if(!(error instanceof MachineLoweringUnsupported))throw error;rejected.push(error.message);}
  }
  candidates.sort((a,b)=>a.cost-b.cost||a.bytes.length-b.bytes.length||a.stackBytes-b.stackBytes);
  const selected=candidates[0];if(!selected)unsupported("No physical machine schedule: "+rejected.join("; "));
  const plan=selected.plan;
  const symbol="gs_physical_"+model.name,hex=Buffer.from(selected.bytes).toString("hex"),
    assembly=[".syntax unified",".thumb",".cpu cortex-m3",".text",".globl "+symbol,
      ".type "+symbol+", %function",".thumb_func",symbol+":",
      ...Array.from({length:Math.ceil(selected.bytes.length/16)},(_,i)=>"  .byte "+Array.from(selected.bytes.slice(i*16,i*16+16),b=>"0x"+b.toString(16).padStart(2,"0")).join(", ")),
      ".size "+symbol+", .-"+symbol,""].join("\n");
  return {schema:"gs-code/native-physical-code-v1",target,symbol,hex,assembly,evidence:selected.evidence,
    optimization:{forwardedLoads:plan.forwardedLoads,deadStores:plan.deadStores,unusedLoads:plan.unusedLoads,deadValues:plan.deadValues,
      physicalLoads:selected.physicalLoads,physicalStores:selected.physicalStores,peakRegisters:selected.peakRegisters,
      stackBytes:selected.stackBytes,stackReads:selected.stackReads,stackWrites:selected.stackWrites,
      costModel:"thumb-instructions-plus-memory-traffic-v1",estimatedCost:selected.cost,
      candidates:candidates.map(c=>({bytes:c.bytes.length,instructions:c.instructions,stackBytes:c.stackBytes,stackReads:c.stackReads,stackWrites:c.stackWrites,cost:c.cost})),
      rejected:[...new Set(rejected)]}};
}
// At a concrete board call site, establish the private-stack obligation
// and code residency against the same declared physical memory.
export function checkNativePhysicalPlacement(input,report,{codeBase,stackTop,memory=mps2An385.memory}){
  const model=compileNativePhysical(input,{memory}),raw=Buffer.from(report.hex,"hex"),
    evidence=verifyNativePhysicalCode(model,raw,{memory});
  if(report.evidence?.codeHash!==evidence.codeHash)throw new Error("Physical code hash differs");
  memory.range(codeBase,raw.length,"x",2);
  const overlap=(a,n,b,m)=>a<b+m&&b<a+n;
  if(model.cells.some(c=>overlap(c.address,4,codeBase,raw.length)))throw new Error("Physical word aliases executable code");
  if(!Number.isSafeInteger(stackTop)||stackTop<0||stackTop>2**memory.addressBits||stackTop%abi.stackAlignment)throw new Error("Invalid physical stack alignment or address");
  if(evidence.stackBytes){
    const bottom=stackTop-evidence.stackBytes;
    if(memory.range(bottom,evidence.stackBytes,"w",abi.stackAlignment).kind!=="ram")throw new Error("Physical stack is not RAM");
    if(overlap(bottom,evidence.stackBytes,codeBase,raw.length)||model.cells.some(c=>overlap(c.address,4,bottom,evidence.stackBytes)))
      throw new Error("Physical stack aliases code or declared word");
  }
  return {codeBase,codeBytes:raw.length,stackTop,stackBytes:evidence.stackBytes,semanticHash:model.semanticHash,codeHash:evidence.codeHash};
}

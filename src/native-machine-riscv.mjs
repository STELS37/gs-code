import {machineTarget,MachineLoweringUnsupported} from "./native-machine-domain.mjs";
import {machineScheduleCandidates,machineSchedulePressure} from "./native-machine-schedule.mjs";
import {machineStorage} from "./native-machine-storage.mjs";
import {planNativeArithmetic} from "./native-arithmetic-opt.mjs";
// RV32IM little-endian integer lowering. Scalar and physical graphs share
// this emitter, the ordinary expression scheduler and physical storage.
const abi=machineTarget("riscv32-ilp32"),ret=abi.resultRegister,sp=2,zero=0;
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
  const chosen=ordering==="pressure"?machineScheduleCandidates(sourceOrder,result,{registers:abi.registers.length}).at(-1):
    {name:"source",order:sourceOrder,...machineSchedulePressure(sourceOrder,result)};
  const emitter=createRiscvEmitter(),{constant,move,stackAccess}=emitter,order=chosen.order;
  const storage=machineStorage(order,result,{registers:abi.registers,
    arguments:new Map(fn.parameters.map((p,i)=>[p.name,abi.arguments[i]])),preserveRegisters:outputRegister===undefined?[]:[...abi.arguments.slice(0,fn.parameters.length),outputRegister,...reservedRegisters],
    wordBytes:4,stackAlignment:abi.stackAlignment,
    stackCapacity:stack?abi.maxStackBytes:0,constant,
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

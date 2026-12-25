// Thumb/Thumb-2 lowering for ARMv7-M (Cortex-M3).
// Values are words modulo 2^32. The common refinement checker establishes
// their exact signed/unsigned interpretation at the callable boundary.
import {machineTarget} from "./native-machine-domain.mjs";
import {makeMachineGraph} from "./native-machine-riscv.mjs";
import {machineScheduleCandidates,machineSchedulePressure} from "./native-machine-schedule.mjs";
import {machineStorage} from "./native-machine-storage.mjs";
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

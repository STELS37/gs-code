// Thumb/Thumb-2 register-only lowering for ARMv7-M (Cortex-M3).
// Values are words modulo 2^32. The common refinement checker establishes
// their exact signed/unsigned interpretation at the callable boundary.
import {machineTarget,MachineLoweringUnsupported} from "./native-machine-domain.mjs";
import {makeMachineGraph} from "./native-machine-plan.mjs";
import {machineScheduleCandidates,machineSchedulePressure} from "./native-machine-schedule.mjs";
const abi=machineTarget("armv7m-thumb"),low=r=>r<8;
const unsupported=reason=>{throw new MachineLoweringUnsupported(reason);};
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
export function scheduleThumb(fn,root,{immediates=true,preferWide=false,ordering="source"}={}){
  const result=makeMachineGraph(root,32),sourceOrder=[],seen=new Set(),uses=new Map(),locations=new Map(),occupied=new Set();
  const words=[];let instructions=0,peakRegisters=0;
  function reserve(r){occupied.add(r);peakRegisters=Math.max(peakRegisters,occupied.size);}
  function prepare(n){
    if(seen.has(n))return;seen.add(n);n.inputs=n.args;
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
    n.inputs.forEach(prepare);sourceOrder.push(n);
  }
  prepare(result);
  const chosen=ordering==="pressure"?machineScheduleCandidates(sourceOrder,result,{registers:abi.registers.length}).at(-1):
    {name:"source",order:sourceOrder,...machineSchedulePressure(sourceOrder,result)};
  const {order}=chosen;
  const use=n=>uses.set(n,(uses.get(n)??0)+1);
  order.forEach(n=>n.inputs.forEach(use));use(result);
  for(const n of order)if(n.op==="var"){
    const r=abi.arguments[fn.parameters.findIndex(p=>p.name===n.name)];locations.set(n,r);reserve(r);
  }
  function emit(...halfwords){words.push(...halfwords);instructions++;}
  function move(dst,src){if(dst!==src)emit(thumbMove(dst,src));}
  function constant(r,v){
    const hs=thumbConstant(r,v);words.push(...hs);instructions+=hs.length===1?1:hs.length/2;
  }
  function acquire(){
    const r=abi.registers.find(r=>!occupied.has(r));
    if(r===undefined)unsupported("Thumb register pressure exceeds stack-free ABI");
    reserve(r);return r;
  }
  for(const n of order){
    if(n.op==="var")continue;
    if(n.op==="literal"){const r=acquire();constant(r,n.value);locations.set(n,r);continue;}
    const inputs=n.inputs.slice(),consumed=new Map();
    inputs.forEach(a=>consumed.set(a,(consumed.get(a)??0)+1));
    const dies=a=>uses.get(a)===consumed.get(a);
    const commutative=n.op==="add"||n.op==="mul";
    if(commutative&&inputs.length===2&&dies(inputs[1])&&(!dies(inputs[0])||locations.get(inputs[1])===0))inputs.reverse();
    const a=inputs[0],b=inputs[1],ra=locations.get(a),rb=b===undefined?undefined:locations.get(b);
    let dst;
    if(n===result&&(!occupied.has(0)||inputs.some(x=>locations.get(x)===0&&dies(x)))){dst=0;reserve(0);}
    else if(dies(a))dst=ra;
    else if(b&&dies(b))dst=rb;
    else dst=acquire();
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
    }else unsupported("Unknown Thumb arithmetic operation "+n.op);
    for(const [input,count] of consumed){
      const remaining=uses.get(input)-count;uses.set(input,remaining);
      if(!remaining){const r=locations.get(input);locations.delete(input);if(r!==dst)occupied.delete(r);}
    }
    locations.set(n,dst);
  }
  move(0,locations.get(result));emit(0x4770); // BX LR
  return {bytes:thumbHalfwords(words),instructions,cost:instructions,schedule:chosen.name,peakRegisters,abstractPeakRegisters:chosen.peak};
}

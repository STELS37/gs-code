// Native control transfer encodings. The plan contains only exact signed
// input comparisons; argument registers survive every decision.
import {machineTarget} from "./native-machine-targets.mjs";
import {thumbConstant} from "./native-machine-thumb.mjs";
const fail=reason=>{throw new Error("Machine control encoding: "+reason);};
const bytes16=(...words)=>{const b=Buffer.alloc(words.length*2);words.forEach((w,i)=>b.writeUInt16LE(w&65535,i*2));return b;};
const bytes32=(...words)=>{const b=Buffer.alloc(words.length*4);words.forEach((w,i)=>b.writeUInt32LE(w>>>0,i*4));return b;};
function i32(n){const b=Buffer.alloc(4);b.writeInt32LE(n);return b;}
function i64(n){const b=Buffer.alloc(8);b.writeBigInt64LE(n);return b;}
function rex(r,b){return 0x48|(r>=8?4:0)|(b>=8?1:0);}
function riscvConstant(dst,value){
  const v=BigInt.asIntN(32,BigInt(value)),hi=(v+2048n)>>12n,lo=v-(hi<<12n);
  const add=(s,n)=>((Number(n)&4095)<<20)|(s<<15)|(dst<<7)|0x13;
  return hi===0n?bytes32(add(0,lo)):lo===0n?bytes32((Number(hi)&0xfffff)<<12|dst<<7|0x37):
    bytes32((Number(hi)&0xfffff)<<12|dst<<7|0x37,add(dst,lo));
}
function prefix(guard,target){
  const abi=machineTarget(target),a=abi.arguments[guard.left],b=guard.right.kind==="parameter"?abi.arguments[guard.right.index]:undefined,
    k=b===undefined?BigInt(guard.right.value):undefined;
  if(target==="x86_64-sysv"){
    if(k!==undefined&&k>=-2147483648n&&k<=2147483647n){
      const short=k>=-128n&&k<=127n;
      return {bytes:Buffer.concat([Buffer.from([rex(0,a),short?0x83:0x81,0xf8|(a&7)]),
        short?Buffer.from([Number(k)&255]):i32(Number(k))]),instructions:1};
    }
    const r=b??11,cmp=Buffer.from([rex(r,a),0x39,0xc0|((r&7)<<3)|(a&7)]);
    return {bytes:b===undefined?Buffer.concat([Buffer.from([0x49,0xbb]),i64(k),cmp]):cmp,instructions:b===undefined?2:1};
  }
  if(target==="armv7m-thumb"){
    if(k!==undefined&&k>=0n&&k<=255n)return {bytes:bytes16(0x2800|a<<8|Number(k)),instructions:1};
    const r=b??12,cmp=a<8&&r<8?0x4280|r<<3|a:0x4500|((a&8)<<4)|r<<3|(a&7);
    const c=b===undefined?thumbConstant(r,k):[],instructions=c.length?(c.length===1?1:c.length/2):0;
    return {bytes:bytes16(...c,cmp),instructions:instructions+1};
  }
  if(target==="riscv32-ilp32"){
    const r=b??(k===0n?0:31),c=b!==undefined||k===0n?Buffer.alloc(0):riscvConstant(r,k);
    return {bytes:c,instructions:c.length/4,registers:[a,r]};
  }
  fail("unknown target");
}
function thumbBranch(delta,cond){
  if(delta%2||delta<-(1<<20)||delta>=(1<<20))fail("Thumb branch range");
  // T3 conditional B.W has signed S:J2:J1:imm6:imm11:0.
  if(cond!==undefined)return bytes16(0xf000|((delta>>20&1)<<10)|cond<<6|(delta>>12&63),
    0x8000|((delta>>18&1)<<13)|((delta>>19&1)<<11)|(delta>>1&2047));
  // T4 unconditional B.W uses complemented J1/J2.
  const s=delta>>24&1,j1=1^(s^(delta>>23&1)),j2=1^(s^(delta>>22&1));
  return bytes16(0xf000|s<<10|(delta>>12&1023),0x9000|j1<<13|j2<<11|(delta>>1&2047));
}
function rvBranch(a,b,funct,delta){
  if(delta%2||delta< -4096||delta>4094)fail("RISC-V branch range");
  return bytes32(((delta>>12&1)<<31)|((delta>>5&63)<<25)|b<<20|a<<15|funct<<12|((delta>>1&15)<<8)|((delta>>11&1)<<7)|0x63);
}
function rvJump(delta){
  if(delta%2||delta< -1048576||delta>1048574)fail("RISC-V jump range");
  return bytes32(((delta>>20&1)<<31)|((delta>>1&1023)<<21)|((delta>>11&1)<<20)|((delta>>12&255)<<12)|0x6f);
}
// Every edge is forward. Lay out from the end so all destination
// distances are known before choosing a shortest encodable transfer.
// Changing an earlier block cannot affect a previously selected edge.
export function encodeMachineControl(plan,kernels,target,{compact=true}={}){
  const locations=new Map(),parts=[];
  let offset=0,instructions=0,cost=0;
  for(let i=plan.order.length-1;i>=0;i--){
    const n=plan.order[i];
    if(n.kind==="leaf"){
      const k=kernels.get(n);offset-=k.bytes.length;locations.set(n,offset);
      parts.push(k.bytes);instructions+=k.instructions;cost+=k.cost;continue;
    }
    const p=prefix(n.guard,target),next=plan.order[i+1],
      fall=next===n.no?"no":next===n.yes?"yes":undefined,inverted=fall==="yes",
      dest=locations.get(inverted?n.no:n.yes),other=locations.get(n.no);
    let jump=Buffer.alloc(0),branch,counts;
    if(target==="x86_64-sysv"){
      if(!fall){
        const delta=other-offset;
        jump=compact&&delta<=127?Buffer.from([0xeb,delta]):Buffer.concat([Buffer.from([0xe9]),i32(delta)]);
      }
      const cond=(n.guard.op==="lt"?0x8c:0x84)^(inverted?1:0),delta=dest-offset+jump.length;
      branch=compact&&delta<=127?Buffer.from([cond-16,delta]):Buffer.concat([Buffer.from([0x0f,cond]),i32(delta)]);
      counts=fall?1:2;
    }else if(target==="armv7m-thumb"){
      if(!fall){
        const delta=other-offset;
        jump=compact&&delta-2<=2046?bytes16(0xe000|((delta-2)>>1&2047)):thumbBranch(delta);
      }
      const cond=(n.guard.op==="lt"?11:0)^(inverted?1:0),delta=dest-offset+jump.length;
      branch=compact&&delta-2<=254?bytes16(0xd000|cond<<8|((delta-2)>>1&255)):thumbBranch(delta,cond);
      counts=fall?1:2;
    }else{
      const [ra,rb]=p.registers,cond=(n.guard.op==="lt"?4:0)^(inverted?1:0);
      if(!fall)jump=rvJump(other-(offset-4));
      const delta=dest-offset+jump.length+4;
      if(compact&&delta<=4094){
        branch=rvBranch(ra,rb,cond,delta);counts=fall?1:2;
      }else{
        branch=Buffer.concat([rvBranch(ra,rb,cond^1,8),rvJump(delta)]);
        counts=fall?2:3;
      }
    }
    const block=Buffer.concat([p.bytes,branch,jump]);
    offset-=block.length;locations.set(n,offset);parts.push(block);
    instructions+=p.instructions+counts;cost+=p.instructions+counts;
  }
  if(-offset>65536)fail("code exceeds machine verification byte budget");
  const ks=[...kernels.values()],peak=Math.max(...ks.map(k=>k.peakRegisters??0));
  return {bytes:Buffer.concat(parts.reverse()),instructions,cost,peakRegisters:peak,
    abstractPeakRegisters:Math.max(...ks.map(k=>k.abstractPeakRegisters??0)),
    stackBytes:Math.max(...ks.map(k=>k.stackBytes??0)),stackReads:Math.max(...ks.map(k=>k.stackReads??0)),
    stackWrites:Math.max(...ks.map(k=>k.stackWrites??0)),peakSlots:Math.max(...ks.map(k=>k.peakSlots??0)),
    rematerializations:ks.reduce((n,k)=>n+(k.rematerializations??0),0),schedule:"decision-dag"};
}

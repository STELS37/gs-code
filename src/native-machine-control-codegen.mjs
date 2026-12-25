import {thumbConstant,thumbMove} from "./native-machine-selfhost.mjs";
// Native control transfer encodings. The plan contains only exact signed
// input comparisons; argument registers survive every decision.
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
// Residue guards preserve all ABI arguments and compare the exact
// modular-permutation image as unsigned. A low-bit test needs no frame.
function residuePrefix(g,target,arity){
  const abi=machineTarget(target),a=abi.arguments[g.left],p=BigInt(g.right.modulus),r=BigInt(g.right.value),
    c=machineResidueClass(p,r,abi.abiWidth),mask=c.mask;
  if(target==="x86_64-sysv"){
    if(mask!==undefined&&r===0n&&mask<=2147483647n)return {bytes:Buffer.concat([
      Buffer.from([0x48|(a>=8?1:0),0xf7,0xc0|(a&7)]),i32(Number(mask))]),instructions:1,condition:0x84};
    const parts=[Buffer.from([0x48|(a>=8?4:0),0x89,0xc0|((a&7)<<3)])];
    let instructions=1;
    const load=v=>{parts.push(Buffer.from([0x49,0xbb]),i64(BigInt.asIntN(64,v)));instructions++;};
    const ins=(...bs)=>{parts.push(Buffer.from(bs));instructions++;};
    if(mask!==undefined){load(mask);ins(0x4c,0x21,0xd8);}
    else{load(c.offset);ins(0x4c,0x01,0xd8);load(c.inverse);ins(0x49,0x0f,0xaf,0xc3);}
    load(c.limit);ins(0x4c,0x39,0xd8);
    return {bytes:Buffer.concat(parts),instructions,condition:mask!==undefined?0x84:0x86};
  }
  if(target==="armv7m-thumb"){
    if(mask!==undefined&&r===0n&&mask<=255n)return {bytes:bytes16(0xf010|a,0x0f00|Number(mask)),instructions:1,condition:0};
    if(mask!==undefined&&mask<=255n)return {bytes:bytes16(0xf000|a,0x0c00|Number(mask),0xf1bc,0x0f00|Number(r)),
      instructions:2,condition:0};
    const saved=arity>=abi.arguments.length,tmp=saved?0:abi.arguments[arity],words=[...(saved?[0xb403]:[]),thumbMove(12,a)];
    let instructions=saved?2:1;
    const load=v=>{const hs=thumbConstant(tmp,v);words.push(...hs);instructions+=hs.length===1?1:hs.length/2;};
    const ins=(...hs)=>{words.push(...hs);instructions++;};
    if(mask!==undefined){load(mask);ins(0xea0c,0x0c00|tmp);}
    else{load(c.offset);ins(0xeb0c,0x0c00|tmp);load(c.inverse);ins(0xfb0c,0xfc00|tmp);}
    load(c.limit);ins(0x4584|tmp<<3);if(saved)ins(0xbc03);
    return {bytes:bytes16(...words),instructions,condition:mask!==undefined?0:9,
      ...(saved?{stackBytes:8,stackReads:2,stackWrites:2}:{})};
  }
  if(target==="riscv32-ilp32"){
    if(mask!==undefined&&mask<=2047n&&r===0n)return {bytes:bytes32(Number(mask)<<20|a<<15|7<<12|30<<7|0x13),
      instructions:1,registers:[30,0],condition:0};
    const parts=[];let instructions=0;
    const load=v=>{const b=riscvConstant(31,v);parts.push(b);instructions+=b.length/4;};
    const ins=(funct,rs1,f7=0)=>{parts.push(bytes32(f7<<25|31<<20|rs1<<15|funct<<12|30<<7|0x33));instructions++;};
    if(mask!==undefined){load(mask);ins(7,a);}
    else{load(c.offset);ins(0,a);load(c.inverse);ins(0,30,1);}
    load(c.limit);
    return {bytes:Buffer.concat(parts),instructions,registers:mask!==undefined?[30,31]:[31,30],condition:mask!==undefined?0:7};
  }
  fail("unknown residue target");
}
// A computed guard is an ordinary independently verified arithmetic
// kernel, surrounded by an aligned frame preserving the original ABI.
// The compare observes the exact signed result, not wrapped arithmetic.
function arithmeticPrefix(kernel,target){
  const raw=Buffer.from(kernel.bytes),ret=target==="x86_64-sysv"?Buffer.from([0xc3]):
    target==="armv7m-thumb"?bytes16(0x4770):bytes32(0x8067);
  if(!raw.subarray(-ret.length).equals(ret))fail("invalid inline arithmetic return");
  return raw.subarray(0,-ret.length);
}
function computedPrefix(g,target,arity,kernel){
  if(!kernel)fail("missing computed guard kernel");
  if(kernel.outputRegister!==undefined){
    const suffix=target==="x86_64-sysv"?Buffer.from([0x48,0x83,0xf8,0]):
      target==="armv7m-thumb"?bytes16(0xf1bc,0x0f00):Buffer.alloc(0);
    return {bytes:Buffer.concat([arithmeticPrefix(kernel,target),suffix]),instructions:kernel.instructions-1+(suffix.length?1:0),
      cost:kernel.cost-1+(suffix.length?1:0),...(target==="riscv32-ilp32"?{registers:[31,0]}:{})};
  }
  const abi=machineTarget(target),args=abi.arguments.slice(0,arity),raw=Buffer.from(kernel.bytes);
  let before,after,ret,frame,traffic,overhead,registers;
  if(target==="x86_64-sysv"){
    frame=Math.ceil(arity*8/16)*16;traffic=arity;
    const store=(r,i)=>Buffer.from([rex(r,4),0x89,0x44|((r&7)<<3),0x24,i*8]),
      load=(r,i)=>Buffer.from([rex(r,4),0x8b,0x44|((r&7)<<3),0x24,i*8]);
    before=Buffer.concat([Buffer.from([0x48,0x83,0xec,frame]),...args.map(store)]);
    after=Buffer.concat([Buffer.from([0x48,0x83,0xf8,0]),...args.map(load),Buffer.from([0x48,0x8d,0x64,0x24,frame])]);
    ret=Buffer.from([0xc3]);overhead=2*arity+3;
  }else if(target==="armv7m-thumb"){
    frame=16;traffic=4;before=bytes16(0xb40f);after=bytes16(0x2800,0xbc0f);
    ret=bytes16(0x4770);overhead=3;
  }else if(target==="riscv32-ilp32"){
    frame=Math.ceil(arity*4/16)*16;traffic=arity;
    const sp=n=>((n&4095)<<20)|2<<15|2<<7|0x13,
      store=(r,i)=>{const off=i*4;return ((off>>5)<<25)|r<<20|2<<15|2<<12|(off&31)<<7|0x23;},
      load=(r,i)=>(i*4)<<20|2<<15|2<<12|r<<7|0x03;
    before=bytes32(sp(-frame),...args.map(store));
    after=bytes32(g.op==="lt"?0x00052fb3:0x00153f93,...args.map(load),sp(frame));
    ret=bytes32(0x00008067);overhead=2*arity+3;registers=[31,0];
  }else fail("unknown computed guard target");
  if(!raw.subarray(-ret.length).equals(ret))fail("invalid computed guard return");
  return {bytes:Buffer.concat([before,raw.subarray(0,-ret.length),after]),instructions:kernel.instructions-1+overhead,
    cost:kernel.cost-1+overhead+2*traffic,stackBytes:frame+(kernel.stackBytes??0),
    stackReads:traffic+(kernel.stackReads??0),stackWrites:traffic+(kernel.stackWrites??0),registers,...(target==="riscv32-ilp32"?{condition:1}:{})};
}
function prefix(guard,target,arity,guardKernels){
  if(guard.computed)return computedPrefix(guard,target,arity,guardKernels.get(guard.key));
  if(guard.op==="residue")return residuePrefix(guard,target,arity);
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
export function encodeMachineControl(plan,kernels,target,{compact=true,guardKernels=new Map(),observationKernels=[]}={}){
  const locations=new Map(),parts=[],pathCosts=new Map(),shortCosts=new Map();
  let offset=0,instructions=0,cost=0,guardStack=0,guardReads=0,guardWrites=0;
  if(observationKernels.length!==(plan.observations?.length??0))fail("missing shared observations");
  const observations=new Map((plan.observations??[]).map((o,i)=>[o,observationKernels[i]])),
    observationAt=plan.observationAt??new Map([[plan.root,plan.observations??[]]]);
  function prefixBlock(n,block){
    const kernels=(observationAt.get(n)??[]).map(o=>observations.get(o));
    let extra=0;
    for(const k of kernels){instructions+=k.instructions-1;cost+=k.cost-1;extra+=k.cost-1;}
    pathCosts.set(n,pathCosts.get(n)+extra);shortCosts.set(n,shortCosts.get(n)+extra);
    return Buffer.concat([...kernels.map(k=>arithmeticPrefix(k,target)),block]);
  }
  for(let i=plan.order.length-1;i>=0;i--){
    const n=plan.order[i];
    if(n.kind==="leaf"){
      const k=kernels.get(n);pathCosts.set(n,k.cost);shortCosts.set(n,k.cost);
      const block=prefixBlock(n,k.bytes);offset-=block.length;locations.set(n,offset);
      parts.push(block);instructions+=k.instructions;cost+=k.cost;continue;
    }
    const p=prefix(n.guard,target,plan.domain.box.size,guardKernels),next=plan.order[i+1],
      fall=next===n.no?"no":next===n.yes?"yes":undefined,inverted=fall==="yes",
      dest=locations.get(inverted?n.no:n.yes),other=locations.get(n.no);
    guardStack=Math.max(guardStack,p.stackBytes??0);guardReads+=p.stackReads??0;guardWrites+=p.stackWrites??0;
    let jump=Buffer.alloc(0),branch,counts;
    if(target==="x86_64-sysv"){
      if(!fall){
        const delta=other-offset;
        jump=compact&&delta<=127?Buffer.from([0xeb,delta]):Buffer.concat([Buffer.from([0xe9]),i32(delta)]);
      }
      const cond=(p.condition??(n.guard.op==="lt"?0x8c:0x84))^(inverted?1:0),delta=dest-offset+jump.length;
      branch=compact&&delta<=127?Buffer.from([cond-16,delta]):Buffer.concat([Buffer.from([0x0f,cond]),i32(delta)]);
      counts=fall?1:2;
    }else if(target==="armv7m-thumb"){
      if(!fall){
        const delta=other-offset;
        jump=compact&&delta-2<=2046?bytes16(0xe000|((delta-2)>>1&2047)):thumbBranch(delta);
      }
      const cond=(p.condition??(n.guard.op==="lt"?11:0))^(inverted?1:0),delta=dest-offset+jump.length;
      branch=compact&&delta-2<=254?bytes16(0xd000|cond<<8|((delta-2)>>1&255)):thumbBranch(delta,cond);
      counts=fall?1:2;
    }else{
      const [ra,rb]=p.registers,cond=(p.condition??(n.guard.op==="lt"?4:0))^(inverted?1:0);
      if(!fall)jump=rvJump(other-(offset-4));
      const delta=dest-offset+jump.length+4;
      if(compact&&delta<=4094){
        branch=rvBranch(ra,rb,cond,delta);counts=fall?1:2;
      }else{
        branch=Buffer.concat([rvBranch(ra,rb,cond^1,8),rvJump(delta)]);
        counts=fall?2:3;
      }
    }
    const local=(p.cost??p.instructions)+counts;
    pathCosts.set(n,local+Math.max(pathCosts.get(n.yes),pathCosts.get(n.no)));
    shortCosts.set(n,local+Math.min(shortCosts.get(n.yes),shortCosts.get(n.no)));
    const block=prefixBlock(n,Buffer.concat([p.bytes,branch,jump]));
    offset-=block.length;locations.set(n,offset);parts.push(block);
    instructions+=p.instructions+counts;cost+=(p.cost??p.instructions)+counts;
  }
  if(-offset>65536)fail("code exceeds machine verification byte budget");
  const ks=[...kernels.values()],all=[...ks,...guardKernels.values(),...observationKernels],peak=Math.max(...all.map(k=>k.peakRegisters??0));
  return {bytes:Buffer.concat(parts.reverse()),instructions,cost,pathCost:pathCosts.get(plan.root),shortPathCost:shortCosts.get(plan.root),peakRegisters:peak,
    abstractPeakRegisters:Math.max(...all.map(k=>k.abstractPeakRegisters??0)),
    stackBytes:Math.max(guardStack,...ks.map(k=>k.stackBytes??0)),stackReads:guardReads+Math.max(...ks.map(k=>k.stackReads??0)),
    stackWrites:guardWrites+Math.max(...ks.map(k=>k.stackWrites??0)),peakSlots:Math.max(...all.map(k=>k.peakSlots??0)),
    rematerializations:all.reduce((n,k)=>n+(k.rematerializations??0),0),schedule:"decision-dag"};
}

// --- merged from src/native-machine-targets.mjs (R10) ---
// ABI/ISA facts shared by extraction, independent verification, placement
// and agent discovery. No compiler or proof engine dependency.
var _machineTargetsState;
function _getMachineTargetsState(){
  if(!_machineTargetsState){
    const args=Object.freeze([7,6,2,1,8,9]);
    const regs=Object.freeze([0,1,2,6,7,8,9,10,11]);
    const rvArguments=Object.freeze([10,11,12,13,14,15,16,17]);
    const rvRegisters=Object.freeze([...rvArguments,5,6,7,28,29,30,31]);
    const targets=Object.freeze({
      "x86_64-sysv":Object.freeze({id:"x86_64-sysv",arguments:args,registers:regs,
        resultRegister:0,abiWidth:64,addressWidth:64,codeAlignment:1,stackAlignment:16,entryStackOffset:8,returnAddressBytes:8,
        maxStackBytes:0x7ffffff0,abi:"sysv-amd64-signed-i64-arguments/conditional-on-gs-requires"}),
      "armv7m-thumb":Object.freeze({id:"armv7m-thumb",arguments:Object.freeze([0,1,2,3]),registers:Object.freeze([0,1,2,3,12]),
        resultRegister:0,abiWidth:32,addressWidth:32,codeAlignment:2,stackAlignment:8,entryStackOffset:0,returnAddressBytes:0,
        maxStackBytes:4096,abi:"aapcs32-signed-i32-arguments/word-result/conditional-on-gs-requires"}),
      "riscv32-ilp32":Object.freeze({id:"riscv32-ilp32",arguments:rvArguments,registers:rvRegisters,
        resultRegister:10,abiWidth:32,addressWidth:32,codeAlignment:4,stackAlignment:16,entryStackOffset:0,returnAddressBytes:0,
        maxStackBytes:2032,abi:"riscv-rv32im-ilp32-signed-i32-arguments/word-result/conditional-on-gs-requires"})
    });
    _machineTargetsState={args,regs,targets};
  }
  return _machineTargetsState;
}
export const machineArguments=_getMachineTargetsState().args;
export const machineRegisters=_getMachineTargetsState().regs;
export const machineTargets=_getMachineTargetsState().targets;
export function machineTarget(id="x86_64-sysv"){
  const targets=_getMachineTargetsState().targets;
  if(!Object.hasOwn(targets,id))throw new Error("Unknown machine target "+id);
  return targets[id];
}
export function machineAssembly(target,symbol,bytes){
  const arm=target==="armv7m-thumb",rv=target==="riscv32-ilp32";
  return [...(arm?[".syntax unified",".thumb",".cpu cortex-m3"]:rv?['.option norvc','.attribute arch, "rv32im"']:[]),
    ".text",".globl "+symbol,".type "+symbol+(arm?", %function":", @function"),...(arm?[".thumb_func"]:rv?[".balign 4"]:[]),symbol+":",
    ...Array.from({length:Math.ceil(bytes.length/16)},(_,i)=>"  .byte "+Array.from(bytes.slice(i*16,i*16+16),b=>"0x"+b.toString(16).padStart(2,"0")).join(", ")),
    ".size "+symbol+", .-"+symbol,...(arm?[]:['.section .note.GNU-stack,"",@progbits']),""].join("\n");
}

// --- merged from src/native-machine-quotient.mjs (R10) ---
// A proved integer result Q=N/D need not execute division. Split D into
// 2^s * odd, multiply the numerator by the inverse of odd modulo 2^W,
// then shift s bits. The range proof ensures the remaining W-s bits
// encode the exact signed/unsigned Q. This also works when N itself
// overflows the selected machine word.
export function machineScale(scale,width){
  if(typeof scale!=="bigint"||scale<=0n)throw new Error("Invalid exact quotient scale");
  let odd=scale,shift=0;
  while(odd%2n===0n){odd/=2n;shift++;}
  if(shift>=width)throw new Error("Exact quotient exceeds machine word");
  return {odd,shift,bits:width-shift};
}
export function machineQuotientRange([lo,hi],scale){
  const floor=n=>n/scale-(n<0n&&n%scale!==0n?1n:0n);
  return [-floor(-lo),floor(hi)];
}
export function machineInverseOdd(odd,width){
  // Hensel lifting: each Newton step doubles correct low bits.
  let inverse=1n;
  for(let bits=1;bits<width;bits*=2)
    inverse=BigInt.asUintN(width,inverse*(2n-odd*inverse));
  return BigInt.asIntN(width,inverse);
}
// Signed input x belongs to a residue class iff its biased unsigned
// representation y=x+2^(W-1) belongs to the shifted class. For odd d,
// modular multiplication is a permutation: y=r+d*k in the unsigned
// interval exactly when inverse(d)*(y-r) mod 2^W <= floor((2^W-1-r)/d).
// Powers of two instead use the exact low bits.
export function machineResidueClass(modulus,residue,width){
  const size=1n<<BigInt(width),mod=(x,d)=>(x%d+d)%d;
  if(modulus<2n||modulus>=size||residue<0n||residue>=modulus)throw new Error("Invalid machine residue class");
  if((modulus&(modulus-1n))===0n)return {mask:modulus-1n,limit:residue};
  if(modulus%2n===0n)throw new Error("Expected coprime residue factors");
  const bias=size/2n,r=mod(residue+bias,modulus);
  return {offset:BigInt.asIntN(width,bias-r),inverse:machineInverseOdd(modulus,width),limit:(size-1n-r)/modulus};
}
// One common signed image serves every residue of the same odd modulus.
// For y=x+B, the unsigned image of y=r'+p*k is inv(p)*r'+k
// (mod 2^W). The class for r'=0 includes zero, hence bijectivity
// rules out any other interval wrapping through zero. The checked
// endpoint also provides a direct certificate for the chosen class.
export function machineResidueImage(modulus,residue,width){
  const size=1n<<BigInt(width),bias=size/2n;
  if(modulus<3n||modulus>=size||modulus%2n===0n||residue<0n||residue>=modulus)
    throw new Error("Invalid odd machine residue image");
  const coefficient=machineInverseOdd(modulus,width),shifted=(residue+bias)%modulus,
    lo=BigInt.asUintN(width,coefficient*shifted),hi=lo+(size-1n-shifted)/modulus+1n;
  if(BigInt.asUintN(width,coefficient*modulus)!==1n||hi>size)
    throw new Error("Invalid machine residue interval certificate");
  return {coefficient,constant:BigInt.asIntN(width,coefficient*bias+bias),lo:lo-bias,hi:hi-bias};
}
export function quotientArithmeticRoot(root,scale,width){
  const {odd}=machineScale(scale,width),inverse=machineInverseOdd(odd,width);
  return inverse===1n?root:{op:"mul",type:"int",args:[root,{op:"literal",type:"int",value:String(inverse)}]};
}
// Append exact-quotient finalization to a verified arithmetic candidate.
// Its existing ABI epilogue has already restored all private stack space.
export function finishMachineQuotient(candidate,target,width,interpretation,scale){
  if(scale===1n)return candidate;
  const {shift}=machineScale(scale,width),signed=interpretation==="signed",bytes=Buffer.from(candidate.bytes);
  let ret,tail=Buffer.alloc(0),instructions=0;
  if(target==="x86_64-sysv"){
    ret=Buffer.from([0xc3]);
    if(shift){
      tail=Buffer.from([...(width===64?[0x48]:[]),0xc1,signed?0xf8:0xe8,shift]);instructions++;
    }
    if(width===32&&signed){tail=Buffer.concat([tail,Buffer.from([0x48,0x63,0xc0])]);instructions++;}
  }else if(target==="armv7m-thumb"){
    ret=Buffer.from([0x70,0x47]);
    if(shift){tail=Buffer.alloc(2);tail.writeUInt16LE((signed?0x1000:0x0800)|(shift<<6));instructions++;}
  }else if(target==="riscv32-ilp32"){
    ret=Buffer.from([0x67,0x80,0,0]);
    if(shift){tail=Buffer.alloc(4);tail.writeUInt32LE(((signed?0x40000000:0)|(shift<<20)|0x55513)>>>0);instructions++;}
  }else throw new Error("Unknown quotient target");
  if(!bytes.subarray(-ret.length).equals(ret))throw new Error("Invalid arithmetic return");
  return {...candidate,bytes:Buffer.concat([bytes.subarray(0,-ret.length),tail,ret]),
    instructions:candidate.instructions+instructions,cost:candidate.cost+instructions};
}

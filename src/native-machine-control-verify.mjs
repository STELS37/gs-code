// Independently decode branch comparisons and concrete control edges.
// No emitter imports: source semantic graph and actual bytes are the inputs.
import {machineTarget} from "./native-machine-targets.mjs";
const fail=reason=>{throw new Error("Invalid GS machine control: "+reason);};
const signed=(n,bits)=>Number(BigInt.asIntN(bits,BigInt(n)));
function reader(bytes,offset){
  let pc=offset,instructions=0;
  const read=n=>{if(pc+n>bytes.length)fail("truncated block");const b=bytes.subarray(pc,pc+n);pc+=n;return b;};
  return {u8:()=>read(1)[0],u16:()=>read(2).readUInt16LE(0),u32:()=>read(4).readUInt32LE(0),
    i32:()=>read(4).readInt32LE(0),i64:()=>read(8).readBigInt64LE(0),
    peek:()=>bytes[pc],peek16:()=>pc+2<=bytes.length?bytes.readUInt16LE(pc):undefined,
    peek32:()=>pc+4<=bytes.length?bytes.readUInt32LE(pc):undefined,
    count:()=>{instructions++;},get pc(){return pc;},get instructions(){return instructions;}};
}
function x86Compare(r,abi){
  let rex=r.u8(),op=r.u8(),constant;
  if(rex===0x49&&op===0xbb){constant=r.i64();r.count();rex=r.u8();op=r.u8();}
  if(!(rex>=0x48&&rex<=0x4f)||rex&2)fail("x86 comparison width");
  const m=r.u8(),a=(m&7)+(rex&1?8:0),reg=((m>>>3)&7)+(rex&4?8:0);
  if(m>>>6!==3||!abi.arguments.includes(a))fail("comparison input register");
  if(op===0x83||op===0x81){
    if(constant!==undefined||reg!==7)fail("comparison immediate group");
    constant=BigInt(op===0x83?signed(r.u8(),8):r.i32());
  }else if(op===0x39){
    if(reg===11){if(constant===undefined)fail("uninitialized comparison constant");}
    else if(constant!==undefined||!abi.arguments.includes(reg))fail("comparison operand");
  }else fail("x86 comparison instruction");
  r.count();return {a,b:constant===undefined?reg:undefined,constant};
}
function thumbCompare(r,abi){
  let h=r.u16(),constant;
  if((h&0xfbf0)===0xf240){
    const l=r.u16();if(l&0x8000||(l>>8&15)!==12)fail("Thumb scratch register");
    constant=BigInt(((h&15)<<12)|((h>>10&1)<<11)|((l>>12&7)<<8)|(l&255));r.count();
    if((r.peek16()&0xfbf0)===0xf2c0){
      h=r.u16();const m=r.u16();if(m&0x8000||(m>>8&15)!==12)fail("Thumb high constant register");
      constant|=BigInt(((h&15)<<12)|((h>>10&1)<<11)|((m>>12&7)<<8)|(m&255))<<16n;r.count();
    }
    constant=BigInt.asIntN(32,constant);h=r.u16();
  }
  let a,b;
  if((h&0xf800)===0x2800){if(constant!==undefined)fail("unused comparison constant");a=h>>8&7;constant=BigInt(h&255);}
  else if((h&0xffc0)===0x4280){a=h&7;b=h>>3&7;}
  else if((h&0xff00)===0x4500){a=(h&7)|(h>>4&8);b=h>>3&15;if(a<8&&b<8)fail("unpredictable high-register CMP");}
  else fail("Thumb comparison instruction");
  if(!abi.arguments.includes(a))fail("comparison input register");
  if(b!==undefined){
    if(b===12&&constant!==undefined)b=undefined;
    else if(constant!==undefined||!abi.arguments.includes(b))fail("Thumb comparison operand");
  }
  r.count();return {a,b,constant};
}
function rvCompare(r,abi){
  let constant;
  const first=r.peek32();
  if(first!==undefined&&(first&127)===0x37){
    const w=r.u32();if((w>>>7&31)!==31)fail("RV32 constant register");
    constant=BigInt(w&0xfffff000);r.count();
  }
  const next=r.peek32();
  if(next!==undefined&&(next&0x707f)===0x13){
    const w=r.u32(),base=w>>>15&31;
    if((w>>>7&31)!==31||base!==(constant===undefined?0:31))fail("RV32 comparison constant");
    constant=(constant??0n)+BigInt(w>>20);r.count();
  }
  const pc=r.pc,w=r.u32(),a=w>>>15&31,b=w>>>20&31,funct=w>>>12&7,
    delta=signed(((w>>>31)<<12)|((w>>>7&1)<<11)|((w>>>25&63)<<5)|((w>>>8&15)<<1),13);
  if((w&127)!==0x63||![0,1,4,5].includes(funct)||!abi.arguments.includes(a))fail("RV32 conditional transfer");
  if(b===31&&constant!==undefined)constant=BigInt.asIntN(32,constant);
  else if(b===0&&constant===undefined)constant=0n;
  else if(constant!==undefined||!abi.arguments.includes(b))fail("RV32 comparison operand");
  r.count();return {a,b:constant===undefined?b:undefined,constant,funct,pc,delta};
}
function checkGuard(decoded,g,abi){
  if(decoded.a!==abi.arguments[g.left]||
    (g.right.kind==="parameter"?decoded.constant!==undefined||decoded.b!==abi.arguments[g.right.index]:
      decoded.constant!==BigInt(g.right.value)))fail("comparison differs from exact semantic guard");
}
function thumbTransfer(r,cond){
  const pc=r.pc,h=r.u16();
  if(cond===undefined&&(h&0xf800)===0xe000){
    r.count();return pc+4+signed((h&2047)<<1,12);
  }
  if(cond!==undefined&&(h&0xff00)===(0xd000|cond<<8)){
    r.count();return pc+4+signed((h&255)<<1,9);
  }
  const l=r.u16();
  if((h&0xf800)!==0xf000)fail("Thumb branch opcode");
  let delta;
  if(cond===undefined){
    if((l&0xd000)!==0x9000)fail("Thumb unconditional branch");
    const s=h>>10&1,j1=l>>13&1,j2=l>>11&1;
    delta=signed(s<<24|(1^(j1^s))<<23|(1^(j2^s))<<22|(h&1023)<<12|(l&2047)<<1,25);
  }else{
    if((l&0xd000)!==0x8000||(h>>6&15)!==cond)fail("Thumb condition differs");
    delta=signed((h>>10&1)<<20|(l>>11&1)<<19|(l>>13&1)<<18|(h&63)<<12|(l&2047)<<1,21);
  }
  r.count();return r.pc+delta;
}
function rvJump(r){
  const pc=r.pc,w=r.u32();
  if((w&0xfff)!==0x6f)fail("RV32 non-linking jump");
  r.count();return pc+signed((w>>>31)<<20|(w>>>12&255)<<12|(w>>>20&1)<<11|(w>>>21&1023)<<1,21);
}
function decodeDecision(bytes,offset,n,next,target){
  const r=reader(bytes,offset),abi=machineTarget(target),g=n.guard,
    fall=next===n.no?"no":next===n.yes?"yes":undefined,inverted=fall==="yes";
  let decoded,dest,other;
  if(target==="x86_64-sysv"){
    decoded=x86Compare(r,abi);checkGuard(decoded,g,abi);
    const cond=(g.op==="lt"?0x8c:0x84)^(inverted?1:0);
    let op=r.u8(),delta;
    if(op===cond-16)delta=signed(r.u8(),8);
    else{if(op!==0x0f||r.u8()!==cond)fail("x86 condition differs");delta=r.i32();}
    dest=r.pc+delta;r.count();
    if(!fall){
      op=r.u8();if(op===0xeb)delta=signed(r.u8(),8);else{if(op!==0xe9)fail("x86 unconditional transfer");delta=r.i32();}
      other=r.pc+delta;r.count();
    }
  }else if(target==="armv7m-thumb"){
    decoded=thumbCompare(r,abi);checkGuard(decoded,g,abi);
    dest=thumbTransfer(r,(g.op==="lt"?11:0)^(inverted?1:0));
    if(!fall)other=thumbTransfer(r);
  }else if(target==="riscv32-ilp32"){
    decoded=rvCompare(r,abi);checkGuard(decoded,g,abi);
    const cond=(g.op==="lt"?4:0)^(inverted?1:0);
    if(decoded.funct===cond)dest=decoded.pc+decoded.delta;
    else{
      if(decoded.funct!==(cond^1)||decoded.delta!==8)fail("RV32 condition differs");
      dest=rvJump(r);
    }
    if(!fall)other=rvJump(r);
  }else fail("unknown target");
  const end=r.pc;
  return {yes:inverted?end:dest,no:inverted?dest:fall?end:other,end,instructions:r.instructions};
}
export function verifyMachineControl(plan,input,{target,verifyLeaf}){
  const bytes=Buffer.from(input),locations=new Map([[plan.root,0]]),owners=new Map([[0,plan.root]]);
  const abi=machineTarget(target);
  let pc=0,instructions=0,stackBytes=0,stackReads=0,stackWrites=0,maxPathInstructions=0;
  const costs=new Map();
  function assign(n,address,start){
    if(!Number.isSafeInteger(address)||address<start||address>=bytes.length||address%abi.codeAlignment)fail("invalid forward block target");
    if(locations.has(n)&&locations.get(n)!==address||owners.has(address)&&owners.get(address)!==n)fail("inconsistent block identity");
    locations.set(n,address);owners.set(address,n);
  }
  for(let i=0;i<plan.decisions.length;i++){
    const n=plan.decisions[i];
    if(locations.get(n)!==pc)fail("gap, overlap or wrong decision target");
    const d=decodeDecision(bytes,pc,n,plan.order[i+1],target);
    assign(n.yes,d.yes,d.end);assign(n.no,d.no,d.end);
    pc=d.end;instructions+=d.instructions;costs.set(n,d.instructions);
  }
  for(let i=0;i<plan.leaves.length;i++){
    const n=plan.leaves[i],end=i+1===plan.leaves.length?bytes.length:locations.get(plan.leaves[i+1]);
    if(locations.get(n)!==pc||!Number.isSafeInteger(end)||end<=pc||end>bytes.length)fail("invalid leaf boundary");
    const checked=verifyLeaf(n,bytes.subarray(pc,end));pc=end;
    instructions+=checked.instructions;stackBytes=Math.max(stackBytes,checked.stackBytes??0);
    stackReads=Math.max(stackReads,checked.stackReads??0);stackWrites=Math.max(stackWrites,checked.stackWrites??0);
    costs.set(n,checked.instructions);
  }
  if(pc!==bytes.length||locations.size!==plan.order.length)fail("unverified code");
  for(const n of plan.decisions.slice().reverse())costs.set(n,costs.get(n)+Math.max(costs.get(n.yes),costs.get(n.no)));
  maxPathInstructions=costs.get(plan.root);
  return {instructions,stackBytes,stackReads,stackWrites,maxPathInstructions,
    decisions:plan.decisions.length,leaves:plan.leaves.length};
}

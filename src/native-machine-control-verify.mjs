// Independently decode branch comparisons and concrete control edges.
// No emitter imports: source semantic graph and actual bytes are the inputs.
import {machineResidueClass} from "./native-machine-control-codegen.mjs";
import {machineTarget} from "./native-machine-control-codegen.mjs";
const fail=reason=>{throw new Error("Invalid GS machine control: "+reason);};
const signed=(n,bits)=>Number(BigInt.asIntN(bits,BigInt(n)));
function reader(bytes,offset){
  let pc=offset,instructions=0;
  const read=n=>{if(pc+n>bytes.length)fail("truncated block");const b=bytes.subarray(pc,pc+n);pc+=n;return b;};
  return {u8:()=>read(1)[0],u16:()=>read(2).readUInt16LE(0),u32:()=>read(4).readUInt32LE(0),
    i32:()=>read(4).readInt32LE(0),i64:()=>read(8).readBigInt64LE(0),
    peek:()=>bytes[pc],peek16:()=>pc+2<=bytes.length?bytes.readUInt16LE(pc):undefined,
    peek32:()=>pc+4<=bytes.length?bytes.readUInt32LE(pc):undefined,
    remaining:()=>bytes.subarray(pc),skip:n=>{read(n);},count:(n=1)=>{instructions+=n;},get pc(){return pc;},get instructions(){return instructions;}};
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
// Decode the actual residue computation, independently checking its
// source input, constants, scratch registers, comparison and restored
// frame. The arithmetic identity is shared, not the emitter bytes.
function decodeResidue(r,g,abi,target,arity){
  const a=abi.arguments[g.left],p=BigInt(g.right.modulus),v=BigInt(g.right.value),
    c=machineResidueClass(p,v,abi.abiWidth),mask=c.mask;
  function require(ok,reason){if(!ok)fail("residue "+reason);}
  function bytes(...xs){for(const x of xs)require(r.u8()===x,"instruction");r.count();}
  function half(...xs){for(const x of xs)require(r.u16()===x,"instruction");r.count();}
  function word(w){require(r.u32()===(w>>>0),"instruction");r.count();}
  if(target==="x86_64-sysv"){
    if(mask!==undefined&&v===0n&&mask<=2147483647n){
      require(r.u8()===(0x48|(a>=8?1:0))&&r.u8()===0xf7&&r.u8()===(0xc0|(a&7)),"test input");
      require(BigInt(r.i32())===mask,"test mask");r.count();return {condition:0x84};
    }
    bytes(0x48|(a>=8?4:0),0x89,0xc0|((a&7)<<3));
    function load(n){require(r.u8()===0x49&&r.u8()===0xbb,"constant register");require(r.i64()===BigInt.asIntN(64,n),"constant");r.count();}
    if(mask!==undefined){load(mask);bytes(0x4c,0x21,0xd8);}
    else{load(c.offset);bytes(0x4c,0x01,0xd8);load(c.inverse);bytes(0x49,0x0f,0xaf,0xc3);}
    load(c.limit);bytes(0x4c,0x39,0xd8);
    return {condition:mask!==undefined?0x84:0x86};
  }
  if(target==="armv7m-thumb"){
    if(mask!==undefined&&v===0n&&mask<=255n){
      half(0xf010|a,0x0f00|Number(mask));return {condition:0};
    }
    if(mask!==undefined&&mask<=255n){
      half(0xf000|a,0x0c00|Number(mask));half(0xf1bc,0x0f00|Number(v));return {condition:0};
    }
    const saved=arity>=abi.arguments.length,tmp=saved?0:abi.arguments[arity];
    if(saved)half(0xb403);
    // MOV r12, original ABI argument.
    const move=r.u16();
    require((move&0xff00)===0x4600&&((move&7)|(move>>4&8))===12&&(move>>3&15)===a,"input move");r.count();
    function load(n){
      let h=r.u16(),value;
      if((h&0xff00)===(0x2000|tmp<<8))value=BigInt(h&255);
      else{
        require((h&0xfbf0)===0xf240,"MOVW");
        const l=r.u16();require((l&0x8f00)===(tmp<<8),"constant register");
        value=BigInt(((h&15)<<12)|((h>>10&1)<<11)|((l>>12&7)<<8)|(l&255));
        if((r.peek16()&0xfbf0)===0xf2c0){
          r.count();h=r.u16();const l=r.u16();require((l&0x8f00)===(tmp<<8),"MOVT register");
          value|=BigInt(((h&15)<<12)|((h>>10&1)<<11)|((l>>12&7)<<8)|(l&255))<<16n;
        }
      }
      require(value===BigInt.asUintN(32,n),"constant");r.count();
    }
    if(mask!==undefined){load(mask);half(0xea0c,0x0c00|tmp);}
    else{load(c.offset);half(0xeb0c,0x0c00|tmp);load(c.inverse);half(0xfb0c,0xfc00|tmp);}
    load(c.limit);half(0x4584|tmp<<3);if(saved)half(0xbc03);
    return {condition:mask!==undefined?0:9,...(saved?{stackBytes:8,stackReads:2,stackWrites:2}:{})};
  }
  if(target==="riscv32-ilp32"){
    let registers,condition;
    if(mask!==undefined&&mask<=2047n&&v===0n){
      word(Number(mask)<<20|a<<15|7<<12|30<<7|0x13);registers=[30,0];condition=0;
    }else{
      function load(n){
        let value=0n,base=0,first=r.peek32();
        if(first!==undefined&&(first&127)===0x37){
          const w=r.u32();require((w>>>7&31)===31,"LUI register");r.count();value=BigInt(w&0xfffff000);base=31;
        }
        const w=r.peek32();
        if(w!==undefined&&(w&0x707f)===0x13){
          require((w>>>7&31)===31&&(w>>>15&31)===base,"ADDI register");r.u32();r.count();value+=BigInt(w>>20);base=31;
        }
        require(base===31&&BigInt.asUintN(32,value)===BigInt.asUintN(32,n),"constant");
      }
      function arithmetic(funct,rs1,f7=0){word(f7<<25|31<<20|rs1<<15|funct<<12|30<<7|0x33);}
      if(mask!==undefined){load(mask);arithmetic(7,a);registers=[30,31];condition=0;}
      else{load(c.offset);arithmetic(0,a);load(c.inverse);arithmetic(0,30,1);registers=[31,30];condition=7;}
      load(c.limit);
    }
    const pc=r.pc,w=r.u32(),ra=w>>>15&31,rb=w>>>20&31,funct=w>>>12&7,
      delta=signed(((w>>>31)<<12)|((w>>>7&1)<<11)|((w>>>25&63)<<5)|((w>>>8&15)<<1),13);
    require((w&127)===0x63&&ra===registers[0]&&rb===registers[1],"branch operands");
    r.count();return {condition,funct,pc,delta};
  }
  fail("unknown residue target");
}
// Verify an inline arithmetic decision by the ordinary arithmetic
// decoder at its actual instruction boundary. The surrounding frame is
// decoded separately and must preserve every incoming argument.
function decodeComputed(r,g,abi,target,arity,verifyGuard){
  const framed=target==="x86_64-sysv"?r.peek()===0x48&&r.remaining()[1]===0x83&&r.remaining()[2]===0xec:
    target==="armv7m-thumb"?r.peek16()===0xb40f:(r.peek32()&0xfffff)===0x10113;
  if(!framed){
    const register=target==="x86_64-sysv"?0:target==="armv7m-thumb"?12:31,
      checked=verifyGuard(g,r.remaining(),register);
    if(checked.stackBytes||!Number.isSafeInteger(checked.consumed)||checked.consumed<=0)fail("preserved guard prefix");
    r.skip(checked.consumed);r.count(checked.instructions);
    if(target==="x86_64-sysv"){
      if(r.u8()!==0x48||r.u8()!==0x83||r.u8()!==0xf8||r.u8()!==0)fail("preserved x86 guard comparison");
      r.count();return {};
    }
    if(target==="armv7m-thumb"){
      if(r.u16()!==0xf1bc||r.u16()!==0x0f00)fail("preserved Thumb guard comparison");
      r.count();return {};
    }
    const pc=r.pc,w=r.u32(),ra=w>>>15&31,rb=w>>>20&31,funct=w>>>12&7,
      delta=signed(((w>>>31)<<12)|((w>>>7&1)<<11)|((w>>>25&63)<<5)|((w>>>8&15)<<1),13);
    if((w&127)!==0x63||ra!==31||rb!==0)fail("preserved RV32 guard operands");
    r.count();return {funct,pc,delta};
  }
  const args=abi.arguments.slice(0,arity);
  let frame,traffic,checked;
  function require(ok,reason){if(!ok)fail("computed guard "+reason);}
  function bytes(...xs){for(const x of xs)require(r.u8()===x,"instruction");r.count();}
  function half(x){require(r.u16()===x,"instruction");r.count();}
  function word(w){require(r.u32()===(w>>>0),"instruction");r.count();}
  function arithmetic(){
    require(typeof verifyGuard==="function","verifier");
    checked=verifyGuard(g,r.remaining());
    require(Number.isSafeInteger(checked.consumed)&&checked.consumed>=0,"arithmetic boundary");
    r.skip(checked.consumed);r.count(checked.instructions);
  }
  function storage(){
    const stackBytes=frame+(checked.stackBytes??0);
    require(stackBytes<=abi.maxStackBytes,"frame extent");
    return {stackBytes,stackReads:traffic+(checked.stackReads??0),stackWrites:traffic+(checked.stackWrites??0)};
  }
  if(target==="x86_64-sysv"){
    frame=Math.ceil(arity*8/16)*16;traffic=arity;
    bytes(0x48,0x83,0xec,frame);
    function access(load,reg,i){
      const rex=r.u8(),op=r.u8(),m=r.u8(),sib=r.u8(),off=r.u8();
      require(rex===(0x48|(reg>=8?4:0))&&op===(load?0x8b:0x89)&&
        m===(0x44|((reg&7)<<3))&&sib===0x24&&off===i*8,"argument frame");
      r.count();
    }
    args.forEach((a,i)=>access(false,a,i));arithmetic();bytes(0x48,0x83,0xf8,0);
    args.forEach((a,i)=>access(true,a,i));bytes(0x48,0x8d,0x64,0x24,frame);
    return storage();
  }
  if(target==="armv7m-thumb"){
    frame=16;traffic=4;
    half(0xb40f);arithmetic();half(0x2800);half(0xbc0f);
    return storage();
  }
  if(target==="riscv32-ilp32"){
    frame=Math.ceil(arity*4/16)*16;traffic=arity;
    function adjust(amount){
      const w=r.u32();require((w&0xfffff)===0x10113&&(w>>20)===amount,"stack adjustment");r.count();
    }
    function access(load,reg,i){
      const w=r.u32(),rs1=w>>>15&31,funct=w>>>12&7,rd=w>>>7&31,rs2=w>>>20&31;
      require(rs1===2&&funct===2,"argument frame base");
      if(load)require((w&127)===3&&rd===reg&&(w>>20)===i*4,"argument restore");
      else require((w&127)===0x23&&rs2===reg&&signed((w>>>25<<5)|rd,12)===i*4,"argument save");
      r.count();
    }
    adjust(-frame);args.forEach((a,i)=>access(false,a,i));arithmetic();
    // SLT t6,a0,x0 (strict sign) or SLTIU t6,a0,1 (zero).
    word(g.op==="lt"?0x00052fb3:0x00153f93);
    args.forEach((a,i)=>access(true,a,i));adjust(frame);
    const pc=r.pc,w=r.u32(),ra=w>>>15&31,rb=w>>>20&31,funct=w>>>12&7,
      delta=signed(((w>>>31)<<12)|((w>>>7&1)<<11)|((w>>>25&63)<<5)|((w>>>8&15)<<1),13);
    require((w&127)===0x63&&ra===31&&rb===0,"branch operands");r.count();
    return {...storage(),condition:1,funct,pc,delta};
  }
  fail("unknown computed guard target");
}
function decodeDecision(bytes,offset,n,next,target,arity,verifyGuard){
  const r=reader(bytes,offset),abi=machineTarget(target),g=n.guard,
    fall=next===n.no?"no":next===n.yes?"yes":undefined,inverted=fall==="yes";
  let decoded,dest,other,residue=g.op==="residue";
  if(target==="x86_64-sysv"){
    decoded=g.computed?decodeComputed(r,g,abi,target,arity,verifyGuard):residue?decodeResidue(r,g,abi,target,arity):x86Compare(r,abi);if(!residue&&!g.computed)checkGuard(decoded,g,abi);
    const cond=(decoded.condition??(g.op==="lt"?0x8c:0x84))^(inverted?1:0);
    let op=r.u8(),delta;
    if(op===cond-16)delta=signed(r.u8(),8);
    else{if(op!==0x0f||r.u8()!==cond)fail("x86 condition differs");delta=r.i32();}
    dest=r.pc+delta;r.count();
    if(!fall){
      op=r.u8();if(op===0xeb)delta=signed(r.u8(),8);else{if(op!==0xe9)fail("x86 unconditional transfer");delta=r.i32();}
      other=r.pc+delta;r.count();
    }
  }else if(target==="armv7m-thumb"){
    decoded=g.computed?decodeComputed(r,g,abi,target,arity,verifyGuard):residue?decodeResidue(r,g,abi,target,arity):thumbCompare(r,abi);if(!residue&&!g.computed)checkGuard(decoded,g,abi);
    dest=thumbTransfer(r,(decoded.condition??(g.op==="lt"?11:0))^(inverted?1:0));
    if(!fall)other=thumbTransfer(r);
  }else if(target==="riscv32-ilp32"){
    decoded=g.computed?decodeComputed(r,g,abi,target,arity,verifyGuard):residue?decodeResidue(r,g,abi,target,arity):rvCompare(r,abi);if(!residue&&!g.computed)checkGuard(decoded,g,abi);
    const cond=(decoded.condition??(g.op==="lt"?4:0))^(inverted?1:0);
    if(decoded.funct===cond)dest=decoded.pc+decoded.delta;
    else{
      if(decoded.funct!==(cond^1)||decoded.delta!==8)fail("RV32 condition differs");
      dest=rvJump(r);
    }
    if(!fall)other=rvJump(r);
  }else fail("unknown target");
  const end=r.pc;
  return {yes:inverted?end:dest,no:inverted?dest:fall?end:other,end,instructions:r.instructions,stackBytes:decoded.stackBytes??0,stackReads:decoded.stackReads??0,stackWrites:decoded.stackWrites??0};
}
export function verifyMachineControl(plan,input,{target,verifyLeaf,verifyGuard,verifyObservation}){
  const bytes=Buffer.from(input);
  const locations=new Map([[plan.root,0]]),owners=new Map([[0,plan.root]]);
  const abi=machineTarget(target),observations=plan.observations??[],observationAt=plan.observationAt??new Map([[plan.root,observations]]),
    arity=plan.domain.box.size-observations.length,availableAt=new Map([[plan.root,new Set()]]),published=new Set();
  let pc=0,instructions=0,stackBytes=0,stackReads=0,stackWrites=0,maxPathInstructions=0,prefixInstructions=0,deferredObservations=0;
  // Independently derive definite initialization from verified edges.
  // A join retains only values initialized on every incoming path.
  // Do not trust the optimizer's dominator/liveness calculation.
  function propagate(n,live){
    const before=availableAt.get(n);
    if(before){for(const name of before)if(!live.has(name))before.delete(name);}
    else availableAt.set(n,new Set(live));
  }
  function prefix(n){
    const incoming=availableAt.get(n);
    if(!incoming)fail("unreachable observation block");
    const live=new Set(incoming);let count=0;
    for(const o of observationAt.get(n)??[]){
      if(!observations.includes(o)||published.has(o.name)||live.has(o.name))fail("duplicate observation publication");
      const checked=verifyObservation(o,bytes.subarray(pc));
      if(checked.stackBytes||!Number.isSafeInteger(checked.consumed)||checked.consumed<=0)fail("shared observation prefix");
      pc+=checked.consumed;count+=checked.instructions;published.add(o.name);live.add(o.name);
      if(n!==plan.root)deferredObservations++;
    }
    prefixInstructions+=count;instructions+=count;return {count,live};
  }
  let observedLeaves=0,leafObservationUses=0;const usedObservations=new Set();
  const costs=new Map(),reads=new Map(),writes=new Map();
  function assign(n,address,start){
    if(!Number.isSafeInteger(address)||address<start||address>=bytes.length||address%abi.codeAlignment)fail("invalid forward block target");
    if(locations.has(n)&&locations.get(n)!==address||owners.has(address)&&owners.get(address)!==n)fail("inconsistent block identity");
    locations.set(n,address);owners.set(address,n);
  }
  for(let i=0;i<plan.decisions.length;i++){
    const n=plan.decisions[i];
    if(locations.get(n)!==pc)fail("gap, overlap or wrong decision target");
    const {count,live}=prefix(n),g=n.guard;
    if(!g.computed)for(const i of [g.left,g.right.kind==="parameter"?g.right.index:-1]){
      if(i>=arity&&(!observations[i-arity]||!live.has(observations[i-arity].name)))fail("unpublished decision observation");
    }
    const d=decodeDecision(bytes,pc,n,plan.order[i+1],target,plan.domain.box.size,
      (g,raw,register)=>verifyGuard(g,raw,register,n,live));
    assign(n.yes,d.yes,d.end);assign(n.no,d.no,d.end);
    propagate(n.yes,live);propagate(n.no,live);
    pc=d.end;instructions+=d.instructions;costs.set(n,count+d.instructions);
    stackBytes=Math.max(stackBytes,d.stackBytes);reads.set(n,d.stackReads);writes.set(n,d.stackWrites);
  }
  for(let i=0;i<plan.leaves.length;i++){
    const n=plan.leaves[i],end=i+1===plan.leaves.length?bytes.length:locations.get(plan.leaves[i+1]);
    if(locations.get(n)!==pc||!Number.isSafeInteger(end)||end<=pc||end>bytes.length)fail("invalid leaf boundary");
    const {count,live}=prefix(n);
    if(pc>=end)fail("observation crosses leaf boundary");
    const checked=verifyLeaf(n,bytes.subarray(pc,end),live);pc=end;
    instructions+=checked.instructions;stackBytes=Math.max(stackBytes,checked.stackBytes??0);
    stackReads=Math.max(stackReads,checked.stackReads??0);stackWrites=Math.max(stackWrites,checked.stackWrites??0);
    costs.set(n,count+checked.instructions);reads.set(n,checked.stackReads??0);writes.set(n,checked.stackWrites??0);
    if(checked.observationUses){observedLeaves++;leafObservationUses+=checked.observationUses;for(const name of checked.observationNames)usedObservations.add(name);}
  }
  if(pc!==bytes.length||locations.size!==plan.order.length||published.size!==observations.length)fail("unverified code or observation");
  for(const n of plan.decisions.slice().reverse())for(const map of [costs,reads,writes])map.set(n,map.get(n)+Math.max(map.get(n.yes),map.get(n.no)));
  stackReads=reads.get(plan.root);stackWrites=writes.get(plan.root);
  maxPathInstructions=costs.get(plan.root);
  return {instructions,stackBytes,stackReads,stackWrites,maxPathInstructions,
    decisions:plan.decisions.length,leaves:plan.leaves.length,
    ...(plan.observations?.length?{sharedObservations:plan.observations.length,observationInstructions:prefixInstructions,
      reusedGuardComputations:plan.observations.reduce((n,o)=>n+Math.max(0,o.uses-1),0),
      guardObservations:plan.observations.filter(o=>!o.leafOnly).length,
      arithmeticObservations:plan.observations.filter(o=>o.leafOnly).length,observedLeaves,leafObservationUses,deferredObservations,
      unusedArithmeticObservations:plan.observations.filter(o=>o.leafOnly&&!usedObservations.has(o.name)).length}:{})};
}

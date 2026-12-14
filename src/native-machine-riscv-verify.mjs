// Independent RV32IM decoder. Decodes actual little-endian 32-bit
// instructions, not the emitter's graph, choices or instruction log.
import {machineTarget} from "./native-machine-targets.mjs";
import {createMachineStackState} from "./native-machine-memory.mjs";
const abi=machineTarget("riscv32-ilp32"),allowed=new Set(abi.registers);
const lit=value=>({op:"literal",value:BigInt.asUintN(32,BigInt(value))});
function op(name,...args){
  if(args.every(a=>a.op==="literal")){
    const [a,b]=args.map(v=>v.value);
    return lit(name==="add"?a+b:name==="sub"?a-b:a*b);
  }
  return {op:name,args};
}
const fail=reason=>{throw new Error("Invalid GS RV32IM machine code: "+reason);};
export function decodeRiscv(bytes,fn,{physical,guardPrefix=false,observationRegister,reservedRegisters=[],uninitializedRegisters=[]}={}){
  if(!(bytes instanceof Uint8Array)||!bytes.length||bytes.length%4||bytes.length>65536)fail("byte stream");
  const data=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
  let instructions=0;
  const stack=createMachineStackState({wordBytes:4,alignment:abi.stackAlignment,maxBytes:abi.maxStackBytes,reject:fail});
  const regs=new Map([[0,lit(0)],...fn.parameters.map((p,i)=>[abi.arguments[i],{op:"var",name:p.name}])]);
  const get=r=>{if(r!==0&&!allowed.has(r)||!regs.has(r))fail("uninitialized or nonvolatile register");return regs.get(r);};
  for(const r of uninitializedRegisters)regs.delete(r);
  const protectedRegisters=new Set(observationRegister===undefined?[]:[...abi.arguments.slice(0,fn.parameters.length),observationRegister,...reservedRegisters]);
  const set=(r,v)=>{if(!allowed.has(r)||protectedRegisters.has(r))fail("nonvolatile, zero or preserved register write");regs.set(r,v);};
  for(let pc=0;pc<bytes.length;pc+=4){
    const word=data.getUint32(pc,true),opcode=word&127,rd=(word>>>7)&31,funct3=(word>>>12)&7,
      rs1=(word>>>15)&31,rs2=(word>>>20)&31,funct7=word>>>25,imm=word>>20;
    if(observationRegister!==undefined&&opcode===0x13&&funct3===0&&imm===0&&rd===observationRegister){
      if(physical||abi.arguments.slice(0,fn.parameters.length).includes(observationRegister))fail("observation representation");
      return {root:get(rs1),instructions:instructions+1,consumed:pc+4,...stack.finish()};
    }
    if(guardPrefix&&(word===0x00052fb3||word===0x00153f93)){
      if(physical)fail("physical computed guard");
      return {root:get(abi.resultRegister),instructions,consumed:pc,...stack.finish()};
    }
    instructions++;
    if(word===0x00008067){
      if(guardPrefix||observationRegister!==undefined||pc+4!==bytes.length)fail("trailing bytes after return");
      return {root:get(abi.resultRegister),instructions,...stack.finish()};
    }
    if(opcode===0x13&&funct3===0&&rd===2&&rs1===2){
      if(imm<0)stack.allocate(-imm);else if(imm>0)stack.release(imm);else fail("zero stack adjustment");
      continue;
    }
    stack.beginBody();
    if(opcode===0x37){set(rd,lit(word&0xfffff000));continue;}
    if(opcode===0x13&&funct3===0){set(rd,op("add",get(rs1),lit(imm)));continue;}
    if(opcode===0x13&&funct3===1&&funct7===0){set(rd,op("mul",get(rs1),lit(1n<<BigInt(rs2))));continue;}
    if(opcode===0x33&&funct3===0&&[0,1,32].includes(funct7)){
      set(rd,op(funct7===0?"add":funct7===1?"mul":"sub",get(rs1),get(rs2)));continue;
    }
    if((opcode===0x03||opcode===0x23)&&funct3===2){
      const read=opcode===0x03,r=read?rd:rs2,offset=read?imm:(((word>>>25)<<5|rd)<<20)>>20;
      if(rs1===2){
        if(read)set(r,stack.read(offset));else stack.write(offset,get(r));
      }else{
        if(!physical)fail("memory outside private stack");
        const root=op("add",get(rs1),lit(offset));
        let address;
        if(physical.symbolicAddress)address=physical.symbolicAddress(root);
        else{
          if(root.op!=="literal")fail("physical address is not a verified constant");
          address=Number(root.value);
        }
        if(read)set(r,physical.load(address));else physical.store(address,get(r));
      }
      continue;
    }
    fail("unsupported instruction "+word.toString(16));
  }
  fail("missing return");
}

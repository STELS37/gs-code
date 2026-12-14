// Independent ARMv7-M decoder. Reconstruct register and private stack
// values from actual little-endian halfwords. A verified frame is aligned,
// initialized before use, and fully released at the sole terminal BX LR.
import {machineTarget} from "./native-machine-domain.mjs";
import {createMachineStackState} from "./native-machine-memory.mjs";
const abi=machineTarget("armv7m-thumb"),allowed=new Set(abi.registers);
const lit=value=>({op:"literal",value:BigInt(value)}),op=(name,...args)=>({op:name,args});
const fail=reason=>{throw new Error("Invalid GS Thumb machine code: "+reason);};
export function decodeThumb(bytes,fn,{physical,guardPrefix=false,observationRegister,reservedRegisters=[],uninitializedRegisters=[]}={}){
  if(!(bytes instanceof Uint8Array)||!bytes.length||bytes.length%2||bytes.length>65536)fail("byte stream");
  const data=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
  let i=0,instructions=0;
  const stack=createMachineStackState({wordBytes:4,alignment:abi.stackAlignment,maxBytes:abi.maxStackBytes,reject:fail});
  const regs=new Map(fn.parameters.map((p,k)=>[abi.arguments[k],{op:"var",name:p.name}]));
  const read=()=>{if(i>=bytes.length)fail("truncated instruction");const h=data.getUint16(i,true);i+=2;return h;};
  const get=r=>{if(!allowed.has(r)||!regs.has(r))fail("uninitialized or nonvolatile register");return regs.get(r);};
  for(const r of uninitializedRegisters)regs.delete(r);
  const protectedRegisters=new Set(observationRegister===undefined?[]:[...abi.arguments.slice(0,fn.parameters.length),observationRegister,...reservedRegisters]);
  const set=(r,v)=>{if(!allowed.has(r)||protectedRegisters.has(r))fail("nonvolatile or preserved register write");regs.set(r,v);};
  function access(isRead,r,offset){
    if(isRead)set(r,stack.read(offset));
    else stack.write(offset,get(r));
  }
  while(i<bytes.length){
    if(observationRegister!==undefined){
      const h=data.getUint16(i,true);
      if((h&0xff00)===0x4600&&((h&7)|(h>>4&8))===observationRegister){
        if(physical||abi.arguments.slice(0,fn.parameters.length).includes(observationRegister))fail("observation representation");
        return {root:get(h>>3&15),instructions:instructions+1,consumed:i+2,...stack.finish()};
      }
    }
    if(guardPrefix&&data.getUint16(i,true)===0x2800){
      if(physical)fail("physical computed guard");
      return {root:get(0),instructions,consumed:i,...stack.finish()};
    }

    const h=read();instructions++;
    if((h&0xff80)===0xb080){stack.allocate((h&127)*4);continue;}
    if((h&0xff80)===0xb000){stack.release((h&127)*4);continue;}
    if(h===0x4770){
      if(guardPrefix||observationRegister!==undefined||i!==bytes.length)fail("trailing bytes");
      return {root:get(0),instructions,...stack.finish()};
    }
    stack.beginBody();
    if((h&0xf000)===0x9000){access(Boolean(h&0x800),h>>8&7,(h&255)*4);continue;}
    if(h===0xf8cd||h===0xf8dd){const l=read();access(h===0xf8dd,l>>12,l&4095);continue;}
    // A physical decoder is an explicit extension of the same instruction
    // semantics. Scalar callers still reject every non-stack memory access.
    if(physical&&((h&0xfff0)===0xf8c0||(h&0xfff0)===0xf8d0)){
      const l=read(),base=get(h&15),r=l>>12;
      let address;
      if(physical.symbolicAddress)address=physical.symbolicAddress(op("add",base,lit(l&4095)));
      else{
        if(base.op!=="literal")fail("physical address is not a verified constant");
        const absolute=BigInt.asUintN(32,base.value)+BigInt(l&4095);
        if(absolute>0xffffffffn)fail("physical address overflow");
        address=Number(absolute);
      }
      if(h&0x10)set(r,physical.load(address));
      else physical.store(address,get(r));
      continue;
    }
    if((h&0xf800)===0x2000){set(h>>8&7,lit(h&255));continue;}
    if((h&0xff00)===0x4600){set((h&7)|(h>>4&8),get(h>>3&15));continue;}
    if((h&0xf800)===0x0000){set(h&7,op("mul",get(h>>3&7),lit(1n<<BigInt(h>>6&31))));continue;}
    if((h&0xfc00)===0x1800){set(h&7,op(h&0x200?"sub":"add",get(h>>3&7),get(h>>6&7)));continue;}
    if((h&0xfc00)===0x1c00){set(h&7,op(h&0x200?"sub":"add",get(h>>3&7),lit(h>>6&7)));continue;}
    if((h&0xf000)===0x3000){const r=h>>8&7;set(r,op(h&0x800?"sub":"add",get(r),lit(h&255)));continue;}
    if((h&0xffc0)===0x4240){set(h&7,op("neg",get(h>>3&7)));continue;}
    if((h&0xffc0)===0x4340){const r=h&7;set(r,op("mul",get(r),get(h>>3&7)));continue;}
    if((h&0xfbf0)===0xf240||(h&0xfbf0)===0xf2c0){
      const l=read(),r=l>>8&15;
      if(l&0x8000)fail("MOVW/MOVT encoding");
      const value=BigInt(((h&15)<<12)|((h>>10&1)<<11)|((l>>12&7)<<8)|(l&255));
      if(h&0x80){
        const previous=get(r);if(previous.op!=="literal")fail("MOVT of nonconstant register");
        set(r,lit((previous.value&65535n)|(value<<16n)));
      }else set(r,lit(value));
      continue;
    }
    if((h&0xfff0)===0xeb00||(h&0xfff0)===0xeba0){
      const l=read();if(l&0xf0f0)fail("shifted or reserved wide arithmetic operand");
      set(l>>8&15,op(h&0x80?"sub":"add",get(h&15),get(l&15)));continue;
    }
    if((h&0xfff0)===0xfb00){
      const l=read();if((l&0xf0f0)!==0xf000)fail("multiply encoding");
      set(l>>8&15,op("mul",get(h&15),get(l&15)));continue;
    }
    if(h===0xea4f){
      const l=read();if(l&0x8030)fail("wide shift encoding");
      const shift=((l>>12&7)<<2)|(l>>6&3);
      set(l>>8&15,op("mul",get(l&15),lit(1n<<BigInt(shift))));continue;
    }
    if((h&0xfff0)===0xf200||(h&0xfff0)===0xf2a0){
      const l=read();if(l&0xf000)fail("wide immediate encoding");
      set(l>>8&15,op(h&0x80?"sub":"add",get(h&15),lit(l&255)));continue;
    }
    if((h&0xfff0)===0xf1c0){
      const l=read();if(l&0xf0ff)fail("wide negation encoding");
      set(l>>8&15,op("neg",get(h&15)));continue;
    }
    fail("unsupported halfword "+h.toString(16));
  }
  fail("missing return");
}

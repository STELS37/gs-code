// Independent ARMv7-M decoder. Reconstruct only register expressions from
// real little-endian instruction halfwords. No loads/stores/control effects
// (other than the single terminal BX LR) belong to the scalar kernel ABI.
import {machineTarget} from "./native-machine-domain.mjs";
const abi=machineTarget("armv7m-thumb"),allowed=new Set(abi.registers);
const lit=value=>({op:"literal",value:BigInt(value)}),op=(name,...args)=>({op:name,args});
const fail=reason=>{throw new Error("Invalid GS Thumb machine code: "+reason);};
export function decodeThumb(bytes,fn){
  if(!(bytes instanceof Uint8Array)||!bytes.length||bytes.length%2||bytes.length>65536)fail("byte stream");
  const data=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
  let i=0,instructions=0;
  const regs=new Map(fn.parameters.map((p,k)=>[abi.arguments[k],{op:"var",name:p.name}]));
  const read=()=>{if(i>=bytes.length)fail("truncated instruction");const h=data.getUint16(i,true);i+=2;return h;};
  const get=r=>{if(!allowed.has(r)||!regs.has(r))fail("uninitialized or nonvolatile register");return regs.get(r);};
  const set=(r,v)=>{if(!allowed.has(r))fail("nonvolatile register write");regs.set(r,v);};
  while(i<bytes.length){
    const h=read();instructions++;
    if(h===0x4770){if(i!==bytes.length)fail("trailing bytes");return {root:get(0),instructions};}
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

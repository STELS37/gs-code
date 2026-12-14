// Shared x86-64 word instruction selection and emission. The scalar and
// physical backends consume the same target encodings and storage API.
import {MachineLoweringUnsupported} from "./native-machine-domain.mjs";
const unsupported=reason=>{throw new MachineLoweringUnsupported(reason);};
export function prepareX86Arithmetic(n,width,immediates){
    n.inputs=n.args;
    if(immediates&&(n.op==="add"||n.op==="sub")){
      const k=n.op==="sub"?n.args[1]:n.args.find(a=>a.op==="literal");
      if(k?.op==="literal"){
        const other=n.args[0]===k?n.args[1]:n.args[0],signed=BigInt.asIntN(width,k.value);
        const displacement=n.op==="sub"?-signed:signed;
        if(displacement>=-2147483648n&&displacement<=2147483647n){
          n.inputs=[other];n.displacement=displacement;
          // Fuse affine offset and scaled addition into one LEA where
          // encodable. The independent decoder checks the resulting bytes.
          if(other.op==="mul"){
            const factor=other.args.find(a=>a.op==="literal"),base=factor&&(other.args[0]===factor?other.args[1]:other.args[0]);
            if(factor&&[3n,5n,9n].includes(factor.value)){
              n.inputs=[base];n.affineScale=Math.log2(Number(factor.value-1n));
            }
          }
        }
      }
    }
    if(immediates&&n.op==="mul"){
      const k=n.args.find(a=>a.op==="literal");
      if(k){
        const other=n.args[0]===k?n.args[1]:n.args[0],signed=BigInt.asIntN(width,k.value);
        const shift=k.value>0n&&(k.value&(k.value-1n))===0n?k.value.toString(2).length-1:undefined;
        if(shift!==undefined||signed>=-2147483648n&&signed<=2147483647n){
          n.inputs=[other];n.immediate=signed;n.shift=shift;
        }
      }
    }
}

// Shared exact little-endian immediate encoder for the machine targets.
export function x86Immediate(value,n){
  let v=BigInt.asUintN(n*8,BigInt(value));
  return Array.from({length:n},()=>{const b=Number(v&255n);v>>=8n;return b;});
}

export function createX86Emitter(width){
  const bytes=[];let instructions=0,cost=0;
  function emit(parts,weight=1){bytes.push(...parts);instructions++;cost+=weight;}
  function rex(r,b,x=0){const p=0x40+(width===64?8:0)+(r>=8?4:0)+(b>=8?1:0)+(x>=8?2:0);return p===0x40?[]:[p];}
  function modrm(r,b){return 0xc0+((r&7)<<3)+(b&7);}
  const imm=x86Immediate;
  function move(dst,src){if(dst!==src)emit([...rex(src,dst),0x89,modrm(src,dst)]);}
  function constant(dst,v){emit([...rex(0,dst),0xb8+(dst&7),...imm(v,width/8)]);}
  // LEA computes a register sum without accessing memory. The register
  // set excludes stack/frame encodings that would introduce displacement.
  function lea(dst,base,index,scale,displacement=0n){
    const mode=displacement===0n?0:displacement>=-128n&&displacement<=127n?1:2;
    emit([...rex(dst,base,index),0x8d,(mode<<6)+(modrm(dst,4)&0x3f),(scale<<6)+((index&7)<<3)+(base&7),...imm(displacement,mode===0?0:mode===1?1:4)]);
  }
  function leaOffset(dst,base,displacement){
    const mode=displacement===0n?0:displacement>=-128n&&displacement<=127n?1:2;
    emit([...rex(dst,base),0x8d,(mode<<6)+(modrm(dst,base)&0x3f),...imm(displacement,mode===0?0:mode===1?1:4)]);
  }
  function stackAccess(read,r,offset){
    // SIB with RSP base and no index, fixed-width word load/store.
    const mode=offset===0?0:offset<=127?1:2;
    emit([...rex(r,4),read?0x8b:0x89,(mode<<6)+((r&7)<<3)+4,0x24,
      ...imm(BigInt(offset),mode===0?0:mode===1?1:4)],2);
  }
  // A physical kernel uses R11 as a dedicated 64-bit address register.
  // The word arithmetic itself remains 32-bit. The decoder reconstructs
  // this address independently; no host pointers are passed as word values.
  let addressBase;
  function physicalAccess(read,r,address,pointer){
    if(pointer!==undefined){
      // The address-size override uses the zero-extended low 32 bits.
      emit([0x67,...rex(r,pointer),read?0x8b:0x89,((r&7)<<3)+(pointer&7)],2);return;
    }
    const base=Math.floor(address/4096)*4096,offset=address-base;
    if(base!==addressBase){
      emit([0x49,0xbb,...imm(BigInt(base),8)]);addressBase=base;
    }
    const mode=offset===0?0:offset<=127?1:2;
    emit([...rex(r,11),read?0x8b:0x89,(mode<<6)+((r&7)<<3)+3,
      ...imm(BigInt(offset),mode===0?0:mode===1?1:4)],2);
  }
  function arithmetic(n,inputs,allocation,{immediates=true,preferLea=false,result=false}={}){
    const {dies,register,available}=allocation;
    const a=inputs[0],b=inputs[1],ra=register(a),rb=b===undefined?undefined:register(b);
    const scale=immediates&&n.immediate!==undefined&&[3n,5n,9n].includes(n.immediate)?Math.log2(Number(n.immediate-1n)):undefined;
    const useLea=immediates&&(n.affineScale!==undefined||scale!==undefined||n.op==="add"&&inputs.length===2&&(!dies(a)||preferLea));
    // A final LEA or immediate multiply can target RAX directly; for
    // destructive instructions only overwrite a dead or free register.
    const offsetLea=immediates&&preferLea&&n.displacement!==undefined&&!useLea;
    const separate=useLea||offsetLea||n.immediate!==undefined&&n.shift===undefined;
    let dst;
    if((result||preferLea&&separate)&&available(0)&&(rb!==0||ra===0||separate))dst=0;
    else dst=dies(a)?ra:separate&&b&&dies(b)?rb:allocation.acquire();
    if(useLea){lea(dst,ra,n.affineScale!==undefined||scale!==undefined?ra:rb,n.affineScale??scale??0,n.affineScale!==undefined?n.displacement:0n);}
    else if(offsetLea){leaOffset(dst,ra,n.displacement);}
    else if(n.displacement!==undefined){
      move(dst,ra);
      if(n.displacement!==0n){const short=n.displacement>=-128n&&n.displacement<=127n;
        emit([...rex(0,dst),short?0x83:0x81,modrm(0,dst),...imm(n.displacement,short?1:4)]);}
    }
    else if(n.immediate!==undefined&&n.shift===undefined){
      const short=n.immediate>=-128n&&n.immediate<=127n;
      emit([...rex(dst,ra),short?0x6b:0x69,modrm(dst,ra),...imm(n.immediate,short?1:4)],3);
    }else{
      move(dst,ra);
      if(n.immediate!==undefined){
        if(n.shift!==0)emit([...rex(0,dst),0xc1,modrm(4,dst),n.shift]);
      }else if(n.op==="neg")emit([...rex(0,dst),0xf7,modrm(3,dst)]);
      else if(n.op==="add"||n.op==="sub")emit([...rex(rb,dst),n.op==="add"?0x01:0x29,modrm(rb,dst)]);
      else if(n.op==="mul")emit([...rex(dst,rb),0x0f,0xaf,modrm(dst,rb)],3);
      else unsupported("Unknown machine arithmetic operation "+n.op);
    }
    return dst;
  }
  function finish(info,interpretation){
  if(width===32&&interpretation==="signed")emit([0x48,0x63,0xc0]);
  const prologue=[];
  if(info.stackBytes){
    const short=info.stackBytes<=127,amount=imm(BigInt(info.stackBytes),short?1:4);
    prologue.push(0x48,short?0x83:0x81,0xec,...amount);instructions++;cost++;
    emit([0x48,short?0x83:0x81,0xc4,...amount]);
  }
  emit([0xc3]);
  return {bytes:Uint8Array.from([...prologue,...bytes]),instructions,cost};
  }
  return {constant,move,stackAccess,physicalAccess,arithmetic,finish};
}

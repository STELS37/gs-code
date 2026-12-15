// Shared container packing. The ELF header is authored in GS; the host
// only serializes checked field widths and links explicit relative holes.
import {nativeFunctions as elf} from "./generated/native-elf.mjs";

function packFields(fields){
  const chunks=[];
  if(fields.length%2)throw new Error("Malformed GS ELF field pairs");
  for(let i=0;i<fields.length;i+=2){
    const width=Number(fields[i]),value=fields[i+1];
    if(![1,2,4,8].includes(width)||value<0n||value>=1n<<BigInt(width*8))
      throw new Error("GS ELF field outside its storage width");
    const b=Buffer.alloc(width);
    if(width===8)b.writeBigUInt64LE(value);else b.writeUIntLE(Number(value),0,width);
    chunks.push(b);
  }
  return Buffer.concat(chunks);
}

export function buildNativeLinuxElf(code){
  const headerBytes=packFields(elf.elf_header(0n)).length;
  const header=packFields(elf.elf_header(BigInt(headerBytes+code.length)));
  if(header.length!==headerBytes)throw new Error("Unstable GS ELF layout");
  return Buffer.concat([header,code]);
}

// Link byte templates with typed holes. No instruction selection occurs
// here; both scalar and record emitters can share this mechanism.
export function createLinuxTemplateLinker(){
  const chunks=[],labels=new Map(),slots=[];let length=0;
  function append(bytes){
    const b=Buffer.from(bytes);chunks.push(b);length+=b.length;
  }
  function mark(label,offset=0){
    if(labels.has(label)||!Number.isSafeInteger(offset)||offset<0)
      throw new Error("Invalid GS ELF label");
    labels.set(label,length+offset);
  }
  function emit(words,...operands){
    let i=0,raw=[];
    const flush=()=>{if(raw.length){append(raw);raw=[];}};
    for(const word of words){
      if(word>=0n){
        if(word>255n)throw new Error("GS ELF byte overflow");
        raw.push(Number(word));continue;
      }
      flush();
      if(i>=operands.length)throw new Error("Missing GS ELF operand");
      const value=operands[i++];
      if(word===-2n){
        slots.push({at:length,label:value});append(Buffer.alloc(4));continue;
      }
      const width=word===-1n?4:word===-3n?1:0;
      if(!width||!Number.isSafeInteger(value)||value<0||value>=2**(width*8))
        throw new Error("GS ELF immediate overflow");
      const b=Buffer.alloc(width);b.writeUIntLE(value,0,width);append(b);
    }
    if(i!==operands.length)throw new Error("Unused GS ELF operand");
    flush();
  }
  function finish(){
    const bytes=Buffer.concat(chunks,length);
    for(const {at,label} of slots){
      const target=labels.get(label);
      if(target===undefined||target>=length)throw new Error("Unresolved GS ELF relocation");
      bytes.writeInt32LE(target-at-4,at);
    }
    return bytes;
  }
  return {append,mark,emit,finish,offset:()=>length};
}

// Shared scalar-entry linking. The same wrapper can be materialized
// with a one-byte placeholder to produce the prefix consumed by the
// GS native image builder. All relative call targets remain identical.
export function linkNativeLinuxScalar(arity,computation,admission){
  const n=BigInt(arity),link=createLinuxTemplateLinker();
  const fragments=[
    ()=>elf.elf_frame(),()=>elf.elf_transfer(n*8n,0n),()=>elf.elf_args(n),
    ()=>elf.elf_guard(),()=>elf.elf_result(),()=>elf.elf_transfer(8n,1n),
    ()=>elf.elf_exit(0n),()=>elf.elf_exit(2n),()=>elf.elf_exit(3n)
  ];
  const emit=words=>{
    const operands=[];
    const template=words.map(word=>{
      if(word>=0n)return word;
      if(word< -4n)throw new Error("Unknown GS ELF relocation");
      operands.push(Number(word));return -2n;
    });
    link.emit(template,...operands);
  };
  for(const word of elf.elf_plan(n,!!admission)){
    const op=Number(word);
    if(!fragments[op])throw new Error("Unknown GS ELF entry operation");
    if(op===7)link.mark(-1);
    if(op===8)link.mark(-4);
    emit(fragments[op]());
  }
  if(admission){link.mark(-2);link.append(admission);}
  link.mark(-3);link.append(computation);
  return buildNativeLinuxElf(link.finish());
}

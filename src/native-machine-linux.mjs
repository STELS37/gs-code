// Link verified GS kernels into an ELF64 image. All executable container
// fields and entry fragments come from the self-host GS module.
import {nativeFunctions as gs} from "./generated/native-elf.mjs";
import {compileNativeMachine} from "./native-machine.mjs";
import {linuxExecutableDomain} from "./native-machine-linux-domain.mjs";
import {verifyNativeLinuxExecutable} from "./native-machine-linux-verify.mjs";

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

export function compileNativeLinuxExecutable(input,name,{proofCacheDir,optimize=true,objective="latency",rewrites}={}){
  const {program,fn,guard,guardName}=linuxExecutableDomain(input,name);
  const options={target:"x86_64-sysv",proofCacheDir,optimize,objective,rewrites};
  const computation=compileNativeMachine(program,name,options),
    admission=guard?compileNativeMachine(guard,guardName,options):null;
  const n=BigInt(fn.parameters.length),bytes=[],slots=[],labels=new Map();
  const fragments=[
    ()=>gs.elf_frame(),()=>gs.elf_transfer(n*8n,0n),()=>gs.elf_args(n),
    ()=>gs.elf_guard(),()=>gs.elf_result(),()=>gs.elf_transfer(8n,1n),
    ()=>gs.elf_exit(0n),()=>gs.elf_exit(2n),()=>gs.elf_exit(3n)
  ];
  const emit=words=>{
    for(const word of words){
      if(word<0n){
        if(word< -4n)throw new Error("Unknown GS ELF relocation");
        slots.push({at:bytes.length,label:Number(word)});
        bytes.push(0,0,0,0);
      }else{
        if(word>255n)throw new Error("GS ELF instruction byte overflow");
        bytes.push(Number(word));
      }
    }
  };
  for(const word of gs.elf_plan(n,!!guard)){
    const op=Number(word);
    if(!fragments[op])throw new Error("Unknown GS ELF entry operation");
    if(op===7)labels.set(-1,bytes.length);
    if(op===8)labels.set(-4,bytes.length);
    emit(fragments[op]());
  }
  if(admission){labels.set(-2,bytes.length);bytes.push(...Buffer.from(admission.hex,"hex"));}
  labels.set(-3,bytes.length);
  bytes.push(...Buffer.from(computation.hex,"hex"));
  const code=Buffer.from(bytes);
  for(const {at,label} of slots){
    if(!labels.has(label))throw new Error("Unresolved GS ELF relocation");
    code.writeInt32LE(labels.get(label)-(at+4),at);
  }
  const headerBytes=packFields(gs.elf_header(0n)).length;
  const header=packFields(gs.elf_header(BigInt(headerBytes+code.length)));
  if(header.length!==headerBytes)throw new Error("Unstable GS ELF layout");
  const image=Buffer.concat([header,code]);
  const manifest=verifyNativeLinuxExecutable(program,name,image,{proofCacheDir});
  return {image,manifest};
}

// Link verified GS kernels into an ELF64 image. All executable container
// fields and entry fragments come from the self-host GS module.
import {nativeFunctions as gs} from "./generated/native-elf.mjs";
import {compileNativeMachine} from "./native-machine.mjs";
import {linuxExecutableDomain} from "./native-machine-linux-domain.mjs";
import {verifyNativeLinuxExecutable} from "./native-machine-linux-verify.mjs";

import {buildNativeLinuxElf,createLinuxTemplateLinker} from "./native-machine-linux-container.mjs";
import {validateNativeProgram} from "./native-language.mjs";
import {linuxUsesRegions} from "./native-machine-linux-regions-domain.mjs";
import {compileNativeLinuxRegions} from "./native-machine-linux-regions.mjs";

export function compileNativeLinuxExecutable(input,name,{proofCacheDir,optimize=true,objective="latency",rewrites,regionOptions}={}){
  const validated=validateNativeProgram(input);
  if(linuxUsesRegions(validated,name))return compileNativeLinuxRegions(validated,name,regionOptions);
  if(regionOptions!==undefined)throw new Error("Region options require a collection or text entry");
  const {program,fn,guard,guardName}=linuxExecutableDomain(validated,name);
  const options={target:"x86_64-sysv",proofCacheDir,optimize,objective,rewrites};
  const computation=compileNativeMachine(program,name,options),
    admission=guard?compileNativeMachine(guard,guardName,options):null;
  const n=BigInt(fn.parameters.length),link=createLinuxTemplateLinker();
  const fragments=[
    ()=>gs.elf_frame(),()=>gs.elf_transfer(n*8n,0n),()=>gs.elf_args(n),
    ()=>gs.elf_guard(),()=>gs.elf_result(),()=>gs.elf_transfer(8n,1n),
    ()=>gs.elf_exit(0n),()=>gs.elf_exit(2n),()=>gs.elf_exit(3n)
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
  for(const word of gs.elf_plan(n,!!guard)){
    const op=Number(word);
    if(!fragments[op])throw new Error("Unknown GS ELF entry operation");
    if(op===7)link.mark(-1);
    if(op===8)link.mark(-4);
    emit(fragments[op]());
  }
  if(admission){link.mark(-2);link.append(Buffer.from(admission.hex,"hex"));}
  link.mark(-3);link.append(Buffer.from(computation.hex,"hex"));
  const image=buildNativeLinuxElf(link.finish());
  const manifest=verifyNativeLinuxExecutable(program,name,image,{proofCacheDir});
  return {image,manifest};
}

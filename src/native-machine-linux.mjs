// Link verified GS kernels into an ELF64 image. All executable container
// fields and entry fragments come from the self-host GS module.
import {compileNativeMachine} from "./native-machine.mjs";
import {linuxExecutableDomain} from "./native-machine-linux-domain.mjs";
import {verifyNativeLinuxExecutable} from "./native-machine-linux-verify.mjs";

import {linkNativeLinuxScalar} from "./native-machine-linux-container.mjs";
import {compileNativeSelfhostImage} from "./native-machine-selfhost.mjs";
import {validateNativeProgram} from "./native-language.mjs";
import {linuxUsesRegions} from "./native-machine-linux-regions-domain.mjs";
import {compileNativeLinuxRegions} from "./native-machine-linux-regions.mjs";
import {compileNativeLinuxBorrowed} from "./native-machine-linux-borrowed.mjs";
import {sourceRegionResult} from "./native-machine-linux-borrowed-domain.mjs";

export function compileNativeLinuxExecutable(input,name,{proofCacheDir,optimize=true,objective="latency",rewrites,regionOptions,selfhost=false,isolate=false,source}={}){
  if(typeof selfhost!=="boolean")throw new Error("Invalid self-host machine selection");
  const validated=validateNativeProgram(input);
  if(linuxUsesRegions(validated,name)||(selfhost||regionOptions?.backend==="source")&&sourceRegionResult(validated.functions.find(f=>f.name===name)?.resultType)){
    const {backend,...physical}=regionOptions??{};
    if(backend!==undefined&&backend!=="source")throw new Error("Unknown Linux region backend");
    if(selfhost||backend==="source"){
      if(Object.values(physical).some(v=>v!==undefined))throw new Error("Incompatible source region options");
      return compileNativeLinuxBorrowed(validated,name,{isolate,source});
    }
    return compileNativeLinuxRegions(validated,name,regionOptions);
  }
  if(regionOptions!==undefined)throw new Error("Region options require a collection or text entry");
  const {program,fn,guard,guardName}=linuxExecutableDomain(validated,name);
  const options={target:"x86_64-sysv",proofCacheDir,optimize,objective,rewrites};
  const admission=guard?Buffer.from(compileNativeMachine(guard,guardName,{...options,selfhost}).hex,"hex"):null;
  let image;
  if(selfhost){
    // The prefix is source-owned and its relative targets remain valid
    // when the one-byte placeholder is replaced by GS-generated code.
    const prefix=linkNativeLinuxScalar(fn.parameters.length,Buffer.from([0xc3]),admission).subarray(0,-1);
    image=compileNativeSelfhostImage(program,name,prefix);
  }else{
    const computation=Buffer.from(compileNativeMachine(program,name,options).hex,"hex");
    image=linkNativeLinuxScalar(fn.parameters.length,computation,admission);
  }
  const manifest=verifyNativeLinuxExecutable(program,name,image,{proofCacheDir});
  return {image,manifest};
}

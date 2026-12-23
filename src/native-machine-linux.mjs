// Link verified GS kernels into an ELF64 image. All executable container
// fields and entry fragments come from the self-host GS module.
import {compileNativeMachine} from "./native-machine.mjs";
import {linuxExecutableDomain} from "./native-machine-linux-domain.mjs";
import {verifyNativeLinuxExecutable} from "./native-machine-linux-verify.mjs";

import {linkNativeLinuxScalar} from "./native-machine-linux-container.mjs";
import {compileNativeSelfhostImage} from "./native-machine-selfhost.mjs";
import {validateNativeProgram} from "./native-language.mjs";
import {linuxUsesRegions,linuxUsesDivRem} from "./native-machine-linux-regions-domain.mjs";
import {compileNativeLinuxRegions} from "./native-machine-linux-regions.mjs";
import {compileNativeLinuxBorrowed} from "./native-machine-linux-borrowed.mjs";
import {sourceRegionResult} from "./native-machine-linux-borrowed-domain.mjs";
import {compileNativeLinuxSourceScalar,NativeSourceProjectionUnsupported} from "./native-machine-linux-source.mjs";

export function compileNativeLinuxExecutable(input,name,{proofCacheDir,optimize=true,objective="latency",rewrites,regionOptions,isolate=false,selfhost=false,source,observation}={}){
  if(typeof selfhost!=="boolean")throw new Error("Invalid self-host machine selection");
  const validated=validateNativeProgram(input);
  if(observation!==undefined){
    if(!Number.isSafeInteger(observation)||observation<0)throw new Error("Invalid result observation");
    if(regionOptions!==undefined||linuxUsesRegions(validated,name))
      throw new Error("Scalar observation needs fixed input coordinates");
    // An explicit typed observation is emitted by the source compiler.
    // Never substitute a whole-value kernel for the requested coordinate.
    return compileNativeLinuxSourceScalar(validated,name,{source,proofCacheDir,isolate,observation});
  }
  if(linuxUsesRegions(validated,name)||(selfhost||regionOptions?.backend==="source")&&sourceRegionResult(validated.functions.find(f=>f.name===name)?.resultType)){
    const {backend,...physical}=regionOptions??{};
    if(backend!==undefined&&backend!=="source")throw new Error("Unknown Linux region backend");
    if(selfhost||backend==="source"){
      if(Object.values(physical).some(v=>v!==undefined))throw new Error("Incompatible source region options");
      try{return compileNativeLinuxBorrowed(validated,name,{isolate,source});}
      catch(error){
        // The GS source frontend is the preferred path. Some dynamic
        // region operations need a runtime traversal rather than a finite
        // source-graph projection. Reuse the GS-owned record compiler for
        // those explicitly unsupported projections; never catch transport,
        // source-identity or independent-verification failures.
        if(!selfhost||backend==="source"||!(error instanceof NativeSourceProjectionUnsupported))throw error;
        return compileNativeLinuxRegions(validated,name,{isolate});
      }
    }
    return compileNativeLinuxRegions(validated,name,{...regionOptions,isolate});
  }
  if(regionOptions!==undefined)throw new Error("Region options require a collection or text entry");
  if(!selfhost&&linuxUsesDivRem(validated,name)){
    return compileNativeLinuxRegions(validated,name,{kind:"safe64",allowScalar:true,isolate});
  }
  // Prefer the freestanding source compiler for self-hosted Linux output.
  // The existing GS graph emitter remains a transition path for projections
  // that the native frontend explicitly cannot yet lower. A failed proof,
  // inconsistent source, or broken compiler must remain visible.
  if(selfhost&&process.platform==="linux"&&process.arch==="x64"){
    try{return compileNativeLinuxSourceScalar(validated,name,{source,proofCacheDir,isolate});}
    catch(error){if(!(error instanceof NativeSourceProjectionUnsupported))throw error;}
  }
  const {program,fn,entryName,guard,guardName}=linuxExecutableDomain(validated,name);
  const options={target:"x86_64-sysv",proofCacheDir,optimize,objective,rewrites};
  const admission=guard?Buffer.from(compileNativeMachine(guard,guardName,{...options,selfhost}).hex,"hex"):null;
  let image;
  if(selfhost){
    // The prefix is source-owned and its relative targets remain valid
    // when the one-byte placeholder is replaced by GS-generated code.
    const prefix=linkNativeLinuxScalar(fn.parameters.length,Buffer.from([0xc3]),admission,{isolate}).subarray(0,-1);
    image=compileNativeSelfhostImage(program,entryName,prefix);
  }else{
    const computation=Buffer.from(compileNativeMachine(program,entryName,options).hex,"hex");
    image=linkNativeLinuxScalar(fn.parameters.length,computation,admission,{isolate});
  }
  const manifest=verifyNativeLinuxExecutable(validated,name,image,{proofCacheDir,isolate});
  return {image,manifest};
}

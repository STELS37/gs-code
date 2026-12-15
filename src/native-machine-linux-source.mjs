// Shared transport for the freestanding GS source compiler. The host
// conveys original UTF-16 coordinates and links independently checked bytes.
import {mkdtempSync,writeFileSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {spawnSync} from "node:child_process";
import {compileNative,validateNativeProgram} from "./native-language.mjs";
import {renderNativeSource,renderNativeDeclaration} from "./native-source.mjs";
import {indexNativeModule} from "./native-module-index.mjs";
import {compileNativeLinuxFrontend} from "./native-machine-linux-frontend.mjs";
import {verifyNativeLinuxFrontend} from "./native-machine-linux-frontend-verify.mjs";
import {linuxExecutableDomain} from "./native-machine-linux-domain.mjs";
import {linkNativeLinuxScalar} from "./native-machine-linux-container.mjs";
import {verifyNativeLinuxExecutable} from "./native-machine-linux-verify.mjs";

const fail=message=>{throw new Error("GS source Linux compiler: "+message);};
const compilers=new Map();

export function nativeSourceTransport(input,source){
  const program=typeof input==="string"?compileNative(input):validateNativeProgram(input);
  const text=source??(typeof input==="string"?input:renderNativeSource(program));
  if(typeof text!=="string"||compileNative(text,{schema:program.schema}).semanticHash!==program.semanticHash)
    fail("source transport differs from the original program");
  return {program,source:text,index:indexNativeModule(text)};
}

export function withNativeSourceCompiler(mode,compilerImage,consume){
  let artifact;
  if(compilerImage!==undefined){
    const image=Buffer.from(compilerImage);
    artifact={image,manifest:verifyNativeLinuxFrontend(undefined,image,{mode})};
  }else{
    artifact=compilers.get(mode);
    if(!artifact){
      artifact=compileNativeLinuxFrontend(undefined,{mode});
      compilers.set(mode,artifact);
    }
  }
  const maximum=artifact.manifest.input.maximumUnits,observe=mode==="compiler-observe";
  const dir=mkdtempSync(join(tmpdir(),"gs-source-linux-"));
  try{
    const file=join(dir,"compiler");writeFileSync(file,artifact.image,{mode:0o700});
    return consume((text,ordinal,observation)=>{
      if(typeof text!=="string"||text.length>maximum||!Number.isSafeInteger(ordinal)||ordinal<0||ordinal>maximum||
        (observe?(!Number.isSafeInteger(observation)||observation<0||observation>maximum):observation!==undefined))
        fail("source exceeds compiler geometry");
      const header=observe?24:16,input=Buffer.alloc(header+4*text.length);
      input.writeBigUInt64LE(BigInt(text.length));input.writeBigUInt64LE(BigInt(ordinal),8);
      if(observe)input.writeBigUInt64LE(BigInt(observation),16);
      for(let i=0;i<text.length;i++)input.writeInt32LE(text.charCodeAt(i),header+4*i);
      const result=spawnSync(file,[],{input,env:{PATH:""},timeout:30000,maxBuffer:65536});
      if(result.error||result.status!==0)fail("native compiler rejected declaration "+ordinal+
        " (status "+result.status+", "+(result.error?.message??result.signal??"no diagnostic")+")");
      return result.stdout;
    });
  }finally{rmSync(dir,{recursive:true,force:true});}
}

// The computation and admission both originate in the source compiler.
// The canonical verifier decodes the final ELF and checks its semantics;
// a successful native compilation alone is not evidence of correctness.
export function compileNativeLinuxSourceScalar(input,name,{source:originalSource,compilerImage,proofCacheDir,isolate=false,observation}={}){
  if(typeof isolate!=="boolean")fail("invalid isolation option");
  const {program,source,index}=nativeSourceTransport(input,originalSource);
  const {fn,guard}=linuxExecutableDomain(program,name,{observation});
  const ordinal=index.declarations.findIndex(d=>d.name===name);
  if(ordinal<0)fail("missing source declaration "+name);
  const guardSource=guard?renderNativeDeclaration(guard.functions[0],{bindings:true,inferReturn:false}):null;
  if(guard&&compileNative(guardSource,{schema:guard.schema}).semanticHash!==guard.semanticHash)
    fail("source admission differs from the canonical typed guard");
  const mode=observation===undefined?"compiler":"compiler-observe";
  return withNativeSourceCompiler(mode,compilerImage,run=>{
    const admission=guard?run(guardSource,0,observation===undefined?undefined:0):null,
      computation=run(source,ordinal,observation),
      image=linkNativeLinuxScalar(fn.parameters.length,computation,admission,{isolate}),
      manifest=verifyNativeLinuxExecutable(program,name,image,{proofCacheDir,isolate,observation});
    if(guard&&manifest.admission?.evidence.status!=="verified")fail("admission was not verified");
    return {image,manifest};
  });
}

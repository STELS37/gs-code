// Independent decoder of the exact ELF layout and entry protocol.
// Does not import the emitter or its generated GS byte templates.
import {createHash} from "node:crypto";
import {linuxExecutableDomain} from "./native-machine-linux-domain.mjs";
import {verifyNativeMachine} from "./native-machine-verify.mjs";
import {validateNativeProgram} from "./native-language.mjs";
import {linuxUsesRegions,linuxUsesDivRem} from "./native-machine-linux-regions-domain.mjs";
import {verifyNativeLinuxRegions} from "./native-machine-linux-regions-verify.mjs";
import {sourceRegionResult} from "./native-machine-linux-borrowed-domain.mjs";
import {checkNativeLinuxElfHeader,checkNativeLinuxEffectBoundary} from "./native-machine-linux-header-verify.mjs";

const invalid=reason=>{throw new Error("GS Linux executable: "+reason);};
const sha=bytes=>createHash("sha256").update(bytes).digest("hex");
const entry=176;
function checkKernel(program,name,bytes,proofCacheDir,observation){
  const failures=[];
  for(const [width,interpretation] of [[32,"unsigned"],[32,"signed"],[64,"signed"]]){
    try{return verifyNativeMachine(program,name,bytes,{width,interpretation,proofCacheDir,target:"x86_64-sysv",observation});}
    catch(e){failures.push(e.message);}
  }
  invalid("unverified kernel "+name+": "+failures.join("; "));
}
export function verifyNativeLinuxExecutable(input,name,image,{proofCacheDir,regionOptions,isolate,observation,selfhost=false}={}){
  const validated=validateNativeProgram(input);
  if(!selfhost&&regionOptions===undefined&&observation===undefined&&linuxUsesDivRem(validated,name)){
    return verifyNativeLinuxRegions(validated,name,image,{kind:"safe64",allowScalar:true,isolate});
  }
  if(linuxUsesRegions(validated,name)||(selfhost||regionOptions?.backend==="source")&&sourceRegionResult(validated.functions.find(f=>f.name===name)?.resultType)){
    if(observation!==undefined)invalid("scalar observation needs fixed input coordinates");
    // Explicit source selection is strict; selfhost is a preference that
    // the compiler can satisfy with its canonical record backend when
    // finite source projection is unsupported. Verify the actual image
    // against an independent decoder, never substitute or rebuild it.
    if(selfhost&&regionOptions?.backend===undefined){
      if(Object.values(regionOptions??{}).some(v=>v!==undefined))invalid("incompatible source region options");
      try{return verifyNativeLinuxRegions(validated,name,image,{backend:"source",isolate});}
      catch(sourceError){
        if(!linuxUsesRegions(validated,name))throw sourceError;
        try{return verifyNativeLinuxRegions(validated,name,image,{isolate});}
        catch{throw sourceError;}
      }
    }
    return verifyNativeLinuxRegions(validated,name,image,{...regionOptions,isolate});
  }
  if(regionOptions!==undefined)throw new Error("Region options require a collection or text entry");
  const {program,fn,entryName,guard,guardName,fixedProjection,boolReturn,originalSemanticHash}=linuxExecutableDomain(validated,name,{observation});
  if(!(image instanceof Uint8Array))invalid("expected executable bytes");
  const b=Buffer.from(image);checkNativeLinuxElfHeader(b);
  const {bodyOffset,isolation}=checkNativeLinuxEffectBoundary(b,{read:fn.parameters.length>0,required:isolate===true});
  let p=bodyOffset;
  function take(expected){
    const bytes=Buffer.from(expected);
    if(p+bytes.length>b.length||!b.subarray(p,p+bytes.length).equals(bytes))invalid("entry instruction at "+p);
    p+=bytes.length;
  }
  function relative(op,width){
    take(op);
    if(p+width>b.length)invalid("truncated branch");
    const delta=b.readIntLE(p,width);p+=width;
    const target=p+delta;
    if(target<entry||target>=b.length)invalid("branch outside executable code");
    return target;
  }
  const failures=[];
  // Each loop implements exact prefix transfer, retrying only EINTR and
  // advancing by the number of bytes the kernel actually transferred.
  function transfer(count,fd){
    take([0x48,0x89,0xe6]); // rsi = rsp
    take([0xba,count,0,0,0]); // rdx = remaining
    take([0xbf,fd,0,0,0]); // rdi = fd
    const loop=p;
    take([0xb8,fd,0,0,0,0x0f,0x05]); // Linux read/write syscall
    take([0x48,0x83,0xf8,0xfc]); // EINTR
    if(relative([0x74],1)!==loop)invalid("EINTR retry target");
    take([0x48,0x85,0xc0]);
    failures.push(relative([0x0f,0x8e],4)); // <= 0
    take([0x48,0x01,0xc6,0x48,0x29,0xc2]); // advance and reduce
    if(relative([0x75],1)!==loop)invalid("short transfer retry target");
  }
  function args(){
    // SysV argument registers, reloaded after the admission call.
    for(const [i,r] of [7,6,2,1,8,9].slice(0,fn.parameters.length).entries()){
      const rex=0x48|(r>=8?4:0),modrm=((r&7)<<3)|4;
      take(i?[rex,0x8b,0x40|modrm,0x24,8*i]:[rex,0x8b,modrm,0x24]);
    }
  }
  function exit(status){take([0xbf,status,0,0,0,0xb8,60,0,0,0,0x0f,0x05,0x0f,0x0b]);}
  take([0x48,0x83,0xec,48]); // 16-byte aligned private argument/result frame
  if(fn.parameters.length)transfer(fn.parameters.length*8,0);
  let admissionAt,rejectAt;
  if(guard){
    args();admissionAt=relative([0xe8],4);
    take([0x48,0x85,0xc0]);rejectAt=relative([0x0f,0x84],4);
  }
  args();const computationAt=relative([0xe8],4);
  take([0x48,0x89,0x04,0x24]); // store complete signed 64-bit result
  transfer(8,1);exit(0);
  const failureAt=p;exit(2);
  const rejectedAt=p;exit(3);
  if(failures.some(x=>x!==failureAt)||(guard&&rejectAt!==rejectedAt))invalid("error branch target");
  if(guard?admissionAt!==p||computationAt<=admissionAt:computationAt!==p)
    invalid("noncontiguous kernel layout");
  const admission=guard?checkKernel(guard,guardName,b.subarray(admissionAt,computationAt),proofCacheDir):null;
  const computation=checkKernel(program,entryName,b.subarray(computationAt),proofCacheDir,observation);
  return {schema:"gs-code/native-linux-executable-v1",status:"verified",target:"linux-x86_64-elf",
    semanticHash:boolReturn?originalSemanticHash:program.semanticHash,
    ...(boolReturn?{loweredSemanticHash:program.semanticHash}:{}),
    function:name,imageHash:sha(b),bytes:b.length,
    entry:{offset:entry,bytes:p-entry},input:{encoding:"signed-i64-le",arguments:fn.parameters.map(x=>x.name),
      ...(fixedProjection?.inputLayout?{coordinates:fixedProjection.inputLayout}:{})},
    output:{encoding:"signed-i64-le",bytes:8,...(boolReturn?{logicalType:"bool",booleanEncoding:{false:"0",true:"1"}}:{}),...(fixedProjection?.outputCoordinate?{coordinate:fixedProjection.outputCoordinate}:{})},exitCodes:{success:0,io:2,precondition:3,...(isolation?{isolation:5}:{})},
    admission:admission?{offset:admissionAt,bytes:computationAt-admissionAt,evidence:admission}:null,
    computation:{offset:computationAt,bytes:b.length-computationAt,evidence:computation},
    runtime:{interpreter:false,dynamicLinker:false,libc:false,systemCalls:[...(fn.parameters.length?["read"]:[]),"write","exit"],...(isolation?{isolation}:{})}};
}

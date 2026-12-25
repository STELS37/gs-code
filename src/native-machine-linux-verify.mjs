import { createHash } from 'node:crypto';
import { linuxExecutableDomain } from './native-machine-linux.mjs';
import { verifyNativeMachine } from './native-machine-verify.mjs';
import { validateNativeProgram } from './native-language.mjs';
import { linuxUsesRegions, linuxUsesDivRem } from './native-machine-linux-regions-domain.mjs';
import { verifyNativeLinuxRegions } from './native-machine-linux-regions-verify.mjs';
import { sourceRegionResult } from './native-machine-linux-borrowed-domain.mjs';

// Independent decoder of the exact ELF layout and entry protocol.
// Does not import the emitter or its generated GS byte templates.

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

// --- Merged from src/native-machine-linux-verify.mjs (GS-CODE-RETIRE-ROOT-MJS-MASS-CLUSTER-R11) ---
// Independent ELF64 header decoder shared by all Linux executable routes.
const _r11g1_invalid=reason=>{throw new Error("GS Linux executable: "+reason);};
const base=0x400000,_r11g1_entry=176;
export function checkNativeLinuxElfHeader(b){
  if(b.length<=_r11g1_entry)_r11g1_invalid("truncated image");
  const ident=Buffer.from("7f454c46020101000000000000000000","hex");
  if(!b.subarray(0,16).equals(ident))_r11g1_invalid("ELF identification");
  const field=(at,width,value)=>{
    const actual=width===8?b.readBigUInt64LE(at):BigInt(b.readUIntLE(at,width));
    if(actual!==BigInt(value))_r11g1_invalid("ELF field at "+at);
  };
  for(const [at,w,v] of [[16,2,2],[18,2,62],[20,4,1],[24,8,base+_r11g1_entry],[32,8,64],[40,8,0],
    [48,4,0],[52,2,64],[54,2,56],[56,2,2],[58,2,0],[60,2,0],[62,2,0],
    [64,4,1],[68,4,5],[72,8,0],[80,8,base],[88,8,base],[96,8,b.length],[104,8,b.length],[112,8,4096],
    [120,4,0x6474e551],[124,4,6],[128,8,0],[136,8,0],[144,8,0],[152,8,0],[160,8,0],[168,8,16]])field(at,w,v);
}

// Decode the actual bootstrap instructions and cBPF control flow. The
// expected policy is independently reconstructed from the protocol's
// effects, not from the GS emitter or a supplied manifest.
export function checkNativeLinuxEffectBoundary(b,{read=true,memory=false,required=false,effectRules}={}){
  if(b[_r11g1_entry]!==0xb8){
    if(required)_r11g1_invalid("required Linux effect boundary missing");
    return {bodyOffset:_r11g1_entry,isolation:undefined};
  }
  let p=_r11g1_entry;
  function take(...bytes){
    if(!b.subarray(p,p+bytes.length).equals(Buffer.from(bytes)))_r11g1_invalid("effect bootstrap instruction at "+p);
    p+=bytes.length;
  }
  function rel(...op){
    take(...op);
    if(p+4>b.length)_r11g1_invalid("truncated effect relocation");
    const v=b.readInt32LE(p);p+=4;return p+v;
  }
  // prctl(PR_SET_NO_NEW_PRIVS,1,0,0,0); fail closed.
  take(0xb8,157,0,0,0,0xbf,38,0,0,0,0xbe,1,0,0,0,
    0x31,0xd2,0x45,0x31,0xd2,0x45,0x31,0xc0,0x0f,0x05,0x48,0x85,0xc0);
  const firstFail=rel(0x0f,0x85);
  take(0x48,0x83,0xec,16,0x66,0xc7,0x04,0x24);
  if(p+2>b.length)_r11g1_invalid("effect filter size");
  const count=b.readUInt16LE(p);p+=2;
  const filterAt=rel(0x48,0x8d,0x05);
  take(0x48,0x89,0x44,0x24,8);
  // seccomp(SECCOMP_SET_MODE_FILTER,0,&sock_fprog)
  take(0xb8,61,1,0,0,0xbf,1,0,0,0,0x31,0xf6,0x48,0x89,0xe2,0x0f,0x05,0x48,0x85,0xc0);
  const secondFail=rel(0x0f,0x85);
  take(0x48,0x83,0xc4,16);
  const bodyOffset=rel(0xe9);
  if(firstFail!==p||secondFail!==p)_r11g1_invalid("effect bootstrap failure branch");
  take(0xbf,5,0,0,0,0xb8,60,0,0,0,0x0f,0x05,0x0f,0x0b);
  if(filterAt!==p||p+count*8!==bodyOffset||bodyOffset>=b.length)_r11g1_invalid("effect filter or body layout");
  const kill=0x80000000,allow=0x7fff0000;
  const rules=effectRules??[
    ...(read?[{number:0,name:"read",args:[[0,0n]]}]:[]),
    {number:1,name:"write",args:[[0,1n]]},
    ...(memory?[{number:9,name:"mmap",args:[[0,0n],[2,3n],[3,34n],[4,-1n],[5,0n]]}]:[]),
    {number:60,name:"exit",args:[]}
  ];
  const expected=[];
  function equal(offset,value){
    expected.push([0x20,0,0,offset],[0x15,1,0,value],[0x06,0,0,kill]);
  }
  equal(4,0xc000003e);expected.push([0x20,0,0,0]);
  for(const rule of rules){
    const alternatives=rule.alternatives??[rule.args],
      lengths=alternatives.map((args,i)=>args.length*(i===alternatives.length-1?6:4)+1);
    expected.push([0x15,0,lengths.reduce((a,b)=>a+b,0),rule.number]);
    for(let i=0;i<alternatives.length;i++){
      const args=alternatives[i],last=i===alternatives.length-1;
      let remaining=lengths[i];
      for(const [index,value] of args){
        const u=BigInt.asUintN(64,value),at=16+8*index;
        for(const [offset,word] of [[at,Number(u&0xffffffffn)],[at+4,Number(u>>32n)]]){
          if(last)equal(offset,word);
          else{
            // A nonfinal alternative tries the next complete geometry;
            // the final alternative must reject a mismatching argument.
            remaining-=2;expected.push([0x20,0,0,offset],[0x15,0,remaining,word]);
          }
        }
      }
      expected.push([0x06,0,0,allow]);
    }
  }
  expected.push([0x06,0,0,kill]);
  if(count!==expected.length)_r11g1_invalid("effect filter instruction count");
  for(const [op,jt,jf,k] of expected){
    if(b.readUInt16LE(p)!==op||b[p+2]!==jt||b[p+3]!==jf||b.readUInt32LE(p+4)!==k)
      _r11g1_invalid("effect filter instruction at "+p);
    p+=8;
  }
  return {bodyOffset,isolation:{kind:"linux-seccomp-bpf",architecture:"x86_64",noNewPrivileges:true,
    failureExitCode:5,filterOffset:filterAt,filterInstructions:count,bodyOffset,
    setupSystemCalls:["prctl","seccomp"],defaultAction:"kill-process",
    allowed:rules.map(r=>({number:r.number,name:r.name,
      ...(r.alternatives?{alternatives:r.alternatives.map(args=>args.map(([index,value])=>({index,value:String(value)})))}:
        {arguments:r.args.map(([index,value])=>({index,value:String(value)}))})}))}};
}

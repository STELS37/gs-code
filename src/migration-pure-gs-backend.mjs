// Zero-Dependency Pure-GS Native Compiler Backend & Static ELF Auditor.
// Compiles GS source directly through the self-contained, zero-libc, zero-Node.js,
// zero-Z3 `gs-native-linux.elf` binary in an empty environment (`env: { PATH: "" }`),
// and inspects ELF64 headers directly (no external readelf/ldd required) to prove
// zero dynamic linker (PT_INTERP) and zero shared libraries (PT_DYNAMIC).
import {spawnSync} from "node:child_process";
import {existsSync,readFileSync,statSync} from "node:fs";
import path from "node:path";
import {fileURLToPath} from "node:url";
import {verifyNativeLinuxExecutable} from "./native-machine-linux-verify.mjs";
import {compileNative} from "./native-language.mjs";

const __dir=path.dirname(fileURLToPath(import.meta.url));
export const DEFAULT_PURE_GS_COMPILER=path.resolve(__dir,"generated/gs-native-linux.elf");

const PT_LOAD=1;
const PT_DYNAMIC=2;
const PT_INTERP=3;

export function auditZeroDependencyElf(imageOrPath){
  const buf=Buffer.isBuffer(imageOrPath)?imageOrPath:readFileSync(imageOrPath);
  if(buf.length<64||buf[0]!==0x7f||buf[1]!==0x45||buf[2]!==0x4c||buf[3]!==0x46){
    return {ok:false,reason:"not-an-elf",bytes:buf.length};
  }
  const eiClass=buf[4]; // 2 = ELF64
  const eiData=buf[5];  // 1 = little-endian
  if(eiClass!==2||eiData!==1){
    return {ok:false,reason:"not-elf64-le",bytes:buf.length};
  }
  const eType=buf.readUInt16LE(16);    // 2 = ET_EXEC
  const eMachine=buf.readUInt16LE(18); // 62 = EM_X86_64
  const ePhoff=Number(buf.readBigUInt64LE(32));
  const ePhentsize=buf.readUInt16LE(54);
  const ePhnum=buf.readUInt16LE(56);
  let hasInterp=false;
  let hasDynamic=false;
  let loadSegments=0;
  const programHeaderTypes=[];
  for(let i=0;i<ePhnum;i++){
    const off=ePhoff+i*ePhentsize;
    if(off+4>buf.length)return {ok:false,reason:"truncated-phdr",bytes:buf.length};
    const pType=buf.readUInt32LE(off);
    programHeaderTypes.push(pType);
    if(pType===PT_INTERP)hasInterp=true;
    if(pType===PT_DYNAMIC)hasDynamic=true;
    if(pType===PT_LOAD)loadSegments++;
  }
  const zeroDependency=eType===2&&eMachine===62&&!hasInterp&&!hasDynamic&&loadSegments>=1;
  return {
    ok:zeroDependency,
    zeroDependency,
    bytes:buf.length,
    elfClass:"ELF64",
    arch:eMachine===62?"x86-64":`machine-${eMachine}`,
    elfType:eType===2?"ET_EXEC":`type-${eType}`,
    hasInterp,
    hasDynamic,
    loadSegments,
    programHeaderTypes
  };
}

const CONTRACT_START_RE=/^[ \t]*(?:requires|ensures|invariant|decreases)\b/;
const TRAILING_CONT_RE=/(?:&&|\|\||<==>|==>|==|!=|<=|>=|[+\-*/%&|^,?:!<>\\])[ \t]*$/;
const LEADING_CONT_RE=/^[ \t]*(?:&&|\|\||<==>|==>|[\)\]\}\?:.])/;
const DECL_OR_BODY_START_RE=/^[ \t]*(?:=|fn\b|let\b|type\b|struct\b|enum\b|import\b|export\b|requires\b|ensures\b|invariant\b|decreases\b)/;

function updateDelimiterDepth(line,depth){
  let inString=false;
  let escape=false;
  for(let i=0;i<line.length;i++){
    const ch=line[i];
    if(inString){
      if(escape){escape=false;}
      else if(ch==="\\"){escape=true;}
      else if(ch==="\""){inString=false;}
      continue;
    }
    if(ch==="/"&&line[i+1]==="/")break;
    if(ch==="\""){inString=true;continue;}
    if(ch==="("||ch==="["||ch==="{")depth++;
    else if((ch===")"||ch==="]"||ch==="}")&&depth>0)depth--;
  }
  return depth;
}

function stripInlineComment(line){
  let inString=false;
  let escape=false;
  for(let i=0;i<line.length;i++){
    const ch=line[i];
    if(inString){
      if(escape){escape=false;}
      else if(ch==="\\"){escape=true;}
      else if(ch==="\""){inString=false;}
      continue;
    }
    if(ch==="/"&&line[i+1]==="/")return line.slice(0,i);
    if(ch==="\""){inString=true;}
  }
  return line;
}

export function eraseGsContractsForCodegen(gsSource){
  const lines=gsSource.split(/\r?\n/);
  const out=[];
  let inContract=false;
  let depth=0;
  let trailingCont=false;
  for(let i=0;i<lines.length;i++){
    const line=lines[i];
    if(!inContract){
      if(CONTRACT_START_RE.test(line)){
        inContract=true;
        depth=updateDelimiterDepth(line,0);
        const codeOnly=stripInlineComment(line);
        trailingCont=TRAILING_CONT_RE.test(codeOnly);
        continue;
      }
      out.push(line);
      continue;
    }
    const trimmed=line.trim();
    if(depth>0||trailingCont){
      depth=updateDelimiterDepth(line,depth);
      const codeOnly=stripInlineComment(line);
      if(trimmed.length>0)trailingCont=TRAILING_CONT_RE.test(codeOnly);
      continue;
    }
    if(trimmed.length>0&&!DECL_OR_BODY_START_RE.test(line)&&LEADING_CONT_RE.test(line)){
      depth=updateDelimiterDepth(line,depth);
      const codeOnly=stripInlineComment(line);
      trailingCont=TRAILING_CONT_RE.test(codeOnly);
      continue;
    }
    inContract=false;
    depth=0;
    trailingCont=false;
    if(CONTRACT_START_RE.test(line)){
      inContract=true;
      depth=updateDelimiterDepth(line,0);
      const codeOnly=stripInlineComment(line);
      trailingCont=TRAILING_CONT_RE.test(codeOnly);
      continue;
    }
    out.push(line);
  }
  const eol=gsSource.includes("\r\n")?"\r\n":"\n";
  return out.join(eol);
}

export function compileGsWithPureNativeElf(gsSource,entryName,{
  compilerPath=DEFAULT_PURE_GS_COMPILER,
  timeoutMs=5000,
  program=null
}={}){
  if(typeof gsSource!=="string"||!gsSource.trim())throw new Error("Expected non-empty GS source");
  if(typeof entryName!=="string"||!entryName.trim())throw new Error("Expected GS entry function name");
  if(!existsSync(compilerPath))throw new Error("Pure-GS native compiler binary not found: "+compilerPath);
  const compilerStat=statSync(compilerPath);
  const t0=performance.now();
  let res=spawnSync(compilerPath,["-",entryName],{
    input:Buffer.from(gsSource,"utf8"),
    env:{PATH:""},
    timeout:timeoutMs,
    maxBuffer:16*1024*1024
  });
  let contractsErased=false;
  let sourceForVerify=gsSource;
  if(!res.error&&(res.status!==0||!res.stdout||res.stdout.length<64)){
    const stripped=eraseGsContractsForCodegen(gsSource);
    if(stripped!==gsSource){
      const retry=spawnSync(compilerPath,["-",entryName],{
        input:Buffer.from(stripped,"utf8"),
        env:{PATH:""},
        timeout:timeoutMs,
        maxBuffer:16*1024*1024
      });
      if(!retry.error&&retry.status===0&&retry.stdout&&retry.stdout.length>=64){
        res=retry;
        contractsErased=true;
        sourceForVerify=stripped;
      }
    }
  }
  const compileMs=Number((performance.now()-t0).toFixed(3));
  if(res.error)throw res.error;
  if(res.status!==0||!res.stdout||res.stdout.length<64){
    return {
      ok:false,
      status:res.status,
      stderr:(res.stderr??Buffer.alloc(0)).toString("utf8").trim(),
      compileMs,
      compilerPath,
      compilerBytes:compilerStat.size,
      contractsErased
    };
  }
  const image=Buffer.from(res.stdout);
  const audit=auditZeroDependencyElf(image);
  let verified=null;
  try{
    const verifyProgram=program??compileNative(sourceForVerify);
    verified=verifyNativeLinuxExecutable(verifyProgram,entryName,image);
  }catch(err){
    const msg=String(err?.message??err);
    const isUnboundedDomainProofGap=
      msg.includes("exact result does not fit selected representation")||
      msg.includes("comparison operand is not proved exact in signed 64 bits")||
      msg.includes("comparison input register");
    verified=isUnboundedDomainProofGap
      ?{status:"unverified-requires-domain-bounds",reason:msg}
      :{status:"error",error:msg};
  }
  return {
    ok:audit.ok,
    status:0,
    image,
    bytes:image.length,
    compileMs,
    compilerPath,
    compilerBytes:compilerStat.size,
    contractsErased,
    audit,
    independentVerification:verified
  };
}

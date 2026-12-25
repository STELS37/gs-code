// Shared transport for the freestanding GS source compiler. The host
// conveys original source bytes or exact UTF-16 coordinates and links
// independently checked bytes.
import {readFileSync} from "node:fs";
import {createHash} from "node:crypto";
import {spawnSync} from "node:child_process";
import {compileNative,validateNativeProgram} from "./native-language.mjs";
import {renderNativeSource,renderNativeDeclaration} from "./native-source.mjs";
import {indexNativeModule} from "./native-module-index.mjs";
import {nativeExpressionTokenBuffer} from "./native-parser-graph.mjs";
import {compileNativeLinuxFrontend} from "./native-machine-linux-frontend.mjs";
import {verifyNativeLinuxFrontend} from "./native-machine-linux-frontend-verify.mjs";
import {linuxExecutableDomain,lowerLinuxBoolReturn} from "./native-machine-linux-domain.mjs";
import {withCheckedNativeImageFile,withNativeImageDescriptor} from "./native-resident.mjs";
import {nativeSourceCompilerModule,readSelfhostSource} from "./selfhost/modules.mjs";
import {manifest as scalarLinkReceipt} from "../scripts/legacy-archive/generated/native-elf-scalar-link-linux.mjs";
import {verifyNativeLinuxExecutable} from "./native-machine-linux-verify.mjs";

export class NativeSourceProjectionUnsupported extends Error {}
const fail=message=>{throw new Error("GS source Linux compiler: "+message);};
const unsupported=message=>{throw new NativeSourceProjectionUnsupported("GS source Linux compiler: "+message);};
const seedFile=new URL("./generated/native-source-compiler-linux.elf",import.meta.url),
  seedReceipt=new URL("./generated/native-source-compiler-linux.json",import.meta.url),
  unifiedMode="compiler-unified";
let liveCompiler;
const digest=value=>createHash("sha256").update(value).digest("hex");
const hash=value=>typeof value==="string"&&/^[0-9a-f]{64}$/.test(value);

// The installed image is the common source compiler, not a per-request
// host-generated frontend. In a live development tree a changed GS
// source closure is rebuilt by the existing stage-0 bootstrap until its
// new seed is published. A malformed receipt or image is never a reason
// to substitute another executable.
function withUnifiedCompiler(consume){
  const source=readSelfhostSource(nativeSourceCompilerModule),sourceHash=digest(source);
  let receipt;
  try{receipt=JSON.parse(readFileSync(seedReceipt,"utf8"));}
  catch(error){if(error.code!=="ENOENT")throw error;}
  if(receipt!==undefined){
    const {manifest:m}=receipt??{};
    if(!hash(receipt?.sourceHash)||m?.schema!=="gs-code/native-linux-frontend-v1"||m.status!=="reproduced"||
      m.target!=="linux-x86_64-elf"||m.options?.mode!==unifiedMode||!hash(m.imageHash)||!hash(m.semanticHash)||
      !Number.isSafeInteger(m.bytes)||m.bytes<=0||!Number.isSafeInteger(m.input?.maximumUnits)||m.input.maximumUnits<0)
      fail("invalid source compiler bootstrap receipt");
    if(receipt.sourceHash===sourceHash){
      return withCheckedNativeImageFile(seedFile,m.imageHash,m.bytes,fd=>consume(fd,m,true));
    }
  }
  if(liveCompiler?.sourceHash!==sourceHash){
    const artifact=compileNativeLinuxFrontend(compileNative(source),{mode:unifiedMode,isolate:true});
    liveCompiler={sourceHash,artifact};
  }
  const {image,manifest}=liveCompiler.artifact;
  return withNativeImageDescriptor(image,fd=>consume(fd,manifest,true));
}

export function nativeSourceTransport(input,source,{explicitResultTypes=false}={}){
  const program=typeof input==="string"?compileNative(input):validateNativeProgram(input);
  let text=source??(typeof input==="string"?input:renderNativeSource(program));
  if(typeof text!=="string"||compileNative(text,{schema:program.schema}).semanticHash!==program.semanticHash)
    fail("source transport differs from the original program");
  const tokens=nativeExpressionTokenBuffer(text);
  let index=indexNativeModule(text,tokens);
  // The source compiler's observation ABI needs the logical result type
  // before lowering the demanded coordinate. Fill only omitted signatures
  // from the already validated program, preserving every authored body.
  if(explicitResultTypes&&index.declarations.some(d=>!d.resultType)){
    const byName=new Map(program.functions.map(f=>[f.name,f]));
    for(const declaration of index.declarations.slice().reverse()){
      if(declaration.resultType)continue;
      const resultType=byName.get(declaration.name)?.resultType;
      const at=Number(tokens[8+7*(declaration.signatureEnd-1)+6]);
      if(!resultType||!Number.isSafeInteger(at)||at<1||text[at-1]!==")")
        fail("cannot restore the inferred source result type");
      text=text.slice(0,at)+" -> "+resultType+text.slice(at);
    }
    if(compileNative(text,{schema:program.schema}).semanticHash!==program.semanticHash)
      fail("explicit source result types differ from the original program");
    index=indexNativeModule(text);
  }
  return {program,source:text,index};
}

export function withNativeSourceCompiler(mode,compilerImage,consume){
  if(!["compiler","compiler-observe","compiler-region","compiler-inventory"].includes(mode))fail("invalid source compiler mode");
  const observe=mode==="compiler-observe",inventory=mode==="compiler-inventory";
  function execute(fd,manifest,unified){
    const maximum=manifest.input.maximumUnits;
    return consume((text,ordinal,observation,{executable=false,isolate=false}={})=>{
      if(typeof executable!=="boolean"||typeof isolate!=="boolean"||executable&&(!unified||mode==="compiler-region"||inventory)||isolate&&!executable)
        fail("invalid source compiler output selection");
      if(typeof text!=="string"||!Number.isSafeInteger(ordinal)||ordinal<0||
        (observe?(!Number.isSafeInteger(observation)||observation<0):observation!==undefined))
        fail("invalid source compiler request");
      if(text.length>maximum||ordinal>maximum||(observe&&observation>maximum))
        unsupported("source exceeds compiler geometry");
      // Ordinary source files take the native UTF-8 decoder. Exact
      // UTF-16 is retained for authored isolated code units or a source
      // whose UTF-8 byte count exceeds the admitted arena geometry.
      const utf8=unified&&text.isWellFormed()&&Buffer.byteLength(text,"utf8")<=maximum?Buffer.from(text,"utf8"):null;
      const header=unified?32:observe?24:16,input=Buffer.alloc(header+(utf8?utf8.length:4*text.length));
      input.writeBigUInt64LE(BigInt(utf8?utf8.length:text.length));input.writeBigUInt64LE(BigInt(ordinal),8);
      if(unified){
        input.writeBigInt64LE(observe?BigInt(observation):mode==="compiler-region"?-2n:-1n,16);
        input.writeBigUInt64LE(BigInt((utf8?1:0)+(inventory?6:executable?(isolate?4:2):0)),24);
      }else if(observe)input.writeBigUInt64LE(BigInt(observation),16);
      if(utf8)utf8.copy(input,header);else for(let i=0;i<text.length;i++)input.writeInt32LE(text.charCodeAt(i),header+4*i);
      const result=spawnSync("/proc/self/fd/3",[],{input,stdio:["pipe","pipe","pipe",fd],env:{PATH:""},timeout:30000,maxBuffer:inventory?4*(38+37*text.length):executable?69632:65536});
      // Exit 3 is the compiler's explicit semantic/geometry rejection.
      // I/O, signals, timeouts, malformed output and failed independent
      // verification are not interchangeable with unsupported projection.
      if(!result.error&&result.status===3&&result.stdout.length===0)
        unsupported("native compiler rejected declaration "+ordinal+" (status 3)");
      if(result.error||result.status!==0)fail("native compiler rejected declaration "+ordinal+
        " (status "+result.status+", "+(result.error?.message??result.signal??"no diagnostic")+")");
      return result.stdout;
    });
  }
  if(compilerImage===undefined)return withUnifiedCompiler(execute);
  // Explicit historical compiler images keep their independently decoded
  // mode-specific wire contracts for reproducible existing callers.
  const image=Buffer.from(compilerImage),manifest=verifyNativeLinuxFrontend(undefined,image,{mode:inventory?"compiler-unified":mode,isolate:inventory?true:undefined});
  return withNativeImageDescriptor(image,fd=>execute(fd,manifest,inventory));
}

// Read the compact native inventory without compiling the authored source
// on the host. This validates the transport and closed named edges, not
// the complete source contracts or the eventual machine projection.
export function decodeNativeSourceInventory(bytes,{sourceUnits}={}){
  const b=Buffer.isBuffer(bytes)?bytes:Buffer.from(bytes);
  if(b.length<32||b.length%4!==0)fail("invalid inventory extent");
  const get=i=>b.readInt32LE(4*i);
  const definitions=get(2),rows=get(3),root=get(4),words=get(5),units=get(6);
  if(get(0)!==61423||get(1)!==1||get(7)!==0||words!==b.length/4||
    units<1||sourceUnits!==undefined&&units!==sourceUnits||
    definitions<1||definitions>units+2||rows<1||rows>2*units||
    root<2||root>units+1||words!==8+15*definitions+11*rows)
    fail("invalid inventory header");
  const bySymbol=new Map(),edges=[];
  let cursor=8,total=0;
  for(let i=0;i<definitions;i++){
    if(cursor+15>words)fail("truncated inventory declaration");
    const symbol=get(cursor),start=get(cursor+1),end=get(cursor+2),count=get(cursor+5),
      localRoot=get(cursor+6),arity=get(cursor+7),resultType=get(cursor+8),at=cursor+15;
    if(symbol<2||symbol>units+1||bySymbol.has(symbol)||get(cursor+3)!==2||
      start<1||end<start||end>2*units||get(cursor+4)!==at||
      count<1||localRoot<1||localRoot>count||arity<0||arity>6||
      resultType<0||resultType>6||at+11*count>words||
      Array.from({length:arity},(_,j)=>get(cursor+9+j)).some(t=>t<1||t>6))
      fail("invalid inventory declaration");
    bySymbol.set(symbol,{symbol,start,end,count,root:localRoot,arity,resultType,at});
    for(let j=0;j<count;j++){
      const offset=at+11*j,op=get(offset);
      if(op===60)fail("unresolved inventory iteration reference");
      if(op!==19&&op!==61)continue;
      const callee=get(offset+1),argc=get(offset+2);
      if(argc<0||argc>6||op===61&&argc<2)fail("invalid inventory call arity");
      for(let k=0;k<argc;k++){
        const arg=get(offset+3+k);
        if(arg<1||arg>j||get(at+11*(arg-1))===0)fail("invalid inventory call operand");
      }
      edges.push({from:symbol,to:callee,arity:argc,iteration:op===61});
    }
    cursor=at+11*count;total+=count;
  }
  if(cursor!==words||total!==rows||!bySymbol.has(root)||
    edges.some(e=>bySymbol.get(e.to)?.arity!==e.arity))fail("unclosed inventory");
  return {schema:"gs-code/native-source-inventory-v1",sourceUnits:units,definitions,rows,root,words,
    declarations:[...bySymbol.values()],edges};
}

export function compileNativeSourceInventory(source,ordinal,{compilerImage}={}){
  return withNativeSourceCompiler("compiler-inventory",compilerImage,run=>{
    const bytes=run(source,ordinal);
    const inventory=decodeNativeSourceInventory(bytes,{sourceUnits:source.length});
    return {bytes,inventory};
  });
}

// The host only transmits the kernel regions and their extents. All ELF
// fields, instruction templates, relocations and final byte packing are
// executed by the checked GS bootstrap image.
function linkNativeSourceScalar(arity,computation,admission,isolate){
  const code=Buffer.from(computation),guard=Buffer.from(admission??[]),
    codeWords=Math.ceil(code.length/4),guardWords=Math.ceil(guard.length/4),
    capacity=10+Math.ceil((code.length+guard.length+4096)/4),
    input=Buffer.alloc(56+4*(codeWords+guardWords));
  [capacity,codeWords,guardWords,arity,code.length,guard.length,isolate?1:0]
    .forEach((n,i)=>input.writeBigUInt64LE(BigInt(n),8*i));
  code.copy(input,56);guard.copy(input,56+4*codeWords);
  const file=new URL("./generated/native-elf-scalar-link-linux.elf",import.meta.url),
    result=withCheckedNativeImageFile(file,scalarLinkReceipt.imageHash,scalarLinkReceipt.bytes,
      fd=>spawnSync("/proc/self/fd/3",[],{input,stdio:["pipe","pipe","pipe",fd],env:{PATH:""},
        timeout:30000,maxBuffer:4*capacity}));
  if(result.error||result.status!==0)fail("native scalar linker failed (status "+result.status+", "+
    (result.error?.message??result.signal??"no diagnostic")+")");
  return result.stdout;
}

// The computation and admission both originate in the source compiler.
// The canonical verifier decodes the final ELF and checks its semantics;
// a successful native compilation alone is not evidence of correctness.
export function compileNativeLinuxSourceScalar(input,name,{source:originalSource,compilerImage,proofCacheDir,isolate=false,observation}={}){
  if(typeof isolate!=="boolean")fail("invalid isolation option");
  const {program:lowered,entryName,boolReturn}=observation===undefined?lowerLinuxBoolReturn(input,name):{program:input,entryName:name,boolReturn:false};
  const {program,source,index}=nativeSourceTransport(lowered,boolReturn?undefined:originalSource,{explicitResultTypes:observation!==undefined});
  const {fn,guard}=linuxExecutableDomain(program,entryName,{observation});
  const ordinal=index.declarations.findIndex(d=>d.name===entryName);
  if(ordinal<0)fail("missing source declaration "+entryName);
  const guardSource=guard?renderNativeDeclaration(guard.functions[0],{bindings:true,inferReturn:false}):null;
  if(guard&&compileNative(guardSource,{schema:guard.schema}).semanticHash!==guard.semanticHash)
    fail("source admission differs from the canonical typed guard");
  const mode=observation===undefined?"compiler":"compiler-observe";
  // The original scalar signature establishes the exact native entry ABI.
  // For other signatures the existing admitted-kernel linker still owns
  // input projection and checks. Both paths retain independent verification.
  const original=program.functions.find(f=>f.name===entryName);
  const direct=compilerImage===undefined&&!guard&&!original.requires.length&&original.parameters.every(p=>p.type==="int");
  return withNativeSourceCompiler(mode,compilerImage,run=>{
    const admission=guard?run(guardSource,0,observation===undefined?undefined:0):null,
      image=direct?run(source,ordinal,observation,{executable:true,isolate}):
        linkNativeSourceScalar(fn.parameters.length,run(source,ordinal,observation),admission,isolate),
      manifest=verifyNativeLinuxExecutable(boolReturn?input:program,name,image,{proofCacheDir,isolate,observation});
    if(guard&&manifest.admission?.evidence.status!=="verified")fail("admission was not verified");
    return {image,manifest};
  });
}

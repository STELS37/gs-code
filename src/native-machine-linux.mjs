import { compileNativeMachine, compileNativeSelfhostImage } from "./native-machine.mjs";
import { verifyNativeLinuxExecutable, sourceRegionResult, linuxBorrowedRegionPlan, checkLinuxRegionImage, checkNativeLinuxElfHeader } from "./native-machine-linux-verify.mjs";
import { validateNativeProgram, compileNative, runNativeProgram, nativeDependencies } from "./native-language.mjs";
import { machineFunction, isMachineControlRegion, MachineLoweringUnsupported } from "./native-machine-domain.mjs";
import { renderNativeDeclaration, renderNativeSource } from "./native-source.mjs";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { nativeFunctions as elf } from "../scripts/legacy-archive/generated/native-elf.mjs";
import { spawnSync } from "node:child_process";
import { indexNativeModule } from "./native-module-index.mjs";
import { nativeExpressionTokenBuffer } from "./native-parser-graph.mjs";
import { compileNativeLinuxFrontend, verifyNativeLinuxFrontend } from "./native-machine-linux-frontend.mjs";
import { withCheckedNativeImageFile, withNativeImageDescriptor } from "./native-deployment.mjs";
import { nativeSourceCompilerModule, readSelfhostSource, nativeHttpServerModule } from "./selfhost/modules.mjs";
import { manifest as scalarLinkReceipt } from "../scripts/legacy-archive/generated/native-elf-scalar-link-linux.mjs";
import { nativeFunctions as gs, nativeFunctions as record } from "../scripts/legacy-archive/generated/native-elf-record.mjs";
import { mapNativeExpressionGraph } from "./native-expression-graph.mjs";
import { compileNativeRecordBuffer, projectNativeRecordCrypto } from "./native-record-buffer.mjs";

// Link verified GS kernels into an ELF64 image. All executable container
// fields and entry fragments come from the self-host GS module.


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

// --- merged from src/native-machine-linux-domain.mjs (R9) ---
// Derive the admission computation directly from the original typed graph.
// The existing machine verifier, not a host range approximation, checks it.

export function lowerLinuxBoolReturn(input,name){
  const program=validateNativeProgram(input);
  const target=program.functions.find(f=>f.name===name);
  if(!target||target.resultType!=="bool")return {program,entryName:name,boolReturn:false,originalSemanticHash:program.semanticHash};
  const literal=(type,value)=>({op:"literal",type,value});
  const existing=new Set(program.functions.map(f=>f.name));
  let entryName=name+"__bool_abi";
  while(existing.has(entryName))entryName+="_";
  const callArgs=target.parameters.map(p=>({op:"var",type:p.type,name:p.name}));
  const wrapper={
    name:entryName,
    parameters:target.parameters,
    resultType:"int",
    requires:target.requires,
    ensures:[],
    body:{
      op:"if",
      type:"int",
      args:[
        {op:"call",type:"bool",callee:name,args:callArgs},
        literal("int","1"),
        literal("int","0")
      ]
    }
  };
  const lowered=validateNativeProgram({schema:program.schema,functions:[...program.functions,wrapper]});
  return {program:lowered,entryName,boolReturn:true,originalSemanticHash:program.semanticHash};
}

export function linuxExecutableDomain(input,name,{observation}={}){
  const original=validateNativeProgram(input);
  const {program,entryName,boolReturn,originalSemanticHash}=observation===undefined
    ?lowerLinuxBoolReturn(original,name)
    :{program:original,entryName:name,boolReturn:false,originalSemanticHash:original.semanticHash};
  const {fn,fixedProjection}=machineFunction(program,entryName,"x86_64-sysv",{observation});
  if(!fn.requires.length)return {program,fn,entryName,fixedProjection,guard:null,boolReturn,originalSemanticHash};
  if(!fn.requires.every(isMachineControlRegion))
    throw new MachineLoweringUnsupported("Standalone Linux admission needs machine-lowerable exact requirements");
  const literal=(type,value)=>({op:"literal",type,value});
  const predicate=fn.requires.reduce((a,b)=>({op:"and",type:"bool",args:[a,b]}));
  const guardName="gs_linux_admission";
  const declaration={name:guardName,parameters:fn.parameters,resultType:"int",requires:[],ensures:[],
    body:{op:"if",type:"int",args:[predicate,literal("int","1"),literal("int","0")]}};
  const guard=validateNativeProgram({schema:program.schema,functions:[declaration]});
  return {program,fn,entryName,fixedProjection,guard,guardName,boolReturn,originalSemanticHash};
}

// --- merged from src/native-machine-linux-borrowed.mjs (R9) ---
// Build a source-owned region kernel and its total admission guard in
// the same freestanding compiler. The host links checked entry fragments;
// neither the computation nor the guard is emitted by the record backend.

const fail=message=>{throw new Error("GS source Linux region: "+message);};
export function compileNativeLinuxBorrowed(input,name,{isolate=false,compilerImage,source:originalSource,enableSpans=true}={}){
  if(typeof isolate!=="boolean")fail("invalid isolation option");
  const {program:original,source,index}=nativeSourceTransport(input,originalSource);
  const plan=linuxBorrowedRegionPlan(original,name,{enableSpans}),
    {program,fn,guardName,borrowed}=plan,
    ordinal=index.declarations.findIndex(d=>d.name===name);
  if(ordinal<0)fail("missing source declaration");
  let guardSource;
  if(guardName){
    const clauses=index.declarations[ordinal].clauses.filter(c=>c.kind==="requires");
    if(clauses.length!==fn.requires.length)fail("source requirement inventory differs");
    const condition=clauses.map(c=>"("+source.slice(c.sourceStart,c.sourceEnd)+")").join(" && ");
    // Reuse the canonical declaration's exact logical parameter types.
    // Source coordinates preserve lexical bindings inside requirements.
    guardSource=source+"\nfn "+guardName+"("+fn.parameters.map(p=>p.name+":"+p.type).join(",")+
      ")->int=("+condition+")?1:0;\n";
    const actual=compileNative(guardSource,{schema:program.schema}).functions.find(f=>f.name===guardName),
      expected=borrowed.guardProgram.functions.find(f=>f.name===guardName);
    if(!actual||actual.semanticHash!==expected.semanticHash)
      fail("source admission does not match the canonical typed guard");
  }
  const output=borrowed.output;
  let outputSource;
  if(output){
    // Project the exact typed result, rather than invoking the source
    // function anew with a different contract or guessing its shape.
    const names=output.demandNames;
    const declarations=names.map(n=>output.program.functions.find(f=>f.name===n));
    const clauses=index.declarations[ordinal].clauses,
      body=clauses.find(c=>c.kind==="body");
    // Preserve the original lexical expression, including match arms.
    // Rendering its lowered graph can introduce synthetic inactive
    // payloads and lose source constructs the freestanding compiler
    // already handles. The typed hash still checks every projection.
    const render=f=>{
      if(!body||f.name!==output.lengthName&&f.name!==output.elementName)return renderNativeDeclaration(f,{bindings:true});
      const expression="("+source.slice(body.sourceStart,body.sourceEnd)+")",
        requires=clauses.filter(c=>c.kind==="requires").map(c=>
          " requires "+source.slice(c.sourceStart,c.sourceEnd)).join("");
      const demand=f.name===output.lengthName?
        (output.width===8?"ints_len":"text_len")+"("+expression+")":
        (output.width===8?"ints_get":"text_at")+"("+expression+", "+output.indexName+
          (output.width===8?", 0":"")+")";
      return "fn "+f.name+"("+f.parameters.map(p=>p.name+":"+p.type).join(",")+
        ")->int"+requires+" = "+demand+";";
    };
    outputSource=source+"\n"+declarations.map(render).join("\n")+"\n";
    const actual=compileNative(outputSource,{schema:program.schema});
    if(declarations.some(f=>actual.functions.find(g=>g.name===f.name)?.semanticHash!==f.semanticHash))
      fail("output demand source differs from canonical projection");
  }
  return withNativeSourceCompiler("compiler-region",compilerImage,run=>{
    const admission=guardName?run(guardSource,index.declarations.length):Buffer.alloc(0),
      parts=[admission],entrypoints={...(guardName?{[guardName]:0}:{})};
    let at=admission.length;
    const names=output?.demandNames??[name];
    for(const [i,demand] of names.entries()){
      const bytes=output?run(outputSource,index.declarations.length+i):run(source,ordinal);
      entrypoints[i===0?name:demand]=at;parts.push(bytes);at+=bytes.length;
    }
    // The independent decoder derives all actual call boundaries.
    const kernel={bytes:Buffer.concat(parts),entrypoints};
    const image=linkLinuxRegionPlan({...plan,kernel},{isolate});
    const manifest=checkLinuxRegionImage(plan,image,{isolate});
    if(isolate&&!manifest.runtime.isolation)fail("requested effect boundary was not established");
    return {image,manifest};
  });
}

// --- merged from src/native-machine-linux-clock.mjs (R10) ---
// Bootstrap linking for the GS-authored Linux clock protocol. No host clock,
// host sleep, C compiler, dynamic loader or generated JavaScript is executed
// by the resulting ELF. Use the shared ELF container and relative linker.

const modes=Object.freeze({snapshot:0,"sleep-monotonic":1,"sleep-boottime":2,"calendar-input":3});
const digest=bytes=>createHash("sha256").update(bytes).digest("hex");
export function compileNativeLinuxClockExecutable({operation="snapshot",isolate=true}={}){
  if(!Object.hasOwn(modes,operation))throw new Error("GS clock: unknown operation");
  if(typeof isolate!=="boolean")throw new Error("GS clock: expected boolean isolation");
  const source=["elf.gs","elf-clock.gs"].map(name=>readFileSync(new URL("./selfhost/"+name,import.meta.url),"utf8")).join("\n");
  const program=compileNative(source),mode=BigInt(modes[operation]),wait=mode===1n||mode===2n;
  const call=(name,args={})=>runNativeProgram(program,name,args);
  const link=createLinuxTemplateLinker(),clock=call("clock_sleep_id",{mode});
  for(const step of call("clock_plan",{mode})){
    switch(Number(step)){
      case 0:link.emit(call("elf_frame"));break;
      case 1:link.emit(call("clock_get",{clock:0n,offset:0n}),"clock-error");break;
      case 2:link.emit(call("clock_get",{clock:1n,offset:16n}),"clock-error");break;
      case 3:link.emit(call("clock_get",{clock:7n,offset:32n}),"clock-error");break;
      case 4:link.emit(call("clock_transfer",{n:48n,fd:1n}),"io-error");break;
      case 5:link.emit(call("elf_exit",{status:0n}));break;
      case 6:link.mark("io-error");link.emit(call("elf_exit",{status:2n}));break;
      case 7:link.mark("invalid");link.emit(call("elf_exit",{status:3n}));break;
      case 8:link.mark("clock-error");link.emit(call("elf_exit",{status:6n}));break;
      case 10:link.emit(call("clock_transfer",{n:16n,fd:0n}),"io-error");break;
      case 11:link.emit(call("clock_validate"),"invalid","invalid");break;
      case 12:link.mark("sleep");link.emit(call("clock_sleep",{clock}),"sleep","clock-error");break;
      case 13:link.emit(call("clock_get",{clock,offset:0n}),"clock-error");break;
      case 14:link.emit(call("clock_transfer",{n:16n,fd:1n}),"io-error");break;
      case 20:link.emit(call("clock_get",{clock:0n,offset:8n}),"clock-error");break;
      case 21:link.emit(call("clock_calendar_header"));break;
      case 22:link.emit(call("clock_transfer",{n:24n,fd:1n}),"io-error");break;
      default:throw new Error("GS clock: unknown source-owned entry operation");
    }
  }
  const base=call("elf_effect_filter",{read:wait,memory:false});
  const effectWords=call("clock_effect_filter",{base,wait});
  const image=buildNativeLinuxElf(link.finish(),{isolate,read:wait,effectWords});
  return {image,manifest:{schema:"gs-code/native-linux-clock-v1",operation,target:"linux-x86_64-elf",
    bytes:image.length,sourceSha256:digest(source),imageSha256:digest(image),
    input:wait?{bytes:16,encoding:"i64le-seconds,i64le-nanoseconds",clock:operation.slice(6),absolute:true}:{bytes:0},
    output:mode===3n?{bytes:24,encoding:"u64le-workspace,i64le-seconds,i64le-nanoseconds",clock:"realtime",workspace:40}:wait?{bytes:16,encoding:"i64le-seconds,i64le-nanoseconds",clock:operation.slice(6)}:
      {bytes:48,encoding:"three-timespec-i64le",clocks:["realtime","monotonic","boottime"],sampling:"sequential"},
    exitCodes:{success:0,ioFailure:2,invalidTimespec:3,isolationFailure:5,clockFailure:6},
    runtime:{interpreter:false,dynamicLinker:false,libc:false,
      systemCalls:wait?["read","clock_nanosleep","clock_gettime","write","exit"]:["clock_gettime","write","exit"],
      isolation:isolate?{kind:"linux-seccomp-bpf",noNewPrivileges:true}:null}}};
}
export function verifyNativeLinuxClockExecutable(image,options={}){
  const expected=compileNativeLinuxClockExecutable(options);
  if(!(image instanceof Uint8Array)||!Buffer.from(image).equals(expected.image))
    throw new Error("GS clock: image differs from source-owned protocol replay");
  return {...expected.manifest,status:"reproduced"};
}

// --- Merged from src/native-machine-linux.mjs (GS-CODE-RETIRE-ROOT-MJS-MASS-CLUSTER-R12) ---
// Shared container packing. The ELF header is authored in GS; the host
// only serializes checked field widths and links explicit relative holes.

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

export function buildNativeLinuxElf(code,{isolate=false,read=true,memory=false,effectWords}={}){
  if(typeof isolate!=="boolean")throw new Error("Expected a boolean Linux isolation selection");
  if(isolate){
    // GS emits both the syscall filter and the entry instructions. The
    // linker only packs the declared field widths and resolves labels.
    const words=effectWords??elf.elf_effect_filter(read,memory);
    if(!words.length||words.length%4||words.length/4>255)throw new Error("Invalid GS effect filter extent");
    const filter=Buffer.alloc(words.length*2);
    for(let i=0;i<words.length;i+=4){
      const [op,jt,jf,k]=words.slice(i,i+4).map(Number),at=i*2;
      filter.writeUInt16LE(op,at);filter.writeUInt8(jt,at+2);
      filter.writeUInt8(jf,at+3);filter.writeUInt32LE(k,at+4);
    }
    const link=createLinuxTemplateLinker();
    link.emit(elf.elf_effect_setup(),"fail",words.length/4,"filter","fail","body");
    link.mark("fail");link.emit(elf.elf_exit(5n));
    link.mark("filter");link.append(filter);
    link.mark("body");link.append(code);
    code=link.finish();
  }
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
export function linkNativeLinuxScalar(arity,computation,admission,{isolate=false}={}){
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
  return buildNativeLinuxElf(link.finish(),{isolate,read:arity>0});
}

// --- Merged from src/native-machine-linux.mjs (GS-CODE-RETIRE-ROOT-MJS-MASS-CLUSTER-R13) ---
// Shared transport for the freestanding GS source compiler. The host
// conveys original source bytes or exact UTF-16 coordinates and links
// independently checked bytes.

export class NativeSourceProjectionUnsupported extends Error {}
const _r13g1_fail=message=>{throw new Error("GS source Linux compiler: "+message);};
const unsupported=message=>{throw new NativeSourceProjectionUnsupported("GS source Linux compiler: "+message);};
const seedFile=new URL("./generated/native-source-compiler-linux.elf",import.meta.url),
  seedReceipt=new URL("./generated/native-source-compiler-linux.json",import.meta.url),
  unifiedMode="compiler-unified";
let liveCompiler;
const _r13g1_digest=value=>createHash("sha256").update(value).digest("hex");
const hash=value=>typeof value==="string"&&/^[0-9a-f]{64}$/.test(value);

// The installed image is the common source compiler, not a per-request
// host-generated frontend. In a live development tree a changed GS
// source closure is rebuilt by the existing stage-0 bootstrap until its
// new seed is published. A malformed receipt or image is never a reason
// to substitute another executable.
function withUnifiedCompiler(consume){
  const source=readSelfhostSource(nativeSourceCompilerModule),sourceHash=_r13g1_digest(source);
  let receipt;
  try{receipt=JSON.parse(readFileSync(seedReceipt,"utf8"));}
  catch(error){if(error.code!=="ENOENT")throw error;}
  if(receipt!==undefined){
    const {manifest:m}=receipt??{};
    if(!hash(receipt?.sourceHash)||m?.schema!=="gs-code/native-linux-frontend-v1"||m.status!=="reproduced"||
      m.target!=="linux-x86_64-elf"||m.options?.mode!==unifiedMode||!hash(m.imageHash)||!hash(m.semanticHash)||
      !Number.isSafeInteger(m.bytes)||m.bytes<=0||!Number.isSafeInteger(m.input?.maximumUnits)||m.input.maximumUnits<0)
      _r13g1_fail("invalid source compiler bootstrap receipt");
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
    _r13g1_fail("source transport differs from the original program");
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
        _r13g1_fail("cannot restore the inferred source result type");
      text=text.slice(0,at)+" -> "+resultType+text.slice(at);
    }
    if(compileNative(text,{schema:program.schema}).semanticHash!==program.semanticHash)
      _r13g1_fail("explicit source result types differ from the original program");
    index=indexNativeModule(text);
  }
  return {program,source:text,index};
}

export function withNativeSourceCompiler(mode,compilerImage,consume){
  if(!["compiler","compiler-observe","compiler-region","compiler-inventory"].includes(mode))_r13g1_fail("invalid source compiler mode");
  const observe=mode==="compiler-observe",inventory=mode==="compiler-inventory";
  function execute(fd,manifest,unified){
    const maximum=manifest.input.maximumUnits;
    return consume((text,ordinal,observation,{executable=false,isolate=false}={})=>{
      if(typeof executable!=="boolean"||typeof isolate!=="boolean"||executable&&(!unified||mode==="compiler-region"||inventory)||isolate&&!executable)
        _r13g1_fail("invalid source compiler output selection");
      if(typeof text!=="string"||!Number.isSafeInteger(ordinal)||ordinal<0||
        (observe?(!Number.isSafeInteger(observation)||observation<0):observation!==undefined))
        _r13g1_fail("invalid source compiler request");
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
      if(result.error||result.status!==0)_r13g1_fail("native compiler rejected declaration "+ordinal+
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
  if(b.length<32||b.length%4!==0)_r13g1_fail("invalid inventory extent");
  const get=i=>b.readInt32LE(4*i);
  const definitions=get(2),rows=get(3),root=get(4),words=get(5),units=get(6);
  if(get(0)!==61423||get(1)!==1||get(7)!==0||words!==b.length/4||
    units<1||sourceUnits!==undefined&&units!==sourceUnits||
    definitions<1||definitions>units+2||rows<1||rows>2*units||
    root<2||root>units+1||words!==8+15*definitions+11*rows)
    _r13g1_fail("invalid inventory header");
  const bySymbol=new Map(),edges=[];
  let cursor=8,total=0;
  for(let i=0;i<definitions;i++){
    if(cursor+15>words)_r13g1_fail("truncated inventory declaration");
    const symbol=get(cursor),start=get(cursor+1),end=get(cursor+2),count=get(cursor+5),
      localRoot=get(cursor+6),arity=get(cursor+7),resultType=get(cursor+8),at=cursor+15;
    if(symbol<2||symbol>units+1||bySymbol.has(symbol)||get(cursor+3)!==2||
      start<1||end<start||end>2*units||get(cursor+4)!==at||
      count<1||localRoot<1||localRoot>count||arity<0||arity>6||
      resultType<0||resultType>6||at+11*count>words||
      Array.from({length:arity},(_,j)=>get(cursor+9+j)).some(t=>t<1||t>6))
      _r13g1_fail("invalid inventory declaration");
    bySymbol.set(symbol,{symbol,start,end,count,root:localRoot,arity,resultType,at});
    for(let j=0;j<count;j++){
      const offset=at+11*j,op=get(offset);
      if(op===60)_r13g1_fail("unresolved inventory iteration reference");
      if(op!==19&&op!==61)continue;
      const callee=get(offset+1),argc=get(offset+2);
      if(argc<0||argc>6||op===61&&argc<2)_r13g1_fail("invalid inventory call arity");
      for(let k=0;k<argc;k++){
        const arg=get(offset+3+k);
        if(arg<1||arg>j||get(at+11*(arg-1))===0)_r13g1_fail("invalid inventory call operand");
      }
      edges.push({from:symbol,to:callee,arity:argc,iteration:op===61});
    }
    cursor=at+11*count;total+=count;
  }
  if(cursor!==words||total!==rows||!bySymbol.has(root)||
    edges.some(e=>bySymbol.get(e.to)?.arity!==e.arity))_r13g1_fail("unclosed inventory");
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
  if(result.error||result.status!==0)_r13g1_fail("native scalar linker failed (status "+result.status+", "+
    (result.error?.message??result.signal??"no diagnostic")+")");
  return result.stdout;
}

// The computation and admission both originate in the source compiler.
// The canonical verifier decodes the final ELF and checks its semantics;
// a successful native compilation alone is not evidence of correctness.
export function compileNativeLinuxSourceScalar(input,name,{source:originalSource,compilerImage,proofCacheDir,isolate=false,observation}={}){
  if(typeof isolate!=="boolean")_r13g1_fail("invalid isolation option");
  const {program:lowered,entryName,boolReturn}=observation===undefined?lowerLinuxBoolReturn(input,name):{program:input,entryName:name,boolReturn:false};
  const {program,source,index}=nativeSourceTransport(lowered,boolReturn?undefined:originalSource,{explicitResultTypes:observation!==undefined});
  const {fn,guard}=linuxExecutableDomain(program,entryName,{observation});
  const ordinal=index.declarations.findIndex(d=>d.name===entryName);
  if(ordinal<0)_r13g1_fail("missing source declaration "+entryName);
  const guardSource=guard?renderNativeDeclaration(guard.functions[0],{bindings:true,inferReturn:false}):null;
  if(guard&&compileNative(guardSource,{schema:guard.schema}).semanticHash!==guard.semanticHash)
    _r13g1_fail("source admission differs from the canonical typed guard");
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
    if(guard&&manifest.admission?.evidence.status!=="verified")_r13g1_fail("admission was not verified");
    return {image,manifest};
  });
}

// --- Merged from src/native-machine-linux.mjs (GS-CODE-RETIRE-ROOT-MJS-MASS-CLUSTER-R13) ---
// Standalone dynamic collection/text deployment using the canonical
// record compiler and the GS-owned entry protocol. No native toolchain.

export function compileNativeLinuxRegions(input,name,options={}){
  const plan=linuxRegionPlan(input,name,options),image=linkLinuxRegionPlan(plan,options);
  return {image,manifest:checkLinuxRegionImage(plan,image,{isolate:options.isolate})};
}

// One physical transport and memory owner for both machine projections.
export function linkLinuxRegionPlan(plan,options={}){
  const {fn,guardName,regions,scalars,width,kernel,headerBytes,frameBytes,borrowed,outputSlice,outputSpan,zeroOwned,resident,responseOffset,mapped}=plan;
  const link=createLinuxTemplateLinker(),{emit,mark}=link;
  const reject="reject",ioFailure="io",allocationFailure="allocation",next="next",clean="clean",
    frameReject=resident?"frameReject":reject;
  function transfer(fd,dynamic){
    const loop=Symbol(),done=Symbol();
    if(dynamic)emit(gs.record_empty(),done);
    emit(gs.record_fd(),fd);mark(loop);
    emit(gs.record_io(),fd,loop,ioFailure,loop);
    if(dynamic)mark(done);
  }
  function reply(status,scalar=false,span=false){
    if(!resident){transfer(1,!scalar);return;}
    if(span)emit(gs.record_span_save());
    emit(gs.record_resident_reply(),responseOffset,status,responseOffset+8,responseOffset);
    transfer(1,false);
    if(status===0){emit(span?gs.record_span_payload():gs.record_resident_payload(scalar));transfer(1,true);}
  }
  function wipe(){emit(gs.record_resident_wipe(),mapped?.dynamic?responseOffset+16:frameBytes,next);}
  const stream=borrowed?.output;
  function invoke(label,element=false){
    if(borrowed){
      for(const lane of borrowed.lanes)
        emit(gs.record_register_lane(BigInt(lane.register),lane.pointer),lane.offset);
      if(element)emit(gs.record_register_lane(BigInt(stream.indexRegister),false),stream.indexOffset);
      emit(gs.record_register_call(),label);
    }else if(mapped?.dynamic)emit(gs.record_dynamic_file_call(),mapped.arenaAt,headerBytes,label,frameReject);
    else if(mapped)emit(gs.record_file_call(),mapped.arenaBytes,headerBytes,label,frameReject);
    else emit(gs.record_call(),headerBytes,label,frameReject);
  }
  function streamResult(){
    if(stream.kind==="spans"){
      emit(gs.record_store(),stream.countOffset);
      emit(gs.record_stream_zero(),stream.usedOffset);
      for(const span of stream.spans){
        const region=regions[span.region],count=borrowed.lanes.find(l=>l.parameter===region.name&&l.kind==="count");
        invoke(span.startName);emit(gs.record_store(),span.startOffset);
        if(span.countName){invoke(span.countName);emit(gs.record_store(),span.lengthOffset);}
        emit(gs.record_register_lane(0n,false),span.startOffset);
        emit(gs.record_register_lane(2n,false),count.offset);
        emit(gs.record_stream_span_check(),frameReject,span.lengthOffset,frameReject,stream.usedOffset);
      }
      emit(gs.record_stream_span_total(),stream.countOffset,stream.usedOffset,frameReject);
    }
    emit(gs.record_stream_header(),frameReject,stream.countOffset,stream.countOffset);
    transfer(1,false);
    if(stream.kind==="spans"){
      for(const span of stream.spans){
        const region=regions[span.region],ptr=borrowed.lanes.find(l=>l.parameter===region.name&&l.pointer);
        emit(gs.record_register_lane(6n,true),ptr.offset);
        emit(gs.record_register_lane(0n,false),span.startOffset);
        emit(gs.record_register_lane(2n,false),span.lengthOffset);
        emit(gs.record_stream_span_address(BigInt(stream.width)));
        emit(gs.record_stream_direct(BigInt(stream.width)));transfer(1,true);
      }
      return;
    }
    if(stream.kind!=="stream"){
      for(const seg of stream.segments){
        if(typeof seg==="number"){
          const region=regions[seg],ptr=borrowed.lanes.find(l=>l.parameter===region.name&&l.pointer),
            count=borrowed.lanes.find(l=>l.parameter===region.name&&l.kind==="count");
          emit(gs.record_register_lane(6n,true),ptr.offset);
          emit(gs.record_register_lane(2n,false),count.offset);
          emit(gs.record_stream_direct(BigInt(stream.width)));transfer(1,true);
        }else{
          emit([0x48n,0x8dn,0x35n,-2n,0xban,-1n],seg.label,seg.bytes.length);
          transfer(1,false);
        }
      }
      return;
    }
    emit(gs.record_stream_zero(),stream.indexOffset);emit(gs.record_stream_zero(),stream.usedOffset);
    const loop=Symbol(),tail=Symbol();
    mark(loop);emit(gs.record_stream_cursor(),stream.indexOffset,stream.countOffset,tail);
    invoke("element",true);
    emit(gs.record_stream_cell(BigInt(stream.width)),...(stream.width===2?[frameReject]:[]),
      stream.usedOffset,stream.bufferOffset);
    emit(gs.record_stream_advance(BigInt(stream.width)),stream.indexOffset,stream.usedOffset,stream.bufferBytes,loop);
    emit(gs.record_stream_flush(),stream.bufferOffset,stream.usedOffset);transfer(1,true);
    emit(gs.record_stream_zero(),stream.usedOffset);emit(gs.record_jump(),loop);
    mark(tail);emit(gs.record_stream_flush(),stream.bufferOffset,stream.usedOffset);transfer(1,true);
  }
  const stages=[
    ()=>{
      emit(gs.record_frame(),frameBytes);
      if(resident){
        if(mapped?.dynamic){
          const stat=Symbol();
          emit(gs.record_dynamic_file_boot(),mapped.bootOffset,mapped.bootBytes);transfer(0,false);
          emit(gs.record_dynamic_file_geometry(),mapped.recordsAt,reject,Math.floor(0xffffffff/width),reject,
            Math.log2(width),mapped.bootOffset,reject,mapped.endAt,mapped.bootOffset,mapped.mapOffsetAt,mapped.bootOffset,
            mapped.mapBytesAt,mapped.ownedPages,mapped.baseAt,mapped.ownedPages,reject,mapped.arenaAt);
          mark(stat);emit(gs.record_dynamic_file_stat(),mapped.statOffset,stat,reject,mapped.statOffset+24,
            reject,mapped.endAt,mapped.statOffset+48,reject);
          emit(gs.record_dynamic_file_allocate(),mapped.arenaAt);emit(gs.record_map(),allocationFailure);
          emit(gs.record_dynamic_file_map(),mapped.ownedPages,mapped.mapBytesAt,mapped.mapOffsetAt,allocationFailure,allocationFailure);
        }else if(mapped){
          const words=value=>[value%4294967296,Math.floor(value/4294967296)],stat=Symbol();
          mark(stat);emit(gs.record_file_stat(),mapped.statOffset,stat,reject,mapped.statOffset+24,
            reject,...words(mapped.end),mapped.statOffset+48,reject);
          emit(gs.record_resident_allocate(),mapped.arenaBytes);emit(gs.record_map(),allocationFailure);
          emit(gs.record_file_map(),mapped.ownedPages,mapped.mapBytes,...words(mapped.mapOffset),
            allocationFailure,allocationFailure);
        }else{
          emit(gs.record_resident_allocate(),resident.capacityBytes);emit(gs.record_map(),allocationFailure);
        }
        mark(next);emit(gs.record_header(),headerBytes);
        const loop=Symbol(),advance=Symbol();emit(gs.record_fd(),0);mark(loop);
        emit(gs.record_resident_read(),loop,ioFailure,advance,headerBytes,clean,ioFailure);
        mark(advance);emit(gs.record_resident_advance(),loop);
      }else if(headerBytes){emit(gs.record_header(),headerBytes);transfer(0,false);}
    },
    ()=>{
      emit(gs.record_init());
      for(let i=0;i<regions.length;i++){
        emit(gs.record_load(),i*8);
        if(mapped&&i===regions.length-1){
          if(mapped.dynamic){
            emit(gs.record_dynamic_file_count(),mapped.recordsAt,reject);
            emit(gs.record_store(),headerBytes+i*16);
            emit(gs.record_load(),mapped.baseAt);
          }else{
            emit(gs.record_extent(),mapped.records,reject);
            emit(gs.record_store(),headerBytes+i*16);
            emit(gs.record_file_offset(),mapped.base);
          }
          emit(gs.record_store(),headerBytes+i*16+8);
          continue;
        }
        if(plan.recordExtent!==undefined)emit(gs.record_extent(),plan.recordExtent,reject);
        emit(gs.record_region(),reject,headerBytes+i*16,headerBytes+i*16+8,Math.log2(borrowed?regions[i].width:width),reject);
        if(!i)emit(gs.record_first());
      }
      for(let i=0;i<scalars.length;i++){
        emit(gs.record_load(),(regions.length+i)*8);
        if(scalars[i].type==="bool")emit(gs.record_bool(),reject);
        emit(gs.record_store(),headerBytes+regions.length*16+i*8);
      }
    },
    ()=>{if(!borrowed||regions.length){if(resident)emit(gs.record_resident_capacity(),resident.capacityBytes,reject);else emit(gs.record_map(),allocationFailure);}},
    ()=>{if(!borrowed||regions.length){emit(zeroOwned?gs.record_read_tail():gs.record_payload(false));transfer(0,true);}},
    ()=>{
      if(plan.kind==="safe64"){
        const loop=Symbol(),done=Symbol();
        emit(gs.record_safe64_begin(),done);mark(loop);
        emit(gs.record_safe64_next(),frameReject,frameReject,loop);mark(done);
      }
      if(guardName){invoke("guard");emit(gs.record_admit(),frameReject);}
      invoke("kernel");
    },
    ()=>{
      if(stream){streamResult();}
      else if(outputSlice){
        const {minimumBytes,statusWord,successValue,startWord,lengthWord}=outputSlice,loop=Symbol(),done=Symbol();
        emit(gs.record_slice_bounds(),minimumBytes,frameReject,4*statusWord,successValue,frameReject,
          4*startWord,4*lengthWord,frameReject,frameReject,done);
        mark(loop);emit(gs.record_slice_byte(),frameReject,loop);mark(done);emit(gs.record_slice_end());
        reply(0);
      }else if(outputSpan){
        const {minimumBytes,statusWord,successValue,startWord,lengthWord}=outputSpan;
        emit(gs.record_span_bounds(),minimumBytes,frameReject,4*statusWord,successValue,frameReject,
          4*startWord,4*lengthWord,frameReject,frameReject);
        reply(0,false,true);
      }else if(fn.resultType==="ints"){emit(gs.record_payload(true));reply(0);}
      else{emit(gs.record_result());emit(gs.record_header(),8);reply(0,true);}
    },
    ()=>{if(resident){wipe();mark(clean);}emit(elf.elf_exit(0n));},
    ()=>{mark(ioFailure);emit(elf.elf_exit(2n));},
    ()=>{mark(reject);emit(elf.elf_exit(3n));},
    ()=>{mark(allocationFailure);emit(elf.elf_exit(4n));}
  ];
  for(const op of gs.record_plan()){
    const stage=stages[Number(op)];
    if(!stage)throw new Error("Unknown GS record entry operation");
    stage();
  }
  if(resident){mark(frameReject);emit(gs.record_resident_no_payload());reply(3);wipe();}
  if(stream?.literals?.length){
    for(const lit of stream.literals){mark(lit.label);link.append(lit.bytes);}
  }
  if(guardName)mark("guard",kernel.entrypoints[guardName]);
  mark("kernel",kernel.entrypoints[fn.name]);
  if(stream?.kind==="stream")mark("element",kernel.entrypoints[stream.elementName]);
  if(stream?.kind==="spans")for(const demand of stream.demandNames.slice(1))mark(demand,kernel.entrypoints[demand]);
  link.append(kernel.bytes);
  const effectWords=mapped?[
    ...elf.elf_effect_filter(true,false).slice(0,-12),
    ...(mapped.dynamic?gs.record_dynamic_file_effect_rules():
      gs.record_file_effect_rules(BigInt(mapped.mapBytes),BigInt(mapped.mapOffset%4294967296),BigInt(Math.floor(mapped.mapOffset/4294967296)))),
    ...elf.elf_effect_filter(true,false).slice(-12)]:undefined;
  return buildNativeLinuxElf(link.finish(),{isolate:options.isolate,memory:true,effectWords});
}

// --- Merged from src/native-machine-linux.mjs (GS-CODE-RETIRE-ROOT-MJS-MASS-CLUSTER-R12) ---
// Text-only region programs retain their canonical GS text type through
// the record compiler. Its counted UTF-16 operations compare independent
// dynamic regions and compose slices/concatenations without host strings.

const _r13g2_fail=m=>{throw new Error("GS Linux regions: "+m);};
const formats=Object.freeze({u8:1,u16:2,s32:4,u32:4,safe64:8});
const scalar=new Set(["int","bool"]);
const collection=t=>t==="ints"||t==="text";
const projectType=t=>t==="text"?"ints":t;
export function linuxUsesRegions(program,name){
  return !!program.functions.find(f=>f.name===name)?.parameters.some(p=>collection(p.type));
}
export function linuxUsesDivRem(program,name){
  const byName=new Map(program.functions.map(f=>[f.name,f])),seen=new Set(),todo=[name];
  while(todo.length){
    const id=todo.pop();if(seen.has(id))continue;seen.add(id);
    const f=byName.get(id);if(!f)continue;
    const stack=[f.body,...(f.requires??[])];
    while(stack.length){
      const e=stack.pop();if(!e||typeof e!=="object")continue;
      if(e.op==="int_div"||e.op==="int_rem")return true;
      if(Array.isArray(e.args))stack.push(...e.args);
    }
    todo.push(...nativeDependencies(f));
  }
  return false;
}

export function linuxRegionPlan(input,name,{kind,entryDomains,registerAllocation=true,outputSlice,outputSpan,zeroOwned=false,recordExtent,minimumRecords=0,cryptoAcceleration="auto",resident,fileRegion,memoryChecks="checked",vectorization="scalar",loopFusion=true,preciseDomains=false,allowScalar=false}={}){
  const program=validateNativeProgram(input),fn=program.functions.find(f=>f.name===name);
  if(!fn)_r13g2_fail("unknown function "+name);
  if(!allowScalar&&!fn.parameters.some(p=>collection(p.type)))_r13g2_fail("expected a collection or text parameter");
  if(!["int","bool","ints"].includes(fn.resultType))_r13g2_fail("result is not a scalar or an owned integer collection");
  if(fn.resultType==="ints"&&fn.parameters.find(p=>collection(p.type)).type!=="ints")
    _r13g2_fail("the first region must be the owned integer result");
  const byName=new Map(program.functions.map(f=>[f.name,f])),reachable=new Set(),todo=[name];
  let text=false;
  while(todo.length){
    const id=todo.pop();if(reachable.has(id))continue;
    const f=byName.get(id);reachable.add(id);
    if(f!==fn&&f.requires.length)_r13g2_fail("callee preconditions need a checked physical call");
    if(f.resultType==="text"||!["int","bool","ints"].includes(f.resultType))_r13g2_fail("unsupported physical result type");
    text||=f.parameters.some(p=>p.type==="text");
    todo.push(...nativeDependencies(f));
  }
  kind??=text?"u16":"s32";
  if(!Object.hasOwn(formats,kind))_r13g2_fail("unknown region representation");
  if(text&&kind!=="u16")_r13g2_fail("UTF-16 text views require u16 representation");
  if(entryDomains!==undefined&&(entryDomains===null||typeof entryDomains!=="object"||Array.isArray(entryDomains)))
    _r13g2_fail("expected scalar entry domains");
  if(typeof preciseDomains!=="boolean")_r13g2_fail("invalid precise domain selection");
  if(typeof registerAllocation!=="boolean")_r13g2_fail("invalid register allocation selection");
  if(cryptoAcceleration!=="auto"&&cryptoAcceleration!=="scalar")_r13g2_fail("invalid crypto acceleration selection");
  const width=formats[kind];
  if(resident!==undefined){
    if(!resident||typeof resident!=="object"||Object.keys(resident).join(",")!=="capacityBytes"||
       !Number.isSafeInteger(resident.capacityBytes)||resident.capacityBytes<0||resident.capacityBytes>0xffffffff)
      _r13g2_fail("invalid resident arena capacity");
    resident={capacityBytes:resident.capacityBytes};
  }
  if(recordExtent!==undefined&&(!Number.isSafeInteger(recordExtent)||recordExtent<0||recordExtent>Math.floor(0xffffffff/width)))
    _r13g2_fail("invalid fixed record extent");
  if(!Number.isSafeInteger(minimumRecords)||minimumRecords<0||minimumRecords>Math.floor(0xffffffff/width)||
    recordExtent!==undefined&&minimumRecords>recordExtent)_r13g2_fail("invalid minimum record count");
  if(typeof zeroOwned!=="boolean"||zeroOwned&&fn.resultType!=="ints")_r13g2_fail("invalid zero-owned region projection");
  if(outputSlice!==undefined){
    if(kind!=="s32"||fn.resultType!=="ints"||!outputSlice||typeof outputSlice!=="object"||
      Object.keys(outputSlice).sort().join(",")!=="lengthWord,startWord,statusWord,successValue"||
      [outputSlice.statusWord,outputSlice.startWord,outputSlice.lengthWord].some(v=>!Number.isInteger(v)||v<0||v>0x1ffffffd)||
      new Set([outputSlice.statusWord,outputSlice.startWord,outputSlice.lengthWord]).size!==3||
      !Number.isInteger(outputSlice.successValue)||outputSlice.successValue<0||outputSlice.successValue>0x7fffffff)
      _r13g2_fail("invalid compact byte projection");
    outputSlice={...outputSlice,minimumBytes:4*(1+Math.max(outputSlice.statusWord,outputSlice.startWord,outputSlice.lengthWord))};
  }
  if(outputSpan!==undefined){
    if(outputSlice!==undefined||kind!=="u32"||fn.resultType!=="ints"||!outputSpan||typeof outputSpan!=="object"||
      Object.keys(outputSpan).sort().join(",")!=="lengthWord,startWord,statusWord,successValue"||
      [outputSpan.statusWord,outputSpan.startWord,outputSpan.lengthWord].some(v=>!Number.isInteger(v)||v<0||v>0x1ffffffd)||
      new Set([outputSpan.statusWord,outputSpan.startWord,outputSpan.lengthWord]).size!==3||
      !Number.isInteger(outputSpan.successValue)||outputSpan.successValue<0||outputSpan.successValue>0xffffffff)
      _r13g2_fail("invalid packed byte span projection");
    outputSpan={...outputSpan,minimumBytes:4*(1+Math.max(outputSpan.statusWord,outputSpan.startWord,outputSpan.lengthWord))};
  }
  const regionParameters=program.functions.filter(f=>reachable.has(f.name)).flatMap(f=>f.parameters).filter(p=>collection(p.type));
  const textRegions=regionParameters.length>0&&regionParameters.every(p=>p.type==="text");
  const literal=n=>({op:"literal",type:"int",value:String(n)});
  function project(roots){
    // The GS record compiler already has native UTF-16 region operations,
    // including counted equality, concatenation and slices. Preserve the
    // canonical text type for text-only region programs instead of
    // translating every expression into a second integer-sequence dialect.
    if(textRegions)return roots;
    return mapNativeExpressionGraph(roots,(e,args)=>{
      if(e.op==="text_len")return {op:"ints_len",type:"int",args};
      if(e.op==="text_at")return {op:"ints_get",type:"int",args:[...args,literal(-1)]};
      if(e.type==="text"&&e.op!=="var")_r13g2_fail("text construction requires a variable-length region");
      if(e.op==="fold"&&e.args[0]?.type==="text")_r13g2_fail("text fold needs an explicit counted region projection");
      return {...e,type:projectType(e.type),...(args?{args}:{})};
    });
  }
  const declarations=program.functions.filter(f=>reachable.has(f.name)).map(f=>({
    name:f.name,parameters:f.parameters.map(p=>({name:p.name,type:textRegions?p.type:projectType(p.type)})),
    resultType:f.resultType,requires:[],ensures:[],body:project([f.body])[0]
  }));
  let guardName;
  if(fn.requires.length){
    guardName="gs_region_admission";while(byName.has(guardName))guardName+="_";
    const predicate=project(fn.requires).reduce((a,b)=>({op:"and",type:"bool",args:[a,b]}));
    declarations.push({name:guardName,parameters:declarations.find(f=>f.name===name).parameters,
      resultType:"bool",requires:[],ensures:[],body:predicate});
  }
  const projected=validateNativeProgram({schema:program.schema,functions:declarations});
  const regions=fn.parameters.filter(p=>collection(p.type)),scalars=fn.parameters.filter(p=>scalar.has(p.type));
  const domains=Object.fromEntries(scalars.filter(p=>p.type==="int").map(p=>[p.name,
    entryDomains?.[p.name]??[-9007199254740991,9007199254740991]]));
  for(const key of Object.keys(entryDomains??{}))if(!Object.hasOwn(domains,key))_r13g2_fail("unknown scalar domain "+key);
  // Normalize domain endpoints into decimal strings; both compiler and
  // replay receive precisely the same admitted mathematical interval.
  for(const [key,value] of Object.entries(domains)){
    if(!Array.isArray(value)||value.length!==2)_r13g2_fail("invalid domain for "+key);
    domains[key]=value.map(v=>{
      if(typeof v==="number"&&!Number.isSafeInteger(v)||typeof v!=="number"&&typeof v!=="bigint"&&(typeof v!=="string"||!/^[-+]?\\d+$/.test(v)))_r13g2_fail("invalid exact domain endpoint for "+key);
      return String(BigInt(v));
    });
  }
  const options={fields:[{base:0,stride:width,offset:0,kind}],entries:[...(guardName?[guardName]:[]),name],
    relocatable:true,multiRegion:true,entryDomains:{[name]:domains,...(guardName?{[guardName]:domains}:{})},registerAllocation,cryptoAcceleration,memoryChecks,vectorization,loopFusion,minimumRecords,...(preciseDomains?{preciseDomains:true}:{}),
    ...(recordExtent===undefined?{}:{minimumRecords:recordExtent,maximumRecords:recordExtent})};
  const scalarKernel=compileNativeRecordBuffer(projected,{...options,target:"x86_64-sysv"}),
    kernel=projectNativeRecordCrypto(program,fn,scalarKernel,{kind,recordExtent,cryptoAcceleration,domains});
  const headerBytes=(regions.length+scalars.length)*8,vectorBytes=(regions.length*2+scalars.length)*8;
  const responseOffset=Math.ceil((headerBytes+vectorBytes)/16)*16;
  // The last, immutable input may be a borrowed file region. The
  // private arena owns all earlier regions; the file replaces only the
  // page-aligned suffix of that reserved address range.
  let mapped;
  if(fileRegion!==undefined){
    if(!resident||regions.length<2||kind==="safe64"||!fileRegion||typeof fileRegion!=="object")
      _r13g2_fail("invalid borrowed file region");
    const ownedPages=Math.ceil(resident.capacityBytes/4096)*4096;
    if(fileRegion.dynamic===true&&Object.keys(fileRegion).length===1){
      if(recordExtent!==undefined||ownedPages>=0xffffffff-4096)
        _r13g2_fail("invalid dynamic file region capacity");
      const boot=responseOffset+16;
      mapped={dynamic:true,ownedPages,bootBytes:16,bootOffset:boot,recordsAt:boot+8,mapOffsetAt:boot+16,
        mapBytesAt:boot+24,baseAt:boot+32,arenaAt:boot+40,endAt:boot+48,statOffset:boot+56};
    }else{
    if(Object.keys(fileRegion).sort().join(",")!=="offset,records"||
      !Number.isSafeInteger(fileRegion.offset)||fileRegion.offset<0||
      !Number.isSafeInteger(fileRegion.records)||fileRegion.records<1||
      fileRegion.records>Math.floor(0xffffffff/width))
      _r13g2_fail("invalid borrowed file region");
    const {offset,records}=fileRegion,mapOffset=Math.floor(offset/4096)*4096,delta=offset-mapOffset,
      mapBytes=delta+records*width,
      base=ownedPages+delta,arenaBytes=ownedPages+mapBytes,end=offset+records*width;
    if(!Number.isSafeInteger(end)||arenaBytes>0xffffffff||
      recordExtent!==undefined&&recordExtent!==records)
      _r13g2_fail("borrowed file region exceeds address domain");
    mapped={offset,records,mapOffset,mapBytes,ownedPages,base,arenaBytes,end,statOffset:responseOffset+16};
    }
  }
  const frameBytes=responseOffset+(resident===undefined?0:16)+(mapped?(mapped.dynamic?208:144):0);
  if(!Number.isSafeInteger(frameBytes)||frameBytes>0x7ffffff0)_r13g2_fail("entry frame exceeds machine displacement");
  return {program,fn,projected,guardName,regions,scalars,kind,width,domains,options,kernel,headerBytes,vectorBytes,frameBytes,outputSlice,outputSpan,zeroOwned,recordExtent,cryptoAcceleration,resident,responseOffset,mapped};
}

// --- Merged from src/native-machine-linux-http.mjs (GS-CODE-RETIRE-ROOT-MJS-MASS-CLUSTER-R14) ---
// Build-time adapter for GS-owned HTTP parsing, responses and Linux entry.
// Deployment is a static ELF on an inherited connection, not a JS server.

const _r14_0_hash=bytes=>createHash("sha256").update(bytes).digest("hex");
const source=path=>readFileSync(new URL(path,import.meta.url),"utf8");
export function nativeHttpRuntimeSource(){
  return readSelfhostSource(nativeHttpServerModule);
}
function parseIpv4Le(host){
  if(typeof host!=="string")throw new Error("Invalid native HTTP host");
  const parts=host.split(".");
  if(parts.length!==4)throw new Error("Invalid native HTTP host: "+host);
  const nums=parts.map(p=>{if(!/^(0|[1-9][0-9]{0,2})$/.test(p))throw new Error("Invalid native HTTP host: "+host);const n=Number(p);if(n<0||n>255)throw new Error("Invalid native HTTP host: "+host);return n;});
  return ((nums[0]|(nums[1]<<8)|(nums[2]<<16)|(nums[3]<<24))>>>0);
}
function parseIpv6Words(host){
  if(typeof host!=="string"||!host.includes(":")||host.includes("%")||host.includes("[")||host.includes("]"))
    throw new Error("Invalid native HTTP host: "+host);
  if(host.includes(":::"))throw new Error("Invalid native HTTP host: "+host);
  const halves=host.split("::");
  if(halves.length>2)throw new Error("Invalid native HTTP host: "+host);
  const parseGroup=g=>{
    if(!/^[0-9a-fA-F]{1,4}$/.test(g))throw new Error("Invalid native HTTP host: "+host);
    return parseInt(g,16);
  };
  const parseSide=side=>{
    if(side==="")return [];
    const parts=side.split(":");
    if(parts.some(p=>p===""))throw new Error("Invalid native HTTP host: "+host);
    return parts;
  };
  const leftParts=parseSide(halves[0]);
  const rightParts=halves.length===2?parseSide(halves[1]):[];
  let rightNums=[];
  const tail=rightParts.length?rightParts[rightParts.length-1]:(halves.length===1&&leftParts.length?leftParts[leftParts.length-1]:"");
  if(tail.includes(".")){
    const ip4=parseIpv4Le(tail);
    const a=(((ip4&0xff)<<8)|((ip4>>>8)&0xff))>>>0;
    const b=((((ip4>>>16)&0xff)<<8)|((ip4>>>24)&0xff))>>>0;
    if(rightParts.length){rightParts.pop();rightNums=[a,b];}
    else{leftParts.pop();rightNums=[a,b];}
  }
  const left=leftParts.map(parseGroup);
  const right=(halves.length===2?rightParts.map(parseGroup):[]).concat(rightNums);
  if(halves.length===1){
    const all=left.concat(right);
    if(all.length!==8)throw new Error("Invalid native HTTP host: "+host);
    return [0,2,4,6].map(i=>(((all[i]>>>8)&0xff)|((all[i]&0xff)<<8)|(((all[i+1]>>>8)&0xff)<<16)|((all[i+1]&0xff)<<24))>>>0);
  }
  const missing=8-left.length-right.length;
  if(missing<1)throw new Error("Invalid native HTTP host: "+host);
  const all=left.concat(new Array(missing).fill(0),right);
  return [0,2,4,6].map(i=>(((all[i]>>>8)&0xff)|((all[i]&0xff)<<8)|(((all[i+1]>>>8)&0xff)<<16)|((all[i+1]&0xff)<<24))>>>0);
}
function configuration(options){
  const {transport="socket",requestBytes=1048576,bodyBytes=requestBytes,
    responseBytes=bodyBytes+4096,timeoutMs=30000,drainTimeoutMs=1000,
    port=8080,host="127.0.0.1",backlog=128,reusePort=false,keepAlive=false,...extra}=options;
  if(Object.keys(extra).length)throw new Error("Unknown native HTTP option: "+Object.keys(extra).join(","));
  if(!["socket","stdio","listen"].includes(transport))throw new Error("Invalid native HTTP transport");
  for(const [key,value] of Object.entries({requestBytes,bodyBytes,responseBytes,timeoutMs,drainTimeoutMs}))
    if(!Number.isSafeInteger(value)||value<({requestBytes:4,bodyBytes:0,responseBytes:256,timeoutMs:0,drainTimeoutMs:1}[key])||value>0x7fffffff)
      throw new Error("Invalid native HTTP "+key);
  if(transport==="listen"){
    if(!Number.isSafeInteger(port)||port<1||port>65535)throw new Error("Invalid native HTTP port");
    if(!Number.isSafeInteger(backlog)||backlog<1||backlog>4096)throw new Error("Invalid native HTTP backlog");
    if(typeof reusePort!=="boolean")throw new Error("Invalid native HTTP reusePort");
    if(typeof keepAlive!=="boolean")throw new Error("Invalid native HTTP keepAlive");
    if(typeof host==="string"&&host.includes(":"))parseIpv6Words(host);
    else parseIpv4Le(host);
  }
  const align=n=>Math.ceil(n/4)*4;
  // A four-byte field line is the densest descriptor source (20 bytes).
  // Bodies stay borrowed; only descriptor and output pages are committed.
  const output=align(responseBytes),state=128+5*align(requestBytes),wire=align(requestBytes),total=output+state+wire;
  if(total>0xffffffff)throw new Error("Native HTTP arena exceeds the record address domain");
  const base={transport,requestBytes,bodyBytes,responseBytes,timeoutMs,drainTimeoutMs,
    layout:{outputBytes:output,stateOffset:output,stateBytes:state,wireOffset:output+state,wireBytes:wire,totalBytes:total}};
  return transport==="listen"?{...base,host,port,backlog,reusePort,keepAlive}:base;
}
function prepare(input,name,options){
  if(typeof input!=="string")throw new Error("Native HTTP compilation expects GS source");
  const settings=configuration(options),runtime=nativeHttpRuntimeSource(),normalized=input.replace(/^import\s+std\/[^\n]*\n?/gm,""),program=compileNative(runtime+"\n"+normalized),
    handler=program.functions.find(f=>f.name===name);
  if(!handler||handler.resultType!=="ints"||handler.parameters.length!==3||handler.parameters.some(p=>p.type!=="ints"))
    throw new Error("Native HTTP handler needs (output:ints,request:ints,wire:ints)->ints");
  const parser=linuxRegionPlan(program,"http_server_feed",{kind:"u32",entryDomains:{n:[0,settings.requestBytes]}}),
    status=linuxRegionPlan(program,"http_server_status",{kind:"u32",entryDomains:{bodyLimit:[0,settings.bodyBytes]}}),
    expect=linuxRegionPlan(program,"http_server_continue",{kind:"u32"}),
    keepAliveKernel=settings.keepAlive?linuxRegionPlan(program,"http_server_keep_alive",{kind:"u32"}):null,
    application=linuxRegionPlan(program,name,{kind:"u32"}),errors=linuxRegionPlan(program,"http1_error_reply",{kind:"u32"});
  const templateSource=source("./selfhost/elf-http.gs"),templates=compileNative(templateSource),
    gs=Object.fromEntries(templates.functions.map(f=>[f.name,()=>runNativeProgram(templates,f.name,{})]));
  return {settings,program,parser,status,expect,keepAliveKernel,application,errors,gs,sourceHash:_r14_0_hash(runtime+"\n"+input),templateHash:_r14_0_hash(templateSource)};
}
function materialize(plan){
  const {settings,parser,status,expect,application,errors,gs}=plan,
    {transport,requestBytes,timeoutMs,drainTimeoutMs,layout}=settings,
    {outputBytes,stateOffset,stateBytes,wireOffset,wireBytes,totalBytes}=layout;
  const link=createLinuxTemplateLinker(),{emit,mark}=link;
  const slot=(offset,value)=>emit(gs.http_slot(),value,offset);
  const jump=label=>emit(record.record_jump(),label);
  const setStatus=code=>emit(gs.http_state_word(),12,code);
  function call(kernel,vector,label){
    if(kernel.guardName){emit(record.record_call(),vector,label+"_guard","internal");emit(record.record_admit(),"internal");}
    emit(record.record_call(),vector,label,"internal");
  }
  function timeout(ms,which,failure){
    slot(128,Math.floor(ms/1000));slot(136,(ms%1000)*1000);
    emit(gs.http_socket_timeout(),which,failure);
  }
  const isListen=transport==="listen",isSocket=transport==="socket"||isListen,isKeepAlive=isListen&&Boolean(settings.keepAlive);
  emit(isListen?gs.http_listen_frame():gs.http_frame());emit(record.record_resident_allocate(),totalBytes);emit(record.record_map(),"allocation");
  // Parser vector: state region, wire region, exact received-byte count.
  [stateBytes/4,stateOffset,wireBytes/4,wireOffset,0].forEach((v,i)=>slot(i*8,v));
  // Handler vector: output region, parsed request, borrowed wire.
  [outputBytes/4,0,stateBytes/4,stateOffset,wireBytes/4,wireOffset].forEach((v,i)=>slot(48+i*8,v));
  [stateBytes/4,stateOffset,wireBytes/4,wireOffset,settings.bodyBytes].forEach((v,i)=>slot(144+i*8,v));
  if(isListen){
    const htons=((settings.port&0xff)<<8)|(settings.port>>8);
    if(settings.host.includes(":")){
      const sockaddrLo=(((htons<<16)|10)>>>0);
      emit(gs.http_listen_socket6(),"setupFail","setupFail","setupFail");
      if(settings.reusePort)emit(gs.http_listen_reuseport(),"setupFail");
      emit(gs.http_listen_bind6(),sockaddrLo,...parseIpv6Words(settings.host),"setupFail",settings.backlog,"setupFail");
    }else{
      const sockaddrLo=(((htons<<16)|2)>>>0);
      emit(gs.http_listen_socket(),"setupFail","setupFail","setupFail");
      if(settings.reusePort)emit(gs.http_listen_reuseport(),"setupFail");
      emit(gs.http_listen_bind(),sockaddrLo,parseIpv4Le(settings.host),"setupFail",settings.backlog,"setupFail");
    }
    mark("accept");
    emit(gs.http_state_word(),stateOffset+120,0);
    emit(gs.http_state_word(),0,0);
    if(isKeepAlive)emit(gs.http_state_word(),20,0);
    emit(gs.http_listen_accept(),"accept");
  }
  if(isSocket){timeout(timeoutMs,20,"io");timeout(timeoutMs,21,"io");}
  if(isKeepAlive){
    mark("keepAliveNext");
    emit(gs.http_state_word(),stateOffset+120,0);
    emit(gs.http_state_word(),0,0);
    emit(gs.http_state_word(),20,0);
    emit(gs.http_reset_request());
  }
  mark("receive");
  emit(gs.http_receive(),requestBytes,"capacity",wireOffset,"receive","timeout","eof","io");
  call(parser,0,"parser");call(status,144,"status_kernel");
  emit(gs.http_dispatch(),"incomplete","application","error");
  mark("incomplete");
  call(expect,144,"expect_kernel");
  emit(gs.http_expect(),"receive","receive","continue","send","receive");
  mark("application");
  if(isKeepAlive){call(plan.keepAliveKernel,144,"keepalive_kernel");emit(gs.http_keepalive_store());}
  call(application,48,"application_kernel");jump("response");
  mark("capacity");setStatus(413);jump("error");
  mark("timeout");setStatus(408);jump("error");
  mark("eof");emit(gs.http_empty_eof(),"clean","badRequest");
  mark("badRequest");setStatus(400);jump("error");
  mark("internal");setStatus(500);jump("error");
  mark("error");
  if(isKeepAlive)emit(gs.http_state_word(),20,0);
  // Error production has no admission and terminates on its own failure,
  // rather than recursively trying to format another internal error.
  emit(record.record_call(),48,"error_kernel","io");
  mark("response");emit(gs.http_response(),"outputFailure","outputFailure",outputBytes,
    "outputFailure","outputFailure","send","finish");
  mark("outputFailure");
  if(isKeepAlive)emit(gs.http_state_word(),20,0);
  // A handler's invalid span is never sent. Reuse the GS error formatter
  // once; the independent second check terminates if it also cannot fit.
  setStatus(500);emit(record.record_call(),48,"error_kernel","io");
  emit(gs.http_response(),"io","io",outputBytes,"io","io","send","finish");
  mark("finish");
  if(isKeepAlive)emit(gs.http_keepalive_branch(),"keepAliveNext");
  if(isSocket){
    emit(gs.http_shutdown());timeout(drainTimeoutMs,20,"clean");mark("drain");
    emit(gs.http_drain(),wireOffset,wireBytes,"drain","drain");
  }
  if(isListen){
    mark("clean");emit(gs.http_close_client(),"accept");
    mark("io");emit(gs.http_close_client(),"accept");
    mark("setupFail");emit(elf.elf_exit(2n));
    mark("allocation");emit(elf.elf_exit(4n));
  }else{
    mark("clean");emit(elf.elf_exit(0n));
    mark("io");emit(elf.elf_exit(2n));
    mark("allocation");emit(elf.elf_exit(4n));
  }
  mark("send");emit(gs.http_send_start(),"sendDone");mark("sendLoop");
  emit(isSocket?gs.http_send_socket():gs.http_send_stdio());
  emit(gs.http_send_advance(),"sendLoop","io","sendLoop");
  mark("sendDone");emit(gs.http_return());
  mark("continue");link.append(gs.http_continue_bytes().map(Number));
  const kernelOffsets={};
  const kernels=[["parser",parser],["status_kernel",status],["expect_kernel",expect],["application_kernel",application],["error_kernel",errors]];
  if(isKeepAlive)kernels.push(["keepalive_kernel",plan.keepAliveKernel]);
  for(const [label,kernel] of kernels){
    if(kernel.guardName)mark(label+"_guard",kernel.kernel.entrypoints[kernel.guardName]);
    mark(label,kernel.kernel.entrypoints[kernel.fn.name]);
    kernelOffsets[label]={offset:176+link.offset(),bytes:kernel.kernel.bytes.length};link.append(kernel.kernel.bytes);
  }
  return {image:buildNativeLinuxElf(link.finish()),kernelOffsets};
}
function receipt(plan,image,kernelOffsets){
  checkNativeLinuxElfHeader(image);
  return {schema:"gs-code/native-http-linux-v1",target:"x86_64-linux",entry:plan.application.fn.name,
    semanticHash:plan.program.semanticHash,sourceHash:plan.sourceHash,templateHash:plan.templateHash,
    imageHash:_r14_0_hash(image),bytes:image.length,settings:plan.settings,kernelOffsets,
    runtime:{interpreter:false,dynamicLinker:false,libc:false,node:false,
      connection:plan.settings.transport==="listen"?"standalone-tcp-listener":plan.settings.transport==="socket"?"inherited-connected-socket-fd0":"stdin-stdout",
      concurrency:plan.settings.transport==="listen"?(plan.settings.reusePort?"multi-worker-reuseport":"persistent-accept-loop"):"external-socket-activation",
      keepAlive:Boolean(plan.settings.keepAlive),
      requestsPerProcess:plan.settings.transport==="listen"?"unlimited":1,
      systemCalls:plan.settings.transport==="listen"?["socket","fcntl","setsockopt","bind","listen","accept","dup2","close","read","mmap","sendto","shutdown","exit"]:plan.settings.transport==="socket"?["read","mmap","sendto","setsockopt","shutdown","exit"]:["read","mmap","write","exit"]},
    verification:{header:"independently-decoded",body:"canonical-reproduction",semanticMachineEquivalence:false}};
}
export function compileNativeLinuxHttp(input,name,options={}){
  const plan=prepare(input,name,options),{image,kernelOffsets}=materialize(plan);
  return {image,manifest:receipt(plan,image,kernelOffsets)};
}
export function verifyNativeLinuxHttp(input,name,bytes,options={}){
  if(!(bytes instanceof Uint8Array))throw new Error("Expected native HTTP executable bytes");
  const plan=prepare(input,name,options),{image,kernelOffsets}=materialize(plan);
  if(!image.equals(Buffer.from(bytes)))throw new Error("Native HTTP executable differs from canonical GS compilation");
  return receipt(plan,image,kernelOffsets);
}

// --- Merged from src/native-machine-linux-http.mjs (GS-CODE-RETIRE-ROOT-MJS-MASS-CLUSTER-R12) ---
// Build-time composition only. The deployed ELF owns HTTP upgrade, persistent
// WebSocket framing, application callbacks and socket I/O without a JS runtime.
const _r12g1_source=path=>readFileSync(new URL(path,import.meta.url),"utf8");
const _r12g1_hash=bytes=>createHash("sha256").update(bytes).digest("hex");
export function nativeWebSocketRuntimeSource(){
  return nativeHttpRuntimeSource()+"\n"+_r12g1_source("./stdlib/websocket.gs")+"\n"+_r12g1_source("./stdlib/websocket-http.gs");
}
function _r12g1_configuration(options){
  const {requestBytes=16384,messageBytes=1048576,chunkBytes=16384,
    responseBytes=Math.max(388,messageBytes+80),timeoutMs=30000,idleTimeoutMs=0,drainTimeoutMs=1000,admission=null,...extra}=options;
  if(Object.keys(extra).length)throw new Error("Unknown native WebSocket option: "+Object.keys(extra).join(","));
  if(admission!==null&&(typeof admission!=="string"||!admission.length))throw new Error("Invalid native WebSocket admission entry");
  const minimum={requestBytes:4,messageBytes:0,chunkBytes:1,responseBytes:388,timeoutMs:0,idleTimeoutMs:0,drainTimeoutMs:1};
  for(const [key,value] of Object.entries({requestBytes,messageBytes,chunkBytes,responseBytes,timeoutMs,idleTimeoutMs,drainTimeoutMs}))
    if(!Number.isSafeInteger(value)||value<minimum[key]||value>0x7fffffff)throw new Error("Invalid native WebSocket "+key);
  const align=n=>Math.ceil(n/4)*4,outputBytes=align(responseBytes),receiveOffset=outputBytes,
    receiveBytes=256+align(messageBytes),requestOffset=receiveOffset+receiveBytes,
    requestStateBytes=128+5*align(requestBytes),wireOffset=requestOffset+requestStateBytes,
    wireBytes=align(Math.max(requestBytes,chunkBytes))+4,totalBytes=wireOffset+wireBytes;
  // The entry uses signed disp32 addressing. Four padding bytes admit a
  // borrowed u32 view starting at any consumed byte, without copying input.
  if(totalBytes>0x7fffffff)throw new Error("Native WebSocket arena exceeds its signed entry displacement domain");
  return {requestBytes,messageBytes,chunkBytes,responseBytes,timeoutMs,idleTimeoutMs,drainTimeoutMs,admission,
    layout:{outputBytes,receiveOffset,receiveBytes,requestOffset,requestStateBytes,wireOffset,wireBytes,totalBytes}};
}
function _r12g1_prepare(input,name,options){
  if(typeof input!=="string")throw new Error("Native WebSocket compilation expects GS source");
  const settings=_r12g1_configuration(options),text=nativeWebSocketRuntimeSource()+"\n"+input.replace(/^import\s+std\/[^\n]*\n?/gm,""),program=compileNative(text),
    fn=program.functions.find(f=>f.name===name);
  if(!fn||fn.resultType!=="ints"||fn.parameters.length!==2||fn.parameters.some(p=>p.type!=="ints"))
    throw new Error("Native WebSocket handler needs (output:ints,event:ints)->ints");
  const names={parser:"http_server_feed",status:"http_server_status",expect:"http_server_continue",
    headers:"ws_http_headers",upgrade:"ws_upgrade_range",receive:"ws_receive",application:name,
    control:"ws_server_control",close:"ws_server_close",error:"ws_http_error"},kernels={};
  if(settings.admission!==null){
    const check=program.functions.find(f=>f.name===settings.admission);
    if(!check||check.resultType!=="int"||check.parameters.length!==2||check.parameters.some(p=>p.type!=="ints"))
      throw new Error("Native WebSocket admission needs (request:ints,wire:ints)->int");
    names.authorize=settings.admission;
  }
  for(const [label,entry] of Object.entries(names))kernels[label]=linuxRegionPlan(program,entry,{kind:"u32"});
  const templateSource=_r12g1_source("./selfhost/elf-http.gs")+"\n"+_r12g1_source("./selfhost/elf-websocket.gs"),
    templates=compileNative(templateSource),gs=Object.fromEntries(templates.functions.map(f=>
      [f.name,()=>runNativeProgram(templates,f.name,{})]));
  return {settings,program,kernels,gs,sourceHash:_r12g1_hash(text),templateHash:_r12g1_hash(templateSource)};
}
function _r12g1_materialize(plan){
  const {settings,kernels,gs}=plan,{requestBytes,chunkBytes,timeoutMs,idleTimeoutMs,drainTimeoutMs,layout}=settings,
    {outputBytes,receiveOffset,receiveBytes,requestOffset,requestStateBytes,wireOffset,wireBytes,totalBytes}=layout,
    link=createLinuxTemplateLinker(),{emit,mark}=link;
  const slot=(offset,value)=>emit(gs.http_slot(),value,offset),jump=label=>emit(record.record_jump(),label),
    vector=(offset,values)=>values.forEach((v,i)=>slot(offset+8*i,v)),
    httpStatus=code=>emit(gs.http_state_word(),12,code);
  const call=(name,at,failure)=>{
    const kernel=kernels[name];
    if(kernel.guardName){emit(record.record_call(),at,name+"_guard",failure);emit(record.record_admit(),failure);}
    emit(record.record_call(),at,name+"_kernel",failure);
  };
  const timeout=(ms,opt,failure)=>{
    slot(128,Math.floor(ms/1000));slot(136,(ms%1000)*1000);emit(gs.http_socket_timeout(),opt,failure);
  };
  const response=(failure,next)=>emit(gs.http_response(),failure,failure,outputBytes,failure,failure,"send",next);
  emit(gs.http_frame());emit(record.record_resident_allocate(),totalBytes);emit(record.record_map(),"allocation");
  vector(0,[requestStateBytes/4,requestOffset,wireBytes/4,wireOffset,0]);
  vector(48,[outputBytes/4,0,requestStateBytes/4,requestOffset,wireBytes/4,wireOffset]);
  vector(144,[requestStateBytes/4,requestOffset,wireBytes/4,wireOffset,requestBytes]);
  timeout(timeoutMs,20,"io");timeout(timeoutMs,21,"io");
  mark("httpRead");
  emit(gs.http_receive(),requestBytes,"httpCapacity",wireOffset,"httpRead","httpTimeout","httpEof","io");
  call("parser",0,"httpInternal");call("status",144,"httpInternal");
  emit(gs.http_dispatch(),"httpIncomplete","httpHeaders","httpError");
  mark("httpIncomplete");call("expect",144,"httpInternal");
  emit(gs.http_expect(),"httpRead","httpRead","continueBytes","send","httpRead");
  mark("httpHeaders");call("headers",48,"httpInternal");
  emit(gs.wse_admit(),"httpError");
  if(kernels.authorize){call("authorize",144,"httpInternal");emit(gs.wse_authorize(),"httpError");}
  vector(0,[outputBytes/4,0,wireBytes/4,wireOffset]);
  call("upgrade",0,"httpInternal");response("httpInternal","wsBegin");
  mark("httpCapacity");httpStatus(431);jump("httpError");
  mark("httpTimeout");httpStatus(408);jump("httpError");
  mark("httpEof");emit(gs.http_empty_eof(),"clean","httpBad");
  mark("httpBad");httpStatus(400);jump("httpError");
  mark("httpInternal");httpStatus(500);jump("httpError");
  mark("httpError");call("error",48,"io");response("io","finish");

  mark("wsBegin");emit(gs.wse_begin(),requestOffset+4);
  // Established WebSockets have an independent receive-idle policy.
  timeout(idleTimeoutMs,20,"io");
  vector(0,[receiveBytes/4,receiveOffset,0,wireOffset,0,0]);
  vector(48,[outputBytes/4,0,receiveBytes/4,receiveOffset]);
  mark("wsWindow");emit(gs.wse_window(),"wsInternal","wsRead",wireOffset);
  call("receive",0,"wsInternal");
  emit(gs.wse_advance(),receiveOffset+4,"wsInternal",receiveOffset,
    "wsApplication","wsApplication","wsControl","wsInternal","wsControl","wsInternal","wsWindow");
  mark("wsRead");emit(gs.wse_read(),wireOffset,chunkBytes,"wsRead","io");jump("wsWindow");
  mark("wsApplication");call("application",48,"wsInternal");
  emit(gs.wse_application_status(),"wsResponse","wsAfterOutput","wsOutputCapacity","wsInternal");
  mark("wsControl");call("control",48,"wsInternal");emit(gs.wse_no_output(),"wsAfterOutput");
  mark("wsResponse");response("wsInternal","wsAfterOutput");
  mark("wsAfterOutput");emit(gs.wse_continue(),"finish","wsWindow");
  mark("wsOutputCapacity");slot(160,1009);jump("wsClose");
  mark("wsInternal");slot(160,1011);
  mark("wsClose");slot(112,1);vector(144,[outputBytes/4,0]);call("close",144,"io");response("io","finish");

  mark("finish");emit(gs.http_shutdown());timeout(drainTimeoutMs,20,"clean");mark("drain");
  emit(gs.http_drain(),wireOffset,wireBytes,"drain","drain");
  mark("clean");emit(elf.elf_exit(0n));
  mark("io");emit(elf.elf_exit(2n));
  mark("allocation");emit(elf.elf_exit(4n));
  mark("send");emit(gs.http_send_start(),"sendDone");mark("sendLoop");
  emit(gs.http_send_socket());emit(gs.http_send_advance(),"sendLoop","io","sendLoop");
  mark("sendDone");emit(gs.http_return());
  mark("continueBytes");link.append(gs.http_continue_bytes().map(Number));
  const kernelOffsets={};
  for(const [name,kernel] of Object.entries(kernels)){
    if(kernel.guardName)mark(name+"_guard",kernel.kernel.entrypoints[kernel.guardName]);
    mark(name+"_kernel",kernel.kernel.entrypoints[kernel.fn.name]);
    kernelOffsets[name]={offset:176+link.offset(),bytes:kernel.kernel.bytes.length};link.append(kernel.kernel.bytes);
  }
  return {image:buildNativeLinuxElf(link.finish()),kernelOffsets};
}
function _r12g1_receipt(plan,image,kernelOffsets){
  checkNativeLinuxElfHeader(image);
  return {schema:"gs-code/native-websocket-linux-v1",target:"x86_64-linux",entry:plan.kernels.application.fn.name,
    semanticHash:plan.program.semanticHash,sourceHash:plan.sourceHash,templateHash:plan.templateHash,
    imageHash:_r12g1_hash(image),bytes:image.length,settings:plan.settings,kernelOffsets,
    runtime:{interpreter:false,dynamicLinker:false,libc:false,node:false,
      connection:"inherited-connected-socket-fd0",concurrency:"external-socket-activation",messagesPerProcess:"multiple",
      systemCalls:["read","mmap","sendto","setsockopt","shutdown","exit"]},
    verification:{header:"independently-decoded",body:"canonical-reproduction",semanticMachineEquivalence:false}};
}
export function compileNativeLinuxWebSocket(input,name,options={}){
  const plan=_r12g1_prepare(input,name,options),{image,kernelOffsets}=_r12g1_materialize(plan);
  return {image,manifest:_r12g1_receipt(plan,image,kernelOffsets)};
}
export function verifyNativeLinuxWebSocket(input,name,bytes,options={}){
  if(!(bytes instanceof Uint8Array))throw new Error("Expected native WebSocket executable bytes");
  const plan=_r12g1_prepare(input,name,options),{image,kernelOffsets}=_r12g1_materialize(plan);
  if(!image.equals(Buffer.from(bytes)))throw new Error("Native WebSocket executable differs from canonical GS compilation");
  return _r12g1_receipt(plan,image,kernelOffsets);
}

// --- Merged from src/native-machine-linux-stream.mjs (GS-CODE-RETIRE-ROOT-MJS-MASS-CLUSTER-R14) ---
// Transitional build adapter for a bounded, source-owned raw stream runtime.
// Deployment has no interpreter, host callbacks, dynamic loader or libc. The
// generic transport does not inspect a kernel's semantic status or JSON data.

const _r14_1_hash=bytes=>createHash('sha256').update(bytes).digest('hex');
const _r14_1_fail=message=>{throw new Error('GS Linux stream: '+message);};
function _r14_1_configuration(options){
  if(!options||typeof options!=='object'||Array.isArray(options))_r14_1_fail('expected an options object');
  const {stateWords=256,inputBytes=4096,outputWords=stateWords,maximumBytes=2147483647,isolate=true,...extra}=options;
  if(Object.keys(extra).length)_r14_1_fail('unknown option '+Object.keys(extra).join(','));
  for(const [key,value] of Object.entries({stateWords,inputBytes,outputWords,maximumBytes}))
    if(!Number.isSafeInteger(value)||value<(key==='inputBytes'?1:0)||value>2147483647)_r14_1_fail('invalid '+key);
  if(typeof isolate!=='boolean')_r14_1_fail('invalid isolate');
  if(outputWords>stateWords)_r14_1_fail('output exceeds the owned state');
  const stateBytes=stateWords*4,inputOffset=Math.ceil(stateBytes/64)*64,
    inputCapacity=Math.ceil(inputBytes/4)*4,totalBytes=inputOffset+inputCapacity+4;
  if(totalBytes>2147483647)_r14_1_fail('arena exceeds signed layout coordinates');
  return {stateWords,inputBytes,outputWords,maximumBytes,isolate,
    layout:{stateBytes,inputOffset,inputCapacity,paddingBytes:4,totalBytes,frameBytes:64,outputBytes:outputWords*4}};
}
function _r14_1_prepare(input,beginName,feedName,options){
  const settings=_r14_1_configuration(options),program=typeof input==='string'?compileNative(input):validateNativeProgram(input);
  const byName=new Map(program.functions.map(fn=>[fn.name,fn]));
  function signature(name,types){
    const fn=byName.get(name);
    if(!fn||fn.resultType!=='ints'||fn.parameters.length!==types.length||fn.parameters.some((p,i)=>p.type!==types[i]))
      _r14_1_fail('entry '+String(name)+' must have ('+types.join(',')+')->ints');
    return fn;
  }
  signature(beginName,['ints']);signature(feedName,['ints','ints','int','bool']);
  let dispatchName='gs_stream_dispatch';while(byName.has(dispatchName))dispatchName+='_';
  const parameters=[['state','ints'],['input','ints'],['n','int'],['complete','bool'],['initialize','bool']]
    .map(([name,type])=>({name,type}));
  const variables=parameters.map(p=>({op:'var',...p}));
  const dispatcher={name:dispatchName,parameters,resultType:'ints',requires:[],ensures:[],
    body:{op:'if',type:'ints',args:[variables[4],
      {op:'call',type:'ints',callee:beginName,args:[variables[0]]},
      {op:'call',type:'ints',callee:feedName,args:variables.slice(0,4)}]}};
  const projected=validateNativeProgram({schema:program.schema,functions:[...program.functions,dispatcher]});
  // One closure, not independently duplicated initialization and feed kernels.
  // The shared planner keeps range/alias guards and rejects unadmitted callee
  // preconditions; the wrapper does not erase semantic obligations.
  const kernel=linuxRegionPlan(projected,dispatchName,{kind:'s32',entryDomains:{n:[0,settings.inputBytes]},cryptoAcceleration:'scalar'});
  const templateSource=readFileSync(new URL('./selfhost/elf-stream.gs',import.meta.url),'utf8'),templates=compileNative(templateSource);
  const gs=Object.fromEntries(templates.functions.map(fn=>[fn.name,()=>runNativeProgram(templates,fn.name,{})]));
  return {program,projected,settings,kernel,gs,beginName,feedName,dispatchName,templateHash:_r14_1_hash(templateSource)};
}
function _r14_1_materialize(plan){
  const {settings,kernel,gs}=plan,{stateWords,inputBytes,maximumBytes,isolate,layout}=settings;
  const link=createLinuxTemplateLinker(),{emit,mark}=link;
  const slot=(offset,value)=>{emit(record.record_immediate(),value);emit(record.record_store(),offset);};
  const call=()=>emit(record.record_call(),0,'kernel','kernelFailure');
  emit(record.record_frame(),layout.frameBytes);
  emit(record.record_resident_allocate(),layout.totalBytes);emit(record.record_map(),'allocationFailure');
  [stateWords,0,0,layout.inputOffset,0,0,1,0].forEach((v,i)=>slot(i*8,v));
  call();slot(48,0);
  mark('read');emit(gs.stream_receive(),layout.inputOffset,inputBytes,'read','eof','ioFailure');
  emit(gs.stream_chunk(),maximumBytes,'inputLimit',layout.inputOffset);
  call();emit(record.record_jump(),'read');
  mark('eof');slot(16,0);slot(32,0);slot(40,1);call();
  emit(record.record_view_fixed(),8,layout.outputBytes);
  emit(record.record_empty(),'success');emit(record.record_fd(),1);mark('write');
  emit(record.record_io(),1,'write','ioFailure','write');
  mark('success');emit(elf.elf_exit(0n));
  mark('ioFailure');emit(elf.elf_exit(2n));
  mark('kernelFailure');emit(elf.elf_exit(3n));
  mark('allocationFailure');emit(elf.elf_exit(4n));
  mark('inputLimit');emit(elf.elf_exit(6n));
  const kernelAt=link.offset();mark('kernel',kernel.kernel.entrypoints[plan.dispatchName]);link.append(kernel.kernel.bytes);
  const code=link.finish(),image=buildNativeLinuxElf(code,{isolate,read:true,memory:true});
  return {image,kernelOffset:image.length-code.length+kernelAt,kernelBytes:kernel.kernel.bytes.length};
}
function _r14_1_receipt(plan,materialized){
  const {image,kernelOffset,kernelBytes}=materialized;
  checkNativeLinuxElfHeader(image);
  return {schema:'gs-code/native-stream-linux-v1',target:'x86_64-linux',
    begin:plan.beginName,feed:plan.feedName,semanticHash:plan.program.semanticHash,
    dispatcherSemanticHash:plan.projected.semanticHash,templateHash:plan.templateHash,
    imageHash:_r14_1_hash(image),bytes:image.length,settings:plan.settings,
    kernel:{offset:kernelOffset,bytes:kernelBytes,closures:1},
    runtime:{interpreter:false,dynamicLinker:false,libc:false,node:false,hostCallbacks:false,
      input:'raw-stdin',output:'owned-s32-little-endian-prefix',state:'persistent-private-fixed-arena',
      initializationCalls:1,eofCalls:1,systemCalls:['read','mmap','write','exit'],
      isolation:plan.settings.isolate?'gs-seccomp-read-fd0-write-fd1-private-rw-map-exit':'none',
      isolationSetup:plan.settings.isolate?['prctl','seccomp']:[],
      exitCodes:{0:'transport-completed; inspect semantic result',2:'io-failure',3:'kernel-failure',4:'allocation-failure',5:'isolation-failure',6:'input-limit'}},
    verification:{header:'independently-decoded',body:'canonical-reproduction',semanticMachineEquivalence:false}};
}
export function compileNativeLinuxStream(input,beginName,feedName,options={}){
  const plan=_r14_1_prepare(input,beginName,feedName,options),materialized=_r14_1_materialize(plan);
  return {image:materialized.image,manifest:_r14_1_receipt(plan,materialized)};
}
export function verifyNativeLinuxStream(input,beginName,feedName,bytes,options={}){
  if(!(bytes instanceof Uint8Array))_r14_1_fail('expected executable bytes');
  checkNativeLinuxElfHeader(bytes);
  const plan=_r14_1_prepare(input,beginName,feedName,options),materialized=_r14_1_materialize(plan);
  if(!materialized.image.equals(Buffer.from(bytes)))_r14_1_fail('executable differs from canonical GS compilation');
  return _r14_1_receipt(plan,materialized);
}

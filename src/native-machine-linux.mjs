import { compileNativeMachine } from "./native-machine.mjs";
import { verifyNativeLinuxExecutable } from "./native-machine-linux-verify.mjs";
import { linkNativeLinuxScalar } from "./native-machine-linux-container.mjs";
import { compileNativeSelfhostImage } from "./native-machine-selfhost.mjs";
import { validateNativeProgram, compileNative } from "./native-language.mjs";
import { linuxUsesRegions, linuxUsesDivRem } from "./native-machine-linux-regions-domain.mjs";
import { compileNativeLinuxRegions, linkLinuxRegionPlan } from "./native-machine-linux-regions.mjs";
import { sourceRegionResult, linuxBorrowedRegionPlan } from "./native-machine-linux-borrowed-domain.mjs";
import { compileNativeLinuxSourceScalar, NativeSourceProjectionUnsupported, nativeSourceTransport, withNativeSourceCompiler } from "./native-machine-linux-source.mjs";
import { machineFunction, isMachineControlRegion, MachineLoweringUnsupported } from "./native-machine-domain.mjs";
import { renderNativeDeclaration } from "./native-source.mjs";
import { checkLinuxRegionImage } from "./native-machine-linux-regions-verify.mjs";
import {readFileSync} from "node:fs";
import {createHash} from "node:crypto";
import {runNativeProgram} from "./native-language.mjs";
import {buildNativeLinuxElf, createLinuxTemplateLinker} from "./native-machine-linux-container.mjs";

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

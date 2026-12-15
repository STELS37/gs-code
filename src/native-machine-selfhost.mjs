// Projection of the existing arithmetic DAG onto the GS-owned x86
// emitter. The byte verifier remains independent from this construction.
import {readFileSync,writeFileSync,mkdtempSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {spawnSync} from "node:child_process";
import {compileNative} from "./native-language.mjs";
import {machineFunction,MachineLoweringUnsupported} from "./native-machine-domain.mjs";
import {machineArguments,machineAssembly} from "./native-machine-targets.mjs";
import {makeMachineGraph} from "./native-machine-plan.mjs";
import {x86Immediate} from "./native-machine-x86.mjs";
import {verifyNativeMachine} from "./native-machine-verify.mjs";
import {compileNativeLinuxRegions} from "./native-machine-linux-regions.mjs";
import {nativeFunctions as gs} from "./generated/native-x86-codegen.mjs";

const source=new URL("./selfhost/x86-codegen.gs",import.meta.url);
const ops=Object.freeze({var:1,literal:2,add:3,sub:4,mul:5,neg:6});
const fail=m=>{throw new MachineLoweringUnsupported("GS self-host x86: "+m);};
const maximumNodes=65536;

export function prepareNativeX86Codegen(input,name){
  const {program,fn,scale}=machineFunction(input,name,"x86_64-sysv");
  if(scale!==1n)fail("scaled recurrence requires the ordinary quotient lowering");
  const root=makeMachineGraph(fn.body,64),nodes=new Map(),pending=[root];
  while(pending.length){
    const n=pending.pop();if(nodes.has(n.id))continue;
    if(!Object.hasOwn(ops,n.op))fail("non-arithmetic node "+n.op);
    nodes.set(n.id,n);pending.push(...n.args);
  }
  const count=nodes.size,ordered=[...nodes.values()].sort((a,b)=>a.id-b.id);
  if(count<1||count>maximumNodes||root.id!==count)fail("graph exceeds current machine representation");
  const graph=ordered.flatMap((n,i)=>{
    if(n.id!==i+1||n.args.some(a=>a.id>=n.id))fail("invalid DAG order");
    const a=n.op==="var"?machineArguments[fn.parameters.findIndex(p=>p.name===n.name)]:n.args[0]?.id??0,
      b=n.args[1]?.id??0;
    if(a===undefined)fail("invalid argument location");
    return [ops[n.op],a,b,...(n.op==="literal"?x86Immediate(n.value,8):Array(8).fill(0))];
  });
  return {program,fn,count,graph,workspace:Number(gs.xc_capacity(BigInt(count)))};
}

export function decodeNativeX86Codegen(plan,state){
  if(state.length!==plan.workspace||Number(state[0])!==1)
    fail("emitter rejected graph at node "+String(state[10]));
  const [start,length,frame,writes,reads,instructions,highWater]=[8,9,3,6,7,5,2].map(i=>Number(state[i]));
  const base=Number(gs.xc_base(BigInt(plan.count)));
  if(!Number.isSafeInteger(start)||!Number.isSafeInteger(length)||start<base||start>base+7||
    length<1||length>65536||start+length>state.length||Number(state[1])!==start+length||
    !Number.isSafeInteger(highWater)||highWater<0||highWater>plan.count||
    frame!==Math.ceil(highWater/2)*16)fail("invalid emitter output geometry");
  const values=Array.from(state.slice(start,start+length),Number);
  if(values.some(v=>!Number.isInteger(v)||v<0||v>255))fail("invalid machine byte");
  const bytes=Buffer.from(values);
  return {bytes,frame,writes,reads,instructions,highWater};
}

const projection=Object.freeze({statusWord:0,successValue:1,startWord:8,lengthWord:9});
let compilerSource,compilerProgram;
const compilerImages=new Map();
export function nativeX86CompilerImage({image=false,compact=true}={}){
  const text=readFileSync(source,"utf8");
  if(compilerSource!==text){
    compilerProgram=compileNative(text);compilerSource=text;compilerImages.clear();
  }
  const key=JSON.stringify([image,compact]);
  if(!compilerImages.has(key))compilerImages.set(key,compileNativeLinuxRegions(compilerProgram,
    image?"xc_build_image":"xc_build",{kind:"s32",zeroOwned:true,
      ...(compact?{outputSlice:projection}:{}),entryDomains:{n:[1,maximumNodes]}}));
  const artifact=compilerImages.get(key);
  return {image:Buffer.from(artifact.image),manifest:structuredClone(artifact.manifest)};
}
export function packNativeX86Input(plan,prefix){
  const image=prefix!==undefined,header=image?32:24,
    prefixBytes=image?Buffer.from(prefix):Buffer.alloc(0);
  const b=Buffer.alloc(header+4*(plan.graph.length+prefixBytes.length));
  b.writeBigUInt64LE(BigInt(plan.workspace+prefixBytes.length),0);
  b.writeBigUInt64LE(BigInt(plan.graph.length),8);
  if(image)b.writeBigUInt64LE(BigInt(prefixBytes.length),16);
  b.writeBigInt64LE(BigInt(plan.count),header-8);
  plan.graph.forEach((v,i)=>b.writeInt32LE(v,header+4*i));
  prefixBytes.forEach((v,i)=>b.writeInt32LE(v,header+4*(plan.graph.length+i)));
  return b;
}
export function runNativeX86Compiler(plan,{prefix,compact=true}={}){
  if(process.platform!=="linux"||process.arch!=="x64")fail("native generator needs Linux x86-64");
  const artifact=nativeX86CompilerImage({image:prefix!==undefined,compact}),
    dir=mkdtempSync(join(tmpdir(),"gs-x86-")),workspace=plan.workspace+(prefix?.length??0);
  try{
    const file=join(dir,"compiler");writeFileSync(file,artifact.image,{mode:0o700});
    const r=spawnSync(file,[],{input:packNativeX86Input(plan,prefix),env:{PATH:""},
      timeout:30000,maxBuffer:4*workspace+65536});
    if(r.status!==0||!compact&&r.stdout.length!==4*workspace)
      fail("native generator exit "+String(r.status??r.error?.message??r.signal));
    return compact?r.stdout:Array.from({length:workspace},(_,i)=>r.stdout.readInt32LE(4*i));
  }finally{rmSync(dir,{recursive:true,force:true});}
}
// Raw image construction. The shared ELF exporter independently checks
// the complete wrapper, admission kernel and computation before export.
export function compileNativeSelfhostImage(input,name,prefix){
  const plan=prepareNativeX86Codegen(input,name);
  return runNativeX86Compiler(plan,{prefix});
}

export function compileNativeSelfhostMachine(input,name,{proofCacheDir,execution="native"}={}){
  const plan=prepareNativeX86Codegen(input,name);
  const emitted=execution==="native"?{bytes:runNativeX86Compiler(plan)}:execution==="seed"?
    decodeNativeX86Codegen(plan,gs.xc_build(Array(plan.workspace).fill(0n),plan.graph.map(BigInt),BigInt(plan.count))):
    fail("unknown execution selection");
  const evidence=verifyNativeMachine(plan.program,name,emitted.bytes,{width:64,interpretation:"signed",proofCacheDir});
  if(execution==="seed"&&(evidence.stackBytes!==emitted.frame||evidence.stackReads!==emitted.reads||
    evidence.stackWrites!==emitted.writes||evidence.instructions!==emitted.instructions))
    fail("allocator receipt differs from independent decoder");
  const target="x86_64-sysv",symbol="gs_machine_"+name;
  return {schema:"gs-code/native-machine-v1",target,symbol,
    hex:emitted.bytes.toString("hex"),assembly:machineAssembly(target,symbol,emitted.bytes),
    codeHash:evidence.codeHash,evidence,selection:{method:"gs-selfhost-dag",schedule:"last-use",
      execution,storage:evidence.stackBytes?"private-stack":"registers",stackBytes:evidence.stackBytes,
      stackReads:evidence.stackReads,stackWrites:evidence.stackWrites,
      ...(execution==="seed"?{peakSlots:emitted.highWater}:{}),
      candidates:1,graphNodes:plan.count}};
}

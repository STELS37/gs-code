// Project canonical arithmetic and decision DAGs to the native GS
// emitter. Its machine output is always independently verified.
import {writeFileSync,mkdtempSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {spawnSync} from "node:child_process";
import {compileNative} from "./native-language.mjs";
import {machineFunction,MachineLoweringUnsupported} from "./native-machine-domain.mjs";
import {machineArguments,machineAssembly} from "./native-machine-control-codegen.mjs";
import {makeMachineGraph} from "./native-machine-riscv.mjs";
import {x86Immediate} from "./native-machine-x86.mjs";
import {verifyNativeMachine} from "./native-machine-verify.mjs";
import {compileNativeLinuxRegions} from "./native-machine-linux-regions.mjs";
import {nativeFunctions as gs} from "../scripts/legacy-archive/generated/native-x86-codegen.mjs";
import {nativeFunctions as controlGS} from "../scripts/legacy-archive/generated/native-x86-control.mjs";
import {machineControlPlan} from "./native-machine-control.mjs";
import {isNativeArithmeticRegion} from "./native-polynomial.mjs";
import {machineResidueClass,machineScale,quotientArithmeticRoot} from "./native-machine-control-codegen.mjs";
import {selfhostModules,readSelfhostSource} from "./selfhost/modules.mjs";

const source=kind=>readSelfhostSource(selfhostModules.find(m=>m.source==="selfhost/"+kind+".gs"));
const ops=Object.freeze({var:1,literal:2,add:3,sub:4,mul:5,neg:6});
const fail=m=>{throw new MachineLoweringUnsupported("GS self-host x86: "+m);};
const maximumNodes=65536;

function arithmeticRows(root,parameters){
  const top=makeMachineGraph(root,64),nodes=new Map(),pending=[top];
  while(pending.length){
    const n=pending.pop();if(nodes.has(n.id))continue;
    if(!Object.hasOwn(ops,n.op))fail("non-arithmetic node "+n.op);
    nodes.set(n.id,n);pending.push(...n.args);
  }
  const count=nodes.size,ordered=[...nodes.values()].sort((a,b)=>a.id-b.id);
  if(count<1||count>maximumNodes||top.id!==count)fail("graph exceeds current machine representation");
  const graph=ordered.flatMap((n,i)=>{
    if(n.id!==i+1||n.args.some(a=>a.id>=n.id))fail("invalid DAG order");
    const a=n.op==="var"?machineArguments[parameters.findIndex(p=>p.name===n.name)]:n.args[0]?.id??0,
      b=n.args[1]?.id??0;
    if(a===undefined)fail("invalid argument location");
    return [ops[n.op],a,b,...(n.op==="literal"?x86Immediate(n.value,8):Array(8).fill(0))];
  });
  return {count,graph};
}
export function prepareNativeX86Codegen(input,name){
  const {program,fn,scale}=machineFunction(input,name,"x86_64-sysv");
  if(scale!==1n)fail("scaled recurrence requires quotient lowering");
  const {count,graph}=arithmeticRows(fn.body,fn.parameters);
  return {program,fn,kind:"arithmetic",count,graph,workspace:Number(gs.xc_capacity(BigInt(count)))};
}
export function prepareNativeX86Control(input,name){
  const {program,fn,scale}=machineFunction(input,name,"x86_64-sysv");
  const {shift}=machineScale(scale,64);
  const plan=isNativeArithmeticRegion(fn.body)?{root:{kind:"leaf",root:fn.body}}:machineControlPlan(fn,"x86_64-sysv");
  if(!plan.order)plan.order=[plan.root];
  const blocks=plan.order.length,
    positions=new Map(plan.order.map((n,i)=>[n,i+1])),arity=fn.parameters.length;
  if(blocks<1||blocks>maximumNodes||positions.get(plan.root)!==1)fail("invalid decision DAG extent");
  const records=[],data=[],kernels=new Map();let maxn=1,count=0,bound=0;
  const append=words=>{const offset=8*blocks+data.length;for(const w of words)data.push(w);return offset;};
  function kernel(root){
    if(!kernels.has(root)){
      const p=arithmeticRows(root,fn.parameters);
      maxn=Math.max(maxn,p.count);count+=p.count;
      kernels.set(root,{offset:append(p.graph),count:p.count});
    }
    return kernels.get(root);
  }
  for(const [i,n] of plan.order.entries()){
    if(n.kind==="leaf"){
      const p=kernel(scale===1n?n.root:quotientArithmeticRoot(n.root,scale,64));
      records.push(0,0,0,shift,0,0,p.offset,p.count);
      bound+=32*p.count+36;continue;
    }
    const yes=positions.get(n.yes),no=positions.get(n.no),g=n.guard;
    if(yes<=i+1||no<=i+1||yes===undefined||no===undefined)fail("nonforward decision edge");
    const cond=g.op==="lt"?140:132;
    if(g.computed){
      const p=kernel(g.root);records.push(1,yes,no,cond,0,0,p.offset,p.count);
      bound+=32*p.count+32+12+10*arity+11;continue;
    }
    const a=machineArguments[g.left];
    if(a===undefined)fail("unknown comparison operand");
    if(g.op==="residue"){
      const residue=BigInt(g.right.value),c=machineResidueClass(BigInt(g.right.modulus),residue,64);
      if(c.mask!==undefined&&residue===0n&&c.mask<=2147483647n){
        records.push(6,yes,no,132,a,0,append(x86Immediate(c.mask,4)),4);
        bound+=18;
      }else{
        const words=(c.mask!==undefined?[c.mask,c.limit]:[c.offset,c.inverse,c.limit]).flatMap(v=>x86Immediate(v,8));
        records.push(c.mask!==undefined?4:5,yes,no,c.mask!==undefined?132:134,a,0,append(words),words.length);
        bound+=54;
      }
    }else if(g.right.kind==="parameter"){
      const b=machineArguments[g.right.index];if(b===undefined)fail("unknown comparison operand");
      records.push(2,yes,no,cond,a,b,0,0);bound+=14;
    }else{
      records.push(3,yes,no,cond,a,0,append(x86Immediate(g.right.value,8)),8);bound+=24;
    }
  }
  const floor=Number(controlGS.cc_floor(BigInt(blocks),BigInt(maxn))),
    workspace=floor+bound;
  if(!Number.isSafeInteger(workspace)||workspace*4>0xffffffff||8*blocks+data.length>0x3fffffff)
    fail("decision graph exceeds physical arena");
  return {program,fn,kind:"control",count,graph:records.concat(data),blocks,maxn,arity,workspace,floor};
}
export function prepareNativeX86(input,name){
  const {fn,scale}=machineFunction(input,name,"x86_64-sysv");
  return isNativeArithmeticRegion(fn.body)&&scale===1n?prepareNativeX86Codegen(input,name):prepareNativeX86Control(input,name);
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
export function decodeNativeX86Control(plan,state){
  const start=Number(state[8]),length=Number(state[9]);
  if(state.length!==plan.workspace||Number(state[0])!==1||!Number.isSafeInteger(start)||
    !Number.isSafeInteger(length)||start<plan.floor||length<1||length>65536||
    start+length!==state.length||Number(state[1])!==state.length)fail("invalid control emission at block "+state[10]);
  const words=Array.from(state.slice(start),Number);
  if(words.some(v=>!Number.isInteger(v)||v<0||v>255))fail("invalid control byte");
  return {bytes:Buffer.from(words)};
}

const projection=Object.freeze({statusWord:0,successValue:1,startWord:8,lengthWord:9});
const compilerPrograms=new Map(),compilerImages=new Map();
export function nativeX86CompilerImage({image=false,compact=true,control=false}={}){
  const kind=control?"x86-control":"x86-codegen",text=source(kind);
  if(compilerPrograms.get(kind)?.text!==text){
    compilerPrograms.set(kind,{text,program:compileNative(text)});
    for(const key of compilerImages.keys())if(key.startsWith(kind+":"))compilerImages.delete(key);
  }
  const key=kind+":"+JSON.stringify([image,compact]),
    entry=control?(image?"cc_build_image":"cc_build"):(image?"xc_build_image":"xc_build"),
    entryDomains=control?{blocks:[1,maximumNodes],maxn:[1,maximumNodes],arity:[0,6]}:{n:[1,maximumNodes]};
  if(!compilerImages.has(key))compilerImages.set(key,compileNativeLinuxRegions(compilerPrograms.get(kind).program,
    entry,{kind:"s32",zeroOwned:true,...(compact?{outputSlice:projection}:{}),entryDomains}));
  const artifact=compilerImages.get(key);
  return {image:Buffer.from(artifact.image),manifest:structuredClone(artifact.manifest)};
}
export function packNativeX86Input(plan,prefix){
  const image=prefix!==undefined,prefixBytes=image?Buffer.from(prefix):Buffer.alloc(0),
    scalars=plan.kind==="control"?[plan.blocks,plan.maxn,plan.arity]:[plan.count],
    regions=[plan.workspace+prefixBytes.length,plan.graph.length,...(image?[prefixBytes.length]:[])],
    header=8*(regions.length+scalars.length);
  const b=Buffer.alloc(header+4*(plan.graph.length+prefixBytes.length));
  regions.forEach((v,i)=>b.writeBigUInt64LE(BigInt(v),8*i));
  scalars.forEach((v,i)=>b.writeBigInt64LE(BigInt(v),8*(regions.length+i)));
  plan.graph.forEach((v,i)=>b.writeInt32LE(v,header+4*i));
  prefixBytes.forEach((v,i)=>b.writeInt32LE(v,header+4*(plan.graph.length+i)));
  return b;
}
export function runNativeX86Compiler(plan,{prefix,compact=true}={}){
  if(process.platform!=="linux"||process.arch!=="x64")fail("native generator needs Linux x86-64");
  const artifact=nativeX86CompilerImage({image:prefix!==undefined,compact,control:plan.kind==="control"}),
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
  const plan=prepareNativeX86(input,name);
  return runNativeX86Compiler(plan,{prefix});
}
export function compileNativeSelfhostMachine(input,name,{proofCacheDir,execution="native"}={}){
  const plan=prepareNativeX86(input,name);
  const emitted=execution==="native"?{bytes:runNativeX86Compiler(plan)}:execution==="seed"?
    (plan.kind==="control"?decodeNativeX86Control(plan,controlGS.cc_build(Array(plan.workspace).fill(0n),plan.graph.map(BigInt),
      BigInt(plan.blocks),BigInt(plan.maxn),BigInt(plan.arity))):
      decodeNativeX86Codegen(plan,gs.xc_build(Array(plan.workspace).fill(0n),plan.graph.map(BigInt),BigInt(plan.count)))):
    fail("unknown execution selection");
  const evidence=verifyNativeMachine(plan.program,name,emitted.bytes,{width:64,interpretation:"signed",proofCacheDir});
  if(execution==="seed"&&plan.kind==="arithmetic"&&(evidence.stackBytes!==emitted.frame||evidence.stackReads!==emitted.reads||
    evidence.stackWrites!==emitted.writes||evidence.instructions!==emitted.instructions))
    fail("allocator receipt differs from independent decoder");
  const target="x86_64-sysv",symbol="gs_machine_"+name;
  return {schema:"gs-code/native-machine-v1",target,symbol,
    hex:emitted.bytes.toString("hex"),assembly:machineAssembly(target,symbol,emitted.bytes),
    codeHash:evidence.codeHash,evidence,selection:{method:"gs-selfhost-dag",schedule:plan.kind==="control"?"decision-dag-last-use":"last-use",
      execution,storage:evidence.stackBytes?"private-stack":"registers",stackBytes:evidence.stackBytes,
      stackReads:evidence.stackReads,stackWrites:evidence.stackWrites,
      ...(execution==="seed"&&plan.kind==="arithmetic"?{peakSlots:emitted.highWater}:{}),
      ...(plan.kind==="control"?{decisionBlocks:plan.blocks}:{}),
      candidates:1,graphNodes:plan.count}};
}

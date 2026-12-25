import { writeFileSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { compileNative, validateNativeProgram } from './native-language.mjs';
import { machineFunction, MachineLoweringUnsupported, admitNativeMachineArguments, machineTarget } from './native-machine-domain.mjs';
import { machineArguments, machineAssembly, machineResidueClass, machineScale, quotientArithmeticRoot } from './native-machine-control-codegen.mjs';
import { verifyNativeMachine } from './native-machine-verify.mjs';
import { compileNativeLinuxRegions } from './native-machine-linux-regions.mjs';
import { nativeFunctions as gs } from '../scripts/legacy-archive/generated/native-x86-codegen.mjs';
import { nativeFunctions as controlGS } from '../scripts/legacy-archive/generated/native-x86-control.mjs';
import { machineControlPlan } from './native-machine-control.mjs';
import { isNativeArithmeticRegion } from './native-polynomial.mjs';
import { selfhostModules, readSelfhostSource } from './selfhost/modules.mjs';
import { createHash } from 'node:crypto';
import { compileNativeMachine } from './native-machine.mjs';
import { verifyNativeFirmware } from './native-machine-firmware-verify.mjs';
import { mps2An385, planMachineMemoryFlow } from './native-machine-memory.mjs';
import { machineScheduleCandidates, machineSchedulePressure } from './native-machine-schedule.mjs';
import { machineStorage } from './native-machine-storage.mjs';
import { planNativeArithmetic } from './native-arithmetic-opt.mjs';

// Project canonical arithmetic and decision DAGs to the native GS
// emitter. Its machine output is always independently verified.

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

// --- Merged from src/native-machine-selfhost.mjs (GS-CODE-RETIRE-ROOT-MJS-MASS-CLUSTER-R11) ---
// Compose independently verified Thumb kernels into a freestanding reset
// image. The board adapter emits an explicit ordered RAM/MMIO protocol.
// The independent protocol decoder checks the actual linked wrapper.
const digest=bytes=>createHash("sha256").update(bytes).digest("hex");
const board=mps2An385;
const _r11g1_fail=reason=>{throw new Error("GS firmware: "+reason);};

export function compileNativeFirmware(input,invocations,{testExit=false,optimize=true,optimizeMemory=optimize,proofCacheDir,objective="latency",rewrites}={}){
  const program=validateNativeProgram(input);
  if(!Array.isArray(invocations)||!invocations.length)_r11g1_fail("expected nonempty invocation list");
  const memory=board.memory,resultsBytes=invocations.length*4;
  memory.range(board.resultBase,resultsBytes+(testExit?8:0),"w",4);
  memory.range(board.stackTop-board.stackBytes,board.stackBytes,"w",8);
  if(board.resultBase+resultsBytes+(testExit?8:0)>board.stackTop-board.stackBytes)_r11g1_fail("results overlap stack");
  const uart=memory.device("uart0.data","w").address,
    control=memory.device("uart0.control","w"),baud=memory.device("uart0.bauddiv","w"),state=memory.device("uart0.state","r");
  const kernels=new Map(),calls=[];
  for(const invocation of invocations){
    if(!invocation||typeof invocation.function!=="string")_r11g1_fail("invalid invocation");
    const name=invocation.function,args=admitNativeMachineArguments(program,name,invocation.arguments,{target:board.target});
    if(!kernels.has(name))kernels.set(name,compileNativeMachine(program,name,{target:board.target,optimize,proofCacheDir,objective,rewrites}));
    calls.push({name,args});
  }
  // Every call result is a distinct SSA word. This reset protocol owns
  // its allocated result area; a kernel or a device call is a barrier
  // between adjacent result transfers. Preserve every stored result.
  const transfers=calls.flatMap((_,i)=>[
    {kind:"barrier"},{kind:"write",address:board.resultBase+i*4,bytes:4,value:"result:"+i},
    {kind:"read",address:board.resultBase+i*4,bytes:4}]);
  const plan=planMachineMemoryFlow(memory,transfers,{exclusive:[{address:board.resultBase,bytes:resultsBytes}]});
  const forwarded=new Set(optimizeMemory?plan.forwarded:[]);
  const half=[],labels=new Map(),fixups=[];
  const pc=()=>board.vectorBytes+half.length*2;
  const emit=(...hs)=>half.push(...hs);
  const label=name=>{if(labels.has(name))_r11g1_fail("duplicate label");labels.set(name,pc());};
  const constant=(r,v)=>emit(...thumbConstant(r,v));
  const bl=name=>{fixups.push({offset:half.length,address:pc(),name});emit(0,0);};
  const load=(dst,base,offset)=>emit(0x6800|((offset/4)<<6)|(base<<3)|dst);
  const store=(src,base,offset)=>emit(0x6000|((offset/4)<<6)|(base<<3)|src);
  const waitTx=()=>{
    const start=pc();
    load(3,1,state.address-uart);emit(0x4213); // TST r3,r2
    const delta=start-(pc()+4);emit(0xd100|((delta>>1)&255)); // BNE
  };
  label("reset");
  constant(1,uart);constant(0,16);store(0,1,baud.address-uart);
  constant(0,1);store(0,1,control.address-uart);
  constant(4,board.resultBase);
  for(let index=0;index<calls.length;index++){
    const call=calls[index];
    call.args.forEach((value,r)=>constant(r,value));
    bl("kernel:"+call.name);
    store(0,4,0);
    // A forwarded load uses the already resident result in r0. STR and
    // pointer advancement do not change that register.
    if(!forwarded.has(index*3+2))load(0,4,0);
    emit(0x3404);
    bl("uart.word");
  }
  // Drain transmitter before completion; hardware images then sleep forever.
  constant(1,uart);constant(2,1);waitTx();
  if(testExit){
    // QEMU semihosting SYS_EXIT_EXTENDED: only the optional test image.
    constant(0,0x20026);store(0,4,0);constant(0,0);store(0,4,4);
    emit(thumbMove(1,4));constant(0,0x20);emit(0xbeab);
  }
  label("halt");emit(0xbf30,0xe7fd); // WFI; B halt
  label("fault");emit(0xe7fe); // terminal fault loop
  label("uart.word");
  constant(1,uart);constant(2,1);
  for(let byte=0;byte<4;byte++){
    waitTx();emit(0xb2c3); // UXTB r3,r0
    store(3,1,0);
    if(byte!==3)emit(0x0a00); // LSRS r0,r0,#8
  }
  emit(0x4770);
  for(const [name,k] of kernels){
    label("kernel:"+name);
    const raw=Buffer.from(k.hex,"hex");for(let i=0;i<raw.length;i+=2)emit(raw.readUInt16LE(i));
  }
  for(const f of fixups){
    const target=labels.get(f.name),delta=target-(f.address+4);
    if(!Number.isInteger(target)||delta%2||delta<-(1<<24)||delta>=(1<<24))_r11g1_fail("branch relocation out of range");
    const v=delta&0x1ffffff,S=v>>>24&1,I1=v>>>23&1,I2=v>>>22&1;
    half[f.offset]=0xf000|(S<<10)|(v>>>12&1023);
    half[f.offset+1]=0xd000|((1^(I1^S))<<13)|((1^(I2^S))<<11)|(v>>>1&2047);
  }
  const image=Buffer.alloc(board.vectorBytes+half.length*2);
  memory.range(board.vectorBase,image.length,"x",2);
  image.writeUInt32LE(board.stackTop,0);image.writeUInt32LE(labels.get("reset")|1,4);
  // 16 core + 32 board interrupt vectors. Reserved entries remain zero.
  for(let i=2;i<48;i++)if(![7,8,9,10,13].includes(i))image.writeUInt32LE(labels.get("fault")|1,i*4);
  half.forEach((h,i)=>image.writeUInt16LE(h,board.vectorBytes+i*2));
  const entries=[];
  for(const [name,k] of kernels){
    const offset=labels.get("kernel:"+name),raw=image.subarray(offset,offset+k.evidence.bytes);
    if(digest(raw)!==k.codeHash)_r11g1_fail("kernel relocation changed bytes");
    entries.push({function:name,offset,bytes:raw.length,interpretation:k.evidence.interpretation});
  }
  const manifest=verifyNativeFirmware(program,invocations,image,{kernels:entries,testExit,proofCacheDir});
  return {schema:"gs-code/native-firmware-v1",board:board.id,target:board.target,semanticHash:program.semanticHash,image,manifest};
}

// --- Merged from src/native-machine-selfhost.mjs (GS-CODE-RETIRE-ROOT-MJS-MASS-CLUSTER-R11) ---
// Thumb/Thumb-2 lowering for ARMv7-M (Cortex-M3).
// Values are words modulo 2^32. The common refinement checker establishes
// their exact signed/unsigned interpretation at the callable boundary.
const abi=machineTarget("armv7m-thumb"),low=r=>r<8;
export function thumbHalfwords(words){
  const bytes=new Uint8Array(words.length*2),view=new DataView(bytes.buffer);
  words.forEach((w,i)=>view.setUint16(i*2,w,true));return bytes;
}
export function thumbMove(dst,src){return 0x4600|((dst&8)<<4)|(src<<3)|(dst&7);}
export function thumbConstant(r,value){
  const v=Number(BigInt.asUintN(32,BigInt(value))),part=(top,imm)=>[
    (top?0xf2c0:0xf240)|((imm>>>11&1)<<10)|(imm>>>12&15),
    ((imm>>>8&7)<<12)|(r<<8)|(imm&255)];
  if(low(r)&&v<=255)return [0x2000|(r<<8)|v];
  return [...part(false,v&65535),...(v>>>16?part(true,v>>>16):[])];
}
// Shared target instruction selection for both scalar and physical effects.
export function prepareThumbArithmetic(n,immediates){
  n.inputs=n.args;
  if(immediates&&n.op==="mul"){
    const k=n.args.find(a=>a.op==="literal"&&a.value>0n&&(a.value&(a.value-1n))===0n);
    if(k){n.inputs=[n.args[0]===k?n.args[1]:n.args[0]];n.shift=k.value.toString(2).length-1;}
  }
  if(immediates&&(n.op==="add"||n.op==="sub")){
    const k=n.op==="sub"?n.args[1]:n.args.find(a=>a.op==="literal");
    if(k?.op==="literal"){
      const other=n.args[0]===k?n.args[1]:n.args[0],delta=BigInt.asIntN(32,k.value)*(n.op==="sub"?-1n:1n);
      if(delta>=-255n&&delta<=255n){n.inputs=[other];n.delta=Number(delta);}
    }
  }
}
export function emitThumbArithmetic(n,dst,ra,rb,{emit,move,preferWide=false}){
  if(n.shift!==undefined){
    if(n.shift===0)move(dst,ra);
    else if(low(dst)&&low(ra))emit((n.shift<<6)|(ra<<3)|dst);
    else emit(0xea4f,((n.shift>>>2)<<12)|(dst<<8)|((n.shift&3)<<6)|ra);
  }else if(n.delta!==undefined){
    if(n.delta===0)move(dst,ra);
    else if(low(dst)&&low(ra)&&Math.abs(n.delta)<=7)emit((n.delta>0?0x1c00:0x1e00)|(Math.abs(n.delta)<<6)|(ra<<3)|dst);
    else if(low(dst)&&low(ra)){move(dst,ra);emit((n.delta>0?0x3000:0x3800)|(dst<<8)|Math.abs(n.delta));}
    else {
      // ADDW/SUBW immediate (i:imm3:imm8), no flags.
      emit((n.delta>0?0xf200:0xf2a0)|ra,(dst<<8)|Math.abs(n.delta));
    }
  }else if(n.op==="neg"){
    if(low(dst)&&low(ra))emit(0x4240|(ra<<3)|dst);
    else emit(0xf1c0|ra,dst<<8); // RSB.W Rd,Rn,#0
  }else if(n.op==="add"||n.op==="sub"){
    if(low(dst)&&low(ra)&&low(rb))emit((n.op==="add"?0x1800:0x1a00)|(rb<<6)|(ra<<3)|dst);
    else emit((n.op==="add"?0xeb00:0xeba0)|ra,(dst<<8)|rb);
  }else if(n.op==="mul"){
    if(!preferWide&&low(dst)&&low(ra)&&low(rb)&&(dst===ra||dst===rb))
      emit(0x4340|((dst===ra?rb:ra)<<3)|dst);
    else emit(0xfb00|ra,0xf000|(dst<<8)|rb);
  }else throw new Error("Unknown Thumb arithmetic operation "+n.op);
}
export function emitThumbStackAccess(read,r,offset,emit){
  if(low(r)&&offset<=1020)emit((read?0x9800:0x9000)|(r<<8)|(offset>>2));
  else emit(read?0xf8dd:0xf8cd,(r<<12)|offset);
}
export function finishThumbFrame(words,instructions,info){
  const prologue=[],epilogue=[];
  for(let remaining=info.stackBytes;remaining;){
    const chunk=Math.min(remaining,504);remaining-=chunk;
    prologue.push(0xb080|(chunk>>2));epilogue.unshift(0xb000|(chunk>>2));
  }
  return {bytes:thumbHalfwords([...prologue,...words,...epilogue,0x4770]),
    instructions:instructions+prologue.length+epilogue.length+1};
}
export function scheduleThumb(fn,root,{immediates=true,preferWide=false,ordering="source",stack=false,outputRegister,reservedRegisters=[]}={}){
  const result=makeMachineGraph(root,32),sourceOrder=[],seen=new Set();
  const words=[];let instructions=0;
  function prepare(n){
    if(seen.has(n))return;seen.add(n);n.inputs=n.args;
    prepareThumbArithmetic(n,immediates);
    n.inputs.forEach(prepare);sourceOrder.push(n);
  }
  prepare(result);
  const chosen=ordering==="pressure"?machineScheduleCandidates(sourceOrder,result,{registers:abi.registers.length}).at(-1):
    {name:"source",order:sourceOrder,...machineSchedulePressure(sourceOrder,result)};
  const {order}=chosen;
  function emit(...halfwords){words.push(...halfwords);instructions++;}
  function move(dst,src){if(dst!==src)emit(thumbMove(dst,src));}
  function constant(r,v){
    const hs=thumbConstant(r,v);words.push(...hs);instructions+=hs.length===1?1:hs.length/2;
  }
  function access(read,r,offset){emitThumbStackAccess(read,r,offset,emit);}
  const storage=machineStorage(order,result,{registers:abi.registers,
    arguments:new Map(fn.parameters.map((p,i)=>[p.name,abi.arguments[i]])),
    preserveRegisters:outputRegister===undefined?[]:[...abi.arguments.slice(0,fn.parameters.length),outputRegister,...reservedRegisters],
    wordBytes:4,stackAlignment:abi.stackAlignment,stackCapacity:stack?abi.maxStackBytes:0,constant,
    load:(r,offset)=>access(true,r,offset),store:(r,offset)=>access(false,r,offset)});
  for(const n of order){
    if(n.op==="var")continue;
    if(n.op==="literal"){storage.literal(n);continue;}
    const allocation=storage.operands(n),inputs=n.inputs.slice(),{dies,register,available}=allocation;
    const commutative=n.op==="add"||n.op==="mul";
    if(commutative&&inputs.length===2&&dies(inputs[1])&&(!dies(inputs[0])||register(inputs[1])===0))inputs.reverse();
    const a=inputs[0],b=inputs[1],ra=register(a),rb=b===undefined?undefined:register(b);
    let dst;
    if(n===result&&available(0))dst=0;
    else if(dies(a))dst=ra;
    else if(b&&dies(b))dst=rb;
    else dst=allocation.acquire();
    emitThumbArithmetic(n,dst,ra,rb,{emit,move,preferWide});
    allocation.finish(dst);
  }
  move(outputRegister??0,storage.result());
  const info=storage.describe(),frame=finishThumbFrame(words,instructions,info);
  return {...frame,cost:frame.instructions+info.stackReads+info.stackWrites,schedule:chosen.name,
    ...info,abstractPeakRegisters:chosen.peak};
}

// --- Merged from src/native-machine-selfhost.mjs (GS-CODE-RETIRE-ROOT-MJS-MASS-CLUSTER-R11) ---
// Shared x86-64 word instruction selection and emission. The scalar and
// physical backends consume the same target encodings and storage API.
const unsupported=reason=>{throw new MachineLoweringUnsupported(reason);};
export function prepareX86Arithmetic(n,width,immediates){
    n.inputs=n.args;
    if(immediates&&(n.op==="add"||n.op==="sub")){
      const k=n.op==="sub"?n.args[1]:n.args.find(a=>a.op==="literal");
      if(k?.op==="literal"){
        const other=n.args[0]===k?n.args[1]:n.args[0],signed=BigInt.asIntN(width,k.value);
        const displacement=n.op==="sub"?-signed:signed;
        if(displacement>=-2147483648n&&displacement<=2147483647n){
          n.inputs=[other];n.displacement=displacement;
          // Fuse affine offset and scaled addition into one LEA where
          // encodable. The independent decoder checks the resulting bytes.
          if(other.op==="mul"){
            const factor=other.args.find(a=>a.op==="literal"),base=factor&&(other.args[0]===factor?other.args[1]:other.args[0]);
            if(factor&&[3n,5n,9n].includes(factor.value)){
              n.inputs=[base];n.affineScale=Math.log2(Number(factor.value-1n));
            }
          }
        }
      }
    }
    if(immediates&&n.op==="mul"){
      const k=n.args.find(a=>a.op==="literal");
      if(k){
        const other=n.args[0]===k?n.args[1]:n.args[0],signed=BigInt.asIntN(width,k.value);
        const shift=k.value>0n&&(k.value&(k.value-1n))===0n?k.value.toString(2).length-1:undefined;
        if(shift!==undefined||signed>=-2147483648n&&signed<=2147483647n){
          n.inputs=[other];n.immediate=signed;n.shift=shift;
        }
      }
    }
}

// Shared exact little-endian immediate encoder for the machine targets.
export function x86Immediate(value,n){
  let v=BigInt.asUintN(n*8,BigInt(value));
  return Array.from({length:n},()=>{const b=Number(v&255n);v>>=8n;return b;});
}

export function createX86Emitter(width){
  const bytes=[];let instructions=0,cost=0;
  function emit(parts,weight=1){bytes.push(...parts);instructions++;cost+=weight;}
  function rex(r,b,x=0){const p=0x40+(width===64?8:0)+(r>=8?4:0)+(b>=8?1:0)+(x>=8?2:0);return p===0x40?[]:[p];}
  function modrm(r,b){return 0xc0+((r&7)<<3)+(b&7);}
  const imm=x86Immediate;
  function move(dst,src){if(dst!==src)emit([...rex(src,dst),0x89,modrm(src,dst)]);}
  function constant(dst,v){emit([...rex(0,dst),0xb8+(dst&7),...imm(v,width/8)]);}
  // LEA computes a register sum without accessing memory. The register
  // set excludes stack/frame encodings that would introduce displacement.
  function lea(dst,base,index,scale,displacement=0n){
    const mode=displacement===0n?0:displacement>=-128n&&displacement<=127n?1:2;
    emit([...rex(dst,base,index),0x8d,(mode<<6)+(modrm(dst,4)&0x3f),(scale<<6)+((index&7)<<3)+(base&7),...imm(displacement,mode===0?0:mode===1?1:4)]);
  }
  function leaOffset(dst,base,displacement){
    const mode=displacement===0n?0:displacement>=-128n&&displacement<=127n?1:2;
    emit([...rex(dst,base),0x8d,(mode<<6)+(modrm(dst,base)&0x3f),...imm(displacement,mode===0?0:mode===1?1:4)]);
  }
  function stackAccess(read,r,offset){
    // SIB with RSP base and no index, fixed-width word load/store.
    const mode=offset===0?0:offset<=127?1:2;
    emit([...rex(r,4),read?0x8b:0x89,(mode<<6)+((r&7)<<3)+4,0x24,
      ...imm(BigInt(offset),mode===0?0:mode===1?1:4)],2);
  }
  // A physical kernel uses R11 as a dedicated 64-bit address register.
  // The word arithmetic itself remains 32-bit. The decoder reconstructs
  // this address independently; no host pointers are passed as word values.
  let addressBase;
  function physicalAccess(read,r,address,pointer){
    if(pointer!==undefined){
      // The address-size override uses the zero-extended low 32 bits.
      emit([0x67,...rex(r,pointer),read?0x8b:0x89,((r&7)<<3)+(pointer&7)],2);return;
    }
    const base=Math.floor(address/4096)*4096,offset=address-base;
    if(base!==addressBase){
      emit([0x49,0xbb,...imm(BigInt(base),8)]);addressBase=base;
    }
    const mode=offset===0?0:offset<=127?1:2;
    emit([...rex(r,11),read?0x8b:0x89,(mode<<6)+((r&7)<<3)+3,
      ...imm(BigInt(offset),mode===0?0:mode===1?1:4)],2);
  }
  function arithmetic(n,inputs,allocation,{immediates=true,preferLea=false,result=false}={}){
    const {dies,register,available}=allocation;
    const a=inputs[0],b=inputs[1],ra=register(a),rb=b===undefined?undefined:register(b);
    const scale=immediates&&n.immediate!==undefined&&[3n,5n,9n].includes(n.immediate)?Math.log2(Number(n.immediate-1n)):undefined;
    const useLea=immediates&&(n.affineScale!==undefined||scale!==undefined||n.op==="add"&&inputs.length===2&&(!dies(a)||preferLea));
    // A final LEA or immediate multiply can target RAX directly; for
    // destructive instructions only overwrite a dead or free register.
    const offsetLea=immediates&&preferLea&&n.displacement!==undefined&&!useLea;
    const separate=useLea||offsetLea||n.immediate!==undefined&&n.shift===undefined;
    let dst;
    if((result||preferLea&&separate)&&available(0)&&(rb!==0||ra===0||separate))dst=0;
    else dst=dies(a)?ra:separate&&b&&dies(b)?rb:allocation.acquire();
    if(useLea){lea(dst,ra,n.affineScale!==undefined||scale!==undefined?ra:rb,n.affineScale??scale??0,n.affineScale!==undefined?n.displacement:0n);}
    else if(offsetLea){leaOffset(dst,ra,n.displacement);}
    else if(n.displacement!==undefined){
      move(dst,ra);
      if(n.displacement!==0n){const short=n.displacement>=-128n&&n.displacement<=127n;
        emit([...rex(0,dst),short?0x83:0x81,modrm(0,dst),...imm(n.displacement,short?1:4)]);}
    }
    else if(n.immediate!==undefined&&n.shift===undefined){
      const short=n.immediate>=-128n&&n.immediate<=127n;
      emit([...rex(dst,ra),short?0x6b:0x69,modrm(dst,ra),...imm(n.immediate,short?1:4)],3);
    }else{
      move(dst,ra);
      if(n.immediate!==undefined){
        if(n.shift!==0)emit([...rex(0,dst),0xc1,modrm(4,dst),n.shift]);
      }else if(n.op==="neg")emit([...rex(0,dst),0xf7,modrm(3,dst)]);
      else if(n.op==="add"||n.op==="sub")emit([...rex(rb,dst),n.op==="add"?0x01:0x29,modrm(rb,dst)]);
      else if(n.op==="mul")emit([...rex(dst,rb),0x0f,0xaf,modrm(dst,rb)],3);
      else unsupported("Unknown machine arithmetic operation "+n.op);
    }
    return dst;
  }
  function finish(info,interpretation){
  if(width===32&&interpretation==="signed")emit([0x48,0x63,0xc0]);
  const prologue=[];
  if(info.stackBytes){
    const short=info.stackBytes<=127,amount=imm(BigInt(info.stackBytes),short?1:4);
    prologue.push(0x48,short?0x83:0x81,0xec,...amount);instructions++;cost++;
    emit([0x48,short?0x83:0x81,0xc4,...amount]);
  }
  emit([0xc3]);
  return {bytes:Uint8Array.from([...prologue,...bytes]),instructions,cost};
  }
  return {constant,move,stackAccess,physicalAccess,arithmetic,finish};
}

// --- Merged from src/native-machine-selfhost.mjs (GS-CODE-RETIRE-ROOT-MJS-MASS-CLUSTER-R11) ---
// RV32IM little-endian integer lowering. Scalar and physical graphs share
// this emitter, the ordinary expression scheduler and physical storage.
const _r11g4_abi=machineTarget("riscv32-ilp32"),ret=_r11g4_abi.resultRegister,sp=2,zero=0;
const fits12=n=>n>=-2048n&&n<=2047n;
const unsigned=n=>BigInt.asUintN(32,BigInt(n));
const signed=n=>BigInt.asIntN(32,BigInt(n));
const iType=(opcode,funct,rd,rs,imm)=>((Number(imm)&4095)<<20)|(rs<<15)|(funct<<12)|(rd<<7)|opcode;
const rType=(funct7,rd,rs1,rs2)=>funct7<<25|rs2<<20|rs1<<15|rd<<7|0x33;
const sType=(rs,base,imm)=>((imm&4064)<<20)|(rs<<20)|(base<<15)|(2<<12)|((imm&31)<<7)|0x23;
export function prepareRiscvArithmetic(n,immediates){
  n.inputs=n.args;
  if(!immediates)return;
  if(n.op==="add"||n.op==="sub"){
    const k=n.op==="sub"?n.args[1]:n.args.find(a=>a.op==="literal");
    if(k?.op==="literal"){
      const delta=signed(k.value)*(n.op==="sub"?-1n:1n);
      if(fits12(delta)){n.delta=Number(delta);n.inputs=[n.args[0]===k?n.args[1]:n.args[0]];}
    }
  }else if(n.op==="mul"){
    const k=n.args.find(a=>a.op==="literal"&&a.value>0n&&(a.value&(a.value-1n))===0n);
    if(k){n.shift=k.value.toString(2).length-1;n.inputs=[n.args[0]===k?n.args[1]:n.args[0]];}
  }
}
export function createRiscvEmitter(){
  const words=[];let instructions=0,cost=0,addressBase;
  function emit(w,weight=1){words.push(w>>>0);instructions++;cost+=weight;}
  function constant(dst,value){
    const v=signed(value);
    if(fits12(v)){emit(iType(0x13,0,dst,zero,Number(v)));return;}
    const high=(v+2048n)>>12n,low=v-(high<<12n);
    emit((Number(BigInt.asUintN(20,high))<<12)|(dst<<7)|0x37);
    if(low)emit(iType(0x13,0,dst,dst,Number(low)));
  }
  function move(dst,src){if(dst!==src)emit(iType(0x13,0,dst,src,0));}
  function access(read,r,base,offset){
    emit(read?iType(0x03,2,r,base,offset):sType(r,base,offset),2);
  }
  function stackAccess(read,r,offset){access(read,r,sp,offset);}
  function physicalAccess(read,r,address,pointer){
    if(pointer!==undefined){access(read,r,pointer,0);return;}
    // The signed displacement is independent of the modular data word.
    // Rounding to the nearest page also covers the final page below 2^32.
    const base=Math.floor((address+2048)/4096)*4096,offset=address-base;
    if(base!==addressBase){constant(31,unsigned(base));addressBase=base;}
    access(read,r,31,offset);
  }
  function arithmetic(n,inputs,allocation,result){
    const {register,dies,available}=allocation,[a,b]=inputs,ra=register(a),rb=b===undefined?undefined:register(b);
    const dst=result&&available(ret)?ret:dies(a)?ra:b&&dies(b)?rb:allocation.acquire();
    if(n.shift!==undefined){
      if(n.shift===0)move(dst,ra);else emit(iType(0x13,1,dst,ra,n.shift));
    }else if(n.delta!==undefined){
      if(n.delta===0)move(dst,ra);else emit(iType(0x13,0,dst,ra,n.delta));
    }else if(n.op==="neg")emit(rType(0x20,dst,zero,ra));
    else if(n.op==="add"||n.op==="sub"||n.op==="mul")
      emit(rType(n.op==="add"?0:n.op==="sub"?0x20:1,dst,ra,rb),n.op==="mul"?3:1);
    else throw new MachineLoweringUnsupported("Unknown RV32IM arithmetic operation "+n.op);
    return dst;
  }
  function finish(info){
    const prologue=[];
    if(info.stackBytes){
      prologue.push(iType(0x13,0,sp,sp,-info.stackBytes)>>>0);
      instructions++;cost++;
      emit(iType(0x13,0,sp,sp,info.stackBytes));
    }
    emit(0x00008067);
    const all=[...prologue,...words],bytes=new Uint8Array(all.length*4),view=new DataView(bytes.buffer);
    all.forEach((w,i)=>view.setUint32(i*4,w,true));
    return {bytes,instructions,cost};
  }
  return {constant,move,stackAccess,physicalAccess,arithmetic,finish};
}
export function scheduleRiscv(fn,root,{immediates=true,ordering="source",stack=false,outputRegister,reservedRegisters=[]}={}){
  const result=makeMachineGraph(root,32),sourceOrder=[],seen=new Set();
  function visit(n){if(seen.has(n))return;seen.add(n);prepareRiscvArithmetic(n,immediates);n.inputs.forEach(visit);sourceOrder.push(n);}
  visit(result);
  const chosen=ordering==="pressure"?machineScheduleCandidates(sourceOrder,result,{registers:_r11g4_abi.registers.length}).at(-1):
    {name:"source",order:sourceOrder,...machineSchedulePressure(sourceOrder,result)};
  const emitter=createRiscvEmitter(),{constant,move,stackAccess}=emitter,order=chosen.order;
  const storage=machineStorage(order,result,{registers:_r11g4_abi.registers,
    arguments:new Map(fn.parameters.map((p,i)=>[p.name,_r11g4_abi.arguments[i]])),preserveRegisters:outputRegister===undefined?[]:[...abi.arguments.slice(0,fn.parameters.length),outputRegister,...reservedRegisters],
    wordBytes:4,stackAlignment:_r11g4_abi.stackAlignment,
    stackCapacity:stack?_r11g4_abi.maxStackBytes:0,constant,
    load:(r,offset)=>stackAccess(true,r,offset),store:(r,offset)=>stackAccess(false,r,offset)});
  for(const n of order){
    if(n.op==="var")continue;
    if(n.op==="literal"){storage.literal(n);continue;}
    const allocation=storage.operands(n),dst=emitter.arithmetic(n,n.inputs,allocation,n===result);
    allocation.finish(dst);
  }
  move(outputRegister??ret,storage.result());
  const info=storage.describe(),frame=emitter.finish(info);
  return {...frame,...info,schedule:chosen.name,abstractPeakRegisters:chosen.peak};
}

// --- merged from src/native-machine-plan.mjs (R10) ---
// Shared target-neutral extraction candidates. Target schedulers consume the
// same immutable semantic roots and construct private, word-specific DAGs.
export function makeMachineGraph(root,width){
  const intern=new Map(),seen=new Map();let id=0;
  const mask=(1n<<BigInt(width))-1n;
  function visit(e){
    if(seen.has(e))return seen.get(e);
    const args=(e.args??[]).map(visit),value=e.op==="literal"?BigInt(e.value)&mask:undefined;
    const key=e.op==="literal"?"i:"+value:e.op==="var"?"v:"+e.name:e.op+":"+args.map(a=>a.id).join(",");
    let n=intern.get(key);
    if(!n){n={id:++id,op:e.op,args,value,name:e.name};intern.set(key,n);}
    seen.set(e,n);return n;
  }
  return visit(root);
}
export function machineCandidateRoots(fn,optimize,rewrites){
  const roots=[{root:fn.body,method:"canonical"}];
  if(!optimize)return roots;
  const plan=planNativeArithmetic(fn.body);
  if(plan)roots.push({root:plan.root,method:plan.method});
  if(rewrites){
    const learned=planNativeArithmetic(fn.body,rewrites);
    if(learned?.researchRules?.length)roots.push({root:learned.root,method:learned.method,researchRules:learned.researchRules});
  }
  for(const {root,method,researchRules} of roots.slice()){
    if(root.op!=="mul")continue;
    for(const [a,b] of [[root.args[0],root.args[1]],[root.args[1],root.args[0]]]){
      if(a.op!=="mul"||b.op==="literal")continue;
      const k=a.args.find(x=>x.op==="literal");
      if(k)roots.push({root:{op:"mul",args:[{op:"mul",args:[a.args[0]===k?a.args[1]:a.args[0],b]},k]},method:method+"+factor-last",...(researchRules?{researchRules}:{})});
    }
  }
  return roots;
}

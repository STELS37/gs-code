// Compose independently verified Thumb kernels into a freestanding reset
// image. The board adapter emits an explicit ordered RAM/MMIO protocol.
// The independent protocol decoder checks the actual linked wrapper.
import {createHash} from "node:crypto";
import {validateNativeProgram} from "./native-language.mjs";
import {compileNativeMachine} from "./native-machine.mjs";
import {admitNativeMachineArguments} from "./native-machine-domain.mjs";
import {verifyNativeFirmware} from "./native-machine-firmware-verify.mjs";
import {thumbConstant,thumbMove} from "./native-machine-thumb.mjs";
import {mps2An385,planMachineMemoryFlow} from "./native-machine-memory.mjs";
const digest=bytes=>createHash("sha256").update(bytes).digest("hex");
const board=mps2An385;
const fail=reason=>{throw new Error("GS firmware: "+reason);};

export function compileNativeFirmware(input,invocations,{testExit=false,optimize=true,optimizeMemory=optimize,proofCacheDir,objective="latency",rewrites}={}){
  const program=validateNativeProgram(input);
  if(!Array.isArray(invocations)||!invocations.length)fail("expected nonempty invocation list");
  const memory=board.memory,resultsBytes=invocations.length*4;
  memory.range(board.resultBase,resultsBytes+(testExit?8:0),"w",4);
  memory.range(board.stackTop-board.stackBytes,board.stackBytes,"w",8);
  if(board.resultBase+resultsBytes+(testExit?8:0)>board.stackTop-board.stackBytes)fail("results overlap stack");
  const uart=memory.device("uart0.data","w").address,
    control=memory.device("uart0.control","w"),baud=memory.device("uart0.bauddiv","w"),state=memory.device("uart0.state","r");
  const kernels=new Map(),calls=[];
  for(const invocation of invocations){
    if(!invocation||typeof invocation.function!=="string")fail("invalid invocation");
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
  const label=name=>{if(labels.has(name))fail("duplicate label");labels.set(name,pc());};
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
    if(!Number.isInteger(target)||delta%2||delta<-(1<<24)||delta>=(1<<24))fail("branch relocation out of range");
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
    if(digest(raw)!==k.codeHash)fail("kernel relocation changed bytes");
    entries.push({function:name,offset,bytes:raw.length,interpretation:k.evidence.interpretation});
  }
  const manifest=verifyNativeFirmware(program,invocations,image,{kernels:entries,testExit,proofCacheDir});
  return {schema:"gs-code/native-firmware-v1",board:board.id,target:board.target,semanticHash:program.semanticHash,image,manifest};
}

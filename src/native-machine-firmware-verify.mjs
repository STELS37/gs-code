// Verify the actual reset image, not the emitter's effect log. The small
// board-protocol grammar checks vector entries, constants, call relocations,
// every RAM/MMIO access, UART polling branches and kernel coverage.
import {createHash} from "node:crypto";
import {validateNativeProgram} from "./native-language.mjs";
import {admitNativeMachineArguments} from "./native-machine-domain.mjs";
import {verifyNativeMachine} from "./native-machine-verify.mjs";
import {mps2An385 as board} from "./native-machine-memory.mjs";
const fail=reason=>{throw new Error("Invalid GS firmware: "+reason);};
const digest=bytes=>createHash("sha256").update(bytes).digest("hex");
export function verifyNativeFirmware(input,invocations,image,{kernels,testExit=false,proofCacheDir}={}){
  const program=validateNativeProgram(input),memory=board.memory;
  if(!(image instanceof Uint8Array)||image.length<=board.vectorBytes||image.length%2||
     !Array.isArray(invocations)||!invocations.length||!Array.isArray(kernels)||typeof testExit!=="boolean")fail("image or invocation shape");
  const data=Buffer.from(image),resultBytes=invocations.length*4,resultEnd=board.resultBase+resultBytes;
  const resultRegion=memory.range(board.resultBase,resultBytes+(testExit?8:0),"w",4);
  memory.range(board.stackTop-board.stackBytes,board.stackBytes,"w",8);
  memory.range(board.vectorBase,data.length,"x",2);
  if(resultEnd+(testExit?8:0)>board.stackTop-board.stackBytes)fail("results overlap stack");
  if(data.readUInt32LE(0)!==board.stackTop||data.readUInt32LE(4)!==(board.vectorBytes|1))fail("reset vector");
  const calls=invocations.map(c=>{
    if(!c||typeof c.function!=="string")fail("invalid invocation");
    return {function:c.function,args:admitNativeMachineArguments(program,c.function,c.arguments,{target:board.target})};
  });
  const names=[...new Set(calls.map(c=>c.function))],entries=new Map();
  if(kernels.length!==names.length)fail("kernel count");
  for(let i=0;i<kernels.length;i++){
    const k=kernels[i];
    if(!k||k.function!==names[i]||!Number.isSafeInteger(k.offset)||k.offset<board.vectorBytes||k.offset%2||
      !Number.isSafeInteger(k.bytes)||k.bytes<=0||k.bytes%2||k.offset+k.bytes>data.length||
      !["signed","unsigned"].includes(k.interpretation))fail("kernel layout");
    entries.set(k.function,k);
  }
  let pc=board.vectorBytes;
  const peek=()=>{if(pc+2>data.length)fail("truncated wrapper");return data.readUInt16LE(pc);};
  const read=()=>{const h=peek();pc+=2;return h;};
  const expect=(h,label)=>{const address=pc;if(read()!==h)fail(label+" at "+address);};
  function constant(r,expected){
    let h=read(),value;
    if((h&0xf800)===0x2000&&(h>>8&7)===r)value=h&255;
    else if((h&0xfbf0)===0xf240){
      let l=read();
      if(l&0x8000||(l>>8&15)!==r)fail("constant register");
      value=((h&15)<<12)|((h>>10&1)<<11)|((l>>12&7)<<8)|(l&255);
      if((peek()&0xfbf0)===0xf2c0){
        h=read();l=read();
        if(l&0x8000||(l>>8&15)!==r)fail("constant high register");
        value=(value+((((h&15)<<12)|((h>>10&1)<<11)|((l>>12&7)<<8)|(l&255))*65536))>>>0;
      }
    }else fail("constant instruction");
    if(BigInt(value)!==BigInt.asUintN(32,BigInt(expected)))fail("constant value");
    return value;
  }
  function branchLink(){
    const address=pc,h=read(),l=read();
    if((h&0xf800)!==0xf000||(l&0xd000)!==0xd000)fail("call opcode");
    const S=h>>10&1,I1=1^((l>>13&1)^S),I2=1^((l>>11&1)^S);
    let delta=(S<<24)|(I1<<23)|(I2<<22)|((h&1023)<<12)|((l&2047)<<1);
    if(S)delta-=1<<25;
    const target=address+4+delta;
    if(target<board.vectorBytes||target>=data.length)fail("call target");
    return target;
  }
  function access(mode,reg,baseReg,baseAddress,expectedAddress){
    const h=read();
    if((h&0xf800)!==(mode==="r"?0x6800:0x6000)||(h&7)!==reg||(h>>3&7)!==baseReg)fail("memory instruction");
    const address=baseAddress+((h>>6&31)*4);
    if(address!==expectedAddress)fail("physical address");
    return memory.access(address,4,mode);
  }
  const uart=memory.device("uart0.data","w").address,
    ctrl=memory.device("uart0.control","w").address,baud=memory.device("uart0.bauddiv","w").address,
    state=memory.device("uart0.state","r").address;
  function poll(){
    const start=pc,accessed=access("r",3,1,uart,state);
    expect(0x4213,"UART status mask");
    const address=pc,h=read(),delta=(h&128?(h&255)-256:h&255)*2;
    if((h&0xff00)!==0xd100||address+4+delta!==start)fail("UART polling loop");
    return {...accessed,repeat:"until TXFULL clear"};
  }
  const effects=[],uartCalls=[];
  let resultLoads=0,forwardedLoads=0;
  constant(1,uart);constant(0,16);effects.push({...access("w",0,1,uart,baud),value:"16"});
  constant(0,1);effects.push({...access("w",0,1,uart,ctrl),value:"1"});
  constant(4,board.resultBase);
  for(let index=0;index<calls.length;index++){
    const call=calls[index],address=board.resultBase+4*index;
    call.args.forEach((v,r)=>constant(r,v));
    if(branchLink()!==entries.get(call.function).offset)fail("kernel call relocation");
    effects.push({...access("w",0,4,address,address),result:index});
    // Independently decode the two equivalent result-delivery forms.
    // STR does not change r0, the exact matching LDR would recover that
    // same word, and ADD r4,#4 leaves r0 intact. No intervening operation
    // or volatile access is permitted by this reset protocol.
    if((peek()&0xf800)===0x6800){
      effects.push({...access("r",0,4,address,address),result:index});resultLoads++;
    }else forwardedLoads++;
    expect(0x3404,"result pointer increment");uartCalls.push(branchLink());
    effects.push({uartResult:index});
  }
  constant(1,uart);constant(2,1);effects.push(poll());
  if(testExit){
    constant(0,0x20026);effects.push({...access("w",0,4,resultEnd,resultEnd),value:"131110"});
    constant(0,0);effects.push({...access("w",0,4,resultEnd,resultEnd+4),value:"0"});
    expect(0x4621,"semihosting argument");constant(0,0x20);expect(0xbeab,"semihosting trap");
  }
  expect(0xbf30,"halt WFI");expect(0xe7fd,"halt branch");
  const fault=pc;expect(0xe7fe,"fault branch");
  for(let i=2;i<48;i++)if(data.readUInt32LE(i*4)!==([7,8,9,10,13].includes(i)?0:fault|1))fail("interrupt vector "+i);
  for(let i=48*4;i<board.vectorBytes;i++)if(data[i]!==0)fail("vector padding");
  if(uartCalls.some(t=>t!==pc))fail("UART call relocation");
  constant(1,uart);constant(2,1);
  const uartSteps=[];
  for(let i=0;i<4;i++){
    uartSteps.push(poll());expect(0xb2c3,"UART byte extraction");
    uartSteps.push(access("w",3,1,uart,uart));
    if(i!==3)expect(0x0a00,"UART byte shift");
  }
  expect(0x4770,"UART return");
  const verified=[];
  for(const k of kernels){
    if(k.offset!==pc)fail("unverified gap or overlapping kernel");
    const raw=data.subarray(pc,pc+k.bytes);
    const evidence=verifyNativeMachine(program,k.function,raw,{target:board.target,width:32,interpretation:k.interpretation,proofCacheDir});
    if(evidence.stackBytes>board.stackBytes)fail("kernel stack exceeds reserved board frame");
    if(evidence.stackBytes){
      memory.range(board.stackTop-evidence.stackBytes,evidence.stackBytes,"w",8);
      memory.range(board.stackTop-evidence.stackBytes,evidence.stackBytes,"r",8);
    }
    verified.push({function:k.function,offset:pc,bytes:k.bytes,interpretation:k.interpretation,codeHash:evidence.codeHash,evidence});pc+=k.bytes;
  }
  if(pc!==data.length)fail("unverified trailing bytes");
  const byName=new Map(verified.map(k=>[k.function,k.evidence]));
  return {imageHash:digest(data),imageBytes:data.length,reset:board.vectorBytes,stackTop:board.stackTop,
    stackBytes:board.stackBytes,maxKernelStackBytes:verified.reduce((max,k)=>Math.max(max,k.evidence.stackBytes),0),
    kernelStackReads:calls.reduce((n,c)=>n+byName.get(c.function).stackReads,0),
    kernelStackWrites:calls.reduce((n,c)=>n+byName.get(c.function).stackWrites,0),
    ...(verified.some(k=>k.evidence.control)?{kernelStackTraffic:"conservative per-call upper bound for conditional kernels"}:{}),
    vectorBytes:board.vectorBytes,resultRegion:resultRegion.name,resultBase:board.resultBase,resultBytes,
    resultMemory:{writes:calls.length,reads:resultLoads,forwardedLoads},
    output:"UART0 little-endian 32-bit result words",testExit,
    invocations:calls.map(c=>({function:c.function,arguments:c.args.map(String),interpretation:entries.get(c.function).interpretation})),
    kernels:verified,effects:effects.map(e=>Object.hasOwn(e,"uartResult")?{result:e.uartResult,order:"least-significant-byte first",steps:"uartWord"}:e),
    uartWord:uartSteps,verification:"verified-reset-protocol-and-scalar-kernel-refinement-v1",
    scope:"Decoded reset/control flow, declared physical accesses, private stack bounds and restoration, stored results, ordered volatile UART protocol and kernel refinement. Assumes the AN385 memory map, exclusive allocated data and stack, Cortex-M3 instruction semantics and device readiness; asynchronous hardware behavior is not proved."};
}

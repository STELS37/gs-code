import path from "node:path";
import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { createNativeCertificate, verifyNativeCertificate, nativeKnowledgeSchema, nativeTheoremSchema, sparseTheoremRow } from "./native-proof.mjs";
import { nativeGraphSchema } from "./native-program-codec.mjs";
import { shareNativeExpressionRoots, nativeExpressionObjectHash, nativeIntegerCommutativeCongruence } from "./native-expression-graph.mjs";
import { isNativeArithmeticRegion } from "./native-polynomial.mjs";
import { machineControlPlan, machineControlPlanAlternatives, expandMachineObservations, machineObservationScope, machineScale, machineQuotientRange, machineResidueClass, machineTargets } from "./native-machine-control.mjs";
import { machineArguments, machineRegisters, machineFunction, machineDomain, machinePolynomial, polynomialIdentity, machineResultRange, machineResultFits, machineTarget, MachineLoweringUnsupported, admitNativeMachineArguments } from "./native-machine-domain.mjs";
import { validateNativeProgram } from "./native-language.mjs";
import { NativeEffectAuthorityError } from "./native-state.mjs";
import { hashObject } from "./snapshot.mjs";
import { linearRefutationSchema } from "./native-codegen.mjs";
import { mkdirSync, lstatSync, openSync, closeSync, fstatSync, readFileSync, writeFileSync, linkSync, unlinkSync, readdirSync, constants, renameSync } from "node:fs";
import { createRequire } from "node:module";
import { selfhostModules } from "./selfhost/modules.mjs";
import { nativeResourceClient } from "./native-resources.mjs";

// Independent decoder for the emitted x86-64 integer subset. Verification
// derives the expression from actual bytes, not the emitter's instruction log.
// Private stack accesses are decoded separately. Pure arithmetic blocks
// exclude other memory, calls and branches; the control verifier composes
// independently decoded decisions and those same verified terminal blocks.
const regSet=new Set(machineRegisters);
const lit=value=>({op:"literal",value}),variable=name=>({op:"var",name});
const op=(name,...args)=>({op:name,args});
const invalid=reason=>{throw new Error("Invalid GS machine code: "+reason);};

export function decodeNativeMachine(bytes,fn,width,interpretation,{physical,guardPrefix=false,observationRegister,reservedRegisters=[],uninitializedRegisters=[],scalarControl,regionAccess}={}){
  if(scalarControl&&(width!==64||physical||guardPrefix||observationRegister!==undefined||reservedRegisters.length||uninitializedRegisters.length))invalid("scalar control representation");
  if(regionAccess&&(!scalarControl||typeof regionAccess.read!=="function"))invalid("region access representation");
  if(physical&&(width!==32||interpretation!=="unsigned"))invalid("physical word representation");
  if(![32,64].includes(width)||!["signed","unsigned"].includes(interpretation)||width===64&&interpretation!=="signed")invalid("representation");
  if(!(bytes instanceof Uint8Array)||!bytes.length||bytes.length>65536)invalid("byte stream");
  let i=0,instructions=0,extended=false,addressBase,flags,controlInstructions=0;
  const abi=machineTarget("x86_64-sysv"),stack=createMachineStackState({wordBytes:width/8,
    alignment:abi.stackAlignment,maxBytes:abi.maxStackBytes,reject:invalid});
  const regs=new Map(fn.parameters.map((p,index)=>[machineArguments[index],variable(p.name)]));
  const take=()=>{if(i>=bytes.length)invalid("truncated instruction");return bytes[i++];};
  const immediate=(n,signed=false)=>{
    let v=0n;
    for(let j=0;j<n;j++)v|=BigInt(take())<<BigInt(j*8);
    return signed?BigInt.asIntN(n*8,v):v;
  };
  const allowed=r=>regSet.has(r)&&(!physical||r!==11);
  const get=r=>{if(!allowed(r)||!regs.has(r))invalid("uninitialized or nonvolatile register");return regs.get(r);};
  for(const r of uninitializedRegisters)regs.delete(r);
  const protectedRegisters=new Set(observationRegister===undefined?[]:[...machineArguments.slice(0,fn.parameters.length),observationRegister,...reservedRegisters]);
  const set=(r,v)=>{if(!allowed(r)||protectedRegisters.has(r))invalid("nonvolatile or preserved register write");regs.set(r,v);};
  // Region loads are one independently decoded bounded control unit.
  // Only this exact branch geometry can introduce an external memory
  // read. The incoming pointer and its extent are checked together by
  // the region-domain authority; other addressing modes stay private.
  const takeExact=(...expected)=>{for(const x of expected)if(take()!==x)invalid("region read encoding");};
  function regionLoad(register=0){
    const rex=take(),opcode=take(),m=take();
    if((rex===0x48||rex===0x4c)&&opcode===0x89&&m>>>6===3&&(m&7)===register)
      return get(((m>>>3)&7)+(rex&4?8:0));
    if(rex===0x48&&opcode===0x8b&&[0x04,0x44,0x84].includes(m-8*register)){
      takeExact(0x24);
      return stack.read(m-8*register===0x04?0:Number(immediate(m-8*register===0x44?1:4,true)));
    }
    invalid("region scratch load");
  }
  while(i<bytes.length){
    // Independently decode the entire counted equality unit. CMP/JNE
    // eliminates unequal extents. Equal zero extents preserve CMP's ZF
    // through MOV/CLD and the zero-count REP; no memory read occurs.
    // For nonzero extents, induction on RCX establishes that ZF is true
    // exactly when all compared immutable elements are equal. The loop
    // decreases RCX and never visits an index outside [0,count).
    if(regionAccess&&bytes[i]===0x4c&&bytes[i+1]===0x39&&bytes[i+2]===0xd0&&bytes[i+3]===0x75){
      if(typeof regionAccess.equal!=="function")invalid("region equality authority");
      stack.beginBody();
      const leftCount=get(0),rightCount=get(10);
      takeExact(0x4c,0x39,0xd0,0x75);const skip=take(),end=i+skip;
      takeExact(0x48,0x89,0xc1);set(1,leftCount);
      const left=regionLoad(6);set(6,left);
      const right=regionLoad(7);set(7,right);
      takeExact(0xfc,0xf3);const widthPrefix=take();
      if(widthPrefix!==0x48&&widthPrefix!==0x66)invalid("region equality width");
      takeExact(0xa7);
      if(i!==end)invalid("region equality branch target");
      takeExact(0x0f,0x94,0xc0,0x0f,0xb6,0xc0);
      set(0,regionAccess.equal({left,leftCount,right,rightCount,kind:widthPrefix===0x48?"i64":"u16"}));
      // Actual CMPS changes these registers. Reject a later use unless
      // the machine bytes explicitly reload it, even after zero extents.
      for(const r of [1,6,7])regs.delete(r);
      instructions+=9;controlInstructions++;flags=undefined;continue;
    }
    if(regionAccess&&bytes[i]===0x49&&bytes[i+1]===0x39&&bytes[i+2]===0xc2&&bytes[i+3]===0x73){
      stack.beginBody();
      const index=get(10),count=get(0);takeExact(0x49,0x39,0xc2,0x73);
      const skip=take(),fallbackAt=i+skip,pointer=regionLoad();
      let kind;
      if(bytes[i]===0x4a&&bytes[i+1]===0x8b){takeExact(0x4a,0x8b,0x04,0xd0);kind="i64";}
      else {takeExact(0x4a,0x0f,0xb7,0x04,0x50);kind="u16";}
      takeExact(0xeb);const doneOffset=take(),done=i+doneOffset;
      if(i!==fallbackAt)invalid("region bounds branch target");
      const fallback=regionLoad();
      if(i!==done)invalid("region fallback branch target");
      set(0,regionAccess.read({pointer,count,index,fallback,kind}));
      instructions+=6;controlInstructions++;flags=undefined;continue;
    }
    if(observationRegister!==undefined){
      const rex=bytes[i],m=bytes[i+2];
      if(rex>=0x48&&rex<=0x4f&&!(rex&2)&&bytes[i+1]===0x89&&m>>>6===3&&
        ((m&7)+(rex&1?8:0))===observationRegister){
        if(width!==64||physical||extended||machineArguments.slice(0,fn.parameters.length).includes(observationRegister))
          invalid("observation representation");
        return {root:get(((m>>>3)&7)+(rex&4?8:0)),instructions:instructions+1,consumed:i+3,...stack.finish()};
      }
    }

    if(guardPrefix&&bytes[i]===0x48&&bytes[i+1]===0x83&&bytes[i+2]===0xf8&&bytes[i+3]===0){
      if(width!==64||physical||extended)invalid("computed guard representation");
      return {root:get(0),instructions,consumed:i,...stack.finish()};
    }

    let opcode=take(),rex=0,address32=false;
    if(opcode===0x67){
      if(!physical?.symbolicAddress)invalid("unexpected 32-bit address override");
      address32=true;opcode=take();
    }
    if(opcode>=0x40&&opcode<=0x4f){rex=opcode;opcode=take();}
    instructions++;
    if(address32){
      stack.beginBody();
      if(extended||(rex&10)||(opcode!==0x8b&&opcode!==0x89))invalid("unsupported indexed physical encoding");
      const m=take(),base=(m&7)+((rex&1)?8:0),r=((m>>3)&7)+((rex&4)?8:0);
      if(m>>6!==0||[4,5].includes(m&7))invalid("indexed physical address mode");
      const address=physical.symbolicAddress(get(base));
      if(opcode===0x8b)set(r,physical.load(address));else physical.store(address,get(r));
      continue;
    }
    if(opcode===0xc3){
      if(guardPrefix||observationRegister!==undefined||rex||i!==bytes.length||extended!==(width===32&&interpretation==="signed"))invalid("return or result extension");
      // All 32-bit destination writes zero the high half. RAX is not an
      // incoming argument register, so a decoded write is mandatory.
      return {root:get(0),instructions,...stack.finish(),...(scalarControl?{controlInstructions}:{})};
    }
    // SETcc writes only a byte. Accept the exact following zero-extension
    // into the same full register, never assume the old high bits are zero.
    if(scalarControl&&opcode===0x0f&&(rex===0x40||rex===0x41)&&bytes[i]>=0x90&&bytes[i]<=0x9f){
      stack.beginBody();
      const cc=take(),m=take(),r=(m&7)+(rex&1?8:0);
      if(!flags||m>>>3!==24)invalid("scalar condition flags or byte destination");
      const rx=0x48|(r>=8?5:0),rm=0xc0|((r&7)<<3)|(r&7);
      if(take()!==rx||take()!==0x0f||take()!==0xb6||take()!==rm)invalid("scalar boolean zero extension");
      const predicate=scalarControl.flagPredicate(flags,cc);
      set(r,scalarControl.word(predicate));instructions++;controlInstructions++;flags=undefined;continue;
    }
    // SP adjustments have 64-bit operand size even for 32-bit values.
    // Only the exact ADD/SUB RSP immediate encodings are accepted here.
    if(rex===0x48&&(opcode===0x81||opcode===0x83)&&(bytes[i]===0xec||bytes[i]===0xc4)){
      flags=undefined;
      const group=take(),amount=Number(immediate(opcode===0x83?1:4,true));
      if(group===0xec){if(extended)invalid("allocation after result extension");stack.allocate(amount);}
      else stack.release(amount);
      continue;
    }
    if(extended)invalid("operation after result extension");
    stack.beginBody();
    if(opcode===0x63&&rex===0x48&&width===32&&interpretation==="signed"){
      if(take()!==0xc0)invalid("sign extension");get(0);extended=true;continue;
    }
    // R11 is a dedicated address register only in the effect-aware ABI.
    // The address is decoded as a full unsigned 64-bit immediate and
    // checked in the physical map; it never enters word arithmetic.
    if(physical&&rex===0x49&&opcode===0xbb){
      addressBase=immediate(8);
      if(addressBase>BigInt(Number.MAX_SAFE_INTEGER)||addressBase%4096n)invalid("physical address base");
      continue;
    }
    if(Boolean(rex&8)!==(width===64))invalid("operand size");
    if(opcode===0x8d){
      const m=take(),mode=m>>6;if(mode===3)invalid("LEA addressing mode");
      const dest=((m>>3)&7)+((rex&4)?8:0);
      let address;
      if((m&7)===4){
        const sib=take(),base=(sib&7)+((rex&1)?8:0),index=((sib>>3)&7)+((rex&2)?8:0);
        if((sib&7)===5||((sib>>3)&7)===4)invalid("LEA base or index encoding");
        address=op("add",get(base),op("mul",get(index),lit(1n<<BigInt(sib>>6))));
      }else{
        if((m&7)===5||rex&2)invalid("LEA base encoding");
        address=get((m&7)+((rex&1)?8:0));
      }
      const displacement=mode===0?0n:immediate(mode===1?1:4,true);
      set(dest,op("add",address,lit(displacement)));continue;
    }
    if(rex&2)invalid("unsupported REX.X");
    const modrm=()=>{
      const m=take();if((m&0xc0)!==0xc0)invalid("memory operand");
      return {r:((m>>3)&7)+((rex&4)?8:0),b:(m&7)+((rex&1)?8:0),group:(m>>3)&7};
    };
    if(opcode>=0xb8&&opcode<=0xbf){
      if(rex&4)invalid("unexpected immediate REX.R");
      set((opcode-0xb8)+((rex&1)?8:0),lit(immediate(width/8)));continue;
    }
    if((opcode===0x89||opcode===0x8b)&&bytes[i]!==undefined&&(bytes[i]&0xc0)!==0xc0){
      const m=take(),mode=m>>6,r=((m>>3)&7)+((rex&4)?8:0);
      if(physical&&(m&7)===3&&(rex&1)){
        const offset=mode===0?0n:immediate(mode===1?1:4,true);
        if(addressBase===undefined||offset<0n||offset>=4096n||addressBase+offset>BigInt(Number.MAX_SAFE_INTEGER))
          invalid("unverified physical address");
        const absolute=addressBase+offset;
        if(physical.symbolicAddress&&absolute>0xffffffffn)invalid("indexed physical address overflow");
        const address=physical.symbolicAddress?physical.symbolicAddress(lit(absolute)):Number(absolute);
        if(opcode===0x8b)set(r,physical.load(address));else physical.store(address,get(r));
      }else{
        if((m&7)!==4||rex&1||take()!==0x24)invalid("memory operand outside private stack");
        const offset=mode===0?0:Number(immediate(mode===1?1:4,true));
        if(opcode===0x8b)set(r,stack.read(offset));else stack.write(offset,get(r));
      }
      continue;
    }
    if(scalarControl&&(opcode===0x39||opcode===0x85)){
      const {r,b}=modrm(),a=get(b),v=get(r);
      if(opcode===0x85&&r!==b)invalid("scalar boolean test encoding");
      flags=opcode===0x39?{left:a,right:v}:{predicate:scalarControl.predicate(a)};
      controlInstructions++;continue;
    }
    if(scalarControl&&(opcode===0x21||opcode===0x09)){
      const {r,b}=modrm();
      set(b,scalarControl.word({op:opcode===0x21?"and":"or",type:"bool",args:[scalarControl.predicate(get(b)),scalarControl.predicate(get(r))]}));
      flags=undefined;controlInstructions++;continue;
    }
    if(opcode===0x89||opcode===0x01||opcode===0x29){
      const {r,b}=modrm(),source=get(r);
      set(b,opcode===0x89?source:op(opcode===0x01?"add":"sub",get(b),source));
      if(opcode!==0x89)flags=undefined;continue;
    }
    if(opcode===0x0f){
      const second=take();
      if(scalarControl&&second===0x45){
        if(!flags?.predicate)invalid("scalar conditional move without boolean test");
        const {r,b}=modrm();
        set(r,{op:"if",type:"int",args:[flags.predicate,scalarControl.integer(get(b)),scalarControl.integer(get(r))]});
        controlInstructions++;flags=undefined;continue;
      }
      if(second!==0xaf)invalid("unsupported two-byte opcode");
      const {r,b}=modrm();set(r,op("mul",get(r),get(b)));flags=undefined;continue;
    }
    if(opcode===0x69||opcode===0x6b){
      const {r,b}=modrm();set(r,op("mul",get(b),lit(immediate(opcode===0x6b?1:4,true))));flags=undefined;continue;
    }
    if(opcode===0x81||opcode===0x83){
      const {b,group}=modrm();if(rex&4||group!==0)invalid("unsupported immediate arithmetic group");
      set(b,op("add",get(b),lit(immediate(opcode===0x83?1:4,true))));flags=undefined;continue;
    }
    if(opcode===0xf7||opcode===0xc1){
      flags=undefined;
      const {b,group}=modrm();if(rex&4)invalid("unexpected group REX.R");
      if(opcode===0xf7&&group===3){set(b,op("neg",get(b)));continue;}
      if(opcode===0xc1&&group===4){
        const shift=take();if(shift>=width)invalid("masked shift");
        set(b,op("mul",get(b),lit(1n<<BigInt(shift))));continue;
      }
    }
    invalid("unsupported opcode "+opcode.toString(16));
  }
  invalid("missing return");
}

export function verifyNativeMachine(input,name,bytes,{width,interpretation,proofCacheDir,target="x86_64-sysv",observation}){
  const abi=machineTarget(target),{program,fn,iterations,executionHash,scale,callComposition,fixedProjection}=machineFunction(input,name,target,{observation});
  if(![32,64].includes(width)||width>abi.abiWidth||!["signed","unsigned"].includes(interpretation)||width===64&&interpretation!=="signed")invalid("representation");
  if(!(bytes instanceof Uint8Array)||!bytes.length||bytes.length>65536)invalid("byte stream");
  // Hash and decode the same private snapshot, including shared-memory input.
  bytes=Buffer.from(bytes);
  const codeHash=createHash("sha256").update(bytes).digest("hex"),functionHash=fn.semanticHash;
  const key=createHash("sha256").update(JSON.stringify(["gs-code/machine-refinement-v1",target,functionHash,executionHash??null,iterations?.map(r=>r.stepHash)??null,codeHash,width,interpretation])).digest("hex");
  let memo,cacheStatus="miss";
  try{
    if(proofCacheDir!==undefined){
      try{
        memo=openNativeProofCache(proofCacheDir,{solver:"machine"});
        const hit=memo.readMachine(key).result;
        if(hit?.functionHash===functionHash&&hit.executionHash===executionHash&&hit.target===target&&hit.codeHash===codeHash&&hit.width===width&&hit.interpretation===interpretation&&hit.bytes===bytes.length)
          return {...hit,semanticHash:program.semanticHash,function:name,cacheStatus:"hit"};
      }catch{cacheStatus="unavailable";memo?.close();memo=undefined;}
    }
    const result={...verifyMachineFresh(program,fn,bytes,{width,interpretation,codeHash,functionHash,target,abi,scale}),
      ...(callComposition?{executionHash,callComposition}:{}),
      ...(fixedProjection?{executionHash,fixedProjection}:{}),
      ...(iterations?{executionHash,recurrences:{method:iterations.some(r=>r.kind==="affine-state")?"checked-polynomial-state-refinement-v1":"checked-discrete-antiderivative-v1",loops:iterations.length,scale:String(scale),resultBits:machineScale(scale,width).bits,steps:iterations}}:{})};
    if(memo){
      const {semanticHash,function:ignored,...record}=result;
      try{memo.writeMachine(key,record);}catch{cacheStatus="unavailable";}
    }
    return proofCacheDir===undefined?result:{...result,cacheStatus};
  }finally{memo?.close();}
}

// Verify the exact quotient's terminal instructions independently of the
// emitter. Decode the preceding arithmetic and restored stack as usual.
function decodeQuotientTail(input,target,width,interpretation,shift){
  const bytes=Buffer.from(input),signed=interpretation==="signed";
  let end=bytes.length,instructions=0,ret;
  const take=n=>{end-=n;if(end<0)invalid("truncated exact quotient tail");return bytes.subarray(end,end+n);};
  if(target==="x86_64-sysv"){
    ret=take(1);if(ret[0]!==0xc3)invalid("quotient return");
    if(width===32&&signed){
      const ext=take(3);if(ext[0]!==0x48||ext[1]!==0x63||ext[2]!==0xc0)invalid("quotient sign extension");
      instructions++;
    }
    if(shift){
      const insn=take(width===64?4:3),i=width===64?1:0;
      if(i&&insn[0]!==0x48||insn[i]!==0xc1||insn[i+1]!== (signed?0xf8:0xe8)||insn[i+2]!==shift)
        invalid("exact quotient shift");
      instructions++;
    }
  }else if(target==="armv7m-thumb"){
    ret=take(2);if(ret.readUInt16LE(0)!==0x4770)invalid("quotient return");
    if(shift){
      const w=take(2).readUInt16LE(0);
      if(w>>>11!==(signed?2:1)||(w>>>6&31)!==shift||(w&63)!==0)invalid("exact quotient shift");
      instructions++;
    }
  }else if(target==="riscv32-ilp32"){
    ret=take(4);if(ret.readUInt32LE(0)!==0x8067)invalid("quotient return");
    if(shift){
      const w=take(4).readUInt32LE(0);
      if((w&127)!==0x13||(w>>>7&31)!==10||(w>>>12&7)!==5||(w>>>15&31)!==10||
        (w>>>20&31)!==shift||w>>>25!==(signed?32:0))invalid("exact quotient shift");
      instructions++;
    }
  }else invalid("unknown quotient target");
  return {bytes:Buffer.concat([bytes.subarray(0,end),ret]),instructions};
}

// Both ordinary arithmetic and terminal control blocks use precisely
// the same byte decoder and polynomial/range validation.
export function verifyMachineLeaf(fn,bytes,{width,interpretation,target,domain,terms,scale=1n,guardPrefix=false,observationRegister,modularObservation=false,sourceFn,observationBindings,reservedRegisters=[],uninitializedRegisters=[]}){
  if(modularObservation&&(observationRegister===undefined||scale!==1n||width!==machineTarget(target).abiWidth||interpretation!=="signed"))invalid("modular observation representation");
  if((guardPrefix||observationRegister!==undefined)&&scale!==1n)invalid("scaled computed guard");
  const {odd,shift,bits}=machineScale(scale,width),tail=scale===1n?{bytes,instructions:0}:decodeQuotientTail(bytes,target,width,interpretation,shift);
  const decoded=target==="armv7m-thumb"?decodeThumb(tail.bytes,fn,{guardPrefix,observationRegister,reservedRegisters,uninitializedRegisters}):target==="riscv32-ilp32"?decodeRiscv(tail.bytes,fn,{guardPrefix,observationRegister,reservedRegisters,uninitializedRegisters}):
    decodeNativeMachine(tail.bytes,fn,width,scale===1n||width===64?interpretation:"unsigned",{guardPrefix,observationRegister,reservedRegisters,uninitializedRegisters});
  // The actual decoded leaf may read earlier published observations.
  // Expand these verified word polynomials into the original argument
  // space before checking congruence and the original exact result range.
  // This is valid for both exact and wrapped observations because the
  // leaf's word width divides the full ABI word width.
  const expanded=observationBindings?.size?expandMachineObservations(decoded.root,observationBindings):{root:decoded.root,uses:new Set()},
    source=sourceFn??fn;
  const [original,machine]=terms?[terms,machinePolynomial(source,[expanded.root])[0]]:machinePolynomial(source,[source.body,expanded.root]);
  // If odd*machine == N (mod 2^W), odd is invertible and N=D*Q.
  // Therefore machine is 2^s*Q modulo the word. Checked shifting
  // reconstructs Q exactly once its signed/unsigned W-s fit is proved.
  const scaled=odd===1n?machine:machine.map(t=>({...t,coefficient:t.coefficient*odd}));
  if(polynomialIdentity(original,width)!==polynomialIdentity(scaled,width))invalid("modular result differs from source");
  const range=modularObservation?[-(1n<<BigInt(width-1)),(1n<<BigInt(width-1))-1n]:machineQuotientRange(machineResultRange(source,domain,original),scale);
  if(!machineResultFits(range,bits,interpretation))invalid("exact result does not fit selected representation");
  return {...decoded,instructions:decoded.instructions+tail.instructions,range,observationUses:expanded.uses.size,observationNames:[...expanded.uses]};
}

// The decoded register graph is still modular. Interpret its comparisons
// over exact integers only after proving each signed operand fits. Shared
// predicates then enter the existing decision/polynomial normal form.
// The difference of the source and machine result must vanish modulo 2^64
// on every reachable decision leaf, not just on sampled inputs.
function verifyStraightLineControl(fn,bytes,domain,target,sourcePlan){
  const typed=new WeakMap(),predicates=new WeakMap(),ranges=new WeakMap();
  const operation=(name,args,type="int")=>({op:name,type,args});
  const number=value=>({op:"literal",type:"int",value:String(value)});
  function integer(v){
    if(v.type==="int")return v;
    if(typed.has(v))return typed.get(v);
    const out=v.op==="literal"?number(BigInt.asIntN(64,BigInt(v.value))):
      v.op==="var"?{op:"var",type:"int",name:v.name}:operation(v.op,v.args.map(integer));
    typed.set(v,out);return out;
  }
  function predicate(v){
    if(predicates.has(v))return predicates.get(v);
    const x=integer(v);
    let out;
    if(x.op==="literal"&&["0","1"].includes(String(x.value)))out={op:"literal",type:"bool",value:String(x.value)==="1"};
    else if(x.op==="if"){
      const [c,a,b]=x.args;
      if(a.op==="literal"&&String(a.value)==="1"&&b.op==="literal"&&String(b.value)==="0")out=c;
      else out=operation("if",[c,predicate(a),predicate(b)],"bool");
    }else invalid("conditional consumer requires a normalized boolean");
    predicates.set(v,out);return out;
  }
  function exact(v){
    const x=integer(v);
    if(!ranges.has(x)){
      const range=isNativeArithmeticRegion(x)?machineResultRange(fn,domain,machinePolynomial(fn,[x])[0]):
        machineControlPlan({...fn,body:x},target).range;
      if(!machineResultFits(range,64,"signed"))invalid("comparison operand is not proved exact in signed 64 bits");
      ranges.set(x,range);
    }
    return x;
  }
  function flagPredicate(flags,cc){
    if(flags.predicate){
      if(cc===0x94)return operation("not",[flags.predicate],"bool");
      if(cc===0x95)return flags.predicate;
      invalid("unsupported boolean test condition");
    }
    const name=({148:"eq",149:"ne",156:"lt",157:"gte",158:"lte",159:"gt"})[cc];
    if(!name)invalid("unsupported scalar comparison condition");
    return operation(name,[exact(flags.left),exact(flags.right)],"bool");
  }
  const scalarControl={integer,predicate,flagPredicate,word:c=>operation("if",[c,number(1),number(0)])};
  const decoded=decodeNativeMachine(bytes,fn,64,"signed",{scalarControl});
  if(!decoded.controlInstructions)invalid("not a scalar control kernel");
  return verifyScalarControlRefinement(fn,decoded,integer(decoded.root),domain,target,sourcePlan);
}

// Shared exact refinement of an independently decoded scalar graph.
// The region decoder supplies additional abstract input coordinates
// only after proving their bounded memory-access semantics.
// Constant-length string equality lowers to an AND of len==N with
// bounds-guarded reads if(0<=k && k<len, char_k, fallback). The fallback
// value is unreachable under len==N when 0<=k<N, yet two independently
// lowered/decoded copies may carry different dead fallback constants or
// swapped eq/ne operand orders. Simplifying guarded reads under the
// enclosing AND's exact variable==literal equalities is sound and O(N).
function guardedControlEquivalent(left,right){
  const isIntLit=n=>n&&n.op==="literal"&&n.type==="int";
  const isBoolLit=n=>n&&n.op==="literal"&&n.type==="bool";
  const boolLit=v=>({op:"literal",type:"bool",value:!!v});
  const cmp=(op,a,b)=>op==="eq"?a===b:op==="ne"?a!==b:op==="lt"?a<b:op==="lte"?a<=b:op==="gt"?a>b:op==="gte"?a>=b:undefined;
  const flip={lt:"gt",gt:"lt",lte:"gte",gte:"lte"};
  const isCmp=op=>op==="eq"||op==="ne"||op==="lt"||op==="lte"||op==="gt"||op==="gte";
  const evalInt=(n,env)=>{
    if(isIntLit(n))return BigInt(n.value);
    if(n&&n.op==="var"&&n.type==="int"&&env.has(n.name))return env.get(n.name);
    return undefined;
  };
  const simplify=(n,env,memo)=>{
    if(!n||typeof n!=="object")return n;
    const hit=memo.get(n);if(hit)return hit;
    let out=n;
    if(n.op==="and"&&n.type==="bool"){
      const next=new Map(env);
      const flat=[];
      const collect=x=>{
        if(x&&x.op==="and"&&x.type==="bool"){for(const c of x.args)collect(c);}
        else flat.push(x);
      };
      collect(n);
      for(const c of flat){
        if(c&&c.op==="eq"&&c.args.length===2){
          const [a,b]=c.args;
          if(a.op==="var"&&a.type==="int"&&isIntLit(b)){
            const v=BigInt(b.value);
            if(next.has(a.name)&&next.get(a.name)!==v){const f=boolLit(false);memo.set(n,f);return f;}
            next.set(a.name,v);
          }else if(b.op==="var"&&b.type==="int"&&isIntLit(a)){
            const v=BigInt(a.value);
            if(next.has(b.name)&&next.get(b.name)!==v){const f=boolLit(false);memo.set(n,f);return f;}
            next.set(b.name,v);
          }
        }
      }
      const subMemo=next===env?memo:new Map();
      const args=[];
      for(const c of flat){
        const sc=simplify(c,next,subMemo);
        if(isBoolLit(sc)){
          if(!sc.value){const f=boolLit(false);memo.set(n,f);return f;}
          continue;
        }
        args.push(sc);
      }
      out=args.length===0?boolLit(true):args.length===1?args[0]:{op:"and",type:"bool",args};
    }else if(n.op==="or"&&n.type==="bool"){
      const args=[];
      for(const c of n.args){
        const sc=simplify(c,env,memo);
        if(isBoolLit(sc)){
          if(sc.value){const t=boolLit(true);memo.set(n,t);return t;}
          continue;
        }
        args.push(sc);
      }
      out=args.length===0?boolLit(false):args.length===1?args[0]:{op:"or",type:"bool",args};
    }else if(n.op==="not"&&n.type==="bool"){
      const a=simplify(n.args[0],env,memo);
      out=isBoolLit(a)?boolLit(!a.value):{op:"not",type:"bool",args:[a]};
    }else if(n.op==="if"){
      const c=simplify(n.args[0],env,memo);
      if(isBoolLit(c))out=simplify(c.value?n.args[1]:n.args[2],env,memo);
      else{
        const t=simplify(n.args[1],env,memo),e=simplify(n.args[2],env,memo);
        out=t===e?t:{op:"if",type:n.type,args:[c,t,e]};
      }
    }else if(isCmp(n.op)&&n.args.length===2){
      const a=simplify(n.args[0],env,memo),b=simplify(n.args[1],env,memo);
      const av=evalInt(a,env),bv=evalInt(b,env);
      if(av!==undefined&&bv!==undefined)out=boolLit(cmp(n.op,av,bv));
      else out={op:n.op,type:n.type,args:[a,b]};
    }else if(Array.isArray(n.args)){
      out={...n,args:n.args.map(a=>simplify(a,env,memo))};
    }
    memo.set(n,out);return out;
  };
  // Constant-string text_at chains may coalesce consecutive equal characters
  // (e.g. a run of '0's in a genesis hash) into a range test lo<=i && i<=hi
  // instead of individual i==k checks. Convert both chains into exact finite
  // lookup tables (variable -> (fallback, {k: val})) with first-match-wins
  // precedence; bounded to 1024 entries to keep verification O(L).
  const intLookup=(node)=>{
    let cur=node,variable,entries=[];
    const range=(cond)=>{
      if(!cond||cond.type!=="bool")return;
      if(cond.op==="eq"&&cond.args.length===2){
        const [a,b]=cond.args;
        if(a.op==="var"&&a.type==="int"&&isIntLit(b))return {v:a.name,lo:BigInt(b.value),hi:BigInt(b.value)};
        if(b.op==="var"&&b.type==="int"&&isIntLit(a))return {v:b.name,lo:BigInt(a.value),hi:BigInt(a.value)};
      }
      if(cond.op==="and"&&cond.args.length===2){
        let v,lo,hi;
        for(const c of cond.args){
          if(!c||c.args?.length!==2)return;
          const [a,b]=c.args;
          let cv,cl,op;
          if(a.op==="var"&&a.type==="int"&&isIntLit(b)){cv=a.name;cl=BigInt(b.value);op=c.op;}
          else if(b.op==="var"&&b.type==="int"&&isIntLit(a)){cv=b.name;cl=BigInt(a.value);op=flip[c.op];}
          else return;
          if(!op)return;
          if(v!==undefined&&v!==cv)return;
          v=cv;
          if(op==="gte")lo=cl;
          else if(op==="gt")lo=cl+1n;
          else if(op==="lte")hi=cl;
          else if(op==="lt")hi=cl-1n;
          else return;
        }
        if(v!==undefined&&lo!==undefined&&hi!==undefined&&lo<=hi)return {v,lo,hi};
      }
    };
    let count=0;
    while(cur&&cur.op==="if"&&cur.type==="int"&&isIntLit(cur.args[1])){
      const r=range(cur.args[0]);
      if(!r||r.hi-r.lo>1024n)return;
      if(variable===undefined)variable=r.v;
      else if(variable!==r.v)return;
      count+=Number(r.hi-r.lo+1n);
      if(count>1024)return;
      entries.push({lo:r.lo,hi:r.hi,val:BigInt(cur.args[1].value)});
      cur=cur.args[2];
    }
    if(entries.length<2||!isIntLit(cur))return;
    const def=BigInt(cur.value),map=new Map();
    for(const e of entries){
      for(let k=e.lo;k<=e.hi;k++){
        if(!map.has(k))map.set(k,e.val);
      }
    }
    for(const [k,v] of map)if(v===def)map.delete(k);
    return {variable,def,map};
  };
  const sameLookup=(a,b)=>{
    const la=intLookup(a),lb=intLookup(b);
    if(!la||!lb||la.variable!==lb.variable||la.def!==lb.def||la.map.size!==lb.map.size)return false;
    for(const [k,v] of la.map)if(lb.map.get(k)!==v)return false;
    return true;
  };
  const equal=(a,b,seen)=>{
    if(a===b)return true;
    if(!a||!b||typeof a!=="object"||typeof b!=="object"||a.type!==b.type)return false;
    let row=seen.get(a);
    if(row&&row.has(b))return row.get(b);
    let ok=false;
    if(a.op==="if"&&b.op==="if"&&a.type==="int"&&sameLookup(a,b))ok=true;
    else if(a.op==="literal"&&b.op==="literal")ok=String(a.value)===String(b.value);
    else if(a.op==="var"&&b.op==="var")ok=a.name===b.name;
    else if(a.op===b.op&&Array.isArray(a.args)&&Array.isArray(b.args)&&a.args.length===b.args.length){
      ok=a.args.every((x,i)=>equal(x,b.args[i],seen));
      if(!ok&&a.args.length===2&&(a.op==="eq"||a.op==="ne"||a.op==="add"||a.op==="mul")){
        ok=equal(a.args[0],b.args[1],seen)&&equal(a.args[1],b.args[0],seen);
      }
    }else if(flip[a.op]===b.op&&Array.isArray(a.args)&&Array.isArray(b.args)&&a.args.length===2&&b.args.length===2){
      ok=equal(a.args[0],b.args[1],seen)&&equal(a.args[1],b.args[0],seen);
    }
    if(!row){row=new WeakMap();seen.set(a,row);}
    row.set(b,ok);return ok;
  };
  const nl=simplify(left,new Map(),new WeakMap()),nr=simplify(right,new Map(),new WeakMap());
  return equal(nl,nr,new WeakMap());
}
export function verifyScalarControlRefinement(fn,decoded,root,domain,target="x86_64-sysv",sourcePlan){
  const operation=(name,args,type="int")=>({op:name,type,args});
  const number=value=>({op:"literal",type:"int",value:String(value)});
  // Independently decoded bytes may reconstruct exactly the same typed
  // DAG as the mathematical source. Interning uses complete structural
  // keys, not a digest comparison. Identity is already a constructive
  // equality witness; enumerating both copies of its decisions can
  // introduce exponentially many spurious interval paths.
  const [expected,actual]=shareNativeExpressionRoots([fn.body,root]);
  if(expected===actual){
    const plan=sourcePlan??machineControlPlan(fn,target);
    return {...decoded,straightLineControl:true,range:plan.range,decisions:plan.decisions.length,
      leaves:plan.leaves.length,maxPathInstructions:decoded.instructions,
      semanticRefutation:Object.freeze({method:"exact-typed-control-graph-identity-v1",graphHash:nativeExpressionObjectHash(expected)})};
  }
  // Register allocation may reverse the operands of integer ADD/IMUL.
  // Their congruence is a local algebraic witness even when operands are
  // large conditional observation graphs. Do not rediscover it by
  // enumerating all combinations of the source and decoded decisions.
  const congruence=nativeIntegerCommutativeCongruence([expected,actual]);
  if(congruence.equivalent){
    const plan=sourcePlan??machineControlPlan(fn,target);
    return {...decoded,straightLineControl:true,range:plan.range,decisions:plan.decisions.length,
      leaves:plan.leaves.length,maxPathInstructions:decoded.instructions,
      semanticRefutation:Object.freeze({method:"exact-integer-commutative-congruence-v1",
        sourceGraphHash:nativeExpressionObjectHash(expected),decodedGraphHash:nativeExpressionObjectHash(actual),
        vertices:congruence.vertices})};
  }
  if(guardedControlEquivalent(expected,actual)){
    const plan=sourcePlan??machineControlPlan(fn,target);
    return {...decoded,straightLineControl:true,range:plan.range,decisions:plan.decisions.length,
      leaves:plan.leaves.length,maxPathInstructions:decoded.instructions,
      semanticRefutation:Object.freeze({method:"exact-guarded-control-equivalence-v1",
        sourceGraphHash:nativeExpressionObjectHash(expected),decodedGraphHash:nativeExpressionObjectHash(actual)})};
  }
  const difference=operation("sub",[expected,actual]);
  let comparison;
  try{comparison=machineControlPlan({...fn,body:difference},target,{thresholdEquality:true});}catch(error){
    if(!(error instanceof MachineLoweringUnsupported))throw error;
  }
  let semanticRefutation;
  if(!comparison||comparison.leaves.some(n=>polynomialIdentity(n.terms,64)!=="[]")){
    // Interval hulls at a join deliberately forget correlations. A
    // distinct, independently decoded decision layout may consequently
    // contain spurious nonzero leaves in this fast overapproximation.
    // Reuse the portable contract checker on the exact difference in
    // the admitted ABI domain. Never accept a failed/unknown proof.
    const bounds=fn.parameters.flatMap(p=>{
      const [lo,hi]=domain.box.get(p.name),v={op:"var",type:"int",name:p.name};
      return [operation("gte",[v,number(lo)],"bool"),operation("lte",[v,number(hi)],"bool")];
    });
    const obligation={schema:nativeGraphSchema,functions:[{name:"gs_machine_difference",
      parameters:fn.parameters,resultType:"int",requires:[...fn.requires,...bounds],
      body:difference,ensures:[operation("eq",[{op:"var",type:"int",name:"result"},number(0)],"bool")]}]};
    const proof=createNativeCertificate(obligation,"gs_machine_difference",{timeoutMs:Infinity,maxWork:1000000});
    if(proof.status!=="proven")invalid("scalar control result differs from source or exact equality is unproved ("+proof.status+(proof.reason?": "+proof.reason:"")+")");
    const checked=verifyNativeCertificate(obligation,"gs_machine_difference",proof.certificate,{timeoutMs:Infinity,maxWork:200000});
    if(checked.status!=="verified"||checked.claim!=="proven")invalid("scalar control equality certificate");
    semanticRefutation=Object.freeze({method:"checked-native-control-equality-v1",obligationHash:checked.obligationHash,
      ...(checked.branches===undefined?{}:{branches:checked.branches}),...(checked.steps===undefined?{}:{steps:checked.steps})});
  }
  const plan=sourcePlan??machineControlPlan(fn,target);
  return {...decoded,straightLineControl:true,range:plan.range,decisions:plan.decisions.length,
    leaves:plan.leaves.length,maxPathInstructions:decoded.instructions,
    ...(comparison?{comparisonLeaves:comparison.leaves.length}:{}),
    ...(semanticRefutation?{semanticRefutation}:{})};
}

function verifyMachineFresh(program,fn,bytes,{width,interpretation,codeHash,functionHash,target,abi,scale=1n}){
  const control=!isNativeArithmeticRegion(fn.body),domain=machineDomain(fn,target);
  const plan=control?machineControlPlan(fn,target):undefined;
  let decoded;
  if(control){
    let firstError;
    // Reconstruct permitted shared-observation layouts lazily from source.
    // Do not trust the emitter's chosen layout, register assignment or
    // prefix length. Acceptance is solely a decoded refinement.
    for(const candidate of machineControlPlanAlternatives(fn,target,plan)){
      try{
        decoded=verifyMachineControl(candidate,bytes,{target,verifyLeaf:(n,raw,live)=>
          verifyMachineLeaf({...fn,parameters:candidate.controlParameters??fn.parameters,body:n.root},raw,
            {width,interpretation,target,domain:candidate.domains.get(n),terms:n.terms,scale,sourceFn:fn,...machineObservationScope(candidate,n,live)}),
          verifyGuard:(g,raw,observationRegister,n,live)=>verifyMachineLeaf({...fn,parameters:candidate.controlParameters??fn.parameters,body:g.root},raw,
            {width:abi.abiWidth,interpretation:"signed",target,domain:candidate.domains.get(n)??candidate.domain,terms:g.terms,
              guardPrefix:observationRegister===undefined,observationRegister,
              uninitializedRegisters:machineObservationScope(candidate,n,live).uninitializedRegisters}),
          verifyObservation:(o,raw)=>verifyMachineLeaf({...fn,parameters:candidate.observationAt?fn.parameters:o.parameters,body:o.root},raw,
            {width:abi.abiWidth,interpretation:"signed",target,domain:candidate.domain,terms:o.terms,observationRegister:o.register,modularObservation:!!o.modular,
              reservedRegisters:candidate.observationAt?candidate.observations.map(v=>v.register):[]})});
        break;
      }catch(error){firstError??=error;}
    }
    if(!decoded&&target==="x86_64-sysv"&&width===64&&scale===1n){
      try{decoded=verifyStraightLineControl(fn,bytes,domain,target,plan);}catch(error){
        throw new Error(firstError.message+"; scalar control: "+error.message,{cause:error});
      }
    }
    if(!decoded)throw firstError;
  }else{
    try{decoded=verifyMachineLeaf(fn,bytes,{width,interpretation,target,domain,scale});}
    catch(error){
      if(target!=="x86_64-sysv"||width!==64||scale!==1n)throw error;
      try{decoded=verifyStraightLineControl(fn,bytes,domain,target);}catch{throw error;}
    }
  }
  const range=control?machineQuotientRange(plan.range,scale):decoded.range;
  if(!machineResultFits(range,machineScale(scale,width).bits,interpretation))invalid("exact result does not fit selected representation");
  return {status:"verified",semanticHash:program.semanticHash,function:fn.name,functionHash,target,width,interpretation,
    proof:decoded.straightLineControl?"scalar-control-and-integer-polynomial-refinement-v1":
      control?"conditional-dag-and-integer-polynomial-refinement-v1":"integer-polynomial-congruence-and-conservative-exact-range-v1",
    ...(decoded.straightLineControl?{scalarControl:{instructions:decoded.controlInstructions,
      ...(decoded.comparisonLeaves===undefined?{}:{comparisonLeaves:decoded.comparisonLeaves}),
      ...(decoded.semanticRefutation?{semanticRefutation:decoded.semanticRefutation}:{})}}:{}),
    abi:abi.abi,instructions:decoded.instructions,
    stackBytes:decoded.stackBytes??0,stackReads:decoded.stackReads??0,stackWrites:decoded.stackWrites??0,
    ...(decoded.stackBytes?{stackContract:"exclusive aligned writable frame below entry SP; restored on return"}:{}),
    ...(control?{control:{decisions:decoded.decisions,leaves:decoded.leaves,maxPathInstructions:decoded.maxPathInstructions,
      sourceDecisions:plan.sourceDecisions,sourceLeaves:plan.sourceLeaves,
      ...(decoded.sharedObservations?{sharedObservations:decoded.sharedObservations,observationInstructions:decoded.observationInstructions,
        reusedGuardComputations:decoded.reusedGuardComputations,guardObservations:decoded.guardObservations,
        arithmeticObservations:decoded.arithmeticObservations,observedLeaves:decoded.observedLeaves,leafObservationUses:decoded.leafObservationUses,deferredObservations:decoded.deferredObservations,
        unusedArithmeticObservations:decoded.unusedArithmeticObservations}:{}),
      instructionCounts:"static code totals; maxPathInstructions and stack traffic are conservative per-call path upper bounds"}}:{}),
    bytes:bytes.length,codeHash,range:range.map(String),domain:Object.fromEntries([...domain.box].map(([n,r])=>[n,r.map(String)]))};
}

// --- merged from src/native-machine-riscv-verify.mjs (R10) ---
// Independent RV32IM decoder. Decodes actual little-endian 32-bit
// instructions, not the emitter's graph, choices or instruction log.
const _rvAbi=machineTarget("riscv32-ilp32"),_rvAllowed=new Set(_rvAbi.registers);
const _rvLit=value=>({op:"literal",value:BigInt.asUintN(32,BigInt(value))});
function _rvOp(name,...args){
  if(args.every(a=>a.op==="literal")){
    const [a,b]=args.map(v=>v.value);
    return _rvLit(name==="add"?a+b:name==="sub"?a-b:a*b);
  }
  return {op:name,args};
}
const _rvFail=reason=>{throw new Error("Invalid GS RV32IM machine code: "+reason);};
export function decodeRiscv(bytes,fn,{physical,guardPrefix=false,observationRegister,reservedRegisters=[],uninitializedRegisters=[]}={}){
  if(!(bytes instanceof Uint8Array)||!bytes.length||bytes.length%4||bytes.length>65536)_rvFail("byte stream");
  const data=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
  let instructions=0;
  const stack=createMachineStackState({wordBytes:4,alignment:_rvAbi.stackAlignment,maxBytes:_rvAbi.maxStackBytes,reject:_rvFail});
  const regs=new Map([[0,_rvLit(0)],...fn.parameters.map((p,i)=>[_rvAbi.arguments[i],{op:"var",name:p.name}])]);
  const get=r=>{if(r!==0&&!_rvAllowed.has(r)||!regs.has(r))_rvFail("uninitialized or nonvolatile register");return regs.get(r);};
  for(const r of uninitializedRegisters)regs.delete(r);
  const protectedRegisters=new Set(observationRegister===undefined?[]:[..._rvAbi.arguments.slice(0,fn.parameters.length),observationRegister,...reservedRegisters]);
  const set=(r,v)=>{if(!_rvAllowed.has(r)||protectedRegisters.has(r))_rvFail("nonvolatile, zero or preserved register write");regs.set(r,v);};
  for(let pc=0;pc<bytes.length;pc+=4){
    const word=data.getUint32(pc,true),opcode=word&127,rd=(word>>>7)&31,funct3=(word>>>12)&7,
      rs1=(word>>>15)&31,rs2=(word>>>20)&31,funct7=word>>>25,imm=word>>20;
    if(observationRegister!==undefined&&opcode===0x13&&funct3===0&&imm===0&&rd===observationRegister){
      if(physical||_rvAbi.arguments.slice(0,fn.parameters.length).includes(observationRegister))_rvFail("observation representation");
      return {root:get(rs1),instructions:instructions+1,consumed:pc+4,...stack.finish()};
    }
    if(guardPrefix&&(word===0x00052fb3||word===0x00153f93)){
      if(physical)_rvFail("physical computed guard");
      return {root:get(_rvAbi.resultRegister),instructions,consumed:pc,...stack.finish()};
    }
    instructions++;
    if(word===0x00008067){
      if(guardPrefix||observationRegister!==undefined||pc+4!==bytes.length)_rvFail("trailing bytes after return");
      return {root:get(_rvAbi.resultRegister),instructions,...stack.finish()};
    }
    if(opcode===0x13&&funct3===0&&rd===2&&rs1===2){
      if(imm<0)stack.allocate(-imm);else if(imm>0)stack.release(imm);else _rvFail("zero stack adjustment");
      continue;
    }
    stack.beginBody();
    if(opcode===0x37){set(rd,_rvLit(word&0xfffff000));continue;}
    if(opcode===0x13&&funct3===0){set(rd,_rvOp("add",get(rs1),_rvLit(imm)));continue;}
    if(opcode===0x13&&funct3===1&&funct7===0){set(rd,_rvOp("mul",get(rs1),_rvLit(1n<<BigInt(rs2))));continue;}
    if(opcode===0x33&&funct3===0&&[0,1,32].includes(funct7)){
      set(rd,_rvOp(funct7===0?"add":funct7===1?"mul":"sub",get(rs1),get(rs2)));continue;
    }
    if((opcode===0x03||opcode===0x23)&&funct3===2){
      const read=opcode===0x03,r=read?rd:rs2,offset=read?imm:(((word>>>25)<<5|rd)<<20)>>20;
      if(rs1===2){
        if(read)set(r,stack.read(offset));else stack.write(offset,get(r));
      }else{
        if(!physical)_rvFail("memory outside private stack");
        const root=_rvOp("add",get(rs1),_rvLit(offset));
        let address;
        if(physical.symbolicAddress)address=physical.symbolicAddress(root);
        else{
          if(root.op!=="literal")_rvFail("physical address is not a verified constant");
          address=Number(root.value);
        }
        if(read)set(r,physical.load(address));else physical.store(address,get(r));
      }
      continue;
    }
    _rvFail("unsupported instruction "+word.toString(16));
  }
  _rvFail("missing return");
}

// --- Merged from src/native-machine-verify.mjs (GS-CODE-RETIRE-ROOT-MJS-MASS-CLUSTER-R11) ---
// Independent ARMv7-M decoder. Reconstruct register and private stack
// values from actual little-endian halfwords. A verified frame is aligned,
// initialized before use, and fully released at the sole terminal BX LR.
const abi=machineTarget("armv7m-thumb"),allowed=new Set(abi.registers);
const _r11g1_lit=value=>({op:"literal",value:BigInt(value)}),_r11g1_op=(name,...args)=>({op:name,args});
const fail=reason=>{throw new Error("Invalid GS Thumb machine code: "+reason);};
export function decodeThumb(bytes,fn,{physical,guardPrefix=false,observationRegister,reservedRegisters=[],uninitializedRegisters=[]}={}){
  if(!(bytes instanceof Uint8Array)||!bytes.length||bytes.length%2||bytes.length>65536)fail("byte stream");
  const data=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
  let i=0,instructions=0;
  const stack=createMachineStackState({wordBytes:4,alignment:abi.stackAlignment,maxBytes:abi.maxStackBytes,reject:fail});
  const regs=new Map(fn.parameters.map((p,k)=>[abi.arguments[k],{op:"var",name:p.name}]));
  const read=()=>{if(i>=bytes.length)fail("truncated instruction");const h=data.getUint16(i,true);i+=2;return h;};
  const get=r=>{if(!allowed.has(r)||!regs.has(r))fail("uninitialized or nonvolatile register");return regs.get(r);};
  for(const r of uninitializedRegisters)regs.delete(r);
  const protectedRegisters=new Set(observationRegister===undefined?[]:[...abi.arguments.slice(0,fn.parameters.length),observationRegister,...reservedRegisters]);
  const set=(r,v)=>{if(!allowed.has(r)||protectedRegisters.has(r))fail("nonvolatile or preserved register write");regs.set(r,v);};
  function access(isRead,r,offset){
    if(isRead)set(r,stack.read(offset));
    else stack.write(offset,get(r));
  }
  while(i<bytes.length){
    if(observationRegister!==undefined){
      const h=data.getUint16(i,true);
      if((h&0xff00)===0x4600&&((h&7)|(h>>4&8))===observationRegister){
        if(physical||abi.arguments.slice(0,fn.parameters.length).includes(observationRegister))fail("observation representation");
        return {root:get(h>>3&15),instructions:instructions+1,consumed:i+2,...stack.finish()};
      }
    }
    if(guardPrefix&&data.getUint16(i,true)===0x2800){
      if(physical)fail("physical computed guard");
      return {root:get(0),instructions,consumed:i,...stack.finish()};
    }

    const h=read();instructions++;
    if((h&0xff80)===0xb080){stack.allocate((h&127)*4);continue;}
    if((h&0xff80)===0xb000){stack.release((h&127)*4);continue;}
    if(h===0x4770){
      if(guardPrefix||observationRegister!==undefined||i!==bytes.length)fail("trailing bytes");
      return {root:get(0),instructions,...stack.finish()};
    }
    stack.beginBody();
    if((h&0xf000)===0x9000){access(Boolean(h&0x800),h>>8&7,(h&255)*4);continue;}
    if(h===0xf8cd||h===0xf8dd){const l=read();access(h===0xf8dd,l>>12,l&4095);continue;}
    // A physical decoder is an explicit extension of the same instruction
    // semantics. Scalar callers still reject every non-stack memory access.
    if(physical&&((h&0xfff0)===0xf8c0||(h&0xfff0)===0xf8d0)){
      const l=read(),base=get(h&15),r=l>>12;
      let address;
      if(physical.symbolicAddress)address=physical.symbolicAddress(_r11g1_op("add",base,_r11g1_lit(l&4095)));
      else{
        if(base.op!=="literal")fail("physical address is not a verified constant");
        const absolute=BigInt.asUintN(32,base.value)+BigInt(l&4095);
        if(absolute>0xffffffffn)fail("physical address overflow");
        address=Number(absolute);
      }
      if(h&0x10)set(r,physical.load(address));
      else physical.store(address,get(r));
      continue;
    }
    if((h&0xf800)===0x2000){set(h>>8&7,_r11g1_lit(h&255));continue;}
    if((h&0xff00)===0x4600){set((h&7)|(h>>4&8),get(h>>3&15));continue;}
    if((h&0xf800)===0x0000){set(h&7,_r11g1_op("mul",get(h>>3&7),_r11g1_lit(1n<<BigInt(h>>6&31))));continue;}
    if((h&0xfc00)===0x1800){set(h&7,_r11g1_op(h&0x200?"sub":"add",get(h>>3&7),get(h>>6&7)));continue;}
    if((h&0xfc00)===0x1c00){set(h&7,_r11g1_op(h&0x200?"sub":"add",get(h>>3&7),_r11g1_lit(h>>6&7)));continue;}
    if((h&0xf000)===0x3000){const r=h>>8&7;set(r,_r11g1_op(h&0x800?"sub":"add",get(r),_r11g1_lit(h&255)));continue;}
    if((h&0xffc0)===0x4240){set(h&7,_r11g1_op("neg",get(h>>3&7)));continue;}
    if((h&0xffc0)===0x4340){const r=h&7;set(r,_r11g1_op("mul",get(r),get(h>>3&7)));continue;}
    if((h&0xfbf0)===0xf240||(h&0xfbf0)===0xf2c0){
      const l=read(),r=l>>8&15;
      if(l&0x8000)fail("MOVW/MOVT encoding");
      const value=BigInt(((h&15)<<12)|((h>>10&1)<<11)|((l>>12&7)<<8)|(l&255));
      if(h&0x80){
        const previous=get(r);if(previous.op!=="literal")fail("MOVT of nonconstant register");
        set(r,_r11g1_lit((previous.value&65535n)|(value<<16n)));
      }else set(r,_r11g1_lit(value));
      continue;
    }
    if((h&0xfff0)===0xeb00||(h&0xfff0)===0xeba0){
      const l=read();if(l&0xf0f0)fail("shifted or reserved wide arithmetic operand");
      set(l>>8&15,_r11g1_op(h&0x80?"sub":"add",get(h&15),get(l&15)));continue;
    }
    if((h&0xfff0)===0xfb00){
      const l=read();if((l&0xf0f0)!==0xf000)fail("multiply encoding");
      set(l>>8&15,_r11g1_op("mul",get(h&15),get(l&15)));continue;
    }
    if(h===0xea4f){
      const l=read();if(l&0x8030)fail("wide shift encoding");
      const shift=((l>>12&7)<<2)|(l>>6&3);
      set(l>>8&15,_r11g1_op("mul",get(l&15),_r11g1_lit(1n<<BigInt(shift))));continue;
    }
    if((h&0xfff0)===0xf200||(h&0xfff0)===0xf2a0){
      const l=read();if(l&0xf000)fail("wide immediate encoding");
      set(l>>8&15,_r11g1_op(h&0x80?"sub":"add",get(h&15),_r11g1_lit(l&255)));continue;
    }
    if((h&0xfff0)===0xf1c0){
      const l=read();if(l&0xf0ff)fail("wide negation encoding");
      set(l>>8&15,_r11g1_op("neg",get(h&15)));continue;
    }
    fail("unsupported halfword "+h.toString(16));
  }
  fail("missing return");
}

// --- Merged from src/native-machine-verify.mjs (GS-CODE-RETIRE-ROOT-MJS-MASS-CLUSTER-R12) ---
// Verify the actual reset image, not the emitter's effect log. The small
// board-protocol grammar checks vector entries, constants, call relocations,
// every RAM/MMIO access, UART polling branches and kernel coverage.
const _r12g1_fail=reason=>{throw new Error("Invalid GS firmware: "+reason);};
const digest=bytes=>createHash("sha256").update(bytes).digest("hex");
export function verifyNativeFirmware(input,invocations,image,{kernels,testExit=false,proofCacheDir}={}){
  const program=validateNativeProgram(input),memory=board.memory;
  if(!(image instanceof Uint8Array)||image.length<=board.vectorBytes||image.length%2||
     !Array.isArray(invocations)||!invocations.length||!Array.isArray(kernels)||typeof testExit!=="boolean")_r12g1_fail("image or invocation shape");
  const data=Buffer.from(image),resultBytes=invocations.length*4,resultEnd=board.resultBase+resultBytes;
  const resultRegion=memory.range(board.resultBase,resultBytes+(testExit?8:0),"w",4);
  memory.range(board.stackTop-board.stackBytes,board.stackBytes,"w",8);
  memory.range(board.vectorBase,data.length,"x",2);
  if(resultEnd+(testExit?8:0)>board.stackTop-board.stackBytes)_r12g1_fail("results overlap stack");
  if(data.readUInt32LE(0)!==board.stackTop||data.readUInt32LE(4)!==(board.vectorBytes|1))_r12g1_fail("reset vector");
  const calls=invocations.map(c=>{
    if(!c||typeof c.function!=="string")_r12g1_fail("invalid invocation");
    return {function:c.function,args:admitNativeMachineArguments(program,c.function,c.arguments,{target:board.target})};
  });
  const names=[...new Set(calls.map(c=>c.function))],entries=new Map();
  if(kernels.length!==names.length)_r12g1_fail("kernel count");
  for(let i=0;i<kernels.length;i++){
    const k=kernels[i];
    if(!k||k.function!==names[i]||!Number.isSafeInteger(k.offset)||k.offset<board.vectorBytes||k.offset%2||
      !Number.isSafeInteger(k.bytes)||k.bytes<=0||k.bytes%2||k.offset+k.bytes>data.length||
      !["signed","unsigned"].includes(k.interpretation))_r12g1_fail("kernel layout");
    entries.set(k.function,k);
  }
  let pc=board.vectorBytes;
  const peek=()=>{if(pc+2>data.length)_r12g1_fail("truncated wrapper");return data.readUInt16LE(pc);};
  const read=()=>{const h=peek();pc+=2;return h;};
  const expect=(h,label)=>{const address=pc;if(read()!==h)_r12g1_fail(label+" at "+address);};
  function constant(r,expected){
    let h=read(),value;
    if((h&0xf800)===0x2000&&(h>>8&7)===r)value=h&255;
    else if((h&0xfbf0)===0xf240){
      let l=read();
      if(l&0x8000||(l>>8&15)!==r)_r12g1_fail("constant register");
      value=((h&15)<<12)|((h>>10&1)<<11)|((l>>12&7)<<8)|(l&255);
      if((peek()&0xfbf0)===0xf2c0){
        h=read();l=read();
        if(l&0x8000||(l>>8&15)!==r)_r12g1_fail("constant high register");
        value=(value+((((h&15)<<12)|((h>>10&1)<<11)|((l>>12&7)<<8)|(l&255))*65536))>>>0;
      }
    }else _r12g1_fail("constant instruction");
    if(BigInt(value)!==BigInt.asUintN(32,BigInt(expected)))_r12g1_fail("constant value");
    return value;
  }
  function branchLink(){
    const address=pc,h=read(),l=read();
    if((h&0xf800)!==0xf000||(l&0xd000)!==0xd000)_r12g1_fail("call opcode");
    const S=h>>10&1,I1=1^((l>>13&1)^S),I2=1^((l>>11&1)^S);
    let delta=(S<<24)|(I1<<23)|(I2<<22)|((h&1023)<<12)|((l&2047)<<1);
    if(S)delta-=1<<25;
    const target=address+4+delta;
    if(target<board.vectorBytes||target>=data.length)_r12g1_fail("call target");
    return target;
  }
  function access(mode,reg,baseReg,baseAddress,expectedAddress){
    const h=read();
    if((h&0xf800)!==(mode==="r"?0x6800:0x6000)||(h&7)!==reg||(h>>3&7)!==baseReg)_r12g1_fail("memory instruction");
    const address=baseAddress+((h>>6&31)*4);
    if(address!==expectedAddress)_r12g1_fail("physical address");
    return memory.access(address,4,mode);
  }
  const uart=memory.device("uart0.data","w").address,
    ctrl=memory.device("uart0.control","w").address,baud=memory.device("uart0.bauddiv","w").address,
    state=memory.device("uart0.state","r").address;
  function poll(){
    const start=pc,accessed=access("r",3,1,uart,state);
    expect(0x4213,"UART status mask");
    const address=pc,h=read(),delta=(h&128?(h&255)-256:h&255)*2;
    if((h&0xff00)!==0xd100||address+4+delta!==start)_r12g1_fail("UART polling loop");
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
    if(branchLink()!==entries.get(call.function).offset)_r12g1_fail("kernel call relocation");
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
  for(let i=2;i<48;i++)if(data.readUInt32LE(i*4)!==([7,8,9,10,13].includes(i)?0:fault|1))_r12g1_fail("interrupt vector "+i);
  for(let i=48*4;i<board.vectorBytes;i++)if(data[i]!==0)_r12g1_fail("vector padding");
  if(uartCalls.some(t=>t!==pc))_r12g1_fail("UART call relocation");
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
    if(k.offset!==pc)_r12g1_fail("unverified gap or overlapping kernel");
    const raw=data.subarray(pc,pc+k.bytes);
    const evidence=verifyNativeMachine(program,k.function,raw,{target:board.target,width:32,interpretation:k.interpretation,proofCacheDir});
    if(evidence.stackBytes>board.stackBytes)_r12g1_fail("kernel stack exceeds reserved board frame");
    if(evidence.stackBytes){
      memory.range(board.stackTop-evidence.stackBytes,evidence.stackBytes,"w",8);
      memory.range(board.stackTop-evidence.stackBytes,evidence.stackBytes,"r",8);
    }
    verified.push({function:k.function,offset:pc,bytes:k.bytes,interpretation:k.interpretation,codeHash:evidence.codeHash,evidence});pc+=k.bytes;
  }
  if(pc!==data.length)_r12g1_fail("unverified trailing bytes");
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

// --- Merged from src/native-machine-verify.mjs (GS-CODE-RETIRE-ROOT-MJS-MASS-CLUSTER-R12) ---
// Physical address-space declarations are separate from arithmetic semantics.
// Explicit device registers retain ordered, volatile access identities.
const memoryAuthorities=new WeakMap();
export function createMachineMemory({addressBits=32,regions,registers=[]}){
  if(!Number.isSafeInteger(addressBits)||addressBits<1||addressBits>53)throw new Error("Invalid physical address width");
  const limit=2**addressBits,integer=x=>Number.isSafeInteger(x)&&x>=0;
  const names=new Set();
  const rs=regions.map(r=>{
    if(typeof r.name!=="string"||!r.name||names.has(r.name)||!integer(r.base)||!integer(r.size)||!r.size||
      r.size>limit-r.base||!["ram","rom","device"].includes(r.kind)||typeof r.permissions!=="string"||!/^[rwx]+$/.test(r.permissions))
      throw new Error("Invalid physical region");
    names.add(r.name);return Object.freeze({...r,end:r.base+r.size});
  }).sort((a,b)=>a.base-b.base);
  if(rs.some((r,i)=>i&&r.base<rs[i-1].end))throw new Error("Overlapping physical regions");
  const regs=new Map(),regAddresses=new Map();
  for(const r of registers){
    if(typeof r.name!=="string"||!r.name||regs.has(r.name)||!integer(r.address)||![1,2,4,8].includes(r.bytes)||
      r.address%r.bytes||!["r","w","rw"].includes(r.permissions)||r.volatile!==true)
      throw new Error("Invalid device register");
    const region=rs.find(v=>r.address>=v.base&&r.bytes<=v.end-r.address);
    if(region?.kind!=="device"||[...r.permissions].some(p=>!region.permissions.includes(p))||
      [...regAddresses.values()].some(v=>r.address<v.address+v.bytes&&v.address<r.address+r.bytes))
      throw new Error("Invalid or overlapping device register");
    const register=Object.freeze({...r,region:region.name});regs.set(r.name,register);regAddresses.set(r.address,register);
  }
  function range(address,bytes,permission,alignment=1){
    if(!integer(address)||!integer(bytes)||!bytes||!integer(alignment)||!alignment||address%alignment||
      !["r","w","x"].includes(permission)||bytes>limit-address)
      throw new Error("Invalid physical access range");
    const region=rs.find(r=>address>=r.base&&bytes<=r.end-address);
    if(!region||!region.permissions.includes(permission))throw new Error("Unmapped or unauthorized physical access");
    return region;
  }
  function access(address,bytes,permission){
    if(![1,2,4,8].includes(bytes)||!["r","w"].includes(permission))throw new Error("Invalid physical access width or mode");
    const region=range(address,bytes,permission,bytes);
    if(region.kind==="device"){
      const register=regAddresses.get(address);
      if(!register||register.bytes!==bytes||!register.permissions.includes(permission))throw new Error("Invalid device register access");
      return Object.freeze({region:region.name,register:register.name,address,bytes,permission,volatile:true});
    }
    return Object.freeze({region:region.name,address,bytes,permission,volatile:false});
  }
  function device(name,permission){
    const r=regs.get(name);if(!r)throw new Error("Unknown device register "+name);
    return access(r.address,r.bytes,permission);
  }
  return Object.freeze({addressBits,regions:Object.freeze(rs),registers:Object.freeze([...regs.values()]),range,access,device});
}
// Owner-supplied byte ranges refine the hardware memory map. Normalize
// adjacent and overlapping ranges once; membership is logarithmic and
// independent of the number of addressable words. The actual memory map
// continues to define mapping, alignment and device permissions.
export function compileMachineMemoryAuthority(memory,grant){
  if(!grant||typeof grant!=="object"||Array.isArray(grant)||
     Object.keys(grant).some(k=>k!=="read"&&k!=="write"))
    throw new Error("Invalid physical memory authority");
  const limit=2**memory.addressBits;
  function ranges(name){
    const value=Object.hasOwn(grant,name)?grant[name]:[];
    if(value==="*")return Object.freeze([Object.freeze({address:0,end:limit})]);
    if(!Array.isArray(value))throw new Error("Expected physical authority ranges");
    const sorted=Array.from(value,r=>{
      if(!r||typeof r!=="object"||Object.keys(r).length!==2||
         !Object.hasOwn(r,"address")||!Object.hasOwn(r,"bytes"))
        throw new Error("Invalid physical authority range");
      const {address,bytes}=r;
      if(!Number.isSafeInteger(address)||address<0||!Number.isSafeInteger(bytes)||bytes<1||
         bytes>limit-address)throw new Error("Invalid physical authority extent");
      return {address,end:address+bytes};
    }).sort((a,b)=>a.address-b.address||a.end-b.end);
    const merged=[];
    for(const r of sorted){
      const previous=merged.at(-1);
      if(previous&&r.address<=previous.end)previous.end=Math.max(previous.end,r.end);
      else merged.push(r);
    }
    return Object.freeze(merged.map(Object.freeze));
  }
  const read=ranges("read"),write=ranges("write");
  const descriptor=Object.freeze({read,write});
  const authority=Object.freeze({descriptor,authorityHash:hashObject({
    memory:{addressBits:memory.addressBits,regions:memory.regions,registers:memory.registers},...descriptor})});
  memoryAuthorities.set(authority,{memory,read,write,limit});
  return authority;
}
export function machineMemoryAuthorityHash(memory,authority){
  const plan=memoryAuthorities.get(authority);
  if(!plan||plan.memory!==memory)throw new NativeEffectAuthorityError();
  return authority.authorityHash;
}
export function machineMemoryAuthorityCovers(memory,authority,address,bytes,permission){
  const plan=memoryAuthorities.get(authority);
  if(!plan||plan.memory!==memory)throw new NativeEffectAuthorityError();
  if(!Number.isSafeInteger(address)||address<0||!Number.isSafeInteger(bytes)||bytes<1||
     bytes>plan.limit-address||!["r","w"].includes(permission))return false;
  const ranges=permission==="r"?plan.read:plan.write;
  let lo=0,hi=ranges.length;
  while(lo<hi){const mid=Math.floor((lo+hi)/2);if(ranges[mid].address<=address)lo=mid+1;else hi=mid;}
  return lo>0&&address+bytes<=ranges[lo-1].end;
}

// Ordered, byte-addressed value provenance for ordinary exclusive memory.
// Values are symbolic SSA identities, not sampled machine values. The
// retained access list preserves the actual volatile operations. Only a
// read whose complete byte sequence is already represented by the same
// value can be replaced. Overlaps, barriers and device accesses break the
// appropriate knowledge; no writes are removed by this pass.
export function planMachineMemoryFlow(memory,operations,{exclusive=[]}={}){
  const privateRanges=exclusive.map(({address,bytes})=>{
    const region=memory.range(address,bytes,"r");
    if(region.kind!=="ram")throw new Error("Expected exclusive RAM range");
    memory.range(address,bytes,"w");
    return {address,end:address+bytes};
  });
  const known=new Map(),nodes=[],retained=[],forwarded=[];
  const owned=(address,bytes)=>privateRanges.some(r=>address>=r.address&&address+bytes<=r.end);
  function remember(address,bytes,source,value){
    for(let i=0;i<bytes;i++)known.set(address+i,{source,value,bytes,index:i});
  }
  for(let index=0;index<operations.length;index++){
    const op=operations[index];
    if(op?.kind==="barrier"){
      known.clear();nodes.push({index,kind:"barrier"});retained.push(index);continue;
    }
    if(!op||!["read","write"].includes(op.kind))throw new Error("Invalid memory effect operation");
    const {address,bytes}=op,mode=op.kind==="read"?"r":"w",access=memory.access(address,bytes,mode);
    if(op.kind==="write"&&(typeof op.value!=="string"||!op.value))throw new Error("Expected symbolic memory value identity");
    const value=op.kind==="write"?{kind:"input",id:op.value}:{kind:"read",index};
    const node={index,kind:op.kind,...access,value};
    if(access.volatile){
      known.clear();nodes.push(node);retained.push(index);continue;
    }
    if(!owned(address,bytes)){
      // An access crossing a declared exclusive boundary is conservatively
      // treated as unknown, including any bytes overlapping known memory.
      for(let i=0;i<bytes;i++)known.delete(address+i);
      nodes.push(node);retained.push(index);continue;
    }
    if(op.kind==="write"){
      remember(address,bytes,index,value);
    }else{
      const first=known.get(address);
      if(first&&first.bytes===bytes&&Array.from({length:bytes},(_,i)=>{
        const fragment=known.get(address+i);
        return fragment?.source===first.source&&fragment.index===i;
      }).every(Boolean)){
        node.value=first.value;node.valueFrom=first.source;
        forwarded.push(index);nodes.push(node);continue;
      }
      remember(address,bytes,index,value);
    }
    nodes.push(node);retained.push(index);
  }
  return {nodes,retained,forwarded};
}

// Independent symbolic semantics of a function-private stack frame.
// Decoders supply actual decoded SP adjustments and word access offsets,
// never allocator locations or asserted contents.
export function createMachineStackState({wordBytes,alignment,maxBytes,reject}){
  const fail=reject??(reason=>{throw new Error("Invalid machine stack: "+reason);});
  const values=new Map();
  let stackBytes=0,released=0,stackReads=0,stackWrites=0,phase="prologue";
  const validAmount=n=>Number.isSafeInteger(n)&&n>0&&n%alignment===0;
  function access(offset){
    if(phase!=="body"||!Number.isSafeInteger(offset)||offset<0||offset%wordBytes||
      offset+wordBytes>stackBytes)fail("stack access outside aligned private frame");
  }
  return Object.freeze({
    allocate(amount){
      if(phase!=="prologue")fail("stack allocation after prologue");
      if(!validAmount(amount)||stackBytes+amount>maxBytes)fail("stack allocation size or alignment");
      stackBytes+=amount;
    },
    beginBody(){if(phase==="epilogue")fail("operation after stack release");phase="body";},
    release(amount){
      if(!validAmount(amount)||released+amount>stackBytes)fail("stack release size or alignment");
      phase="epilogue";released+=amount;
    },
    read(offset){
      access(offset);
      if(!values.has(offset))fail("uninitialized stack read");
      stackReads++;return values.get(offset);
    },
    write(offset,value){access(offset);values.set(offset,value);stackWrites++;},
    finish(){
      if(released!==stackBytes)fail("unbalanced stack frame");
      return {stackBytes,stackReads,stackWrites};
    }
  });
}

// AN385 board memory model. Use the documented, implemented SRAM subset,
// not its larger alias/reserved windows. Firmware image starts at reset 0.
export const mps2An385=Object.freeze({id:"mps2-an385",target:"armv7m-thumb",vectorBase:0,vectorBytes:256,
  stackTop:0x20010000,stackBytes:4096,resultBase:0x20000000,
  memory:createMachineMemory({regions:[
    {name:"boot-sram",base:0,size:0x400000,kind:"ram",permissions:"rwx"},
    {name:"data-sram",base:0x20000000,size:0x400000,kind:"ram",permissions:"rw"},
    {name:"uart0",base:0x40004000,size:0x1000,kind:"device",permissions:"rw"}
  ],registers:[
    {name:"uart0.data",address:0x40004000,bytes:4,permissions:"rw",volatile:true},
    {name:"uart0.state",address:0x40004004,bytes:4,permissions:"r",volatile:true},
    {name:"uart0.control",address:0x40004008,bytes:4,permissions:"rw",volatile:true},
    {name:"uart0.bauddiv",address:0x40004010,bytes:4,permissions:"rw",volatile:true}
  ]})});

// --- Merged from src/native-machine-verify.mjs (GS-CODE-RETIRE-ROOT-MJS-MASS-CLUSTER-R13) ---
// Independently decode branch comparisons and concrete control edges.
// No emitter imports: source semantic graph and actual bytes are the inputs.
const _r13g1_fail=reason=>{throw new Error("Invalid GS machine control: "+reason);};
const signed=(n,bits)=>Number(BigInt.asIntN(bits,BigInt(n)));
function reader(bytes,offset){
  let pc=offset,instructions=0;
  const read=n=>{if(pc+n>bytes.length)_r13g1_fail("truncated block");const b=bytes.subarray(pc,pc+n);pc+=n;return b;};
  return {u8:()=>read(1)[0],u16:()=>read(2).readUInt16LE(0),u32:()=>read(4).readUInt32LE(0),
    i32:()=>read(4).readInt32LE(0),i64:()=>read(8).readBigInt64LE(0),
    peek:()=>bytes[pc],peek16:()=>pc+2<=bytes.length?bytes.readUInt16LE(pc):undefined,
    peek32:()=>pc+4<=bytes.length?bytes.readUInt32LE(pc):undefined,
    remaining:()=>bytes.subarray(pc),skip:n=>{read(n);},count:(n=1)=>{instructions+=n;},get pc(){return pc;},get instructions(){return instructions;}};
}
function x86Compare(r,abi){
  let rex=r.u8(),op=r.u8(),constant;
  if(rex===0x49&&op===0xbb){constant=r.i64();r.count();rex=r.u8();op=r.u8();}
  if(!(rex>=0x48&&rex<=0x4f)||rex&2)_r13g1_fail("x86 comparison width");
  const m=r.u8(),a=(m&7)+(rex&1?8:0),reg=((m>>>3)&7)+(rex&4?8:0);
  if(m>>>6!==3||!abi.arguments.includes(a))_r13g1_fail("comparison input register");
  if(op===0x83||op===0x81){
    if(constant!==undefined||reg!==7)_r13g1_fail("comparison immediate group");
    constant=BigInt(op===0x83?signed(r.u8(),8):r.i32());
  }else if(op===0x39){
    if(reg===11){if(constant===undefined)_r13g1_fail("uninitialized comparison constant");}
    else if(constant!==undefined||!abi.arguments.includes(reg))_r13g1_fail("comparison operand");
  }else _r13g1_fail("x86 comparison instruction");
  r.count();return {a,b:constant===undefined?reg:undefined,constant};
}
function thumbCompare(r,abi){
  let h=r.u16(),constant;
  if((h&0xfbf0)===0xf240){
    const l=r.u16();if(l&0x8000||(l>>8&15)!==12)_r13g1_fail("Thumb scratch register");
    constant=BigInt(((h&15)<<12)|((h>>10&1)<<11)|((l>>12&7)<<8)|(l&255));r.count();
    if((r.peek16()&0xfbf0)===0xf2c0){
      h=r.u16();const m=r.u16();if(m&0x8000||(m>>8&15)!==12)_r13g1_fail("Thumb high constant register");
      constant|=BigInt(((h&15)<<12)|((h>>10&1)<<11)|((m>>12&7)<<8)|(m&255))<<16n;r.count();
    }
    constant=BigInt.asIntN(32,constant);h=r.u16();
  }
  let a,b;
  if((h&0xf800)===0x2800){if(constant!==undefined)_r13g1_fail("unused comparison constant");a=h>>8&7;constant=BigInt(h&255);}
  else if((h&0xffc0)===0x4280){a=h&7;b=h>>3&7;}
  else if((h&0xff00)===0x4500){a=(h&7)|(h>>4&8);b=h>>3&15;if(a<8&&b<8)_r13g1_fail("unpredictable high-register CMP");}
  else _r13g1_fail("Thumb comparison instruction");
  if(!abi.arguments.includes(a))_r13g1_fail("comparison input register");
  if(b!==undefined){
    if(b===12&&constant!==undefined)b=undefined;
    else if(constant!==undefined||!abi.arguments.includes(b))_r13g1_fail("Thumb comparison operand");
  }
  r.count();return {a,b,constant};
}
function rvCompare(r,abi){
  let constant;
  const first=r.peek32();
  if(first!==undefined&&(first&127)===0x37){
    const w=r.u32();if((w>>>7&31)!==31)_r13g1_fail("RV32 constant register");
    constant=BigInt(w&0xfffff000);r.count();
  }
  const next=r.peek32();
  if(next!==undefined&&(next&0x707f)===0x13){
    const w=r.u32(),base=w>>>15&31;
    if((w>>>7&31)!==31||base!==(constant===undefined?0:31))_r13g1_fail("RV32 comparison constant");
    constant=(constant??0n)+BigInt(w>>20);r.count();
  }
  const pc=r.pc,w=r.u32(),a=w>>>15&31,b=w>>>20&31,funct=w>>>12&7,
    delta=signed(((w>>>31)<<12)|((w>>>7&1)<<11)|((w>>>25&63)<<5)|((w>>>8&15)<<1),13);
  if((w&127)!==0x63||![0,1,4,5].includes(funct)||!abi.arguments.includes(a))_r13g1_fail("RV32 conditional transfer");
  if(b===31&&constant!==undefined)constant=BigInt.asIntN(32,constant);
  else if(b===0&&constant===undefined)constant=0n;
  else if(constant!==undefined||!abi.arguments.includes(b))_r13g1_fail("RV32 comparison operand");
  r.count();return {a,b:constant===undefined?b:undefined,constant,funct,pc,delta};
}
function checkGuard(decoded,g,abi){
  if(decoded.a!==abi.arguments[g.left]||
    (g.right.kind==="parameter"?decoded.constant!==undefined||decoded.b!==abi.arguments[g.right.index]:
      decoded.constant!==BigInt(g.right.value)))_r13g1_fail("comparison differs from exact semantic guard");
}
function thumbTransfer(r,cond){
  const pc=r.pc,h=r.u16();
  if(cond===undefined&&(h&0xf800)===0xe000){
    r.count();return pc+4+signed((h&2047)<<1,12);
  }
  if(cond!==undefined&&(h&0xff00)===(0xd000|cond<<8)){
    r.count();return pc+4+signed((h&255)<<1,9);
  }
  const l=r.u16();
  if((h&0xf800)!==0xf000)_r13g1_fail("Thumb branch opcode");
  let delta;
  if(cond===undefined){
    if((l&0xd000)!==0x9000)_r13g1_fail("Thumb unconditional branch");
    const s=h>>10&1,j1=l>>13&1,j2=l>>11&1;
    delta=signed(s<<24|(1^(j1^s))<<23|(1^(j2^s))<<22|(h&1023)<<12|(l&2047)<<1,25);
  }else{
    if((l&0xd000)!==0x8000||(h>>6&15)!==cond)_r13g1_fail("Thumb condition differs");
    delta=signed((h>>10&1)<<20|(l>>11&1)<<19|(l>>13&1)<<18|(h&63)<<12|(l&2047)<<1,21);
  }
  r.count();return r.pc+delta;
}
function rvJump(r){
  const pc=r.pc,w=r.u32();
  if((w&0xfff)!==0x6f)_r13g1_fail("RV32 non-linking jump");
  r.count();return pc+signed((w>>>31)<<20|(w>>>12&255)<<12|(w>>>20&1)<<11|(w>>>21&1023)<<1,21);
}
// Decode the actual residue computation, independently checking its
// source input, constants, scratch registers, comparison and restored
// frame. The arithmetic identity is shared, not the emitter bytes.
function decodeResidue(r,g,abi,target,arity){
  const a=abi.arguments[g.left],p=BigInt(g.right.modulus),v=BigInt(g.right.value),
    c=machineResidueClass(p,v,abi.abiWidth),mask=c.mask;
  function require(ok,reason){if(!ok)_r13g1_fail("residue "+reason);}
  function bytes(...xs){for(const x of xs)require(r.u8()===x,"instruction");r.count();}
  function half(...xs){for(const x of xs)require(r.u16()===x,"instruction");r.count();}
  function word(w){require(r.u32()===(w>>>0),"instruction");r.count();}
  if(target==="x86_64-sysv"){
    if(mask!==undefined&&v===0n&&mask<=2147483647n){
      require(r.u8()===(0x48|(a>=8?1:0))&&r.u8()===0xf7&&r.u8()===(0xc0|(a&7)),"test input");
      require(BigInt(r.i32())===mask,"test mask");r.count();return {condition:0x84};
    }
    bytes(0x48|(a>=8?4:0),0x89,0xc0|((a&7)<<3));
    function load(n){require(r.u8()===0x49&&r.u8()===0xbb,"constant register");require(r.i64()===BigInt.asIntN(64,n),"constant");r.count();}
    if(mask!==undefined){load(mask);bytes(0x4c,0x21,0xd8);}
    else{load(c.offset);bytes(0x4c,0x01,0xd8);load(c.inverse);bytes(0x49,0x0f,0xaf,0xc3);}
    load(c.limit);bytes(0x4c,0x39,0xd8);
    return {condition:mask!==undefined?0x84:0x86};
  }
  if(target==="armv7m-thumb"){
    if(mask!==undefined&&v===0n&&mask<=255n){
      half(0xf010|a,0x0f00|Number(mask));return {condition:0};
    }
    if(mask!==undefined&&mask<=255n){
      half(0xf000|a,0x0c00|Number(mask));half(0xf1bc,0x0f00|Number(v));return {condition:0};
    }
    const saved=arity>=abi.arguments.length,tmp=saved?0:abi.arguments[arity];
    if(saved)half(0xb403);
    // MOV r12, original ABI argument.
    const move=r.u16();
    require((move&0xff00)===0x4600&&((move&7)|(move>>4&8))===12&&(move>>3&15)===a,"input move");r.count();
    function load(n){
      let h=r.u16(),value;
      if((h&0xff00)===(0x2000|tmp<<8))value=BigInt(h&255);
      else{
        require((h&0xfbf0)===0xf240,"MOVW");
        const l=r.u16();require((l&0x8f00)===(tmp<<8),"constant register");
        value=BigInt(((h&15)<<12)|((h>>10&1)<<11)|((l>>12&7)<<8)|(l&255));
        if((r.peek16()&0xfbf0)===0xf2c0){
          r.count();h=r.u16();const l=r.u16();require((l&0x8f00)===(tmp<<8),"MOVT register");
          value|=BigInt(((h&15)<<12)|((h>>10&1)<<11)|((l>>12&7)<<8)|(l&255))<<16n;
        }
      }
      require(value===BigInt.asUintN(32,n),"constant");r.count();
    }
    if(mask!==undefined){load(mask);half(0xea0c,0x0c00|tmp);}
    else{load(c.offset);half(0xeb0c,0x0c00|tmp);load(c.inverse);half(0xfb0c,0xfc00|tmp);}
    load(c.limit);half(0x4584|tmp<<3);if(saved)half(0xbc03);
    return {condition:mask!==undefined?0:9,...(saved?{stackBytes:8,stackReads:2,stackWrites:2}:{})};
  }
  if(target==="riscv32-ilp32"){
    let registers,condition;
    if(mask!==undefined&&mask<=2047n&&v===0n){
      word(Number(mask)<<20|a<<15|7<<12|30<<7|0x13);registers=[30,0];condition=0;
    }else{
      function load(n){
        let value=0n,base=0,first=r.peek32();
        if(first!==undefined&&(first&127)===0x37){
          const w=r.u32();require((w>>>7&31)===31,"LUI register");r.count();value=BigInt(w&0xfffff000);base=31;
        }
        const w=r.peek32();
        if(w!==undefined&&(w&0x707f)===0x13){
          require((w>>>7&31)===31&&(w>>>15&31)===base,"ADDI register");r.u32();r.count();value+=BigInt(w>>20);base=31;
        }
        require(base===31&&BigInt.asUintN(32,value)===BigInt.asUintN(32,n),"constant");
      }
      function arithmetic(funct,rs1,f7=0){word(f7<<25|31<<20|rs1<<15|funct<<12|30<<7|0x33);}
      if(mask!==undefined){load(mask);arithmetic(7,a);registers=[30,31];condition=0;}
      else{load(c.offset);arithmetic(0,a);load(c.inverse);arithmetic(0,30,1);registers=[31,30];condition=7;}
      load(c.limit);
    }
    const pc=r.pc,w=r.u32(),ra=w>>>15&31,rb=w>>>20&31,funct=w>>>12&7,
      delta=signed(((w>>>31)<<12)|((w>>>7&1)<<11)|((w>>>25&63)<<5)|((w>>>8&15)<<1),13);
    require((w&127)===0x63&&ra===registers[0]&&rb===registers[1],"branch operands");
    r.count();return {condition,funct,pc,delta};
  }
  _r13g1_fail("unknown residue target");
}
// Verify an inline arithmetic decision by the ordinary arithmetic
// decoder at its actual instruction boundary. The surrounding frame is
// decoded separately and must preserve every incoming argument.
function decodeComputed(r,g,abi,target,arity,verifyGuard){
  const framed=target==="x86_64-sysv"?r.peek()===0x48&&r.remaining()[1]===0x83&&r.remaining()[2]===0xec:
    target==="armv7m-thumb"?r.peek16()===0xb40f:(r.peek32()&0xfffff)===0x10113;
  if(!framed){
    const register=target==="x86_64-sysv"?0:target==="armv7m-thumb"?12:31,
      checked=verifyGuard(g,r.remaining(),register);
    if(checked.stackBytes||!Number.isSafeInteger(checked.consumed)||checked.consumed<=0)_r13g1_fail("preserved guard prefix");
    r.skip(checked.consumed);r.count(checked.instructions);
    if(target==="x86_64-sysv"){
      if(r.u8()!==0x48||r.u8()!==0x83||r.u8()!==0xf8||r.u8()!==0)_r13g1_fail("preserved x86 guard comparison");
      r.count();return {};
    }
    if(target==="armv7m-thumb"){
      if(r.u16()!==0xf1bc||r.u16()!==0x0f00)_r13g1_fail("preserved Thumb guard comparison");
      r.count();return {};
    }
    const pc=r.pc,w=r.u32(),ra=w>>>15&31,rb=w>>>20&31,funct=w>>>12&7,
      delta=signed(((w>>>31)<<12)|((w>>>7&1)<<11)|((w>>>25&63)<<5)|((w>>>8&15)<<1),13);
    if((w&127)!==0x63||ra!==31||rb!==0)_r13g1_fail("preserved RV32 guard operands");
    r.count();return {funct,pc,delta};
  }
  const args=abi.arguments.slice(0,arity);
  let frame,traffic,checked;
  function require(ok,reason){if(!ok)_r13g1_fail("computed guard "+reason);}
  function bytes(...xs){for(const x of xs)require(r.u8()===x,"instruction");r.count();}
  function half(x){require(r.u16()===x,"instruction");r.count();}
  function word(w){require(r.u32()===(w>>>0),"instruction");r.count();}
  function arithmetic(){
    require(typeof verifyGuard==="function","verifier");
    checked=verifyGuard(g,r.remaining());
    require(Number.isSafeInteger(checked.consumed)&&checked.consumed>=0,"arithmetic boundary");
    r.skip(checked.consumed);r.count(checked.instructions);
  }
  function storage(){
    const stackBytes=frame+(checked.stackBytes??0);
    require(stackBytes<=abi.maxStackBytes,"frame extent");
    return {stackBytes,stackReads:traffic+(checked.stackReads??0),stackWrites:traffic+(checked.stackWrites??0)};
  }
  if(target==="x86_64-sysv"){
    frame=Math.ceil(arity*8/16)*16;traffic=arity;
    bytes(0x48,0x83,0xec,frame);
    function access(load,reg,i){
      const rex=r.u8(),op=r.u8(),m=r.u8(),sib=r.u8(),off=r.u8();
      require(rex===(0x48|(reg>=8?4:0))&&op===(load?0x8b:0x89)&&
        m===(0x44|((reg&7)<<3))&&sib===0x24&&off===i*8,"argument frame");
      r.count();
    }
    args.forEach((a,i)=>access(false,a,i));arithmetic();bytes(0x48,0x83,0xf8,0);
    args.forEach((a,i)=>access(true,a,i));bytes(0x48,0x8d,0x64,0x24,frame);
    return storage();
  }
  if(target==="armv7m-thumb"){
    frame=16;traffic=4;
    half(0xb40f);arithmetic();half(0x2800);half(0xbc0f);
    return storage();
  }
  if(target==="riscv32-ilp32"){
    frame=Math.ceil(arity*4/16)*16;traffic=arity;
    function adjust(amount){
      const w=r.u32();require((w&0xfffff)===0x10113&&(w>>20)===amount,"stack adjustment");r.count();
    }
    function access(load,reg,i){
      const w=r.u32(),rs1=w>>>15&31,funct=w>>>12&7,rd=w>>>7&31,rs2=w>>>20&31;
      require(rs1===2&&funct===2,"argument frame base");
      if(load)require((w&127)===3&&rd===reg&&(w>>20)===i*4,"argument restore");
      else require((w&127)===0x23&&rs2===reg&&signed((w>>>25<<5)|rd,12)===i*4,"argument save");
      r.count();
    }
    adjust(-frame);args.forEach((a,i)=>access(false,a,i));arithmetic();
    // SLT t6,a0,x0 (strict sign) or SLTIU t6,a0,1 (zero).
    word(g.op==="lt"?0x00052fb3:0x00153f93);
    args.forEach((a,i)=>access(true,a,i));adjust(frame);
    const pc=r.pc,w=r.u32(),ra=w>>>15&31,rb=w>>>20&31,funct=w>>>12&7,
      delta=signed(((w>>>31)<<12)|((w>>>7&1)<<11)|((w>>>25&63)<<5)|((w>>>8&15)<<1),13);
    require((w&127)===0x63&&ra===31&&rb===0,"branch operands");r.count();
    return {...storage(),condition:1,funct,pc,delta};
  }
  _r13g1_fail("unknown computed guard target");
}
function decodeDecision(bytes,offset,n,next,target,arity,verifyGuard){
  const r=reader(bytes,offset),abi=machineTarget(target),g=n.guard,
    fall=next===n.no?"no":next===n.yes?"yes":undefined,inverted=fall==="yes";
  let decoded,dest,other,residue=g.op==="residue";
  if(target==="x86_64-sysv"){
    decoded=g.computed?decodeComputed(r,g,abi,target,arity,verifyGuard):residue?decodeResidue(r,g,abi,target,arity):x86Compare(r,abi);if(!residue&&!g.computed)checkGuard(decoded,g,abi);
    const cond=(decoded.condition??(g.op==="lt"?0x8c:0x84))^(inverted?1:0);
    let op=r.u8(),delta;
    if(op===cond-16)delta=signed(r.u8(),8);
    else{if(op!==0x0f||r.u8()!==cond)_r13g1_fail("x86 condition differs");delta=r.i32();}
    dest=r.pc+delta;r.count();
    if(!fall){
      op=r.u8();if(op===0xeb)delta=signed(r.u8(),8);else{if(op!==0xe9)_r13g1_fail("x86 unconditional transfer");delta=r.i32();}
      other=r.pc+delta;r.count();
    }
  }else if(target==="armv7m-thumb"){
    decoded=g.computed?decodeComputed(r,g,abi,target,arity,verifyGuard):residue?decodeResidue(r,g,abi,target,arity):thumbCompare(r,abi);if(!residue&&!g.computed)checkGuard(decoded,g,abi);
    dest=thumbTransfer(r,(decoded.condition??(g.op==="lt"?11:0))^(inverted?1:0));
    if(!fall)other=thumbTransfer(r);
  }else if(target==="riscv32-ilp32"){
    decoded=g.computed?decodeComputed(r,g,abi,target,arity,verifyGuard):residue?decodeResidue(r,g,abi,target,arity):rvCompare(r,abi);if(!residue&&!g.computed)checkGuard(decoded,g,abi);
    const cond=(decoded.condition??(g.op==="lt"?4:0))^(inverted?1:0);
    if(decoded.funct===cond)dest=decoded.pc+decoded.delta;
    else{
      if(decoded.funct!==(cond^1)||decoded.delta!==8)_r13g1_fail("RV32 condition differs");
      dest=rvJump(r);
    }
    if(!fall)other=rvJump(r);
  }else _r13g1_fail("unknown target");
  const end=r.pc;
  return {yes:inverted?end:dest,no:inverted?dest:fall?end:other,end,instructions:r.instructions,stackBytes:decoded.stackBytes??0,stackReads:decoded.stackReads??0,stackWrites:decoded.stackWrites??0};
}
export function verifyMachineControl(plan,input,{target,verifyLeaf,verifyGuard,verifyObservation}){
  const bytes=Buffer.from(input);
  const locations=new Map([[plan.root,0]]),owners=new Map([[0,plan.root]]);
  const abi=machineTarget(target),observations=plan.observations??[],observationAt=plan.observationAt??new Map([[plan.root,observations]]),
    arity=plan.domain.box.size-observations.length,availableAt=new Map([[plan.root,new Set()]]),published=new Set();
  let pc=0,instructions=0,stackBytes=0,stackReads=0,stackWrites=0,maxPathInstructions=0,prefixInstructions=0,deferredObservations=0;
  // Independently derive definite initialization from verified edges.
  // A join retains only values initialized on every incoming path.
  // Do not trust the optimizer's dominator/liveness calculation.
  function propagate(n,live){
    const before=availableAt.get(n);
    if(before){for(const name of before)if(!live.has(name))before.delete(name);}
    else availableAt.set(n,new Set(live));
  }
  function prefix(n){
    const incoming=availableAt.get(n);
    if(!incoming)_r13g1_fail("unreachable observation block");
    const live=new Set(incoming);let count=0;
    for(const o of observationAt.get(n)??[]){
      if(!observations.includes(o)||published.has(o.name)||live.has(o.name))_r13g1_fail("duplicate observation publication");
      const checked=verifyObservation(o,bytes.subarray(pc));
      if(checked.stackBytes||!Number.isSafeInteger(checked.consumed)||checked.consumed<=0)_r13g1_fail("shared observation prefix");
      pc+=checked.consumed;count+=checked.instructions;published.add(o.name);live.add(o.name);
      if(n!==plan.root)deferredObservations++;
    }
    prefixInstructions+=count;instructions+=count;return {count,live};
  }
  let observedLeaves=0,leafObservationUses=0;const usedObservations=new Set();
  const costs=new Map(),reads=new Map(),writes=new Map();
  function assign(n,address,start){
    if(!Number.isSafeInteger(address)||address<start||address>=bytes.length||address%abi.codeAlignment)_r13g1_fail("invalid forward block target");
    if(locations.has(n)&&locations.get(n)!==address||owners.has(address)&&owners.get(address)!==n)_r13g1_fail("inconsistent block identity");
    locations.set(n,address);owners.set(address,n);
  }
  for(let i=0;i<plan.decisions.length;i++){
    const n=plan.decisions[i];
    if(locations.get(n)!==pc)_r13g1_fail("gap, overlap or wrong decision target");
    const {count,live}=prefix(n),g=n.guard;
    if(!g.computed)for(const i of [g.left,g.right.kind==="parameter"?g.right.index:-1]){
      if(i>=arity&&(!observations[i-arity]||!live.has(observations[i-arity].name)))_r13g1_fail("unpublished decision observation");
    }
    const d=decodeDecision(bytes,pc,n,plan.order[i+1],target,plan.domain.box.size,
      (g,raw,register)=>verifyGuard(g,raw,register,n,live));
    assign(n.yes,d.yes,d.end);assign(n.no,d.no,d.end);
    propagate(n.yes,live);propagate(n.no,live);
    pc=d.end;instructions+=d.instructions;costs.set(n,count+d.instructions);
    stackBytes=Math.max(stackBytes,d.stackBytes);reads.set(n,d.stackReads);writes.set(n,d.stackWrites);
  }
  for(let i=0;i<plan.leaves.length;i++){
    const n=plan.leaves[i],end=i+1===plan.leaves.length?bytes.length:locations.get(plan.leaves[i+1]);
    if(locations.get(n)!==pc||!Number.isSafeInteger(end)||end<=pc||end>bytes.length)_r13g1_fail("invalid leaf boundary");
    const {count,live}=prefix(n);
    if(pc>=end)_r13g1_fail("observation crosses leaf boundary");
    const checked=verifyLeaf(n,bytes.subarray(pc,end),live);pc=end;
    instructions+=checked.instructions;stackBytes=Math.max(stackBytes,checked.stackBytes??0);
    stackReads=Math.max(stackReads,checked.stackReads??0);stackWrites=Math.max(stackWrites,checked.stackWrites??0);
    costs.set(n,count+checked.instructions);reads.set(n,checked.stackReads??0);writes.set(n,checked.stackWrites??0);
    if(checked.observationUses){observedLeaves++;leafObservationUses+=checked.observationUses;for(const name of checked.observationNames)usedObservations.add(name);}
  }
  if(pc!==bytes.length||locations.size!==plan.order.length||published.size!==observations.length)_r13g1_fail("unverified code or observation");
  for(const n of plan.decisions.slice().reverse())for(const map of [costs,reads,writes])map.set(n,map.get(n)+Math.max(map.get(n.yes),map.get(n.no)));
  stackReads=reads.get(plan.root);stackWrites=writes.get(plan.root);
  maxPathInstructions=costs.get(plan.root);
  return {instructions,stackBytes,stackReads,stackWrites,maxPathInstructions,
    decisions:plan.decisions.length,leaves:plan.leaves.length,
    ...(plan.observations?.length?{sharedObservations:plan.observations.length,observationInstructions:prefixInstructions,
      reusedGuardComputations:plan.observations.reduce((n,o)=>n+Math.max(0,o.uses-1),0),
      guardObservations:plan.observations.filter(o=>!o.leafOnly).length,
      arithmeticObservations:plan.observations.filter(o=>o.leafOnly).length,observedLeaves,leafObservationUses,deferredObservations,
      unusedArithmeticObservations:plan.observations.filter(o=>o.leafOnly&&!usedObservations.has(o.name)).length}:{})};
}

// --- Merged from src/native-proof-cache.mjs (GS-CODE-RETIRE-ROOT-MJS-MASS-CLUSTER-R14) ---
// Local, disposable authenticated memo of definitive verifier results.
// This is not a portable proof certificate and is never read from a project database.

const require=createRequire(import.meta.url);
const hash=/^[a-f0-9]{64}$/;
const reusable=new Set(["proven","failed","unreachable"]);
const MAX_RESULT_BYTES=64*1024;
const MAX_CACHE_BYTES=8*1024*1024;
const MAX_ENTRIES=4096;
function privateFile(file){
  const fd=openSync(file,constants.O_RDONLY|(constants.O_NOFOLLOW??0));
  try{
    const s=fstatSync(fd);
    if(!s.isFile()||(process.getuid&&(s.uid!==process.getuid()||(s.mode&0o077)!==0)))
      throw new Error("Proof cache key must be a private local file");
    const key=readFileSync(fd);
    if(key.length!==32)throw new Error("Invalid proof cache key");
    return key;
  }finally{closeSync(fd);}
}
function localKey(dir){
  const file=path.join(dir,"key");
  try{return privateFile(file);}catch(e){if(e.code!=="ENOENT")throw e;}
  const temporary=path.join(dir,"key-"+randomBytes(12).toString("hex"));
  try{
    writeFileSync(temporary,randomBytes(32),{flag:"wx",mode:0o600});
    try{linkSync(temporary,file);}catch(e){if(e.code!=="EEXIST")throw e;}
  }finally{try{unlinkSync(temporary);}catch(e){if(e.code!=="ENOENT")throw e;}}
  return privateFile(file);
}

const toolchains=new Map();
function fingerprint(solver){
  if(toolchains.has(solver))return toolchains.get(solver);
  const digest=createHash("sha256");
  const add=(label,data)=>{digest.update(JSON.stringify([label,data.length]));digest.update(data);};
  const sourceFiles=["native-language.mjs","native-expression-graph.mjs","native-program-codec.mjs","native-lexer.mjs","native-syntax.mjs","native-semantics.mjs","native-parser.mjs","native-append.mjs","native-values.mjs","native-proof.mjs","native-verification-economy.mjs","native-computation.mjs","native-linear.mjs","native-polynomial.mjs","native-recurrence.mjs","native-recurrence-state.mjs","native-recurrence-event.mjs","native-recurrence-cycle.mjs","native-recurrence-scaled.mjs","native-quadratic.mjs","native-difference.mjs","native-linear-certificate.mjs","native-proof-cache.mjs","native-memo.mjs","native-work.mjs","native-knowledge.mjs","native-theorem-pattern.mjs","native-theorem-canonical.mjs","native-state.mjs","snapshot.mjs","selfhost/modules.mjs"];
  if(solver==="machine")sourceFiles.push("native-machine-domain.mjs","native-machine-verify.mjs","native-machine-values.mjs","native-machine-thumb-verify.mjs","native-machine-memory.mjs","native-machine-targets.mjs","native-machine-riscv-verify.mjs","native-machine-control.mjs","native-machine-control-verify.mjs","native-machine-quotient.mjs","native-machine-observation.mjs");
  for(const name of sourceFiles)add(name,readFileSync(new URL(name,import.meta.url)));
  // A registered bootstrap target may not yet be materialized. The
  // toolchain fingerprint distinguishes absence from every published seed,
  // without treating the future artifact as a verified dependency.
  for(const {output:name} of selfhostModules){
    let bytes;
    try{bytes=readFileSync(new URL(name,import.meta.url));}
    catch(error){if(error.code!=="ENOENT")throw error;add("seed-absent:"+name,Buffer.alloc(0));continue;}
    add("seed-present:"+name,bytes);
  }
  // Bind to actual installed solver JavaScript and WebAssembly bytes, not just
  // a version string that might stay the same after a patched installation.
  let build=null;
  if(solver==="z3"){
    try{build=path.dirname(require.resolve("z3-solver"));}
    catch(e){if(e?.code!=="MODULE_NOT_FOUND")throw e;add("z3-absent",Buffer.alloc(0));}
  }
  function walk(dir){
    for(const e of readdirSync(dir,{withFileTypes:true}).sort((a,b)=>a.name<b.name?-1:a.name>b.name?1:0)){
      const file=path.join(dir,e.name);
      if(e.isDirectory())walk(file);
      else if(e.isFile()&&/\.(?:js|wasm)$/.test(e.name))add(path.relative(build,file),readFileSync(file));
    }
  }
  if(build)walk(build);
  add("solver-mode",Buffer.from(solver));
  add("runtime",Buffer.from(JSON.stringify({node:process.versions.node,v8:process.versions.v8,platform:process.platform,arch:process.arch})));
  const toolchain=digest.digest("hex");toolchains.set(solver,toolchain);
  return toolchain;
}
function signature(key,namespace,proofHash,body){
  return createHmac("sha256",key).update(JSON.stringify([namespace,proofHash,body])).digest("hex");
}
function validResult(result){
  if(!result||!Number.isSafeInteger(result.postconditions)||result.postconditions<0)return false;
  if(!reusable.has(result.status)&&!(result.status==="unchecked"&&result.postconditions===0&&result.callSafety==="proven"))return false;
  if(result.status==="failed")return !!result.counterexample&&typeof result.counterexample.arguments==="object"&&Array.isArray(result.counterexample.failedPostconditions);
  return result.counterexample===undefined;
}
export function openNativeProofCache(directory,{solver="native",resources}={}){
  if(typeof directory!=="string"||!directory)throw new Error("Expected local proof cache directory");
  if(solver==="auto")solver="native";
  if(!["native","z3","machine"].includes(solver))throw new Error("Unknown proof cache backend "+solver);
  const dir=path.resolve(directory);
  mkdirSync(dir,{recursive:true,mode:0o700});
  const info=lstatSync(dir);
  if(!info.isDirectory()||info.isSymbolicLink()||
    (process.getuid&&(info.uid!==process.getuid()||(info.mode&0o077)!==0)))
    throw new Error("Proof cache directory must be private and locally owned");
  const key=localKey(dir),namespace=fingerprint(solver);
  const memo=openNativeMemo(dir,{maxEntries:MAX_ENTRIES,maxBytes:MAX_CACHE_BYTES,maxValueBytes:MAX_RESULT_BYTES,resources});
  function readValue(proofHash,validate,options){
    if(typeof proofHash!=="string"||!hash.test(proofHash))throw new Error("Invalid proof cache identity");
    const row=memo.read(namespace,proofHash,options);
    if(row.status!=="hit")return row;
    if(!timingSafeEqual(Buffer.from(row.tag,"hex"),Buffer.from(signature(key,namespace,proofHash,row.body),"hex")))
      return {status:"invalid"};
    try{const result=JSON.parse(row.body);return validate(result)?{status:"hit",result}:{status:"invalid"};}
    catch{return {status:"invalid"};}
  }
  function prepareValues(entries,validate){
    const prepared=[];
    for(const [proofHash,result] of entries){
      if(typeof proofHash!=="string"||!hash.test(proofHash)||!validate(result))continue;
      const body=JSON.stringify(result);
      if(Buffer.byteLength(body)>MAX_RESULT_BYTES)continue;
      prepared.push({namespace,key:proofHash,body,tag:signature(key,namespace,proofHash,body)});
    }
    return prepared;
  }
  const writeValues=(entries,validate)=>memo.write(prepareValues(entries,validate));
  const relationKey=(kind,id)=>createHash("sha256").update(JSON.stringify(["gs-code/relation-evidence-v1",kind,id])).digest("hex");
  // One authenticated family row per exact executable semantics. Facts
  // are conjunction atoms with independently established nonempty domain
  // and body call safety; they are not a whole-function success report.
  const propertyKey=id=>relationKey("contract-properties",id);
  const validProperties=r=>r?.schema==="gs-code/contract-property-facts-v1"&&
    Array.isArray(r.facts)&&r.facts.length>0&&r.facts.length<=512&&
    r.facts.every(id=>typeof id==="string"&&hash.test(id))&&new Set(r.facts).size===r.facts.length;
  function validRelation(kind,result){
    const statuses=kind==="goal"?["proven","failed","unreachable"]:
      kind==="behavior"?["preserved","changed","unreachable"]:[];
    if(!result||typeof result!=="object"||Array.isArray(result)||!statuses.includes(result.status))return false;
    const witness=result.status==="failed"||result.status==="changed";
    return witness?!!result.arguments&&typeof result.arguments==="object"&&!Array.isArray(result.arguments):
      result.arguments===undefined;
  }
  const validKnowledge=r=>r?.schema===nativeKnowledgeSchema&&(r.status==="unsat"?
    r.certificate?.schema===linearRefutationSchema&&Array.isArray(r.certificate.branches):
    r.status==="sat"&&Array.isArray(r.witness)&&r.witness.every(v=>typeof v==="string"||typeof v==="boolean"));
  const knowledgeKey=id=>createHash("sha256").update(JSON.stringify([nativeKnowledgeSchema,id])).digest("hex");
  const validTheorem=r=>r?.schema===nativeTheoremSchema&&typeof r.reference==="string"&&hash.test(r.reference)&&
    (r.references===undefined||Array.isArray(r.references)&&r.references.length<=6&&
      r.references.every(id=>typeof id==="string"&&hash.test(id))&&r.references[0]===r.reference);
  // Factoring an odd residue class into an interval can replace a
  // source decision with two simpler comparisons. Authenticate the
  // transformed graph's extent using its actual observation accounting,
  // not the old assumption that every optimization only removes nodes.
  const natural=n=>Number.isSafeInteger(n)&&n>=0;
  function validMachineControl(r){
    const c=r.control;
    if(!c||!natural(c.decisions)||!natural(c.leaves)||!c.leaves||
      !natural(c.maxPathInstructions)||!c.maxPathInstructions||c.maxPathInstructions>r.instructions||
      !natural(c.sourceDecisions)||!natural(c.sourceLeaves)||c.sourceLeaves<c.leaves)return false;
    if(c.sharedObservations===undefined)
      return c.observationInstructions===undefined&&c.reusedGuardComputations===undefined&&c.decisions<=c.sourceDecisions;
    const n=c.sharedObservations,i=c.observationInstructions,s=c.reusedGuardComputations,
      g=c.guardObservations??n,a=c.arithmeticObservations??0,l=c.observedLeaves??0,u=c.leafObservationUses??0;
    return natural(n)&&n>0&&n<=machineTargets[r.target].arguments.length&&natural(i)&&i>=n&&i<r.instructions&&natural(c.deferredObservations??0)&&(c.deferredObservations??0)<=n&&
      natural(g)&&natural(a)&&g+a===n&&natural(l)&&l<=c.leaves&&natural(u)&&u>=l&&u<=l*n&&
      natural(c.unusedArithmeticObservations??0)&&(c.unusedArithmeticObservations??0)<=a&&
      natural(s)&&s>=g&&s<=c.sourceDecisions-g&&c.decisions<=c.sourceDecisions+g+s;
  }
  const validMachine=r=>r?.status==="verified"&&Object.hasOwn(machineTargets,r.target)&&["integer-polynomial-congruence-and-conservative-exact-range-v1","conditional-dag-and-integer-polynomial-refinement-v1"].includes(r.proof)&&
    hash.test(r.functionHash??"")&&hash.test(r.codeHash??"")&&[32,64].includes(r.width)&&["signed","unsigned"].includes(r.interpretation)&&
    Number.isSafeInteger(r.instructions)&&r.instructions>0&&Number.isSafeInteger(r.bytes)&&r.bytes>0&&
    Number.isSafeInteger(r.stackBytes)&&r.stackBytes>=0&&r.stackBytes<=machineTargets[r.target].maxStackBytes&&r.stackBytes%machineTargets[r.target].stackAlignment===0&&
    Number.isSafeInteger(r.stackReads)&&r.stackReads>=0&&Number.isSafeInteger(r.stackWrites)&&r.stackWrites>=0&&
    (r.proof==="integer-polynomial-congruence-and-conservative-exact-range-v1"?r.control===undefined:validMachineControl(r))&&
    Array.isArray(r.range)&&r.range.length===2&&r.range.every(v=>typeof v==="string"&&/^-?\d+$/.test(v))&&r.domain&&typeof r.domain==="object";
  return {
    namespace,
    readMachine(id,options){return readValue(relationKey("machine",id),validMachine,options);},
    writeMachine(id,result){return writeValues([[relationKey("machine",id),result]],validMachine);},
    readKnowledge(id,options){return readValue(knowledgeKey(id),validKnowledge,options);},
    readTheorem(id,options){return readValue(id,validTheorem,options);},
    writeKnowledge(entries,references){
      const values=prepareValues([...entries].map(([id,value])=>[knowledgeKey(id),value]),validKnowledge);
      if(references===undefined)return memo.write(values);
      // Writers already hold the common publication claim. Preserve a
      // bounded set of alternative derivations for a shared row anchor.
      const aliases=prepareValues([...references].map(([id,reference])=>{
        const old=readValue(id,validTheorem,{fresh:true}).result;
        const current=Array.isArray(reference)?reference:[reference];
        const ids=[...new Set([...current,...(old?.references??(old?[old.reference]:[]))])].slice(0,6);
        return [id,{schema:nativeTheoremSchema,reference:ids[0],references:ids}];
      }),validTheorem);
      memo.write([...values,...aliases]);
      return {writes:values.length,theorems:aliases.length};
    },
    group:(key,kind)=>nativeMemoGroup(namespace,kind===undefined?key:relationKey(kind,key)),
    refreshGroup:group=>memo.refreshGroup(group),
    beginRead:()=>memo.beginRead(),
    endRead:()=>memo.endRead(),
    read:(proofHash,options)=>readValue(proofHash,validResult,options),
    write:entries=>writeValues(entries,validResult),
    readProperties(id,options){return readValue(propertyKey(id),validProperties,options);},
    writeProperties(entries){
      // Called under the existing publication claim. Union facts of the
      // same executable identity instead of retaining a row per clause.
      const changed=[];
      for(const [id,facts] of entries){
        const key=propertyKey(id),old=readValue(key,validProperties,{fresh:true}).result;
        const merged=[...new Set([...facts,...(old?.facts??[])])].slice(0,512).sort();
        if(merged.length&&JSON.stringify(merged)!==JSON.stringify(old?.facts))
          changed.push([key,{schema:"gs-code/contract-property-facts-v1",facts:merged}]);
      }
      return writeValues(changed,validProperties);
    },
    readRelation(kind,id,options){return readValue(relationKey(kind,id),r=>validRelation(kind,r),options);},
    writeRelations(kind,entries){return writeValues([...entries].map(([id,result])=>[relationKey(kind,id),result]),r=>validRelation(kind,r));},
    stats:()=>memo.stats(),
    close:()=>memo.close()
  };
}

// --- Merged from src/native-proof-cache.mjs (GS-CODE-RETIRE-ROOT-MJS-MASS-CLUSTER-R11) ---
// Canonical weighted incidence forests. Integer columns and inequality
// rows are differently colored vertices; nonzero coefficients label edges.
// A tree has a canonical center and a rooted, sorted subtree encoding.
// Bounds deliberately do not participate in this retrieval identity.
// A matched key supplies a direct transport, never a proof of sufficiency.
const schema="gs-code/theorem-canonical-tree-v1";
const cmp=(a,b)=>a<b?-1:a>b?1:0;

function canonicalTree(vertices,tick){
  const degree=new Map(vertices.map(v=>[v,v.edges.length]));
  let layer=vertices.filter(v=>v.edges.length<=1),remaining=vertices.length;
  while(remaining>2){
    remaining-=layer.length;
    const next=[];
    for(const v of layer){
      tick();
      degree.set(v,0);
      for(const [other] of v.edges){
        const d=degree.get(other)-1;degree.set(other,d);
        if(d===1)next.push(other);
      }
    }
    layer=next;
    if(!layer.length)return;
  }
  // The two centers of a bipartite tree have different colors.
  const root=layer.find(v=>v.kind==="r")??layer[0];
  if(!root)return;
  const order=[root],parents=new Map([[root,null]]),children=new Map();
  for(let i=0;i<order.length;i++){
    const v=order[i],out=[];
    for(const [other,label] of v.edges){
      tick();
      if(other===parents.get(v))continue;
      if(parents.has(other))throw new Error("Non-tree incidence component");
      parents.set(other,v);order.push(other);out.push({vertex:other,label});
    }
    children.set(v,out);
  }
  const codes=new Map();
  for(let i=order.length-1;i>=0;i--){
    const v=order[i],out=children.get(v);
    for(const edge of out)edge.code=edge.label+":"+codes.get(edge.vertex);
    out.sort((a,b)=>cmp(a.code,b.code));
    const length=3+out.reduce((n,e)=>n+e.code.length+1,0);
    tick(1+Math.ceil(length/64));
    if(length>65536)throw new Error("Canonical theorem tree too large");
    codes.set(v,v.kind+"("+out.map(e=>e.code).join(",")+")");
  }
  const rows=[],columns=[],stack=[root];
  while(stack.length){
    tick();
    const v=stack.pop();
    (v.kind==="r"?rows:columns).push(v.id);
    const out=children.get(v);
    for(let i=out.length-1;i>=0;i--)stack.push(out[i].vertex);
  }
  const key=createHash("sha256").update(schema).update("\0").update(codes.get(root)).digest("hex");
  return {key,rows,columns};
}

// entries: [original row index, sparse coefficient pairs]. Independent
// components are kept separate, so unrelated rows do not perturb a key.
// Cyclic components fall back to the general incidence matcher.
export function canonicalNativeComponents(entries,tick){
  const rows=[],columns=new Map(),vertices=[];
  for(const [id,pairs] of entries){
    tick(1+pairs.length);
    const row={kind:"r",id,edges:[]};rows.push(row);vertices.push(row);
    for(const [column,label] of pairs){
      let v=columns.get(column);
      if(!v){v={kind:"v",id:column,edges:[]};columns.set(column,v);vertices.push(v);}
      row.edges.push([v,label]);v.edges.push([row,label]);
    }
    if(vertices.length>1024)throw new Error("Canonical theorem graph too large");
  }
  const seen=new Set(),result=[];
  for(const row of rows){
    if(seen.has(row))continue;
    const component=[row];seen.add(row);
    let edges=0;
    for(let i=0;i<component.length;i++){
      const v=component[i];tick(1+v.edges.length);edges+=v.edges.length;
      for(const [other] of v.edges)if(!seen.has(other)){seen.add(other);component.push(other);}
    }
    if(edges!==2*(component.length-1))continue;
    const canonical=canonicalTree(component,tick);
    if(canonical)result.push(canonical);
  }
  return result;
}
export function canonicalNativeCore(inputs,tick){
  try{
    const entries=inputs.map(([id,signature])=>[id,sparseTheoremRow(signature)]);
    const components=canonicalNativeComponents(entries,tick);
    if(components.length===1&&components[0].rows.length===inputs.length)return components[0];
  }catch{}
}
export function canonicalNativeBranch(best,tick){
  try{return canonicalNativeComponents([...best].map(([signature,id])=>[id,sparseTheoremRow(signature)]),tick);}
  catch{return [];}
}
// Canonical traversal supplies the map in linear time, including pivot
// columns. Metadata can be absent or malformed; the caller still uses
// the ordinary independent checker for the transported derivation.
export function canonicalNativeEmbedding(source,target,tick){
  if(source?.key!==target.key||!Array.isArray(source.rows)||!Array.isArray(source.columns)||
    source.rows.length!==target.rows.length||source.columns.length!==target.columns.length)return;
  tick(source.rows.length+source.columns.length+1);
  const inputs=new Map(),columns=new Map();
  for(let i=0;i<source.rows.length;i++){
    const id=source.rows[i];
    if(!Number.isSafeInteger(id)||id<0||inputs.has(id))return;
    inputs.set(id,target.rows[i]);
  }
  for(let i=0;i<source.columns.length;i++){
    const id=source.columns[i];
    if(!Number.isSafeInteger(id)||id<0||columns.has(id))return;
    columns.set(id,target.columns[i]);
  }
  return {inputs,columns};
}

// --- Merged from src/native-proof-cache.mjs (GS-CODE-RETIRE-ROOT-MJS-MASS-CLUSTER-R12) ---
// Bounded, disposable semantic memo. Independent fixed-size shards permit
// atomic replacement without a database, lock service, or growing history.
// Cache loss (including a concurrent replacement) is a miss, never evidence.

const count=32,_r12g1_hash=/^[a-f0-9]{64}$/,_r12g1_schema="gs-code/native-memo-pack-v1";
const missing=error=>error?.code==="ENOENT";
const slot=(namespace,key)=>(parseInt(namespace.slice(0,2),16)^parseInt(key.slice(0,2),16)^parseInt(key.slice(-2),16))&(count-1);
// Four physical packs per coordination group. The same semantic key
// always selects the same group, independent of the enclosing program.
export const nativeMemoGroup=(namespace,key)=>slot(namespace,key)&7;
const identity=(namespace,key)=>namespace+key;
const equalStamp=(a,b)=>a&&b&&a.ino===b.ino&&a.dev===b.dev&&a.size===b.size&&a.ctimeNs===b.ctimeNs&&a.mtimeNs===b.mtimeNs;
const privateRegular=s=>s.isFile()&&(!process.getuid||(s.uid===BigInt(process.getuid())&&(s.mode&0o077n)===0n));
export function openNativeMemo(directory,{maxEntries,maxBytes,maxValueBytes,resources}){
  if(!Number.isSafeInteger(maxEntries)||maxEntries<count||maxEntries%count||
    !Number.isSafeInteger(maxBytes)||maxBytes<count||maxBytes%count||
    !Number.isSafeInteger(maxValueBytes)||maxValueBytes<1||maxValueBytes>maxBytes/count)
    throw new Error("Invalid native memo capacity");
  const entryLimit=maxEntries/count,byteLimit=maxBytes/count;
  // A value is already serialized JSON. Quoting it again can at most double
  // its encoded bytes; metadata is bounded by fixed-size hexadecimal keys.
  const fileLimit=2*byteLimit+entryLimit*224+256;
  const shards=new Map();
  const fileFor=i=>path.join(directory,"memo-"+i.toString(16).padStart(2,"0")+".pack");
  let closed=false,readPass,residentBytes=0;
  const estimate=shard=>shard?256+2*shard.bytes+384*shard.rows.size:0;
  function removeShard(index){
    residentBytes-=estimate(shards.get(index));shards.delete(index);
    readPass?.delete(index);
  }
  function keepShard(index,shard){
    removeShard(index);shards.set(index,shard);residentBytes+=estimate(shard);
  }
  const resource=nativeResourceClient(resources,"proof-pack-decode",target=>{
    while(residentBytes>target&&shards.size)removeShard(shards.keys().next().value);
    return residentBytes;
  });
  function operation(run){
    return resource.run(()=>{try{return run();}finally{resource.update(residentBytes);}});
  }
  const ensure=()=>{if(closed)throw new Error("Native memo closed");};
  const empty=stamp=>({stamp,rows:new Map(),bytes:0,invalid:false});
  function parse(data,index,stamp){
    try{
      const pack=JSON.parse(data);
      if(!pack||pack.schema!==_r12g1_schema||!Array.isArray(pack.rows)||pack.rows.length>entryLimit)throw new Error();
      const result=empty(stamp);
      for(const row of pack.rows){
        if(!Array.isArray(row)||row.length!==4)throw new Error();
        const [namespace,key,body,tag]=row;
        if(typeof namespace!=="string"||!_r12g1_hash.test(namespace)||typeof key!=="string"||!_r12g1_hash.test(key)||
          slot(namespace,key)!==index||typeof body!=="string"||typeof tag!=="string"||!_r12g1_hash.test(tag))throw new Error();
        const bytes=Buffer.byteLength(body),id=identity(namespace,key);
        if(bytes>maxValueBytes||result.rows.has(id))throw new Error();
        result.rows.set(id,{namespace,key,body,tag,bytes});result.bytes+=bytes;
        if(result.bytes>byteLimit)throw new Error();
      }
      return result;
    }catch{return {...empty(stamp),invalid:true};}
  }
  function load(index){
    const file=fileFor(index);let stamp;
    try{stamp=lstatSync(file,{bigint:true});}
    catch(error){
      if(!missing(error))throw error;
      const result=empty();keepShard(index,result);return result;
    }
    const old=shards.get(index);
    if(equalStamp(old?.stamp,stamp)){shards.delete(index);shards.set(index,old);return old;}
    let result;
    if(!privateRegular(stamp)||stamp.size>BigInt(fileLimit))result={...empty(stamp),invalid:true};
    else{
      let fd;
      try{
        fd=openSync(file,constants.O_RDONLY|(constants.O_NOFOLLOW??0));
        const actual=fstatSync(fd,{bigint:true});
        result=!privateRegular(actual)||actual.size>BigInt(fileLimit)?{...empty(actual),invalid:true}:
          parse(readFileSync(fd,"utf8"),index,actual);
      }catch(error){
        if(!missing(error)&&error.code!=="ELOOP")throw error;
        result=missing(error)?empty():{...empty(stamp),invalid:true};
      }finally{if(fd!==undefined)closeSync(fd);}
    }
    keepShard(index,result);return result;
  }
  function save(index,rows){
    const file=fileFor(index),temporary=path.join(directory,".memo-stage-"+process.pid+"-"+randomBytes(10).toString("hex"));
    const data=JSON.stringify({_r12g1_schema,rows:[...rows.values()].map(r=>[r.namespace,r.key,r.body,r.tag])});
    if(Buffer.byteLength(data)>fileLimit)throw new Error("Native memo pack exceeds capacity");
    // The memo is disposable: an interrupted write need not survive a
    // power loss. Readers see either the previous complete pack or this one.
    // Authenticate results independently of pack publication.
    try{
      writeFileSync(temporary,data,{flag:"wx",mode:0o600});
      renameSync(temporary,file);
    }finally{try{unlinkSync(temporary);}catch(error){if(!missing(error))throw error;}}
    // Do not label our rows with a path stat: a competing writer may have
    // replaced them already. The next read will load the actual file.
    removeShard(index);
  }
  // Retire interrupted staging files from processes which no longer exist.
  // This touches only this memo's generated temporary names.
  for(const name of readdirSync(directory)){
    const match=/^\.memo-stage-(\d+)-[a-f0-9]{20}$/.exec(name);
    if(!match)continue;
    const pid=Number(match[1]);
    if(!Number.isSafeInteger(pid)||pid<1)continue;
    let dead=false;
    try{process.kill(pid,0);}catch(error){if(error.code==="ESRCH")dead=true;}
    if(dead)try{unlinkSync(path.join(directory,name));}catch(error){if(!missing(error))throw error;}
  }
  return {
    beginRead(){ensure();if(!readPass)resource.begin();readPass=new Set();},
    endRead(){if(readPass){readPass=undefined;resource.end();}},
    refreshGroup(group){for(const index of readPass??[])if((index&7)===group)readPass.delete(index);},
    read(namespace,key,{fresh=false}={}){
      ensure();
      return operation(()=>{
      const index=slot(namespace,key);
      const shard=!fresh&&readPass?.has(index)?shards.get(index):load(index);
      readPass?.add(index);
      const row=shard.rows.get(identity(namespace,key));
      if(shard.invalid)return {status:"invalid"};
      return row?{status:"hit",body:row.body,tag:row.tag}:{status:"miss"};
      });
    },
    write(entries){
      ensure();
      return operation(()=>{
      const changes=new Map();
      for(const row of entries){
        const index=slot(row.namespace,row.key);
        if(!changes.has(index))changes.set(index,[]);
        changes.get(index).push(row);
      }
      for(const [index,updates] of changes){
        // Merge from the latest visible pack, not from an earlier read.
        // Concurrent writers to this same shard may replace each other's
        // memo additions; there is no correctness dependency on retention.
        const previous=load(index),rows=new Map(previous.rows);
        let bytes=previous.bytes,changed=previous.invalid;
        for(const row of updates){
          const id=identity(row.namespace,row.key),old=rows.get(id);
          if(old?.body===row.body&&old.tag===row.tag)continue;
          if(old){bytes-=old.bytes;rows.delete(id);}
          const entry={...row,bytes:Buffer.byteLength(row.body)};
          rows.set(id,entry);bytes+=entry.bytes;changed=true;
        }
        while(rows.size>entryLimit||bytes>byteLimit){
          const [id,row]=rows.entries().next().value;
          rows.delete(id);bytes-=row.bytes;changed=true;
        }
        if(changed)save(index,rows);
      }
      return entries.length;
      });
    },
    stats(){
      ensure();
      return operation(()=>{
      let entries=0,bytes=0;
      for(let i=0;i<count;i++){const shard=load(i);entries+=shard.rows.size;bytes+=shard.bytes;}
      return {entries,bytes};
      });
    },
    close(){closed=true;readPass=undefined;shards.clear();residentBytes=0;resource.close();}
  };
}

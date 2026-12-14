// Independent decoder for the emitted x86-64 integer subset. Verification
// derives the expression from actual bytes, not the emitter's instruction log.
// Private stack accesses are decoded separately. Pure arithmetic blocks
// exclude other memory, calls and branches; the control verifier composes
// independently decoded decisions and those same verified terminal blocks.
import {createHash} from "node:crypto";
import {openNativeProofCache} from "./native-proof-cache.mjs";
import {isNativeArithmeticRegion} from "./native-polynomial.mjs";
import {machineControlPlan,machineControlPlanAlternatives} from "./native-machine-control.mjs";
import {expandMachineObservations,machineObservationScope} from "./native-machine-observation.mjs";
import {verifyMachineControl} from "./native-machine-control-verify.mjs";
import {machineScale,machineQuotientRange} from "./native-machine-quotient.mjs";
import {decodeRiscv} from "./native-machine-riscv-verify.mjs";
import {decodeThumb} from "./native-machine-thumb-verify.mjs";
import {createMachineStackState} from "./native-machine-memory.mjs";
import {machineArguments,machineRegisters,machineFunction,machineDomain,machinePolynomial,polynomialIdentity,machineResultRange,machineResultFits,machineTarget} from "./native-machine-domain.mjs";
const regSet=new Set(machineRegisters);
const lit=value=>({op:"literal",value}),variable=name=>({op:"var",name});
const op=(name,...args)=>({op:name,args});
const invalid=reason=>{throw new Error("Invalid GS machine code: "+reason);};

export function decodeNativeMachine(bytes,fn,width,interpretation,{physical,guardPrefix=false,observationRegister,reservedRegisters=[],uninitializedRegisters=[]}={}){
  if(physical&&(width!==32||interpretation!=="unsigned"))invalid("physical word representation");
  if(![32,64].includes(width)||!["signed","unsigned"].includes(interpretation)||width===64&&interpretation!=="signed")invalid("representation");
  if(!(bytes instanceof Uint8Array)||!bytes.length||bytes.length>65536)invalid("byte stream");
  let i=0,instructions=0,extended=false,addressBase;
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
  while(i<bytes.length){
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
      return {root:get(0),instructions,...stack.finish()};
    }
    // SP adjustments have 64-bit operand size even for 32-bit values.
    // Only the exact ADD/SUB RSP immediate encodings are accepted here.
    if(rex===0x48&&(opcode===0x81||opcode===0x83)&&(bytes[i]===0xec||bytes[i]===0xc4)){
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
    if(opcode===0x89||opcode===0x01||opcode===0x29){
      const {r,b}=modrm(),source=get(r);
      set(b,opcode===0x89?source:op(opcode===0x01?"add":"sub",get(b),source));continue;
    }
    if(opcode===0x0f){
      if(take()!==0xaf)invalid("unsupported two-byte opcode");
      const {r,b}=modrm();set(r,op("mul",get(r),get(b)));continue;
    }
    if(opcode===0x69||opcode===0x6b){
      const {r,b}=modrm();set(r,op("mul",get(b),lit(immediate(opcode===0x6b?1:4,true))));continue;
    }
    if(opcode===0x81||opcode===0x83){
      const {b,group}=modrm();if(rex&4||group!==0)invalid("unsupported immediate arithmetic group");
      set(b,op("add",get(b),lit(immediate(opcode===0x83?1:4,true))));continue;
    }
    if(opcode===0xf7||opcode===0xc1){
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

export function verifyNativeMachine(input,name,bytes,{width,interpretation,proofCacheDir,target="x86_64-sysv"}){
  const abi=machineTarget(target),{program,fn,iterations,executionHash,scale}=machineFunction(input,name,target);
  if(![32,64].includes(width)||width>abi.abiWidth||!["signed","unsigned"].includes(interpretation)||width===64&&interpretation!=="signed")invalid("representation");
  if(!(bytes instanceof Uint8Array)||!bytes.length||bytes.length>65536)invalid("byte stream");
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
            {width:abi.abiWidth,interpretation:"signed",target,domain:candidate.domain,terms:g.terms,
              guardPrefix:observationRegister===undefined,observationRegister,
              uninitializedRegisters:machineObservationScope(candidate,n,live).uninitializedRegisters}),
          verifyObservation:(o,raw)=>verifyMachineLeaf({...fn,parameters:candidate.observationAt?fn.parameters:o.parameters,body:o.root},raw,
            {width:abi.abiWidth,interpretation:"signed",target,domain:candidate.domain,terms:o.terms,observationRegister:o.register,modularObservation:!!o.modular,
              reservedRegisters:candidate.observationAt?candidate.observations.map(v=>v.register):[]})});
        break;
      }catch(error){firstError??=error;}
    }
    if(!decoded)throw firstError;
  }else decoded=verifyMachineLeaf(fn,bytes,{width,interpretation,target,domain,scale});
  const range=control?machineQuotientRange(plan.range,scale):decoded.range;
  if(!machineResultFits(range,machineScale(scale,width).bits,interpretation))invalid("exact result does not fit selected representation");
  return {status:"verified",semanticHash:program.semanticHash,function:fn.name,functionHash,target,width,interpretation,
    proof:control?"conditional-dag-and-integer-polynomial-refinement-v1":"integer-polynomial-congruence-and-conservative-exact-range-v1",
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

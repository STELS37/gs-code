// Target-specific extraction from the existing canonical integer graph.
// Candidate schedules never alter the source program. Each accepted byte
// sequence is independently decoded and checked before it can be exported.
import {machineCandidateRoots,makeMachineGraph} from "./native-machine-plan.mjs";
import {scheduleThumb} from "./native-machine-thumb.mjs";
import {machineStorage} from "./native-machine-storage.mjs";
import {machineScheduleCandidates,machineSchedulePressure} from "./native-machine-schedule.mjs";
import {machineArguments,machineRegisters,machineFunction,machineDomain,machinePolynomial,machineResultRange,machineResultFits,MachineLoweringUnsupported,machineTarget} from "./native-machine-domain.mjs";
import {verifyNativeMachine} from "./native-machine-verify.mjs";
import {createHash} from "node:crypto";
const commutative=new Set(["add","mul"]);
const cache=new WeakMap();
const unsupported=reason=>{throw new MachineLoweringUnsupported(reason);};

function graph(root,width,immediates){
  const result=makeMachineGraph(root,width),order=[];
  // Immediate multiplication and shifts do not make their constant a live
  // register value. Preserve the ordinary schedule as an alternative.
  const reachable=new Set();
  function prepare(n){
    if(reachable.has(n))return;reachable.add(n);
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
    n.inputs.forEach(prepare);order.push(n);
  }
  prepare(result);return {result,order};
}
function schedule(fn,root,width,interpretation,immediates,preferLea=false,ordering="source",stack=false){
  const {result,order:sourceOrder}=graph(root,width,immediates);
  const chosen=ordering==="pressure"?machineScheduleCandidates(sourceOrder,result,{registers:machineRegisters.length}).at(-1):
    {name:"source",order:sourceOrder,...machineSchedulePressure(sourceOrder,result)};
  const {order}=chosen,bytes=[];
  let instructions=0,cost=0;
  function emit(parts,weight=1){bytes.push(...parts);instructions++;cost+=weight;}
  function rex(r,b,x=0){const p=0x40+(width===64?8:0)+(r>=8?4:0)+(b>=8?1:0)+(x>=8?2:0);return p===0x40?[]:[p];}
  function modrm(r,b){return 0xc0+((r&7)<<3)+(b&7);}
  function imm(value,n){let v=BigInt.asUintN(n*8,value);return Array.from({length:n},()=>{const b=Number(v&255n);v>>=8n;return b;});}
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
  function access(read,r,offset){
    // SIB with RSP base and no index, fixed-width word load/store.
    const mode=offset===0?0:offset<=127?1:2;
    emit([...rex(r,4),read?0x8b:0x89,(mode<<6)+((r&7)<<3)+4,0x24,
      ...imm(BigInt(offset),mode===0?0:mode===1?1:4)],2);
  }
  const abi=machineTarget("x86_64-sysv"),storage=machineStorage(order,result,{registers:machineRegisters,
    arguments:new Map(fn.parameters.map((p,i)=>[p.name,machineArguments[i]])),
    wordBytes:width/8,stackAlignment:abi.stackAlignment,stackCapacity:stack?abi.maxStackBytes:0,constant,
    load:(r,offset)=>access(true,r,offset),store:(r,offset)=>access(false,r,offset)});
  for(const n of order){
    if(n.op==="var")continue;
    if(n.op==="literal"){storage.literal(n);continue;}
    const allocation=storage.operands(n),{dies,register,available}=allocation,inputs=n.inputs.slice();
    if(commutative.has(n.op)&&inputs.length===2&&dies(inputs[1])&&(!dies(inputs[0])||register(inputs[1])===0&&register(inputs[0])!==0))inputs.reverse();
    const a=inputs[0],b=inputs[1],ra=register(a),rb=b===undefined?undefined:register(b);
    const scale=immediates&&n.immediate!==undefined&&[3n,5n,9n].includes(n.immediate)?Math.log2(Number(n.immediate-1n)):undefined;
    const useLea=immediates&&(n.affineScale!==undefined||scale!==undefined||n.op==="add"&&inputs.length===2&&(!dies(a)||preferLea));
    // A final LEA or immediate multiply can target RAX directly; for
    // destructive instructions only overwrite a dead or free register.
    const offsetLea=immediates&&preferLea&&n.displacement!==undefined&&!useLea;
    const separate=useLea||offsetLea||n.immediate!==undefined&&n.shift===undefined;
    let dst;
    if((n===result||preferLea&&separate)&&available(0)&&(rb!==0||ra===0||separate))dst=0;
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
    allocation.finish(dst);
  }
  move(0,storage.result());
  if(width===32&&interpretation==="signed")emit([0x48,0x63,0xc0]);
  const info=storage.describe(),prologue=[];
  if(info.stackBytes){
    const short=info.stackBytes<=127,amount=imm(BigInt(info.stackBytes),short?1:4);
    prologue.push(0x48,short?0x83:0x81,0xec,...amount);instructions++;cost++;
    emit([0x48,short?0x83:0x81,0xc4,...amount]);
  }
  emit([0xc3]);
  return {bytes:Uint8Array.from([...prologue,...bytes]),instructions,cost,schedule:chosen.name,...info,abstractPeakRegisters:chosen.peak};
}
function fitsHostResult(range){return machineResultFits(range,64,"signed");}
export function compileNativeMachine(input,name,{optimize=true,wordWidth="auto",proofCacheDir,target="x86_64-sysv",scheduling="auto",storage="auto"}={}){
  const abi=machineTarget(target),{program,fn}=machineFunction(input,name,target);
  if(!["auto",32,64].includes(wordWidth))throw new Error("Invalid machine word selection");
  if(!["auto","source"].includes(scheduling))throw new Error("Invalid machine scheduling selection");
  if(!["auto","registers"].includes(storage))throw new Error("Invalid machine storage selection");
  const key=JSON.stringify([target,name,optimize,wordWidth,scheduling,storage]);
  let entries=cache.get(program);if(!entries){entries=new Map();cache.set(program,entries);}
  // Only immutable strings/metadata are cached; callers cannot mutate the
  // accepted executable bytes or invalidate the evidence through a view.
  if(proofCacheDir===undefined&&entries.has(key))return structuredClone(entries.get(key));
  const domain=machineDomain(fn,target),[terms]=machinePolynomial(fn,[fn.body]),range=machineResultRange(fn,domain,terms);
  if(target==="x86_64-sysv"&&!fitsHostResult(range))unsupported("Cannot prove that the exact result fits the signed 64-bit ABI");
  const representations=[];
  if(wordWidth!==64){
    if(machineResultFits(range,32,"unsigned"))representations.push([32,"unsigned"]);
    else if(machineResultFits(range,32,"signed"))representations.push([32,"signed"]);
  }
  if(wordWidth!==32&&abi.abiWidth===64)representations.push([64,"signed"]);
  if(!representations.length)unsupported("Cannot prove that the exact result fits the requested machine word");
  const roots=machineCandidateRoots(fn,optimize);
  const candidates=[],failures=[];
  let selected,evidence;
  function search(stack){
    const start=candidates.length;
    for(const {root,method} of roots)for(const [width,interpretation] of representations)
      for(const [immediates,preferLea] of optimize?[[false,false],[true,false],[true,true]]:[[false,false]])
      for(const ordering of optimize&&scheduling==="auto"?["source","pressure"]:["source"]){
        try{
          const candidate=target==="armv7m-thumb"?scheduleThumb(fn,root,{immediates,preferWide:preferLea,ordering,stack}):
            schedule(fn,root,width,interpretation,immediates,preferLea,ordering,stack);
          if(ordering==="pressure"&&candidate.schedule==="source")continue;
          candidates.push({...candidate,width,interpretation,method,immediates,preferLea});
        }catch(error){
          if(!(error instanceof MachineLoweringUnsupported))throw error;
          failures.push(error.message);
        }
      }
    const ranked=candidates.slice(start).sort((a,b)=>a.cost-b.cost||a.bytes.length-b.bytes.length||
      a.instructions-b.instructions||a.width-b.width||(a.stackBytes??0)-(b.stackBytes??0)||a.peakRegisters-b.peakRegisters);
    candidates.splice(start,ranked.length,...ranked);
    for(const c of ranked){
      try{evidence=verifyNativeMachine(program,name,c.bytes,{...c,target,proofCacheDir});selected=c;return;}
      catch(error){failures.push(error.message);}
    }
  }
  // RAM is a fallback when no register-only candidate can be verified.
  // Do not pay the stack-search cost for already successful kernels.
  search(false);
  if(!selected&&storage==="auto")search(true);
  if(!selected)unsupported("No verified machine schedule: "+[...new Set(failures)].join("; "));
  const hex=Buffer.from(selected.bytes).toString("hex"),symbol="gs_machine_"+name;
  const assembly=[...(target==="armv7m-thumb"?[".syntax unified",".thumb",".cpu cortex-m3"]:[]),".text",".globl "+symbol,".type "+symbol+(target==="armv7m-thumb"?", %function":", @function"),...(target==="armv7m-thumb"?[".thumb_func"]:[]),symbol+":",
    ...Array.from({length:Math.ceil(selected.bytes.length/16)},(_,i)=>"  .byte "+Array.from(selected.bytes.slice(i*16,i*16+16),b=>"0x"+b.toString(16).padStart(2,"0")).join(", ")),
    ".size "+symbol+", .-"+symbol,...(target==="armv7m-thumb"?[]:['.section .note.GNU-stack,"",@progbits']),""].join("\n");
  const result={schema:"gs-code/native-machine-v1",target,symbol,hex,assembly,
    codeHash:createHash("sha256").update(selected.bytes).digest("hex"),
    evidence,selection:{method:selected.method,immediates:selected.immediates,estimatedCost:selected.cost,
      schedule:selected.schedule,peakRegisters:selected.peakRegisters,abstractPeakRegisters:selected.abstractPeakRegisters,
      storage:evidence.stackBytes?"private-stack":"registers",stackBytes:evidence.stackBytes,stackReads:evidence.stackReads,stackWrites:evidence.stackWrites,
      peakSlots:selected.peakSlots??0,rematerializations:selected.rematerializations??0,
      costModel:target==="armv7m-thumb"?"thumb-instruction-and-memory-access-count-v1":"scalar-instruction-weights-v2 (imul=3, stack-access=2, others=1)",candidates:candidates.length,
      rejected:[...new Set(failures)],alternatives:candidates.map(c=>({width:c.width,interpretation:c.interpretation,method:c.method,immediates:c.immediates,schedule:c.schedule,peakRegisters:c.peakRegisters,abstractPeakRegisters:c.abstractPeakRegisters,stackBytes:c.stackBytes??0,stackReads:c.stackReads??0,stackWrites:c.stackWrites??0,bytes:c.bytes.length,instructions:c.instructions,estimatedCost:c.cost}))}};
  if(proofCacheDir===undefined)entries.set(key,result);return structuredClone(result);
}

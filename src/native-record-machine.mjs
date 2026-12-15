// Direct SysV x86-64 projection of the typed record instruction plan.
// No WASM module or external compiler is involved in instruction selection.
// The private ABI is (region pointer, byte length, uint64 argument vector)
// -> {uint64 value, uint64 status}, returned in RAX/RDX.
import {x86Immediate as imm} from "./native-machine-x86.mjs";
import {machineControlStorage,machineParallelMoves} from "./native-machine-storage.mjs";
const I32=0x7f,I64=0x7e,F64=0x7c,VOID=0x40,SAFE=9007199254740991n;
const fail=m=>{throw Error("GS record machine: "+m);};
function reader(bytes){
  let at=0;
  const take=()=>{if(at>=bytes.length)fail("truncated instruction plan");return bytes[at++];};
  function number(signed=false,bits=32){
    let value=0n,shift=0n,b;
    do{
      b=take();if(!Number.isInteger(b)||b<0||b>255||shift>=BigInt(bits+7))fail("invalid immediate");
      value|=BigInt(b&127)<<shift;shift+=7n;
    }while(b&128);
    if(signed&&(b&64))value-=1n<<shift;
    if(signed)return BigInt.asIntN(bits,value);
    if(value>0xffffffffn)fail("unsigned immediate overflow");return Number(value);
  }
  return {take,u:()=>number(),s:bits=>number(true,bits),done:()=>at===bytes.length};
}
function signature(bytes){
  const r=reader(bytes);
  if(r.take()!==0x60)fail("invalid function type");
  const args=Array.from({length:r.u()},()=>r.take()),count=r.u(),result=r.take();
  if(count!==1||!r.done()||![...args,result].every(t=>t===I32||t===I64))fail("unsupported function type");
  return {args,result};
}
function assembler(){
  const bytes=[],labels=new Map(),fixups=[];
  const emit=(...xs)=>bytes.push(...xs);
  const label=()=>Symbol();
  function mark(id){if(labels.has(id))fail("duplicate machine label");labels.set(id,bytes.length);}
  function relative(prefix,id){emit(...prefix);fixups.push({at:bytes.length,id});emit(0,0,0,0);}
  function patch32(at,n){
    if(!Number.isSafeInteger(n)||n< -2147483648||n>2147483647)fail("machine displacement overflow");
    bytes.splice(at,4,...imm(n,4));
  }
  function finish(){
    for(const f of fixups){if(!labels.has(f.id))fail("unresolved machine label");patch32(f.at,labels.get(f.id)-f.at-4);}
    return Uint8Array.from(bytes);
  }
  return {bytes,emit,label,mark,patch32,relative,finish,offset:id=>labels.get(id)};
}
// RAX/RCX/RDX are scratch; RDI and RSI keep the caller-owned region.
// All frame slots are eight-byte words, including normalized i32 values.
function memoryOperand(reg,base,displacement,index){
  if(displacement<0||displacement>2147483647)fail("invalid frame displacement");
  const sib=base===4||index!==undefined,mode=displacement===0&&base!==5?0:displacement<=127?1:2;
  return [(mode<<6)|((reg&7)<<3)|(sib?4:base),...(sib?[(index===undefined?4:index)<<3|base]:[]),
    ...imm(displacement,mode===0?0:mode===1?1:4)];
}
const compareCodes=[0x94,0x95,0x9c,0x92,0x9f,0x97,0x9e,0x96,0x9d,0x93];

export function compileRecordMachine(functions,entrypoints,{registerAllocation=true}={}){
  const sig=functions.map(f=>signature(f.type)),a=assembler(),
    {emit:output,label,mark:bindLabel,relative:link}=a;
  const starts=functions.map(()=>label()),frames=[],calls=functions.map(()=>new Set()),
    exported=new Set(entrypoints.map(e=>e.index)),argumentRegisters=[2,1,8,9,10,11];
  // The external vector ABI stays stable. Closed internal calls use
  // machine registers when their entire argument tuple fits.
  const registerABI=sig.map((s,i)=>registerAllocation&&!exported.has(i)&&s.args.length<=argumentRegisters.length);
  let checkedAccesses=0,branches=0;
  const traffic={logicalSlots:0,registerSlots:0,spilledSlots:0,peakRegisters:0,
    stackReads:0,stackWrites:0,registerMoves:0,elidedStores:0,forwardedReads:0,argumentCopies:0,
    registerCalls:0,vectorCalls:0,parallelCycles:0};
  function move(dst,src){
    if(dst===src)return;
    output(0x48|(src>=8?4:0)|(dst>=8?1:0),0x89,0xc0|((src&7)<<3)|(dst&7));
    traffic.registerMoves++;
  }
  const physicalRead=(reg,slot)=>{output(0x48|(reg>=8?4:0),0x8b,...memoryOperand(reg,4,slot*8));traffic.stackReads++;};
  const physicalWrite=(reg,slot)=>{output(0x48|(reg>=8?4:0),0x89,...memoryOperand(reg,4,slot*8));traffic.stackWrites++;};
  const physicalLea=(reg,slot)=>output(0x48|(reg>=8?4:0),0x8d,...memoryOperand(reg,4,slot*8));
  for(let fi=0;fi<functions.length;fi++){
    const r=reader(functions[fi].body),s=sig[fi],locals=s.args.slice(),stack=[],control=[],actions=[];
    for(let count=r.u();count;count--){
      const n=r.u(),type=r.take();
      if(type!==I32&&type!==I64||n>1000000)fail("invalid local declaration");
      for(let i=0;i<n;i++)locals.push(type);
    }
    // Record the target's control-flow and logical storage effects
    // before deciding physical locations. The same actions preserve the
    // baseline stack-only projection when allocation is disabled.
    const weight=()=>Math.min(64,8**control.filter(f=>f.kind==="loop").length);
    const emit=(...bytes)=>actions.push({kind:"raw",bytes});
    const mark=id=>actions.push({kind:"label",id});
    const jmp=id=>{actions.push({kind:"jump",id,prefix:[0xe9]});branches++;};
    const jcc=(cc,id)=>{actions.push({kind:"jump",id,prefix:[0x0f,cc],conditional:true});branches++;};
    const mov=(dst,src)=>emit(0x48,0x89,0xc0|(src<<3)|dst);
    const constant=(n,w=64,reg=0)=>emit(...(w===64?[0x48]:[]),0xb8+reg,...imm(n,w/8));
    const readSlot=(reg,slot)=>actions.push({kind:"read",reg,slot,reads:[slot],weight:weight()});
    const writeSlot=(reg,slot)=>actions.push({kind:"write",reg,slot,writes:[slot],weight:weight()});
    const test=()=>emit(0x85,0xc0);
    const setcc=cc=>emit(0x0f,cc,0xc0,0x0f,0xb6,0xc0);
    const trap=label(),exit=label();let high=0,finished=false;
    // All incoming arguments are simultaneous definitions. Their
    // physical transfer is generated after the interference analysis.
    actions.push({kind:"arguments",writes:s.args.map((_,i)=>i)});
    if(locals.length>s.args.length){emit(0x31,0xc0);for(let i=s.args.length;i<locals.length;i++)writeSlot(0,i);}
    const slot=i=>locals.length+i;
    function push(type){writeSlot(0,slot(stack.length));stack.push(type);high=Math.max(high,stack.length);}
    function pop(type,reg=0){
      const got=stack.pop();
      if(got===undefined||type!==undefined&&type!==got)fail("typed operand stack mismatch");
      readSlot(reg,slot(stack.length));return got;
    }
    function expect(frame){
      const wanted=frame.result===VOID?frame.input:[...frame.input,frame.result];
      if(stack.length!==wanted.length||stack.some((t,i)=>t!==wanted[i]))fail("control result stack mismatch");
    }
    function destination(depth){
      const f=control[control.length-1-depth];
      if(!f||f.result!==VOID||stack.length!==f.input.length||stack.some((t,i)=>t!==f.input[i]))
        fail("invalid typed branch target");
      return f.kind==="loop"?f.start:f.end;
    }
    function boundAddress(offset,bytes){
      // Even the direct machine projection checks the effective byte
      // extent against the supplied region. The shared layout proof
      // ensures this is redundant for admitted mathematical values.
      if(offset){constant(offset,32,2);emit(0x48,0x01,0xd0);}
      mov(2,0);emit(0x48,0x83,0xc2,bytes,0x48,0x39,0xf2);jcc(0x87,trap);checkedAccesses++;
    }
    while(!r.done()){
      const op=r.take();
      if(op&&typeof op==="object"){
        if(op.regionBytes===true){mov(0,6);push(I64);continue;}
        const target=op.target,callee=sig[target],n=callee?.args.length;
        if(!callee||target>=fi||stack.length<n||callee.args.some((t,i)=>t!==stack[stack.length-n+i]))
          fail("invalid call dependency or signature");
        calls[fi].add(target);stack.length-=n;
        actions.push({kind:"call",target,reads:Array.from({length:n},(_,i)=>slot(stack.length+i)),
          call:true,weight:weight()});
        emit(0x48,0x85,0xd2);jcc(0x85,trap);push(callee.result);continue;
      }
      if(op===0x20||op===0x21||op===0x22){
        const i=r.u(),t=locals[i];if(t===undefined)fail("invalid local");
        if(op===0x20){readSlot(0,i);push(t);}
        else{pop(t);writeSlot(0,i);if(op===0x22)push(t);}
        continue;
      }
      if(op===0x41||op===0x42){constant(r.s(op===0x41?32:64),op===0x41?32:64);push(op===0x41?I32:I64);continue;}
      if(op===0x1a){pop();continue;}
      if(op===0x02||op===0x03||op===0x04){
        const result=r.take();if(![VOID,I32,I64].includes(result)||op!==0x04&&result!==VOID)fail("unsupported control type");
        const kind=op===0x02?"block":op===0x03?"loop":"if",f={kind,result,end:label(),start:label()};
        if(kind==="if"){pop(I32);test();jcc(0x84,f.start);}
        f.input=stack.slice();control.push(f);if(kind==="loop")mark(f.start);continue;
      }
      if(op===0x05){
        const f=control.at(-1);if(!f||f.kind!=="if"||f.elseSeen)fail("unexpected else");
        expect(f);jmp(f.end);mark(f.start);stack.splice(0,stack.length,...f.input);f.elseSeen=true;continue;
      }
      if(op===0x0b){
        if(control.length){
          const f=control.pop();expect(f);
          if(f.kind==="if"&&!f.elseSeen){if(f.result!==VOID)fail("missing result branch");mark(f.start);}
          mark(f.end);continue;
        }
        if(stack.length!==1||stack[0]!==s.result||!r.done())fail("invalid function result");
        pop(s.result);emit(0x31,0xd2);jmp(exit);finished=true;break;
      }
      if(op===0x0c||op===0x0d){
        const depth=r.u();
        if(op===0x0d){pop(I32);test();jcc(0x85,destination(depth));}
        else jmp(destination(depth));continue;
      }
      if(op===0x00){jmp(trap);continue;}
      if([0x2d,0x2f,0x28,0x29,0x2b,0x3a,0x3b,0x36,0x37,0x39].includes(op)){
        const alignment=r.u(),offset=r.u(),store=op>=0x36,
          width=op===0x2d||op===0x3a?1:op===0x2f||op===0x3b?2:op===0x28||op===0x36?4:8,
          type=op===0x29||op===0x37?I64:width===8?F64:I32;
        if(alignment>Math.log2(width))fail("invalid physical alignment");
        if(store)pop(type,1);
        pop(I32);boundAddress(offset,width);
        const mem=memoryOperand(store?1:0,7,0,0);
        if(store)emit(...(width===8?[0x48]:width===2?[0x66]:[]),width===1?0x88:0x89,...mem);
        else{emit(...(width===8?[0x48]:width<=2?[0x0f]:[]),width===1?0xb6:width===2?0xb7:0x8b,...mem);push(type);}
        continue;
      }
      if(op===0x45){pop(I32);test();setcc(0x94);push(I32);continue;}
      if(op>=0x46&&op<=0x4f||op>=0x51&&op<=0x5a){
        const wide=op>=0x51,t=wide?I64:I32;pop(t,1);pop(t);
        emit(...(wide?[0x48]:[]),0x39,0xc8);setcc(compareCodes[op-(wide?0x51:0x46)]);push(I32);continue;
      }
      if([0x6a,0x6b,0x6c,0x71,0x72,0x7c,0x7d,0x7e].includes(op)){
        const wide=op>=0x7c,t=wide?I64:I32;pop(t,1);pop(t);
        emit(...(wide?[0x48]:[]),...([0x6c,0x7e].includes(op)?[0x0f,0xaf,0xc1]:
          [[0x6a,0x7c].includes(op)?0x01:[0x6b,0x7d].includes(op)?0x29:op===0x71?0x21:0x09,0xc8]));
        push(t);continue;
      }
      if(op===0xa7||op===0xac||op===0xad){
        pop(op===0xa7?I64:I32);
        emit(...(op===0xac?[0x48,0x63,0xc0]:[0x89,0xc0]));push(op===0xa7?I32:I64);continue;
      }
      if(op===0xb1){
        pop(F64);
        // Exact nonnegative binary64 field values are part of the
        // admitted representation; reject negative/overflowing words.
        emit(0x66,0x48,0x0f,0x6e,0xc0,0xf2,0x48,0x0f,0x2c,0xc0);
        constant(SAFE,64,1);emit(0x48,0x39,0xc8);jcc(0x87,trap);push(I64);continue;
      }
      if(op===0xb8||op===0xba){
        pop(op===0xb8?I32:I64);
        emit(0xf2,0x48,0x0f,0x2a,0xc0,0x66,0x48,0x0f,0x7e,0xc0);push(F64);continue;
      }
      fail("unsupported typed instruction "+op);
    }
    if(!finished||control.length)fail("unterminated function");
    mark(trap);emit(0x31,0xc0,0xba,1,0,0,0);mark(exit);
    const labels=new Map(actions.flatMap((e,i)=>e.kind==="label"?[[e.id,i]]:[]));
    for(let i=0;i<actions.length;i++){
      const e=actions[i];
      if(e.kind==="jump")e.successors=e.conditional?[labels.get(e.id),i+1]:[labels.get(e.id)];
    }
    const slots=locals.length+high,allocation=machineControlStorage(actions,slots,{
      volatile:[8,9,10,11],preserved:[3,12,13,14,15],optimize:registerAllocation
    }),{locations,liveOut,bit,saved,memorySlots,deadWrites}=allocation;
    traffic.logicalSlots+=slots;traffic.registerSlots+=allocation.registerSlots;
    traffic.spilledSlots+=allocation.spilledSlots;
    traffic.peakRegisters=Math.max(traffic.peakRegisters,allocation.usedRegisters);
    let outgoing=0;
    for(const e of actions)if(e.kind==="call"&&!registerABI[e.target]){
      const args=e.reads.map(i=>locations[i]),first=args[0]?.slot;
      if(first!==undefined&&args.every((loc,i)=>loc.slot===first+i))e.vector=first;
      else outgoing=Math.max(outgoing,args.length);
    }
    const saveBase=memorySlots,outBase=saveBase+saved.length;
    const frame=Math.ceil((8*(outBase+outgoing)+8)/16)*16-8;
    if(frame>2147483647)fail("machine frame overflow");
    frames.push(frame);
    bindLabel(starts[fi]);output(0x48,0x81,0xec,...imm(frame,4));
    saved.forEach((reg,i)=>physicalWrite(reg,saveBase+i));
    function fromLocation(reg,loc){
      if(!loc)fail("missing live location");
      if(loc.register!==undefined)move(reg,loc.register);else physicalRead(reg,loc.slot);
    }
    function load(reg,slot){fromLocation(reg,locations[slot]);}
    function transfer(pairs){
      traffic.parallelCycles+=machineParallelMoves(pairs,0,fromLocation);
    }
    function store(reg,slot){
      const loc=locations[slot];if(!loc)fail("missing written location");
      if(loc.register!==undefined)move(loc.register,reg);else physicalWrite(reg,loc.slot);
    }
    for(let i=0;i<actions.length;i++){
      const e=actions[i],next=actions[i+1];
      if(e.kind==="raw"){output(...e.bytes);continue;}
      if(e.kind==="label"){bindLabel(e.id);continue;}
      if(e.kind==="jump"){link(e.prefix,e.id);continue;}
      if(e.kind==="arguments"){
        const pairs=[];
        for(let j=0;j<s.args.length;j++){
          if(deadWrites[i]&bit(j)){traffic.elidedStores++;continue;}
          const loc=locations[j];
          if(registerABI[fi]){
            const src=argumentRegisters[j];
            // Spill destinations before touching any incoming register.
            if(loc.register===undefined)physicalWrite(src,loc.slot);
            else pairs.push({dst:loc.register,src:{register:src}});
          }else{
            const dst=loc.register??0,wide=s.args[j]===I64,
              prefix=(wide?8:0)|(dst>=8?4:0);
            output(...(prefix?[0x40|prefix]:[]),0x8b,...memoryOperand(dst,2,8*j));
            if(loc.register===undefined)physicalWrite(dst,loc.slot);
          }
        }
        transfer(pairs);continue;
      }
      if(e.kind==="read"){load(e.reg,e.slot);continue;}
      if(e.kind==="write"){
        if(registerAllocation&&next?.kind==="read"&&next.slot===e.slot){
          // The producer register still holds exactly the written value.
          // No intervening branch or effect can observe the virtual slot.
          if(liveOut[i+1]&bit(e.slot))store(e.reg,e.slot);else traffic.elidedStores++;
          move(next.reg,e.reg);traffic.forwardedReads++;i++;continue;
        }
        if(deadWrites[i]&bit(e.slot)){traffic.elidedStores++;continue;}
        store(e.reg,e.slot);continue;
      }
      if(e.kind==="call"){
        if(registerABI[e.target]){
          transfer(e.reads.map((slot,j)=>({dst:argumentRegisters[j],src:locations[slot]})));
          traffic.registerCalls++;
        }else{
          // A contiguous resident vector needs no copies. Otherwise use
          // a separate outgoing area so copying cannot clobber an arg.
          if(e.vector===undefined)for(let j=0;j<e.reads.length;j++){
            load(0,e.reads[j]);physicalWrite(0,outBase+j);traffic.argumentCopies++;
          }
          physicalLea(2,e.vector??outBase);traffic.vectorCalls++;
        }
        link([0xe8],starts[e.target]);continue;
      }
      fail("unknown machine storage action");
    }
    saved.forEach((reg,i)=>physicalRead(reg,saveBase+i));
    output(0x48,0x81,0xc4,...imm(frame,4),0xc3);
  }
  const bytes=a.finish(),stack=[];
  for(let i=0;i<functions.length;i++)stack.push(frames[i]+8+Math.max(0,...[...calls[i]].map(n=>stack[n])));
  return {bytes,entrypoints:Object.fromEntries(entrypoints.map(e=>[e.name,a.offset(starts[e.index])])),
    abi:"sysv-amd64-record-vector-v1",machine:{functions:functions.length,frameBytes:Math.max(0,...frames),
      stackBytes:Math.max(0,...entrypoints.map(e=>stack[e.index])),checkedAccesses,branches,
      registerAllocation,...traffic}};
}

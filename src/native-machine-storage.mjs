// The storage graph owns the physical locations of immutable computation
// values. Register assignment, eviction, reload and the lifetime of a RAM
// slot follow the same ordered uses of the selected operation graph.
// The target supplies actual load/store/rematerialization encodings.
import {MachineLoweringUnsupported} from "./native-machine-domain.mjs";

export function machineStorage(order,result,{registers,arguments:argumentRegisters,wordBytes,stackAlignment,
  stackCapacity=0,store,load,constant,preserveRegisters=[]}){
  const preserved=new Set(preserveRegisters);
  const positions=new Map(order.map((n,i)=>[n,i])),future=new Map(order.map(n=>[n,[]]));
  for(const n of order)for(const a of n.inputs)future.get(a).push(positions.get(n));
  future.get(result).push(order.length);
  const cursor=new Map(order.map(n=>[n,0])),resident=new Map(),occupants=new Map(),slots=new Map(),freeSlots=[];
  let highWater=0,peakRegisters=0,peakSlots=0,stackReads=0,stackWrites=0,rematerializations=0;
  const unsupported=reason=>{throw new MachineLoweringUnsupported(reason);};
  function place(n,r){
    if(occupants.has(r)||resident.has(n))throw new Error("Conflicting machine storage location");
    occupants.set(r,n);resident.set(n,r);peakRegisters=Math.max(peakRegisters,occupants.size);
  }
  function releaseRegister(n){
    if(resident.has(n)){occupants.delete(resident.get(n));resident.delete(n);}
  }
  function release(n){
    releaseRegister(n);
    if(slots.has(n)){freeSlots.push(slots.get(n));slots.delete(n);}
  }
  for(const n of order)if(n.op==="var"){
    const r=argumentRegisters.get(n.name);
    if(!registers.includes(r))throw new Error("Unknown machine argument register");
    place(n,r);
  }
  const aligned=n=>Math.ceil(n/stackAlignment)*stackAlignment;
  function slot(n){
    if(slots.has(n))return slots.get(n);
    let offset;
    if(freeSlots.length)offset=freeSlots.pop();
    else{
      offset=highWater;
      if(aligned(highWater+wordBytes)>stackCapacity)unsupported("Machine stack storage exceeds encodable frame capacity");
      highWater+=wordBytes;
    }
    slots.set(n,offset);peakSlots=Math.max(peakSlots,slots.size);return offset;
  }
  function acquire(pinned){
    const free=registers.find(r=>!preserved.has(r)&&!occupants.has(r));
    if(free!==undefined)return free;
    if(!stackCapacity)unsupported("Machine register pressure exceeds the current stack-free ABI");
    // Prefer inexpensive rematerialization and values with an existing
    // RAM copy. Otherwise use farthest next use; ties are deterministic.
    let victim,score;
    for(const [r,n] of occupants){
      if(pinned.has(n)||preserved.has(r))continue;
      const next=future.get(n)[cursor.get(n)]??Infinity,
        candidate=[n.op==="literal"||slots.has(n)?1:0,next,-r];
      if(!score||candidate[0]>score[0]||candidate[0]===score[0]&&
        (candidate[1]>score[1]||candidate[1]===score[1]&&candidate[2]>score[2])){
        victim=n;score=candidate;
      }
    }
    if(!victim)unsupported("Machine operation needs more simultaneous operands than physical registers");
    const r=resident.get(victim);
    if(victim.op!=="literal"&&!slots.has(victim)){
      store(r,slot(victim));stackWrites++;
    }
    releaseRegister(victim);return r;
  }
  function ensure(n,pinned){
    if(resident.has(n))return resident.get(n);
    const r=acquire(pinned);
    if(n.op==="literal"){
      constant(r,n.value);rematerializations++;
    }else if(slots.has(n)){
      load(r,slots.get(n));stackReads++;
    }else throw new Error("Machine value has no physical storage");
    place(n,r);return r;
  }
  function operands(n){
    const counts=new Map(),pinned=new Set(n.inputs);
    for(const a of n.inputs)counts.set(a,(counts.get(a)??0)+1);
    for(const a of pinned)ensure(a,pinned);
    const dies=a=>!preserved.has(resident.get(a))&&future.get(a).length-cursor.get(a)===counts.get(a);
    return {register:a=>resident.get(a),dies,
      available:r=>!preserved.has(r)&&(!occupants.has(r)||counts.has(occupants.get(r))&&dies(occupants.get(r))),
      acquire:()=>acquire(pinned),
      finish(dst){
        for(const [a,count] of counts){
          cursor.set(a,cursor.get(a)+count);
          if(cursor.get(a)===future.get(a).length)release(a);
        }
        // A store has no SSA result, and an unused volatile load must
        // execute without retaining a dead register location.
        if(future.get(n).length){
          if(dst===undefined)throw new Error("Live machine value has no destination");
          place(n,dst);
        }
      }};
  }
  return Object.freeze({operands,
    literal(n){const r=acquire(new Set());constant(r,n.value);place(n,r);},
    result(){return ensure(result,new Set([result]));},
    describe(){return {peakRegisters,stackBytes:aligned(highWater),peakSlots,stackReads,stackWrites,rematerializations};}});
}


// Mutable control-flow slots have a different lifetime model from the
// immutable ordered DAG above. Both are allocated by actual future uses;
// this solver computes the least live-variable fixed point of the CFG.
// Every action supplies its explicit reads, writes and successor edges.
export function machineControlStorage(actions,slotCount,{volatile=[],preserved=[],optimize=true}={}){
  if(!Number.isSafeInteger(slotCount)||slotCount<0)throw Error("Invalid machine slot count");
  const n=actions.length,bit=i=>1n<<BigInt(i);
  const mask=xs=>{
    let m=0n;
    for(const i of xs??[]){
      if(!Number.isSafeInteger(i)||i<0||i>=slotCount)throw Error("Invalid control-flow storage slot");
      m|=bit(i);
    }
    return m;
  };
  const reads=actions.map(a=>mask(a.reads)),writes=actions.map(a=>mask(a.writes));
  const successors=actions.map((a,i)=>a.successors??(i+1<n?[i+1]:[]));
  const predecessors=Array.from({length:n},()=>[]);
  for(let i=0;i<n;i++)for(const j of successors[i]){
    if(!Number.isSafeInteger(j)||j<0||j>=n)throw Error("Invalid machine control-flow edge");
    predecessors[j].push(i);
  }
  const liveIn=Array(n).fill(0n),liveOut=Array(n).fill(0n),
    pending=Array.from({length:n},(_,i)=>i),queued=new Uint8Array(n).fill(1);
  while(pending.length){
    const i=pending.pop();queued[i]=0;
    let out=0n;for(const j of successors[i])out|=liveIn[j];
    const input=reads[i]|(out&~writes[i]);liveOut[i]=out;
    if(input===liveIn[i])continue;
    liveIn[i]=input;
    for(const j of predecessors[i])if(!queued[j]){queued[j]=1;pending.push(j);}
  }
  const locations=new Array(slotCount),conflicts=Array(slotCount).fill(0n),
    score=Array(slotCount).fill(0),used=Array(slotCount).fill(false);
  let acrossCalls=0n;
  function each(m,f){
    // Extract the lowest set bit, so sparse graphs do not repeatedly
    // scan the entire virtual slot universe.
    while(m){const b=m&-m,i=b.toString(2).length-1;f(i,b);m-=b;}
  }
  for(let i=0;i<n;i++){
    const weight=actions[i].weight??1;
    if(actions[i].call)acrossCalls|=liveOut[i];
    each(reads[i],j=>{used[j]=true;score[j]+=weight;});
    // A dead assignment is omitted by the emitter. Otherwise it must
    // not overwrite any other value that survives the assignment.
    each(writes[i]&liveOut[i],(j,b)=>{
      used[j]=true;score[j]+=weight;
      const others=liveOut[i]&~b;conflicts[j]|=others;
      each(others,k=>{conflicts[k]|=b;});
    });
  }
  // Entry live-ins are unusual for zero-initialized slot programs, but
  // treating them as simultaneous keeps this allocator reusable.
  if(n)each(liveIn[0],(j,b)=>{
    used[j]=true;conflicts[j]|=liveIn[0]&~b;
  });
  const order=Array.from({length:slotCount},(_,i)=>i).filter(i=>used[i])
    .sort((a,b)=>score[b]-score[a]||a-b);
  if(!optimize)return {locations:Array.from({length:slotCount},(_,slot)=>({slot})),
    liveIn,liveOut,bit,saved:[],memorySlots:slotCount,registerSlots:0,
    spilledSlots:slotCount,usedRegisters:0,deadWrites:Array(n).fill(0n)};
  const occupied=new Map(),saved=new Set(),memory=[];
  let registerSlots=0,spilledSlots=0;
  for(const i of order){
    const b=bit(i),crosses=Boolean(acrossCalls&b);
    if(optimize){
      const candidates=crosses?preserved:[...volatile,...preserved];
      const reg=candidates.find(r=>!(conflicts[i]&(occupied.get(r)??0n))&&
        (!preserved.includes(r)||saved.has(r)||score[i]>2));
      if(reg!==undefined){
        locations[i]={register:reg};occupied.set(reg,(occupied.get(reg)??0n)|b);
        if(preserved.includes(reg))saved.add(reg);
        registerSlots++;continue;
      }
    }
    let slot=optimize?memory.findIndex(m=>!(m&conflicts[i])):-1;
    if(slot<0){slot=memory.length;memory.push(0n);}
    memory[slot]|=b;locations[i]={slot};spilledSlots++;
  }
  // Check the actual simultaneous live sets, independently of the
  // interference edges used to choose the coloring. Both branch joins
  // and loop fixed points must have one distinct physical location per
  // live value; values crossing calls cannot inhabit volatile registers.
  for(const m of new Set([...liveIn,...liveOut])){
    const occupied=new Set();
    each(m,i=>{
      const loc=locations[i];
      if(!loc)throw Error("Live machine value has no location");
      const key=loc.register!==undefined?"r"+loc.register:"s"+loc.slot;
      if(occupied.has(key))throw Error("Interfering machine slots share storage");
      occupied.add(key);
    });
  }
  each(acrossCalls,i=>{
    if(volatile.includes(locations[i]?.register))throw Error("Live value in call-clobbered register");
  });
  return {locations,liveIn,liveOut,bit,saved:[...saved].sort((a,b)=>a-b),
    memorySlots:memory.length,registerSlots,spilledSlots,usedRegisters:occupied.size,
    deadWrites:writes.map((m,i)=>m&~liveOut[i])};
}


// Resolve simultaneous register assignments without destroying a live
// source. Memory sources are immutable during this transfer; a reserved
// scratch register breaks cycles in the register permutation.
// Variable-size immutable value lifetimes in a caller-owned packed arena.
// All initial inputs coexist. A destination is allocated before its
// last-use operands are released, so a transition cannot alias a source.
// Physical extent reuse is independent of the mathematical value type.
export function machineValueArena(values,result,{prefix=0,reuse=true}={}){
  const results=[...new Set(Array.isArray(result)?result:[result])];
  if(!Array.isArray(values)||!Number.isSafeInteger(prefix)||prefix<0||
    results.some(i=>!Number.isSafeInteger(i)||i<0||i>=values.length))throw Error("Invalid machine value arena");
  const uses=values.map(()=>0),offsets=new Array(values.length),free=[],active=new Set();
  let end=prefix,highWater=prefix,live=prefix,peak=prefix,reused=0;
  for(const [i,v] of values.entries()){
    if(!Number.isSafeInteger(v.words)||v.words<1||!Array.isArray(v.inputs)||
      v.inputs.some(j=>!Number.isSafeInteger(j)||j<0||j>=i)||v.initial&&v.inputs.length)
      throw Error("Invalid machine value lifetime");
    for(const j of v.inputs)uses[j]++;
  }
  for(const i of results)uses[i]++;
  function allocate(i){
    const n=values[i].words;
    let best=-1;
    if(reuse)for(let j=0;j<free.length;j++)if(free[j].words>=n&&
      (best<0||free[j].words<free[best].words||free[j].words===free[best].words&&free[j].offset<free[best].offset))best=j;
    let offset;
    if(best>=0){
      const gap=free[best];offset=gap.offset;gap.offset+=n;gap.words-=n;reused+=n;
      if(!gap.words)free.splice(best,1);
    }else{
      offset=end;end+=n;
      if(!Number.isSafeInteger(end))throw Error("Machine arena extent overflow");
      reused+=Math.max(0,Math.min(n,highWater-offset));
      highWater=Math.max(highWater,end);
    }
    offsets[i]=offset;active.add(i);live+=n;peak=Math.max(peak,live);
  }
  function release(i){
    if(!active.delete(i))throw Error("Invalid machine value release");
    live-=values[i].words;
    if(!reuse)return;
    const gap={offset:offsets[i],words:values[i].words};
    let j=0;while(j<free.length&&free[j].offset<gap.offset)j++;
    free.splice(j,0,gap);
    if(j&&free[j-1].offset+free[j-1].words===gap.offset){
      free[j-1].words+=gap.words;free.splice(j,1);j--;
    }
    if(j+1<free.length&&free[j].offset+free[j].words===free[j+1].offset){
      free[j].words+=free[j+1].words;free.splice(j+1,1);
    }
    const tail=free.at(-1);
    if(tail&&tail.offset+tail.words===end){end=tail.offset;free.pop();}
  }
  // Initial values are all resident before the first execution step.
  for(let i=0;i<values.length;i++)if(values[i].initial)allocate(i);
  for(let i=0;i<values.length;i++)if(values[i].initial&&!uses[i])release(i);
  for(let i=0;i<values.length;i++)if(!values[i].initial){
    if(values[i].inputs.some(j=>!active.has(j)))throw Error("Machine operand lifetime ended prematurely");
    allocate(i);
    for(const j of values[i].inputs)if(!--uses[j])release(j);
    if(!uses[i])release(i);
  }
  return Object.freeze({offsets:Object.freeze(offsets),words:highWater,peakLiveWords:peak,reusedWords:reused});
}

export function machineParallelMoves(assignments,scratch,move){
  if(new Set(assignments.map(a=>a.dst)).size!==assignments.length||
    assignments.some(a=>a.dst===scratch||a.src.register===scratch))
    throw Error("Invalid parallel register transfer");
  const pending=assignments.filter(a=>a.dst!==a.src.register).map(a=>({...a}));
  let cycles=0;
  while(pending.length){
    const sources=new Set(pending.map(a=>a.src.register));
    const i=pending.findIndex(a=>!sources.has(a.dst));
    if(i>=0){
      const [a]=pending.splice(i,1);move(a.dst,a.src);continue;
    }
    const r=pending[0].dst;move(scratch,{register:r});cycles++;
    for(const a of pending)if(a.src.register===r)a.src={register:scratch};
  }
  return cycles;
}

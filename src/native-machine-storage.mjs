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

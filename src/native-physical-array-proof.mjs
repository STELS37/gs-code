// A functional symbolic word array, without expansion into individual cells.
// Each initial Select is an atom of the same arbitrary input memory. A
// potentially aliasing store contributes a read-over-write conditional;
// congruent branches and proved disjointness remove it. Treating distinct
// atoms as independent is conservative (may miss a proof, never add one).
import {addressBounds,addressKey,addressRelation,physicalAddressCell,physicalValueKey,createPhysicalAddressResolver} from "./native-physical-address.mjs";
import {physicalMemory} from "./native-physical.mjs";
import {hashObject} from "./snapshot.mjs";
const variable=name=>({op:"var",name});
const fail=message=>{throw new Error("GS indexed physical: "+message);};
export function createIndexedPhysicalProofState(model){
  const memory=physicalMemory(model),limits=model.parameterLimits,trace=[],writes=[],atoms=new Map(),keys=new WeakMap();
  const provedAddresses=new Map(model.steps.filter(s=>s.op!=="let").map(s=>[addressKey(s.address),s.address]));
  let loads=0,stores=0;
  function key(value){
    if(!value||typeof value!=="object")fail("missing symbolic word");
    if(!keys.has(value))keys.set(value,physicalValueKey(value));
    return keys.get(value);
  }
  function atom(definition){
    const id="physical_"+hashObject(definition);
    if(!atoms.has(id))atoms.set(id,variable(id));
    return atoms.get(id);
  }
  function select(address,scratch){
    // Unlike external RAM, scratch has no initial symbolic word. Walk
    // the same write history once for value provenance and initialization.
    let result=scratch?undefined:atom(["initial",addressKey(address)]);
    for(const w of writes){
      const relation=addressRelation(address,w.address,limits);
      if(relation==="same")result=w.value;
      else if(relation==="may-alias"&&result!==undefined){
        const yes=key(w.value),no=key(result);
        if(yes!==no)result=atom(["read-over-write",[addressKey(address),addressKey(w.address)].sort(),yes,no]);
      }
    }
    if(result===undefined)fail("scratch read before definite initialization");
    return result;
  }
  function access(op,address,value){
    // A candidate plan cannot supply invented bounds or cell ownership.
    // Recover the canonical source descriptor before reasoning about it.
    const key=addressKey(address);
    if(!provedAddresses.has(key))fail("address has no proved source provenance");
    address=provedAddresses.get(key);
    const cell=physicalAddressCell(model,address),mode=op==="load"?"r":"w";
    if(typeof address==="number")memory.access(address,4,mode);
    else{
      const [lo,hi]=addressBounds(address);
      if(cell.kind==="device")fail("dynamic device access has no register identity");
      memory.range(lo,hi-lo+4,mode,4);
    }
    if(op==="store"&&memory.regions.find(r=>r.name===cell.region).permissions.includes("x"))fail("self-modifying physical access");
    if(op==="load")loads++;else stores++;
    if(cell.mode==="observable"){
      if(op==="load")value=variable("io"+trace.length);
      trace.push({op,address,value});return value;
    }
    if(op==="load")return select(address,cell.mode==="scratch");
    // A final Store(Store(M,a,x),a,y) is Store(M,a,y). Intermediate
    // writes to other addresses remain, even if they may alias a. Their
    // computed values already capture reads at their original positions.
    for(let i=writes.length-1;i>=0;i--)if(addressRelation(writes[i].address,address,limits)==="same")writes.splice(i,1);
    const entry={address,value};writes.push(entry);
    // Canonicalize commuting adjacent stores when independence is proved.
    for(let i=writes.length-1;i>0;i--){
      if(addressKey(writes[i-1].address)<=addressKey(entry.address)||
         addressRelation(writes[i-1].address,entry.address,limits)!=="disjoint")break;
      writes[i]=writes[i-1];writes[i-1]=entry;
    }
  }
  return {load:address=>access("load",address),store:(address,value)=>access("store",address,value),
    symbolicAddress:createPhysicalAddressResolver(model),
    snapshot:()=>({state:new Map(),writes:writes.filter(w=>physicalAddressCell(model,w.address).mode==="exclusive"),trace:trace.slice(),loads,stores,symbolicAtoms:atoms.size})};
}
export function verifyIndexedPhysicalObservation(model,expected,actual){
  const mismatch=reason=>{throw new Error("GS physical refinement differs: "+reason);};
  if(!Array.isArray(actual.writes)||actual.writes.length!==expected.writes.length||
      actual.writes.some((w,i)=>addressKey(w.address)!==addressKey(expected.writes[i].address)))mismatch("final symbolic array writes");
  if(actual.trace.length!==expected.trace.length||actual.trace.some((e,i)=>e.op!==expected.trace[i].op||addressKey(e.address)!==addressKey(expected.trace[i].address)))mismatch("ordered observable trace");
  const pairs=[[expected.result,actual.result,"return word"]];
  expected.writes.forEach((w,i)=>pairs.push([w.value,actual.writes[i].value,"final array write "+i]));
  expected.trace.forEach((e,i)=>pairs.push([e.value,actual.trace[i].value,"observable word "+i]));
  for(const [a,b,label] of pairs)if(physicalValueKey(a)!==physicalValueKey(b))mismatch(label);
  return {status:"verified",proof:"bounded-affine-address-and-symbolic-array-refinement-v1",semanticHash:model.semanticHash,memoryHash:model.memoryHash,
    parameterLimits:model.parameterLimits,exclusiveWords:model.cells.filter(c=>c.mode==="exclusive").reduce((n,c)=>n+(c.count??1),0),
    symbolicWrites:expected.writes.length,symbolicAtoms:Math.max(expected.symbolicAtoms,actual.symbolicAtoms),
    observableEffects:expected.trace.length,sourceLoads:expected.loads,sourceStores:expected.stores,loads:actual.loads,stores:actual.stores,
    observations:pairs.length,...(model.allocation?{allocation:model.allocation.evidence}:{} )};
}

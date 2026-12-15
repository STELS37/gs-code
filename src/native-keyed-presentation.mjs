// Canonical keyed membership projection. Occurrence identity is the
// template identity plus the exact integer key, never an array offset.
const fail=m=>{throw new Error("GS keyed presentation "+m);};
export const validNativeKey=k=>typeof k==="string"&&/^(0|-?[1-9][0-9]*)$/.test(k);
export const nativeOccurrenceId=(id,key)=>id+":"+key;
export function nativeItemValue(binding){
  if(typeof binding!=="string"||!binding.startsWith("item."))return undefined;
  const key=binding.slice(5);
  if(!validNativeKey(key))fail("invalid item binding");
  return key;
}
export function nativeCollectionKeys(values){
  if(!Array.isArray(values))fail("expected exact integer sequence");
  for(const key of values)if(!validNativeKey(key))fail("expected exact integer sequence");
  return [...new Set(values)];
}
// The template's spatial plan retains its original local anchor names.
// Only occurrence IDs and the lexical item binding are specialized.
export function materializeNativeOccurrence(template,key){
  if(!validNativeKey(key))fail("invalid key");
  const binding=b=>b==="item.key"?"item."+key:b;
  const component=c=>c&&Object.hasOwn(c,"binding")?{binding:binding(c.binding)}:c;
  function walk(spec){
    const node={...spec,id:nativeOccurrenceId(spec.id,key),templateId:spec.id};
    for(const field of ["binding","when"])if(Object.hasOwn(spec,field))node[field]=binding(spec[field]);
    if(spec.bound)node.bound=Object.fromEntries(Object.entries(spec.bound).map(([k,b])=>[k,binding(b)]));
    for(const field of ["coordinates","transform","gradient"])if(spec[field])
      node[field]=Object.fromEntries(Object.entries(spec[field]).map(([k,c])=>[k,component(c)]));
    if(spec.opacity!==undefined)node.opacity=component(spec.opacity);
    if(spec.children)node.children=spec.children.map(walk);
    return node;
  }
  return {key,children:template.children.map(walk)};
}
export function nativeRepeatNodes(presentation){
  const repeats=new Map();
  function walk(node){
    if(node.kind==="repeat")repeats.set(node.id,node);
    else if(node.kind!=="scene")for(const child of node.children??[])walk(child);
  }
  for(const node of presentation.children)walk(node);
  return repeats;
}
// Minimal retained-order moves: a longest increasing subsequence of
// old positions need not move. New entries and the other retained
// entries are placed right-to-left using the next key as an anchor.
function retainedOrder(old,next){
  const positions=new Map(old.map((key,i)=>[key,i])),ends=[],endIndices=[],prev=new Int32Array(next.length).fill(-1);
  for(let i=0;i<next.length;i++){
    const position=positions.get(next[i]);
    if(position===undefined)continue;
    let lo=0,hi=ends.length;
    while(lo<hi){const mid=Math.floor((lo+hi)/2);if(ends[mid]<position)lo=mid+1;else hi=mid;}
    if(lo)prev[i]=endIndices[lo-1];
    ends[lo]=position;endIndices[lo]=i;
  }
  const keep=new Set();
  for(let i=endIndices.at(-1);i!==undefined&&i>=0;i=prev[i])keep.add(next[i]);
  return keep;
}
export function planNativeKeyedChange(previous,input){
  const keys=nativeCollectionKeys(input),oldSet=new Set(previous),nextSet=new Set(keys);
  const removed=previous.filter(k=>!nextSet.has(k)),added=keys.filter(k=>!oldSet.has(k));
  const keep=retainedOrder(previous,keys),placements=[];
  for(let i=keys.length-1;i>=0;i--)if(!keep.has(keys[i]))
    placements.push({key:keys[i],before:keys[i+1]??null,kind:oldSet.has(keys[i])?"move":"insert"});
  return {keys,removed,added,placements,moved:placements.length-added.length,retained:keys.length-added.length};
}
export function createNativeKeyedProjection(template){
  let keys=[],instances=new Map();
  return Object.freeze({
    reconcile(values){
      const change=planNativeKeyedChange(keys,values);
      for(const key of change.removed)instances.delete(key);
      for(const key of change.added)instances.set(key,materializeNativeOccurrence(template,key));
      keys=change.keys;
      return change;
    },
    keys:()=>[...keys],
    get:key=>instances.get(key),
    instances:()=>keys.map(k=>instances.get(k))
  });
}
export function nativeBoundArguments(spec,args,read){
  if(!args||typeof args!=="object"||Array.isArray(args))fail("expected action arguments");
  const bound=Object.entries(spec.bound??{});
  for(const [name] of bound)if(Object.hasOwn(args,name))fail("bound action parameter "+name+" cannot be overridden");
  return {...args,...Object.fromEntries(bound.map(([name,b])=>[name,read(b)]))};
}

// One portable description of the specialized bound slots for native
// renderers. Composition formulas and literal geometry remain shared.
export function nativeOccurrenceSlots(instance,read){
  const slots=[];
  function walk(node){
    const link=(slot,binding)=>slots.push({id:node.id,slot,value:read(binding)});
    if(node.when!==undefined)link("visible",node.when);
    if(node.kind==="value")link("value",node.binding);
    for(const field of ["coordinates","transform","gradient"])
      for(const [key,c] of Object.entries(node[field]??{}))if(c&&Object.hasOwn(c,"binding"))link(key,c.binding);
    if(node.opacity?.binding!==undefined)link("opacity",node.opacity.binding);
    for(const child of node.children??[])walk(child);
  }
  for(const child of instance.children)walk(child);
  return slots;
}

export function nativePresentationDemandPlan(contract){
  const remote=new Map([...nativeRepeatNodes(contract.presentation)].filter(([,node])=>node.viewport));
  const needed=new Set(),fields={state:new Map(),view:new Map()};
  for(const {binding,targets} of contract.presentation.bindings)
    if(targets.some(t=>t.slot!=="items"||!remote.has(t.id)))needed.add(binding);
  for(const [scope,definitions] of [["state",contract.fields],["view",contract.views]])
    for(const {name,type} of definitions)if(needed.has(scope+"."+name))fields[scope].set(name,type);
  return {remote,needed,fields};
}

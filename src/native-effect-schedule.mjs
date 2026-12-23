// Ordered resource effects are shared by physical invocations and state
// transactions. Only exact resource identities enter this kernel; a caller
// with uncertain aliasing must conservatively supply a common identity.
import {hashObject} from "./snapshot.mjs";
const fail=reason=>{throw new Error("GS effect schedule: "+reason);};
function normalize(effects){
  if(!Array.isArray(effects))fail("expected effect sequence");
  return Array.from(effects,e=>{
    if(!e||!Array.isArray(e.reads)||!Array.isArray(e.writes))fail("invalid resource effects");
    const keys=xs=>[...new Set(Array.from(xs,x=>{
      if(typeof x!=="string"||!x.length)fail("invalid resource identity");
      return x;
    }))].sort();
    return {reads:keys(e.reads),writes:keys(e.writes)};
  });
}
// Authority and ordering consume the same exact compiler-derived resources.
export class NativeEffectAuthorityError extends Error {
  constructor(){super("Operation or observation is outside the supplied authority");this.code="access-denied";}
}
export function compileEffectAuthority(resources,actions,grant){
  if(!grant||typeof grant!=="object"||Array.isArray(grant)||
    Object.keys(grant).some(k=>!["read","write","operations"].includes(k)))fail("invalid authority grant");
  if(!Array.isArray(resources)||Array.from(resources).some(k=>typeof k!=="string"||!k)||
    !Array.isArray(actions))fail("invalid authority resources");
  const universe=new Set(resources);
  if(universe.size!==resources.length)fail("duplicate authority resource");
  const names=new Set(Array.from(actions,a=>a?.name));
  if(names.size!==actions.length||[...names].some(k=>typeof k!=="string"||!k))fail("invalid authority actions");
  function select(value,domain,label){
    if(value==="*")return new Set(domain);
    if(!Array.isArray(value)||Array.from(value).some(k=>!domain.has(k)))fail("invalid "+label+" authority");
    return new Set(value);
  }
  const choice=(name,fallback)=>Object.hasOwn(grant,name)?grant[name]:fallback;
  const reads=select(choice("read",[]),universe,"read"),writes=select(choice("write",[]),universe,"write");
  const requested=select(choice("operations","*"),names,"operation"),allowed=new Set();
  const effects=normalize(actions.map(a=>a.effects));
  for(let i=0;i<actions.length;i++){
    const {reads:r,writes:w}=effects[i];
    if([...r,...w].some(k=>!universe.has(k)))fail("unknown action resource");
    if(requested.has(actions[i].name)&&r.every(k=>reads.has(k))&&w.every(k=>writes.has(k)))allowed.add(actions[i].name);
  }
  const descriptor=Object.freeze({read:Object.freeze([...universe].filter(k=>reads.has(k))),
    write:Object.freeze([...universe].filter(k=>writes.has(k))),operations:Object.freeze([...allowed]),
    fullRead:reads.size===universe.size});
  return Object.freeze({descriptor,canRead:key=>reads.has(key),
    admit(operations){if(!Array.isArray(operations)||Array.from(operations).some(name=>!allowed.has(name)))throw new NativeEffectAuthorityError();}});
}

export function verifyEffectWaves(input,waves){
  const effects=normalize(input),assigned=Array(effects.length).fill(-1);
  if(!Array.isArray(waves))fail("invalid waves");
  for(let w=0;w<waves.length;w++){
    const wave=waves[w];
    if(!Array.isArray(wave)||!wave.length)fail("empty execution wave");
    for(const id of wave){
      if(!Number.isSafeInteger(id)||id<1||id>effects.length||assigned[id-1]!==-1)fail("invocation coverage");
      assigned[id-1]=w;
    }
  }
  if(assigned.some(w=>w<0))fail("invocation coverage");
  // Check the claimed order independently by inspecting each resource's
  // preceding frontier. A read/read pair has no ordering obligation.
  const frontier=new Map();let checks=0;
  effects.forEach((e,i)=>{
    const w=assigned[i];
    for(const key of e.reads){
      const old=frontier.get(key);if(old){checks++;if(old.write>=w)fail("read follows unordered write to "+key);}
    }
    for(const key of e.writes){
      const old=frontier.get(key);if(old){checks++;if(Math.max(old.write,old.read)>=w)fail("write follows unordered access to "+key);}
    }
    for(const key of e.reads){
      const old=frontier.get(key)??{write:-1,read:-1};old.read=Math.max(old.read,w);frontier.set(key,old);
    }
    for(const key of e.writes){
      const old=frontier.get(key)??{write:-1,read:-1};old.write=Math.max(old.write,w);frontier.set(key,old);
    }
  });
  return {status:"verified",proof:"ordered-resource-hazards-v1",invocations:effects.length,resources:frontier.size,
    frontierChecks:checks,dependencyDepth:waves.length,maxWidth:waves.reduce((n,w)=>Math.max(n,w.length),0),
    scheduleHash:hashObject({effects,waves})};
}
export function planEffectWaves(input){
  const effects=normalize(input),lastWriter=new Map(),lastReader=new Map(),waves=[];
  effects.forEach((e,i)=>{
    let w=0;
    for(const key of e.reads)w=Math.max(w,(lastWriter.get(key)??-1)+1);
    for(const key of e.writes)w=Math.max(w,(lastWriter.get(key)??-1)+1,(lastReader.get(key)??-1)+1);
    for(const key of e.reads)lastReader.set(key,Math.max(lastReader.get(key)??-1,w));
    for(const key of e.writes)lastWriter.set(key,w);
    (waves[w]??=[]).push(i+1);
  });
  return {waves,evidence:verifyEffectWaves(effects,waves)};
}

// Connected components of the conflict graph can execute without a
// barrier between successive calls. Read-only resources do not connect
// invocations; a resource with any writer connects all its users.
export function verifyEffectComponents(input,components){
  const effects=normalize(input),owner=Array(effects.length).fill(-1);
  if(!Array.isArray(components))fail("invalid components");
  for(let g=0;g<components.length;g++){
    const c=components[g];
    if(!Array.isArray(c)||!c.length)fail("empty component");
    let previous=0;
    for(const id of c){
      if(!Number.isSafeInteger(id)||id<=previous||id>effects.length||owner[id-1]!==-1)fail("component coverage or order");
      owner[id-1]=g;previous=id;
    }
  }
  if(owner.some(g=>g<0))fail("component coverage");
  const written=new Set(effects.flatMap(e=>e.writes)),resourceOwner=new Map();
  effects.forEach((e,i)=>{
    for(const key of [...e.reads,...e.writes])if(written.has(key)){
      if(resourceOwner.has(key)&&resourceOwner.get(key)!==owner[i])fail("conflicting components share "+key);
      resourceOwner.set(key,owner[i]);
    }
  });
  return {status:"verified",proof:"disjoint-conflict-components-v1",components:components.length,
    largestComponent:components.reduce((n,c)=>Math.max(n,c.length),0),resources:resourceOwner.size,
    componentHash:hashObject({effects,components})};
}
export function planEffectComponents(input){
  const effects=normalize(input),parent=effects.map((_,i)=>i),size=effects.map(()=>1),representative=new Map();
  const written=new Set(effects.flatMap(e=>e.writes));
  function root(x){while(parent[x]!==x){parent[x]=parent[parent[x]];x=parent[x];}return x;}
  function union(a,b){
    a=root(a);b=root(b);if(a===b)return;
    if(size[a]<size[b])[a,b]=[b,a];parent[b]=a;size[a]+=size[b];
  }
  effects.forEach((e,i)=>{
    for(const key of [...e.reads,...e.writes])if(written.has(key)){
      if(representative.has(key))union(i,representative.get(key));
      else representative.set(key,i);
    }
  });
  const groups=new Map();
  effects.forEach((_,i)=>{const r=root(i);if(!groups.has(r))groups.set(r,[]);groups.get(r).push(i+1);});
  const components=[...groups.values()];
  return {components,componentEvidence:verifyEffectComponents(effects,components)};
}

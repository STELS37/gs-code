import { parseNativePhysicalSource, validateNativeExpression } from './native-language.mjs';
import { isNativeArithmeticRegion } from './native-polynomial.mjs';
import { mps2An385, machineMemoryAuthorityHash, machineMemoryAuthorityCovers } from './native-machine-verify.mjs';
import { NativeEffectAuthorityError } from './native-state.mjs';
import { hashObject } from './snapshot.mjs';
import { planStorageLifetimes, verifyStorageLifetimes } from './native-storage-lifetime.mjs';
import { machinePolynomial, polynomialIdentity } from './native-machine-domain.mjs';

// Physical word/effect graph: reuse the typed native expression interner,
// canonicalize physical aliases and SSA bindings before deriving identity.
export const physicalSchema="gs-code/native-physical-v1";
export const indexedPhysicalSchema="gs-code/native-physical-v2";
export const allocatedPhysicalSchema="gs-code/native-physical-v3";
const models=new WeakMap(),word=machineWord(32);
const fail=reason=>{throw new Error("GS physical: "+reason);};
const identifier=x=>typeof x==="string"&&/^[A-Za-z_][A-Za-z_0-9]*$/.test(x);
const shape=(x,keys,optional=[])=>{if(!x||typeof x!=="object"||Array.isArray(x)||keys.some(k=>!Object.hasOwn(x,k))||Object.keys(x).some(k=>!keys.includes(k)&&!optional.includes(k)))fail("invalid physical declaration");};
const array=x=>{if(!Array.isArray(x))fail("expected physical array");return x;};
const variable=name=>({op:"var",type:"int",name});
const freeze=x=>{if(x&&typeof x==="object"&&!Object.isFrozen(x)){Object.values(x).forEach(freeze);Object.freeze(x);}return x;};

export function compileNativePhysical(input,{memory=mps2An385.memory,placement}={}){
  if(models.has(input)){
    if(models.get(input)!==memory)fail("physical memory map differs");
    if(placement!==undefined&&input.allocation?.mode!==placement)fail("physical placement differs");
    return input;
  }
  if(typeof input==="string")input=input.trimStart().startsWith("{")?JSON.parse(input):parseNativePhysicalSource(input);
  const allocated=input?.schema===allocatedPhysicalSchema,indexed=allocated||input?.schema===indexedPhysicalSchema;
  shape(input,["schema","name","parameters","cells","steps","result",...(allocated?["arena","locals"]:[])]);
  if(![physicalSchema,indexedPhysicalSchema,allocatedPhysicalSchema].includes(input.schema)||!identifier(input.name))fail("invalid physical program");
  if(placement!==undefined&&(!allocated||!["reuse","separate"].includes(placement)))fail("invalid placement mode");
  const parameterNames=[],parameterLimits=[],bindings=new Map(),types=new Map();
  function bind(name,id){if(!identifier(name)||bindings.has(name))fail("invalid or duplicate binding "+name);bindings.set(name,id);types.set(name,"int");}
  for(const raw of array(input.parameters)){
    let name=raw,limit=4294967296;
    if(indexed&&typeof raw==="object"){shape(raw,["name","limit"]);({name,limit}=raw);}
    if(!Number.isSafeInteger(limit)||limit<1||limit>4294967296)fail("invalid index domain");
    bind(name,"p"+parameterNames.length);parameterNames.push(name);parameterLimits.push(limit);
  }
  const parameters=parameterNames.map((_,i)=>"p"+i);
  const aliases=new Map(),cells=new Map();
  for(const c of array(input.cells)){
    shape(c,["name","mode","address"],indexed?["count"]:[]);
    if(!identifier(c.name)||aliases.has(c.name)||!["exclusive","observable"].includes(c.mode))fail("invalid physical cell");
    const address=typeof c.address==="string"?memory.registers.find(r=>r.name===c.address)?.address:c.address;
    const count=c.count??1,bytes=count*4;
    if(!Number.isSafeInteger(address)||address<0||address%4)fail("unknown or unaligned word cell "+c.name);
    if(!Number.isSafeInteger(count)||count<1||!Number.isSafeInteger(bytes)||!Number.isSafeInteger(address+bytes)||
      indexed&&address+bytes>4294967296)fail("invalid word array extent");
    const region=memory.regions.find(r=>address>=r.base&&address+bytes<=r.end);
    if(!region)fail("unmapped physical cell");
    const reg=region.kind==="device"?memory.registers.find(r=>r.address===address&&r.bytes===4):undefined;
    if(region.kind==="device"&&(!reg||c.mode!=="observable"||count!==1))fail("device word must be observable and mapped");
    const descriptor={address,mode:c.mode,region:region.name,kind:region.kind,...(indexed?{count}:{}),...(reg?{register:reg.name}:{})};
    const key=indexed?address+":"+count:address,previous=cells.get(key);
    if(previous&&previous.mode!==c.mode)fail("physical aliases disagree about ownership");
    cells.set(key,descriptor);aliases.set(c.name,descriptor);
  }
  const objects=[],localAliases=new Map();let arena;
  if(allocated){
    shape(input.arena,["address","count"]);
    const {address,count}=input.arena,bytes=count*4;
    if(!Number.isSafeInteger(address)||address<0||address%4||!Number.isSafeInteger(count)||count<1||
       !Number.isSafeInteger(bytes)||address+bytes>4294967296)fail("invalid local arena");
    const region=memory.range(address,bytes,"r",4);
    if(region.kind!=="ram"||region.permissions.includes("x"))fail("local arena needs nonexecutable RAM");
    memory.range(address,bytes,"w",4);
    for(const c of cells.values())if(address<c.address+physicalCellExtent(c)&&c.address<address+bytes)fail("local arena overlaps external memory");
    arena={address,count,region:region.name,kind:region.kind};
    for(const l of array(input.locals)){
      shape(l,["name","count"]);
      if(!identifier(l.name)||aliases.has(l.name)||localAliases.has(l.name)||!Number.isSafeInteger(l.count)||l.count<1||l.count>1073741824)
        fail("invalid local object");
      localAliases.set(l.name,{count:l.count,initialized:new Map()});
    }
  }
  function expression(raw){
    const checked=validateNativeExpression(raw,types,"int");
    if(!isNativeArithmeticRegion(checked))fail("physical word arithmetic currently uses total integer ring operators");
    const seen=new Map();
    function rename(e){
      if(seen.has(e))return seen.get(e);
      const r=e.op==="var"?variable(bindings.get(e.name)):e.op==="literal"?e:{op:e.op,type:"int",args:e.args.map(rename)};
      seen.set(e,r);return r;
    }
    return validateNativeExpression(rename(checked),new Map([...bindings.values()].map(id=>[id,"int"])),"int");
  }
  const steps=[];
  for(const s of array(input.steps)){
    if(s?.op==="load"||s?.op==="store"){
      shape(s,s.op==="load"?["op","cell","bind"]:["op","cell","value"],indexed?["index"]:[]);
      const local=localAliases.get(s.cell),c=local??aliases.get(s.cell);if(!c)fail("unknown physical cell "+s.cell);
      const count=c.count??1,mode=s.op==="load"?"r":"w";
      if(!Object.hasOwn(s,"index")&&count!==1)fail("array access requires an index");
      const base=local?0:c.address;
      const address=Object.hasOwn(s,"index")?indexedPhysicalAddress(base,count,expression(s.index),parameters,parameterLimits):base;
      if(local){
        if(local.id===undefined){local.id="o"+objects.length;local.start=steps.length;objects.push(local);}
        local.end=steps.length+1;
        if(s.op==="load"){
          if(!local.initialized.has(addressKey(address)))fail("local read has no definite initialization: "+s.cell);
          const id="v"+steps.length;bind(s.bind,id);steps.push({op:"load",object:local.id,address,bind:id});
        }else{
          steps.push({op:"store",object:local.id,address,value:expression(s.value)});
          local.initialized.set(addressKey(address),address);
        }
        continue;
      }
      const [lo,hi]=addressBounds(address);
      // The full inferred span stays within the declared mapping. Device
      // arrays are not inferred from adjacent addresses or registers.
      const access=typeof address==="number"?memory.access(address,4,mode):
        memory.range(lo,hi-lo+4,mode,4);
      // Executable memory mutation needs a different instruction-fetch
      // model. Ordinary data words and mapped devices are modeled here.
      if(s.op==="store"&&memory.regions.find(r=>r.name===c.region).permissions.includes("x"))fail("self-modifying code is not represented by this memory refinement");
      if(s.op==="load"){const id="v"+steps.length;bind(s.bind,id);steps.push({op:s.op,address,bind:id});}
      else steps.push({op:s.op,address,value:expression(s.value)});
      if(access.volatile&&c.mode!=="observable")fail("volatile cell cannot be exclusive");
    }else if(s?.op==="let"){
      shape(s,["op","bind","value"]);const value=expression(s.value),id="v"+steps.length;
      bind(s.bind,id);steps.push({op:"let",bind:id,value});
    }else fail("unknown physical step");
  }
  const result=expression(input.result);
  const physicalCells=[];
  for(const c of [...cells.values()].sort((a,b)=>a.address-b.address||physicalCellExtent(b)-physicalCellExtent(a))){
    const previous=physicalCells.at(-1);
    if(previous&&c.address<previous.address+physicalCellExtent(previous)&&c.mode!==previous.mode)fail("physical aliases disagree about ownership");
    if(indexed&&previous&&c.kind!=="device"&&c.region===previous.region&&c.mode===previous.mode&&c.address<=previous.address+physicalCellExtent(previous)){
      previous.count=(Math.max(previous.address+physicalCellExtent(previous),c.address+physicalCellExtent(c))-previous.address)/4;
    }else physicalCells.push({...c});
  }
  const memoryHash=hashObject({addressBits:memory.addressBits,regions:memory.regions,registers:memory.registers});
  // Identity is based on object-relative effects. Concrete storage
  // offsets and allocator strategy are a separate verified refinement.
  const logicalObjects=objects.map(o=>({id:o.id,bytes:o.count*4,start:o.start,end:o.end}));
  const semantics={schema:input.schema,width:32,memoryHash,parameters,...(indexed?{parameterLimits}:{}),cells:physicalCells,steps,result,
    ...(allocated?{arena,objects:logicalObjects}:{})};
  const hashes=new Map();
  function expressionHash(e){
    if(!hashes.has(e))hashes.set(e,hashObject(e.op==="literal"?[e.op,e.type,e.value]:e.op==="var"?[e.op,e.type,e.name]:[e.op,e.type,e.args.map(expressionHash)]));
    return hashes.get(e);
  }
  const identity={...semantics,result:expressionHash(result),steps:steps.map(s=>s.value?{...s,value:expressionHash(s.value)}:s)};
  const semanticHash=hashObject(identity);
  let concrete=semantics;
  if(allocated){
    const mode=placement??"reuse",plan=planStorageLifetimes(logicalObjects,{capacity:arena.count*4,reuse:mode==="reuse"});
    const certificate=verifyStorageLifetimes(logicalObjects,plan.placements,{capacity:arena.count*4});
    const offsets=new Map(plan.placements.map(p=>[p.id,p.offset]));
    const mapped=steps.map(s=>{
      if(!s.object)return s;
      const {object,...rest}=s;
      return {...rest,address:relocatePhysicalAddress(s.address,arena.address+offsets.get(object),parameterLimits)};
    });
    // The whole caller-owned arena is private; only actual accesses
    // survive into the machine graph. Final contents are not observations.
    const mappedCells=[...physicalCells,...(certificate.requiredBytes?[{address:arena.address,count:certificate.requiredBytes/4,mode:"scratch",region:arena.region,kind:arena.kind}]:[])].sort((a,b)=>a.address-b.address);
    concrete={...semantics,cells:mappedCells,steps:mapped,logicalSteps:steps,
      allocation:{mode,strategy:plan.strategy,placements:plan.placements,evidence:certificate}};
    concrete.allocation.evidence=verifyPhysicalObjectLayout(concrete);
  }
  const model=freeze({...concrete,name:input.name,parameterNames:[...parameterNames],semanticHash});
  models.set(model,memory);return model;
}
// Explicit value dependencies, per-address memory versions and one
// observable effect chain are derived from the canonical typed graph.
export function describeNativePhysical(input,{memory=mps2An385.memory,placement}={}){
  const model=compileNativePhysical(input,{memory,placement}),indexed=Boolean(model.parameterLimits),
    versions=new Map(model.cells.filter(c=>c.mode!=="observable").map(c=>[c.address,"m"+c.address])),nodes=[];
  let external="entry";
  for(let index=0;index<model.steps.length;index++){
    const s=model.steps[index],id="s"+index,node={id,op:s.op,...(s.bind?{bind:s.bind}:{}),
      valueDependencies:s.value?[...physicalDependencies(s.value)].sort():[]};
    if(s.op!=="let"){
      node.address=s.address;
      const cell=physicalAddressCell(model,s.address);
      if(indexed){node.addressKey=addressKey(s.address);node.addressDependencies=addressDependencies(s.address,model.parameters);node.addressBounds=addressBounds(s.address);}
      if(cell.mode!=="observable"){
        if(model.logicalSteps?.[index]?.object)node.object=model.logicalSteps[index].object;
        node.memoryIn=versions.get(cell.address);
        if(s.op==="store"){node.memoryOut=id;versions.set(cell.address,id);}
      }else{node.observableIn=external;node.observableOut=id;external=id;}
    }
    nodes.push(node);
  }
  return {schema:"gs-code/physical-effect-graph-v1",name:model.name,semanticHash:model.semanticHash,memoryHash:model.memoryHash,width:32,
    parameters:model.parameterNames.map((name,i)=>({name,id:model.parameters[i],...(indexed?{limit:model.parameterLimits[i]}:{})})),cells:model.cells,nodes,
    resultDependencies:[...physicalDependencies(model.result)].sort(),finalMemory:Object.fromEntries([...versions].filter(([address])=>physicalAddressCell(model,address).mode==="exclusive")),observableTail:external,
    ...(model.allocation?{objects:model.objects,arena:model.arena,allocation:model.allocation}:{})};
}
export function physicalMemory(model){const memory=models.get(model);if(!memory)fail("expected canonical physical model");return memory;}
export function physicalWord(value){
  if(typeof value!=="bigint"&&!(typeof value==="number"&&Number.isSafeInteger(value))&&!(typeof value==="string"&&/^-?\d+$/.test(value)))fail("invalid word value");
  const n=BigInt(value);if(n<0n||n>word.mask)fail("word32 input out of range");return n;
}
export function physicalArguments(model,args){
  if(!args||typeof args!=="object"||Array.isArray(args)||Object.keys(args).length!==model.parameters.length)fail("physical argument shape");
  return model.parameterNames.map((name,i)=>{
    if(!Object.hasOwn(args,name))fail("missing physical argument "+name);
    const value=physicalWord(args[name]);
    if(model.parameterLimits&&value>=BigInt(model.parameterLimits[i]))fail("physical index argument out of admitted bounds: "+name);
    return value;
  });
}
export function physicalDependencies(e,out=new Set(),seen=new Set()){
  if(seen.has(e))return out;seen.add(e);
  if(e.op==="var")out.add(e.name);else for(const a of e.args??[])physicalDependencies(a,out,seen);
  return out;
}
export function evaluatePhysicalExpression(e,env,algebra,memo=new Map()){
  if(memo.has(e))return memo.get(e);
  let value;
  if(e.op==="literal")value=algebra.literal(BigInt(e.value));
  else if(e.op==="var"){if(!env.has(e.name))fail("unbound physical SSA value "+e.name);value=env.get(e.name);}
  else value=algebra[e.op](...e.args.map(a=>evaluatePhysicalExpression(a,env,algebra,memo)));
  memo.set(e,value);return value;
}
// Reference execution observes all final exclusive words and the complete
// ordered external trace. Every observable read obtains a fresh word;
// RAM ownership is an explicit caller obligation, not guessed by address.
export function createPhysicalState(model,initial,readObservable){
  const memory=physicalMemory(model),state=new Map(initial),trace=[];
  let loads=0,stores=0;
  const access=(op,address,value)=>{
    const cell=physicalAddressCell(model,address);
    memory.access(address,4,op==="load"?"r":"w");
    if(op==="store"&&memory.regions.find(r=>r.name===cell.region).permissions.includes("x"))fail("self-modifying physical access");
    if(op==="load")loads++;else stores++;
    if(cell.mode!=="observable"){
      if(op==="load"){if(!state.has(address))fail("missing initial word");return state.get(address);}
      state.set(address,value);
    }else if(op==="load"){
      const actual=readObservable(trace.length,address);trace.push({op,address,value:actual});return actual;
    }else trace.push({op,address,value});
  };
  return {load:address=>access("load",address),store:(address,value)=>access("store",address,value),
    snapshot:()=>({state:new Map([...state].filter(([a])=>physicalAddressCell(model,a).mode==="exclusive")),trace:trace.slice(),loads,stores})};
}
export function executePhysical(model,steps,{parameters,initial,readObservable,algebra,physical=createPhysicalState(model,initial,readObservable),resolveAddress=address=>evaluateAddress(address,parameters)}){
  const env=new Map(model.parameters.map((p,i)=>[p,parameters[i]]));
  const expression=e=>evaluatePhysicalExpression(e,env,algebra);
  for(const s of steps){
    if(s.op==="load")env.set(s.bind,physical.load(resolveAddress(s.address)));
    else if(s.op==="let")env.set(s.bind,expression(s.value));
    else if(s.op==="store")physical.store(resolveAddress(s.address),expression(s.value));
    else fail("invalid physical execution step");
  }
  return {result:expression(model.result),...physical.snapshot()};
}
// Without arguments, a covered affine hull is a sufficient universal
// certificate. Sparse grants can instead use exact concrete admission.
export function physicalEffectsAuthorized(model,steps,authority,parameters){
  if(authority===undefined)return true;
  const memory=physicalMemory(model);
  machineMemoryAuthorityHash(memory,authority);
  for(const s of steps){
    if(s.op==="let")continue;
    const address=parameters===undefined?s.address:evaluateAddress(s.address,parameters);
    const [lo,hi]=addressBounds(address);
    if(!machineMemoryAuthorityCovers(memory,authority,lo,hi-lo+4,s.op==="load"?"r":"w"))return false;
  }
  return true;
}
export function runNativePhysical(input,args,{initial={},reads=[],memory=mps2An385.memory,placement,authority}={}){
  const model=compileNativePhysical(input,{memory,placement}),parameters=physicalArguments(model,args);
  if(!physicalEffectsAuthorized(model,model.steps,authority,parameters))throw new NativeEffectAuthorityError();
  let state;
  if(model.parameterLimits){
    // Sparse concrete initial memory: only words actually read before a
    // write need values. The symbolic proof still covers the entire array.
    state=new Map(Object.entries(initial).map(([key,value])=>{
      const address=Number(key);
      if(!Number.isSafeInteger(address)||String(address)!==key||physicalAddressCell(model,address).mode!=="exclusive")fail("invalid initial physical word "+key);
      return [address,physicalWord(value)];
    }));
  }else state=new Map(model.cells.filter(c=>c.mode==="exclusive").map(c=>{
    if(!Object.hasOwn(initial,String(c.address)))fail("missing initial physical word "+c.address);
    return [c.address,physicalWord(initial[c.address])];
  }));
  let index=0;
  const r=executePhysical(model,model.steps,{parameters,initial:state,readObservable:()=>{if(index>=reads.length)fail("missing observable read value");return physicalWord(reads[index++]);},
    algebra:{literal:word.unsigned,add:word.add,sub:word.sub,mul:word.mul,neg:word.neg}});
  if(index!==reads.length)fail("unused observable read values");
  return {result:r.result.toString(),state:Object.fromEntries([...r.state].map(([a,v])=>[a,v.toString()])),
    trace:r.trace.map(e=>({...e,value:e.value.toString()}))};
}

// --- merged from src/native-machine-values.mjs (R9) ---
// Fixed-width machine values are distinct from GS mathematical integers.
// Operations use SMT-LIB bit-vector shift/overflow semantics.
export function machineWord(width){
  if(!Number.isSafeInteger(width)||width<1||width>65536)throw new Error("Invalid machine word width");
  const w=BigInt(width),modulus=1n<<w,mask=modulus-1n,sign=modulus>>1n;
  const unsigned=x=>BigInt(x)&mask;
  const signed=x=>{const n=unsigned(x);return n>=sign?n-modulus:n;};
  const count=x=>unsigned(x);
  const resize=(target,extend)=>{if(extend?target<width:target>width)throw new Error("Invalid machine conversion width");return machineWord(target);};
  return Object.freeze({width,modulus,mask,unsigned,signed,
    fitsUnsigned:x=>BigInt(x)>=0n&&BigInt(x)<=mask,
    fitsSigned:x=>BigInt(x)>=-sign&&BigInt(x)<sign,
    add:(a,b)=>unsigned(unsigned(a)+unsigned(b)),
    sub:(a,b)=>unsigned(unsigned(a)-unsigned(b)),
    mul:(a,b)=>unsigned(unsigned(a)*unsigned(b)),
    neg:a=>unsigned(-unsigned(a)),
    not:a=>unsigned(~unsigned(a)),
    and:(a,b)=>unsigned(unsigned(a)&unsigned(b)),
    or:(a,b)=>unsigned(unsigned(a)|unsigned(b)),
    xor:(a,b)=>unsigned(unsigned(a)^unsigned(b)),
    shl:(a,b)=>count(b)>=w?0n:unsigned(unsigned(a)<<count(b)),
    lshr:(a,b)=>count(b)>=w?0n:unsigned(a)>>count(b),
    ashr:(a,b)=>count(b)>=w?(signed(a)<0n?mask:0n):unsigned(signed(a)>>count(b)),
    ult:(a,b)=>unsigned(a)<unsigned(b),
    slt:(a,b)=>signed(a)<signed(b),
    zeroExtend:(a,target)=>resize(target,true).unsigned(unsigned(a)),
    signExtend:(a,target)=>resize(target,true).unsigned(signed(a)),
    truncate:(a,target)=>resize(target,false).unsigned(unsigned(a))
  });
}

// --- Merged from src/native-physical.mjs (GS-CODE-RETIRE-ROOT-MJS-MASS-CLUSTER-R12) ---
// Canonical bounded addresses. Exact affine coefficients are derived from
// the common polynomial kernel, not from a separate expression language.
// Address arithmetic is exact at the source boundary; word lowering is
// accepted only when its modular address agrees with a proved address.
const _r12g1_fail=reason=>{throw new Error("GS physical address: "+reason);};
const literal=value=>({op:"literal",type:"int",value:String(value)});
const _r12g1_variable=name=>({op:"var",type:"int",name});
const op=(name,...args)=>({op:name,type:"int",args});
const maxWord=4294967295n;
const signature=names=>({parameters:names.map(name=>({name}))});

function affine(names,expression){
  const [terms]=machinePolynomial(signature(names),[expression]);
  let constant=0n;const coefficients=names.map(()=>0n);
  for(const {powers,coefficient} of terms){
    if(!powers.length)constant+=coefficient;
    else if(powers.length===2&&powers[1]===1)coefficients[powers[0]]+=coefficient;
    else _r12g1_fail("address expression is not affine over bounded input indices");
  }
  return {constant,coefficients};
}
function bounds(form,limits){
  let lo=form.constant,hi=form.constant;
  form.coefficients.forEach((c,i)=>{const v=c*(BigInt(limits[i])-1n);if(v<0n)lo+=v;else hi+=v;});
  return [lo,hi];
}
function reduce(form,limits){
  return {constant:form.constant,coefficients:form.coefficients.map((c,i)=>limits[i]===1?0n:c)};
}
function fromAddress(address,n){
  return typeof address==="number"?{constant:BigInt(address),coefficients:Array(n).fill(0n)}:
    {constant:BigInt(address.constant),coefficients:address.coefficients.map(BigInt)};
}
function canonical(form,limits){
  const reduced=reduce(form,limits),[lo,hi]=bounds(reduced,limits);
  if(lo<0n||hi>maxWord)_r12g1_fail("address is outside the 32-bit address space");
  if(reduced.coefficients.every(c=>c===0n))return Number(reduced.constant);
  return {constant:String(reduced.constant),coefficients:reduced.coefficients.map(String),min:Number(lo),max:Number(hi)};
}
export function indexedPhysicalAddress(base,count,index,names,limits){
  if(!Number.isSafeInteger(count)||count<1)_r12g1_fail("invalid array extent");
  const form=reduce(affine(names,index),limits),[lo,hi]=bounds(form,limits);
  if(lo<0n||hi>=BigInt(count))_r12g1_fail("cannot establish index bounds [0,"+count+"): inferred ["+lo+","+hi+"]");
  return canonical({constant:BigInt(base)+4n*form.constant,coefficients:form.coefficients.map(c=>4n*c)},limits);
}
// Translate an already proved object-relative address into an allocated
// region. Canonical exact bounds are recomputed, not copied from metadata.
export function relocatePhysicalAddress(address,base,limits){
  if(!Number.isSafeInteger(base)||base<0||base%4)_r12g1_fail("invalid object placement base");
  const form=fromAddress(address,limits.length);
  return canonical({constant:form.constant+BigInt(base),coefficients:form.coefficients},limits);
}
export function addressBounds(address){return typeof address==="number"?[address,address]:[address.min,address.max];}
export function addressKey(address){return typeof address==="number"?"c:"+address:"a:"+address.constant+":"+address.coefficients.join(",");}
export function addressExpression(address,names){
  if(typeof address==="number")return literal(address);
  let root=literal(address.constant);
  address.coefficients.forEach((c,i)=>{if(c!=="0")root=op("add",root,c==="1"?_r12g1_variable(names[i]):op("mul",literal(c),_r12g1_variable(names[i])));});
  return root;
}
export function addressDependencies(address,names){
  return typeof address==="number"?[]:names.filter((_,i)=>address.coefficients[i]!=="0");
}
export function evaluateAddress(address,values){
  if(typeof address==="number")return address;
  return Number(address.coefficients.reduce((v,c,i)=>v+BigInt(c)*values[i],BigInt(address.constant)));
}
// All cells are aligned 32-bit words, so unequal addresses cannot overlap.
// A constant difference, interval separation, and the affine gcd test are
// independent sufficient conditions for disjointness; otherwise may-alias.
function gcd(a,b){a=a<0n?-a:a;b=b<0n?-b:b;while(b)[a,b]=[b,a%b];return a;}
export function addressRelation(a,b,limits){
  if(addressKey(a)===addressKey(b))return "same";
  const [al,ah]=addressBounds(a),[bl,bh]=addressBounds(b);
  if(ah<bl||bh<al)return "disjoint";
  const x=fromAddress(a,limits.length),y=fromAddress(b,limits.length);
  const difference=reduce({constant:x.constant-y.constant,coefficients:x.coefficients.map((c,i)=>c-y.coefficients[i])},limits);
  const [lo,hi]=bounds(difference,limits);
  if(lo===0n&&hi===0n)return "same";
  if(lo>0n||hi<0n)return "disjoint";
  const divisor=difference.coefficients.reduce(gcd,0n);
  return divisor!==0n&&difference.constant%divisor!==0n?"disjoint":"may-alias";
}
export function physicalCellExtent(cell){return (cell.count??1)*4;}
export function physicalAddressCell(model,address){
  const [lo,hi]=addressBounds(address);
  // Canonical cells are disjoint sorted ranges, including merged views.
  // Locate a range without walking or expanding its declared words.
  let left=0,right=model.cells.length;
  while(left<right){const mid=(left+right)>>>1;if(model.cells[mid].address<=lo)left=mid+1;else right=mid;}
  const cell=model.cells[left-1];
  if(!cell||lo<cell.address||hi+4>cell.address+physicalCellExtent(cell)||lo%4||hi%4)_r12g1_fail("access outside declared word range");
  return cell;
}
// Decode actual arithmetic into the same modular normal form. Only an
// address congruent to a source-validated access obtains that provenance.
// A decoded value depending on a load, rather than an admitted index,
// cannot enter this proof through an invented symbolic parameter.
export function createPhysicalAddressResolver(model){
  const fn=signature(model.parameters),limits=model.parameterLimits;
  const key=e=>{
    const form=reduce(affine(model.parameters,e),limits);
    const root=addressExpression({constant:String(form.constant),coefficients:form.coefficients.map(String)},model.parameters);
    return polynomialIdentity(machinePolynomial(fn,[root])[0],32);
  };
  const known=new Map();
  for(const s of model.steps)if(s.op!=="let"){
    const k=key(addressExpression(s.address,model.parameters));known.set(k,s.address);
  }
  return expression=>{
    const k=key(expression);
    if(!known.has(k))_r12g1_fail("machine address has no proved source provenance");
    return known.get(k);
  };
}
// Polynomial keys for symbolic array reads contain names, not temporary
// basis coordinate numbers, so equal values share across proof roots.
export function physicalValueKey(root){
  const names=new Set(),seen=new Set(),pending=[root];
  while(pending.length){const e=pending.pop();if(seen.has(e))continue;seen.add(e);if(e.op==="var")names.add(e.name);else pending.push(...(e.args??[]));}
  const coordinates=[...names].sort(),[terms]=machinePolynomial(signature(coordinates),[root]);
  const normalized=terms.map(({powers,coefficient})=>[
    Array.from({length:powers.length/2},(_,i)=>[coordinates[powers[i*2]],powers[i*2+1]]),String(BigInt.asUintN(32,coefficient))
  ]).filter(([,coefficient])=>coefficient!=="0");
  normalized.sort((a,b)=>{const x=JSON.stringify(a[0]),y=JSON.stringify(b[0]);return x<y?-1:x>y?1:0;});
  return hashObject(normalized);
}

// Check object-relative effects against concrete placement. Lifetimes
// and initialization are rederived from the logical program, not from
// the allocation strategy's annotations.
export function verifyPhysicalObjectLayout(model){
  const {objects,logicalSteps,steps,arena,allocation,parameterLimits}=model;
  if(!objects||!logicalSteps||!arena||!allocation||logicalSteps.length!==steps.length)_r12g1_fail("invalid object layout");
  const declarations=new Map(objects.map(o=>[o.id,o])),observed=new Map(),offsets=new Map(allocation.placements.map(p=>[p.id,p.offset]));
  let initializedReads=0;
  for(let i=0;i<logicalSteps.length;i++){
    const source=logicalSteps[i],actual=steps[i];
    if(!source.object){if(source!==actual)_r12g1_fail("placement changed an external effect");continue;}
    const object=declarations.get(source.object);
    if(!object||!offsets.has(source.object)||!["load","store"].includes(source.op))_r12g1_fail("unknown logical object");
    let life=observed.get(object.id);
    if(!life){life={id:object.id,bytes:object.bytes,start:i,end:i+1,initialized:new Set()};observed.set(object.id,life);}
    life.end=i+1;
    const relative=relocatePhysicalAddress(source.address,0,parameterLimits);
    const [lo,hi]=addressBounds(relative),key=addressKey(relative);
    if(hashObject(relative)!==hashObject(source.address)||lo<0||hi+4>object.bytes||lo%4||hi%4)
      _r12g1_fail("object-relative access outside allocation");
    if(source.op==="load"){if(!life.initialized.has(key))_r12g1_fail("object read before initialization");initializedReads++;}
    else life.initialized.add(key);
    const expected=relocatePhysicalAddress(source.address,arena.address+offsets.get(object.id),parameterLimits);
    if(actual.op!==source.op||actual.bind!==source.bind||actual.value!==source.value||
       hashObject(expected)!==hashObject(actual.address))_r12g1_fail("incorrect logical-to-physical address refinement");
  }
  if(observed.size!==objects.length||objects.some(o=>{
    const life=observed.get(o.id);return !life||o.start!==life.start||o.end!==life.end;
  }))_r12g1_fail("object lifetime annotation differs from actual effects");
  const certificate=verifyStorageLifetimes([...observed.values()].map(({initialized,...o})=>o),allocation.placements,{capacity:arena.count*4});
  return {...certificate,initializedReads};
}

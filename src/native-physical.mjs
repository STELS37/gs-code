// Physical word/effect graph: reuse the typed native expression interner,
// canonicalize physical aliases and SSA bindings before deriving identity.
import {parseNativePhysicalSource,validateNativeExpression} from "./native-language.mjs";
import {isNativeArithmeticRegion} from "./native-polynomial.mjs";
import {mps2An385} from "./native-machine-memory.mjs";
import {hashObject} from "./snapshot.mjs";
import {machineWord} from "./native-machine-values.mjs";
import {indexedPhysicalAddress,addressBounds,addressKey,addressDependencies,evaluateAddress,physicalCellExtent,physicalAddressCell} from "./native-physical-address.mjs";
export const physicalSchema="gs-code/native-physical-v1";
export const indexedPhysicalSchema="gs-code/native-physical-v2";
const models=new WeakMap(),word=machineWord(32);
const fail=reason=>{throw new Error("GS physical: "+reason);};
const identifier=x=>typeof x==="string"&&/^[A-Za-z_][A-Za-z_0-9]*$/.test(x);
const shape=(x,keys,optional=[])=>{if(!x||typeof x!=="object"||Array.isArray(x)||keys.some(k=>!Object.hasOwn(x,k))||Object.keys(x).some(k=>!keys.includes(k)&&!optional.includes(k)))fail("invalid physical declaration");};
const array=x=>{if(!Array.isArray(x))fail("expected physical array");return x;};
const variable=name=>({op:"var",type:"int",name});
const freeze=x=>{if(x&&typeof x==="object"&&!Object.isFrozen(x)){Object.values(x).forEach(freeze);Object.freeze(x);}return x;};

export function compileNativePhysical(input,{memory=mps2An385.memory}={}){
  if(models.has(input)){if(models.get(input)!==memory)fail("physical memory map differs");return input;}
  if(typeof input==="string")input=input.trimStart().startsWith("{")?JSON.parse(input):parseNativePhysicalSource(input);
  shape(input,["schema","name","parameters","cells","steps","result"]);
  const indexed=input.schema===indexedPhysicalSchema;
  if(![physicalSchema,indexedPhysicalSchema].includes(input.schema)||!identifier(input.name))fail("invalid physical program");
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
      const c=aliases.get(s.cell);if(!c)fail("unknown physical cell "+s.cell);
      const count=c.count??1,mode=s.op==="load"?"r":"w";
      if(!Object.hasOwn(s,"index")&&count!==1)fail("array access requires an index");
      const address=Object.hasOwn(s,"index")?indexedPhysicalAddress(c.address,count,expression(s.index),parameters,parameterLimits):c.address;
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
  const semantics={schema:input.schema,width:32,memoryHash,parameters,...(indexed?{parameterLimits}:{}),cells:physicalCells,steps,result};
  const hashes=new Map();
  function expressionHash(e){
    if(!hashes.has(e))hashes.set(e,hashObject(e.op==="literal"?[e.op,e.type,e.value]:e.op==="var"?[e.op,e.type,e.name]:[e.op,e.type,e.args.map(expressionHash)]));
    return hashes.get(e);
  }
  const identity={...semantics,result:expressionHash(result),steps:steps.map(s=>s.value?{...s,value:expressionHash(s.value)}:s)};
  const model=freeze({...semantics,name:input.name,parameterNames:[...parameterNames],semanticHash:hashObject(identity)});
  models.set(model,memory);return model;
}
// Explicit value dependencies, per-address memory versions and one
// observable effect chain are derived from the canonical typed graph.
export function describeNativePhysical(input,{memory=mps2An385.memory}={}){
  const model=compileNativePhysical(input,{memory}),indexed=model.schema===indexedPhysicalSchema,
    versions=new Map(model.cells.filter(c=>c.mode==="exclusive").map(c=>[c.address,"m"+c.address])),nodes=[];
  let external="entry";
  for(let index=0;index<model.steps.length;index++){
    const s=model.steps[index],id="s"+index,node={id,op:s.op,...(s.bind?{bind:s.bind}:{}),
      valueDependencies:s.value?[...physicalDependencies(s.value)].sort():[]};
    if(s.op!=="let"){
      node.address=s.address;
      const cell=physicalAddressCell(model,s.address);
      if(indexed){node.addressKey=addressKey(s.address);node.addressDependencies=addressDependencies(s.address,model.parameters);node.addressBounds=addressBounds(s.address);}
      if(cell.mode==="exclusive"){
        node.memoryIn=versions.get(cell.address);
        if(s.op==="store"){node.memoryOut=id;versions.set(cell.address,id);}
      }else{node.observableIn=external;node.observableOut=id;external=id;}
    }
    nodes.push(node);
  }
  return {schema:"gs-code/physical-effect-graph-v1",name:model.name,semanticHash:model.semanticHash,memoryHash:model.memoryHash,width:32,
    parameters:model.parameterNames.map((name,i)=>({name,id:model.parameters[i],...(indexed?{limit:model.parameterLimits[i]}:{})})),cells:model.cells,nodes,
    resultDependencies:[...physicalDependencies(model.result)].sort(),finalMemory:Object.fromEntries(versions),observableTail:external};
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
    if(cell.mode==="exclusive"){
      if(op==="load"){if(!state.has(address))fail("missing initial word");return state.get(address);}
      state.set(address,value);
    }else if(op==="load"){
      const actual=readObservable(trace.length,address);trace.push({op,address,value:actual});return actual;
    }else trace.push({op,address,value});
  };
  return {load:address=>access("load",address),store:(address,value)=>access("store",address,value),
    snapshot:()=>({state:new Map(state),trace:trace.slice(),loads,stores})};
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
export function runNativePhysical(input,args,{initial={},reads=[],memory=mps2An385.memory}={}){
  const model=compileNativePhysical(input,{memory}),parameters=physicalArguments(model,args);
  let state;
  if(model.schema===indexedPhysicalSchema){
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

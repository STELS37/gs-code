// Physical word/effect graph: reuse the typed native expression interner,
// canonicalize physical aliases and SSA bindings before deriving identity.
import {parseNativePhysicalSource,validateNativeExpression} from "./native-language.mjs";
import {isNativeArithmeticRegion} from "./native-polynomial.mjs";
import {mps2An385} from "./native-machine-memory.mjs";
import {hashObject} from "./snapshot.mjs";
import {machineWord} from "./native-machine-values.mjs";
export const physicalSchema="gs-code/native-physical-v1";
const models=new WeakMap(),word=machineWord(32);
const fail=reason=>{throw new Error("GS physical: "+reason);};
const identifier=x=>typeof x==="string"&&/^[A-Za-z_][A-Za-z_0-9]*$/.test(x);
const shape=(x,keys)=>{if(!x||typeof x!=="object"||Array.isArray(x)||Object.keys(x).length!==keys.length||keys.some(k=>!Object.hasOwn(x,k)))fail("invalid physical declaration");};
const array=x=>{if(!Array.isArray(x))fail("expected physical array");return x;};
const variable=name=>({op:"var",type:"int",name});
const freeze=x=>{if(x&&typeof x==="object"&&!Object.isFrozen(x)){Object.values(x).forEach(freeze);Object.freeze(x);}return x;};

export function compileNativePhysical(input,{memory=mps2An385.memory}={}){
  if(models.has(input)){if(models.get(input)!==memory)fail("physical memory map differs");return input;}
  if(typeof input==="string")input=input.trimStart().startsWith("{")?JSON.parse(input):parseNativePhysicalSource(input);
  shape(input,["schema","name","parameters","cells","steps","result"]);
  if(input.schema!==physicalSchema||!identifier(input.name))fail("invalid physical program");
  const parameterNames=array(input.parameters),bindings=new Map(),types=new Map();
  function bind(name,id){if(!identifier(name)||bindings.has(name))fail("invalid or duplicate binding "+name);bindings.set(name,id);types.set(name,"int");}
  parameterNames.forEach((p,i)=>bind(p,"p"+i));
  const aliases=new Map(),cells=new Map();
  for(const c of array(input.cells)){
    shape(c,["name","mode","address"]);
    if(!identifier(c.name)||aliases.has(c.name)||!["exclusive","observable"].includes(c.mode))fail("invalid physical cell");
    const address=typeof c.address==="string"?memory.registers.find(r=>r.name===c.address)?.address:c.address;
    if(!Number.isSafeInteger(address)||address<0||address%4)fail("unknown or unaligned word cell "+c.name);
    const region=memory.regions.find(r=>address>=r.base&&address+4<=r.end);
    if(!region)fail("unmapped physical cell");
    const reg=region.kind==="device"?memory.registers.find(r=>r.address===address&&r.bytes===4):undefined;
    if(region.kind==="device"&&(!reg||c.mode!=="observable"))fail("device word must be observable and mapped");
    const descriptor={address,mode:c.mode,region:region.name,kind:region.kind,...(reg?{register:reg.name}:{})};
    if(cells.has(address)&&cells.get(address).mode!==c.mode)fail("physical aliases disagree about ownership");
    cells.set(address,descriptor);aliases.set(c.name,address);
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
      shape(s,s.op==="load"?["op","cell","bind"]:["op","cell","value"]);
      if(!aliases.has(s.cell))fail("unknown physical cell "+s.cell);
      const address=aliases.get(s.cell),access=memory.access(address,4,s.op==="load"?"r":"w"),c=cells.get(address);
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
  const parameters=parameterNames.map((_,i)=>"p"+i),physicalCells=[...cells.values()].sort((a,b)=>a.address-b.address);
  const memoryHash=hashObject({addressBits:memory.addressBits,regions:memory.regions,registers:memory.registers});
  const semantics={schema:physicalSchema,width:32,memoryHash,parameters,cells:physicalCells,steps,result};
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
  const model=compileNativePhysical(input,{memory}),exclusive=new Set(model.cells.filter(c=>c.mode==="exclusive").map(c=>c.address)),
    versions=new Map([...exclusive].map(a=>[a,"m"+a])),nodes=[];
  let external="entry";
  for(let index=0;index<model.steps.length;index++){
    const s=model.steps[index],id="s"+index,node={id,op:s.op,...(s.bind?{bind:s.bind}:{}),
      valueDependencies:s.value?[...physicalDependencies(s.value)].sort():[]};
    if(s.op!=="let"){
      node.address=s.address;
      if(exclusive.has(s.address)){
        node.memoryIn=versions.get(s.address);
        if(s.op==="store"){node.memoryOut=id;versions.set(s.address,id);}
      }else{node.observableIn=external;node.observableOut=id;external=id;}
    }
    nodes.push(node);
  }
  return {schema:"gs-code/physical-effect-graph-v1",name:model.name,semanticHash:model.semanticHash,memoryHash:model.memoryHash,width:32,
    parameters:model.parameterNames.map((name,i)=>({name,id:model.parameters[i]})),cells:model.cells,nodes,
    resultDependencies:[...physicalDependencies(model.result)].sort(),finalMemory:Object.fromEntries(versions),observableTail:external};
}
export function physicalMemory(model){const memory=models.get(model);if(!memory)fail("expected canonical physical model");return memory;}
export function physicalWord(value){
  if(typeof value!=="bigint"&&!(typeof value==="number"&&Number.isSafeInteger(value))&&!(typeof value==="string"&&/^-?\d+$/.test(value)))fail("invalid word value");
  const n=BigInt(value);if(n<0n||n>word.mask)fail("word32 input out of range");return n;
}
export function physicalArguments(model,args){
  if(!args||typeof args!=="object"||Array.isArray(args)||Object.keys(args).length!==model.parameters.length)fail("physical argument shape");
  return model.parameterNames.map(name=>{if(!Object.hasOwn(args,name))fail("missing physical argument "+name);return physicalWord(args[name]);});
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
  const memory=physicalMemory(model),cells=new Map(model.cells.map(c=>[c.address,c])),state=new Map(initial),trace=[];
  let loads=0,stores=0;
  const access=(op,address,value)=>{
    const cell=cells.get(address);if(!cell)fail("access outside declared word cells");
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
export function executePhysical(model,steps,{parameters,initial,readObservable,algebra}){
  const env=new Map(model.parameters.map((p,i)=>[p,parameters[i]])),physical=createPhysicalState(model,initial,readObservable);
  const expression=e=>evaluatePhysicalExpression(e,env,algebra);
  for(const s of steps){
    if(s.op==="load")env.set(s.bind,physical.load(s.address));
    else if(s.op==="let")env.set(s.bind,expression(s.value));
    else if(s.op==="store")physical.store(s.address,expression(s.value));
    else fail("invalid physical execution step");
  }
  return {result:expression(model.result),...physical.snapshot()};
}
export function runNativePhysical(input,args,{initial={},reads=[],memory=mps2An385.memory}={}){
  const model=compileNativePhysical(input,{memory}),parameters=physicalArguments(model,args);
  const state=new Map(model.cells.filter(c=>c.mode==="exclusive").map(c=>{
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

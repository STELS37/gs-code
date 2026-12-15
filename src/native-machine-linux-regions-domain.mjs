// Exact text views share the record compiler's integer-region operations.
// A UTF-16 unit is an unsigned 16-bit integer, including lone surrogates.
// The source program remains authoritative; this is a physical projection.
import {validateNativeProgram,nativeDependencies} from "./native-language.mjs";
import {mapNativeExpressionGraph} from "./native-expression-graph.mjs";
import {compileNativeRecordBuffer} from "./native-record-buffer.mjs";

const fail=m=>{throw new Error("GS Linux regions: "+m);};
const formats=Object.freeze({u8:1,u16:2,s32:4,u32:4});
const scalar=new Set(["int","bool"]);
const collection=t=>t==="ints"||t==="text";
const projectType=t=>t==="text"?"ints":t;
export function linuxUsesRegions(program,name){
  return !!program.functions.find(f=>f.name===name)?.parameters.some(p=>collection(p.type));
}

export function linuxRegionPlan(input,name,{kind,entryDomains,registerAllocation=true,outputSlice,zeroOwned=false}={}){
  const program=validateNativeProgram(input),fn=program.functions.find(f=>f.name===name);
  if(!fn)fail("unknown function "+name);
  if(!fn.parameters.some(p=>collection(p.type)))fail("expected a collection or text parameter");
  if(!["int","bool","ints"].includes(fn.resultType))fail("result is not a scalar or an owned integer collection");
  if(fn.resultType==="ints"&&fn.parameters.find(p=>collection(p.type)).type!=="ints")
    fail("the first region must be the owned integer result");
  const byName=new Map(program.functions.map(f=>[f.name,f])),reachable=new Set(),todo=[name];
  let text=false;
  while(todo.length){
    const id=todo.pop();if(reachable.has(id))continue;
    const f=byName.get(id);reachable.add(id);
    if(f!==fn&&f.requires.length)fail("callee preconditions need a checked physical call");
    if(f.resultType==="text"||!["int","bool","ints"].includes(f.resultType))fail("unsupported physical result type");
    text||=f.parameters.some(p=>p.type==="text");
    todo.push(...nativeDependencies(f));
  }
  kind??=text?"u16":"s32";
  if(!Object.hasOwn(formats,kind))fail("unknown region representation");
  if(text&&kind!=="u16")fail("UTF-16 text views require u16 representation");
  if(entryDomains!==undefined&&(entryDomains===null||typeof entryDomains!=="object"||Array.isArray(entryDomains)))
    fail("expected scalar entry domains");
  if(typeof registerAllocation!=="boolean")fail("invalid register allocation selection");
  const width=formats[kind];
  if(typeof zeroOwned!=="boolean"||zeroOwned&&fn.resultType!=="ints")fail("invalid zero-owned region projection");
  if(outputSlice!==undefined){
    if(kind!=="s32"||fn.resultType!=="ints"||!outputSlice||typeof outputSlice!=="object"||
      Object.keys(outputSlice).sort().join(",")!=="lengthWord,startWord,statusWord,successValue"||
      [outputSlice.statusWord,outputSlice.startWord,outputSlice.lengthWord].some(v=>!Number.isInteger(v)||v<0||v>0x1ffffffd)||
      new Set([outputSlice.statusWord,outputSlice.startWord,outputSlice.lengthWord]).size!==3||
      !Number.isInteger(outputSlice.successValue)||outputSlice.successValue<0||outputSlice.successValue>0x7fffffff)
      fail("invalid compact byte projection");
    outputSlice={...outputSlice,minimumBytes:4*(1+Math.max(outputSlice.statusWord,outputSlice.startWord,outputSlice.lengthWord))};
  }
  const literal=n=>({op:"literal",type:"int",value:String(n)});
  function project(roots){
    return mapNativeExpressionGraph(roots,(e,args)=>{
      if(e.op==="text_len")return {op:"ints_len",type:"int",args};
      if(e.op==="text_at")return {op:"ints_get",type:"int",args:[...args,literal(-1)]};
      if(e.type==="text"&&e.op!=="var")fail("text construction requires a variable-length region");
      if((e.op==="eq"||e.op==="ne")&&e.args?.some(a=>a.type==="text"))fail("text equality is not a scalar record operation");
      if(e.op==="fold"&&e.args[0]?.type==="text")fail("text fold needs an explicit counted region projection");
      return {...e,type:projectType(e.type),...(args?{args}:{})};
    });
  }
  const declarations=program.functions.filter(f=>reachable.has(f.name)).map(f=>({
    name:f.name,parameters:f.parameters.map(p=>({name:p.name,type:projectType(p.type)})),
    resultType:f.resultType,requires:[],ensures:[],body:project([f.body])[0]
  }));
  let guardName;
  if(fn.requires.length){
    guardName="gs_region_admission";while(byName.has(guardName))guardName+="_";
    const predicate=project(fn.requires).reduce((a,b)=>({op:"and",type:"bool",args:[a,b]}));
    declarations.push({name:guardName,parameters:declarations.find(f=>f.name===name).parameters,
      resultType:"bool",requires:[],ensures:[],body:predicate});
  }
  const projected=validateNativeProgram({schema:program.schema,functions:declarations});
  const regions=fn.parameters.filter(p=>collection(p.type)),scalars=fn.parameters.filter(p=>scalar.has(p.type));
  const domains=Object.fromEntries(scalars.filter(p=>p.type==="int").map(p=>[p.name,
    entryDomains?.[p.name]??[-9007199254740991,9007199254740991]]));
  for(const key of Object.keys(entryDomains??{}))if(!Object.hasOwn(domains,key))fail("unknown scalar domain "+key);
  // Normalize domain endpoints into decimal strings; both compiler and
  // replay receive precisely the same admitted mathematical interval.
  for(const [key,value] of Object.entries(domains)){
    if(!Array.isArray(value)||value.length!==2)fail("invalid domain for "+key);
    domains[key]=value.map(v=>{
      if(typeof v==="number"&&!Number.isSafeInteger(v)||typeof v!=="number"&&typeof v!=="bigint"&&(typeof v!=="string"||!/^[-+]?\\d+$/.test(v)))fail("invalid exact domain endpoint for "+key);
      return String(BigInt(v));
    });
  }
  const options={fields:[{base:0,stride:width,offset:0,kind}],entries:[...(guardName?[guardName]:[]),name],
    relocatable:true,multiRegion:true,entryDomains:{[name]:domains,...(guardName?{[guardName]:domains}:{})},registerAllocation};
  const kernel=compileNativeRecordBuffer(projected,{...options,target:"x86_64-sysv"});
  const headerBytes=(regions.length+scalars.length)*8,vectorBytes=(regions.length*2+scalars.length)*8;
  const frameBytes=Math.ceil((headerBytes+vectorBytes)/16)*16;
  if(!Number.isSafeInteger(frameBytes)||frameBytes>0x7ffffff0)fail("entry frame exceeds machine displacement");
  return {program,fn,projected,guardName,regions,scalars,kind,width,domains,options,kernel,headerBytes,vectorBytes,frameBytes,outputSlice,zeroOwned};
}

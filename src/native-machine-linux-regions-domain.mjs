// Text-only region programs retain their canonical GS text type through
// the record compiler. Its counted UTF-16 operations compare independent
// dynamic regions and compose slices/concatenations without host strings.
import {validateNativeProgram,nativeDependencies} from "./native-language.mjs";
import {mapNativeExpressionGraph} from "./native-expression-graph.mjs";
import {compileNativeRecordBuffer} from "./native-record-buffer.mjs";
import {projectNativeRecordCrypto} from "./native-record-crypto-machine.mjs";

const fail=m=>{throw new Error("GS Linux regions: "+m);};
const formats=Object.freeze({u8:1,u16:2,s32:4,u32:4,safe64:8});
const scalar=new Set(["int","bool"]);
const collection=t=>t==="ints"||t==="text";
const projectType=t=>t==="text"?"ints":t;
export function linuxUsesRegions(program,name){
  return !!program.functions.find(f=>f.name===name)?.parameters.some(p=>collection(p.type));
}
export function linuxUsesDivRem(program,name){
  const byName=new Map(program.functions.map(f=>[f.name,f])),seen=new Set(),todo=[name];
  while(todo.length){
    const id=todo.pop();if(seen.has(id))continue;seen.add(id);
    const f=byName.get(id);if(!f)continue;
    const stack=[f.body,...(f.requires??[])];
    while(stack.length){
      const e=stack.pop();if(!e||typeof e!=="object")continue;
      if(e.op==="int_div"||e.op==="int_rem")return true;
      if(Array.isArray(e.args))stack.push(...e.args);
    }
    todo.push(...nativeDependencies(f));
  }
  return false;
}

export function linuxRegionPlan(input,name,{kind,entryDomains,registerAllocation=true,outputSlice,outputSpan,zeroOwned=false,recordExtent,minimumRecords=0,cryptoAcceleration="auto",resident,fileRegion,memoryChecks="checked",vectorization="scalar",loopFusion=true,preciseDomains=false,allowScalar=false}={}){
  const program=validateNativeProgram(input),fn=program.functions.find(f=>f.name===name);
  if(!fn)fail("unknown function "+name);
  if(!allowScalar&&!fn.parameters.some(p=>collection(p.type)))fail("expected a collection or text parameter");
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
  if(typeof preciseDomains!=="boolean")fail("invalid precise domain selection");
  if(typeof registerAllocation!=="boolean")fail("invalid register allocation selection");
  if(cryptoAcceleration!=="auto"&&cryptoAcceleration!=="scalar")fail("invalid crypto acceleration selection");
  const width=formats[kind];
  if(resident!==undefined){
    if(!resident||typeof resident!=="object"||Object.keys(resident).join(",")!=="capacityBytes"||
       !Number.isSafeInteger(resident.capacityBytes)||resident.capacityBytes<0||resident.capacityBytes>0xffffffff)
      fail("invalid resident arena capacity");
    resident={capacityBytes:resident.capacityBytes};
  }
  if(recordExtent!==undefined&&(!Number.isSafeInteger(recordExtent)||recordExtent<0||recordExtent>Math.floor(0xffffffff/width)))
    fail("invalid fixed record extent");
  if(!Number.isSafeInteger(minimumRecords)||minimumRecords<0||minimumRecords>Math.floor(0xffffffff/width)||
    recordExtent!==undefined&&minimumRecords>recordExtent)fail("invalid minimum record count");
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
  if(outputSpan!==undefined){
    if(outputSlice!==undefined||kind!=="u32"||fn.resultType!=="ints"||!outputSpan||typeof outputSpan!=="object"||
      Object.keys(outputSpan).sort().join(",")!=="lengthWord,startWord,statusWord,successValue"||
      [outputSpan.statusWord,outputSpan.startWord,outputSpan.lengthWord].some(v=>!Number.isInteger(v)||v<0||v>0x1ffffffd)||
      new Set([outputSpan.statusWord,outputSpan.startWord,outputSpan.lengthWord]).size!==3||
      !Number.isInteger(outputSpan.successValue)||outputSpan.successValue<0||outputSpan.successValue>0xffffffff)
      fail("invalid packed byte span projection");
    outputSpan={...outputSpan,minimumBytes:4*(1+Math.max(outputSpan.statusWord,outputSpan.startWord,outputSpan.lengthWord))};
  }
  const regionParameters=program.functions.filter(f=>reachable.has(f.name)).flatMap(f=>f.parameters).filter(p=>collection(p.type));
  const textRegions=regionParameters.length>0&&regionParameters.every(p=>p.type==="text");
  const literal=n=>({op:"literal",type:"int",value:String(n)});
  function project(roots){
    // The GS record compiler already has native UTF-16 region operations,
    // including counted equality, concatenation and slices. Preserve the
    // canonical text type for text-only region programs instead of
    // translating every expression into a second integer-sequence dialect.
    if(textRegions)return roots;
    return mapNativeExpressionGraph(roots,(e,args)=>{
      if(e.op==="text_len")return {op:"ints_len",type:"int",args};
      if(e.op==="text_at")return {op:"ints_get",type:"int",args:[...args,literal(-1)]};
      if(e.type==="text"&&e.op!=="var")fail("text construction requires a variable-length region");
      if(e.op==="fold"&&e.args[0]?.type==="text")fail("text fold needs an explicit counted region projection");
      return {...e,type:projectType(e.type),...(args?{args}:{})};
    });
  }
  const declarations=program.functions.filter(f=>reachable.has(f.name)).map(f=>({
    name:f.name,parameters:f.parameters.map(p=>({name:p.name,type:textRegions?p.type:projectType(p.type)})),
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
    relocatable:true,multiRegion:true,entryDomains:{[name]:domains,...(guardName?{[guardName]:domains}:{})},registerAllocation,cryptoAcceleration,memoryChecks,vectorization,loopFusion,minimumRecords,...(preciseDomains?{preciseDomains:true}:{}),
    ...(recordExtent===undefined?{}:{minimumRecords:recordExtent,maximumRecords:recordExtent})};
  const scalarKernel=compileNativeRecordBuffer(projected,{...options,target:"x86_64-sysv"}),
    kernel=projectNativeRecordCrypto(program,fn,scalarKernel,{kind,recordExtent,cryptoAcceleration,domains});
  const headerBytes=(regions.length+scalars.length)*8,vectorBytes=(regions.length*2+scalars.length)*8;
  const responseOffset=Math.ceil((headerBytes+vectorBytes)/16)*16;
  // The last, immutable input may be a borrowed file region. The
  // private arena owns all earlier regions; the file replaces only the
  // page-aligned suffix of that reserved address range.
  let mapped;
  if(fileRegion!==undefined){
    if(!resident||regions.length<2||kind==="safe64"||!fileRegion||typeof fileRegion!=="object")
      fail("invalid borrowed file region");
    const ownedPages=Math.ceil(resident.capacityBytes/4096)*4096;
    if(fileRegion.dynamic===true&&Object.keys(fileRegion).length===1){
      if(recordExtent!==undefined||ownedPages>=0xffffffff-4096)
        fail("invalid dynamic file region capacity");
      const boot=responseOffset+16;
      mapped={dynamic:true,ownedPages,bootBytes:16,bootOffset:boot,recordsAt:boot+8,mapOffsetAt:boot+16,
        mapBytesAt:boot+24,baseAt:boot+32,arenaAt:boot+40,endAt:boot+48,statOffset:boot+56};
    }else{
    if(Object.keys(fileRegion).sort().join(",")!=="offset,records"||
      !Number.isSafeInteger(fileRegion.offset)||fileRegion.offset<0||
      !Number.isSafeInteger(fileRegion.records)||fileRegion.records<1||
      fileRegion.records>Math.floor(0xffffffff/width))
      fail("invalid borrowed file region");
    const {offset,records}=fileRegion,mapOffset=Math.floor(offset/4096)*4096,delta=offset-mapOffset,
      mapBytes=delta+records*width,
      base=ownedPages+delta,arenaBytes=ownedPages+mapBytes,end=offset+records*width;
    if(!Number.isSafeInteger(end)||arenaBytes>0xffffffff||
      recordExtent!==undefined&&recordExtent!==records)
      fail("borrowed file region exceeds address domain");
    mapped={offset,records,mapOffset,mapBytes,ownedPages,base,arenaBytes,end,statOffset:responseOffset+16};
    }
  }
  const frameBytes=responseOffset+(resident===undefined?0:16)+(mapped?(mapped.dynamic?208:144):0);
  if(!Number.isSafeInteger(frameBytes)||frameBytes>0x7ffffff0)fail("entry frame exceeds machine displacement");
  return {program,fn,projected,guardName,regions,scalars,kind,width,domains,options,kernel,headerBytes,vectorBytes,frameBytes,outputSlice,outputSpan,zeroOwned,recordExtent,cryptoAcceleration,resident,responseOffset,mapped};
}

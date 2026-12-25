import { nativeFunctions as elf } from '../scripts/legacy-archive/generated/native-elf.mjs';
import { nativeFunctions as gs } from '../scripts/legacy-archive/generated/native-elf-record.mjs';
import { buildNativeLinuxElf, createLinuxTemplateLinker } from './native-machine-linux.mjs';
import { checkLinuxRegionImage } from './native-machine-linux-regions-verify.mjs';
import { validateNativeProgram, nativeDependencies } from './native-language.mjs';
import { mapNativeExpressionGraph } from './native-expression-graph.mjs';
import { compileNativeRecordBuffer, projectNativeRecordCrypto } from './native-record-buffer.mjs';

// Standalone dynamic collection/text deployment using the canonical
// record compiler and the GS-owned entry protocol. No native toolchain.

export function compileNativeLinuxRegions(input,name,options={}){
  const plan=linuxRegionPlan(input,name,options),image=linkLinuxRegionPlan(plan,options);
  return {image,manifest:checkLinuxRegionImage(plan,image,{isolate:options.isolate})};
}

// One physical transport and memory owner for both machine projections.
export function linkLinuxRegionPlan(plan,options={}){
  const {fn,guardName,regions,scalars,width,kernel,headerBytes,frameBytes,borrowed,outputSlice,outputSpan,zeroOwned,resident,responseOffset,mapped}=plan;
  const link=createLinuxTemplateLinker(),{emit,mark}=link;
  const reject="reject",ioFailure="io",allocationFailure="allocation",next="next",clean="clean",
    frameReject=resident?"frameReject":reject;
  function transfer(fd,dynamic){
    const loop=Symbol(),done=Symbol();
    if(dynamic)emit(gs.record_empty(),done);
    emit(gs.record_fd(),fd);mark(loop);
    emit(gs.record_io(),fd,loop,ioFailure,loop);
    if(dynamic)mark(done);
  }
  function reply(status,scalar=false,span=false){
    if(!resident){transfer(1,!scalar);return;}
    if(span)emit(gs.record_span_save());
    emit(gs.record_resident_reply(),responseOffset,status,responseOffset+8,responseOffset);
    transfer(1,false);
    if(status===0){emit(span?gs.record_span_payload():gs.record_resident_payload(scalar));transfer(1,true);}
  }
  function wipe(){emit(gs.record_resident_wipe(),mapped?.dynamic?responseOffset+16:frameBytes,next);}
  const stream=borrowed?.output;
  function invoke(label,element=false){
    if(borrowed){
      for(const lane of borrowed.lanes)
        emit(gs.record_register_lane(BigInt(lane.register),lane.pointer),lane.offset);
      if(element)emit(gs.record_register_lane(BigInt(stream.indexRegister),false),stream.indexOffset);
      emit(gs.record_register_call(),label);
    }else if(mapped?.dynamic)emit(gs.record_dynamic_file_call(),mapped.arenaAt,headerBytes,label,frameReject);
    else if(mapped)emit(gs.record_file_call(),mapped.arenaBytes,headerBytes,label,frameReject);
    else emit(gs.record_call(),headerBytes,label,frameReject);
  }
  function streamResult(){
    if(stream.kind==="spans"){
      emit(gs.record_store(),stream.countOffset);
      emit(gs.record_stream_zero(),stream.usedOffset);
      for(const span of stream.spans){
        const region=regions[span.region],count=borrowed.lanes.find(l=>l.parameter===region.name&&l.kind==="count");
        invoke(span.startName);emit(gs.record_store(),span.startOffset);
        if(span.countName){invoke(span.countName);emit(gs.record_store(),span.lengthOffset);}
        emit(gs.record_register_lane(0n,false),span.startOffset);
        emit(gs.record_register_lane(2n,false),count.offset);
        emit(gs.record_stream_span_check(),frameReject,span.lengthOffset,frameReject,stream.usedOffset);
      }
      emit(gs.record_stream_span_total(),stream.countOffset,stream.usedOffset,frameReject);
    }
    emit(gs.record_stream_header(),frameReject,stream.countOffset,stream.countOffset);
    transfer(1,false);
    if(stream.kind==="spans"){
      for(const span of stream.spans){
        const region=regions[span.region],ptr=borrowed.lanes.find(l=>l.parameter===region.name&&l.pointer);
        emit(gs.record_register_lane(6n,true),ptr.offset);
        emit(gs.record_register_lane(0n,false),span.startOffset);
        emit(gs.record_register_lane(2n,false),span.lengthOffset);
        emit(gs.record_stream_span_address(BigInt(stream.width)));
        emit(gs.record_stream_direct(BigInt(stream.width)));transfer(1,true);
      }
      return;
    }
    if(stream.kind!=="stream"){
      for(const seg of stream.segments){
        if(typeof seg==="number"){
          const region=regions[seg],ptr=borrowed.lanes.find(l=>l.parameter===region.name&&l.pointer),
            count=borrowed.lanes.find(l=>l.parameter===region.name&&l.kind==="count");
          emit(gs.record_register_lane(6n,true),ptr.offset);
          emit(gs.record_register_lane(2n,false),count.offset);
          emit(gs.record_stream_direct(BigInt(stream.width)));transfer(1,true);
        }else{
          emit([0x48n,0x8dn,0x35n,-2n,0xban,-1n],seg.label,seg.bytes.length);
          transfer(1,false);
        }
      }
      return;
    }
    emit(gs.record_stream_zero(),stream.indexOffset);emit(gs.record_stream_zero(),stream.usedOffset);
    const loop=Symbol(),tail=Symbol();
    mark(loop);emit(gs.record_stream_cursor(),stream.indexOffset,stream.countOffset,tail);
    invoke("element",true);
    emit(gs.record_stream_cell(BigInt(stream.width)),...(stream.width===2?[frameReject]:[]),
      stream.usedOffset,stream.bufferOffset);
    emit(gs.record_stream_advance(BigInt(stream.width)),stream.indexOffset,stream.usedOffset,stream.bufferBytes,loop);
    emit(gs.record_stream_flush(),stream.bufferOffset,stream.usedOffset);transfer(1,true);
    emit(gs.record_stream_zero(),stream.usedOffset);emit(gs.record_jump(),loop);
    mark(tail);emit(gs.record_stream_flush(),stream.bufferOffset,stream.usedOffset);transfer(1,true);
  }
  const stages=[
    ()=>{
      emit(gs.record_frame(),frameBytes);
      if(resident){
        if(mapped?.dynamic){
          const stat=Symbol();
          emit(gs.record_dynamic_file_boot(),mapped.bootOffset,mapped.bootBytes);transfer(0,false);
          emit(gs.record_dynamic_file_geometry(),mapped.recordsAt,reject,Math.floor(0xffffffff/width),reject,
            Math.log2(width),mapped.bootOffset,reject,mapped.endAt,mapped.bootOffset,mapped.mapOffsetAt,mapped.bootOffset,
            mapped.mapBytesAt,mapped.ownedPages,mapped.baseAt,mapped.ownedPages,reject,mapped.arenaAt);
          mark(stat);emit(gs.record_dynamic_file_stat(),mapped.statOffset,stat,reject,mapped.statOffset+24,
            reject,mapped.endAt,mapped.statOffset+48,reject);
          emit(gs.record_dynamic_file_allocate(),mapped.arenaAt);emit(gs.record_map(),allocationFailure);
          emit(gs.record_dynamic_file_map(),mapped.ownedPages,mapped.mapBytesAt,mapped.mapOffsetAt,allocationFailure,allocationFailure);
        }else if(mapped){
          const words=value=>[value%4294967296,Math.floor(value/4294967296)],stat=Symbol();
          mark(stat);emit(gs.record_file_stat(),mapped.statOffset,stat,reject,mapped.statOffset+24,
            reject,...words(mapped.end),mapped.statOffset+48,reject);
          emit(gs.record_resident_allocate(),mapped.arenaBytes);emit(gs.record_map(),allocationFailure);
          emit(gs.record_file_map(),mapped.ownedPages,mapped.mapBytes,...words(mapped.mapOffset),
            allocationFailure,allocationFailure);
        }else{
          emit(gs.record_resident_allocate(),resident.capacityBytes);emit(gs.record_map(),allocationFailure);
        }
        mark(next);emit(gs.record_header(),headerBytes);
        const loop=Symbol(),advance=Symbol();emit(gs.record_fd(),0);mark(loop);
        emit(gs.record_resident_read(),loop,ioFailure,advance,headerBytes,clean,ioFailure);
        mark(advance);emit(gs.record_resident_advance(),loop);
      }else if(headerBytes){emit(gs.record_header(),headerBytes);transfer(0,false);}
    },
    ()=>{
      emit(gs.record_init());
      for(let i=0;i<regions.length;i++){
        emit(gs.record_load(),i*8);
        if(mapped&&i===regions.length-1){
          if(mapped.dynamic){
            emit(gs.record_dynamic_file_count(),mapped.recordsAt,reject);
            emit(gs.record_store(),headerBytes+i*16);
            emit(gs.record_load(),mapped.baseAt);
          }else{
            emit(gs.record_extent(),mapped.records,reject);
            emit(gs.record_store(),headerBytes+i*16);
            emit(gs.record_file_offset(),mapped.base);
          }
          emit(gs.record_store(),headerBytes+i*16+8);
          continue;
        }
        if(plan.recordExtent!==undefined)emit(gs.record_extent(),plan.recordExtent,reject);
        emit(gs.record_region(),reject,headerBytes+i*16,headerBytes+i*16+8,Math.log2(borrowed?regions[i].width:width),reject);
        if(!i)emit(gs.record_first());
      }
      for(let i=0;i<scalars.length;i++){
        emit(gs.record_load(),(regions.length+i)*8);
        if(scalars[i].type==="bool")emit(gs.record_bool(),reject);
        emit(gs.record_store(),headerBytes+regions.length*16+i*8);
      }
    },
    ()=>{if(!borrowed||regions.length){if(resident)emit(gs.record_resident_capacity(),resident.capacityBytes,reject);else emit(gs.record_map(),allocationFailure);}},
    ()=>{if(!borrowed||regions.length){emit(zeroOwned?gs.record_read_tail():gs.record_payload(false));transfer(0,true);}},
    ()=>{
      if(plan.kind==="safe64"){
        const loop=Symbol(),done=Symbol();
        emit(gs.record_safe64_begin(),done);mark(loop);
        emit(gs.record_safe64_next(),frameReject,frameReject,loop);mark(done);
      }
      if(guardName){invoke("guard");emit(gs.record_admit(),frameReject);}
      invoke("kernel");
    },
    ()=>{
      if(stream){streamResult();}
      else if(outputSlice){
        const {minimumBytes,statusWord,successValue,startWord,lengthWord}=outputSlice,loop=Symbol(),done=Symbol();
        emit(gs.record_slice_bounds(),minimumBytes,frameReject,4*statusWord,successValue,frameReject,
          4*startWord,4*lengthWord,frameReject,frameReject,done);
        mark(loop);emit(gs.record_slice_byte(),frameReject,loop);mark(done);emit(gs.record_slice_end());
        reply(0);
      }else if(outputSpan){
        const {minimumBytes,statusWord,successValue,startWord,lengthWord}=outputSpan;
        emit(gs.record_span_bounds(),minimumBytes,frameReject,4*statusWord,successValue,frameReject,
          4*startWord,4*lengthWord,frameReject,frameReject);
        reply(0,false,true);
      }else if(fn.resultType==="ints"){emit(gs.record_payload(true));reply(0);}
      else{emit(gs.record_result());emit(gs.record_header(),8);reply(0,true);}
    },
    ()=>{if(resident){wipe();mark(clean);}emit(elf.elf_exit(0n));},
    ()=>{mark(ioFailure);emit(elf.elf_exit(2n));},
    ()=>{mark(reject);emit(elf.elf_exit(3n));},
    ()=>{mark(allocationFailure);emit(elf.elf_exit(4n));}
  ];
  for(const op of gs.record_plan()){
    const stage=stages[Number(op)];
    if(!stage)throw new Error("Unknown GS record entry operation");
    stage();
  }
  if(resident){mark(frameReject);emit(gs.record_resident_no_payload());reply(3);wipe();}
  if(stream?.literals?.length){
    for(const lit of stream.literals){mark(lit.label);link.append(lit.bytes);}
  }
  if(guardName)mark("guard",kernel.entrypoints[guardName]);
  mark("kernel",kernel.entrypoints[fn.name]);
  if(stream?.kind==="stream")mark("element",kernel.entrypoints[stream.elementName]);
  if(stream?.kind==="spans")for(const demand of stream.demandNames.slice(1))mark(demand,kernel.entrypoints[demand]);
  link.append(kernel.bytes);
  const effectWords=mapped?[
    ...elf.elf_effect_filter(true,false).slice(0,-12),
    ...(mapped.dynamic?gs.record_dynamic_file_effect_rules():
      gs.record_file_effect_rules(BigInt(mapped.mapBytes),BigInt(mapped.mapOffset%4294967296),BigInt(Math.floor(mapped.mapOffset/4294967296)))),
    ...elf.elf_effect_filter(true,false).slice(-12)]:undefined;
  return buildNativeLinuxElf(link.finish(),{isolate:options.isolate,memory:true,effectWords});
}

// --- Merged from src/native-machine-linux-regions.mjs (GS-CODE-RETIRE-ROOT-MJS-MASS-CLUSTER-R12) ---
// Text-only region programs retain their canonical GS text type through
// the record compiler. Its counted UTF-16 operations compare independent
// dynamic regions and compose slices/concatenations without host strings.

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

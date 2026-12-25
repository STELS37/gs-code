// Standalone dynamic collection/text deployment using the canonical
// record compiler and the GS-owned entry protocol. No native toolchain.
import {nativeFunctions as elf} from "../scripts/legacy-archive/generated/native-elf.mjs";
import {nativeFunctions as gs} from "../scripts/legacy-archive/generated/native-elf-record.mjs";
import {linuxRegionPlan} from "./native-machine-linux-regions-domain.mjs";
import {buildNativeLinuxElf,createLinuxTemplateLinker} from "./native-machine-linux-container.mjs";
import {checkLinuxRegionImage} from "./native-machine-linux-regions-verify.mjs";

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

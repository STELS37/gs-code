// Standalone dynamic collection/text deployment using the canonical
// record compiler and the GS-owned entry protocol. No native toolchain.
import {nativeFunctions as elf} from "./generated/native-elf.mjs";
import {nativeFunctions as gs} from "./generated/native-elf-record.mjs";
import {linuxRegionPlan} from "./native-machine-linux-regions-domain.mjs";
import {buildNativeLinuxElf,createLinuxTemplateLinker} from "./native-machine-linux-container.mjs";
import {checkLinuxRegionImage} from "./native-machine-linux-regions-verify.mjs";

export function compileNativeLinuxRegions(input,name,options={}){
  const plan=linuxRegionPlan(input,name,options),image=linkLinuxRegionPlan(plan,options);
  return {image,manifest:checkLinuxRegionImage(plan,image,{isolate:options.isolate})};
}

// One physical transport and memory owner for both machine projections.
export function linkLinuxRegionPlan(plan,options={}){
  const {fn,guardName,regions,scalars,width,kernel,headerBytes,frameBytes,borrowed,outputSlice,zeroOwned}=plan;
  const link=createLinuxTemplateLinker(),{emit,mark}=link;
  const reject="reject",ioFailure="io",allocationFailure="allocation";
  function transfer(fd,dynamic){
    const loop=Symbol(),done=Symbol();
    if(dynamic)emit(gs.record_empty(),done);
    emit(gs.record_fd(),fd);mark(loop);
    emit(gs.record_io(),fd,loop,ioFailure,loop);
    if(dynamic)mark(done);
  }
  const stream=borrowed?.output;
  function invoke(label,element=false){
    if(borrowed){
      for(const lane of borrowed.lanes)
        emit(gs.record_register_lane(BigInt(lane.register),lane.pointer),lane.offset);
      if(element)emit(gs.record_register_lane(BigInt(stream.indexRegister),false),stream.indexOffset);
      emit(gs.record_register_call(),label);
    }else emit(gs.record_call(),headerBytes,label,reject);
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
        emit(gs.record_stream_span_check(),reject,span.lengthOffset,reject,stream.usedOffset);
      }
      emit(gs.record_stream_span_total(),stream.countOffset,stream.usedOffset,reject);
    }
    emit(gs.record_stream_header(),reject,stream.countOffset,stream.countOffset);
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
      for(const index of stream.segments){
        const region=regions[index],ptr=borrowed.lanes.find(l=>l.parameter===region.name&&l.pointer),
          count=borrowed.lanes.find(l=>l.parameter===region.name&&l.kind==="count");
        emit(gs.record_register_lane(6n,true),ptr.offset);
        emit(gs.record_register_lane(2n,false),count.offset);
        emit(gs.record_stream_direct(BigInt(stream.width)));transfer(1,true);
      }
      return;
    }
    emit(gs.record_stream_zero(),stream.indexOffset);emit(gs.record_stream_zero(),stream.usedOffset);
    const loop=Symbol(),tail=Symbol();
    mark(loop);emit(gs.record_stream_cursor(),stream.indexOffset,stream.countOffset,tail);
    invoke("element",true);
    emit(gs.record_stream_cell(BigInt(stream.width)),...(stream.width===2?[reject]:[]),
      stream.usedOffset,stream.bufferOffset);
    emit(gs.record_stream_advance(BigInt(stream.width)),stream.indexOffset,stream.usedOffset,stream.bufferBytes,loop);
    emit(gs.record_stream_flush(),stream.bufferOffset,stream.usedOffset);transfer(1,true);
    emit(gs.record_stream_zero(),stream.usedOffset);emit(gs.record_jump(),loop);
    mark(tail);emit(gs.record_stream_flush(),stream.bufferOffset,stream.usedOffset);transfer(1,true);
  }
  const stages=[
    ()=>{emit(gs.record_frame(),frameBytes);if(headerBytes){emit(gs.record_header(),headerBytes);transfer(0,false);}},
    ()=>{
      emit(gs.record_init());
      for(let i=0;i<regions.length;i++){
        emit(gs.record_load(),i*8);
        emit(gs.record_region(),reject,headerBytes+i*16,headerBytes+i*16+8,Math.log2(borrowed?regions[i].width:width),reject);
        if(!i)emit(gs.record_first());
      }
      for(let i=0;i<scalars.length;i++){
        emit(gs.record_load(),(regions.length+i)*8);
        if(scalars[i].type==="bool")emit(gs.record_bool(),reject);
        emit(gs.record_store(),headerBytes+regions.length*16+i*8);
      }
    },
    ()=>{if(!borrowed||regions.length)emit(gs.record_map(),allocationFailure);},
    ()=>{if(!borrowed||regions.length){emit(zeroOwned?gs.record_read_tail():gs.record_payload(false));transfer(0,true);}},
    ()=>{
      if(guardName){invoke("guard");emit(gs.record_admit(),reject);}
      invoke("kernel");
    },
    ()=>{
      if(stream){streamResult();}
      else if(outputSlice){
        const {minimumBytes,statusWord,successValue,startWord,lengthWord}=outputSlice,loop=Symbol(),done=Symbol();
        emit(gs.record_slice_bounds(),minimumBytes,reject,4*statusWord,successValue,reject,
          4*startWord,4*lengthWord,reject,reject,done);
        mark(loop);emit(gs.record_slice_byte(),reject,loop);mark(done);emit(gs.record_slice_end());
        transfer(1,true);
      }else if(fn.resultType==="ints"){emit(gs.record_payload(true));transfer(1,true);}
      else{emit(gs.record_result());emit(gs.record_header(),8);transfer(1,false);}
    },
    ()=>emit(elf.elf_exit(0n)),
    ()=>{mark(ioFailure);emit(elf.elf_exit(2n));},
    ()=>{mark(reject);emit(elf.elf_exit(3n));},
    ()=>{mark(allocationFailure);emit(elf.elf_exit(4n));}
  ];
  for(const op of gs.record_plan()){
    const stage=stages[Number(op)];
    if(!stage)throw new Error("Unknown GS record entry operation");
    stage();
  }
  if(guardName)mark("guard",kernel.entrypoints[guardName]);
  mark("kernel",kernel.entrypoints[fn.name]);
  if(stream?.kind==="stream")mark("element",kernel.entrypoints[stream.elementName]);
  if(stream?.kind==="spans")for(const demand of stream.demandNames.slice(1))mark(demand,kernel.entrypoints[demand]);
  link.append(kernel.bytes);
  return buildNativeLinuxElf(link.finish(),{isolate:options.isolate,memory:true});
}

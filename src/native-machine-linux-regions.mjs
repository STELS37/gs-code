// Standalone dynamic collection/text deployment using the canonical
// record compiler and the GS-owned entry protocol. No native toolchain.
import {nativeFunctions as elf} from "./generated/native-elf.mjs";
import {nativeFunctions as gs} from "./generated/native-elf-record.mjs";
import {linuxRegionPlan} from "./native-machine-linux-regions-domain.mjs";
import {buildNativeLinuxElf,createLinuxTemplateLinker} from "./native-machine-linux-container.mjs";
import {checkLinuxRegionImage} from "./native-machine-linux-regions-verify.mjs";

export function compileNativeLinuxRegions(input,name,options={}){
  const plan=linuxRegionPlan(input,name,options);
  const {fn,guardName,regions,scalars,width,kernel,headerBytes,frameBytes,outputSlice,zeroOwned}=plan;
  const link=createLinuxTemplateLinker(),{emit,mark}=link;
  const reject="reject",ioFailure="io",allocationFailure="allocation";
  function transfer(fd,dynamic){
    const loop=Symbol(),done=Symbol();
    if(dynamic)emit(gs.record_empty(),done);
    emit(gs.record_fd(),fd);mark(loop);
    emit(gs.record_io(),fd,loop,ioFailure,loop);
    if(dynamic)mark(done);
  }
  const stages=[
    ()=>{emit(gs.record_frame(),frameBytes);emit(gs.record_header(),headerBytes);transfer(0,false);},
    ()=>{
      emit(gs.record_init());
      for(let i=0;i<regions.length;i++){
        emit(gs.record_load(),i*8);
        emit(gs.record_region(),reject,headerBytes+i*16,headerBytes+i*16+8,Math.log2(width),reject);
        if(!i)emit(gs.record_first());
      }
      for(let i=0;i<scalars.length;i++){
        emit(gs.record_load(),(regions.length+i)*8);
        if(scalars[i].type==="bool")emit(gs.record_bool(),reject);
        emit(gs.record_store(),headerBytes+regions.length*16+i*8);
      }
    },
    ()=>emit(gs.record_map(),allocationFailure),
    ()=>{emit(zeroOwned?gs.record_read_tail():gs.record_payload(false));transfer(0,true);},
    ()=>{
      if(guardName){emit(gs.record_call(),headerBytes,"guard",reject);emit(gs.record_admit(),reject);}
      emit(gs.record_call(),headerBytes,"kernel",reject);
    },
    ()=>{
      if(outputSlice){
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
  mark("kernel",kernel.entrypoints[name]);link.append(kernel.bytes);
  const image=buildNativeLinuxElf(link.finish());
  const manifest=checkLinuxRegionImage(plan,image);
  return {image,manifest};
}

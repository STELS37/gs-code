// One native process, one anonymous arena, two canonical GS entry calls.
// The lexical trace is fused into token production. The parser consumes
// the compacted tokens in place; no intermediate serialization occurs.
import {nativeFunctions as gs} from "./generated/native-elf-record.mjs";
import {nativeFunctions as elf} from "./generated/native-elf.mjs";
import {buildNativeLinuxElf,createLinuxTemplateLinker} from "./native-machine-linux-container.mjs";
import {frontendFrame as f,linuxFrontendPlan,nativeFrontendProgram} from "./native-machine-linux-frontend-plan.mjs";
import {checkLinuxFrontendImage} from "./native-machine-linux-frontend-verify.mjs";

export function compileNativeLinuxFrontend(input,options={}){
  const plan=linuxFrontendPlan(input??nativeFrontendProgram(options.mode),options),{geometry:g,kernel,maximum,table,grammarWords,mode,entry}=plan;
  const link=createLinuxTemplateLinker(),{emit,mark}=link;
  const io="io",reject="reject",allocation="allocation",success="success",lexical="lexical",noNodes="noNodes",output="output",noSymbols="noSymbols",skipSymbolOutput="skipSymbolOutput";
  function transfer(fd,dynamic){
    const loop=Symbol(),done=Symbol();
    if(dynamic)emit(gs.record_empty(),done);
    emit(gs.record_fd(),fd);mark(loop);emit(gs.record_io(),fd,loop,io,loop);
    if(dynamic)mark(done);
  }
  function save(at){emit(gs.record_store(),at);}
  function load(at){emit(gs.record_load(),at);}
  function copy(from,to){load(from);save(to);}
  function constant(value,to){emit(gs.record_immediate(),value);save(to);}
  function affine(from,pair,to){
    emit(gs.record_affine(),from,...pair);
    if(to!==undefined)save(to);
  }
  function writeView(base,length){emit(gs.record_view(),base,length);transfer(1,true);}
  function writeHeader(base){emit(gs.record_view_fixed(),base,32);transfer(1,false);}
  function call(vector,name){emit(gs.record_call(),vector,name,reject);}
  const stages=[
    ()=>{
      emit(gs.record_frame(),f.bytes);emit(gs.record_header(),8);transfer(0,false);
      load(f.n);emit(gs.record_limit(),maximum,reject);
    },
    ()=>{
      affine(f.n,g.sourceBytes,f.sourceBytes);copy(f.sourceBytes,f.grammarBase);
      affine(f.n,g.tokenBase,f.tokenBase);affine(f.n,g.graphBase,f.graphBase);
      if(mode==="module"){
        affine(f.n,g.symbolBase,f.symbolBase);affine(f.n,g.lookupBase,f.lookupBase);
      }
      affine(f.n,g.totalBytes);emit(gs.record_total());
      const v=f.tokenVector;
      affine(f.n,g.tokenWords,v);copy(f.tokenBase,v+8);copy(f.n,v+16);
      constant(0,v+24);constant(grammarWords,v+32);copy(f.grammarBase,v+40);
    },
    ()=>{
      emit(gs.record_map(),allocation);
      emit(gs.record_view(),f.tokenVector+24,f.sourceBytes);transfer(0,true);
    },
    ()=>emit(gs.record_embed(),"grammar",f.grammarBase,grammarWords),
    ()=>{
      call(f.tokenVector,"frontend_tokens");
      emit(gs.record_word(),f.tokenBase,0);emit(gs.record_not_one(),lexical);
      emit(gs.record_word(),f.tokenBase,4);emit(gs.record_slot_limit(),f.n,reject);save(f.tokenCount);
    },
    ()=>{
      const v=f.graphVector;
      affine(f.tokenCount,g.graphWords,v);copy(f.graphBase,v+8);
      affine(f.tokenCount,g.tokenWords,v+16);copy(f.tokenBase,v+24);
      if(mode==="module"){copy(f.n,v+32);constant(0,v+40);}
      affine(f.tokenCount,g.tokenBytes,f.tokenBytes);call(v,entry);
      if(mode==="module"){
        emit(gs.record_word(),f.graphBase,0);emit(gs.record_not_one(),noSymbols);
        const s=f.symbolVector,d=f.lookupVector;
        affine(f.n,g.symbolWords,s);copy(f.symbolBase,s+8);
        copy(v+16,s+16);copy(f.tokenBase,s+24);copy(f.n,s+32);constant(0,s+40);
        call(s,"si_index");emit(gs.record_word(),f.symbolBase,0);emit(gs.record_not_one(),reject);
        affine(f.n,g.lookupWords,d);copy(f.lookupBase,d+8);copy(v,d+16);copy(f.graphBase,d+24);
        copy(s,d+32);copy(f.symbolBase,d+40);copy(f.tokenCount,d+48);
        call(d,"si_declarations");affine(f.tokenCount,g.symbolBytes,f.symbolBytes);
        mark(noSymbols);
      }
    },
    ()=>{
      emit(gs.record_word(),f.graphBase,0);emit(gs.record_not_one(),noNodes);
      affine(f.tokenCount,[2,0],f.nodeCount);
      emit(gs.record_word(),f.graphBase,12);
      if(mode==="expression")emit(gs.record_positive(),reject);
      emit(gs.record_slot_limit(),f.nodeCount,reject);save(f.nodeCount);
      affine(f.tokenCount,g.nodeStart);emit(gs.record_add_slot(),f.graphBase);save(f.grammarBase);
      affine(f.nodeCount,g.nodeBytes,f.sourceBytes);emit(gs.record_jump(),output);
      mark(noNodes);copy(f.graphBase,f.grammarBase);constant(0,f.sourceBytes);
      mark(output);
    },
    ()=>{
      writeView(f.tokenBase,f.tokenBytes);writeHeader(f.graphBase);
      writeView(f.grammarBase,f.sourceBytes);
      if(mode==="module"){
        emit(gs.record_word(),f.graphBase,0);emit(gs.record_not_one(),skipSymbolOutput);
        writeView(f.symbolBase,f.symbolBytes);writeHeader(f.lookupBase);mark(skipSymbolOutput);
      }
      emit(gs.record_jump(),success);
    },
    ()=>{mark(lexical);writeHeader(f.tokenBase);mark(success);},
    ()=>{
      emit(elf.elf_exit(0n));mark(io);emit(elf.elf_exit(2n));
      mark(reject);emit(elf.elf_exit(3n));mark(allocation);emit(elf.elf_exit(4n));
    },
    ()=>{
      for(const name of kernel.entries)mark(name,kernel.entrypoints[name]);
      link.append(kernel.bytes);mark("grammar");link.append(table);
    }
  ];
  for(const op of gs.record_frontend_plan()){
    const stage=stages[Number(op)];if(!stage)throw new Error("Unknown GS frontend entry operation");
    stage();
  }
  const image=buildNativeLinuxElf(link.finish());
  return {image,manifest:checkLinuxFrontendImage(plan,image)};
}

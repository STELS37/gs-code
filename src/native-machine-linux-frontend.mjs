// One native process, one anonymous arena, two canonical GS entry calls.
// The lexical trace is fused into token production. The parser consumes
// the compacted tokens in place; no intermediate serialization occurs.
import {nativeFunctions as gs} from "./generated/native-elf-record.mjs";
import {nativeFunctions as elf} from "./generated/native-elf.mjs";
import {buildNativeLinuxElf,createLinuxTemplateLinker} from "./native-machine-linux-container.mjs";
import {linuxFrontendPlan,nativeFrontendProgram} from "./native-machine-linux-frontend-plan.mjs";
import {checkLinuxFrontendImage} from "./native-machine-linux-frontend-verify.mjs";

export function compileNativeLinuxFrontend(input,options={}){
  const plan=linuxFrontendPlan(input??nativeFrontendProgram(options.mode),options),{geometry:g,kernel,maximum,table,grammarWords,mode,entry,frame:f}=plan;
  const compilerMode=mode==="compiler",moduleMode=mode!=="expression";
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
  function compileSource(){
    const v=f.graphVector,s=f.symbolVector,a=f.selectionVector,l=f.lowerVector,c=f.codeVector;
    // Select the entry before reusing the module region as an expression window.
    constant(24,a);copy(f.selectionBase,a+8);
    copy(v,a+16);copy(f.graphBase,a+24);copy(v+16,a+32);copy(f.tokenBase,a+40);
    copy(f.n,a+48);constant(0,a+56);copy(s,a+64);copy(f.symbolBase,a+72);
    copy(f.tokenCount,a+80);copy(f.ordinal,a+88);call(a,"sa_select");
    emit(gs.record_word(),f.selectionBase,0);emit(gs.record_not_one(),reject);
    emit(gs.record_word(),f.selectionBase,16);emit(gs.record_slot_limit(),f.tokenCount,reject);save(f.bodyStart);
    emit(gs.record_word(),f.selectionBase,20);emit(gs.record_slot_limit(),f.tokenCount,reject);save(f.bodyEnd);
    load(f.bodyEnd);emit(gs.record_sub_slot(),f.bodyStart);emit(gs.record_positive(),reject);save(f.bodyCount);
    affine(f.bodyCount,g.graphWords,v);copy(f.bodyStart,v+32);copy(f.bodyEnd,v+40);
    call(v,"pg_parse_window");
    emit(gs.record_word(),f.graphBase,0);emit(gs.record_not_one(),reject);

    // All source spans, identifier identities and parser records remain in the arena.
    affine(f.n,g.arithmeticWords,l);copy(f.arithmeticBase,l+8);
    copy(v,l+16);copy(f.graphBase,l+24);copy(v+16,l+32);copy(f.tokenBase,l+40);
    copy(f.n,l+48);constant(0,l+56);copy(s,l+64);copy(f.symbolBase,l+72);
    constant(24,l+80);copy(f.selectionBase,l+88);call(l,"sa_lower");
    emit(gs.record_word(),f.arithmeticBase,0);emit(gs.record_not_one(),reject);
    emit(gs.record_word(),f.arithmeticBase,8);emit(gs.record_positive(),reject);
    emit(gs.record_limit(),65536,reject);save(f.nodeCount);
    affine(f.n,g.codeWords,c);copy(f.codeBase,c+8);copy(l,c+16);copy(f.arithmeticBase,c+24);
    copy(f.nodeCount,c+32);affine(f.nodeCount,[3,32],c+40);
    emit(gs.record_word(),f.arithmeticBase,12);save(c+48);
    emit(gs.record_word(),f.arithmeticBase,16);save(c+56);call(c,"xc_build_scalar_window");
    emit(gs.record_word(),f.codeBase,36);emit(gs.record_positive(),reject);emit(gs.record_limit(),65536,reject);
    affine(f.n,g.codeBytes,f.codeBytes);
    emit(gs.record_select_region(),f.codeBase,f.codeBytes);
    const loop=Symbol(),done=Symbol();
    emit(gs.record_slice_bounds(),40,reject,0,1,reject,32,36,reject,reject,done);
    mark(loop);emit(gs.record_slice_byte(),reject,loop);mark(done);emit(gs.record_slice_end());
    transfer(1,true);
  }
  const stages=[
    ()=>{
      emit(gs.record_frame(),f.bytes);emit(gs.record_header(),compilerMode?16:8);transfer(0,false);
      if(compilerMode){copy(f.sourceBytes,f.ordinal);load(f.ordinal);emit(gs.record_limit(),maximum,reject);}
      load(f.n);emit(gs.record_limit(),maximum,reject);
    },
    ()=>{
      affine(f.n,g.sourceBytes,f.sourceBytes);copy(f.sourceBytes,f.grammarBase);
      affine(f.n,g.tokenBase,f.tokenBase);affine(f.n,g.graphBase,f.graphBase);
      if(moduleMode){
        affine(f.n,g.symbolBase,f.symbolBase);affine(f.n,g.lookupBase,f.lookupBase);
      }
      if(compilerMode){
        affine(f.n,g.selectionBase,f.selectionBase);affine(f.n,g.arithmeticBase,f.arithmeticBase);
        affine(f.n,g.codeBase,f.codeBase);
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
      emit(gs.record_word(),f.tokenBase,0);emit(gs.record_not_one(),compilerMode?reject:lexical);
      emit(gs.record_word(),f.tokenBase,4);emit(gs.record_slot_limit(),f.n,reject);save(f.tokenCount);
    },
    ()=>{
      const v=f.graphVector;
      affine(f.tokenCount,g.graphWords,v);copy(f.graphBase,v+8);
      affine(f.tokenCount,g.tokenWords,v+16);copy(f.tokenBase,v+24);
      if(moduleMode){copy(f.n,v+32);constant(0,v+40);}
      affine(f.tokenCount,g.tokenBytes,f.tokenBytes);call(v,entry);
      if(moduleMode){
        emit(gs.record_word(),f.graphBase,0);emit(gs.record_not_one(),compilerMode?reject:noSymbols);
        const s=f.symbolVector,d=f.lookupVector;
        affine(f.n,g.symbolWords,s);copy(f.symbolBase,s+8);
        copy(v+16,s+16);copy(f.tokenBase,s+24);copy(f.n,s+32);constant(0,s+40);
        call(s,"si_index");emit(gs.record_word(),f.symbolBase,0);emit(gs.record_not_one(),reject);
        affine(f.n,g.lookupWords,d);copy(f.lookupBase,d+8);copy(v,d+16);copy(f.graphBase,d+24);
        copy(s,d+32);copy(f.symbolBase,d+40);copy(f.tokenCount,d+48);
        call(d,"si_declarations");
        if(compilerMode){emit(gs.record_word(),f.lookupBase,0);emit(gs.record_not_one(),reject);}
        else{affine(f.tokenCount,g.symbolBytes,f.symbolBytes);mark(noSymbols);}
      }
    },
    ()=>{
      if(compilerMode){compileSource();return;}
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
      if(compilerMode)return;
      writeView(f.tokenBase,f.tokenBytes);writeHeader(f.graphBase);
      writeView(f.grammarBase,f.sourceBytes);
      if(mode==="module"){
        emit(gs.record_word(),f.graphBase,0);emit(gs.record_not_one(),skipSymbolOutput);
        writeView(f.symbolBase,f.symbolBytes);writeHeader(f.lookupBase);mark(skipSymbolOutput);
      }
      emit(gs.record_jump(),success);
    },
    ()=>{if(!compilerMode){mark(lexical);writeHeader(f.tokenBase);}mark(success);},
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

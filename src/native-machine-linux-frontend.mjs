import { nativeFunctions as gs } from "../scripts/legacy-archive/generated/native-elf-record.mjs";
import { nativeFunctions as elf } from "../scripts/legacy-archive/generated/native-elf.mjs";
import { buildNativeLinuxElf, createLinuxTemplateLinker } from "./native-machine-linux-container.mjs";
import { linuxFrontendPlan, nativeFrontendProgram } from "./native-machine-linux-frontend-plan.mjs";
import { checkLinuxFrontendImage } from "./native-machine-linux-frontend-verify.mjs";
import { nativeFunctions as command } from "../scripts/legacy-archive/generated/native-elf-command.mjs";

// One native process, one anonymous arena, two canonical GS entry calls.
// The lexical trace is fused into token production. The parser consumes
// the compacted tokens in place; no intermediate serialization occurs.

export function compileNativeLinuxFrontend(input,options={}){
  const plan=linuxFrontendPlan(input??nativeFrontendProgram(options.mode),options),{geometry:g,kernel,maximum,table,grammarWords,mode,entry,frame:f}=plan;
  const commandMode=mode==="compiler-command",unifiedMode=mode==="compiler-unified"||commandMode,observeMode=mode==="compiler-observe"||unifiedMode,regionMode=mode==="compiler-region",compilerMode=mode==="compiler"||observeMode||regionMode,moduleMode=mode!=="expression";
  if(commandMode&&options.isolate===true)throw new Error("GS command frontend uses the native file I/O boundary");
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
  const command=commandMode?linuxFrontendCommandEmitter(plan,link,{load,save,copy,constant,affine,call},{io,reject,allocation}):null;
  function compileSource(){
    const v=f.graphVector,s=f.symbolVector,a=f.selectionVector,l=f.lowerVector,c=f.codeVector,
      q=f.initVector,p=f.parseVector,k=f.collectVector,e=f.expansionVector;
    const collect=Symbol(),expand=Symbol();
    // Module inventory remains live while only reachable bodies are parsed.
    affine(f.n,g.inventoryWords,q);copy(f.inventoryBase,q+8);
    copy(v,q+16);copy(f.graphBase,q+24);copy(s,q+32);copy(f.symbolBase,q+40);
    copy(f.n,q+48);copy(f.ordinal,q+56);copy(f.observation,q+64);call(q,"sl_init");
    emit(gs.record_word(),f.inventoryBase,0);emit(gs.record_bool(),reject);
    affine(f.n,g.selectionWords,a);copy(f.selectionBase,a+8);copy(q,a+16);copy(f.inventoryBase,a+24);
    copy(v,a+32);copy(f.graphBase,a+40);copy(v+16,a+48);copy(f.tokenBase,a+56);
    copy(f.n,a+64);constant(unifiedMode?g.sourceBase[1]:0,a+72);copy(s,a+80);copy(f.symbolBase,a+88);copy(f.n,a+96);
    mark(collect);call(a,"sl_select");
    emit(gs.record_word(),f.selectionBase,0);emit(gs.record_not_one(),reject);
    emit(gs.record_word(),f.selectionBase,16);emit(gs.record_slot_limit(),f.tokenCount,reject);save(f.bodyStart);
    emit(gs.record_word(),f.selectionBase,20);emit(gs.record_slot_limit(),f.tokenCount,reject);save(f.bodyEnd);
    load(f.bodyEnd);emit(gs.record_sub_slot(),f.bodyStart);emit(gs.record_positive(),reject);save(f.bodyCount);
    affine(f.bodyCount,g.graphWords,p);copy(f.parseBase,p+8);
    copy(v+16,p+16);copy(f.tokenBase,p+24);copy(f.bodyStart,p+32);copy(f.bodyEnd,p+40);
    call(p,"pg_parse_window");emit(gs.record_word(),f.parseBase,0);emit(gs.record_not_one(),reject);
    affine(f.n,g.arithmeticWords,l);copy(f.arithmeticBase,l+8);
    copy(p,l+16);copy(f.parseBase,l+24);copy(v+16,l+32);copy(f.tokenBase,l+40);
    copy(f.n,l+48);constant(unifiedMode?g.sourceBase[1]:0,l+56);copy(s,l+64);copy(f.symbolBase,l+72);
    affine(f.n,g.selectionWords,l+80);copy(f.selectionBase,l+88);call(l,"sa_lower_template");
    emit(gs.record_word(),f.arithmeticBase,0);emit(gs.record_not_one(),reject);
    copy(q,k);copy(f.inventoryBase,k+8);copy(l,k+16);copy(f.arithmeticBase,k+24);
    affine(f.n,g.selectionWords,k+32);copy(f.selectionBase,k+40);copy(f.n,k+48);call(k,"sl_collect");
    emit(gs.record_word(),f.inventoryBase,0);emit(gs.record_bool(),reject);emit(gs.record_admit(),collect);

    // The framed compiler can hand the next compilation stage the native
    // unprojected declaration inventory, in its existing arena. No
    // scalar specialization, byte emission or host typed input is needed.
    const inventoryDone=unifiedMode&&!commandMode?Symbol():null;
    if(inventoryDone){
      const inventory=Symbol(),regular=Symbol();
      load(f.encoding);emit(gs.record_limit(),5,inventory);emit(gs.record_jump(),regular);
      mark(inventory);affine(f.n,g.inventoryExportWords,l);copy(f.arithmeticBase,l+8);
      copy(q,l+16);copy(f.inventoryBase,l+24);copy(f.n,l+32);call(l,"sl_inventory_export");
      emit(gs.record_word(),f.arithmeticBase,4);emit(gs.record_not_one(),reject);
      emit(gs.record_word(),f.arithmeticBase,20);emit(gs.record_positive(),reject);
      emit(gs.record_slot_limit(),l,reject);save(f.nodeCount);
      affine(f.nodeCount,[4,0],f.codeBytes);writeView(f.arithmeticBase,f.codeBytes);
      emit(gs.record_jump(),inventoryDone);mark(regular);
    }

    // Specialization advances in bounded native chunks until the actual
    // reachable graph is complete. No host graph materialization is needed.
    affine(f.n,g.expansionWords,e);copy(f.expansionBase,e+8);copy(q,e+16);
    copy(f.inventoryBase,e+24);copy(f.n,e+32);call(e,"sl_expand_init");
    emit(gs.record_word(),f.expansionBase,0);emit(gs.record_bool(),reject);
    mark(expand);call(e,"sl_expand_chunk");
    emit(gs.record_word(),f.expansionBase,0);emit(gs.record_bool(),reject);emit(gs.record_admit(),expand);
    emit(gs.record_word(),f.expansionBase,8);emit(gs.record_positive(),reject);
    emit(gs.record_limit(),65536,reject);save(f.nodeCount);
    affine(f.n,g.codeWords,c);copy(f.codeBase,c+8);copy(e,c+16);copy(f.expansionBase,c+24);
    copy(f.nodeCount,c+32);affine(f.nodeCount,[3,32],c+40);
    emit(gs.record_word(),f.expansionBase,12);save(c+48);
    emit(gs.record_word(),f.expansionBase,16);save(c+56);call(c,"xc_build_scalar_window");
    emit(gs.record_word(),f.codeBase,36);emit(gs.record_positive(),reject);emit(gs.record_limit(),65536,reject);
    affine(f.n,g.codeBytes,f.codeBytes);
    if(unifiedMode){
      const linked=Symbol(),output=Symbol(),isolated=Symbol(),ready=Symbol(),w=f.linkVector;
      load(f.encoding);emit(gs.record_limit(),1,linked);emit(gs.record_jump(),output);
      mark(linked);constant(g.linkWords[1],w);copy(f.expansionBase,w+8);
      copy(c,w+16);copy(f.codeBase,w+24);copy(q,w+32);copy(f.inventoryBase,w+40);
      copy(v,w+48);copy(f.graphBase,w+56);copy(v+16,w+64);copy(f.tokenBase,w+72);
      copy(f.n,w+80);constant(g.sourceBase[1],w+88);copy(f.n,w+96);
      load(f.encoding);emit(gs.record_limit(),3,isolated);constant(0,w+104);emit(gs.record_jump(),ready);
      mark(isolated);constant(1,w+104);mark(ready);call(w,"ci_link");
      emit(gs.record_word(),f.expansionBase,0);emit(gs.record_not_one(),reject);
      copy(f.expansionBase,f.codeBase);constant(g.linkBytes[1],f.codeBytes);
      mark(output);
    }
    emit(gs.record_select_region(),f.codeBase,f.codeBytes);
    const loop=Symbol(),done=Symbol();
    emit(gs.record_slice_bounds(),40,reject,0,1,reject,32,36,reject,reject,done);
    mark(loop);emit(gs.record_slice_byte(),reject,loop);mark(done);emit(gs.record_slice_end());
    transfer(1,true);if(inventoryDone)mark(inventoryDone);
  }
  const stages=[
    ()=>{
      emit(gs.record_frame(),f.bytes);
      if(commandMode)command.input();
      else{
      emit(gs.record_header(),unifiedMode?32:observeMode?24:compilerMode?16:8);transfer(0,false);
      if(compilerMode){copy(f.sourceBytes,f.ordinal);load(f.ordinal);emit(gs.record_limit(),maximum,reject);
        if(observeMode){
          copy(f.grammarBase,f.observation);load(f.observation);
          if(unifiedMode){
            // The two existing GS selectors are signed -1 (scalar) and
            // -2 (region); all other admitted selectors are coordinates.
            const special=Symbol(),accepted=Symbol();
            emit(gs.record_limit(),maximum,special);emit(gs.record_jump(),accepted);
            mark(special);emit(gs.record_limit(),0xfffffffd,accepted);emit(gs.record_jump(),reject);
            mark(accepted);
          }else emit(gs.record_limit(),maximum,reject);
        }
        else constant(regionMode?0xfffffffe:0xffffffff,f.observation);
        if(unifiedMode){
          copy(f.tokenBase,f.encoding);load(f.encoding);emit(gs.record_limit(),7,reject);
          const inventory=Symbol(),valid=Symbol(),done=Symbol();
          emit(gs.record_limit(),5,inventory);emit(gs.record_jump(),done);
          mark(inventory);load(f.observation);emit(gs.record_limit(),0xfffffffe,valid);
          emit(gs.record_jump(),reject);mark(valid);constant(0xfffffffd,f.observation);mark(done);
        }
      }
      }
      load(f.n);emit(gs.record_limit(),maximum,reject);
    },
    ()=>{
      affine(f.n,g.sourceBytes,f.sourceBytes);
      if(unifiedMode)affine(f.n,g.grammarBase,f.grammarBase);else copy(f.sourceBytes,f.grammarBase);
      affine(f.n,g.tokenBase,f.tokenBase);affine(f.n,g.graphBase,f.graphBase);
      if(moduleMode){
        affine(f.n,g.symbolBase,f.symbolBase);affine(f.n,g.lookupBase,f.lookupBase);
      }
      if(compilerMode){
        affine(f.n,g.selectionBase,f.selectionBase);affine(f.n,g.arithmeticBase,f.arithmeticBase);
        affine(f.n,g.parseBase,f.parseBase);affine(f.n,g.inventoryBase,f.inventoryBase);
        affine(f.n,g.expansionBase,f.expansionBase);affine(f.n,g.codeBase,f.codeBase);
      }
      if(unifiedMode)affine(f.n,g.utf8Base,f.utf8Base);
      if(commandMode)command.geometry();
      affine(f.n,g.totalBytes);emit(gs.record_total());
      const v=f.tokenVector;
      affine(f.n,g.tokenWords,v);copy(f.tokenBase,v+8);copy(f.n,v+16);
      constant(unifiedMode?g.sourceBase[1]:0,v+24);constant(grammarWords,v+32);copy(f.grammarBase,v+40);
    },
    ()=>{
      emit(gs.record_map(),allocation);
      if(unifiedMode){
        const utf16=Symbol(),done=Symbol(),u=f.utf8Vector,v=f.tokenVector;
        load(f.encoding);emit(gs.record_low_bit());emit(gs.record_admit(),utf16);
        // Borrow raw bytes in the packed tail and decode directly into
        // the source region consumed by the existing GS lexical kernel.
        if(commandMode)command.source();
        else{emit(gs.record_view(),f.utf8Base,f.n);transfer(0,true);}
        affine(f.n,g.utf8WorkWords,u);constant(0,u+8);
        copy(f.n,u+16);copy(f.utf8Base,u+24);copy(f.n,u+32);call(u,"ci_decode");
        emit(gs.record_word(),u+8,0);emit(gs.record_not_one(),reject);
        emit(gs.record_word(),u+8,8);emit(gs.record_slot_limit(),f.n,reject);save(f.n);
        affine(f.n,g.tokenWords,v);copy(f.n,v+16);emit(gs.record_jump(),done);
        mark(utf16);emit(gs.record_view(),v+24,f.sourceBytes);transfer(0,true);mark(done);
      }else{emit(gs.record_view(),f.tokenVector+24,f.sourceBytes);transfer(0,true);}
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
      if(moduleMode){copy(f.n,v+32);constant(unifiedMode?g.sourceBase[1]:0,v+40);}
      affine(f.tokenCount,g.tokenBytes,f.tokenBytes);call(v,entry);
      if(moduleMode){
        emit(gs.record_word(),f.graphBase,0);emit(gs.record_not_one(),compilerMode?reject:noSymbols);
        const s=f.symbolVector,d=f.lookupVector;
        affine(f.n,g.symbolWords,s);copy(f.symbolBase,s+8);
        copy(v+16,s+16);copy(f.tokenBase,s+24);copy(f.n,s+32);constant(unifiedMode?g.sourceBase[1]:0,s+40);
        call(s,"si_index");emit(gs.record_word(),f.symbolBase,0);emit(gs.record_not_one(),reject);
        affine(f.n,g.lookupWords,d);copy(f.lookupBase,d+8);copy(v,d+16);copy(f.graphBase,d+24);
        copy(s,d+32);copy(f.symbolBase,d+40);copy(f.tokenCount,d+48);
        call(d,"si_declarations");
        if(compilerMode){emit(gs.record_word(),f.lookupBase,0);emit(gs.record_not_one(),reject);}
        else{affine(f.tokenCount,g.symbolBytes,f.symbolBytes);mark(noSymbols);}
      }
      if(commandMode)command.select();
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
      if(commandMode){command.exits();return;}
      emit(elf.elf_exit(0n));mark(io);emit(elf.elf_exit(2n));
      mark(reject);emit(elf.elf_exit(3n));mark(allocation);emit(elf.elf_exit(4n));
    },
    ()=>{
      for(const name of kernel.entries)mark(name,kernel.entrypoints[name]);
      link.append(kernel.bytes);mark("grammar");link.append(table);
      if(commandMode)command.data();
    }
  ];
  for(const op of gs.record_frontend_plan()){
    const stage=stages[Number(op)];if(!stage)throw new Error("Unknown GS frontend entry operation");
    stage();
  }
  const image=buildNativeLinuxElf(link.finish(),{isolate:options.isolate,memory:true});
  return {image,manifest:checkLinuxFrontendImage(plan,image,{isolate:options.isolate})};
}

// --- merged from src/native-machine-linux-frontend-command.mjs (R8) ---
// Command transport joins the existing native frontend after UTF-8 ingress.
// Every instruction fragment comes from GS; this stage-0 linker supplies
// only checked frame coordinates, native entry relocations and control flow.

export function linuxFrontendCommandEmitter(plan,link,ops,labels){
  const {frame:f,geometry:g,maximum}=plan,{emit,mark}=link;
  const {load,save,copy,constant,affine,call}=ops;
  const {io,reject,allocation}=labels,usage=Symbol("command usage"),help=Symbol("command help");
  const text=new Map();
  function input(){
    load(f.bytes);emit(command.command_args(),usage,usage);
    const noHelp=Symbol();emit(command.command_two(),noHelp);
    emit(command.command_path(),f.bytes+16);
    emit(command.command_help(),...Array(7).fill(noHelp),help);mark(noHelp);
    constant(0,f.namePointer);load(f.bytes);
    const noName=Symbol();emit(command.command_three(),noName);
    copy(f.bytes+24,f.namePointer);mark(noName);
    const stdin=Symbol(),opened=Symbol(),open=Symbol(),read=Symbol(),done=Symbol(),closed=Symbol();
    emit(command.command_path(),f.bytes+16);emit(command.command_stdin(),stdin);
    mark(open);emit(command.command_open(),open,io);save(f.inputFd);
    constant(1,f.inputOwned);emit(gs.record_jump(),opened);
    mark(stdin);constant(0,f.inputFd);constant(0,f.inputOwned);mark(opened);
    emit(gs.record_immediate(),maximum+1);emit(gs.record_total());emit(gs.record_map(),allocation);
    emit(command.command_map_pointer());save(f.inputMap);
    emit(command.command_fd(),f.inputFd);emit(command.command_read_view(),maximum+1);
    mark(read);emit(command.command_read(),read,io,done,reject,read);mark(done);
    emit(command.command_count(),maximum+1);save(f.n);save(f.inputCount);
    load(f.inputOwned);emit(gs.record_admit(),closed);
    emit(command.command_fd(),f.inputFd);emit(command.command_close(),io);mark(closed);
    constant(0,f.ordinal);constant(0xffffffff,f.observation);constant(3,f.encoding);
  }
  function geometry(){affine(f.inputCount,g.nameBase,f.nameBase);}
  function source(){
    emit(command.command_copy(),f.inputMap,f.utf8Base,f.inputCount);
    emit(command.command_unmap(),f.inputMap,maximum+1,io);
  }
  function select(){
    const done=Symbol(),u=f.nameVector,w=f.selectVector,v=f.graphVector;
    load(f.namePointer);emit(gs.record_admit(),done);
    emit(command.command_name_scan(),f.namePointer,f.inputCount,reject,reject);save(f.nameBytes);
    emit(command.command_name_copy(),f.utf8Base);
    affine(f.inputCount,g.nameWords,u);copy(f.nameBase,u+8);
    copy(f.nameBytes,u+16);copy(f.utf8Base,u+24);copy(f.nameBytes,u+32);call(u,"ci_decode");
    emit(gs.record_word(),f.nameBase,0);emit(gs.record_not_one(),reject);
    constant(40,w);copy(f.selectionBase,w+8);copy(v,w+16);copy(f.graphBase,w+24);
    copy(v+16,w+32);copy(f.tokenBase,w+40);copy(f.n,w+48);constant(g.sourceBase[1],w+56);
    copy(u,w+64);copy(f.nameBase,w+72);call(w,"cc_select");
    emit(gs.record_word(),f.selectionBase,0);emit(gs.record_not_one(),reject);
    emit(gs.record_word(),f.selectionBase,4);save(f.ordinal);mark(done);
  }
  function diagnostic(label,name,status,fd=2){
    mark(label);const data=Buffer.from(command["command_"+name+"_text"]().map(Number));
    const address=Symbol(name+" text"),loop=Symbol(),exit=Symbol();text.set(address,data);
    emit(command.command_message(),address,data.length);emit(gs.record_fd(),fd);
    mark(loop);emit(gs.record_io(),1,loop,fd===1?io:exit,loop);mark(exit);emit(elf.elf_exit(BigInt(status)));
  }
  function exits(){
    emit(elf.elf_exit(0n));diagnostic(io,"io",2);diagnostic(reject,"reject",3);
    diagnostic(allocation,"allocation",4);diagnostic(usage,"usage",64);diagnostic(help,"usage",0,1);
  }
  function data(){for(const [label,bytes] of text){mark(label);link.append(bytes);}}
  return {input,geometry,source,select,exits,data};
}

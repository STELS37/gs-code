import { nativeFunctions as gs } from '../scripts/legacy-archive/generated/native-elf-record.mjs';
import { nativeFunctions as elf } from '../scripts/legacy-archive/generated/native-elf.mjs';
import { buildNativeLinuxElf, createLinuxTemplateLinker } from './native-machine-linux.mjs';
import { checkLinuxFrontendImage } from './native-machine-linux-frontend-verify.mjs';
import { nativeFunctions as command } from '../scripts/legacy-archive/generated/native-elf-command.mjs';
import { compileNative, validateNativeProgram, runNativeProgram } from './native-language.mjs';
import { createLinearAlgebra } from './native-linear.mjs';
import { compileNativeRecordBuffer } from './native-record-buffer.mjs';
import { nativeExpressionGrammarTable } from './native-parser-graph.mjs';
import { selfhostModules, readSelfhostSource, nativeSourceCompilerModule, nativeSourceCommandModule } from './selfhost/modules.mjs';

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

// --- Merged from src/native-machine-linux-frontend.mjs (GS-CODE-RETIRE-ROOT-MJS-MASS-CLUSTER-R12) ---
// Source-owned bootstrap frontend. The exact integer algebra derives
// affine byte coordinates from the linked GS declarations, not samples.

const fail=m=>{throw new Error("GS Linux frontend: "+m);};
const targets=Object.freeze({expression:"selfhost/frontend.gs",module:"selfhost/symbols.gs",compiler:"selfhost/source-link.gs","compiler-observe":"selfhost/source-link.gs","compiler-region":"selfhost/source-link.gs","compiler-unified":nativeSourceCompilerModule.source,"compiler-command":nativeSourceCommandModule.source});
export function nativeFrontendProgram(mode="expression"){
  const target=mode==="compiler-command"?nativeSourceCommandModule:mode==="compiler-unified"?nativeSourceCompilerModule:selfhostModules.find(m=>m.source===targets[mode]);
  if(!target)fail("unknown frontend mode "+mode);
  return compileNative(readSelfhostSource(target));
}
export const frontendFrame=Object.freeze({bytes:304,n:0,sourceBytes:8,grammarBase:16,tokenBase:24,
  graphBase:32,tokenBytes:40,tokenCount:48,nodeCount:56,tokenVector:64,graphVector:112,
  symbolBase:160,symbolBytes:168,lookupBase:176,symbolVector:192,lookupVector:240});
const compilerFrame=Object.freeze({...frontendFrame,bytes:880,selectionBase:304,arithmeticBase:312,codeBase:320,
  ordinal:328,bodyStart:336,bodyEnd:344,bodyCount:352,codeBytes:360,
  parseBase:368,inventoryBase:376,expansionBase:384,parseVector:392,initVector:440,
  selectionVector:512,lowerVector:616,collectVector:712,expansionVector:768,codeVector:808,observation:872});
const unifiedFrame=Object.freeze({...compilerFrame,bytes:1056,encoding:880,utf8Base:888,utf8Vector:896,linkVector:944});
const commandFrame=Object.freeze({...unifiedFrame,bytes:1248,inputFd:1056,inputMap:1064,inputCount:1072,
  namePointer:1080,nameBytes:1088,nameBase:1096,nameVector:1104,selectVector:1144,inputOwned:1232});
const equal=(a,b)=>a.length===b.length&&a.every((x,i)=>x===b[i]);
const add=(a,b)=>a.map((x,i)=>x+b[i]),scale=(a,n)=>a.map(x=>x*n);

export function linuxFrontendPlan(input,{registerAllocation=true,mode="expression"}={}){
  if(typeof registerAllocation!=="boolean")fail("invalid register allocation");
  if(!Object.hasOwn(targets,mode))fail("unknown frontend mode "+mode);
  const program=validateNativeProgram(input),byName=new Map(program.functions.map(f=>[f.name,f]));
  const algebra=createLinearAlgebra([{name:"n",type:"int"}]),n=algebra.variable("int","n");
  const memo=new Map();
  function invoke(name,args){
    const fn=byName.get(name);
    if(!fn||fn.resultType!=="int"||fn.requires.length||fn.parameters.length!==args.length||
      fn.parameters.some(p=>p.type!=="int"))fail("invalid geometry declaration "+name);
    const key=name+":"+args.map(algebra.identity).join(",");
    if(memo.has(key))return memo.get(key);
    const env=new Map(fn.parameters.map((p,i)=>[p.name,args[i]]));
    const lowered=new Map();
    function term(e){
      if(lowered.has(e))return lowered.get(e);
      let v;
      if(e.type!=="int")fail("geometry is not an exact integer");
      if(e.op==="literal")v=algebra.constant("int",BigInt(e.value));
      else if(e.op==="var")v=env.get(e.name);
      else if(e.op==="call")v=invoke(e.callee,e.args.map(term));
      else if(e.op==="neg")v=algebra.unary("neg",term(e.args[0]));
      else if(["add","sub","mul"].includes(e.op))v=algebra.binary(e.op,...e.args.map(term));
      else fail("unsupported geometry operation "+e.op);
      if(!v)fail("unbound geometry input");
      lowered.set(e,v);return v;
    }
    const value=term(fn.body);memo.set(key,value);return value;
  }
  function affine(name,args=[n]){
    const a=invoke(name,args);
    if(a.kind!=="affine"||a.coeff.length!==1)fail("non-affine geometry "+name);
    return [a.coeff[0],a.constant];
  }
  const sourceWords=[1n,0n],grammar=affine("frontend_grammar_words",[]),
    tokenBase=affine("frontend_token_base"),graphBase=affine("frontend_graph_base"),
    tokenWords=affine("frontend_token_words"),graphWords=affine("pg_workspace"),
    total=affine("frontend_total"),nodeStart=affine("frontend_node_start"),nodeWords=affine("frontend_node_words");
  const grammarTable=nativeExpressionGrammarTable((a,b)=>runNativeProgram(program,"pg_punctuation",{a,b}));
  // The parser/transport ABI fixes record widths and header positions.
  // All affine equalities are exact over the complete integer domain.
  if(!equal(grammar,[0n,BigInt(grammarTable.length)])||
    !equal(tokenBase,add(sourceWords,grammar))||
    !equal(tokenWords,affine("pg_token_capacity"))||!equal(tokenWords,[7n,15n])||
    !equal(graphBase,add(tokenBase,tokenWords))||!equal(total,add(graphBase,graphWords))||
    !equal(nodeWords,[5n,0n])||!equal(nodeStart,[10n,23n])||
    !equal(graphWords,add(nodeStart,scale(nodeWords,2n))))fail("inconsistent region geometry");
  const commandMode=mode==="compiler-command",unifiedMode=mode==="compiler-unified"||commandMode,compilerMode=mode==="compiler"||mode==="compiler-observe"||mode==="compiler-region"||unifiedMode,moduleMode=mode!=="expression",extra={};
  let arena=total;
  if(moduleMode){
    const symbolBase=affine("frontend_symbol_base"),symbolWords=affine("si_capacity",[n,n]),
      lookupBase=affine("frontend_lookup_base"),lookupWords=affine("si_lookup_capacity"),
      symbolOutput=affine("si_output_words");
    arena=affine("frontend_module_total");
    if(!equal(symbolBase,total)||!equal(symbolWords,[4n,12n])||
      !equal(lookupBase,add(symbolBase,symbolWords))||!equal(lookupWords,[1n,10n])||
      !equal(arena,add(lookupBase,lookupWords))||!equal(symbolOutput,[1n,9n]))fail("inconsistent symbol arena geometry");
    Object.assign(extra,{symbolBase:scale(symbolBase,4n),symbolWords,
      lookupBase:scale(lookupBase,4n),lookupWords,symbolBytes:scale(symbolOutput,4n)});
  }
  if(compilerMode){
    const selectionBase=affine("frontend_selection_base"),selectionWords=affine("frontend_selection_words"),arithmeticBase=affine("frontend_arithmetic_base"),
      arithmeticWords=affine("sa_graph_words"),parseBase=affine("frontend_link_parse_base"),
      inventoryBase=affine("frontend_link_inventory_base"),inventoryWords=affine("sl_inventory_words"),
      expansionBase=affine("frontend_link_expansion_base"),expansionWords=affine("sl_expansion_words"),
      codeBase=affine("frontend_link_code_base"),codeWords=affine("frontend_link_code_words"),
      totalCompiler=affine("frontend_link_total"),rowLimit=affine("sl_row_limit",[]);
    if(!equal(selectionBase,arena)||!equal(selectionWords,[0n,40n])||!equal(arithmeticBase,add(selectionBase,selectionWords))||
      !equal(parseBase,add(arithmeticBase,arithmeticWords))||
      !equal(inventoryBase,add(parseBase,graphWords))||!equal(expansionBase,add(inventoryBase,inventoryWords))||
      !equal(codeBase,add(expansionBase,expansionWords))||!equal(totalCompiler,add(codeBase,codeWords))||
      !equal(rowLimit,[0n,65536n])||!equal(codeWords,affine("xc_scalar_capacity",[algebra.constant("int",rowLimit[1])])))
      fail("inconsistent compiler arena geometry");
    arena=totalCompiler;
    Object.assign(extra,{selectionBase:scale(selectionBase,4n),selectionWords,arithmeticBase:scale(arithmeticBase,4n),
      parseBase:scale(parseBase,4n),inventoryExportWords:add(arithmeticWords,graphWords),inventoryBase:scale(inventoryBase,4n),expansionBase:scale(expansionBase,4n),
      codeBase:scale(codeBase,4n),arithmeticWords,inventoryWords,expansionWords,codeWords,codeBytes:scale(codeWords,4n)});
  }
  const toBytes=a=>scale(a,4n);
  let prefix=[0n,0n];
  if(unifiedMode){
    prefix=affine("ci_header_words",[]);
    const work=affine("ci_work_words"),packed=affine("ci_packed_base"),totalInput=affine("ci_total_words");
    if(!equal(prefix,[0n,6n])||!equal(work,add(sourceWords,prefix))||
      !equal(packed,add(arena,prefix))||!equal(totalInput,add(packed,sourceWords)))fail("inconsistent UTF-8 source geometry");
    for(const key of ["symbolBase","lookupBase","selectionBase","arithmeticBase","parseBase","inventoryBase","expansionBase","codeBase"])
      extra[key]=add(extra[key],toBytes(prefix));
    const linkWords=affine("ci_link_words",[]);
    if(!equal(linkWords,[0n,69642n])||linkWords[1]>extra.expansionWords[1])fail("inconsistent retired link workspace");
    Object.assign(extra,{sourceBase:toBytes(prefix),utf8Base:toBytes(packed),utf8WorkWords:work,linkWords,linkBytes:toBytes(linkWords)});
    arena=totalInput;
    if(commandMode){
      const nameBase=affine("cc_name_base"),nameWords=affine("cc_name_words"),commandTotal=affine("cc_total_words");
      if(!equal(nameBase,arena)||!equal(nameWords,work)||!equal(commandTotal,add(arena,nameWords)))
        fail("inconsistent command entry workspace");
      Object.assign(extra,{nameBase:toBytes(nameBase),nameWords});arena=commandTotal;
    }
  }
  const totalBytes=toBytes(arena),limit=0xffffffffn;
  if(totalBytes[0]<=0n||totalBytes[1]>limit)fail("invalid arena extent");
  const maximum=(limit-totalBytes[1])/totalBytes[0];
  if(maximum<0n||maximum>0x7fffffffn)fail("unsupported source count");
  const pairs={sourceBytes:toBytes(sourceWords),grammarBase:toBytes(add(sourceWords,prefix)),tokenBase:toBytes(add(tokenBase,prefix)),
    graphBase:toBytes(add(graphBase,prefix)),tokenWords,graphWords,totalBytes,tokenBytes:toBytes(tokenWords),
    nodeStart:toBytes(nodeStart),nodeBytes:toBytes(nodeWords),...extra};
  const geometry=Object.fromEntries(Object.entries(pairs).map(([key,v])=>{
    if(v.some(x=>x<0n||x>0x7fffffffn)||v[0]*maximum+v[1]>limit)fail("invalid affine coordinate "+key);
    return [key,v.map(Number)];
  }));
  if(2n*maximum>0x7fffffffn)fail("node count exceeds signed representation");
  const entry=moduleMode?"dm_index":"pg_parse",
    entries=["frontend_tokens",entry,...(moduleMode?["si_index","si_declarations"]:[]),
      ...(compilerMode?["sl_init","sl_select","pg_parse_window","sa_lower_template","sl_collect",
        "sl_expand_init","sl_expand_chunk","xc_build_scalar_window"]:[]),...(unifiedMode?["ci_decode","ci_link"]:[]),...(commandMode?["cc_select"]:unifiedMode?["sl_inventory_export"]:[])],
    expected=[["work","units","grammar"],moduleMode?["work","tokens","units"]:["work","tokens"],
      ["work","tokens","units"],["work","module","symbols","n"],
      ["work","module","symbols","n","ordinal","observation"],
      ["work","inventory","module","tokens","units","symbols","n"],["work","tokens","start","end"],
      ["work","parsed","tokens","units","symbols","selection"],["work","template","selection","n"],
      ["work","inventory","n"],["work","inventory","n"],["work","graph","n","origin","offset","root"],["work","input","n"],["work","code","inventory","module","tokens","units","n","isolate"],commandMode?["work","module","tokens","units","name"]:["work","inventory","n"]];
  const scalarNames=new Set(["n","ordinal","observation","start","end","origin","offset","root"]);
  entries.forEach((name,i)=>{
    const f=byName.get(name);
    if(!f||f.resultType!=="ints"||f.requires.length||f.parameters.length!==expected[i].length||
      f.parameters.some((p,j)=>p.type!==(expected[i][j]==="isolate"?"bool":scalarNames.has(expected[i][j])?"int":"ints")||p.name!==expected[i][j]))fail("incompatible frontend entry "+name);
  });
  const kernel=compileNativeRecordBuffer(program,{fields:[{base:0,stride:4,offset:0,kind:"s32"}],
    entries,relocatable:true,multiRegion:true,target:"x86_64-sysv",registerAllocation,
    ...(moduleMode?{entryDomains:{si_declarations:{n:[0,Number(maximum)]},
      ...(compilerMode?{sl_init:{n:[0,Number(maximum)],ordinal:[0,Number(maximum)],observation:[unifiedMode&&!commandMode?-3:-2,Number(maximum)]},
        sl_select:{n:[0,Number(maximum)]},sl_collect:{n:[0,Number(maximum)]},
        sl_expand_init:{n:[0,Number(maximum)]},sl_expand_chunk:{n:[0,Number(maximum)]},
        pg_parse_window:{start:[0,Number(maximum)],end:[0,Number(maximum)]},
        xc_build_scalar_window:{n:[1,65536],origin:[35,196640],offset:[64,64],root:[1,65536]},
        ...(unifiedMode?{ci_decode:{n:[0,Number(maximum)]},ci_link:{n:[0,Number(maximum)]},...(!commandMode?{sl_inventory_export:{n:[0,Number(maximum)]}}:{})}:{})}:{})}}:{})});
  const table=Buffer.alloc(grammarTable.length*4);
  grammarTable.forEach((v,i)=>table.writeInt32LE(v,4*i));
  return {program,kernel,table,grammarWords:grammarTable.length,geometry,maximum:Number(maximum),registerAllocation,mode,entry,frame:commandMode?commandFrame:unifiedMode?unifiedFrame:compilerMode?compilerFrame:frontendFrame};
}

import { nativeFunctions as gs } from '../scripts/legacy-archive/generated/native-elf-record.mjs';
import { nativeFunctions as elf } from '../scripts/legacy-archive/generated/native-elf.mjs';
import { buildNativeLinuxElf, createLinuxTemplateLinker } from './native-machine-linux.mjs';
import { nativeFunctions as command } from '../scripts/legacy-archive/generated/native-elf-command.mjs';
import { compileNative, validateNativeProgram, runNativeProgram } from './native-language.mjs';
import { createLinearAlgebra } from './native-linear.mjs';
import { compileNativeRecordBuffer } from './native-record-buffer.mjs';
import { nativeExpressionGrammarTable } from './native-parser-graph.mjs';
import { selfhostModules, readSelfhostSource, nativeSourceCompilerModule, nativeSourceCommandModule } from './selfhost/modules.mjs';
import { createHash } from 'node:crypto';
import { checkNativeLinuxElfHeader, checkNativeLinuxEffectBoundary } from './native-machine-linux-verify.mjs';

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

// --- Merged from src/native-machine-linux-frontend.mjs (GS-CODE-RETIRE-ROOT-MJS-MASS-CLUSTER-R13) ---
// Independent decoder of the native frontend's entry protocol. This
// module deliberately does not import the GS instruction templates or
// the ELF emitter. The two record bodies are replayed canonically.

const invalid=m=>{throw new Error("GS Linux frontend image: "+m);};
const digest=b=>createHash("sha256").update(b).digest("hex");

export function checkLinuxFrontendImage(plan,image,{isolate}={}){
  if(!(image instanceof Uint8Array))invalid("expected executable bytes");
  const b=Buffer.from(image),entry=176;
  checkNativeLinuxElfHeader(b);
  const {program,kernel,table,grammarWords,geometry:g,maximum,mode,entry:kernelEntry,frame:f}=plan;
  const commandMode=mode==="compiler-command",unifiedMode=mode==="compiler-unified"||commandMode,observeMode=mode==="compiler-observe"||unifiedMode,regionMode=mode==="compiler-region",compilerMode=mode==="compiler"||observeMode||regionMode,moduleMode=mode!=="expression";
  const {bodyOffset,isolation}=checkNativeLinuxEffectBoundary(b,{memory:true,required:isolate===true});
  let p=bodyOffset;
  const errors=[],rejections=[],allocations=[],calls=[];
  function take(...words){
    const bytes=Buffer.from(words);
    if(p+bytes.length>b.length||!b.subarray(p,p+bytes.length).equals(bytes))invalid("entry instruction at "+p);
    p+=bytes.length;
  }
  function imm(n){
    if(p+4>b.length||b.readUInt32LE(p)!==n)invalid("entry immediate at "+p);
    p+=4;
  }
  function relative(...op){
    take(...op);
    if(p+4>b.length)invalid("truncated relative transfer");
    const d=b.readInt32LE(p);p+=4;
    const target=p+d;
    if(target<entry||target>=b.length)invalid("relative transfer outside image");
    return target;
  }
  function transfer(fd,dynamic){
    let empty;
    if(dynamic){take(0x48,0x85,0xd2);empty=relative(0x0f,0x84);}
    take(0xbf);imm(fd);
    const loop=p;take(0xb8);imm(fd);take(0x0f,0x05,0x48,0x83,0xf8,0xfc);
    if(relative(0x0f,0x84)!==loop)invalid("EINTR target");
    take(0x48,0x85,0xc0);errors.push(relative(0x0f,0x8e));
    take(0x48,0x01,0xc6,0x48,0x29,0xc2);
    if(relative(0x0f,0x85)!==loop)invalid("partial transfer target");
    if(dynamic&&empty!==p)invalid("empty transfer target");
  }
  function load(at){take(0x48,0x8b,0x84,0x24);imm(at);}
  function save(at){take(0x48,0x89,0x84,0x24);imm(at);}
  function copy(from,to){load(from);save(to);}
  function constant(value,to){take(0x48,0xc7,0xc0);imm(value);save(to);}
  function affine(from,[a,c],to){
    load(from);take(0x48,0x69,0xc0);imm(a);take(0x48,0x05);imm(c);
    if(to!==undefined)save(to);
  }
  function view(base){take(0x4c,0x89,0xee,0x48,0x03,0xb4,0x24);imm(base);}
  function regionTransfer(base,length,fd){
    view(base);take(0x48,0x8b,0x94,0x24);imm(length);transfer(fd,true);
  }
  function writeHeader(base){view(base);take(0xba);imm(32);transfer(1,false);}
  function word(base,offset){
    load(base);take(0x49,0x63,0x84,0x05);imm(offset);
  }
  function notOne(){take(0x48,0x83,0xf8,1);return relative(0x0f,0x85);}
  function slotLimit(at){take(0x48,0x3b,0x84,0x24);imm(at);rejections.push(relative(0x0f,0x87));}
  function call(vector,name){
    take(0x4c,0x89,0xef,0x4c,0x89,0xe6,0x48,0x8d,0x94,0x24);imm(vector);
    calls.push({name,target:relative(0xe8)});
    take(0x48,0x85,0xd2);rejections.push(relative(0x0f,0x85));
  }
  function exit(status){take(0xbf);imm(status);take(0xb8);imm(60);take(0x0f,0x05,0x0f,0x0b);}

  if(commandMode&&isolation)invalid("command frontend file boundary differs from framed isolation");
  const command=commandMode?linuxFrontendCommandDecoder(plan,b,
    {at:()=>p,take,imm,relative,load,save,copy,constant,affine,call,word,notOne,exit,invalid},
    {errors,rejections,allocations}):null;

  function limit(n){take(0x48,0x3d);imm(n);rejections.push(relative(0x0f,0x87));}
  function positive(){take(0x48,0x85,0xc0);rejections.push(relative(0x0f,0x8e));}
  function checkedStatus(base){word(base,0);rejections.push(notOne());}
  function activeStatus(base){
    word(base,0);take(0x48,0x83,0xf8,1);rejections.push(relative(0x0f,0x87));
  }
  function repeat(target){
    take(0x48,0x85,0xc0);if(relative(0x0f,0x84)!==target)invalid("compiler continuation target");
  }
  function checkCompiler(){
    const v=f.graphVector,s=f.symbolVector,a=f.selectionVector,l=f.lowerVector,c=f.codeVector,
      q=f.initVector,w=f.parseVector,k=f.collectVector,e=f.expansionVector;
    affine(f.n,g.inventoryWords,q);copy(f.inventoryBase,q+8);
    copy(v,q+16);copy(f.graphBase,q+24);copy(s,q+32);copy(f.symbolBase,q+40);
    copy(f.n,q+48);copy(f.ordinal,q+56);copy(f.observation,q+64);call(q,"sl_init");activeStatus(f.inventoryBase);
    affine(f.n,g.selectionWords,a);copy(f.selectionBase,a+8);copy(q,a+16);copy(f.inventoryBase,a+24);
    copy(v,a+32);copy(f.graphBase,a+40);copy(v+16,a+48);copy(f.tokenBase,a+56);
    copy(f.n,a+64);constant(unifiedMode?g.sourceBase[1]:0,a+72);copy(s,a+80);copy(f.symbolBase,a+88);copy(f.n,a+96);
    const collect=p;call(a,"sl_select");checkedStatus(f.selectionBase);
    word(f.selectionBase,16);slotLimit(f.tokenCount);save(f.bodyStart);
    word(f.selectionBase,20);slotLimit(f.tokenCount);save(f.bodyEnd);
    load(f.bodyEnd);take(0x48,0x2b,0x84,0x24);imm(f.bodyStart);positive();save(f.bodyCount);
    affine(f.bodyCount,g.graphWords,w);copy(f.parseBase,w+8);
    copy(v+16,w+16);copy(f.tokenBase,w+24);copy(f.bodyStart,w+32);copy(f.bodyEnd,w+40);
    call(w,"pg_parse_window");checkedStatus(f.parseBase);
    affine(f.n,g.arithmeticWords,l);copy(f.arithmeticBase,l+8);
    copy(w,l+16);copy(f.parseBase,l+24);copy(v+16,l+32);copy(f.tokenBase,l+40);
    copy(f.n,l+48);constant(unifiedMode?g.sourceBase[1]:0,l+56);copy(s,l+64);copy(f.symbolBase,l+72);
    affine(f.n,g.selectionWords,l+80);copy(f.selectionBase,l+88);call(l,"sa_lower_template");checkedStatus(f.arithmeticBase);
    copy(q,k);copy(f.inventoryBase,k+8);copy(l,k+16);copy(f.arithmeticBase,k+24);
    affine(f.n,g.selectionWords,k+32);copy(f.selectionBase,k+40);copy(f.n,k+48);call(k,"sl_collect");
    activeStatus(f.inventoryBase);repeat(collect);
    let inventoryDone;
    if(unifiedMode&&!commandMode){
      load(f.encoding);take(0x48,0x3d);imm(5);
      const inventory=relative(0x0f,0x87),regular=relative(0xe9);
      if(inventory!==p)invalid("inventory output branch");
      affine(f.n,g.inventoryExportWords,l);copy(f.arithmeticBase,l+8);
      copy(q,l+16);copy(f.inventoryBase,l+24);copy(f.n,l+32);call(l,"sl_inventory_export");
      word(f.arithmeticBase,4);rejections.push(notOne());
      word(f.arithmeticBase,20);positive();slotLimit(l);save(f.nodeCount);
      affine(f.nodeCount,[4,0],f.codeBytes);regionTransfer(f.arithmeticBase,f.codeBytes,1);
      inventoryDone=relative(0xe9);
      if(regular!==p)invalid("regular compiler continuation");
    }
    affine(f.n,g.expansionWords,e);copy(f.expansionBase,e+8);copy(q,e+16);
    copy(f.inventoryBase,e+24);copy(f.n,e+32);call(e,"sl_expand_init");activeStatus(f.expansionBase);
    const expand=p;call(e,"sl_expand_chunk");activeStatus(f.expansionBase);repeat(expand);
    word(f.expansionBase,8);positive();limit(65536);save(f.nodeCount);
    affine(f.n,g.codeWords,c);copy(f.codeBase,c+8);copy(e,c+16);copy(f.expansionBase,c+24);
    copy(f.nodeCount,c+32);affine(f.nodeCount,[3,32],c+40);
    word(f.expansionBase,12);save(c+48);
    word(f.expansionBase,16);save(c+56);call(c,"xc_build_scalar_window");
    word(f.codeBase,36);positive();limit(65536);
    affine(f.n,g.codeBytes,f.codeBytes);
    if(unifiedMode){
      const w=f.linkVector;
      load(f.encoding);take(0x48,0x3d);imm(1);const linked=relative(0x0f,0x87),output=relative(0xe9);
      if(linked!==p)invalid("source ELF branch");
      constant(g.linkWords[1],w);copy(f.expansionBase,w+8);
      copy(c,w+16);copy(f.codeBase,w+24);copy(q,w+32);copy(f.inventoryBase,w+40);
      copy(v,w+48);copy(f.graphBase,w+56);copy(v+16,w+64);copy(f.tokenBase,w+72);
      copy(f.n,w+80);constant(g.sourceBase[1],w+88);copy(f.n,w+96);
      load(f.encoding);take(0x48,0x3d);imm(3);const isolated=relative(0x0f,0x87);
      constant(0,w+104);const ready=relative(0xe9);
      if(isolated!==p)invalid("source ELF isolation branch");constant(1,w+104);
      if(ready!==p)invalid("source ELF isolation continuation");call(w,"ci_link");
      checkedStatus(f.expansionBase);copy(f.expansionBase,f.codeBase);constant(g.linkBytes[1],f.codeBytes);
      if(output!==p)invalid("source ELF output continuation");
    }
    take(0x4c,0x03,0xac,0x24);imm(f.codeBase);
    take(0x4c,0x8b,0xb4,0x24);imm(f.codeBytes);
    take(0x49,0x81,0xfe);imm(40);rejections.push(relative(0x0f,0x82));
    take(0x41,0x81,0xbd);imm(0);imm(1);rejections.push(relative(0x0f,0x85));
    take(0x49,0x63,0xb5);imm(32);take(0x49,0x63,0x95);imm(36);
    take(0x4c,0x89,0xf0,0x48,0xc1,0xe8,2,0x48,0x39,0xc6);rejections.push(relative(0x0f,0x87));
    take(0x48,0x29,0xf0,0x48,0x39,0xc2);rejections.push(relative(0x0f,0x87));
    take(0x49,0x8d,0x74,0xb5,0,0x4c,0x89,0xef,0x48,0x89,0xd1,0x48,0x85,0xc9);
    const done=relative(0x0f,0x84),loop=p;
    take(0x8b,0x06,0x3d);imm(255);rejections.push(relative(0x0f,0x87));
    take(0x88,0x07,0x48,0x83,0xc6,4,0x48,0xff,0xc7,0x48,0xff,0xc9);
    if(relative(0x0f,0x85)!==loop||done!==p)invalid("compiler byte compaction target");
    take(0x4c,0x89,0xee);transfer(1,true);
    if(inventoryDone!==undefined&&inventoryDone!==p)invalid("inventory output continuation");
  }
  take(0x48,0x81,0xec);imm(f.bytes);
  if(commandMode)command.input();
  else{
  take(0x48,0x89,0xe6,0xba);imm(unifiedMode?32:observeMode?24:compilerMode?16:8);transfer(0,false);
  if(compilerMode){copy(f.sourceBytes,f.ordinal);load(f.ordinal);limit(maximum);
    if(observeMode){
      copy(f.grammarBase,f.observation);load(f.observation);
      if(unifiedMode){
        take(0x48,0x3d);imm(maximum);const special=relative(0x0f,0x87),accept=relative(0xe9);
        if(special!==p)invalid("unified selector special target");
        take(0x48,0x3d);imm(0xfffffffd);const acceptSpecial=relative(0x0f,0x87);
        rejections.push(relative(0xe9));
        if(accept!==p||acceptSpecial!==p)invalid("unified selector admission target");
      }else limit(maximum);
    }
    else constant(regionMode?0xfffffffe:0xffffffff,f.observation);
    if(unifiedMode){
      copy(f.tokenBase,f.encoding);load(f.encoding);limit(7);
      take(0x48,0x3d);imm(5);
      const inventory=relative(0x0f,0x87),done=relative(0xe9);
      if(inventory!==p)invalid("inventory selector branch");
      load(f.observation);take(0x48,0x3d);imm(0xfffffffe);
      const valid=relative(0x0f,0x87);rejections.push(relative(0xe9));
      if(valid!==p)invalid("inventory selector admission");
      constant(0xfffffffd,f.observation);
      if(done!==p)invalid("inventory selector continuation");
    }
  }
  }
  load(f.n);take(0x48,0x3d);imm(maximum);rejections.push(relative(0x0f,0x87));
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
  affine(f.n,g.totalBytes);take(0x49,0x89,0xc4);
  const t=f.tokenVector,v=f.graphVector;
  affine(f.n,g.tokenWords,t);copy(f.tokenBase,t+8);copy(f.n,t+16);
  constant(unifiedMode?g.sourceBase[1]:0,t+24);constant(grammarWords,t+32);copy(f.grammarBase,t+40);

  // One anonymous RW arena. The admitted affine extent fits the
  // unsigned coordinates of the record ABI.
  take(0x31,0xff,0x4c,0x89,0xe6,0x48,0x85,0xf6,0x75,5,0xbe);imm(1);
  take(0xba);imm(3);take(0x41,0xba);imm(34);
  take(0x49,0xc7,0xc0);imm(0xffffffff);
  take(0x45,0x31,0xc9,0xb8);imm(9);take(0x0f,0x05,0x48,0x85,0xc0);
  allocations.push(relative(0x0f,0x88));take(0x49,0x89,0xc5);
  if(unifiedMode){
    const u=f.utf8Vector;
    load(f.encoding);take(0x48,0x83,0xe0,1,0x48,0x85,0xc0);const utf16=relative(0x0f,0x84);
    if(commandMode)command.source();else regionTransfer(f.utf8Base,f.n,0);
    affine(f.n,g.utf8WorkWords,u);constant(0,u+8);
    copy(f.n,u+16);copy(f.utf8Base,u+24);copy(f.n,u+32);call(u,"ci_decode");
    checkedStatus(u+8);word(u+8,8);slotLimit(f.n);save(f.n);
    affine(f.n,g.tokenWords,t);copy(f.n,t+16);const done=relative(0xe9);
    if(utf16!==p)invalid("UTF-16 source branch");
    regionTransfer(t+24,f.sourceBytes,0);if(done!==p)invalid("decoded source continuation");
  }else regionTransfer(t+24,f.sourceBytes,0);
  const grammarAddress=relative(0x48,0x8d,0x35);
  take(0x4c,0x89,0xef,0x48,0x03,0xbc,0x24);imm(f.grammarBase);
  take(0xb9);imm(grammarWords);take(0xfc,0xf3,0xa5);
  call(t,"frontend_tokens");

  word(f.tokenBase,0);const lexical=notOne();if(compilerMode)rejections.push(lexical);
  word(f.tokenBase,4);slotLimit(f.n);save(f.tokenCount);
  affine(f.tokenCount,g.graphWords,v);copy(f.graphBase,v+8);
  affine(f.tokenCount,g.tokenWords,v+16);copy(f.tokenBase,v+24);
  if(moduleMode){copy(f.n,v+32);constant(unifiedMode?g.sourceBase[1]:0,v+40);}
  affine(f.tokenCount,g.tokenBytes,f.tokenBytes);call(v,kernelEntry);
  if(moduleMode){
    word(f.graphBase,0);const noSymbols=notOne(),s=f.symbolVector,d=f.lookupVector;
    if(compilerMode)rejections.push(noSymbols);
    affine(f.n,g.symbolWords,s);copy(f.symbolBase,s+8);
    copy(v+16,s+16);copy(f.tokenBase,s+24);copy(f.n,s+32);constant(unifiedMode?g.sourceBase[1]:0,s+40);
    call(s,"si_index");word(f.symbolBase,0);rejections.push(notOne());
    affine(f.n,g.lookupWords,d);copy(f.lookupBase,d+8);copy(v,d+16);copy(f.graphBase,d+24);
    copy(s,d+32);copy(f.symbolBase,d+40);copy(f.tokenCount,d+48);
    call(d,"si_declarations");
    if(compilerMode)checkedStatus(f.lookupBase);
    else{affine(f.tokenCount,g.symbolBytes,f.symbolBytes);
      if(noSymbols!==p)invalid("module diagnostic symbol target");}
  }

  if(commandMode)command.select();
  if(compilerMode)checkCompiler();
  else{
  word(f.graphBase,0);const noNodes=notOne();
  affine(f.tokenCount,[2,0],f.nodeCount);
  word(f.graphBase,12);
  if(mode==="expression"){take(0x48,0x85,0xc0);rejections.push(relative(0x0f,0x8e));}
  slotLimit(f.nodeCount);save(f.nodeCount);
  affine(f.tokenCount,g.nodeStart);take(0x48,0x03,0x84,0x24);imm(f.graphBase);save(f.grammarBase);
  affine(f.nodeCount,g.nodeBytes,f.sourceBytes);const output=relative(0xe9);
  if(noNodes!==p)invalid("failed parse output target");
  copy(f.graphBase,f.grammarBase);constant(0,f.sourceBytes);
  if(output!==p)invalid("compact graph output target");

  regionTransfer(f.tokenBase,f.tokenBytes,1);writeHeader(f.graphBase);
  regionTransfer(f.grammarBase,f.sourceBytes,1);
  if(mode==="module"){
    word(f.graphBase,0);const skipSymbolOutput=notOne();
    regionTransfer(f.symbolBase,f.symbolBytes,1);writeHeader(f.lookupBase);
    if(skipSymbolOutput!==p)invalid("module diagnostic output target");
  }
  const success=relative(0xe9);
  if(lexical!==p)invalid("lexical error output target");
  writeHeader(f.tokenBase);
  if(success!==p)invalid("success exit target");
  }
  let io,reject,allocation;
  if(commandMode)({io,reject,allocation}=command.exits());
  else{exit(0);io=p;exit(2);reject=p;exit(3);allocation=p;exit(4);}
  if(errors.some(x=>x!==io)||rejections.some(x=>x!==reject)||allocations.some(x=>x!==allocation))
    invalid("error branch target");
  const kernelOffset=p,tableOffset=p+kernel.bytes.length;
  if(calls.some(c=>c.target!==kernelOffset+kernel.entrypoints[c.name]))invalid("kernel entry relocation");
  if(grammarAddress!==tableOffset||!b.subarray(p,tableOffset).equals(Buffer.from(kernel.bytes))||
    !b.subarray(tableOffset,tableOffset+table.length).equals(table))invalid("record bodies or embedded grammar differ from canonical lowering");
  if(commandMode)command.data(tableOffset+table.length);
  else if(tableOffset+table.length!==b.length)invalid("trailing frontend image bytes");

  return {schema:"gs-code/native-linux-frontend-v1",status:"reproduced",target:"linux-x86_64-elf",
    semanticHash:program.semanticHash,imageHash:digest(b),bytes:b.length,
    entry:{offset:entry,bytes:kernelOffset-entry,verification:"independent-protocol-decoder"},
    input:{...(commandMode?{commandLine:"gs-native <source.gs|-> [entry]",framing:"EOF",defaultEntry:"first declaration"}:{}),header:commandMode?"ordinary UTF-8 source file or stdin; optional exact entry name":unifiedMode?"u64-le source count and zero-based declaration ordinal; i64-le selector (-1 scalar, -2 region, nonnegative result coordinate); u64-le transport/output flags (0/1 raw kernel, 2/3 candidate ELF, 4/5 isolated candidate ELF, 6/7 unprojected native inventory with selector -1; low bit selects UTF-8)":observeMode?"u64-le source-unit count, zero-based declaration ordinal and result coordinate ordinal":compilerMode?"u64-le source-unit count and zero-based declaration ordinal":"u64-le source-unit count",units:unifiedMode?"UTF-16 code units in s32-le words or strict packed UTF-8 bytes":"UTF-16 code units in s32-le words",maximumUnits:maximum},
    output:compilerMode?{encoding:mode==="compiler-unified"?"u8 or s32-le inventory": "u8",mode,layout:unifiedMode?"candidate x86-64 scalar, observed-coordinate or read-only region kernel; alternatively a complete scalar ELF without input admission"+(!commandMode?"; flags 6/7: compact native template inventory (header: 61423, success, definitions, rows, root symbol, words, source units, reserved; then symbol + 14 metadata words + 11 words per row)":""):regionMode?"candidate x86-64 read-only region kernel":"candidate signed x86-64 scalar kernel",
      admission:"source-level proof and executable admission are checked separately"}:
      {encoding:"s32-le",mode,layout:"token header and live rows; graph header and live nodes"+(mode==="module"?"; on module success symbol header and token-symbol IDs, declaration lookup diagnostic header":"")+"; on lexical error only token header; on syntax error no graph nodes"},
    geometry:{arenaBytes:g.totalBytes,tokenWords:g.tokenWords,graphWords:g.graphWords,grammarWords},
    kernel:{offset:kernelOffset,bytes:kernel.bytes.length,hash:digest(kernel.bytes),entrypoints:kernel.entrypoints,
      verification:"canonical-record-lowering-replay",addressEvidence:kernel.addressEvidence,machine:kernel.machine},
    grammar:{offset:tableOffset,bytes:table.length,hash:digest(table)},
    options:{registerAllocation:plan.registerAllocation,mode},
    runtime:{interpreter:false,dynamicLinker:false,libc:false,systemCalls:commandMode?["openat","read","close","mmap","munmap","write","exit"]:["read","mmap","write","exit"],...(isolation?{isolation}:{}),
      processes:1,arenaMappings:commandMode?2:1,...(commandMode?{temporaryInputMapping:"released after copying into compiler arena",hostSourcePackaging:false}:{}),recordEntries:kernel.entries.length,lexicalTraceBuffer:false,intermediateTransfers:0},
    exitCodes:{successOrDiagnostic:0,io:2,representation:3,allocation:4,...(commandMode?{usage:64}:{}),...(isolation?{isolation:5}:{})}};
}
export function verifyNativeLinuxFrontend(input,image,options={}){
  return checkLinuxFrontendImage(linuxFrontendPlan(input??nativeFrontendProgram(options.mode),options),image,{isolate:options.isolate});
}

// --- Merged from src/native-machine-linux-frontend.mjs (GS-CODE-RETIRE-ROOT-MJS-MASS-CLUSTER-R11) ---
// Independent command-entry decoder. No emitter or GS byte templates are
// imported here: argv bounds, file syscalls, EOF loops, arena lifetime,
// named-entry vectors and diagnostics are checked from the actual image.
export function linuxFrontendCommandDecoder(plan,b,ops,edges){
  const {frame:f,geometry:g,maximum}=plan;
  const {at,take,imm,relative,load,save,copy,constant,affine,call,word,notOne,exit,invalid}=ops;
  const {errors,rejections,allocations}=edges,usages=[],helps=[],messages=[];
  const same=(a,b,label)=>{if(a!==b)invalid("command "+label);};
  function input(){
    load(f.bytes);take(0x48,0x83,0xf8,2);usages.push(relative(0x0f,0x82));
    take(0x48,0x83,0xf8,3);usages.push(relative(0x0f,0x87));
    take(0x48,0x83,0xf8,2);const noHelp=relative(0x0f,0x85);
    take(0x48,0x8b,0xb4,0x24);imm(f.bytes+16);
    for(const [i,value] of Buffer.from("--help\0").entries()){
      if(i===0)take(0x80,0x3e,value);else take(0x80,0x7e,i,value);
      same(relative(0x0f,0x85),noHelp,"help spelling");
    }
    helps.push(relative(0xe9));same(noHelp,at(),"help continuation");
    constant(0,f.namePointer);load(f.bytes);take(0x48,0x83,0xf8,3);
    const noName=relative(0x0f,0x85);copy(f.bytes+24,f.namePointer);same(noName,at(),"optional argv");
    take(0x48,0x8b,0xb4,0x24);imm(f.bytes+16);take(0x66,0x83,0x3e,45);
    const stdin=relative(0x0f,0x84),open=at();
    take(0xbf);imm(0xffffff9c);take(0xba);imm(524288);take(0x45,0x31,0xd2,0xb8);imm(257);
    take(0x0f,0x05,0x48,0x83,0xf8,0xfc);same(relative(0x0f,0x84),open,"open EINTR");
    take(0x48,0x85,0xc0);errors.push(relative(0x0f,0x88));save(f.inputFd);constant(1,f.inputOwned);
    const opened=relative(0xe9);same(stdin,at(),"stdin branch");constant(0,f.inputFd);constant(0,f.inputOwned);
    same(opened,at(),"opened branch");take(0x48,0xc7,0xc0);imm(maximum+1);take(0x49,0x89,0xc4);
    take(0x31,0xff,0x4c,0x89,0xe6,0x48,0x85,0xf6,0x75,5,0xbe);imm(1);
    take(0xba);imm(3);take(0x41,0xba);imm(34);take(0x49,0xc7,0xc0);imm(0xffffffff);
    take(0x45,0x31,0xc9,0xb8);imm(9);take(0x0f,0x05,0x48,0x85,0xc0);
    allocations.push(relative(0x0f,0x88));take(0x49,0x89,0xc5,0x4c,0x89,0xe8);save(f.inputMap);
    take(0x48,0x8b,0xbc,0x24);imm(f.inputFd);take(0x4c,0x89,0xee,0xba);imm(maximum+1);
    const read=at();take(0x31,0xc0,0x0f,0x05,0x48,0x83,0xf8,0xfc);
    same(relative(0x0f,0x84),read,"read EINTR");take(0x48,0x85,0xc0);errors.push(relative(0x0f,0x88));
    const done=relative(0x0f,0x84);take(0x48,0x01,0xc6,0x48,0x29,0xc2);
    rejections.push(relative(0x0f,0x84));same(relative(0xe9),read,"partial read");same(done,at(),"EOF branch");
    take(0xb8);imm(maximum+1);take(0x48,0x29,0xd0);save(f.n);save(f.inputCount);
    load(f.inputOwned);take(0x48,0x85,0xc0);const closed=relative(0x0f,0x84);
    take(0x48,0x8b,0xbc,0x24);imm(f.inputFd);take(0xb8);imm(3);
    take(0x0f,0x05,0x48,0x83,0xf8,0xfc,0x74,9,0x48,0x85,0xc0);errors.push(relative(0x0f,0x88));
    same(closed,at(),"input close");constant(0,f.ordinal);constant(0xffffffff,f.observation);constant(3,f.encoding);
  }
  function geometry(){affine(f.inputCount,g.nameBase,f.nameBase);}
  function source(){
    take(0x48,0x8b,0xb4,0x24);imm(f.inputMap);take(0x4c,0x89,0xef,0x48,0x03,0xbc,0x24);imm(f.utf8Base);
    take(0x48,0x8b,0x8c,0x24);imm(f.inputCount);take(0xfc,0xf3,0xa4);
    take(0x48,0x8b,0xbc,0x24);imm(f.inputMap);take(0xbe);imm(maximum+1);take(0xb8);imm(11);
    take(0x0f,0x05,0x48,0x85,0xc0);errors.push(relative(0x0f,0x88));
  }
  function select(){
    const u=f.nameVector,w=f.selectVector,v=f.graphVector;
    load(f.namePointer);take(0x48,0x85,0xc0);const done=relative(0x0f,0x84);
    take(0x48,0x8b,0xb4,0x24);imm(f.namePointer);
    take(0x31,0xc9,0x80,0x3c,0x0e,0,0x74,19,0x48,0xff,0xc1,0x48,0x3b,0x8c,0x24);imm(f.inputCount);
    rejections.push(relative(0x0f,0x87));take(0xeb,231,0x48,0x85,0xc9);rejections.push(relative(0x0f,0x84));
    take(0x48,0x89,0xc8);save(f.nameBytes);take(0x4c,0x89,0xef,0x48,0x03,0xbc,0x24);imm(f.utf8Base);take(0xfc,0xf3,0xa4);
    affine(f.inputCount,g.nameWords,u);copy(f.nameBase,u+8);copy(f.nameBytes,u+16);copy(f.utf8Base,u+24);
    copy(f.nameBytes,u+32);call(u,"ci_decode");word(f.nameBase,0);rejections.push(notOne());
    constant(40,w);copy(f.selectionBase,w+8);copy(v,w+16);copy(f.graphBase,w+24);
    copy(v+16,w+32);copy(f.tokenBase,w+40);copy(f.n,w+48);constant(g.sourceBase[1],w+56);
    copy(u,w+64);copy(f.nameBase,w+72);call(w,"cc_select");word(f.selectionBase,0);rejections.push(notOne());
    word(f.selectionBase,4);save(f.ordinal);same(done,at(),"entry selection continuation");
  }
  function diagnostic(text,status,fd=2){
    const address=relative(0x48,0x8d,0x35);take(0xba);imm(Buffer.byteLength(text));take(0xbf);imm(fd);
    const loop=at();take(0xb8);imm(1);take(0x0f,0x05,0x48,0x83,0xf8,0xfc);
    same(relative(0x0f,0x84),loop,"diagnostic EINTR");take(0x48,0x85,0xc0);const stop=relative(0x0f,0x8e);
    take(0x48,0x01,0xc6,0x48,0x29,0xc2);same(relative(0x0f,0x85),loop,"diagnostic write");
    if(fd===2)same(stop,at(),"diagnostic failure");else errors.push(stop);
    exit(status);messages.push({address,data:Buffer.from(text)});
  }
  function exits(){
    exit(0);const io=at();diagnostic("gs-native: input/output failed\n",2);
    const reject=at();diagnostic("gs-native: source, entry or native projection rejected\n",3);
    const allocation=at();diagnostic("gs-native: memory allocation failed\n",4);
    const usage=at();diagnostic("Usage: gs-native <source.gs|-> [entry]\n",64);
    const help=at();diagnostic("Usage: gs-native <source.gs|-> [entry]\n",0,1);
    if(usages.some(x=>x!==usage))invalid("command usage branch");
    if(helps.some(x=>x!==help))invalid("command help branch");
    return {io,reject,allocation};
  }
  function data(start){
    for(const {address,data} of messages){
      if(address!==start||!b.subarray(start,start+data.length).equals(data))invalid("command diagnostic payload");
      start+=data.length;
    }
    if(start!==b.length)invalid("command trailing image bytes");
  }
  return {input,geometry,source,select,exits,data};
}

// Command transport joins the existing native frontend after UTF-8 ingress.
// Every instruction fragment comes from GS; this stage-0 linker supplies
// only checked frame coordinates, native entry relocations and control flow.
import {nativeFunctions as command} from "../scripts/legacy-archive/generated/native-elf-command.mjs";
import {nativeFunctions as gs} from "../scripts/legacy-archive/generated/native-elf-record.mjs";
import {nativeFunctions as elf} from "../scripts/legacy-archive/generated/native-elf.mjs";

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

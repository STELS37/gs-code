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

// Independent decoder of the native frontend's entry protocol. This
// module deliberately does not import the GS instruction templates or
// the ELF emitter. The two record bodies are replayed canonically.
import {createHash} from "node:crypto";
import {checkNativeLinuxElfHeader} from "./native-machine-linux-header-verify.mjs";
import {linuxFrontendPlan,nativeFrontendProgram} from "./native-machine-linux-frontend-plan.mjs";

const invalid=m=>{throw new Error("GS Linux frontend image: "+m);};
const digest=b=>createHash("sha256").update(b).digest("hex");

export function checkLinuxFrontendImage(plan,image){
  if(!(image instanceof Uint8Array))invalid("expected executable bytes");
  const b=Buffer.from(image),entry=176;
  checkNativeLinuxElfHeader(b);
  const {program,kernel,table,grammarWords,geometry:g,maximum,mode,entry:kernelEntry,frame:f}=plan;
  const observeMode=mode==="compiler-observe",regionMode=mode==="compiler-region",compilerMode=mode==="compiler"||observeMode||regionMode,moduleMode=mode!=="expression";
  let p=entry;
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
    copy(f.n,a+64);constant(0,a+72);copy(s,a+80);copy(f.symbolBase,a+88);copy(f.n,a+96);
    const collect=p;call(a,"sl_select");checkedStatus(f.selectionBase);
    word(f.selectionBase,16);slotLimit(f.tokenCount);save(f.bodyStart);
    word(f.selectionBase,20);slotLimit(f.tokenCount);save(f.bodyEnd);
    load(f.bodyEnd);take(0x48,0x2b,0x84,0x24);imm(f.bodyStart);positive();save(f.bodyCount);
    affine(f.bodyCount,g.graphWords,w);copy(f.parseBase,w+8);
    copy(v+16,w+16);copy(f.tokenBase,w+24);copy(f.bodyStart,w+32);copy(f.bodyEnd,w+40);
    call(w,"pg_parse_window");checkedStatus(f.parseBase);
    affine(f.n,g.arithmeticWords,l);copy(f.arithmeticBase,l+8);
    copy(w,l+16);copy(f.parseBase,l+24);copy(v+16,l+32);copy(f.tokenBase,l+40);
    copy(f.n,l+48);constant(0,l+56);copy(s,l+64);copy(f.symbolBase,l+72);
    affine(f.n,g.selectionWords,l+80);copy(f.selectionBase,l+88);call(l,"sa_lower_template");checkedStatus(f.arithmeticBase);
    copy(q,k);copy(f.inventoryBase,k+8);copy(l,k+16);copy(f.arithmeticBase,k+24);
    affine(f.n,g.selectionWords,k+32);copy(f.selectionBase,k+40);copy(f.n,k+48);call(k,"sl_collect");
    activeStatus(f.inventoryBase);repeat(collect);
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
  }
  take(0x48,0x81,0xec);imm(f.bytes);
  take(0x48,0x89,0xe6,0xba);imm(observeMode?24:compilerMode?16:8);transfer(0,false);
  if(compilerMode){copy(f.sourceBytes,f.ordinal);load(f.ordinal);limit(maximum);
    if(observeMode){copy(f.grammarBase,f.observation);load(f.observation);limit(maximum);}
    else constant(regionMode?0xfffffffe:0xffffffff,f.observation);}
  load(f.n);take(0x48,0x3d);imm(maximum);rejections.push(relative(0x0f,0x87));
  affine(f.n,g.sourceBytes,f.sourceBytes);copy(f.sourceBytes,f.grammarBase);
  affine(f.n,g.tokenBase,f.tokenBase);affine(f.n,g.graphBase,f.graphBase);
  if(moduleMode){
    affine(f.n,g.symbolBase,f.symbolBase);affine(f.n,g.lookupBase,f.lookupBase);
  }
  if(compilerMode){
    affine(f.n,g.selectionBase,f.selectionBase);affine(f.n,g.arithmeticBase,f.arithmeticBase);
    affine(f.n,g.parseBase,f.parseBase);affine(f.n,g.inventoryBase,f.inventoryBase);
    affine(f.n,g.expansionBase,f.expansionBase);affine(f.n,g.codeBase,f.codeBase);
  }
  affine(f.n,g.totalBytes);take(0x49,0x89,0xc4);
  const t=f.tokenVector,v=f.graphVector;
  affine(f.n,g.tokenWords,t);copy(f.tokenBase,t+8);copy(f.n,t+16);
  constant(0,t+24);constant(grammarWords,t+32);copy(f.grammarBase,t+40);

  // One anonymous RW arena. The admitted affine extent fits the
  // unsigned coordinates of the record ABI.
  take(0x31,0xff,0x4c,0x89,0xe6,0x48,0x85,0xf6,0x75,5,0xbe);imm(1);
  take(0xba);imm(3);take(0x41,0xba);imm(34);
  take(0x49,0xc7,0xc0);imm(0xffffffff);
  take(0x45,0x31,0xc9,0xb8);imm(9);take(0x0f,0x05,0x48,0x85,0xc0);
  allocations.push(relative(0x0f,0x88));take(0x49,0x89,0xc5);
  regionTransfer(t+24,f.sourceBytes,0);
  const grammarAddress=relative(0x48,0x8d,0x35);
  take(0x4c,0x89,0xef,0x48,0x03,0xbc,0x24);imm(f.grammarBase);
  take(0xb9);imm(grammarWords);take(0xfc,0xf3,0xa5);
  call(t,"frontend_tokens");

  word(f.tokenBase,0);const lexical=notOne();if(compilerMode)rejections.push(lexical);
  word(f.tokenBase,4);slotLimit(f.n);save(f.tokenCount);
  affine(f.tokenCount,g.graphWords,v);copy(f.graphBase,v+8);
  affine(f.tokenCount,g.tokenWords,v+16);copy(f.tokenBase,v+24);
  if(moduleMode){copy(f.n,v+32);constant(0,v+40);}
  affine(f.tokenCount,g.tokenBytes,f.tokenBytes);call(v,kernelEntry);
  if(moduleMode){
    word(f.graphBase,0);const noSymbols=notOne(),s=f.symbolVector,d=f.lookupVector;
    if(compilerMode)rejections.push(noSymbols);
    affine(f.n,g.symbolWords,s);copy(f.symbolBase,s+8);
    copy(v+16,s+16);copy(f.tokenBase,s+24);copy(f.n,s+32);constant(0,s+40);
    call(s,"si_index");word(f.symbolBase,0);rejections.push(notOne());
    affine(f.n,g.lookupWords,d);copy(f.lookupBase,d+8);copy(v,d+16);copy(f.graphBase,d+24);
    copy(s,d+32);copy(f.symbolBase,d+40);copy(f.tokenCount,d+48);
    call(d,"si_declarations");
    if(compilerMode)checkedStatus(f.lookupBase);
    else{affine(f.tokenCount,g.symbolBytes,f.symbolBytes);
      if(noSymbols!==p)invalid("module diagnostic symbol target");}
  }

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
  exit(0);const io=p;exit(2);const reject=p;exit(3);const allocation=p;exit(4);
  if(errors.some(x=>x!==io)||rejections.some(x=>x!==reject)||allocations.some(x=>x!==allocation))
    invalid("error branch target");
  const kernelOffset=p,tableOffset=p+kernel.bytes.length;
  if(calls.some(c=>c.target!==kernelOffset+kernel.entrypoints[c.name]))invalid("kernel entry relocation");
  if(grammarAddress!==tableOffset||!b.subarray(p,tableOffset).equals(Buffer.from(kernel.bytes))||
    !b.subarray(tableOffset).equals(table))invalid("record bodies or embedded grammar differ from canonical lowering");

  return {schema:"gs-code/native-linux-frontend-v1",status:"reproduced",target:"linux-x86_64-elf",
    semanticHash:program.semanticHash,imageHash:digest(b),bytes:b.length,
    entry:{offset:entry,bytes:kernelOffset-entry,verification:"independent-protocol-decoder"},
    input:{header:observeMode?"u64-le source-unit count, zero-based declaration ordinal and result coordinate ordinal":compilerMode?"u64-le source-unit count and zero-based declaration ordinal":"u64-le source-unit count",units:"UTF-16 code units in s32-le words",maximumUnits:maximum},
    output:compilerMode?{encoding:"u8",mode,layout:regionMode?"candidate x86-64 read-only region kernel":"candidate signed x86-64 scalar kernel",
      admission:"source-level proof and executable admission are checked separately"}:
      {encoding:"s32-le",mode,layout:"token header and live rows; graph header and live nodes"+(mode==="module"?"; on module success symbol header and token-symbol IDs, declaration lookup diagnostic header":"")+"; on lexical error only token header; on syntax error no graph nodes"},
    geometry:{arenaBytes:g.totalBytes,tokenWords:g.tokenWords,graphWords:g.graphWords,grammarWords},
    kernel:{offset:kernelOffset,bytes:kernel.bytes.length,hash:digest(kernel.bytes),entrypoints:kernel.entrypoints,
      verification:"canonical-record-lowering-replay",addressEvidence:kernel.addressEvidence,machine:kernel.machine},
    grammar:{offset:tableOffset,bytes:table.length,hash:digest(table)},
    options:{registerAllocation:plan.registerAllocation,mode},
    runtime:{interpreter:false,dynamicLinker:false,libc:false,systemCalls:["read","mmap","write","exit"],
      processes:1,arenaMappings:1,recordEntries:kernel.entries.length,lexicalTraceBuffer:false,intermediateTransfers:0},
    exitCodes:{successOrDiagnostic:0,io:2,representation:3,allocation:4}};
}
export function verifyNativeLinuxFrontend(input,image,options={}){
  return checkLinuxFrontendImage(linuxFrontendPlan(input??nativeFrontendProgram(options.mode),options),image);
}

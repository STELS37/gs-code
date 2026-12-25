import { createHash } from 'node:crypto';
import { checkNativeLinuxElfHeader, checkNativeLinuxEffectBoundary } from './native-machine-linux-verify.mjs';
import { linuxFrontendPlan, nativeFrontendProgram } from './native-machine-linux-frontend-plan.mjs';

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

// --- Merged from src/native-machine-linux-frontend-verify.mjs (GS-CODE-RETIRE-ROOT-MJS-MASS-CLUSTER-R11) ---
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

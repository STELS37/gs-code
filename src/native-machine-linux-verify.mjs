import { createHash } from 'node:crypto';
import { linuxExecutableDomain } from './native-machine-linux.mjs';
import { verifyNativeMachine } from './native-machine-verify.mjs';
import { validateNativeProgram } from './native-language.mjs';
import { linuxUsesRegions, linuxUsesDivRem } from './native-machine-linux-regions.mjs';
import { verifyNativeLinuxRegions, nativeRegionInputLayout } from './native-machine-linux-regions-verify.mjs';
import { machineArguments } from './native-machine-domain.mjs';
import { composeNativeTotalCalls } from './native-codegen.mjs';
import { mapNativeExpressionGraph } from './native-expression-graph.mjs';

// Independent decoder of the exact ELF layout and entry protocol.
// Does not import the emitter or its generated GS byte templates.

const invalid=reason=>{throw new Error("GS Linux executable: "+reason);};
const sha=bytes=>createHash("sha256").update(bytes).digest("hex");
const entry=176;
function checkKernel(program,name,bytes,proofCacheDir,observation){
  const failures=[];
  for(const [width,interpretation] of [[32,"unsigned"],[32,"signed"],[64,"signed"]]){
    try{return verifyNativeMachine(program,name,bytes,{width,interpretation,proofCacheDir,target:"x86_64-sysv",observation});}
    catch(e){failures.push(e.message);}
  }
  invalid("unverified kernel "+name+": "+failures.join("; "));
}
export function verifyNativeLinuxExecutable(input,name,image,{proofCacheDir,regionOptions,isolate,observation,selfhost=false}={}){
  const validated=validateNativeProgram(input);
  if(!selfhost&&regionOptions===undefined&&observation===undefined&&linuxUsesDivRem(validated,name)){
    return verifyNativeLinuxRegions(validated,name,image,{kind:"safe64",allowScalar:true,isolate});
  }
  if(linuxUsesRegions(validated,name)||(selfhost||regionOptions?.backend==="source")&&sourceRegionResult(validated.functions.find(f=>f.name===name)?.resultType)){
    if(observation!==undefined)invalid("scalar observation needs fixed input coordinates");
    // Explicit source selection is strict; selfhost is a preference that
    // the compiler can satisfy with its canonical record backend when
    // finite source projection is unsupported. Verify the actual image
    // against an independent decoder, never substitute or rebuild it.
    if(selfhost&&regionOptions?.backend===undefined){
      if(Object.values(regionOptions??{}).some(v=>v!==undefined))invalid("incompatible source region options");
      try{return verifyNativeLinuxRegions(validated,name,image,{backend:"source",isolate});}
      catch(sourceError){
        if(!linuxUsesRegions(validated,name))throw sourceError;
        try{return verifyNativeLinuxRegions(validated,name,image,{isolate});}
        catch{throw sourceError;}
      }
    }
    return verifyNativeLinuxRegions(validated,name,image,{...regionOptions,isolate});
  }
  if(regionOptions!==undefined)throw new Error("Region options require a collection or text entry");
  const {program,fn,entryName,guard,guardName,fixedProjection,boolReturn,originalSemanticHash}=linuxExecutableDomain(validated,name,{observation});
  if(!(image instanceof Uint8Array))invalid("expected executable bytes");
  const b=Buffer.from(image);checkNativeLinuxElfHeader(b);
  const {bodyOffset,isolation}=checkNativeLinuxEffectBoundary(b,{read:fn.parameters.length>0,required:isolate===true});
  let p=bodyOffset;
  function take(expected){
    const bytes=Buffer.from(expected);
    if(p+bytes.length>b.length||!b.subarray(p,p+bytes.length).equals(bytes))invalid("entry instruction at "+p);
    p+=bytes.length;
  }
  function relative(op,width){
    take(op);
    if(p+width>b.length)invalid("truncated branch");
    const delta=b.readIntLE(p,width);p+=width;
    const target=p+delta;
    if(target<entry||target>=b.length)invalid("branch outside executable code");
    return target;
  }
  const failures=[];
  // Each loop implements exact prefix transfer, retrying only EINTR and
  // advancing by the number of bytes the kernel actually transferred.
  function transfer(count,fd){
    take([0x48,0x89,0xe6]); // rsi = rsp
    take([0xba,count,0,0,0]); // rdx = remaining
    take([0xbf,fd,0,0,0]); // rdi = fd
    const loop=p;
    take([0xb8,fd,0,0,0,0x0f,0x05]); // Linux read/write syscall
    take([0x48,0x83,0xf8,0xfc]); // EINTR
    if(relative([0x74],1)!==loop)invalid("EINTR retry target");
    take([0x48,0x85,0xc0]);
    failures.push(relative([0x0f,0x8e],4)); // <= 0
    take([0x48,0x01,0xc6,0x48,0x29,0xc2]); // advance and reduce
    if(relative([0x75],1)!==loop)invalid("short transfer retry target");
  }
  function args(){
    // SysV argument registers, reloaded after the admission call.
    for(const [i,r] of [7,6,2,1,8,9].slice(0,fn.parameters.length).entries()){
      const rex=0x48|(r>=8?4:0),modrm=((r&7)<<3)|4;
      take(i?[rex,0x8b,0x40|modrm,0x24,8*i]:[rex,0x8b,modrm,0x24]);
    }
  }
  function exit(status){take([0xbf,status,0,0,0,0xb8,60,0,0,0,0x0f,0x05,0x0f,0x0b]);}
  take([0x48,0x83,0xec,48]); // 16-byte aligned private argument/result frame
  if(fn.parameters.length)transfer(fn.parameters.length*8,0);
  let admissionAt,rejectAt;
  if(guard){
    args();admissionAt=relative([0xe8],4);
    take([0x48,0x85,0xc0]);rejectAt=relative([0x0f,0x84],4);
  }
  args();const computationAt=relative([0xe8],4);
  take([0x48,0x89,0x04,0x24]); // store complete signed 64-bit result
  transfer(8,1);exit(0);
  const failureAt=p;exit(2);
  const rejectedAt=p;exit(3);
  if(failures.some(x=>x!==failureAt)||(guard&&rejectAt!==rejectedAt))invalid("error branch target");
  if(guard?admissionAt!==p||computationAt<=admissionAt:computationAt!==p)
    invalid("noncontiguous kernel layout");
  const admission=guard?checkKernel(guard,guardName,b.subarray(admissionAt,computationAt),proofCacheDir):null;
  const computation=checkKernel(program,entryName,b.subarray(computationAt),proofCacheDir,observation);
  return {schema:"gs-code/native-linux-executable-v1",status:"verified",target:"linux-x86_64-elf",
    semanticHash:boolReturn?originalSemanticHash:program.semanticHash,
    ...(boolReturn?{loweredSemanticHash:program.semanticHash}:{}),
    function:name,imageHash:sha(b),bytes:b.length,
    entry:{offset:entry,bytes:p-entry},input:{encoding:"signed-i64-le",arguments:fn.parameters.map(x=>x.name),
      ...(fixedProjection?.inputLayout?{coordinates:fixedProjection.inputLayout}:{})},
    output:{encoding:"signed-i64-le",bytes:8,...(boolReturn?{logicalType:"bool",booleanEncoding:{false:"0",true:"1"}}:{}),...(fixedProjection?.outputCoordinate?{coordinate:fixedProjection.outputCoordinate}:{})},exitCodes:{success:0,io:2,precondition:3,...(isolation?{isolation:5}:{})},
    admission:admission?{offset:admissionAt,bytes:computationAt-admissionAt,evidence:admission}:null,
    computation:{offset:computationAt,bytes:b.length-computationAt,evidence:computation},
    runtime:{interpreter:false,dynamicLinker:false,libc:false,systemCalls:[...(fn.parameters.length?["read"]:[]),"write","exit"],...(isolation?{isolation}:{})}};
}

// --- Merged from src/native-machine-linux-verify.mjs (GS-CODE-RETIRE-ROOT-MJS-MASS-CLUSTER-R11) ---
// Independent ELF64 header decoder shared by all Linux executable routes.
const _r11g1_invalid=reason=>{throw new Error("GS Linux executable: "+reason);};
const base=0x400000,_r11g1_entry=176;
export function checkNativeLinuxElfHeader(b){
  if(b.length<=_r11g1_entry)_r11g1_invalid("truncated image");
  const ident=Buffer.from("7f454c46020101000000000000000000","hex");
  if(!b.subarray(0,16).equals(ident))_r11g1_invalid("ELF identification");
  const field=(at,width,value)=>{
    const actual=width===8?b.readBigUInt64LE(at):BigInt(b.readUIntLE(at,width));
    if(actual!==BigInt(value))_r11g1_invalid("ELF field at "+at);
  };
  for(const [at,w,v] of [[16,2,2],[18,2,62],[20,4,1],[24,8,base+_r11g1_entry],[32,8,64],[40,8,0],
    [48,4,0],[52,2,64],[54,2,56],[56,2,2],[58,2,0],[60,2,0],[62,2,0],
    [64,4,1],[68,4,5],[72,8,0],[80,8,base],[88,8,base],[96,8,b.length],[104,8,b.length],[112,8,4096],
    [120,4,0x6474e551],[124,4,6],[128,8,0],[136,8,0],[144,8,0],[152,8,0],[160,8,0],[168,8,16]])field(at,w,v);
}

// Decode the actual bootstrap instructions and cBPF control flow. The
// expected policy is independently reconstructed from the protocol's
// effects, not from the GS emitter or a supplied manifest.
export function checkNativeLinuxEffectBoundary(b,{read=true,memory=false,required=false,effectRules}={}){
  if(b[_r11g1_entry]!==0xb8){
    if(required)_r11g1_invalid("required Linux effect boundary missing");
    return {bodyOffset:_r11g1_entry,isolation:undefined};
  }
  let p=_r11g1_entry;
  function take(...bytes){
    if(!b.subarray(p,p+bytes.length).equals(Buffer.from(bytes)))_r11g1_invalid("effect bootstrap instruction at "+p);
    p+=bytes.length;
  }
  function rel(...op){
    take(...op);
    if(p+4>b.length)_r11g1_invalid("truncated effect relocation");
    const v=b.readInt32LE(p);p+=4;return p+v;
  }
  // prctl(PR_SET_NO_NEW_PRIVS,1,0,0,0); fail closed.
  take(0xb8,157,0,0,0,0xbf,38,0,0,0,0xbe,1,0,0,0,
    0x31,0xd2,0x45,0x31,0xd2,0x45,0x31,0xc0,0x0f,0x05,0x48,0x85,0xc0);
  const firstFail=rel(0x0f,0x85);
  take(0x48,0x83,0xec,16,0x66,0xc7,0x04,0x24);
  if(p+2>b.length)_r11g1_invalid("effect filter size");
  const count=b.readUInt16LE(p);p+=2;
  const filterAt=rel(0x48,0x8d,0x05);
  take(0x48,0x89,0x44,0x24,8);
  // seccomp(SECCOMP_SET_MODE_FILTER,0,&sock_fprog)
  take(0xb8,61,1,0,0,0xbf,1,0,0,0,0x31,0xf6,0x48,0x89,0xe2,0x0f,0x05,0x48,0x85,0xc0);
  const secondFail=rel(0x0f,0x85);
  take(0x48,0x83,0xc4,16);
  const bodyOffset=rel(0xe9);
  if(firstFail!==p||secondFail!==p)_r11g1_invalid("effect bootstrap failure branch");
  take(0xbf,5,0,0,0,0xb8,60,0,0,0,0x0f,0x05,0x0f,0x0b);
  if(filterAt!==p||p+count*8!==bodyOffset||bodyOffset>=b.length)_r11g1_invalid("effect filter or body layout");
  const kill=0x80000000,allow=0x7fff0000;
  const rules=effectRules??[
    ...(read?[{number:0,name:"read",args:[[0,0n]]}]:[]),
    {number:1,name:"write",args:[[0,1n]]},
    ...(memory?[{number:9,name:"mmap",args:[[0,0n],[2,3n],[3,34n],[4,-1n],[5,0n]]}]:[]),
    {number:60,name:"exit",args:[]}
  ];
  const expected=[];
  function equal(offset,value){
    expected.push([0x20,0,0,offset],[0x15,1,0,value],[0x06,0,0,kill]);
  }
  equal(4,0xc000003e);expected.push([0x20,0,0,0]);
  for(const rule of rules){
    const alternatives=rule.alternatives??[rule.args],
      lengths=alternatives.map((args,i)=>args.length*(i===alternatives.length-1?6:4)+1);
    expected.push([0x15,0,lengths.reduce((a,b)=>a+b,0),rule.number]);
    for(let i=0;i<alternatives.length;i++){
      const args=alternatives[i],last=i===alternatives.length-1;
      let remaining=lengths[i];
      for(const [index,value] of args){
        const u=BigInt.asUintN(64,value),at=16+8*index;
        for(const [offset,word] of [[at,Number(u&0xffffffffn)],[at+4,Number(u>>32n)]]){
          if(last)equal(offset,word);
          else{
            // A nonfinal alternative tries the next complete geometry;
            // the final alternative must reject a mismatching argument.
            remaining-=2;expected.push([0x20,0,0,offset],[0x15,0,remaining,word]);
          }
        }
      }
      expected.push([0x06,0,0,allow]);
    }
  }
  expected.push([0x06,0,0,kill]);
  if(count!==expected.length)_r11g1_invalid("effect filter instruction count");
  for(const [op,jt,jf,k] of expected){
    if(b.readUInt16LE(p)!==op||b[p+2]!==jt||b[p+3]!==jf||b.readUInt32LE(p+4)!==k)
      _r11g1_invalid("effect filter instruction at "+p);
    p+=8;
  }
  return {bodyOffset,isolation:{kind:"linux-seccomp-bpf",architecture:"x86_64",noNewPrivileges:true,
    failureExitCode:5,filterOffset:filterAt,filterInstructions:count,bodyOffset,
    setupSystemCalls:["prctl","seccomp"],defaultAction:"kill-process",
    allowed:rules.map(r=>({number:r.number,name:r.name,
      ...(r.alternatives?{alternatives:r.alternatives.map(args=>args.map(([index,value])=>({index,value:String(value)})))}:
        {arguments:r.args.map(([index,value])=>({index,value:String(value)}))})}))}};
}

// --- Merged from src/native-machine-linux-verify.mjs (GS-CODE-RETIRE-ROOT-MJS-MASS-CLUSTER-R12) ---
// Shared physical owner for native scalar and streaming result demands.

// Immutable region coordinates compose without observing payload cells.
// Each span denotes an original region, an absolute start and a count.
// Concatenation preserves order, a slice intersects the logical interval
// with each span, and a choice gives inactive spans an empty extent.
// All arithmetic is exact GS integer arithmetic, before machine lowering.
function borrowedSpans(program,fn,regions,enableSpans){
  const composed=composeNativeTotalCalls(program,fn.name,{region:fn.body});
  if(composed.status!=="equivalent")return undefined;
  const maximumInlineSpans=16,zero={op:"literal",type:"int",value:"0"},
    term=(op,type,...args)=>({op,type,args}),
    isZero=x=>x===zero||x.op==="literal"&&x.type==="int"&&x.value==="0",
    add=(a,b)=>isZero(a)?b:isZero(b)?a:term("add","int",a,b),
    sub=(a,b)=>a===b?zero:isZero(b)?a:term("sub","int",a,b),
    pick=(c,a,b)=>a===b?a:c.op==="literal"?(c.value?a:b):term("if","int",c,a,b),
    nonnegative=x=>isZero(x)?zero:pick(term("lt","bool",x,zero),zero,x),
    clamp=(x,limit)=>{const lo=nonnegative(x);return isZero(lo)?zero:pick(term("gt","bool",lo,limit),limit,lo);},
    lengthOp=fn.resultType==="ints"?"ints_len":"text_len";
  const [spans]=mapNativeExpressionGraph([composed.body],(e,children)=>{
    if(e.type!==fn.resultType)return undefined;
    if(e.op==="var"){
      const region=regions.findIndex(r=>r.name===e.name&&r.type===e.type);
      return region<0?undefined:[{region,start:zero,length:term(lengthOp,"int",e),whole:true}];
    }
    if(e.op==="ints"&&!e.args.length||e.op==="literal"&&e.type==="text"&&e.value==="")return [];
    if(e.op==="literal"&&e.type==="text"&&e.value.length>0)
      return enableSpans?[{region:-1,literal:e.value,start:zero,length:{op:"literal",type:"int",value:String(e.value.length)},whole:true}]:undefined;
    if((e.op==="text_concat"||e.op==="ints_concat")&&children.every(c=>c!==undefined)&&
      children[0].length+children[1].length<=maximumInlineSpans)return [...children[0],...children[1]];
    if(!enableSpans)return undefined;
    if(e.op==="if"&&children[1]&&children[2]){
      const [a,b]=[children[1],children[2]],c=e.args[0];
      if(a.some(s=>s.region<0)||b.some(s=>s.region<0))return undefined;
      if(a.length===1&&b.length===1&&a[0].region===b[0].region)
        return [{region:a[0].region,start:pick(c,a[0].start,b[0].start),length:pick(c,a[0].length,b[0].length)}];
      if(a.length+b.length>maximumInlineSpans)return undefined;
      return [...a.map(s=>({region:s.region,start:pick(c,s.start,zero),length:pick(c,s.length,zero)})),
        ...b.map(s=>({region:s.region,start:pick(c,zero,s.start),length:pick(c,zero,s.length)}))];
    }
    if(e.op==="text_slice"&&children[0]){
      const base=children[0];
      if(base.some(s=>s.region<0))return undefined;
      const total=base.reduce((n,s)=>add(n,s.length),zero),
        from=clamp(e.args[1],total),to=clamp(e.args[2],total);
      let prefix=zero;
      return base.map(s=>{
        // Clamp in the parent domain before subtraction, so an endpoint
        // at the signed minimum cannot overflow a machine coordinate.
        const start=clamp(sub(from,prefix),s.length),end=clamp(sub(to,prefix),s.length);
        prefix=add(prefix,s.length);
        return {region:s.region,start:add(s.start,start),length:nonnegative(sub(end,start))};
      });
    }
  });
  return spans;
}

export const sourceRegionResult=type=>type==="ints"||type==="text";
export function linuxBorrowedRegionPlan(input,name,{enableSpans=true}={}){
  const program=validateNativeProgram(input),fn=program.functions.find(f=>f.name===name);
  if(!fn||fn.resultType!=="int"&&!sourceRegionResult(fn.resultType))
    throw new Error("GS source region entry expects an integer, integer collection or text result");
  const streaming=sourceRegionResult(fn.resultType);
  const layout=nativeRegionInputLayout(fn,{allowScalar:streaming}),regions=layout.regions.map(r=>({
    name:r.parameter,type:r.kind==="i64"?"ints":"text",kind:r.kind,width:r.bytes
  })),scalars=fn.parameters.filter(p=>p.type==="int"||p.type==="bool");
  const headerBytes=8*(regions.length+scalars.length),vectorBytes=8*layout.lanes.length;
  const vectorEnd=headerBytes+vectorBytes;
  let frameBytes=Math.ceil(vectorEnd/16)*16;
  const lanes=layout.lanes.map((lane,i)=>{
    const region=regions.findIndex(r=>r.name===lane.parameter);
    const scalar=scalars.findIndex(s=>s.name===lane.parameter);
    const offset=headerBytes+(region>=0?16*region+(lane.kind==="pointer"?8:0):
      16*regions.length+8*scalar);
    return {...lane,register:machineArguments[i],offset,pointer:lane.kind==="pointer"};
  });
  const names=new Set(program.functions.map(f=>f.name));
  function fresh(base){while(names.has(base))base+="_";names.add(base);return base;}
  let guardName,guardProgram;
  const literal=value=>({op:"literal",type:"int",value:String(value)});
  if(fn.requires.length){
    guardName=fresh("gs_region_source_admission");
    const condition=fn.requires.reduce((a,b)=>({op:"and",type:"bool",args:[a,b]}));
    guardProgram=validateNativeProgram({schema:program.schema,functions:[...program.functions,{
      name:guardName,parameters:fn.parameters,resultType:"int",requires:[],ensures:[],
      body:{op:"if",type:"int",args:[condition,literal(1),literal(0)]}
    }]});
  }
  let output;
  if(streaming){
    const lengthName=fresh("gs_region_result_length"),elementName=fresh("gs_region_result_element");
    let indexName="gs_region_output_index";
    while(fn.parameters.some(p=>p.name===indexName))indexName+="_";
    const width=fn.resultType==="ints"?8:2,view=borrowedSpans(program,fn,regions,enableSpans),
      segments=view?.every(s=>s.whole)?view.map(s=>s.region>=0?s.region:{literal:s.literal,bytes:Buffer.from(s.literal,"utf16le")}):undefined,
      direct=segments?.length===1&&typeof segments[0]==="number"?segments[0]:-1,
      ranges=segments===undefined&&view?.every(s=>s.region>=0)?view:undefined,
      kind=direct>=0?"borrowed":segments?"segments":ranges?"spans":"stream";
    let literals;
    if(kind==="segments"&&segments.some(s=>typeof s!=="number")){
      const byHex=new Map();literals=[];
      for(const seg of segments){
        if(typeof seg==="number")continue;
        const hex=seg.bytes.toString("hex");
        let entry=byHex.get(hex);
        if(!entry){entry={label:"rodata_lit_"+literals.length,bytes:seg.bytes,literal:seg.literal};byHex.set(hex,entry);literals.push(entry);}
        seg.label=entry.label;
      }
    }
    const lengthOp=width===8?"ints_len":"text_len",elementOp=width===8?"ints_get":"text_at";
    const length={name:lengthName,parameters:fn.parameters,resultType:"int",requires:fn.requires,ensures:[],
      body:{op:lengthOp,type:"int",args:[fn.body]}};
    const element={name:elementName,parameters:[...fn.parameters,{name:indexName,type:"int"}],
      resultType:"int",requires:fn.requires,ensures:[],
      body:{op:elementOp,type:"int",args:[fn.body,{op:"var",type:"int",name:indexName},...(width===8?[literal(0)]:[])]}};
    // Exact borrowed concatenations use existing input regions directly.
    // Only a result that needs actual computation needs an index lane.
    if(kind==="stream"&&lanes.length>=6)throw new Error("GS streaming result needs an index lane in the six-word native ABI");
    // Spans are proved scalar coordinate demands. For a single span
    // the original length demand is also its exact length.
    const countOffset=frameBytes,indexOffset=frameBytes+8,usedOffset=frameBytes+16,
      bufferOffset=frameBytes+32,bufferBytes=4096,spanFunctions=[];
    const spans=ranges?.map((s,i)=>{
      const startName=fresh("gs_region_span_start_"+i),countName=ranges.length===1?undefined:fresh("gs_region_span_count_"+i);
      const coordinate=(name,body)=>({name,parameters:fn.parameters,resultType:"int",requires:fn.requires,ensures:[],body});
      spanFunctions.push(coordinate(startName,s.start));
      if(countName)spanFunctions.push(coordinate(countName,s.length));
      return {region:s.region,startName,countName,startOffset:bufferOffset+16*i,
        lengthOffset:countName?bufferOffset+16*i+8:countOffset};
    });
    const projectionProgram=validateNativeProgram({schema:program.schema,functions:[
      ...program.functions,length,...(kind==="stream"?[element]:spanFunctions)]});
    // Only computed elements reserve a page. Borrowed spans reserve
    // two checked coordinates per physical transfer, not result cells.
    frameBytes=kind==="stream"?bufferOffset+bufferBytes:bufferOffset+16*(spans?.length??0);
    output={kind,width,direct,segments,spans,...(literals?{literals}:{}),lengthName,elementName,indexName,
      demandNames:[lengthName,...(kind==="stream"?[elementName]:spanFunctions.map(f=>f.name))],
      program:projectionProgram,countOffset,indexOffset,usedOffset,bufferOffset,bufferBytes,
      indexRegister:machineArguments[lanes.length]};
  }
  return {program,fn,regions,scalars,headerBytes,vectorBytes,frameBytes,
    borrowed:{lanes,layout,guardProgram,output},guardName};
}

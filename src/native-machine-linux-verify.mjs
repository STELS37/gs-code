import { createHash } from 'node:crypto';
import { linuxExecutableDomain, linuxUsesRegions, linuxUsesDivRem, linuxRegionPlan } from './native-machine-linux.mjs';
import { verifyNativeMachine, decodeNativeMachine, verifyScalarControlRefinement } from './native-machine-verify.mjs';
import { validateNativeProgram } from './native-language.mjs';
import { machineArguments, composeNativeAdmittedCalls, machineDomain, machinePolynomial, polynomialIdentity, machineResultRange, machineResultFits, MachineLoweringUnsupported, projectFixedNativeExpressions, projection } from './native-machine-domain.mjs';
import { composeNativeTotalCalls } from './native-codegen.mjs';
import { mapNativeExpressionGraph } from './native-expression-graph.mjs';
import { createNativeCertificate, verifyNativeCertificate } from './native-proof.mjs';
import { nativeGraphSchema } from './native-program-codec.mjs';
import { isNativeArithmeticRegion } from './native-polynomial.mjs';
import { machineControlPlan, machineConditionalInterval } from './native-machine-control.mjs';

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

// --- Merged from src/native-machine-linux-verify.mjs (GS-CODE-RETIRE-ROOT-MJS-MASS-CLUSTER-R13) ---
// Independent decoder of the dynamic-region entry protocol. The native
// record body is compared with fresh canonical lowering, not represented
// as having the independent machine-equivalence proof of scalar kernels.

const _r13g1_invalid=m=>{throw new Error("GS Linux regions image: "+m);};
const digest=b=>createHash("sha256").update(b).digest("hex");

export function checkLinuxRegionImage(plan,image,{isolate}={}){
  if(!(image instanceof Uint8Array))_r13g1_invalid("expected executable bytes");
  const b=Buffer.from(image),entry=176;
  checkNativeLinuxElfHeader(b);
  const {program,fn,projected,guardName,regions,scalars,kind,width,domains,kernel,headerBytes,frameBytes,borrowed,outputSlice,outputSpan,zeroOwned,resident,responseOffset,mapped}=plan;
  const effectRules=mapped?[
    {number:0,name:"read",args:[[0,0n]]},{number:1,name:"write",args:[[0,1n]]},
    {number:5,name:"fstat",args:[[0,3n]]},
    {number:9,name:"mmap",alternatives:[
      [[0,0n],[2,3n],[3,34n],[4,-1n],[5,0n]],
      mapped.dynamic?[[2,1n],[3,18n],[4,3n]]:
        [[1,BigInt(mapped.mapBytes)],[2,1n],[3,18n],[4,3n],[5,BigInt(mapped.mapOffset)]]]},
    {number:60,name:"exit",args:[]}]:undefined;
  const {bodyOffset,isolation}=checkNativeLinuxEffectBoundary(b,{memory:true,required:isolate===true,effectRules});
  let p=bodyOffset;
  const stream=borrowed?.output;
  function take(...words){
    const bytes=Buffer.from(words);
    if(p+bytes.length>b.length||!b.subarray(p,p+bytes.length).equals(bytes))_r13g1_invalid("entry instruction at "+p);
    p+=bytes.length;
  }
  function imm(value){
    if(p+4>b.length||b.readUInt32LE(p)!==value)_r13g1_invalid("entry immediate at "+p);
    p+=4;
  }
  function relative(...op){
    take(...op);
    if(p+4>b.length)_r13g1_invalid("truncated relative transfer");
    const delta=b.readInt32LE(p);p+=4;
    const target=p+delta;
    if(target<entry||target>=b.length)_r13g1_invalid("relative transfer outside executable");
    return target;
  }
  function exit(status){take(0xbf);imm(status);take(0xb8);imm(60);take(0x0f,0x05,0x0f,0x0b);}
  const errors=[],rejections=[],allocations=[],calls=[],frameRejections=[];
  const payloadRejections=resident?frameRejections:rejections;
  let next,cleanTarget;
  function transfer(fd,dynamic){
    let empty;
    if(dynamic){take(0x48,0x85,0xd2);empty=relative(0x0f,0x84);}
    take(0xbf);imm(fd);
    const loop=p;
    take(0xb8);imm(fd);take(0x0f,0x05,0x48,0x83,0xf8,0xfc);
    if(relative(0x0f,0x84)!==loop)_r13g1_invalid("EINTR retry");
    take(0x48,0x85,0xc0);errors.push(relative(0x0f,0x8e));
    take(0x48,0x01,0xc6,0x48,0x29,0xc2);
    if(relative(0x0f,0x85)!==loop)_r13g1_invalid("partial transfer retry");
    if(dynamic&&empty!==p)_r13g1_invalid("zero-length transfer target");
  }
  function stackTransfer(n,fd){take(0x48,0x89,0xe6,0xba);imm(n);transfer(fd,false);}
  function mapping(){
    take(0x31,0xff,0x4c,0x89,0xe6,0x48,0x85,0xf6,0x75,5,0xbe);imm(1);
    take(0xba);imm(3);take(0x41,0xba);imm(34);
    take(0x49,0xc7,0xc0);imm(0xffffffff);
    take(0x45,0x31,0xc9,0xb8);imm(9);
    take(0x0f,0x05,0x48,0x85,0xc0);
    allocations.push(relative(0x0f,0x88));take(0x49,0x89,0xc5);
  }
  function reply(status,scalar=false,span=false){
    if(!resident){transfer(1,!scalar);return;}
    if(span)take(0x48,0x89,0xf3);
    take(0x49,0x89,0xd7,0x48,0xc7,0x84,0x24);imm(responseOffset);imm(status);
    take(0x48,0x89,0x94,0x24);imm(responseOffset+8);
    take(0x48,0x8d,0xb4,0x24);imm(responseOffset);take(0xba);imm(16);
    transfer(1,false);
    if(status===0){
      if(span)take(0x48,0x89,0xde);
      else if(scalar)take(0x48,0x89,0xe6);else take(0x4c,0x89,0xee);
      take(0x4c,0x89,0xfa);transfer(1,true);
    }
  }
  function wipe(){
    take(0xfc,0x4c,0x89,0xef,0x4c,0x89,0xe1,0x31,0xc0,0xf3,0xaa,
      0x48,0x89,0xe7,0xb9);imm(mapped?.dynamic?responseOffset+16:frameBytes);take(0xf3,0xaa);
    if(relative(0xe9)!==next)_r13g1_invalid("resident request loop target");
  }
  take(0x48,0x81,0xec);imm(frameBytes);
  if(resident){
    if(mapped?.dynamic){
      // Boot geometry is read into persistent stack coordinates, not the
      // transient request frame. All address arithmetic is checked.
      take(0x48,0x8d,0xb4,0x24);imm(mapped.bootOffset);take(0xba);imm(mapped.bootBytes);transfer(0,false);
      take(0x48,0x8b,0x84,0x24);imm(mapped.recordsAt);
      take(0x48,0x85,0xc0);rejections.push(relative(0x0f,0x84));
      take(0x41,0xb8);imm(Math.floor(0xffffffff/width));take(0x4c,0x39,0xc0);rejections.push(relative(0x0f,0x87));
      take(0x48,0xc1,0xe0,Math.log2(width),0x48,0x8b,0x94,0x24);imm(mapped.bootOffset);
      take(0x48,0x01,0xc2);rejections.push(relative(0x0f,0x82));
      take(0x48,0x89,0x94,0x24);imm(mapped.endAt);
      take(0x48,0x8b,0x94,0x24);imm(mapped.bootOffset);
      take(0x48,0x81,0xe2,0,240,255,255,0x48,0x89,0x94,0x24);imm(mapped.mapOffsetAt);
      take(0x48,0x8b,0x94,0x24);imm(mapped.bootOffset);take(0x81,0xe2,255,15,0,0);
      take(0x48,0x01,0xd0,0x48,0x89,0x84,0x24);imm(mapped.mapBytesAt);
      take(0xb9);imm(mapped.ownedPages);take(0x48,0x01,0xca,0x48,0x89,0x94,0x24);imm(mapped.baseAt);
      take(0xb9);imm(mapped.ownedPages);take(0x48,0x01,0xc8,0x41,0xb8);imm(0xffffffff);
      take(0x4c,0x39,0xc0);rejections.push(relative(0x0f,0x87));
      take(0x48,0x89,0x84,0x24);imm(mapped.arenaAt);
      const stat=p;
      take(0x48,0x8d,0xb4,0x24);imm(mapped.statOffset);
      take(0xbf);imm(3);take(0xb8);imm(5);take(0x0f,0x05,0x48,0x83,0xf8,0xfc);
      if(relative(0x0f,0x84)!==stat)_r13g1_invalid("dynamic file stat EINTR retry");
      take(0x48,0x85,0xc0);rejections.push(relative(0x0f,0x85));
      take(0x8b,0x84,0x24);imm(mapped.statOffset+24);take(0x25);imm(0xf000);
      take(0x3d);imm(0x8000);rejections.push(relative(0x0f,0x85));
      take(0x4c,0x8b,0x84,0x24);imm(mapped.endAt);
      take(0x4c,0x39,0x84,0x24);imm(mapped.statOffset+48);rejections.push(relative(0x0f,0x82));
      take(0x4c,0x8b,0xa4,0x24);imm(mapped.arenaAt);mapping();
      take(0xbf);imm(mapped.ownedPages);take(0x4c,0x01,0xef,0x48,0x8b,0xb4,0x24);imm(mapped.mapBytesAt);
      take(0xba);imm(1);take(0x41,0xba);imm(18);take(0x41,0xb8);imm(3);
      take(0x4c,0x8b,0x8c,0x24);imm(mapped.mapOffsetAt);
      take(0xb8);imm(9);take(0x0f,0x05,0x48,0x85,0xc0);allocations.push(relative(0x0f,0x88));
      take(0x48,0x39,0xf8);allocations.push(relative(0x0f,0x85));
    }else if(mapped){
      const stat=p;
      take(0x48,0x8d,0xb4,0x24);imm(mapped.statOffset);
      take(0xbf);imm(3);take(0xb8);imm(5);take(0x0f,0x05,0x48,0x83,0xf8,0xfc);
      if(relative(0x0f,0x84)!==stat)_r13g1_invalid("file stat EINTR retry");
      take(0x48,0x85,0xc0);rejections.push(relative(0x0f,0x85));
      take(0x8b,0x84,0x24);imm(mapped.statOffset+24);take(0x25);imm(0xf000);
      take(0x3d);imm(0x8000);rejections.push(relative(0x0f,0x85));
      take(0x49,0xb8);imm(mapped.end%4294967296);imm(Math.floor(mapped.end/4294967296));
      take(0x4c,0x39,0x84,0x24);imm(mapped.statOffset+48);rejections.push(relative(0x0f,0x8c));
      take(0x41,0xbc);imm(mapped.arenaBytes);mapping();
      take(0xbf);imm(mapped.ownedPages);take(0x4c,0x01,0xef,0xbe);imm(mapped.mapBytes);
      take(0xba);imm(1);take(0x41,0xba);imm(18);take(0x41,0xb8);imm(3);
      take(0x49,0xb9);imm(mapped.mapOffset%4294967296);imm(Math.floor(mapped.mapOffset/4294967296));
      take(0xb8);imm(9);take(0x0f,0x05,0x48,0x85,0xc0);allocations.push(relative(0x0f,0x88));
      take(0x48,0x39,0xf8);allocations.push(relative(0x0f,0x85));
    }else{take(0x41,0xbc);imm(resident.capacityBytes);mapping();}
    next=p;take(0x48,0x89,0xe6,0xba);imm(headerBytes);take(0xbf);imm(0);
    const loop=p;take(0xb8);imm(0);take(0x0f,0x05,0x48,0x83,0xf8,0xfc);
    if(relative(0x0f,0x84)!==loop)_r13g1_invalid("resident header EINTR retry");
    take(0x48,0x85,0xc0);errors.push(relative(0x0f,0x88));
    const advance=relative(0x0f,0x85);
    take(0x48,0x81,0xfa);imm(headerBytes);cleanTarget=relative(0x0f,0x84);
    errors.push(relative(0xe9));
    if(advance!==p)_r13g1_invalid("resident header advance target");
    take(0x48,0x01,0xc6,0x48,0x29,0xc2);
    if(relative(0x0f,0x85)!==loop)_r13g1_invalid("resident partial header retry");
  }else if(headerBytes)stackTransfer(headerBytes,0);
  // Each collection count and the cumulative byte extent must fit the
  // unsigned coordinate range before any memory allocation or copy.
  take(0x45,0x31,0xe4,0x45,0x31,0xf6,0xb9);imm(0xffffffff);
  for(let i=0;i<regions.length;i++){
    take(0x48,0x8b,0x84,0x24);imm(i*8);
    if(mapped&&i===regions.length-1){
      if(mapped.dynamic){
        take(0x48,0x3b,0x84,0x24);imm(mapped.recordsAt);rejections.push(relative(0x0f,0x85));
        take(0x48,0x89,0x84,0x24);imm(headerBytes+i*16);
        take(0x48,0x8b,0x84,0x24);imm(mapped.baseAt);
      }else{
        take(0x41,0xb8);imm(mapped.records);take(0x4c,0x39,0xc0);rejections.push(relative(0x0f,0x85));
        take(0x48,0x89,0x84,0x24);imm(headerBytes+i*16);
        take(0xb8);imm(mapped.base);
      }
      take(0x48,0x89,0x84,0x24);imm(headerBytes+i*16+8);
      continue;
    }
    if(plan.recordExtent!==undefined){
      take(0x41,0xb8);imm(plan.recordExtent);take(0x4c,0x39,0xc0);rejections.push(relative(0x0f,0x85));
    }
    take(0x48,0x39,0xc8);rejections.push(relative(0x0f,0x87));
    take(0x48,0x89,0x84,0x24);imm(headerBytes+i*16);
    take(0x4c,0x89,0xa4,0x24);imm(headerBytes+i*16+8);
    take(0x48,0xc1,0xe0,Math.log2(borrowed?regions[i].width:width),0x49,0x01,0xc4,0x49,0x39,0xcc);
    rejections.push(relative(0x0f,0x87));
    if(!i)take(0x4d,0x89,0xe6);
  }
  for(let i=0;i<scalars.length;i++){
    take(0x48,0x8b,0x84,0x24);imm((regions.length+i)*8);
    if(scalars[i].type==="bool"){take(0x48,0x83,0xf8,1);rejections.push(relative(0x0f,0x87));}
    take(0x48,0x89,0x84,0x24);imm(headerBytes+regions.length*16+i*8);
  }
  if(resident){
    take(0xb8);imm(resident.capacityBytes);take(0x49,0x39,0xc4);rejections.push(relative(0x0f,0x87));
  }else if(!borrowed||regions.length)mapping();
  if(!borrowed||regions.length){
    if(zeroOwned)take(0x4c,0x89,0xee,0x4c,0x01,0xf6,0x4c,0x89,0xe2,0x4c,0x29,0xf2);
    else take(0x4c,0x89,0xee,0x4c,0x89,0xe2);
    transfer(0,true);
  }
  if(kind==="safe64"){
    take(0x4c,0x89,0xee,0x4c,0x89,0xe1,0x48,0x85,0xc9);
    const done=relative(0x0f,0x84);
    take(0x49,0xb8,255,255,255,255,255,255,31,0,0x49,0xb9,1,0,0,0,0,0,224,255);
    const loop=p;
    take(0x48,0x8b,0x06,0x4c,0x39,0xc0);payloadRejections.push(relative(0x0f,0x8f));
    take(0x4c,0x39,0xc8);payloadRejections.push(relative(0x0f,0x8c));
    take(0x48,0x83,0xc6,8,0x48,0x83,0xe9,8);
    if(relative(0x0f,0x85)!==loop||done!==p)_r13g1_invalid("safe64 admission loop target");
  }
  function registerLane(register,offset,pointer){
    const low=register&7;
    take(register>=8?0x4c:0x48,0x8b,0x84|low<<3,0x24);imm(offset);
    if(pointer)take(register>=8?0x4d:0x4c,0x01,0xe8|low);
  }
  function invoke(name,element=false){
    if(borrowed){
      for(const {register,offset,pointer} of borrowed.lanes)registerLane(register,offset,pointer);
      if(element)registerLane(stream.indexRegister,stream.indexOffset,false);
      calls.push({name,target:relative(0xe8)});
    }else{
      take(0x4c,0x89,0xef);
      if(mapped?.dynamic){take(0x48,0x8b,0xb4,0x24);imm(mapped.arenaAt);}
      else if(mapped){take(0xbe);imm(mapped.arenaBytes);}else take(0x4c,0x89,0xe6);
      take(0x48,0x8d,0x94,0x24);imm(headerBytes);
      calls.push({name,target:relative(0xe8)});
      take(0x48,0x85,0xd2);payloadRejections.push(relative(0x0f,0x85));
    }
  }
  if(guardName){invoke(guardName);take(0x48,0x85,0xc0);payloadRejections.push(relative(0x0f,0x84));}
  invoke(fn.name);
  const literalRefs=[];
  if(stream){
    if(stream.kind==="spans"){
      take(0x48,0x89,0x84,0x24);imm(stream.countOffset);
      take(0x48,0xc7,0x84,0x24);imm(stream.usedOffset);imm(0);
      for(const span of stream.spans){
        const region=regions[span.region],count=borrowed.lanes.find(l=>l.parameter===region.name&&l.kind==="count");
        invoke(span.startName);take(0x48,0x89,0x84,0x24);imm(span.startOffset);
        if(span.countName){invoke(span.countName);take(0x48,0x89,0x84,0x24);imm(span.lengthOffset);}
        registerLane(0,span.startOffset,false);registerLane(2,count.offset,false);
        // Unsigned start <= count, then length <= count-start.
        // Each span is bounded by its original input, so the sum of
        // at most 16 admitted counts cannot overflow a machine word.
        take(0x48,0x39,0xd0);payloadRejections.push(relative(0x0f,0x87));
        take(0x48,0x29,0xc2,0x48,0x8b,0x8c,0x24);imm(span.lengthOffset);
        take(0x48,0x39,0xd1);payloadRejections.push(relative(0x0f,0x87));
        take(0x48,0x01,0x8c,0x24);imm(stream.usedOffset);
      }
      take(0x48,0x8b,0x84,0x24);imm(stream.countOffset);
      take(0x48,0x3b,0x84,0x24);imm(stream.usedOffset);
      payloadRejections.push(relative(0x0f,0x85));
    }
    // Inductive output geometry: index and used bytes start at zero.
    // Each iteration admits index<count, writes one complete cell in
    // the page, and advances by its width. Only a full page or the
    // exact final occupied prefix can be transferred.
    take(0x48,0x85,0xc0);payloadRejections.push(relative(0x0f,0x88));
    take(0x48,0x89,0x84,0x24);imm(stream.countOffset);
    take(0x48,0x8d,0xb4,0x24);imm(stream.countOffset);take(0xba);imm(8);transfer(1,false);
    if(stream.kind==="spans"){
      for(const span of stream.spans){
        const region=regions[span.region],ptr=borrowed.lanes.find(l=>l.parameter===region.name&&l.pointer);
        registerLane(6,ptr.offset,true);registerLane(0,span.startOffset,false);
        registerLane(2,span.lengthOffset,false);
        take(0x48,0x8d,0x34,stream.width===8?0xc6:0x46);
        take(0x48,0xc1,0xe2,stream.width===8?3:1);transfer(1,true);
      }
    }else if(stream.kind!=="stream"){
      // The plan reconstructs the exact ordered source concatenation.
      // Decode every transfer against the declared pointer/count pair.
      // With no output stores, no intermediate buffer is addressable.
      for(const seg of stream.segments){
        if(typeof seg==="number"){
          const region=regions[seg],ptr=borrowed.lanes.find(l=>l.parameter===region.name&&l.pointer),
            count=borrowed.lanes.find(l=>l.parameter===region.name&&l.kind==="count");
          registerLane(6,ptr.offset,true);registerLane(2,count.offset,false);
          take(0x48,0xc1,0xe2,stream.width===8?3:1);transfer(1,true);
        }else{
          const target=relative(0x48,0x8d,0x35);
          take(0xba);imm(seg.bytes.length);transfer(1,false);
          literalRefs.push({target,bytes:seg.bytes});
        }
      }
    }else{
      const zero=offset=>{take(0x48,0xc7,0x84,0x24);imm(offset);imm(0);};
      const flush=()=>{take(0x48,0x8d,0xb4,0x24);imm(stream.bufferOffset);
        take(0x48,0x8b,0x94,0x24);imm(stream.usedOffset);transfer(1,true);};
      zero(stream.indexOffset);zero(stream.usedOffset);
      const loop=p;
      take(0x48,0x8b,0x84,0x24);imm(stream.indexOffset);
      take(0x48,0x3b,0x84,0x24);imm(stream.countOffset);
      const tail=relative(0x0f,0x83);
      invoke(stream.elementName,true);
      if(stream.width===2){take(0x48,0x3d);imm(65535);payloadRejections.push(relative(0x0f,0x87));}
      take(0x4c,0x8b,0x94,0x24);imm(stream.usedOffset);
      take(...(stream.width===2?[0x66,0x42]:[0x4a]),0x89,0x84,0x14);imm(stream.bufferOffset);
      take(0x48,0xff,0x84,0x24);imm(stream.indexOffset);
      take(0x49,0x83,0xc2,stream.width,0x4c,0x89,0x94,0x24);imm(stream.usedOffset);
      take(0x49,0x81,0xfa);imm(stream.bufferBytes);
      if(relative(0x0f,0x85)!==loop)_r13g1_invalid("stream page fill target");
      flush();zero(stream.usedOffset);
      if(relative(0xe9)!==loop||tail!==p)_r13g1_invalid("stream cursor target");
      flush();
    }
  }else if(outputSlice){
    const {minimumBytes,statusWord,successValue,startWord,lengthWord}=outputSlice;
    take(0x49,0x81,0xfe);imm(minimumBytes);payloadRejections.push(relative(0x0f,0x82));
    take(0x41,0x81,0xbd);imm(4*statusWord);imm(successValue);payloadRejections.push(relative(0x0f,0x85));
    take(0x49,0x63,0xb5);imm(4*startWord);take(0x49,0x63,0x95);imm(4*lengthWord);
    take(0x4c,0x89,0xf0,0x48,0xc1,0xe8,2,0x48,0x39,0xc6);payloadRejections.push(relative(0x0f,0x87));
    take(0x48,0x29,0xf0,0x48,0x39,0xc2);payloadRejections.push(relative(0x0f,0x87));
    take(0x49,0x8d,0x74,0xb5,0,0x4c,0x89,0xef,0x48,0x89,0xd1,0x48,0x85,0xc9);
    const done=relative(0x0f,0x84),loop=p;
    take(0x8b,0x06,0x3d);imm(255);payloadRejections.push(relative(0x0f,0x87));
    take(0x88,0x07,0x48,0x83,0xc6,4,0x48,0xff,0xc7,0x48,0xff,0xc9);
    if(relative(0x0f,0x85)!==loop||done!==p)_r13g1_invalid("compact byte loop target");
    take(0x4c,0x89,0xee);reply(0);
  }else if(outputSpan){
    const {minimumBytes,statusWord,successValue,startWord,lengthWord}=outputSpan;
    take(0xb8);imm(minimumBytes);take(0x49,0x39,0xc6);payloadRejections.push(relative(0x0f,0x82));
    take(0x41,0x81,0xbd);imm(4*statusWord);imm(successValue);payloadRejections.push(relative(0x0f,0x85));
    take(0x41,0x8b,0xb5);imm(4*startWord);take(0x41,0x8b,0x95);imm(4*lengthWord);
    take(0x4c,0x39,0xf6);payloadRejections.push(relative(0x0f,0x87));
    take(0x4c,0x89,0xf0,0x48,0x29,0xf0,0x48,0x39,0xc2);payloadRejections.push(relative(0x0f,0x87));
    take(0x4c,0x01,0xee);reply(0,false,true);
  }else if(fn.resultType==="ints"){
    take(0x4c,0x89,0xee,0x4c,0x89,0xf2);reply(0);
  }else{
    take(0x48,0x89,0x04,0x24);
    take(0x48,0x89,0xe6,0xba);imm(8);reply(0,true);
  }
  if(resident){wipe();if(cleanTarget!==p)_r13g1_invalid("resident clean EOF target");}
  exit(0);
  const io=p;exit(2);const reject=p;exit(3);const allocation=p;exit(4);
  if(resident){
    if(frameRejections.some(x=>x!==p))_r13g1_invalid("resident frame rejection target");
    take(0x31,0xd2);reply(3);wipe();
  }
  if(errors.some(x=>x!==io)||rejections.some(x=>x!==reject)||allocations.some(x=>x!==allocation))
    _r13g1_invalid("error branch target");
  if(borrowed){
    if(stream?.literals?.length){
      const expectedLiterals=new Map();
      for(const lit of stream.literals){expectedLiterals.set(p,lit.bytes);take(...lit.bytes);}
      for(const ref of literalRefs){
        const actual=expectedLiterals.get(ref.target);
        if(!actual||!actual.equals(ref.bytes))_r13g1_invalid("constant literal relocation target");
      }
    }
    const expected=[...(guardName?[{call:guardName,name:guardName,program:borrowed.guardProgram}]:[]),
      {call:fn.name,name:stream?.lengthName??fn.name,program:stream?.program??program},
      ...(stream?.demandNames.slice(1).map(name=>({call:name,name,program:stream.program}))??[])];
    if(calls.length!==expected.length||calls[0].target!==p||calls.some((c,i)=>
      c.name!==expected[i].call||i>0&&c.target<=calls[i-1].target))_r13g1_invalid("borrowed kernel entry relocation");
    const receipts=expected.map(({name,program},i)=>{
      const offset=calls[i].target,end=calls[i+1]?.target??b.length;
      return {offset,bytes:end-offset,evidence:verifyNativeRegionMachine(program,name,b.subarray(offset,end),{allowScalar:!!stream})};
    });
    const admission=guardName?receipts.shift():null,computation=receipts.shift(),
      element=stream?.kind==="stream"?receipts[0]:null;
    return {schema:"gs-code/native-linux-regions-v1",status:"verified",target:"linux-x86_64-elf",
      semanticHash:program.semanticHash,function:fn.name,imageHash:digest(b),bytes:b.length,
      entry:{offset:entry,bytes:p-entry,verification:"independent-protocol-decoder"},
      input:{header:"u64-le",regions:regions.map(r=>({name:r.name,type:r.type,encoding:r.kind+"-le"})),
        scalars:scalars.map(s=>({name:s.name,type:s.type,encoding:s.type==="bool"?"u64-0-or-1":"i64-le"})),
        layout:"region counts, scalar words, contiguous region payloads",maximumRegionBytes:0xffffffff,
        lanes:borrowed.layout.lanes},
      output:stream?{type:fn.resultType,encoding:stream.width===8?"i64-le":"u16-le",
        header:"u64-le element count",mode:stream.kind,...(stream.kind==="stream"?{bufferBytes:stream.bufferBytes}:
          stream.kind==="segments"?{segments:stream.segments.map(i=>typeof i==="number"?regions[i].name:{literal:i.literal}),law:"ordered-borrowed-concatenation-v1"}:
          stream.kind==="spans"?{spans:stream.spans.map(s=>regions[s.region].name),law:"ordered-borrowed-intersection-v1"}:{})}:
        {type:"int",encoding:"i64-le",bytes:8},
      exitCodes:{success:0,io:2,admissionOrRepresentation:3,allocation:4,...(isolation?{isolation:5}:{})},
      admission,computation,
      ...(element?{element}:{}),
      ...(stream?.kind==="spans"?{coordinates:receipts.map((r,i)=>({name:stream.demandNames[i+1],...r}))}:{}),
      options:{backend:"source"},
      runtime:{interpreter:false,dynamicLinker:false,libc:false,
        systemCalls:[...(headerBytes?["read"]:[]),...(regions.length?["mmap"]:[]),"write","exit"],
        arenaMappings:regions.length?1:0,intermediateCopies:0,
        ...(stream?{outputMaterialization:stream.kind==="stream"?"bounded-page":"none"}:{}),
        ...(isolation?{isolation}:{})}};
  }
  if(calls.some(c=>c.target!==p+kernel.entrypoints[c.name]))_r13g1_invalid("kernel entry relocation");
  if(!b.subarray(p).equals(Buffer.from(kernel.bytes)))_r13g1_invalid("record body differs from canonical lowering");
  return {
    schema:"gs-code/native-linux-regions-v1",status:"reproduced",target:"linux-x86_64-elf",
    semanticHash:program.semanticHash,projectedSemanticHash:projected.semanticHash,function:fn.name,
    imageHash:digest(b),bytes:b.length,entry:{offset:entry,bytes:p-entry,verification:"independent-protocol-decoder"},
    input:{header:"u64-le",regions:regions.map(r=>({name:r.name,type:r.type,encoding:kind+"-le"})),
      scalars:scalars.map(s=>({name:s.name,type:s.type,encoding:s.type==="bool"?"u64-0-or-1":"i64-le",...(s.type==="int"?{domain:domains[s.name]}:{})})),
      layout:mapped?"region counts, scalar words, payloads excluding borrowed last region"+(zeroOwned?" and zero-initialized first region":""):
        zeroOwned?"region counts, scalar words, payloads excluding zero-initialized first region":
        "region counts, scalar words, contiguous region payloads",maximumRegionBytes:0xffffffff,
      ...(mapped?{fileRegion:{parameter:regions.at(-1).name,descriptor:3,
        ...(mapped.dynamic?{dynamic:true,boot:"u64-le-offset,u64-le-records",bootBytes:mapped.bootBytes,
          width,maximumArenaBytes:0xffffffff,ownedPages:mapped.ownedPages}:{offset:mapped.offset,records:mapped.records,bytes:mapped.records*width}),
        access:"read-only",mapping:"private-file",payload:"omitted from each request",
        extentCheck:"regular file and sufficient size at mapping"}}:{}),
      ...(zeroOwned?{zeroInitializedRegion:regions[0].name}:{}),
      ...(plan.recordExtent===undefined?{}:{recordExtent:plan.recordExtent}),
      ...(resident?{resident:{capacityBytes:resident.capacityBytes,request:mapped?"repeated-borrowed-file-record":"repeated-original-record",cleanEOF:"between-headers"}}:{}),
      ...(kind==="safe64"?{wordDomain:["-9007199254740991","9007199254740991"]}:{})},
    output:outputSpan?{type:"bytes",encoding:"u8",length:"checked-first-region-byte-span",projection:outputSpan}:
      outputSlice?{type:"bytes",encoding:"u8",length:"checked-first-region-slice",projection:outputSlice}:
      fn.resultType==="ints"?{type:"ints",encoding:kind+"-le",length:"first-input-region"}:
      {type:fn.resultType,encoding:"i64-le",bytes:8},
    exitCodes:{success:0,io:2,admissionOrRepresentation:3,allocation:4,...(isolation?{isolation:5}:{})},
    kernel:{offset:p,bytes:kernel.bytes.length,hash:digest(kernel.bytes),entrypoints:kernel.entrypoints,
      verification:"canonical-record-lowering-replay",addressEvidence:kernel.addressEvidence,machine:kernel.machine,
      ...(kernel.hardware?{hardware:kernel.hardware}:{})},
    ...(resident?{responseFrame:{header:"u64-le-status,u64-le-bytes",success:0,rejection:3,rejectionBytes:0,
      fatalHeader:"process-exit",cleanup:"zero-used-region-and-frame"}}:{}),
    options:{kind,entryDomains:domains,registerAllocation:plan.options.registerAllocation,
      ...(plan.options.memoryChecks!=="checked"?{memoryChecks:plan.options.memoryChecks}:{}),
      ...(plan.options.vectorization!=="scalar"?{vectorization:plan.options.vectorization}:{}),
      ...(plan.options.loopFusion===false?{loopFusion:false}:{}),
      ...(plan.options.preciseDomains?{preciseDomains:true}:{}),
      ...(plan.options.minimumRecords&&!plan.options.maximumRecords?{minimumRecords:plan.options.minimumRecords}:{}),
      ...(resident?{resident:{...resident}}:{}),
      ...(mapped?{fileRegion:mapped.dynamic?{dynamic:true}:{offset:mapped.offset,records:mapped.records}}:{}),
      ...(kernel.hardware||kernel.machine.internalProjections||plan.cryptoAcceleration==="scalar"?{cryptoAcceleration:plan.cryptoAcceleration}:{}),
      ...(outputSpan?{outputSpan:Object.fromEntries(Object.entries(outputSpan).filter(([key])=>key!=="minimumBytes"))}:{}),
      ...(outputSlice?{outputSlice:Object.fromEntries(Object.entries(outputSlice).filter(([key])=>key!=="minimumBytes"))}:{}),
      ...(zeroOwned?{zeroOwned:true}:{})},
    runtime:{interpreter:false,dynamicLinker:false,libc:false,systemCalls:mapped?["read","fstat","mmap","write","exit"]:["read","mmap","write","exit"],
      ...(mapped?{arenaMappings:2,filePayloadCopies:0,
        ...(mapped.dynamic?{mappedBytes:"startup-geometry"}:{mappedBytes:mapped.mapBytes}),ownedCapacityBytes:resident.capacityBytes}:{}),
      ...(isolation?{isolation}:{})}
  };
}
export function verifyNativeLinuxRegions(input,name,image,options={}){
  const {backend,...physical}=options;
  if(backend!==undefined&&backend!=="source")_r13g1_invalid("unknown region backend");
  if(backend==="source"){
    if(Object.keys(physical).some(k=>k!=="isolate"&&physical[k]!==undefined))_r13g1_invalid("incompatible source region options");
    const plan=linuxBorrowedRegionPlan(input,name);
    let result;
    try{result=checkLinuxRegionImage(plan,image,{isolate:physical.isolate});}
    catch(error){
      // Previously emitted element-stream images are still independently
      // checkable. A different transport is not a different GS result.
      if(plan.borrowed.output?.kind!=="spans")throw error;
      try{result=checkLinuxRegionImage(linuxBorrowedRegionPlan(input,name,{enableSpans:false}),image,{isolate:physical.isolate});}
      catch{throw error;}
    }
    if(physical.isolate&&!result.runtime.isolation)_r13g1_invalid("requested effect boundary was not established");
    return result;
  }
  return checkLinuxRegionImage(linuxRegionPlan(input,name,options),image,{isolate:options.isolate});
}

// --- Merged from src/native-machine-linux-verify.mjs (GS-CODE-RETIRE-ROOT-MJS-MASS-CLUSTER-R12) ---
// Independent refinement for the native read-only region calling convention.
// Pointer words are never mathematical scalar variables. Each decoded
// bounded read is an observation of an immutable source parameter.

const fail=reason=>{throw new Error("GS native region refinement: "+reason);};
const target="x86_64-sysv",lo64=-(1n<<63n),hi64=(1n<<63n)-1n;
const literal=n=>({op:"literal",type:"int",value:String(n)});
const variable=name=>({op:"var",type:"int",name});
const bool=value=>({op:"literal",type:"bool",value});
const op=(name,args,type="int")=>({op:name,type,args});
const predicate=(name,a,b)=>op(name,[a,b],"bool");
const select=(condition,a,b)=>op("if",[condition,a,b],a.type);
const word=condition=>select(condition,literal(1),literal(0));
const bounded=(name,lo,hi)=>[predicate("gte",variable(name),literal(lo)),predicate("lte",variable(name),literal(hi))];

export function nativeRegionInputLayout(fn,{allowScalar=false}={}){
  const lanes=[],regions=[];
  for(const p of fn.parameters){
    if(p.type==="int"||p.type==="bool"){
      lanes.push({parameter:p.name,kind:p.type,name:"gs_lane_"+lanes.length});continue;
    }
    const kind=p.type==="ints"?"i64":p.type==="text"?"u16":undefined;
    if(!kind)fail("input needs a fixed scalar or top-level read-only region: "+p.type);
    const bytes=kind==="i64"?8:2,pointer="gs_lane_"+lanes.length,count="gs_lane_"+(lanes.length+1),
      maximumCount=Math.floor(0xffffffff/bytes);
    lanes.push({parameter:p.name,kind:"pointer",name:pointer},{parameter:p.name,kind:"count",name:count});
    regions.push({parameter:p.name,kind,bytes,pointer,count,maximumCount});
  }
  if(!allowScalar&&!regions.length||lanes.length>6)fail("read-only register ABI requires a region and at most six physical lanes");
  return {lanes,regions};
}

// Read identities are exact keys, not hash equality: polynomial indices
// use their complete canonical coefficient vector in a named basis.
// Other index expressions retain the canonical expression identity.
function indexKey(value){
  if(isNativeArithmeticRegion(value)){
    const names=new Set();
    mapNativeExpressionGraph([value],e=>{if(e.op==="var")names.add(e.name);return e;});
    const parameters=[...names].sort().map(name=>({name,type:"int"}));
    return JSON.stringify([parameters.map(p=>p.name),polynomialIdentity(machinePolynomial({parameters},[value])[0])]);
  }
  // Use a topological exact representation for non-polynomial indices.
  const rows=[],intern=new Map();
  const [root]=mapNativeExpressionGraph([value],(e,args)=>{
    const key=JSON.stringify([e.op,e.type,e.name??null,e.value??null,args??null]);
    if(!intern.has(key)){intern.set(key,rows.length);rows.push(key);}
    return intern.get(key);
  });
  return JSON.stringify([root,rows]);
}

export function verifyNativeRegionMachine(input,name,bytes,{allowScalar=false}={}){
  const program=validateNativeProgram(input),source=program.functions.find(f=>f.name===name);
  if(!source||source.resultType!=="int")fail("expected an integer result");
  if(!(bytes instanceof Uint8Array)||!bytes.length||bytes.length>65536)fail("invalid byte stream");
  bytes=Buffer.from(bytes);
  const layout=nativeRegionInputLayout(source,{allowScalar}),parameters=[],requires=[],bindings=new Map(),
    regionByPointer=new Map(layout.regions.map(r=>[r.pointer,r])),byName=new Map(),
    reads=new Map(),equalities=new Map(),exactOperands=[],sourceReads=new Set(),decodedReads=new Set(),
    sourceEqualities=new Set(),decodedEqualities=new Set();
  let decoding=false;
  function add(name,lo,hi){
    if(byName.has(name))fail("duplicate coordinate");
    const p={name,type:"int"};byName.set(name,p);parameters.push(p);
    if(lo!==lo64||hi!==hi64)requires.push(...bounded(name,lo,hi));
    return variable(name);
  }
  for(const lane of layout.lanes){
    if(lane.kind==="pointer")continue;
    const region=layout.regions.find(r=>r.count===lane.name);
    const v=add(lane.name,lane.kind==="count"||lane.kind==="bool"?0n:lo64,
      region?BigInt(region.maximumCount):lane.kind==="bool"?1n:hi64);
    if(lane.kind==="int"||lane.kind==="bool")
      bindings.set(lane.parameter,projection(lane.kind,[lane.kind==="bool"?predicate("ne",v,literal(0)):v]));
  }
  function read(region,index,fallback){
    exactOperands.push(index);
    // A statically out-of-range index is never an external observation.
    if(index.op==="literal"&&index.type==="int"&&
      (BigInt(index.value)<0n||BigInt(index.value)>=BigInt(region.maximumCount)))return fallback;
    const key=JSON.stringify([region.pointer,indexKey(index)]);
    let value=reads.get(key);
    if(!value){
      value=add("gs_region_value_"+reads.size,region.kind==="u16"?0n:lo64,region.kind==="u16"?65535n:hi64);
      reads.set(key,value);
    }
    (decoding?decodedReads:sourceReads).add(key);
    const valid=op("and",[predicate("gte",index,literal(0)),predicate("lt",index,variable(region.count))],"bool");
    return select(valid,value,fallback);
  }
  // Exact immutable-region pair identity, not a hash or unchecked hint.
  // The free Boolean overapproximates cell contents; length/empty laws
  // are explicit. Correlations with separate cell reads are not assumed.
  function equality(a,b){
    if(a.kind!==b.kind)fail("inconsistent equality element width");
    if(a.pointer===b.pointer)return bool(true);
    const [x,y]=a.pointer<b.pointer?[a,b]:[b,a],key=JSON.stringify([x.pointer,y.pointer]);
    let value=equalities.get(key);
    if(!value){value=add("gs_region_equal_"+equalities.size,0n,1n);equalities.set(key,value);}
    (decoding?decodedEqualities:sourceEqualities).add(key);
    return op("and",[predicate("eq",variable(x.count),variable(y.count)),
      op("or",[predicate("eq",variable(x.count),literal(0)),predicate("ne",value,literal(0))],"bool")],"bool");
  }
  const equalExternal=(a,b)=>equality(a.sequence.region,b.sequence.region);
  for(const region of layout.regions){
    const length=variable(region.count),observe=(index,fallback)=>read(region,index,fallback);
    bindings.set(region.parameter,region.kind==="i64"?
      {type:"ints",sequence:{kind:"external",read:observe,equal:equalExternal,region},length,bound:BigInt(region.maximumCount)}:
      {type:"text",sequence:{kind:"external",read:observe,equal:equalExternal,region},length,bound:BigInt(region.maximumCount)});
  }
  const composed=composeNativeAdmittedCalls(program,name);
  if(composed.status!=="equivalent")fail("source call admission: "+composed.reason);
  const [result,...sourceRequires]=projectFixedNativeExpressions([composed.body,...composed.requires],bindings).map(v=>v.leaves[0]);
  requires.push(...sourceRequires);
  const typed=new WeakMap(),predicates=new WeakMap();
  function integer(v){
    if(v.type==="int")return v;
    if(typed.has(v))return typed.get(v);
    const out=v.op==="literal"?literal(BigInt.asIntN(64,BigInt(v.value))):
      v.op==="var"?variable(v.name):op(v.op,v.args.map(integer));
    typed.set(v,out);return out;
  }
  function boolean(v){
    if(predicates.has(v))return predicates.get(v);
    const x=integer(v);let out;
    if(x.op==="literal"&&["0","1"].includes(String(x.value)))out=bool(String(x.value)==="1");
    else if(x.op==="if"){
      const [c,a,b]=x.args;
      if(a.op==="literal"&&String(a.value)==="1"&&b.op==="literal"&&String(b.value)==="0")out=c;
      else out=op("if",[c,boolean(a),boolean(b)],"bool");
    }else fail("conditional consumer is not a normalized Boolean");
    predicates.set(v,out);return out;
  }
  function flagPredicate(flags,cc){
    if(flags.predicate){
      if(cc===0x94)return op("not",[flags.predicate],"bool");
      if(cc===0x95)return flags.predicate;
      fail("unsupported Boolean condition");
    }
    const kind=({148:"eq",149:"ne",156:"lt",157:"gte",158:"lte",159:"gt"})[cc];
    if(!kind)fail("unsupported comparison");
    const a=integer(flags.left),b=integer(flags.right);exactOperands.push(a,b);
    return predicate(kind,a,b);
  }
  decoding=true;
  const regionAccess={read({pointer,count,index,fallback,kind}){
    const region=pointer.op==="var"&&regionByPointer.get(pointer.name);
    if(!region||region.kind!==kind||count.op!=="var"||count.name!==region.count)
      fail("pointer and actual count are not the declared region pair");
    return read(region,integer(index),integer(fallback));
  },equal({left,leftCount,right,rightCount,kind}){
    const a=left.op==="var"&&regionByPointer.get(left.name),b=right.op==="var"&&regionByPointer.get(right.name);
    if(!a||!b||a.kind!==kind||b.kind!==kind||leftCount.op!=="var"||leftCount.name!==a.count||
       rightCount.op!=="var"||rightCount.name!==b.count)
      fail("equality pointers, counts and element widths are not declared region pairs");
    return word(equality(a,b));
  }};
  const decoded=decodeNativeMachine(bytes,{parameters:layout.lanes.map(l=>({name:l.name,type:"int"}))},64,"signed",{
    scalarControl:{integer,predicate:boolean,flagPredicate,word},regionAccess
  }),root=integer(decoded.root),fn={name:"gs_region_refinement",parameters,resultType:"int",requires,ensures:[],body:result};
  // No numerical use of an address is admitted: pointer coordinates
  // are excluded from the mathematical input space and cannot appear
  // even in an unused comparison or a memory index.
  mapNativeExpressionGraph([root,...exactOperands,...requires],e=>{
    if(e.op==="var"&&!byName.has(e.name))fail("non-value pointer used as scalar");
    return e;
  });
  const domain=machineDomain(fn,target),rangeCertificates=[];
  function exactRange(operand){
    const interval=machineConditionalInterval(operand,domain);
    if(interval&&machineResultFits(interval,64,"signed"))return interval;
    let range;
    try{range=isNativeArithmeticRegion(operand)?machineResultRange(fn,domain,machinePolynomial(fn,[operand])[0]):
      machineControlPlan({...fn,body:operand},target).range;}
    catch(e){if(!(e instanceof MachineLoweringUnsupported))throw e;}
    if(range&&machineResultFits(range,64,"signed"))return range;
    // A control-plan range is conservative. When an inactive arithmetic
    // branch widens its box, use the same portable exact certificate
    // checker as scalar refinement, not a truncated machine comparison.
    const name="gs_region_range",bounds=parameters.flatMap(p=>bounded(p.name,...domain.box.get(p.name))),
      obligation={schema:nativeGraphSchema,functions:[{name,parameters,resultType:"int",
        requires:[...requires,...bounds],body:operand,ensures:bounded("result",lo64,hi64)}]};
    const proof=createNativeCertificate(obligation,name,{timeoutMs:Infinity,maxWork:1000000});
    if(proof.status!=="proven")fail("index, comparison or result is not proved exact in signed 64 bits ("+proof.status+")");
    const receipt=verifyNativeCertificate(obligation,name,proof.certificate,{timeoutMs:Infinity,maxWork:200000});
    if(receipt.status!=="verified"||receipt.claim!=="proven")fail("range certificate is not established ("+receipt.status+": "+(receipt.reason??receipt.message??"unknown")+")");
    rangeCertificates.push(receipt.obligationHash);
    return [lo64,hi64];
  }
  for(const operand of new Set(exactOperands))exactRange(operand);
  // Prove the result range through the same interval-first admission
  // already used for indices and comparisons. Enumerating all source
  // decision paths is unnecessary when this conservative bound fits;
  // exactRange retains control-plan/certificate fallback when it does not.
  const sourcePlan={range:exactRange(result),decisions:[],leaves:[]};
  const checked=verifyScalarControlRefinement(fn,decoded,root,domain,target,sourcePlan);
  return {status:"verified",target,function:name,semanticHash:program.semanticHash,functionHash:source.semanticHash,
    codeHash:createHash("sha256").update(bytes).digest("hex"),bytes:bytes.length,
    abi:{kind:"read-only-region-register-v1",...layout,wordResult:"signed-i64",
      premise:"Each region points to an immutable readable extent of actual count times element bytes; source requirements and scalar domains hold."},
    evidence:{method:"checked-bounded-region-observation-refinement-v1",sourceObservations:sourceReads.size,
      machineObservations:decodedReads.size,sourceEqualities:sourceEqualities.size,machineEqualities:decodedEqualities.size,
      instructions:checked.instructions,stackBytes:checked.stackBytes,
      range:checked.range.map(String),...(rangeCertificates.length?{rangeCertificates}:{}),...(checked.semanticRefutation?{semanticRefutation:checked.semanticRefutation}:{})}};
}

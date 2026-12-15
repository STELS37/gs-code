// Independent decoder of the dynamic-region entry protocol. The native
// record body is compared with fresh canonical lowering, not represented
// as having the independent machine-equivalence proof of scalar kernels.
import {createHash} from "node:crypto";
import {checkNativeLinuxElfHeader} from "./native-machine-linux-header-verify.mjs";
import {linuxRegionPlan} from "./native-machine-linux-regions-domain.mjs";
import {verifyNativeRegionMachine} from "./native-machine-region-verify.mjs";
import {linuxBorrowedRegionPlan} from "./native-machine-linux-borrowed-domain.mjs";

const invalid=m=>{throw new Error("GS Linux regions image: "+m);};
const digest=b=>createHash("sha256").update(b).digest("hex");

export function checkLinuxRegionImage(plan,image){
  if(!(image instanceof Uint8Array))invalid("expected executable bytes");
  const b=Buffer.from(image),entry=176;
  checkNativeLinuxElfHeader(b);
  const {program,fn,projected,guardName,regions,scalars,kind,width,domains,kernel,headerBytes,frameBytes,borrowed,outputSlice,zeroOwned}=plan;
  let p=entry;
  const stream=borrowed?.output;
  function take(...words){
    const bytes=Buffer.from(words);
    if(p+bytes.length>b.length||!b.subarray(p,p+bytes.length).equals(bytes))invalid("entry instruction at "+p);
    p+=bytes.length;
  }
  function imm(value){
    if(p+4>b.length||b.readUInt32LE(p)!==value)invalid("entry immediate at "+p);
    p+=4;
  }
  function relative(...op){
    take(...op);
    if(p+4>b.length)invalid("truncated relative transfer");
    const delta=b.readInt32LE(p);p+=4;
    const target=p+delta;
    if(target<entry||target>=b.length)invalid("relative transfer outside executable");
    return target;
  }
  function exit(status){take(0xbf);imm(status);take(0xb8);imm(60);take(0x0f,0x05,0x0f,0x0b);}
  const errors=[],rejections=[],allocations=[],calls=[];
  function transfer(fd,dynamic){
    let empty;
    if(dynamic){take(0x48,0x85,0xd2);empty=relative(0x0f,0x84);}
    take(0xbf);imm(fd);
    const loop=p;
    take(0xb8);imm(fd);take(0x0f,0x05,0x48,0x83,0xf8,0xfc);
    if(relative(0x0f,0x84)!==loop)invalid("EINTR retry");
    take(0x48,0x85,0xc0);errors.push(relative(0x0f,0x8e));
    take(0x48,0x01,0xc6,0x48,0x29,0xc2);
    if(relative(0x0f,0x85)!==loop)invalid("partial transfer retry");
    if(dynamic&&empty!==p)invalid("zero-length transfer target");
  }
  function stackTransfer(n,fd){take(0x48,0x89,0xe6,0xba);imm(n);transfer(fd,false);}
  take(0x48,0x81,0xec);imm(frameBytes);
  if(headerBytes)stackTransfer(headerBytes,0);
  // Each collection count and the cumulative byte extent must fit the
  // unsigned coordinate range before any memory allocation or copy.
  take(0x45,0x31,0xe4,0x45,0x31,0xf6,0xb9);imm(0xffffffff);
  for(let i=0;i<regions.length;i++){
    take(0x48,0x8b,0x84,0x24);imm(i*8);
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
  if(!borrowed||regions.length){
    // mmap(0,max(1,total),PROT_READ|PROT_WRITE,MAP_PRIVATE|MAP_ANONYMOUS,-1,0)
    // The logical extent remains total even for an empty input.
    take(0x31,0xff,0x4c,0x89,0xe6,0x48,0x85,0xf6,0x75,5,0xbe);imm(1);
    take(0xba);imm(3);take(0x41,0xba);imm(34);
    take(0x49,0xc7,0xc0);imm(0xffffffff);
    take(0x45,0x31,0xc9,0xb8);imm(9);
    take(0x0f,0x05,0x48,0x85,0xc0);
    allocations.push(relative(0x0f,0x88));take(0x49,0x89,0xc5);
    if(zeroOwned)take(0x4c,0x89,0xee,0x4c,0x01,0xf6,0x4c,0x89,0xe2,0x4c,0x29,0xf2);
    else take(0x4c,0x89,0xee,0x4c,0x89,0xe2);
    transfer(0,true);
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
      take(0x4c,0x89,0xef,0x4c,0x89,0xe6,0x48,0x8d,0x94,0x24);imm(headerBytes);
      calls.push({name,target:relative(0xe8)});
      take(0x48,0x85,0xd2);rejections.push(relative(0x0f,0x85));
    }
  }
  if(guardName){invoke(guardName);take(0x48,0x85,0xc0);rejections.push(relative(0x0f,0x84));}
  invoke(fn.name);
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
        take(0x48,0x39,0xd0);rejections.push(relative(0x0f,0x87));
        take(0x48,0x29,0xc2,0x48,0x8b,0x8c,0x24);imm(span.lengthOffset);
        take(0x48,0x39,0xd1);rejections.push(relative(0x0f,0x87));
        take(0x48,0x01,0x8c,0x24);imm(stream.usedOffset);
      }
      take(0x48,0x8b,0x84,0x24);imm(stream.countOffset);
      take(0x48,0x3b,0x84,0x24);imm(stream.usedOffset);
      rejections.push(relative(0x0f,0x85));
    }
    // Inductive output geometry: index and used bytes start at zero.
    // Each iteration admits index<count, writes one complete cell in
    // the page, and advances by its width. Only a full page or the
    // exact final occupied prefix can be transferred.
    take(0x48,0x85,0xc0);rejections.push(relative(0x0f,0x88));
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
      for(const index of stream.segments){
        const region=regions[index],ptr=borrowed.lanes.find(l=>l.parameter===region.name&&l.pointer),
          count=borrowed.lanes.find(l=>l.parameter===region.name&&l.kind==="count");
        registerLane(6,ptr.offset,true);registerLane(2,count.offset,false);
        take(0x48,0xc1,0xe2,stream.width===8?3:1);transfer(1,true);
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
      if(stream.width===2){take(0x48,0x3d);imm(65535);rejections.push(relative(0x0f,0x87));}
      take(0x4c,0x8b,0x94,0x24);imm(stream.usedOffset);
      take(...(stream.width===2?[0x66,0x42]:[0x4a]),0x89,0x84,0x14);imm(stream.bufferOffset);
      take(0x48,0xff,0x84,0x24);imm(stream.indexOffset);
      take(0x49,0x83,0xc2,stream.width,0x4c,0x89,0x94,0x24);imm(stream.usedOffset);
      take(0x49,0x81,0xfa);imm(stream.bufferBytes);
      if(relative(0x0f,0x85)!==loop)invalid("stream page fill target");
      flush();zero(stream.usedOffset);
      if(relative(0xe9)!==loop||tail!==p)invalid("stream cursor target");
      flush();
    }
  }else if(outputSlice){
    const {minimumBytes,statusWord,successValue,startWord,lengthWord}=outputSlice;
    take(0x49,0x81,0xfe);imm(minimumBytes);rejections.push(relative(0x0f,0x82));
    take(0x41,0x81,0xbd);imm(4*statusWord);imm(successValue);rejections.push(relative(0x0f,0x85));
    take(0x49,0x63,0xb5);imm(4*startWord);take(0x49,0x63,0x95);imm(4*lengthWord);
    take(0x4c,0x89,0xf0,0x48,0xc1,0xe8,2,0x48,0x39,0xc6);rejections.push(relative(0x0f,0x87));
    take(0x48,0x29,0xf0,0x48,0x39,0xc2);rejections.push(relative(0x0f,0x87));
    take(0x49,0x8d,0x74,0xb5,0,0x4c,0x89,0xef,0x48,0x89,0xd1,0x48,0x85,0xc9);
    const done=relative(0x0f,0x84),loop=p;
    take(0x8b,0x06,0x3d);imm(255);rejections.push(relative(0x0f,0x87));
    take(0x88,0x07,0x48,0x83,0xc6,4,0x48,0xff,0xc7,0x48,0xff,0xc9);
    if(relative(0x0f,0x85)!==loop||done!==p)invalid("compact byte loop target");
    take(0x4c,0x89,0xee);transfer(1,true);
  }else if(fn.resultType==="ints"){
    take(0x4c,0x89,0xee,0x4c,0x89,0xf2);transfer(1,true);
  }else{
    take(0x48,0x89,0x04,0x24);stackTransfer(8,1);
  }
  exit(0);
  const io=p;exit(2);const reject=p;exit(3);const allocation=p;exit(4);
  if(errors.some(x=>x!==io)||rejections.some(x=>x!==reject)||allocations.some(x=>x!==allocation))
    invalid("error branch target");
  if(borrowed){
    const expected=[...(guardName?[{call:guardName,name:guardName,program:borrowed.guardProgram}]:[]),
      {call:fn.name,name:stream?.lengthName??fn.name,program:stream?.program??program},
      ...(stream?.demandNames.slice(1).map(name=>({call:name,name,program:stream.program}))??[])];
    if(calls.length!==expected.length||calls[0].target!==p||calls.some((c,i)=>
      c.name!==expected[i].call||i>0&&c.target<=calls[i-1].target))invalid("borrowed kernel entry relocation");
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
          stream.kind==="segments"?{segments:stream.segments.map(i=>regions[i].name),law:"ordered-borrowed-concatenation-v1"}:
          stream.kind==="spans"?{spans:stream.spans.map(s=>regions[s.region].name),law:"ordered-borrowed-intersection-v1"}:{})}:
        {type:"int",encoding:"i64-le",bytes:8},
      exitCodes:{success:0,io:2,admissionOrRepresentation:3,allocation:4},
      admission,computation,
      ...(element?{element}:{}),
      ...(stream?.kind==="spans"?{coordinates:receipts.map((r,i)=>({name:stream.demandNames[i+1],...r}))}:{}),
      options:{backend:"source"},
      runtime:{interpreter:false,dynamicLinker:false,libc:false,
        systemCalls:[...(headerBytes?["read"]:[]),...(regions.length?["mmap"]:[]),"write","exit"],
        arenaMappings:regions.length?1:0,intermediateCopies:0,
        ...(stream?{outputMaterialization:stream.kind==="stream"?"bounded-page":"none"}:{})}};
  }
  if(calls.some(c=>c.target!==p+kernel.entrypoints[c.name]))invalid("kernel entry relocation");
  if(!b.subarray(p).equals(Buffer.from(kernel.bytes)))invalid("record body differs from canonical lowering");
  return {
    schema:"gs-code/native-linux-regions-v1",status:"reproduced",target:"linux-x86_64-elf",
    semanticHash:program.semanticHash,projectedSemanticHash:projected.semanticHash,function:fn.name,
    imageHash:digest(b),bytes:b.length,entry:{offset:entry,bytes:p-entry,verification:"independent-protocol-decoder"},
    input:{header:"u64-le",regions:regions.map(r=>({name:r.name,type:r.type,encoding:kind+"-le"})),
      scalars:scalars.map(s=>({name:s.name,type:s.type,encoding:s.type==="bool"?"u64-0-or-1":"i64-le",...(s.type==="int"?{domain:domains[s.name]}:{})})),
      layout:zeroOwned?"region counts, scalar words, payloads excluding zero-initialized first region":
        "region counts, scalar words, contiguous region payloads",maximumRegionBytes:0xffffffff,
      ...(zeroOwned?{zeroInitializedRegion:regions[0].name}:{})},
    output:outputSlice?{type:"bytes",encoding:"u8",length:"checked-first-region-slice",projection:outputSlice}:
      fn.resultType==="ints"?{type:"ints",encoding:kind+"-le",length:"first-input-region"}:
      {type:fn.resultType,encoding:"i64-le",bytes:8},
    exitCodes:{success:0,io:2,admissionOrRepresentation:3,allocation:4},
    kernel:{offset:p,bytes:kernel.bytes.length,hash:digest(kernel.bytes),entrypoints:kernel.entrypoints,
      verification:"canonical-record-lowering-replay",addressEvidence:kernel.addressEvidence,machine:kernel.machine},
    options:{kind,entryDomains:domains,registerAllocation:plan.options.registerAllocation,
      ...(outputSlice?{outputSlice:Object.fromEntries(Object.entries(outputSlice).filter(([key])=>key!=="minimumBytes"))}:{}),
      ...(zeroOwned?{zeroOwned:true}:{})},
    runtime:{interpreter:false,dynamicLinker:false,libc:false,systemCalls:["read","mmap","write","exit"]}
  };
}
export function verifyNativeLinuxRegions(input,name,image,options={}){
  const {backend,...physical}=options;
  if(backend!==undefined&&backend!=="source")invalid("unknown region backend");
  if(backend==="source"){
    if(Object.keys(physical).some(k=>k!=="isolate"&&physical[k]!==undefined))invalid("incompatible source region options");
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
    if(physical.isolate&&!result.runtime.isolation)invalid("requested effect boundary was not established");
    return result;
  }
  return checkLinuxRegionImage(linuxRegionPlan(input,name,options),image,{isolate:options.isolate});
}

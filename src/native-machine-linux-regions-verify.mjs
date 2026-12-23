// Independent decoder of the dynamic-region entry protocol. The native
// record body is compared with fresh canonical lowering, not represented
// as having the independent machine-equivalence proof of scalar kernels.
import {createHash} from "node:crypto";
import {checkNativeLinuxElfHeader,checkNativeLinuxEffectBoundary} from "./native-machine-linux-header-verify.mjs";
import {linuxRegionPlan} from "./native-machine-linux-regions-domain.mjs";
import {verifyNativeRegionMachine} from "./native-machine-region-verify.mjs";
import {linuxBorrowedRegionPlan} from "./native-machine-linux-borrowed-domain.mjs";

const invalid=m=>{throw new Error("GS Linux regions image: "+m);};
const digest=b=>createHash("sha256").update(b).digest("hex");

export function checkLinuxRegionImage(plan,image,{isolate}={}){
  if(!(image instanceof Uint8Array))invalid("expected executable bytes");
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
  const errors=[],rejections=[],allocations=[],calls=[],frameRejections=[];
  const payloadRejections=resident?frameRejections:rejections;
  let next,cleanTarget;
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
    if(relative(0xe9)!==next)invalid("resident request loop target");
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
      if(relative(0x0f,0x84)!==stat)invalid("dynamic file stat EINTR retry");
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
      if(relative(0x0f,0x84)!==stat)invalid("file stat EINTR retry");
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
    if(relative(0x0f,0x84)!==loop)invalid("resident header EINTR retry");
    take(0x48,0x85,0xc0);errors.push(relative(0x0f,0x88));
    const advance=relative(0x0f,0x85);
    take(0x48,0x81,0xfa);imm(headerBytes);cleanTarget=relative(0x0f,0x84);
    errors.push(relative(0xe9));
    if(advance!==p)invalid("resident header advance target");
    take(0x48,0x01,0xc6,0x48,0x29,0xc2);
    if(relative(0x0f,0x85)!==loop)invalid("resident partial header retry");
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
    if(relative(0x0f,0x85)!==loop||done!==p)invalid("safe64 admission loop target");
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
      if(relative(0x0f,0x85)!==loop)invalid("stream page fill target");
      flush();zero(stream.usedOffset);
      if(relative(0xe9)!==loop||tail!==p)invalid("stream cursor target");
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
    if(relative(0x0f,0x85)!==loop||done!==p)invalid("compact byte loop target");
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
  if(resident){wipe();if(cleanTarget!==p)invalid("resident clean EOF target");}
  exit(0);
  const io=p;exit(2);const reject=p;exit(3);const allocation=p;exit(4);
  if(resident){
    if(frameRejections.some(x=>x!==p))invalid("resident frame rejection target");
    take(0x31,0xd2);reply(3);wipe();
  }
  if(errors.some(x=>x!==io)||rejections.some(x=>x!==reject)||allocations.some(x=>x!==allocation))
    invalid("error branch target");
  if(borrowed){
    if(stream?.literals?.length){
      const expectedLiterals=new Map();
      for(const lit of stream.literals){expectedLiterals.set(p,lit.bytes);take(...lit.bytes);}
      for(const ref of literalRefs){
        const actual=expectedLiterals.get(ref.target);
        if(!actual||!actual.equals(ref.bytes))invalid("constant literal relocation target");
      }
    }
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
  if(calls.some(c=>c.target!==p+kernel.entrypoints[c.name]))invalid("kernel entry relocation");
  if(!b.subarray(p).equals(Buffer.from(kernel.bytes)))invalid("record body differs from canonical lowering");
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

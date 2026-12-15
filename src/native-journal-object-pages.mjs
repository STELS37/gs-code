// Seekable physical representation of a large semantic journal record.
// The logical record, ordered object array and recordHash are unchanged.
// Fixed-size ordinal pages use independent zlib streams; ordinary replay
// still reconstructs and verifies the complete logical record.
import {readSync,writeSync,fstatSync} from "node:fs";
import {createHash} from "node:crypto";
import {hashObject,jsonChunks} from "./snapshot.mjs";
import {deflateSync,inflateSync} from "node:zlib";

export const nativeObjectPageSize=64;
export const nativeObjectRecordMagic=Buffer.from("GSJOBJ01");
// Present only on records independently verified by the streaming reader.
// This is transport metadata, never part of a logical journal identity.
export const nativeObjectRecordStream=Symbol("nativeObjectRecordStream");
const headerSize=32,indexSize=24,minObjects=nativeObjectPageSize*2;
const objectField=kind=>kind==="program-objects"?"objects":["evolution","agent-memory"].includes(kind)?"records":undefined;
const natural=n=>Number.isSafeInteger(n)&&n>=0;
const fail=message=>{throw new Error("Native object page "+message);};
function exact(fd,size,offset){
  const result=Buffer.allocUnsafe(size);
  let done=0;
  while(done<size){
    const n=readSync(fd,result,done,size-done,offset+done);
    if(!n)fail("truncated");
    done+=n;
  }
  return result;
}
function integer(buffer,offset){
  const value=buffer.readBigUInt64LE(offset);
  if(value>BigInt(Number.MAX_SAFE_INTEGER))fail("invalid integer");
  return Number(value);
}
const put=(buffer,offset,value)=>buffer.writeBigUInt64LE(BigInt(value),offset);

export function encodeNativeObjectRecord(entry){
  const field=objectField(entry?.kind),objects=field&&entry.payload?.[field];
  // Retention can leave very few records whose expression bodies are
  // individually large. The same page format is beneficial even below
  // the ordinary object-count threshold when compression pays for itself.
  const minimum=entry?.kind==="agent-memory"?1:minObjects;
  if(!Array.isArray(objects)||objects.length<minimum||
    objects.length>0xffffffff||!natural(entry.revision))return undefined;
  const {[field]:discarded,...payload}=entry.payload;
  const metadata=Buffer.from(JSON.stringify({...entry,payload}),"utf8");
  const pages=Math.ceil(objects.length/nativeObjectPageSize);
  const header=Buffer.alloc(headerSize+pages*indexSize);
  nativeObjectRecordMagic.copy(header);put(header,8,entry.revision);
  header.writeUInt32LE(objects.length,16);header.writeUInt32LE(nativeObjectPageSize,20);
  put(header,24,metadata.length);
  const chunks=[header,metadata];let offset=header.length+metadata.length,rawTotal=metadata.length;
  for(let page=0;page<pages;page++){
    const start=page*nativeObjectPageSize,raw=Buffer.from(JSON.stringify(objects.slice(start,start+nativeObjectPageSize)),"utf8");
    const compressed=deflateSync(raw),row=headerSize+page*indexSize;
    put(header,row,offset);put(header,row+8,compressed.length);put(header,row+16,raw.length);
    chunks.push(compressed);offset+=compressed.length;rawTotal+=raw.length;
  }
  // Very unusual, incompressible records keep their ordinary representation.
  if(offset>=rawTotal)return undefined;
  return Buffer.concat(chunks,offset);
}
function layout(fd,base,length,revision,expectedCount){
  if(!natural(base)||!natural(length)||length<headerSize||base>fstatSync(fd).size-length)
    fail("invalid record bounds");
  const header=exact(fd,headerSize,base),count=header.readUInt32LE(16),size=header.readUInt32LE(20);
  if(!header.subarray(0,8).equals(nativeObjectRecordMagic)||integer(header,8)!==revision||
    count<1||size!==nativeObjectPageSize||expectedCount!==undefined&&count!==expectedCount)
    fail("invalid record header");
  const pages=Math.ceil(count/size),metadataLength=integer(header,24),metadataOffset=headerSize+pages*indexSize;
  if(!metadataLength||metadataOffset>length-metadataLength)fail("invalid metadata bounds");
  return {base,length,count,pages,metadataOffset,metadataLength,dataOffset:metadataOffset+metadataLength};
}
function indexRow(record,row,at=0){
  const offset=integer(row,at),length=integer(row,at+8),rawLength=integer(row,at+16);
  if(!length||!rawLength||offset<record.dataOffset||offset>record.length-length)fail("invalid page bounds");
  return {offset,length,rawLength};
}
function decodePage(record,page,row,encoded){
  let raw;
  try{raw=inflateSync(encoded,{maxOutputLength:row.rawLength});}
  catch(error){throw new Error("Native object page decompression failed",{cause:error});}
  if(raw.length!==row.rawLength)fail("length mismatch");
  const objects=JSON.parse(raw.toString("utf8")),start=page*nativeObjectPageSize;
  if(!Array.isArray(objects)||objects.length!==Math.min(nativeObjectPageSize,record.count-start))
    fail("invalid object count");
  return {start,objects,storedBytes:row.length+headerSize+indexSize,rawBytes:row.rawLength};
}
function writeExact(fd,bytes,offset){
  let done=0;
  while(done<bytes.length){
    const n=writeSync(fd,bytes,done,bytes.length-done,offset+done);
    if(!n)fail("incomplete write");
    done+=n;
  }
}
function streamedHash(entry,field,count,values){
  const {recordHash,...metadata}=entry,array=[];
  if(!field||!metadata.payload||Object.hasOwn(metadata.payload,field))fail("invalid streamed metadata");
  const body={...metadata,payload:{...metadata.payload,[field]:array}},digest=createHash("sha256");
  for(const chunk of jsonChunks(body,{arraySource:{array,length:count,values}}))digest.update(chunk);
  return digest.digest("hex");
}
// Write the existing GSJOBJ01 representation directly. The source can
// resolve earlier ordinals while interning new fragments; the staging file
// itself is that backing store. At most the current and one prior page
// are materialized here, regardless of the retained record count.
export function writeNativeObjectRecordStream(fd,body,count,produce,{base=0}={}){
  if(!natural(base)||fstatSync(fd).size!==base)fail("invalid streamed section base");
  const write=(bytes,offset)=>writeExact(fd,bytes,base+offset);
  const field=objectField(body?.kind);
  if(!field||!body.payload||Object.hasOwn(body.payload,field)||!natural(count)||!count||
    count>0xffffffff||!natural(body.revision)||typeof produce!=="function")fail("invalid streamed publication");
  const entry={...body,recordHash:"0".repeat(64)},placeholder=Buffer.from(JSON.stringify(entry),"utf8"),
    pages=Math.ceil(count/nativeObjectPageSize),metadataOffset=headerSize+pages*indexSize,
    header=Buffer.alloc(headerSize);
  nativeObjectRecordMagic.copy(header);put(header,8,body.revision);
  header.writeUInt32LE(count,16);header.writeUInt32LE(nativeObjectPageSize,20);put(header,24,placeholder.length);
  write(header,0);write(placeholder,metadataOffset);
  let page=[],priorPage,priorStart=-1,written=0,offset=metadataOffset+placeholder.length,
    stageReads=0,peakPageRecords=0;
  function flush(){
    const raw=Buffer.from(JSON.stringify(page),"utf8"),compressed=deflateSync(raw),row=Buffer.alloc(indexSize),
      ordinal=written-page.length,pageIndex=ordinal/nativeObjectPageSize;
    if(!natural(pageIndex))fail("invalid streamed page start");
    put(row,0,offset);put(row,8,compressed.length);put(row,16,raw.length);
    write(compressed,offset);write(row,headerSize+pageIndex*indexSize);
    offset+=compressed.length;priorPage=page;priorStart=ordinal;page=[];
  }
  function read(sequence){
    if(!natural(sequence)||sequence<1||sequence>written)fail("invalid staged record ordinal");
    const ordinal=sequence-1,start=written-page.length;
    if(ordinal>=start)return page[ordinal-start];
    if(priorPage&&ordinal>=priorStart&&ordinal<priorStart+priorPage.length)
      return priorPage[ordinal-priorStart];
    const result=readNativeObjectPage(fd,base,offset,body.revision,ordinal,count);
    priorPage=result.objects;priorStart=result.start;stageReads++;
    return priorPage[ordinal-priorStart];
  }
  function* values(){
    for(const value of produce(read)){
      if(written>=count)fail("too many streamed records");
      page.push(value);written++;
      peakPageRecords=Math.max(peakPageRecords,page.length+(priorPage?.length??0));
      if(page.length===nativeObjectPageSize)flush();
      yield value;
    }
    if(written!==count)fail("incomplete streamed records");
    if(page.length)flush();
  }
  entry.recordHash=streamedHash(entry,field,count,values());
  const metadata=Buffer.from(JSON.stringify(entry),"utf8");
  if(metadata.length!==placeholder.length)fail("streamed metadata size mismatch");
  write(metadata,metadataOffset);
  if(written!==count||fstatSync(fd).size!==base+offset)fail("incomplete streamed record");
  return {entry,metrics:{records:count,pages,storedBytes:offset,stageReads,peakPageRecords}};
}
// Decode and verify the logical hash incrementally, retaining only
// per-page fingerprints for the consumer's later authenticated reads.
export function readNativeObjectRecordStream(fd,base,length,revision,retainedSchema,{observePage,physicalPages=false}={}){
  const initial=fstatSync(fd,{bigint:true}),record=layout(fd,base,length,revision),
    metadata=JSON.parse(exact(fd,record.metadataLength,base+record.metadataOffset).toString("utf8"));
  if(metadata.payload?.schema!==retainedSchema||metadata.kind!=="agent-memory")return undefined;
  const field=objectField(metadata.kind);
  if(metadata.revision!==revision||Object.hasOwn(metadata.payload,field)||
    typeof metadata.recordHash!=="string"||!/^[a-f0-9]{64}$/.test(metadata.recordHash))
    fail("invalid streamed record metadata");
  const pageHashes=[],physical=physicalPages?[]:undefined;
  function* values(){
    let offset=record.dataOffset;
    for(let i=0;i<record.pages;i++){
      const row=indexRow(record,exact(fd,indexSize,base+headerSize+i*indexSize));
      if(row.offset!==offset)fail("noncontiguous page layout");
      const encoded=exact(fd,row.length,base+row.offset),{objects}=decodePage(record,i,row,encoded);
      if(physical)physical.push(Object.freeze({...row,digest:createHash("sha256").update(encoded).digest("hex")}));
      else pageHashes.push(hashObject(objects));
      observePage?.(objects,i*nativeObjectPageSize);
      for(const value of objects)yield value;
      offset+=row.length;
    }
    if(offset!==length)fail("trailing record bytes");
  }
  if(streamedHash(metadata,field,record.count,values())!==metadata.recordHash)fail("streamed record fingerprint mismatch");
  const final=fstatSync(fd,{bigint:true});
  if(initial.dev!==final.dev||initial.ino!==final.ino||initial.size!==final.size||
    initial.mtimeNs!==final.mtimeNs)fail("streamed file changed during verification");
  Object.defineProperty(metadata,nativeObjectRecordStream,{value:Object.freeze({count:record.count,pageHashes:Object.freeze(pageHashes),
    ...(physical?{physicalPages:Object.freeze(physical)}:{}),
    fileIdentity:Object.freeze({dev:final.dev,ino:final.ino,size:final.size,mtimeNs:final.mtimeNs,ctimeNs:final.ctimeNs})})});
  return metadata;
}

// A fully verified stream establishes the exact encoded bytes of each
// page as well as its logical content. Demand can check those bytes
// before decoding, rather than repeatedly canonicalizing all page rows.
export function readVerifiedNativeObjectPage(fd,base,verified,ordinal){
  if(!natural(ordinal)||ordinal>=verified?.count||!natural(base))fail("invalid verified object ordinal");
  const page=Math.floor(ordinal/nativeObjectPageSize),row=verified.physicalPages?.[page];
  if(!row)fail("missing verified page");
  const encoded=exact(fd,row.length,base+row.offset);
  if(createHash("sha256").update(encoded).digest("hex")!==row.digest)fail("verified page changed after verification");
  return decodePage({count:verified.count},page,row,encoded);
}
export function readNativeObjectPage(fd,base,length,revision,ordinal,expectedCount){
  const record=layout(fd,base,length,revision,expectedCount);
  if(!natural(ordinal)||ordinal>=record.count)fail("invalid object ordinal");
  const page=Math.floor(ordinal/nativeObjectPageSize);
  const row=indexRow(record,exact(fd,indexSize,base+headerSize+page*indexSize));
  return decodePage(record,page,row,exact(fd,row.length,base+row.offset));
}
export function readNativeObjectRecord(fd,base,length,revision){
  const record=layout(fd,base,length,revision);
  // Whole-record replay uses a single contiguous read, then decodes its
  // independently compressed pages in order. Selective reads never do so.
  const body=exact(fd,length-headerSize,base+headerSize);
  const metadata=JSON.parse(body.toString("utf8",record.metadataOffset-headerSize,record.dataOffset-headerSize));
  const field=objectField(metadata?.kind);
  if(!field||metadata.revision!==revision||
    !metadata.payload||Object.hasOwn(metadata.payload,field))fail("invalid record metadata");
  const objects=[];let offset=record.dataOffset;
  for(let page=0;page<record.pages;page++){
    const row=indexRow(record,body,page*indexSize);
    if(row.offset!==offset)fail("noncontiguous page layout");
    objects.push(...decodePage(record,page,row,body.subarray(row.offset-headerSize,row.offset-headerSize+row.length)).objects);
    offset+=row.length;
  }
  if(offset!==length)fail("trailing record bytes");
  return {...metadata,payload:{...metadata.payload,[field]:objects}};
}

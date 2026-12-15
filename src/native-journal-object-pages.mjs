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
function layout(fd,base,length,revision,expectedCount,pageSize=nativeObjectPageSize,read=(size,offset)=>exact(fd,size,offset)){
  if(!natural(base)||!natural(length)||length<headerSize||base>fstatSync(fd).size-length)
    fail("invalid record bounds");
  const header=read(headerSize,base),count=header.readUInt32LE(16),size=header.readUInt32LE(20);
  if(!header.subarray(0,8).equals(nativeObjectRecordMagic)||integer(header,8)!==revision||
    count<1||!natural(pageSize)||pageSize<1||pageSize>nativeObjectPageSize||
    size!==pageSize||expectedCount!==undefined&&count!==expectedCount)
    fail("invalid record header");
  const pages=Math.ceil(count/size),metadataLength=integer(header,24),metadataOffset=headerSize+pages*indexSize;
  if(!metadataLength||metadataOffset>length-metadataLength)fail("invalid metadata bounds");
  return {base,length,count,pages,pageSize:size,metadataOffset,metadataLength,dataOffset:metadataOffset+metadataLength};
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
  const objects=JSON.parse(raw.toString("utf8")),size=record.pageSize??nativeObjectPageSize,start=page*size;
  if(!Array.isArray(objects)||objects.length!==Math.min(size,record.count-start))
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
export function writeNativeObjectRecordStream(fd,body,count,produce,{base=0,pageSize=nativeObjectPageSize,authenticate=false}={}){
  if(!natural(base)||fstatSync(fd).size!==base)fail("invalid streamed section base");
  if(!natural(pageSize)||pageSize<1||pageSize>nativeObjectPageSize)fail("invalid streamed page size");
  const write=(bytes,offset)=>writeExact(fd,bytes,base+offset);
  const field=objectField(body?.kind);
  if(!field||!body.payload||Object.hasOwn(body.payload,field)||!natural(count)||!count||
    count>0xffffffff||!natural(body.revision)||typeof produce!=="function")fail("invalid streamed publication");
  const entry={...body,recordHash:"0".repeat(64)},placeholder=Buffer.from(JSON.stringify(entry),"utf8"),
    pages=Math.ceil(count/pageSize),metadataOffset=headerSize+pages*indexSize,
    header=Buffer.alloc(headerSize),
    proofIndex=authenticate?Buffer.allocUnsafe(pages*indexSize):undefined,
    proofDigests=authenticate?Buffer.allocUnsafe(pages*32):undefined;
  nativeObjectRecordMagic.copy(header);put(header,8,body.revision);
  header.writeUInt32LE(count,16);header.writeUInt32LE(pageSize,20);put(header,24,placeholder.length);
  write(header,0);write(placeholder,metadataOffset);
  let page=[],priorPage,priorStart=-1,written=0,offset=metadataOffset+placeholder.length,
    stageReads=0,peakPageRecords=0;
  function flush(){
    const raw=Buffer.from(JSON.stringify(page),"utf8"),compressed=deflateSync(raw),row=Buffer.alloc(indexSize),
      ordinal=written-page.length,pageIndex=ordinal/pageSize;
    if(!natural(pageIndex))fail("invalid streamed page start");
    put(row,0,offset);put(row,8,compressed.length);put(row,16,raw.length);
    write(compressed,offset);write(row,headerSize+pageIndex*indexSize);
    if(proofIndex){
      row.copy(proofIndex,pageIndex*indexSize);
      createHash("sha256").update(compressed).digest().copy(proofDigests,pageIndex*32);
    }
    offset+=compressed.length;priorPage=page;priorStart=ordinal;page=[];
  }
  function read(sequence){
    if(!natural(sequence)||sequence<1||sequence>written)fail("invalid staged record ordinal");
    const ordinal=sequence-1,start=written-page.length;
    if(ordinal>=start)return page[ordinal-start];
    if(priorPage&&ordinal>=priorStart&&ordinal<priorStart+priorPage.length)
      return priorPage[ordinal-priorStart];
    const result=readNativeObjectPage(fd,base,offset,body.revision,ordinal,count,{pageSize});
    priorPage=result.objects;priorStart=result.start;stageReads++;
    return priorPage[ordinal-priorStart];
  }
  function* values(){
    for(const value of produce(read)){
      if(written>=count)fail("too many streamed records");
      page.push(value);written++;
      peakPageRecords=Math.max(peakPageRecords,page.length+(priorPage?.length??0));
      if(page.length===pageSize)flush();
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
  return {entry,metrics:{records:count,pages,storedBytes:offset,stageReads,peakPageRecords},
    ...(proofIndex?{proof:{headerHash:createHash("sha256").update(header).update(proofIndex).update(metadata).digest("hex"),
      pageDigests:proofDigests}}:{})};
}
function physicalPageDirectory(record,index,digests){
  if(!Buffer.isBuffer(index)||index.length!==record.pages*indexSize||
    !Buffer.isBuffer(digests)||digests.length!==record.pages*32)fail("invalid verified page directory");
  return Object.freeze({length:record.pages,allocatedBytes:index.length+digests.length,
    row(page){
      if(!natural(page)||page>=record.pages)return undefined;
      return indexRow(record,index,page*indexSize);
    },
    digestAt(page){
      if(!natural(page)||page>=record.pages)return undefined;
      return digests.toString("hex",page*32,page*32+32);
    },
    matches(page,bytes){
      return natural(page)&&page<record.pages&&createHash("sha256").update(bytes).digest()
        .equals(digests.subarray(page*32,page*32+32));
    }});
}
// The caller supplies a commitment authenticated by its enclosing immutable
// generation. The directory proves physical bytes, not a new logical hash.
// Its publisher must have checked the complete original logical record.
export function openNativeObjectPageDirectory(fd,base,length,revision,{count,pageSize=nativeObjectPageSize,
  headerHash,recordHash,retainedSchema,pageDigests}){
  const initial=fstatSync(fd,{bigint:true}),record=layout(fd,base,length,revision,count,pageSize),
    prefix=exact(fd,record.dataOffset,base);
  if(createHash("sha256").update(prefix).digest("hex")!==headerHash)fail("verified page header fingerprint mismatch");
  const metadata=JSON.parse(prefix.toString("utf8",record.metadataOffset,record.dataOffset)),
    field=objectField(metadata?.kind);
  if(!field||metadata.revision!==revision||metadata.recordHash!==recordHash||
    metadata.payload?.schema!==retainedSchema||Object.hasOwn(metadata.payload,field))
    fail("invalid verified page record metadata");
  // Keep only the packed routing entries, not the full metadata prefix.
  const index=Buffer.from(prefix.subarray(headerSize,record.metadataOffset));
  let end=record.dataOffset;
  for(let page=0;page<record.pages;page++){
    const row=indexRow(record,index,page*indexSize);
    if(row.offset!==end)fail("noncontiguous verified page layout");
    end+=row.length;
  }
  if(end!==length)fail("trailing verified page bytes");
  const final=fstatSync(fd,{bigint:true});
  if(initial.dev!==final.dev||initial.ino!==final.ino||initial.size!==final.size||
    initial.mtimeNs!==final.mtimeNs||initial.ctimeNs!==final.ctimeNs)fail("verified page file changed during opening");
  return Object.freeze({count:record.count,pageSize,
    physicalPages:physicalPageDirectory(record,index,pageDigests),openingBytes:record.dataOffset});
}
// Decode and verify the logical hash incrementally, retaining only
// per-page fingerprints for the consumer's later authenticated reads.
export function readNativeObjectRecordStream(fd,base,length,revision,retainedSchema,
  {observePage,physicalPages=false,pageSize=nativeObjectPageSize,read=(size,offset)=>exact(fd,size,offset)}={}){
  const initial=fstatSync(fd,{bigint:true}),record=layout(fd,base,length,revision,undefined,pageSize,read),
    metadata=JSON.parse(read(record.metadataLength,base+record.metadataOffset).toString("utf8"));
  if(metadata.payload?.schema!==retainedSchema||metadata.kind!=="agent-memory")return undefined;
  const field=objectField(metadata.kind);
  if(metadata.revision!==revision||Object.hasOwn(metadata.payload,field)||
    typeof metadata.recordHash!=="string"||!/^[a-f0-9]{64}$/.test(metadata.recordHash))
    fail("invalid streamed record metadata");
  const pageHashes=[],physical=physicalPages?Buffer.allocUnsafe(record.pages*indexSize):undefined,
    digests=physicalPages?Buffer.allocUnsafe(record.pages*32):undefined;
  function* values(){
    let offset=record.dataOffset;
    for(let i=0;i<record.pages;i++){
      const row=indexRow(record,read(indexSize,base+headerSize+i*indexSize));
      if(row.offset!==offset)fail("noncontiguous page layout");
      const encoded=read(row.length,base+row.offset),{objects}=decodePage(record,i,row,encoded);
      if(physical){
        const at=i*indexSize;put(physical,at,row.offset);put(physical,at+8,row.length);put(physical,at+16,row.rawLength);
        createHash("sha256").update(encoded).digest().copy(digests,i*32);
      }else pageHashes.push(hashObject(objects));
      observePage?.(objects,i*pageSize);
      for(const value of objects)yield value;
      offset+=row.length;
    }
    if(offset!==length)fail("trailing record bytes");
  }
  if(streamedHash(metadata,field,record.count,values())!==metadata.recordHash)fail("streamed record fingerprint mismatch");
  const final=fstatSync(fd,{bigint:true});
  if(initial.dev!==final.dev||initial.ino!==final.ino||initial.size!==final.size||
    initial.mtimeNs!==final.mtimeNs)fail("streamed file changed during verification");
  Object.defineProperty(metadata,nativeObjectRecordStream,{value:Object.freeze({count:record.count,pageSize,pageHashes:Object.freeze(pageHashes),
    ...(physical?{physicalPages:physicalPageDirectory(record,physical,digests)}:{}),
    fileIdentity:Object.freeze({dev:final.dev,ino:final.ino,size:final.size,mtimeNs:final.mtimeNs,ctimeNs:final.ctimeNs})})});
  return metadata;
}

// A fully verified stream establishes the exact encoded bytes of each
// page as well as its logical content. Demand can check those bytes
// before decoding, rather than repeatedly canonicalizing all page rows.
export function readVerifiedNativeObjectPage(fd,base,verified,ordinal){
  if(!natural(ordinal)||ordinal>=verified?.count||!natural(base))fail("invalid verified object ordinal");
  const pageSize=verified.pageSize??nativeObjectPageSize,page=Math.floor(ordinal/pageSize),directory=verified.physicalPages,
    row=directory?.row(page);
  if(!row)fail("missing verified page");
  const encoded=exact(fd,row.length,base+row.offset);
  if(!directory.matches(page,encoded))fail("verified page changed after verification");
  return decodePage({count:verified.count,pageSize},page,row,encoded);
}
export function readNativeObjectPage(fd,base,length,revision,ordinal,expectedCount,
  {pageSize=nativeObjectPageSize,read=(size,offset)=>exact(fd,size,offset)}={}){
  const record=layout(fd,base,length,revision,expectedCount,pageSize,read);
  if(!natural(ordinal)||ordinal>=record.count)fail("invalid object ordinal");
  const page=Math.floor(ordinal/pageSize);
  const row=indexRow(record,read(indexSize,base+headerSize+page*indexSize));
  return decodePage(record,page,row,read(row.length,base+row.offset));
}
export function readNativeObjectRecord(fd,base,length,revision,{read=(size,offset)=>exact(fd,size,offset)}={}){
  const record=layout(fd,base,length,revision,undefined,nativeObjectPageSize,read);
  // Whole-record replay uses a single contiguous read, then decodes its
  // independently compressed pages in order. Selective reads never do so.
  const body=read(length-headerSize,base+headerSize);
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

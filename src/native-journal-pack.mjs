// Lossless physical packing of sealed native journal ranges. Every revision
// name remains present: the no-replace link used by append is still the CAS
// boundary. A shared inode replaces the physical representation, not history.
import {openSync,closeSync,readSync,readFileSync,writeFileSync,writeSync,fsyncSync,
  fstatSync,statSync,renameSync,linkSync,unlinkSync,readdirSync} from "node:fs";
import {randomUUID,createHash} from "node:crypto";
import {deflateRawSync,inflateRawSync} from "node:zlib";
import path from "node:path";
import {nativeObjectPageSize,nativeObjectRecordMagic,encodeNativeObjectRecord,readNativeObjectRecord,readNativeObjectPage,readNativeObjectRecordStream} from "./native-journal-object-pages.mjs";

import {nativeStatePageMagic,readNativeStatePageRecord} from "./native-state-pages.mjs";
export const nativeJournalPackSize=32;
const magic=Buffer.from("GSJPACK1"),pagedMagic=Buffer.from("GSJPACK2"),headerSize=24,indexSize=24;
const fileName=n=>String(n).padStart(16,"0")+".json";
const packName=n=>".pack-"+String(n).padStart(16,"0")+".bin";
const missing=e=>e?.code==="ENOENT";
const inode=s=>s.dev+":"+s.ino;
function readExact(fd,length,offset){
  const buffer=Buffer.allocUnsafe(length);
  let done=0;
  while(done<length){
    const count=readSync(fd,buffer,done,length-done,offset+done);
    if(!count)throw new Error("Truncated native journal pack");
    done+=count;
  }
  return buffer;
}
function readNumber(buffer,offset){
  const value=buffer.readBigUInt64LE(offset);
  if(value>BigInt(Number.MAX_SAFE_INTEGER))throw new Error("Invalid native journal pack integer");
  return Number(value);
}
function number(buffer,offset,value){buffer.writeBigUInt64LE(BigInt(value),offset);}
function packFrame(fd,revision){
  // One small positioned read covers the fixed header and index. Only the
  // requested compressed frame is read and inflated afterwards.
  const h=readExact(fd,headerSize+nativeJournalPackSize*indexSize,0),start=readNumber(h,8),count=h.readUInt32LE(16);
  const paged=h.subarray(0,8).equals(pagedMagic);
  if(!(paged||h.subarray(0,8).equals(magic))||count!==nativeJournalPackSize||
    start<1||(start-1)%count!==0||h.readUInt32LE(20)!==0||
    !Number.isSafeInteger(revision)||revision<start||revision-start>=count)
    throw new Error("Invalid native journal pack range");
  const row=headerSize+(revision-start)*indexSize;
  const offset=readNumber(h,row),length=readNumber(h,row+8),rawLength=readNumber(h,row+16);
  if(offset<headerSize+count*indexSize||length===0||rawLength===0&&!paged||
    offset>fstatSync(fd).size-length)
    throw new Error("Invalid native journal pack index");
  return {offset,length,rawLength};
}
function packed(fd,revision){
  const {offset,length,rawLength}=packFrame(fd,revision);
  if(rawLength===0)return readNativeObjectRecord(fd,offset,length,revision);
  let result;
  try{result=inflateRawSync(readExact(fd,length,offset),{maxOutputLength:rawLength});}
  catch(error){throw new Error("Native journal pack decompression failed",{cause:error});}
  if(result.length!==rawLength)throw new Error("Native journal pack length mismatch");
  return JSON.parse(result.toString("utf8"));
}
export function isNativeJournalPacked(file){
  let fd;
  try{fd=openSync(file,"r");}
  catch(error){if(missing(error))return false;throw error;}
  try{
    const prefix=Buffer.alloc(magic.length);
    return readSync(fd,prefix,0,prefix.length,0)===prefix.length&&(prefix.equals(magic)||prefix.equals(pagedMagic));
  }finally{closeSync(fd);}
}
export function readNativeJournalRecord(file,revision,{streamRetentionSchema}={}){
  let fd;
  try{fd=openSync(file,"r");}
  catch(error){if(missing(error))return undefined;throw error;}
  try{
    const prefix=Buffer.alloc(magic.length),length=readSync(fd,prefix,0,prefix.length,0);
    if(length===magic.length){
      if(prefix.equals(magic)||prefix.equals(pagedMagic))return packed(fd,revision);
      if(prefix.equals(nativeObjectRecordMagic)){
        const size=fstatSync(fd).size;
        if(streamRetentionSchema){
          const streamed=readNativeObjectRecordStream(fd,0,size,revision,streamRetentionSchema);
          if(streamed)return streamed;
        }
        return readNativeObjectRecord(fd,0,size,revision);
      }
      if(prefix.equals(nativeStatePageMagic))return readNativeStatePageRecord(fd,revision);
    }
    // Positioned reads do not change the descriptor's current file position.
    return JSON.parse(readFileSync(fd,"utf8"));
  }finally{closeSync(fd);}
}
// Null denotes a legacy physical representation, not an absent object.
export function readNativeJournalObjectPage(file,revision,ordinal,objectCount){
  const fd=openSync(file,"r");
  try{
    const prefix=Buffer.alloc(magic.length),length=readSync(fd,prefix,0,prefix.length,0);
    if(length!==prefix.length)return null;
    if(prefix.equals(nativeObjectRecordMagic))
      return readNativeObjectPage(fd,0,fstatSync(fd).size,revision,ordinal,objectCount);
    if(prefix.equals(pagedMagic)){
      const frame=packFrame(fd,revision);
      if(frame.rawLength===0)
        return readNativeObjectPage(fd,frame.offset,frame.length,revision,ordinal,objectCount);
    }
    return null;
  }finally{closeSync(fd);}
}
// A sealed range can retain an already paged frame byte-for-byte. Its
// staged logical hash will be checked together with every other frame.
function existingObjectFrame(file,revision){
  const fd=openSync(file,"r");
  try{
    const prefix=Buffer.alloc(nativeObjectRecordMagic.length);
    if(readSync(fd,prefix,0,prefix.length,0)!==prefix.length)return undefined;
    if(prefix.equals(nativeObjectRecordMagic))return readExact(fd,fstatSync(fd).size,0);
    if(prefix.equals(pagedMagic)){
      const frame=packFrame(fd,revision);
      if(frame.rawLength===0)return readExact(fd,frame.length,frame.offset);
    }
  }finally{closeSync(fd);}
}
// Genesis never belongs to a sealed range. Convert a legacy large genesis
// in place through the same verified staging + durable rename discipline.
export function pageNativeJournalGenesis(directory,entry,{readStage,syncDirectory}){
  if(entry?.revision!==0||entry.kind!=="program-objects")return false;
  const file=path.join(directory,fileName(0)),fd=openSync(file,"r");
  try{
    const prefix=Buffer.alloc(nativeObjectRecordMagic.length);
    if(readSync(fd,prefix,0,prefix.length,0)===prefix.length&&prefix.equals(nativeObjectRecordMagic))return false;
  }finally{closeSync(fd);}
  const encoded=encodeNativeObjectRecord(entry);
  if(!encoded||encoded.length>=statSync(file).size)return false;
  const temporary=path.join(directory,".stage-object-genesis-"+randomUUID());
  let stage;
  try{
    stage=openSync(temporary,"wx",0o600);writeFileSync(stage,encoded);
    fsyncSync(stage);closeSync(stage);stage=undefined;
    if(readStage(temporary,0)?.recordHash!==entry.recordHash)
      throw new Error("Native object genesis verification mismatch");
    if(!statSync(file).isFile())throw new Error("Native journal genesis missing");
    renameSync(temporary,file);syncDirectory(directory);return true;
  }finally{
    if(stage!==undefined)closeSync(stage);
    try{unlinkSync(temporary);}catch(error){if(!missing(error))throw error;}
  }
}
function storageOf(files){
  let storedBytes=0,allocatedBytes=0,entries=0;
  const unique=new Set();
  for(const file of files){
    const s=statSync(file,{bigint:true});
    entries++;
    const key=inode(s);
    if(unique.has(key))continue;
    unique.add(key);storedBytes+=Number(s.size);allocatedBytes+=Number(s.blocks)*512;
  }
  return {entries,physicalFiles:unique.size,storedBytes,allocatedBytes};
}
export function nativeJournalStorage(commits,throughRevision=Number.MAX_SAFE_INTEGER){
  const names=readdirSync(commits),records=names.filter(n=>/^\d{16}\.json$/.test(n)&&Number(n.slice(0,-5))<=throughRevision);
  const anchors=names.filter(n=>/^\.pack-\d{16}\.bin$/.test(n)&&Number(n.slice(6,-4))<=throughRevision);
  const physical=storageOf([...records,...anchors].map(n=>path.join(commits,n)));
  return {...physical,entries:records.length,packAnchors:anchors.length};
}
// Fingerprint the exact physical prefix, including each logical slot's
// representation. Hash a shared packed inode once and never inflate it.
// An open descriptor couples the inode identity to the bytes being read;
// concurrent physical replacement can only invalidate the optional cache.
// A recovery session can retain a bounded set of physical fingerprints.
// Every use still opens the actual slot and checks its full inode metadata;
// this is not a persisted authority or a shortcut for first verification.
export function createNativeJournalFingerprintCache(maxFiles=4096){
  if(!Number.isSafeInteger(maxFiles)||maxFiles<0)throw new Error("Invalid journal fingerprint cache size");
  const entries=new Map();
  return Object.freeze({
    get(key){
      const value=entries.get(key);
      if(value!==undefined){entries.delete(key);entries.set(key,value);}
      return value;
    },
    set(key,value){
      if(!maxFiles)return;
      entries.delete(key);entries.set(key,value);
      if(entries.size>maxFiles)entries.delete(entries.keys().next().value);
    },
    get size(){return entries.size;},
    clear(){entries.clear();}
  });
}
export function nativeJournalPrefixDigest(directory,revision,{from=0,fingerprints}={}){
  if(!Number.isSafeInteger(revision)||revision<0||!Number.isSafeInteger(from)||from<0||from>revision)
    throw new Error("Invalid native journal digest revision");
  const digest=createHash("sha256"),seen=new Map(),buffer=Buffer.allocUnsafe(64*1024),
    physicalIdentity=s=>inode(s)+":"+s.size+":"+s.mtimeNs+":"+s.ctimeNs+":"+s.birthtimeNs;
  let bytes=0,hashedBytes=0,reusedFiles=0;
  // Retained generations have an independently verified base record.
  // Their derived indexes need not visit the obsolete occupied CAS slots.
  for(let n=from;n<=revision;n++){
    const fd=openSync(path.join(directory,fileName(n)),"r");
    try{
      const s=fstatSync(fd,{bigint:true}),key=physicalIdentity(s);
      if(!s.isFile())throw new Error("Invalid native journal digest slot");
      let value=seen.get(key);
      if(value===undefined){
        value=fingerprints?.get(key);
        if(value!==undefined)reusedFiles++;
        else{
          const h=createHash("sha256");let length=0;
          for(let size=readSync(fd,buffer,0,buffer.length,null);size;size=readSync(fd,buffer,0,buffer.length,null)){
            h.update(buffer.subarray(0,size));length+=size;
          }
          if(BigInt(length)!==s.size)throw new Error("Native journal representation changed during digest");
          value=h.digest("hex");hashedBytes+=length;
        }
        // ctime is required even if the writer restores the original
        // mtime. Legitimate hard-link changes may cause a cache miss.
        if(physicalIdentity(fstatSync(fd,{bigint:true}))!==key)
          throw new Error("Native journal representation changed during digest");
        fingerprints?.set(key,value);
        seen.set(key,value);bytes+=Number(s.size);
      }
      digest.update(String(n)+":"+value+"\n");
    }finally{closeSync(fd);}
  }
  return {digest:digest.digest("hex"),physicalFiles:seen.size,bytes,
    ...(fingerprints?{hashedBytes,reusedFiles}: {})};
}
function replaceLink(anchor,file,directory){
  const temporary=path.join(directory,".stage-pack-link-"+randomUUID());
  try{
    linkSync(anchor,temporary);
    renameSync(temporary,file);
  }finally{try{unlinkSync(temporary);}catch(error){if(!missing(error))throw error;}}
}
// read(revision) validates the original journal record and readStage validates
// the exact encoded bytes. No trusted mutable manifest or secondary index.
export function compactNativeJournalRange(directory,start,{read,readStage,syncDirectory,objectPages=false,retainedPrefixSchema,obsolete=()=>false}){
  const count=nativeJournalPackSize;
  if(!Number.isSafeInteger(start)||start<1||(start-1)%count!==0||!Number.isSafeInteger(start+count-1))
    throw new Error("Invalid native journal pack start");
  const skipped={status:"not-beneficial",start,count};
  if(obsolete())return skipped;
  const files=Array.from({length:count},(_,i)=>path.join(directory,fileName(start+i)));
  const anchor=path.join(directory,packName(start));
  let existing;
  try{existing=statSync(anchor);}catch(error){if(!missing(error))throw error;}
  const before=storageOf(existing?[...files,anchor]:files);
  if(before.physicalFiles===1)return {status:"already-packed",start,count};
  const temporary=path.join(directory,".stage-pack-"+randomUUID());
  const header=Buffer.alloc(headerSize+count*indexSize),hashes=[];
  magic.copy(header);number(header,8,start);header.writeUInt32LE(count,16);
  let fd,offset=header.length,previous=read(start-1);
  if(!previous){if(obsolete())return skipped;throw new Error("Native journal pack missing predecessor");}
  try{
    if(!existing){fd=openSync(temporary,"wx",0o600);writeFileSync(fd,header);}
    for(let i=0;i<count;i++){
      if(obsolete())return skipped;
      const entry=read(start+i);
      if(!entry||entry.previous!==previous.recordHash){if(obsolete())return skipped;throw new Error("Native journal pack chain mismatch");}
      // The materialized snapshot must never share a packed inode with
      // bodies it replaces, including before its checkpoint is durable.
      if(retainedPrefixSchema&&entry.payload?.schema===retainedPrefixSchema)return skipped;
      // Compression preserves the entire canonical record and every hash.
      if(fd!==undefined){
        const largeProgram=entry.kind==="program-objects"&&entry.payload?.objects?.length>=nativeObjectPageSize*2;
        const paged=largeProgram?(existingObjectFrame(files[i],start+i)??(objectPages?encodeNativeObjectRecord(entry):undefined)):undefined;
        const raw=paged?undefined:Buffer.from(JSON.stringify(entry)+"\n","utf8");
        const encoded=paged??deflateRawSync(raw),row=headerSize+i*indexSize;
        if(paged)pagedMagic.copy(header);
        number(header,row,offset);number(header,row+8,encoded.length);number(header,row+16,raw?.length??0);
        writeFileSync(fd,encoded);offset+=encoded.length;
      }
      hashes.push(entry.recordHash);previous=entry;
    }
    const verify=file=>{
      for(let i=0;i<count;i++)
        if(readStage(file,start+i)?.recordHash!==hashes[i])
          throw new Error("Native journal pack verification mismatch");
    };
    let published=false;
    if(fd!==undefined){
      let written=0;
      while(written<header.length){
        const count=writeSync(fd,header,written,header.length-written,written);
        if(!count)throw new Error("Native journal pack header write failed");
        written+=count;
      }
      fsyncSync(fd);closeSync(fd);fd=undefined;
      // Decode independently before replacing any original inode.
      verify(temporary);
      const staged=statSync(temporary);
      if(staged.blocks*512>before.allocatedBytes||
        staged.blocks*512===before.allocatedBytes&&staged.size>=before.storedBytes)
        return {status:"not-beneficial",start,count};
      // A deterministic no-replace anchor coalesces simultaneous packers.
      // It is another link to the packed inode, not a second data copy.
      if(obsolete())return skipped;
      try{linkSync(temporary,anchor);published=true;}
      catch(error){if(error.code!=="EEXIST")throw error;}
      unlinkSync(temporary);
    }
    // A peer may have published the anchor just before a crash. Establish
    // its durability and exact contents before replacing any revision name.
    // A successful hard link refers to the exact inode verified above;
    // only a concurrent winner or recovered anchor needs a second decode.
    if(obsolete())return skipped;
    if(!published)verify(anchor);
    syncDirectory(directory);
    const packedInode=inode(statSync(anchor,{bigint:true}));
    for(const file of files){
      if(obsolete())return skipped;
      if(inode(statSync(file,{bigint:true}))===packedInode)continue;
      replaceLink(anchor,file,directory);
    }
    syncDirectory(directory);
    return {status:"packed",start,count,before,after:storageOf([...files,anchor])};
  }finally{
    if(fd!==undefined)closeSync(fd);
    try{unlinkSync(temporary);}catch(error){if(!missing(error))throw error;}
  }
}

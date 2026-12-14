// Lossless physical packing of sealed native journal ranges. Every revision
// name remains present: the no-replace link used by append is still the CAS
// boundary. A shared inode replaces the physical representation, not history.
import {openSync,closeSync,readSync,readFileSync,writeFileSync,writeSync,fsyncSync,
  fstatSync,statSync,renameSync,linkSync,unlinkSync,readdirSync} from "node:fs";
import {randomUUID,createHash} from "node:crypto";
import {deflateRawSync,inflateRawSync} from "node:zlib";
import path from "node:path";

export const nativeJournalPackSize=32;
const magic=Buffer.from("GSJPACK1"),headerSize=24,indexSize=24;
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
function packed(fd,revision){
  // One small positioned read covers the fixed header and index. Only the
  // requested compressed frame is read and inflated afterwards.
  const h=readExact(fd,headerSize+nativeJournalPackSize*indexSize,0),start=readNumber(h,8),count=h.readUInt32LE(16);
  if(!h.subarray(0,8).equals(magic)||count!==nativeJournalPackSize||
    start<1||(start-1)%count!==0||h.readUInt32LE(20)!==0||
    !Number.isSafeInteger(revision)||revision<start||revision-start>=count)
    throw new Error("Invalid native journal pack range");
  const row=headerSize+(revision-start)*indexSize;
  const offset=readNumber(h,row),length=readNumber(h,row+8),rawLength=readNumber(h,row+16);
  if(offset<headerSize+count*indexSize||length===0||rawLength===0||
    offset>fstatSync(fd).size-length)
    throw new Error("Invalid native journal pack index");
  let result;
  try{result=inflateRawSync(readExact(fd,length,offset),{maxOutputLength:rawLength});}
  catch(error){throw new Error("Native journal pack decompression failed",{cause:error});}
  if(result.length!==rawLength)throw new Error("Native journal pack length mismatch");
  return result.toString("utf8");
}
export function readNativeJournalBytes(file,revision){
  let fd;
  try{fd=openSync(file,"r");}
  catch(error){if(missing(error))return undefined;throw error;}
  try{
    const prefix=Buffer.alloc(magic.length),length=readSync(fd,prefix,0,prefix.length,0);
    if(length===magic.length&&prefix.equals(magic))return packed(fd,revision);
    // Positioned reads do not change the descriptor's current file position.
    return readFileSync(fd,"utf8");
  }finally{closeSync(fd);}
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
export function nativeJournalPrefixDigest(directory,revision){
  if(!Number.isSafeInteger(revision)||revision<0)throw new Error("Invalid native journal digest revision");
  const digest=createHash("sha256"),seen=new Map(),buffer=Buffer.allocUnsafe(64*1024);
  let bytes=0;
  for(let n=0;n<=revision;n++){
    const fd=openSync(path.join(directory,fileName(n)),"r");
    try{
      const s=fstatSync(fd,{bigint:true}),key=inode(s)+":"+s.size+":"+s.mtimeNs+":"+s.birthtimeNs;
      if(!s.isFile())throw new Error("Invalid native journal digest slot");
      let value=seen.get(key);
      if(value===undefined){
        const h=createHash("sha256");let length=0;
        for(let size=readSync(fd,buffer,0,buffer.length,null);size;size=readSync(fd,buffer,0,buffer.length,null)){
          h.update(buffer.subarray(0,size));length+=size;
        }
        const after=fstatSync(fd,{bigint:true});
        if(BigInt(length)!==s.size||after.size!==s.size||after.mtimeNs!==s.mtimeNs)
          throw new Error("Native journal representation changed during digest");
        value=h.digest("hex");seen.set(key,value);bytes+=length;
      }
      digest.update(String(n)+":"+value+"\n");
    }finally{closeSync(fd);}
  }
  return {digest:digest.digest("hex"),physicalFiles:seen.size,bytes};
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
export function compactNativeJournalRange(directory,start,{read,readStage,syncDirectory}){
  const count=nativeJournalPackSize;
  if(!Number.isSafeInteger(start)||start<1||(start-1)%count!==0||!Number.isSafeInteger(start+count-1))
    throw new Error("Invalid native journal pack start");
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
  if(!previous)throw new Error("Native journal pack missing predecessor");
  try{
    if(!existing){fd=openSync(temporary,"wx",0o600);writeFileSync(fd,header);}
    for(let i=0;i<count;i++){
      const entry=read(start+i);
      if(!entry||entry.previous!==previous.recordHash)throw new Error("Native journal pack chain mismatch");
      // Compression preserves the entire canonical record and every hash.
      if(fd!==undefined){
        const raw=Buffer.from(JSON.stringify(entry)+"\n","utf8"),encoded=deflateRawSync(raw);
        const row=headerSize+i*indexSize;
        number(header,row,offset);number(header,row+8,encoded.length);number(header,row+16,raw.length);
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
      try{linkSync(temporary,anchor);published=true;}
      catch(error){if(error.code!=="EEXIST")throw error;}
      unlinkSync(temporary);
    }
    // A peer may have published the anchor just before a crash. Establish
    // its durability and exact contents before replacing any revision name.
    // A successful hard link refers to the exact inode verified above;
    // only a concurrent winner or recovered anchor needs a second decode.
    if(!published)verify(anchor);
    syncDirectory(directory);
    const packedInode=inode(statSync(anchor,{bigint:true}));
    for(const file of files){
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

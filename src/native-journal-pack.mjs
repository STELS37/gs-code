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
function packFrame(fd,revision,read=(length,offset)=>readExact(fd,length,offset)){
  // One small positioned read covers the fixed header and index. Only the
  // requested compressed frame is read and inflated afterwards.
  const h=read(headerSize+nativeJournalPackSize*indexSize,0),start=readNumber(h,8),count=h.readUInt32LE(16);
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
function packed(fd,revision,read=(length,offset)=>readExact(fd,length,offset)){
  const {offset,length,rawLength}=packFrame(fd,revision,read);
  if(rawLength===0)return readNativeObjectRecord(fd,offset,length,revision,{read});
  let result;
  try{result=inflateRawSync(read(length,offset),{maxOutputLength:rawLength});}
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
export function readNativeJournalRecord(file,revision,{streamRetentionSchema,authenticate}={}){
  let fd;
  try{fd=openSync(file,"r");}
  catch(error){if(missing(error))return undefined;throw error;}
  try{
    const access=authenticate?.(fd),size=fstatSync(fd).size,
      read=access?.read??((length,offset)=>readExact(fd,length,offset)),
      prefix=read(Math.min(magic.length,size),0);
    if(prefix.length===magic.length){
      if(prefix.equals(magic)||prefix.equals(pagedMagic))return packed(fd,revision,read);
      if(prefix.equals(nativeObjectRecordMagic)){
        if(streamRetentionSchema){
          const streamed=readNativeObjectRecordStream(fd,0,size,revision,streamRetentionSchema,{read});
          if(streamed)return streamed;
        }
        return readNativeObjectRecord(fd,0,size,revision,{read});
      }
      if(prefix.equals(nativeStatePageMagic)){
        if(access)throw new Error("Unsupported authenticated journal state representation");
        return readNativeStatePageRecord(fd,revision);
      }
    }
    return JSON.parse(access?read(size,0).toString("utf8"):readFileSync(fd,"utf8"));
  }finally{closeSync(fd);}
}
export function readNativeJournalObjectPage(file,revision,ordinal,objectCount,{authenticate}={}){
  const fd=openSync(file,"r");
  try{
    const access=authenticate?.(fd),size=fstatSync(fd).size,
      read=access?.read??((length,offset)=>readExact(fd,length,offset)),
      prefix=read(Math.min(magic.length,size),0);
    if(prefix.length!==magic.length)return null;
    if(prefix.equals(nativeObjectRecordMagic))
      return readNativeObjectPage(fd,0,size,revision,ordinal,objectCount,{read});
    if(prefix.equals(pagedMagic)){
      const frame=packFrame(fd,revision,read);
      if(frame.rawLength===0)
        return readNativeObjectPage(fd,frame.offset,frame.length,revision,ordinal,objectCount,{read});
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
const sourceProofSchema="gs-code/native-journal-source-pages-v1";
export const nativeVerifiedBlockBytes=64*1024;
const sourceBlockBytes=nativeVerifiedBlockBytes;
const sourceHash=value=>typeof value==="string"&&/^[a-f0-9]{64}$/.test(value);
const sourceNatural=n=>Number.isSafeInteger(n)&&n>=0;
const sourceFail=message=>{throw new Error("Native journal source "+message);};
// One fixed-block integrity primitive for source files and embedded
// derived sections. Callers own the enclosing authenticated directory.
export function readNativeVerifiedBlock(fd,base,length,digests,index,label="Native verified block"){
  if(!sourceNatural(base)||!sourceNatural(length)||!sourceNatural(index)||
    !Buffer.isBuffer(digests)||digests.length!==Math.ceil(length/sourceBlockBytes)*32||
    index>=digests.length/32)throw new Error(label+" invalid coordinates");
  const offset=index*sourceBlockBytes,value=readExact(fd,Math.min(sourceBlockBytes,length-offset),base+offset);
  if(!createHash("sha256").update(value).digest().equals(digests.subarray(index*32,index*32+32)))
    throw new Error(label+" fingerprint mismatch at block "+index);
  return value;
}
export function nativeJournalPrefixDigest(directory,revision,{from=0,fingerprints,captureProof=false,committedSource}={}){
  if(!sourceNatural(revision)||!sourceNatural(from)||from>revision)
    throw new Error("Invalid native journal digest revision");
  const digest=createHash("sha256"),seen=new Map(),scanned=new Map(),buffer=Buffer.allocUnsafe(sourceBlockBytes),
    prior=committedSource?.from===from?committedSource:undefined,
    physicalIdentity=s=>inode(s)+":"+s.size+":"+s.mtimeNs+":"+s.ctimeNs+":"+s.birthtimeNs,
    proofFiles=captureProof?[]:undefined,proofRuns=captureProof?[]:undefined,proofIds=captureProof?new Map():undefined;
  let bytes=0,hashedBytes=0,reusedFiles=0,committedFiles=0,committedBytes=0;
  function addProof(file){
    if(!proofFiles)return;
    const id=proofIds.get(file.digest);
    if(id!==undefined){
      const other=proofFiles[id];
      if(other.bytes!==file.bytes||other.blocks!==file.blocks)sourceFail("conflicting committed file proofs");
      return;
    }
    proofIds.set(file.digest,proofFiles.length);proofFiles.push(file);
  }
  for(let n=from;n<=revision;n++){
    const fd=openSync(path.join(directory,fileName(n)),"r");
    try{
      const s=fstatSync(fd,{bigint:true}),key=physicalIdentity(s),size=Number(s.size);
      if(!s.isFile()||!sourceNatural(size))sourceFail("invalid digest slot");
      const expected=prior?.descriptorAt(n);
      let value;
      if(expected){
        // Carry forward the *expected* bytes of the earlier generation.
        // This is not a statement that the current unread bytes are
        // intact. In particular, never seed the physical fingerprint
        // cache with this commitment. A changed old block must still
        // fail its original proof when a consumer demands it.
        if(size!==expected.bytes)sourceFail("digest mismatch: committed slot representation");
        value=expected.digest;addProof(expected);
        if(!seen.has(key)){committedFiles++;committedBytes+=size;}
      }else{
        value=scanned.get(key);
        if(value===undefined){
          value=captureProof?undefined:fingerprints?.get(key);
          if(value!==undefined)reusedFiles++;
          else{
            const h=createHash("sha256"),blocks=captureProof?Buffer.allocUnsafe(Math.ceil(size/sourceBlockBytes)*32):undefined;
            for(let offset=0;offset<size;offset+=sourceBlockBytes){
              const length=Math.min(sourceBlockBytes,size-offset);
              for(let at=0;at<length;){
                const count=readSync(fd,buffer,at,length-at,offset+at);
                if(!count)sourceFail("representation changed during digest");at+=count;
              }
              const chunk=buffer.subarray(0,length);h.update(chunk);
              if(blocks)createHash("sha256").update(chunk).digest().copy(blocks,offset/sourceBlockBytes*32);
            }
            value=h.digest("hex");hashedBytes+=size;
            if(blocks)addProof({bytes:size,digest:value,blocks:blocks.toString("base64")});
          }
          fingerprints?.set(key,value);scanned.set(key,value);
        }
      }
      if(physicalIdentity(fstatSync(fd,{bigint:true}))!==key)
        sourceFail("representation changed during digest");
      const previous=seen.get(key);
      if(previous!==undefined&&previous!==value)sourceFail("digest mismatch: conflicting shared inode");
      if(previous===undefined){seen.set(key,value);bytes+=size;}
      digest.update(String(n)+":"+value+"\n");
      if(proofRuns){
        const id=proofIds.get(value),last=proofRuns.at(-1);
        if(last?.[1]===id)last[0]++;else proofRuns.push([1,id]);
      }
    }finally{closeSync(fd);}
  }
  return {digest:digest.digest("hex"),physicalFiles:seen.size,bytes,
    ...(fingerprints||captureProof||prior?{hashedBytes,reusedFiles,committedFiles,committedBytes}:{}),
    ...(proofFiles?{proof:{schema:sourceProofSchema,from,through:revision,blockBytes:sourceBlockBytes,
      files:proofFiles,runs:proofRuns}}:{})};
}
// The enclosing immutable checkpoint binds this directory to the verified
// source prefix. Inventory and size checks detect missing slots or physical
// representation changes; actual body bytes are authenticated on demand.
export function createNativeJournalSourceReader(directory,proof,{from,through,digest}){
  if(proof?.schema!==sourceProofSchema||proof.from!==from||proof.through!==through||
    !sourceNatural(from)||!sourceNatural(through)||through<from||!sourceHash(digest)||
    proof.blockBytes!==sourceBlockBytes||!Array.isArray(proof.files)||!proof.files.length||
    !Array.isArray(proof.runs)||!proof.runs.length)sourceFail("invalid proof envelope");
  const identities=new Set();
  let bytes=0;
  const files=proof.files.map(file=>{
    if(!sourceNatural(file?.bytes)||!file.bytes||!sourceHash(file.digest)||identities.has(file.digest)||
      typeof file.blocks!=="string")sourceFail("invalid proof file");
    const blocks=Buffer.from(file.blocks,"base64");
    if(blocks.length!==Math.ceil(file.bytes/sourceBlockBytes)*32||blocks.toString("base64")!==file.blocks)
      sourceFail("invalid proof block directory");
    identities.add(file.digest);bytes+=file.bytes;
    if(!sourceNatural(bytes))sourceFail("proof byte overflow");
    return {bytes:file.bytes,digest:file.digest,blocks,
      descriptor:Object.freeze({bytes:file.bytes,digest:file.digest,blocks:file.blocks})};
  });
  const ranges=[],hash=createHash("sha256");
  let at=from,nextFile=0,previous=-1;
  for(const run of proof.runs){
    if(!Array.isArray(run)||run.length!==2||!sourceNatural(run[0])||!run[0]||
      !sourceNatural(run[1])||run[1]>=files.length||run[1]>nextFile||run[1]===previous||
      run[0]>through-at+1)sourceFail("invalid proof slot range");
    const [length,id]=run,file=files[id];
    if(id===nextFile)nextFile++;
    ranges.push({start:at,end:at+length,file});
    for(let n=at;n<at+length;n++){
      const current=statSync(path.join(directory,fileName(n)),{bigint:true});
      if(!current.isFile()||current.size!==BigInt(file.bytes))sourceFail("digest mismatch: slot representation");
      hash.update(String(n)+":"+file.digest+"\n");
    }
    at+=length;previous=id;
  }
  if(at!==through+1||nextFile!==files.length||hash.digest("hex")!==digest)
    sourceFail("digest mismatch: proof directory");
  let readBytes=0,verifiedBlocks=0,reads=0,hits=0;
  const cache=new Map(),capacity=16;
  function fileFor(revision){
    let lo=0,hi=ranges.length;
    while(lo<hi){
      const middle=lo+Math.floor((hi-lo)/2),range=ranges[middle];
      if(revision<range.start)hi=middle;
      else if(revision>=range.end)lo=middle+1;
      else return range.file;
    }
  }
  function open(revision,fd){
    if(revision<from||revision>through)return undefined;
    const file=fileFor(revision),current=fstatSync(fd,{bigint:true});
    if(!file||!current.isFile()||current.size!==BigInt(file.bytes))sourceFail("digest mismatch: opened representation");
    // The small cache retains exact checked bytes, not trust in a
    // timestamp. Metadata changes only invalidate reuse of those bytes.
    const identity=[current.dev,current.ino,current.size,current.mtimeNs,current.ctimeNs,file.digest].join(":");
    function block(index){
      const key=identity+":"+index;
      let value=cache.get(key);
      if(value){hits++;cache.delete(key);cache.set(key,value);return value;}
      value=readNativeVerifiedBlock(fd,0,file.bytes,file.blocks,index,
        "Native journal source block");readBytes+=value.length;verifiedBlocks++;
      if(cache.size===capacity)cache.delete(cache.keys().next().value);
      cache.set(key,value);return value;
    }
    return {read(length,offset){
      if(!sourceNatural(length)||!sourceNatural(offset)||offset>file.bytes-length)sourceFail("invalid checked read bounds");
      reads++;
      if(!length)return Buffer.alloc(0);
      const first=Math.floor(offset/sourceBlockBytes),last=Math.floor((offset+length-1)/sourceBlockBytes);
      if(first===last)return Buffer.from(block(first).subarray(offset%sourceBlockBytes,offset%sourceBlockBytes+length));
      const result=Buffer.allocUnsafe(length);
      for(let index=first,dest=0;index<=last;index++){
        const value=block(index),start=index===first?offset%sourceBlockBytes:0,
          take=Math.min(length-dest,value.length-start);
        value.copy(result,dest,start,start+take);dest+=take;
      }
      return result;
    }};
  }
  return Object.freeze({from,through,digest,bytes,physicalFiles:files.length,open,
    descriptorAt:revision=>fileFor(revision)?.descriptor,
    stats:()=>({from,through,files:files.length,ranges:ranges.length,sourceBytes:bytes,
      directoryBytes:files.reduce((n,file)=>n+file.blocks.length,0),
      cacheBytes:Array.from(cache.values()).reduce((n,block)=>n+block.length,0),readBytes,verifiedBlocks,reads,hits})});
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

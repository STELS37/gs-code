// Physical packs keep the existing content-hash filenames. Each logical
// name is an ordinary hard link to a verified seekable inode. No mutable
// directory index and no extra full copy are necessary.
import {openSync,closeSync,readSync,readFileSync,writeFileSync,fsyncSync,fstatSync,statSync,
  readdirSync,linkSync,renameSync,unlinkSync} from "node:fs";
import {deflateRawSync,inflateRawSync} from "node:zlib";
import {randomUUID} from "node:crypto";
import path from "node:path";
import {hashObject} from "./snapshot.mjs";
import {syncDirectory} from "./native-journal.mjs";
const magic=Buffer.from("GSSTPK01"),headerSize=16,rowSize=56,groupSize=64;
const namePattern=/^([a-f0-9]{64})\.json$/;
const natural=n=>Number.isSafeInteger(n)&&n>=0;
const missing=e=>e?.code==="ENOENT";
const fail=m=>{throw new Error("GS state pack: "+m);};
const inode=s=>s.dev+":"+s.ino;
function readExact(fd,size,offset){
  if(!natural(size)||!natural(offset)||offset>fstatSync(fd).size-size)fail("invalid frame bounds");
  const b=Buffer.allocUnsafe(size);
  for(let n=0;n<size;){
    const read=readSync(fd,b,n,size-n,offset+n);
    if(!read)fail("truncated frame");
    n+=read;
  }
  return b;
}
function integer(b,offset){
  const n=b.readBigUInt64LE(offset);
  if(n>BigInt(Number.MAX_SAFE_INTEGER))fail("invalid frame integer");
  return Number(n);
}
function isPack(fd){
  const prefix=Buffer.alloc(magic.length);
  return readSync(fd,prefix,0,prefix.length,0)===prefix.length&&prefix.equals(magic);
}
function directory(fd){
  const h=readExact(fd,headerSize,0),count=h.readUInt32LE(8);
  if(!h.subarray(0,8).equals(magic)||!count||count>groupSize||h.readUInt32LE(12)!==0)fail("invalid header");
  const index=readExact(fd,count*rowSize,headerSize),size=fstatSync(fd).size;
  let offset=headerSize+index.length,previous;
  const frames=[];
  for(let i=0;i<count;i++){
    const row=i*rowSize,key=index.toString("hex",row,row+32),at=integer(index,row+32),
      stored=integer(index,row+40),raw=integer(index,row+48);
    if((previous!==undefined&&key<=previous)||at!==offset||!stored||!raw||at>size-stored)fail("invalid frame directory");
    frames.push({key,offset,stored,raw});offset+=stored;previous=key;
  }
  if(offset!==size)fail("trailing bytes");
  return frames;
}
function decode(fd,frame){
  let raw;
  try{raw=inflateRawSync(readExact(fd,frame.stored,frame.offset),{maxOutputLength:frame.raw});}
  catch(error){throw new Error("GS state pack: decompression failed",{cause:error});}
  if(raw.length!==frame.raw)fail("decoded length mismatch");
  return raw;
}
export function readNativeStateBlockFile(file,key){
  const fd=openSync(file,"r");
  try{
    if(!isPack(fd)){
      const raw=readFileSync(fd);
      return {raw,readBytes:raw.length,packed:false};
    }
    const frames=directory(fd);
    let lo=0,hi=frames.length;
    while(lo<hi){
      const i=Math.floor((lo+hi)/2);
      if(frames[i].key<key)lo=i+1;else hi=i;
    }
    if(frames[lo]?.key!==key)fail("missing addressed frame");
    return {raw:decode(fd,frames[lo]),readBytes:headerSize+frames.length*rowSize+frames[lo].stored,packed:true};
  }finally{closeSync(fd);}
}
function blockNames(root){
  try{return readdirSync(root).filter(n=>namePattern.test(n)).sort();}
  catch(error){if(missing(error))return [];throw error;}
}
export function nativeStateBlockStorage(root){
  const names=blockNames(root),seen=new Set();
  let storedBytes=0,allocatedBytes=0,entries=0;
  for(const name of names){
    let s;
    try{s=statSync(path.join(root,name),{bigint:true});}
    catch(error){if(missing(error))continue;throw error;}
    entries++;
    const id=inode(s);
    if(seen.has(id))continue;
    seen.add(id);storedBytes+=Number(s.size);allocatedBytes+=Number(s.blocks)*512;
  }
  return {entries,physicalFiles:seen.size,storedBytes,allocatedBytes};
}
function remove(file){try{unlinkSync(file);}catch(error){if(!missing(error))throw error;}}
function verify(raw,key){
  const node=JSON.parse(raw.toString("utf8"));
  if(hashObject(node)!==key)fail("block fingerprint mismatch");
}
function replace(anchor,file,root){
  const temporary=path.join(root,".stage-state-link-"+randomUUID());
  try{linkSync(anchor,temporary);renameSync(temporary,file);}
  finally{remove(temporary);}
}
function packGroup(root,names){
  const header=Buffer.alloc(headerSize+names.length*rowSize);
  magic.copy(header);header.writeUInt32LE(names.length,8);
  let offset=header.length;
  const chunks=[header],before={storedBytes:0,allocatedBytes:0};
  for(let i=0;i<names.length;i++){
    const name=names[i],key=name.slice(0,-5),file=path.join(root,name),s=statSync(file);
    const {raw,packed}=readNativeStateBlockFile(file,key);
    if(packed)fail("unexpected packed candidate");
    verify(raw,key);
    before.storedBytes+=s.size;before.allocatedBytes+=s.blocks*512;
    const encoded=deflateRawSync(raw),row=headerSize+i*rowSize;
    Buffer.from(key,"hex").copy(header,row);
    header.writeBigUInt64LE(BigInt(offset),row+32);
    header.writeBigUInt64LE(BigInt(encoded.length),row+40);
    header.writeBigUInt64LE(BigInt(raw.length),row+48);
    chunks.push(encoded);offset+=encoded.length;
  }
  const staged=path.join(root,".stage-state-pack-"+randomUUID());
  let fd;
  try{
    fd=openSync(staged,"wx",0o600);
    for(const chunk of chunks)writeFileSync(fd,chunk);
    fsyncSync(fd);closeSync(fd);fd=undefined;
    // Check each independently decoded frame before replacing a name.
    fd=openSync(staged,"r");
    for(const frame of directory(fd))verify(decode(fd,frame),frame.key);
    closeSync(fd);fd=undefined;
    const s=statSync(staged);
    if(s.blocks*512>before.allocatedBytes||
      s.blocks*512===before.allocatedBytes&&s.size>=before.storedBytes)return false;
    for(const name of names)replace(staged,path.join(root,name),root);
    syncDirectory(root);return true;
  }finally{if(fd!==undefined)closeSync(fd);remove(staged);}
}
// Called only while publication is quiescent. Every supplied hash is
// reachable from committed history. A partial physical replacement is
// recoverable from any surviving link to its verified pack.
export function maintainNativeStateBlockFiles(root,reachable,{pack=true,reclaim=true}={}){
  const before=nativeStateBlockStorage(root),names=blockNames(root);
  let inventory;
  try{inventory=readdirSync(root);}
  catch(error){if(!missing(error))throw error;return {before,after:before,packedGroups:0,packedBlocks:0,recoveredLinks:0,reclaimedBlocks:0,reclaimedStages:0};}
  let packedGroups=0,packedBlocks=0,recoveredLinks=0,reclaimedBlocks=0,reclaimedStages=0;
  const retained=names.filter(n=>reachable.has(n.slice(0,-5)));
  if(reclaim)for(const name of names){
    if(!reachable.has(name.slice(0,-5))){remove(path.join(root,name));reclaimedBlocks++;}
  }
  // A crash may leave private stage names, but no writer/packer can
  // currently be using them. No committed reference addresses a stage.
  if(reclaim)for(const name of inventory){
    if(/^\.stage-(?:state-pack-|state-link-)?[a-f0-9-]{36}$/.test(name)){
      remove(path.join(root,name));reclaimedStages++;
    }
  }
  if(pack){
    const inspected=new Set();
    // Finish interrupted link replacement without creating a new copy.
    for(const name of retained){
      const file=path.join(root,name),fd=openSync(file,"r");
      try{
        if(!isPack(fd))continue;
        const id=inode(fstatSync(fd,{bigint:true}));
        if(inspected.has(id))continue;
        inspected.add(id);
        for(const frame of directory(fd)){
          if(!reachable.has(frame.key))continue;
          const target=path.join(root,frame.key+".json");
          const targetFd=openSync(target,"r");let original;
          try{original=inode(fstatSync(targetFd,{bigint:true}))!==id&&!isPack(targetFd);}
          finally{closeSync(targetFd);}
          if(!original)continue;
          // Only finish a remaining loose original. Moving an already
          // packed name to a different inode could duplicate its frame.
          verify(decode(fd,frame),frame.key);
          replace(file,target,root);recoveredLinks++;
        }
      }finally{closeSync(fd);}
    }
    const loose=[];
    for(const name of retained){
      const fd=openSync(path.join(root,name),"r");
      try{if(!isPack(fd))loose.push(name);}finally{closeSync(fd);}
    }
    for(let i=0;i<loose.length;i+=groupSize){
      const group=loose.slice(i,i+groupSize);
      // Even a single large compressible block can profit from framing.
      if(packGroup(root,group)){packedGroups++;packedBlocks+=group.length;}
    }
  }
  syncDirectory(root);
  return {before,after:nativeStateBlockStorage(root),packedGroups,packedBlocks,recoveredLinks,reclaimedBlocks,reclaimedStages};
}

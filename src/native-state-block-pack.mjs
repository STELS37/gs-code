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
function decode(fd,frame,encoded=readExact(fd,frame.stored,frame.offset)){
  let raw;
  try{raw=inflateRawSync(encoded,{maxOutputLength:frame.raw});}
  catch(error){throw new Error("GS state pack: decompression failed",{cause:error});}
  if(raw.length!==frame.raw)fail("decoded length mismatch");
  return raw;
}
function findFrame(frames,key){
  let lo=0,hi=frames.length;
  while(lo<hi){
    const i=Math.floor((lo+hi)/2);
    if(frames[i].key<key)lo=i+1;else hi=i;
  }
  if(frames[lo]?.key!==key)fail("missing addressed frame");
  return frames[lo];
}
export function readNativeStateBlockFile(file,key){
  const fd=openSync(file,"r");
  try{
    if(!isPack(fd)){
      const raw=readFileSync(fd);
      return {raw,readBytes:raw.length,packed:false};
    }
    const frames=directory(fd),frame=findFrame(frames,key);
    return {raw:decode(fd,frame),readBytes:headerSize+frames.length*rowSize+frame.stored,packed:true};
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
// Inventory physical ownership, not merely the frame directory. A pack
// may contain dead frames or frames whose names already moved to another
// verified inode during a previous interrupted compaction.
function physicalGroups(root,names){
  const groups=new Map();
  for(const name of names){
    const fd=openSync(path.join(root,name),"r");
    try{
      const stat=fstatSync(fd,{bigint:true}),id=inode(stat);
      let group=groups.get(id);
      if(!group){
        group={names:[],frames:isPack(fd)?directory(fd):undefined,stat};
        groups.set(id,group);
      }
      if(group.frames)findFrame(group.frames,name.slice(0,-5));
      group.names.push(name);
    }finally{closeSync(fd);}
  }
  return [...groups.values()];
}
function packGroup(root,groups){
  const names=groups.flatMap(g=>g.names).sort();
  if(!names.length||names.length>groupSize)fail("invalid packing cohort");
  const header=Buffer.alloc(headerSize+names.length*rowSize);
  magic.copy(header);header.writeUInt32LE(names.length,8);
  let offset=header.length;
  const chunks=[header],before={storedBytes:0,allocatedBytes:0};
  const result={packedBlocks:0,repackedBlocks:0,reclaimedFrames:0,reclaimedFrameBytes:0};
  const sources=new Map();
  for(const group of groups){
    before.storedBytes+=Number(group.stat.size);
    before.allocatedBytes+=Number(group.stat.blocks)*512;
    for(const name of group.names)sources.set(name,group);
    if(group.frames){
      result.repackedBlocks+=group.names.length;
      const owned=new Set(group.names.map(n=>n.slice(0,-5)));
      for(const frame of group.frames)if(!owned.has(frame.key)){
        result.reclaimedFrames++;result.reclaimedFrameBytes+=frame.stored;
      }
    }else result.packedBlocks+=group.names.length;
  }
  for(let i=0;i<names.length;i++){
    const name=names[i],key=name.slice(0,-5),source=sources.get(name),fd=openSync(path.join(root,name),"r");
    let raw,encoded;
    try{
      if(inode(fstatSync(fd,{bigint:true}))!==inode(source.stat))fail("packing source changed");
      if(source.frames){
        const frame=findFrame(source.frames,key);
        encoded=readExact(fd,frame.stored,frame.offset);
        raw=decode(fd,frame,encoded);
      }else{
        raw=readFileSync(fd);
        encoded=deflateRawSync(raw);
      }
      verify(raw,key);
    }finally{closeSync(fd);}
    const row=headerSize+i*rowSize;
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
      s.blocks*512===before.allocatedBytes&&s.size>=before.storedBytes)return undefined;
    // Keep each source inode's full surviving ownership in one cohort.
    // A successful replacement therefore releases the old inode, not
    // just some of its links. Crash states remain independently readable.
    for(const name of names)replace(staged,path.join(root,name),root);
    syncDirectory(root);return result;
  }finally{if(fd!==undefined)closeSync(fd);remove(staged);}
}
// Called only while publication is quiescent. Every supplied hash is
// reachable from committed history. A partial physical replacement is
// recoverable from any surviving link to its verified pack.
export function maintainNativeStateBlockFiles(root,reachable,{pack=true,reclaim=true}={}){
  const before=nativeStateBlockStorage(root),names=blockNames(root);
  const counts={packedGroups:0,packedBlocks:0,repackedGroups:0,repackedBlocks:0,reclaimedFrames:0,reclaimedFrameBytes:0,
    recoveredLinks:0,reclaimedBlocks:0,reclaimedStages:0};
  let inventory;
  try{inventory=readdirSync(root);}
  catch(error){if(!missing(error))throw error;return {before,after:before,...counts};}
  const retained=names.filter(n=>reachable.has(n.slice(0,-5)));
  if(reclaim)for(const name of names){
    if(!reachable.has(name.slice(0,-5))){remove(path.join(root,name));counts.reclaimedBlocks++;}
  }
  // A crash may leave private stage names, but no writer/packer can
  // currently be using them. No committed reference addresses a stage.
  if(reclaim)for(const name of inventory){
    if(/^\.stage-(?:state-pack-|state-link-)?[a-f0-9-]{36}$/.test(name)){
      remove(path.join(root,name));counts.reclaimedStages++;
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
          replace(file,target,root);counts.recoveredLinks++;
        }
      }finally{closeSync(fd);}
    }
    // Repacking must preserve even nonreachable names when reclamation
    // is disabled. Group by actual inode ownership after link recovery.
    const ownership=physicalGroups(root,reclaim?retained:names);
    // Cross-generation hard links are actual physical sharing. Repacking
    // only the locally owned names would create a second inode while the
    // other generation still references the original. Reclaim names
    // normally, but defer that physical rewrite until ownership is local.
    const candidates=ownership.filter(g=>g.stat.nlink===BigInt(g.names.length)&&
      g.names.some(n=>reachable.has(n.slice(0,-5)))&&(!g.frames||g.frames.length!==g.names.length));
    // Cohorts are deterministic and never split a source inode. Reuse
    // the original compressed payload of surviving packed frames.
    candidates.sort((a,b)=>b.names.length-a.names.length||(a.names[0]<b.names[0]?-1:1));
    const cohorts=[],available=Array.from({length:groupSize+1},()=>[]);
    for(const group of candidates){
      const count=group.names.length;
      let cohort;
      for(let free=count;free<=groupSize;free++){
        if(available[free].length){cohort=available[free].pop();break;}
      }
      if(!cohort){cohort={size:0,groups:[]};cohorts.push(cohort);}
      cohort.groups.push(group);cohort.size+=count;
      if(cohort.size<groupSize)available[groupSize-cohort.size].push(cohort);
    }
    for(const cohort of cohorts){
      const result=packGroup(root,cohort.groups);
      if(!result)continue;
      if(result.packedBlocks)counts.packedGroups++;
      if(result.repackedBlocks)counts.repackedGroups++;
      for(const key of Object.keys(result))counts[key]+=result[key];
    }
  }
  syncDirectory(root);
  return {before,after:nativeStateBlockStorage(root),...counts};
}

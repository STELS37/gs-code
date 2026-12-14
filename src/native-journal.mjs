// Native immutable revision journal. Uses only the local filesystem ABI:
// write+fsync a private file, atomic no-replace hard link, fsync directory.
// The link is the compare-and-swap point. No external lock service, database,
// wall-clock lease or mutable head pointer participates in publication.
import {mkdirSync,openSync,closeSync,fsyncSync,writeFileSync,linkSync,unlinkSync,readdirSync,statSync} from "node:fs";
import {randomUUID} from "node:crypto";
import path from "node:path";
import {canonical,hashObject} from "./snapshot.mjs";
import {readNativeJournalRecord,nativeJournalPackSize,nativeJournalStorage,compactNativeJournalRange,nativeJournalPrefixDigest,
  readNativeJournalObjectPage,pageNativeJournalGenesis} from "./native-journal-pack.mjs";
import {encodeNativeObjectRecord} from "./native-journal-object-pages.mjs";

const schema="gs-code/native-journal-v1",checkpointSchema="gs-code/native-checkpoint-v1";
const missing=e=>e?.code==="ENOENT";
const hash=value=>typeof value==="string"&&/^[a-f0-9]{64}$/.test(value);
const validRevision=n=>Number.isSafeInteger(n)&&n>=0;
const fileName=n=>String(n).padStart(16,"0")+".json";
const record=body=>({...body,recordHash:hashObject(body)});
export class NativeJournalConflict extends Error {
  constructor(){super("GS journal revision conflict");this.name="NativeJournalConflict";}
}
function syncDirectory(directory){
  const fd=openSync(directory,"r");
  try{fsyncSync(fd);}finally{closeSync(fd);}
}
export function ensureDirectory(directory){
  // fsync every newly created parent link, including a freshly created root.
  const created=mkdirSync(directory,{recursive:true,mode:0o700});
  if(created!==undefined){
    let child=directory;
    for(;;){
      syncDirectory(child);
      const parent=path.dirname(child);
      if(child===created){syncDirectory(parent);break;}
      if(parent===child)throw new Error("Unexpected directory creation path");
      child=parent;
    }
  }
}
function readRecord(file,revision){
  const value=readNativeJournalRecord(file,revision);
  if(value===undefined)return undefined;
  if(!value||typeof value!=="object"||Array.isArray(value))throw new Error("Invalid native journal record "+file);
  const {recordHash,...body}=value;
  if(!hash(recordHash)||hashObject(body)!==recordHash)throw new Error("Native journal checksum mismatch "+file);
  return value;
}
export function publishFile(directory,file,value,encoded){
  const temporary=path.join(directory,".stage-"+randomUUID());
  let fd,linked=false;
  try{
    fd=openSync(temporary,"wx",0o600);
    writeFileSync(fd,encoded??JSON.stringify(canonical(value))+"\n","utf8");
    fsyncSync(fd);closeSync(fd);fd=undefined;
    // A new physical layout must decode to the original immutable record
    // before it can win publication. The ordinary JSON path is unchanged.
    if(encoded&&readRecord(temporary,value.revision)?.recordHash!==value.recordHash)
      throw new Error("Native journal object page publication mismatch");
    try{linkSync(temporary,file);linked=true;}
    catch(error){if(error.code==="EEXIST")return false;throw error;}
    unlinkSync(temporary);
    syncDirectory(directory);
    return true;
  }catch(error){
    // If fsync fails after the link, the caller must reopen and resolve the
    // outcome from the durable log; do not report it as a rejected write.
    if(linked)throw new Error("Native journal publication outcome uncertain; reopen the store",{cause:error});
    throw error;
  }finally{
    if(fd!==undefined)closeSync(fd);
    try{unlinkSync(temporary);}catch(error){if(!missing(error))throw error;}
  }
}

export function openNativeJournal(directory,{kind,identity,initial,autoCompact=false,objectPages=false}){
  if(typeof kind!=="string"||!kind||!hash(identity))throw new Error("Invalid journal identity");
  const root=path.resolve(directory),commits=path.join(root,"commits"),checkpoints=path.join(root,"checkpoints");
  const first=path.join(commits,fileName(0)),issued=new WeakSet();
  function validate(value,n){
    if(value.schema!==schema||value.kind!==kind||value.identity!==identity||value.revision!==n||
      (n===0?value.previous!==null:!hash(value.previous))||!Object.hasOwn(value,"payload"))
      throw new Error("Native journal identity or revision mismatch");
    Object.freeze(value);issued.add(value);return value;
  }
  function cursor(entry){
    if(!issued.has(entry))throw new Error("Invalid journal cursor");
    const head=Object.freeze({revision:entry.revision,recordHash:entry.recordHash});
    issued.add(head);return head;
  }
  function read(n){
    if(!validRevision(n))throw new Error("Invalid journal revision");
    const value=readRecord(path.join(commits,fileName(n)),n);
    return value===undefined?undefined:validate(value,n);
  }
  let genesis=read(0);
  if(!genesis){
    if(initial===undefined)throw new Error("Native journal is not initialized");
    ensureDirectory(commits);ensureDirectory(checkpoints);
    // If genesis is missing but later commits exist, this is damaged history,
    // not a new store. Recheck genesis to account for a concurrent initializer.
    const existing=readdirSync(commits).some(n=>/^\d{16}\.json$/.test(n));
    if(existing){
      genesis=read(0);
      if(!genesis)throw new Error("Native journal history gap at revision 0");
    }else{
      const candidate=record({schema,kind,identity,revision:0,previous:null,payload:initial});
      publishFile(commits,first,candidate,objectPages?encodeNativeObjectRecord(candidate):undefined);
      genesis=read(0);
    }
    if(!genesis)throw new Error("Native journal initialization outcome uncertain");
  }
  if(initial!==undefined&&hashObject(initial)!==hashObject(genesis.payload))
    throw new Error("Initial facts differ from the existing journal");
  // The durable cursor does not retain an entire snapshot or transaction.
  // Transfer the initial payload to its consumer once and release it.
  let genesisPayload=genesis.payload;
  genesis=cursor(genesis);
  initial=undefined;
  function takeGenesisPayload(){
    const payload=genesisPayload;genesisPayload=undefined;return payload;
  }
  // A concurrent initializer may have linked genesis but not yet synced it.
  syncDirectory(commits);
  ensureDirectory(checkpoints);
  syncDirectory(root);
  syncDirectory(path.dirname(root));
  // Detect missing commit names once on open. Checkpointing accelerates
  // replay, but must not silently turn a missing history entry into a branch.
  const inventory=readdirSync(commits).filter(n=>/^\d{16}\.json$/.test(n)).sort();
  let expected=0;
  for(const name of inventory){
    const revision=Number(name.slice(0,-5));
    if(!validRevision(revision))throw new Error("Invalid native journal filename");
    while(expected<revision){
      if(!read(expected))throw new Error("Native journal history gap at revision "+expected);
      expected++;
    }
    if(revision!==expected)throw new Error("Invalid native journal inventory");
    expected++;
  }
  let nextPackStart=1,compactionError;
  const stage=(file,n)=>validate(readRecord(file,n),n);
  function pageGenesis(){
    if(!objectPages)return;
    pageNativeJournalGenesis(commits,read(0),{readStage:stage,syncDirectory});
  }
  function compactThrough(revision,{from=nextPackStart}={}){
    if(!validRevision(revision))throw new Error("Invalid native journal compaction revision");
    const counts={packed:0,alreadyPacked:0,notBeneficial:0};
    for(let start=from;start<=revision-nativeJournalPackSize+1;start+=nativeJournalPackSize){
      const result=compactNativeJournalRange(commits,start,{read,readStage:stage,syncDirectory,objectPages});
      if(result.status==="packed")counts.packed++;
      else if(result.status==="already-packed")counts.alreadyPacked++;
      else counts.notBeneficial++;
      nextPackStart=Math.max(nextPackStart,start+nativeJournalPackSize);
    }
    compactionError=undefined;
    return counts;
  }
  function maybeCompact(revision){
    if(!autoCompact||revision<nextPackStart+nativeJournalPackSize-1)return;
    // The commit is already durable. Maintenance failure cannot change the
    // publication outcome; the next write/open can retry the sealed range.
    try{compactThrough(revision);}
    catch(error){compactionError=String(error.message??error);}
  }
  maybeCompact(expected-1);
  function next(head){
    if(!issued.has(head))throw new Error("Invalid journal cursor");
    if(head.revision===Number.MAX_SAFE_INTEGER)return undefined;
    const value=read(head.revision+1);
    if(value&&value.previous!==head.recordHash)throw new Error("Native journal chain mismatch");
    return value;
  }
  function append(head,payload){
    if(!issued.has(head)||head.revision===Number.MAX_SAFE_INTEGER)throw new Error("Invalid journal cursor");
    // The cursor has already been decoded and checked. Do not deserialize
    // the entire previous batch (or a large genesis) on every small update.
    if(!statSync(path.join(commits,fileName(head.revision))).isFile())throw new Error("Native journal cursor mismatch");
    const revision=head.revision+1;
    const entry=record({schema,kind,identity,revision,previous:head.recordHash,payload});
    if(!publishFile(commits,path.join(commits,fileName(revision)),entry,objectPages?encodeNativeObjectRecord(entry):undefined))
      throw new NativeJournalConflict();
    Object.freeze(entry);issued.add(entry);maybeCompact(revision);return entry;
  }
  function latestCheckpoint(){
    // Checkpoints are optional accelerators, anchored to an existing
    // immutable commit and the genesis identity. Corruption is not ignored.
    const files=readdirSync(checkpoints).filter(n=>/^\d{16}\.json$/.test(n)).sort().reverse();
    for(const file of files){
      const value=readRecord(path.join(checkpoints,file));
      if(!value)continue; // older checkpoint concurrently retired
      const revision=Number(file.slice(0,-5)),head=read(revision);
      if(!head||!validRevision(revision)||value.schema!==checkpointSchema||
        value.kind!==kind||value.identity!==identity||value.genesis!==genesis.recordHash||
        value.revision!==revision||value.head!==head.recordHash||!Object.hasOwn(value,"payload"))
        throw new Error("Invalid native journal checkpoint");
      syncDirectory(checkpoints);
      return {head:cursor(head),payload:value.payload};
    }
    return undefined;
  }
  function checkpoint(head,payload){
    if(!issued.has(head))throw new Error("Invalid journal cursor");
    const value=record({schema:checkpointSchema,kind,identity,genesis:genesis.recordHash,
      revision:head.revision,head:head.recordHash,payload});
    // A stale writer may checkpoint an earlier revision. Its data is still
    // valid, but must not delete any newer checkpoint.
    const anchor=read(head.revision);
    if(anchor?.recordHash!==head.recordHash)throw new Error("Checkpoint cursor mismatch");
    const file=path.join(checkpoints,fileName(head.revision));
    const created=publishFile(checkpoints,file,value);
    if(!created){
      const existing=readRecord(file);
      if(!existing){
        // Concurrent retirement by a newer durable checkpoint is harmless.
        const latest=latestCheckpoint();
        if(latest?.head.revision>head.revision)return {revision:head.revision,headHash:head.recordHash,created:false,retired:0,superseded:true};
        throw new Error("Checkpoint publication outcome uncertain");
      }
      if(existing.recordHash!==value.recordHash)throw new Error("Conflicting checkpoint at one revision");
      syncDirectory(checkpoints);
    }
    // Keep only the newest generation when possible. Concurrent cleanup
    // can only remove strictly older generations, never the newest one.
    const names=readdirSync(checkpoints).filter(n=>/^\d{16}\.json$/.test(n)).sort();
    const newest=names.at(-1);
    // A concurrently linked newest checkpoint is made durable before retirement.
    syncDirectory(checkpoints);
    let removed=0;
    for(const name of names)if(name<newest){
      try{unlinkSync(path.join(checkpoints,name));removed++;}
      catch(error){if(!missing(error))throw error;}
    }
    if(removed)syncDirectory(checkpoints);
    return {revision:head.revision,headHash:head.recordHash,created,retired:removed};
  }
  return Object.freeze({genesis,takeGenesisPayload,cursor,read,next,append,latestCheckpoint,checkpoint,
    openedRevision:expected-1,prefixDigest:revision=>nativeJournalPrefixDigest(commits,revision),
    readObjectPage(revision,ordinal,count){
      if(kind!=="program-objects"||!validRevision(revision)||!validRevision(ordinal)||!validRevision(count))
        throw new Error("Invalid native journal object query");
      return readNativeJournalObjectPage(path.join(commits,fileName(revision)),revision,ordinal,count);
    },
    checkpointStorage(){
      const files=readdirSync(checkpoints).filter(n=>/^\d{16}\.json$/.test(n));
      let storedBytes=0,allocatedBytes=0,count=0;
      for(const name of files){
        let s;try{s=statSync(path.join(checkpoints,name));}catch(error){if(missing(error))continue;throw error;}
        storedBytes+=s.size;allocatedBytes+=s.blocks*512;count++;
      }
      return {files:count,storedBytes,allocatedBytes};
    },
    storage:(revision=Number.MAX_SAFE_INTEGER)=>({...nativeJournalStorage(commits,revision),
      ...(compactionError?{compactionError}:{})}),
    compact:head=>{
      if(!issued.has(head))throw new Error("Invalid journal cursor");
      const before=nativeJournalStorage(commits,head.revision);
      pageGenesis();
      const counts=compactThrough(head.revision,{from:1});
      return {revision:head.revision,...counts,before,after:nativeJournalStorage(commits,head.revision)};
    },sync:()=>syncDirectory(commits)});
}

import path from "node:path";
import { mkdirSync, openSync, closeSync, fsyncSync, writeFileSync, linkSync, unlinkSync, renameSync, readdirSync, statSync, readSync, fstatSync, writeSync, readFileSync } from 'node:fs';
import { randomUUID, createHash } from 'node:crypto';
import { canonical, hashObject, digest, jsonChunks } from './snapshot.mjs';
import { deflateSync, inflateSync, deflateRawSync, inflateRawSync } from 'node:zlib';
import { lazyNativeSequence } from './native-persistent-sequence.mjs';

// Native immutable revision journal. Uses only the local filesystem ABI:
// write+fsync a private file, atomic no-replace hard link, fsync directory.
// The link is the compare-and-swap point. No external lock service, database,
// wall-clock lease or mutable head pointer participates in publication.

const schema="gs-code/native-journal-v1",checkpointSchema="gs-code/native-checkpoint-v1",retiredSchema="gs-code/native-retired-slot-v1";
const missing=e=>e?.code==="ENOENT";
const hash=value=>typeof value==="string"&&/^[a-f0-9]{64}$/.test(value);
const validRevision=n=>Number.isSafeInteger(n)&&n>=0;
const fileName=n=>String(n).padStart(16,"0")+".json";
const record=body=>({...body,recordHash:hashObject(body)});
export class NativeJournalConflict extends Error {
  constructor(){super("GS journal revision conflict");this.name="NativeJournalConflict";}
}
export function syncDirectory(directory){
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
function readRecord(file,revision,streamRetentionSchema,authenticate){
  const value=readNativeJournalRecord(file,revision,{streamRetentionSchema,authenticate});
  if(value===undefined)return undefined;
  if(!value||typeof value!=="object"||Array.isArray(value))throw new Error("Invalid native journal record "+file);
  const {recordHash,...body}=value;
  // The streamed object reader has independently checked the same
  // canonical record hash without materializing its ordered array.
  if(!hash(recordHash)||!value[nativeObjectRecordStream]&&hashObject(body)!==recordHash)
    throw new Error("Native journal checksum mismatch "+file);
  return value;
}
// One immutable publication boundary for journal records and byte objects.
export function publishStagedFile(directory,file,temporary){
  let linked=false;
  try{
    try{linkSync(temporary,file);linked=true;}
    catch(error){if(error.code==="EEXIST")return false;throw error;}
    unlinkSync(temporary);
    syncDirectory(directory);
    return true;
  }catch(error){
    if(linked)throw new Error("Native immutable publication outcome uncertain; reopen the store",{cause:error});
    throw error;
  }
}
function publishBytes(directory,file,data,verify){
  const temporary=path.join(directory,".stage-"+randomUUID());
  let fd;
  try{
    fd=openSync(temporary,"wx",0o600);
    writeFileSync(fd,data,"utf8");
    fsyncSync(fd);closeSync(fd);fd=undefined;
    verify?.(temporary);
    return publishStagedFile(directory,file,temporary);
  }finally{
    if(fd!==undefined)closeSync(fd);
    try{unlinkSync(temporary);}catch(error){if(!missing(error))throw error;}
  }
}
// Content-addressed callers that have just encoded canonical bytes
// can hash and publish the same buffer at this immutable boundary.
export function publishCanonicalBytes(directory,file,bytes,publisher){
  if(!Buffer.isBuffer(bytes))throw new Error("Expected canonical publication bytes");
  return publisher?publisher.publish(directory,file,bytes):publishBytes(directory,file,bytes);
}
export function publishFile(directory,file,value,encoded,publisher){
  // Canonical JSON needs no staged physical-layout decoder. Encoded
  // journal pages retain their existing prepublication verification.
  if(encoded===undefined){
    const json=JSON.stringify(canonical(value))+"\n";
    return publisher?publishCanonicalBytes(directory,file,Buffer.from(json,"utf8"),publisher):
      publishBytes(directory,file,json);
  }
  return publishBytes(directory,file,encoded,temporary=>{
    if(readRecord(temporary,value.revision)?.recordHash!==value.recordHash)
      throw new Error("Native journal object page publication mismatch");
  });
}

export function openNativeJournal(directory,{kind,identity,initial,autoCompact=false,objectPages=false,retainedPrefixSchema,separateRetention=false,streamRetention=false,publisher,retentionBase,adoptExistingInitial=false,initialOrigin}){
  if(retainedPrefixSchema!==undefined&&(typeof retainedPrefixSchema!=="string"||!retainedPrefixSchema))
    throw new Error("Invalid native journal retention schema");
  if(typeof kind!=="string"||!kind||!hash(identity))throw new Error("Invalid journal identity");
  const root=path.resolve(directory),commits=path.join(root,"commits"),checkpoints=path.join(root,"checkpoints");
  const publish=(directory,file,value,encoded)=>publishFile(directory,file,value,encoded,publisher);
  const retention=separateRetention?path.join(root,"retention"):checkpoints;
  if(separateRetention&&!retainedPrefixSchema)throw new Error("Separate retention requires a snapshot schema");
  const isRetentionBase=retentionBase??(entry=>entry?.payload?.schema===retainedPrefixSchema);

  if(streamRetention&&(!retainedPrefixSchema||kind!=="agent-memory"||!objectPages))
    throw new Error("Streamed retention requires an agent-memory object journal");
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
  // A single verified retention descriptor is sufficient for repeated
  // anchor and checkpoint checks. It contains only metadata and page
  // hashes, never record bodies. File identity includes ctime so changed
  // bytes invalidate it even if a writer restores mtime.
  let retainedRecordCache,sourceReader,sourceProofIdentity;
  const sourceAccess=revision=>sourceReader?fd=>sourceReader.open(revision,fd):undefined;
  const sameFile=(a,b,ctime=true)=>a.dev===b.dev&&a.ino===b.ino&&a.size===b.size&&
    a.mtimeNs===b.mtimeNs&&(!ctime||a.ctimeNs===b.ctimeNs);
  function copyStreamRecord(value){
    const copy=structuredClone(value);
    Object.defineProperty(copy,nativeObjectRecordStream,{value:value[nativeObjectRecordStream]});
    return copy;
  }
  function rememberStreamRecord(value,fileIdentity=value[nativeObjectRecordStream]?.fileIdentity){
    if(streamRetention&&value[nativeObjectRecordStream]&&fileIdentity)
      retainedRecordCache={revision:value.revision,entry:copyStreamRecord(value),fileIdentity};
  }
  function read(n,{requireRetained=false}={}){
    if(!validRevision(n))throw new Error("Invalid journal revision");
    const file=path.join(commits,fileName(n));
    let value;
    if(retainedRecordCache?.revision===n){
      let current;
      try{current=statSync(file,{bigint:true});}catch(error){if(!missing(error))throw error;}
      if(current&&sameFile(current,retainedRecordCache.fileIdentity))
        value=copyStreamRecord(retainedRecordCache.entry);
      else retainedRecordCache=undefined;
    }
    if(value===undefined){
      value=readRecord(file,n,streamRetention?retainedPrefixSchema:undefined,sourceAccess(n));
      if(value?.[nativeObjectRecordStream])rememberStreamRecord(value);
    }
    if(value===undefined&&sourceReader&&n>=sourceReader.from&&n<=sourceReader.through)
      throw new Error("Native journal authenticated source slot missing");
    if(value?.schema===retiredSchema){
      if(!retainedPrefixSchema||value.kind!==kind||value.identity!==identity||n===0||n>=checkpointRevision())
        throw new Error("Native journal retired slot outside retained prefix");
      if(requireRetained)throw new Error("Native journal cursor has been retired");
      return undefined;
    }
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
      const candidate=record({schema,kind,identity,revision:0,previous:null,payload:initial,
        ...(initialOrigin===undefined?{}:{origin:initialOrigin})});
      publish(commits,first,candidate,kind==="runtime-state"?encodeNativeStatePages(candidate):
        objectPages?encodeNativeObjectRecord(candidate):undefined);
      genesis=read(0);
    }
    if(!genesis)throw new Error("Native journal initialization outcome uncertain");
  }
  if(initial!==undefined&&!adoptExistingInitial&&hashObject(initial)!==hashObject(genesis.payload))
    throw new Error("Initial facts differ from the existing journal");
  if(initialOrigin!==undefined&&(genesis.origin===undefined||hashObject(initialOrigin)!==hashObject(genesis.origin)))
    throw new Error("Initial origin differs from the existing journal");
  const genesisOrigin=genesis.origin===undefined?undefined:structuredClone(genesis.origin);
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
  if(separateRetention)ensureDirectory(retention);
  syncDirectory(root);
  syncDirectory(path.dirname(root));
  // Detect missing commit names once on open. Checkpointing accelerates
  // replay, but must not silently turn a missing history entry into a branch.
  // A materialized replacement commit can be the durable base of a
  // retained suffix. Ordinary journals still require their entire chain.
  const checkpointNames=(directory=checkpoints)=>{
    try{return readdirSync(directory).filter(n=>/^\d{16}\.json$/.test(n)).sort();}
    catch(error){if(missing(error)&&directory===retention)return [];throw error;}
  };
  const checkpointRevision=()=>Number(checkpointNames(retention).at(-1)?.slice(0,-5)??0);
  const latestRetention=()=>latestCheckpoint(retention,true);
  let openingRetention;
  function scanInventory(){
    for(;;){
      const anchor=retainedPrefixSchema?latestRetention():undefined;
      const floor=anchor?.head.revision??0;
      const inventory=readdirSync(commits).filter(n=>/^\d{16}\.json$/.test(n)).sort();
      let expected=floor,retry=false;
      for(const name of inventory){
        const revision=Number(name.slice(0,-5));
        if(!validRevision(revision))throw new Error("Invalid native journal filename");
        if(revision<floor)continue;
        while(expected<revision){
          if(!read(expected)){
            if(retainedPrefixSchema&&checkpointRevision()>floor){retry=true;break;}
            throw new Error("Native journal history gap at revision "+expected);
          }
          expected++;
        }
        if(retry)break;
        if(revision!==expected)throw new Error("Invalid native journal inventory");
        expected++;
      }
      if(retry||retainedPrefixSchema&&checkpointRevision()>floor)continue;
      if(expected===floor)throw new Error("Native journal missing retained base");
      if(separateRetention)openingRetention=anchor;
      return expected;
    }
  }
  const expected=scanInventory();
  let nextPackStart=1,compactionError;
  const stage=(file,n)=>validate(readRecord(file,n),n);
  function pageGenesis(){
    if(!objectPages)return;
    if(pageNativeJournalGenesis(commits,read(0),{readStage:stage,syncDirectory}))sourceReader=sourceProofIdentity=undefined;
  }
  function compactThrough(revision,{from=nextPackStart}={}){
    if(!validRevision(revision))throw new Error("Invalid native journal compaction revision");
    const counts={packed:0,alreadyPacked:0,notBeneficial:0};
    const floor=retainedPrefixSchema?checkpointRevision():0;
    // Never pack the retired prefix or the partial range containing its
    // anchor. A sealed pack must retain no unreachable pre-anchor bodies.
    if(floor){
      from=Math.max(from,Math.ceil(floor/nativeJournalPackSize)*nativeJournalPackSize+1);
      nextPackStart=Math.max(nextPackStart,from);
    }
    for(let start=from;start<=revision-nativeJournalPackSize+1;start+=nativeJournalPackSize){
      const obsolete=()=>!!retainedPrefixSchema&&checkpointRevision()>=start;
      let result;
      try{result=compactNativeJournalRange(commits,start,{read,readStage:stage,syncDirectory,objectPages,
        ...(retainedPrefixSchema?{retainedPrefixSchema,obsolete}: {})});}
      catch(error){if(!obsolete())throw error;}
      if(obsolete()){
        // A physical packer that started before a newer retention anchor
        // may have raced its inode replacement. Finish that generation
        // again after the packer releases its staging file.
        const anchor=latestRetention();
        if(anchor)retirePrefix(anchor.head);
        counts.notBeneficial++;nextPackStart=Math.max(nextPackStart,start+nativeJournalPackSize);
        break;
      }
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
  function next(head,options){
    if(!issued.has(head))throw new Error("Invalid journal cursor");
    if(head.revision===Number.MAX_SAFE_INTEGER)return undefined;
    const value=read(head.revision+1,options);
    if(value&&value.previous!==head.recordHash)throw new Error("Native journal chain mismatch");
    return value;
  }
  function appendRevision(head){
    if(!issued.has(head)||head.revision===Number.MAX_SAFE_INTEGER)throw new Error("Invalid journal cursor");
    // The cursor has already been decoded and checked. Do not deserialize
    // the entire previous batch (or a large genesis) on every small update.
    try{
      if(!statSync(path.join(commits,fileName(head.revision))).isFile())throw new Error("Native journal cursor mismatch");
    }catch(error){
      if(missing(error)&&retainedPrefixSchema&&checkpointRevision()>head.revision)throw new NativeJournalConflict();
      throw error;
    }
    return head.revision+1;
  }
  function append(head,payload){
    const revision=appendRevision(head);
    const entry=record({schema,kind,identity,revision,previous:head.recordHash,payload});
    if(!publish(commits,path.join(commits,fileName(revision)),entry,objectPages?encodeNativeObjectRecord(entry):undefined))
      throw new NativeJournalConflict();
    Object.freeze(entry);issued.add(entry);
    if(!retainedPrefixSchema||payload?.schema!==retainedPrefixSchema)maybeCompact(revision);
    return entry;
  }
  // Same immutable CAS as append. The staged paged body is both the
  // replacement payload and the temporary source of prior record ordinals.
  function appendRetainedRecords(head,payload,count,produce){
    if(!streamRetention||payload?.schema!==retainedPrefixSchema||Object.hasOwn(payload,"records"))
      throw new Error("Invalid streamed retention request");
    const revision=appendRevision(head),temporary=path.join(commits,".stage-retained-record-"+randomUUID());
    let fd;
    try{
      fd=openSync(temporary,"wx+",0o600);
      const written=writeNativeObjectRecordStream(fd,{schema,kind,identity,revision,previous:head.recordHash,payload},count,produce);
      fsyncSync(fd);closeSync(fd);fd=undefined;
      const entry=readRecord(temporary,revision,retainedPrefixSchema);
      if(entry?.recordHash!==written.entry.recordHash||entry[nativeObjectRecordStream]?.count!==count)
        throw new Error("Native streamed retention publication mismatch");
      const file=path.join(commits,fileName(revision));
      if(!publishStagedFile(commits,file,temporary))throw new NativeJournalConflict();
      validate(entry,revision);
      // Publishing changes link count/ctime, not file bytes. Only the
      // independently verified inode can seed this small descriptor cache.
      try{
        const current=statSync(file,{bigint:true});
        if(sameFile(current,entry[nativeObjectRecordStream].fileIdentity,false))
          rememberStreamRecord(entry,current);
      }catch{
        // Descriptor caching is optional after the durable CAS. A failed
        // stat or clone cannot turn a committed replacement into failure.
        retainedRecordCache=undefined;
      }
      return {entry,metrics:written.metrics};
    }finally{
      if(fd!==undefined)closeSync(fd);
      try{unlinkSync(temporary);}catch(error){if(!missing(error))throw error;}
    }
  }
  function latestCheckpoint(directory=checkpoints,retaining=!!retainedPrefixSchema&&!separateRetention){
    // A retired checkpoint or its anchor may disappear during a read.
    // Only a strictly newer durable retention anchor justifies retrying.
    for(;;){
      const files=checkpointNames(directory).reverse();
      let retry=false;
      for(const file of files){
        const value=readRecord(path.join(directory,file));
        if(!value)continue;
        const revision=Number(file.slice(0,-5)),head=read(revision);
        if(!head&&retainedPrefixSchema&&checkpointRevision()>revision){
          if(!retaining)return undefined;
          retry=true;break;
        }
        if(!head||!validRevision(revision)||value.schema!==checkpointSchema||
          value.kind!==kind||value.identity!==identity||value.genesis!==genesis.recordHash||
          value.revision!==revision||value.head!==head.recordHash||!Object.hasOwn(value,"payload"))
          throw new Error("Invalid native journal checkpoint");
        if(retaining&&(value.payload?.schema!==retainedPrefixSchema||
          !isRetentionBase(head)||value.payload.snapshot!==head.recordHash))
          throw new Error("Invalid native journal retention anchor");
        syncDirectory(directory);
        return {head:cursor(head),payload:value.payload,...(retaining?{entry:head}:{})};
      }
      if(retry||retaining&&files.length&&checkpointRevision()>Number(files[0].slice(0,-5)))continue;
      return undefined;
    }
  }
  function checkpoint(head,payload){
    if(!issued.has(head))throw new Error("Invalid journal cursor");
    const value=record({schema:checkpointSchema,kind,identity,genesis:genesis.recordHash,
      revision:head.revision,head:head.recordHash,payload});
    // A stale writer may checkpoint an earlier revision. Its data is still
    // valid, but must not delete any newer checkpoint.
    const anchor=read(head.revision);
    if(anchor?.recordHash!==head.recordHash){
      if(retainedPrefixSchema&&checkpointRevision()>head.revision)
        return {revision:head.revision,created:false,retired:0,superseded:true};
      throw new Error("Checkpoint cursor mismatch");
    }
    const retaining=retainedPrefixSchema&&payload?.schema===retainedPrefixSchema;
    if(retaining&&(!isRetentionBase(anchor)||payload.snapshot!==head.recordHash))
      throw new Error("Invalid native journal retention base");
    const directory=retaining?retention:checkpoints;
    ensureDirectory(directory);
    const file=path.join(directory,fileName(head.revision));
    const created=publish(directory,file,value,kind==="runtime-state"?encodeNativeStatePages(value):undefined);
    if(!created){
      const existing=readRecord(file);
      if(!existing){
        // Concurrent retirement by a newer durable checkpoint is harmless.
        const latest=latestCheckpoint(directory,!!retaining);
        if(latest?.head.revision>head.revision)return {revision:head.revision,headHash:head.recordHash,created:false,retired:0,superseded:true};
        throw new Error("Checkpoint publication outcome uncertain");
      }
      if(existing.recordHash!==value.recordHash)throw new Error("Conflicting checkpoint at one revision");
      syncDirectory(directory);
    }
    // Keep only the newest generation when possible. Concurrent cleanup
    // can only remove strictly older generations, never the newest one.
    const names=checkpointNames(directory);
    const newest=names.at(-1);
    // A concurrently linked newest checkpoint is made durable before retirement.
    syncDirectory(directory);
    let removed=0;
    for(const name of names)if(name<newest){
      try{unlinkSync(path.join(directory,name));removed++;}
      catch(error){if(!missing(error))throw error;}
    }
    if(["program-objects","agent-memory"].includes(kind)&&directory===checkpoints&&newest){
      // Data attachments are published before the checkpoint descriptor.
      // Only a newer durable descriptor makes an earlier attachment
      // obsolete. Existing readers keep their already open inode.
      for(const name of readdirSync(directory)){
        const match=/^\.index-(\d{16})-[a-f0-9]{64}\.bin$/.exec(name);
        if(match&&match[1]<newest.slice(0,-5)){
          try{unlinkSync(path.join(directory,name));removed++;}
          catch(error){if(!missing(error)&&error.code!=="EPERM"&&error.code!=="EBUSY")throw error;}
        }
      }
    }
    if(removed)syncDirectory(directory);
    let pageSnapshot;
    if(kind==="runtime-state"){
      try{pageSnapshot=describeNativeStatePageFile(file);}
      catch(error){if(!missing(error))throw error;}
      if(pageSnapshot&&(pageSnapshot.recordHash!==value.recordHash||pageSnapshot.headHash!==head.recordHash))
        throw new Error("Native state page checkpoint identity mismatch");
    }
    return {revision:head.revision,headHash:head.recordHash,created,retired:removed,...(pageSnapshot?{pageSnapshot}:{})};
  }
  // Publication of a replacement commit precedes the checkpoint, and
  // durable checkpoint publication precedes replacing obsolete prefix
  // files. Recovery can always resume from a complete committed state.
  function retirePrefix(head){
    if(!retainedPrefixSchema||!issued.has(head)||head.revision<1)throw new Error("Invalid native journal retention cursor");
    if(checkpointRevision()<head.revision){
      const entry=read(head.revision);
      if(!entry||!isRetentionBase(entry)||entry.recordHash!==head.recordHash)
        throw new Error("Expected materialized retention commit");
      checkpoint(head,{schema:retainedPrefixSchema,snapshot:head.recordHash});
    }
    let removed=0;
    for(;;){
      const anchor=latestRetention();
      if(!anchor||anchor.head.revision<head.revision)throw new Error("Retention checkpoint was not published");
      const floor=anchor.head.revision;
      removed+=retireAt(floor);
      if(sourceReader&&floor>sourceReader.from)sourceReader=sourceProofIdentity=undefined;
      if(checkpointRevision()<=floor)return {anchor:floor,removed};
    }
  }
  function retireAt(floor){
    // Older writers could have packed a replacement snapshot together
    // with records it supersedes. Detach the retained suffix of that one
    // crossing pack before removing its old inode. This also completes a
    // partially interrupted detachment, preserving every record hash.
    let removed=0;
    const start=Math.floor((floor-1)/nativeJournalPackSize)*nativeJournalPackSize+1;
    if(start<floor){
      const packed=path.join(commits,".pack-"+String(start).padStart(16,"0")+".bin");
      // Look at the actual surviving slots, not just the optional pack
      // anchor: a crashed concurrent packer can leave a mixed packed
      // inode reachable through a slot even after the anchor is gone.
      let detached=0;
      for(let n=floor;n<start+nativeJournalPackSize;n++){
          const file=path.join(commits,fileName(n));
          if(!isNativeJournalPacked(file)||checkpointRevision()>n)continue;
          const entry=read(n);
          if(!entry){if(checkpointRevision()>n)continue;throw new Error("Missing retained native journal slot");}
          const temporary=path.join(commits,".stage-retained-"+randomUUID());
          try{
            const encoded=kind==="runtime-state"?encodeNativeStatePages(entry):objectPages?encodeNativeObjectRecord(entry):undefined;
            if(!publish(commits,temporary,entry,encoded)||readRecord(temporary,n)?.recordHash!==entry.recordHash)
              throw new Error("Native retained slot fingerprint mismatch");
            if(checkpointRevision()<=n){renameSync(temporary,file);detached++;}
          }finally{try{unlinkSync(temporary);}catch(error){if(!missing(error))throw error;}}
      }
      // All surviving names have independent durable bodies before the
      // obsolete pack anchor is removed.
      if(detached)syncDirectory(commits);
      removed+=detached;
      try{unlinkSync(packed);removed++;}catch(error){if(!missing(error))throw error;}
    }
    // Never reopen an old CAS slot. A writer that observed an earlier
    // head may still attempt link(head+1) after retirement. Replace every
    // obsolete body atomically with a hard link to one small sentinel inode.
    // The filenames remain occupied even across crashes and stale writers.
    const sentinel=path.join(commits,".retired-prefix");
    const tombstone=record({schema:retiredSchema,kind,identity});
    publish(commits,sentinel,tombstone);
    if(readRecord(sentinel)?.recordHash!==tombstone.recordHash)throw new Error("Invalid native journal retired sentinel");
    const shared=statSync(sentinel,{bigint:true});
    for(const name of readdirSync(commits)){
      const match=/^(\d{16})\.json$/.exec(name),pack=/^\.pack-(\d{16})\.bin$/.exec(name);
      if(match){
        const n=Number(match[1]);if(n===0||n>=floor)continue;
        const file=path.join(commits,name),current=statSync(file,{bigint:true});
        if(current.dev===shared.dev&&current.ino===shared.ino)continue;
        const temporary=path.join(commits,".stage-retire-"+randomUUID());
        try{linkSync(sentinel,temporary);renameSync(temporary,file);removed++;}
        finally{try{unlinkSync(temporary);}catch(error){if(!missing(error))throw error;}}
      }else if(pack&&Number(pack[1])+nativeJournalPackSize<=floor){
        try{unlinkSync(path.join(commits,name));removed++;}
        catch(error){if(!missing(error))throw error;}
      }
    }
    if(removed)syncDirectory(commits);
    if(separateRetention){
      let obsolete=0;
      for(const name of checkpointNames(checkpoints))if(Number(name.slice(0,-5))<floor){
        try{unlinkSync(path.join(checkpoints,name));obsolete++;}
        catch(error){if(!missing(error))throw error;}
      }
      if(kind==="agent-memory")for(const name of readdirSync(checkpoints)){
        const match=/^\.index-(\d{16})-[a-f0-9]{64}\.bin$/.exec(name);
        if(match&&Number(match[1])<floor){
          try{unlinkSync(path.join(checkpoints,name));obsolete++;}
          catch(error){if(!missing(error)&&error.code!=="EPERM"&&error.code!=="EBUSY")throw error;}
        }
      }
      if(obsolete)syncDirectory(checkpoints);
      removed+=obsolete;
    }
    return removed;
  }
  return Object.freeze({genesis,takeGenesisPayload,cursor,read,next,append,latestCheckpoint,checkpoint,
    ...(genesisOrigin===undefined?{}:{genesisOrigin:()=>structuredClone(genesisOrigin)}),
    ...(retainedPrefixSchema?{checkpointRevision,retirePrefix,latestRetention}:{}),
    ...(streamRetention?{appendRetainedRecords}:{}),
    ...(separateRetention?{takeRetentionAnchor(){
      const cached=openingRetention;openingRetention=undefined;
      return cached?.head.revision===checkpointRevision()?cached:latestRetention();
    }}:{}),
    openedRevision:expected-1,prefixDigest:(revision,{reuseCommitted=false,...options}={})=>
      nativeJournalPrefixDigest(commits,revision,{...options,committedSource:reuseCommitted?sourceReader:undefined}),
    installSourceProof(proof,expected){
      if(!["program-objects","agent-memory","evolution"].includes(kind))throw new Error("Unsupported journal source proof");
      const key=hashObject([proof,expected]),previous=sourceReader,previousIdentity=sourceProofIdentity;
      if(key===sourceProofIdentity)return {physical:sourceReader,rollback(){}};
      const candidate=createNativeJournalSourceReader(commits,proof,expected);
      sourceReader=candidate;sourceProofIdentity=key;
      return {physical:candidate,rollback(){
        if(sourceReader===candidate){sourceReader=previous;sourceProofIdentity=previousIdentity;}
      }};
    },
    sourceVerification:()=>sourceReader?.stats(),
    // A physical lifetime fence, not a content proof. Consumers still admit
    // canonical hashes and revision membership, and recheck after a demand.
    sourceIdentity(revision){
      if(!validRevision(revision))throw new Error("Invalid native journal revision");
      const s=statSync(path.join(commits,fileName(revision)),{bigint:true});
      if(!s.isFile())throw new Error("Invalid native journal source file");
      return [s.dev,s.ino,s.size,s.mtimeNs,s.ctimeNs].join(":");
    },
    readObjectPage(revision,ordinal,count){
      if(!["program-objects","evolution","agent-memory"].includes(kind)||!validRevision(revision)||!validRevision(ordinal)||!validRevision(count))
        throw new Error("Invalid native journal object query");
      return readNativeJournalObjectPage(path.join(commits,fileName(revision)),revision,ordinal,count,
        {authenticate:sourceAccess(revision)});
    },
    checkpointStorage(){
      let storedBytes=0,allocatedBytes=0,count=0,attachments=0;
      for(const directory of separateRetention?[checkpoints,retention]:[checkpoints]){
        const names=checkpointNames(directory),data=["program-objects","agent-memory"].includes(kind)&&directory===checkpoints?
          readdirSync(directory).filter(name=>/^\.index-\d{16}-[a-f0-9]{64}\.bin$/.test(name)):[];
        for(const name of [...names,...data]){
          let s;try{s=statSync(path.join(directory,name));}catch(error){if(missing(error))continue;throw error;}
          storedBytes+=s.size;allocatedBytes+=s.blocks*512;
          if(name.endsWith(".json"))count++;else attachments++;
        }
      }
      return {files:count,storedBytes,allocatedBytes,...(attachments?{attachments}:{})};
    },
    storage:(revision=Number.MAX_SAFE_INTEGER)=>({...nativeJournalStorage(commits,revision),
      ...(compactionError?{compactionError}:{})}),
    compact:head=>{
      if(!issued.has(head))throw new Error("Invalid journal cursor");
      const before=nativeJournalStorage(commits,head.revision);
      pageGenesis();
      const counts=compactThrough(head.revision,{from:1});
      if(counts.packed)sourceReader=sourceProofIdentity=undefined;
      return {revision:head.revision,...counts,before,after:nativeJournalStorage(commits,head.revision)};
    },sync:()=>syncDirectory(commits)});
}

// --- Merged from src/native-journal.mjs (GS-CODE-RETIRE-ROOT-MJS-MASS-CLUSTER-R13) ---
// Seekable physical representation of runtime snapshots in the existing
// native journal. The logical record and state fingerprints do not change.
// Each page is independently compressed and verified; a directory identity
// returned by verified checkpoint publication binds selective cold reads.

export const nativeStatePageSize=1024;
export const nativeStatePageMagic=Buffer.from("GSJSTA01");
const headerSize=48,_r13g1_hash=/^[a-f0-9]{64}$/,decimal=/^(0|-?[1-9][0-9]*)$/;
const natural=n=>Number.isSafeInteger(n)&&n>=0;
const object=x=>x!==null&&typeof x==="object"&&!Array.isArray(x);
const fail=m=>{throw new Error("Native state page "+m);};
function exact(fd,size,offset){
  if(!natural(size)||!natural(offset)||offset>fstatSync(fd).size-size)fail("invalid read bounds");
  const b=Buffer.allocUnsafe(size);
  for(let done=0;done<size;){
    const n=readSync(fd,b,done,size-done,offset+done);
    if(!n)fail("truncated");done+=n;
  }
  return b;
}
function validRecord(entry){
  return entry?.kind==="runtime-state"&&_r13g1_hash.test(entry.identity)&&_r13g1_hash.test(entry.recordHash)&&natural(entry.revision)&&
    object(entry.payload)&&entry.payload.modelHash===entry.identity&&natural(entry.payload.revision)&&
    _r13g1_hash.test(entry.payload.stateHash)&&object(entry.payload.state);
}
export function encodeNativeStatePages(entry){
  if(!validRecord(entry))return undefined;
  const state=[],fields=[],chunks=[];let rawBytes=0,offset=0;
  for(const [name,value] of Object.entries(entry.payload.state)){
    if(!Array.isArray(value)||value.length<nativeStatePageSize||value.some(v=>typeof v!=="string"||!decimal.test(v))){state.push([name,value]);continue;}
    const pages=[];let previous,ascending=true,descending=true;
    for(let start=0;start<value.length;start+=nativeStatePageSize){
      const items=value.slice(start,start+nativeStatePageSize);
      for(const item of items){
        if(typeof item!=="string"||!decimal.test(item))fail("invalid integer encoding");
        if(ascending||descending){
          const n=BigInt(item);
          if(previous!==undefined){if(n<=previous)ascending=false;if(n>=previous)descending=false;}
          previous=n;
        }
      }
      const raw=Buffer.from(JSON.stringify(items)),stored=deflateSync(raw);
      pages.push({offset,stored:stored.length,raw:raw.length,hash:digest(raw),first:items[0],last:items.at(-1)});
      chunks.push(stored);offset+=stored.length;rawBytes+=raw.length;
    }
    if(!ascending&&!descending)for(const p of pages){delete p.first;delete p.last;}
    fields.push({name,length:value.length,pages,...(ascending?{order:"ascending"}:descending?{order:"descending"}:{})});
  }
  if(!fields.length)return undefined;
  // An entry is already bound to its exact logical fingerprint by the
  // generic journal. Its physical directory also has a separate digest.
  const record={...entry,payload:{...entry.payload,state:Object.fromEntries(state)}};
  const directory=Buffer.from(JSON.stringify({record,fields}));
  if(headerSize+directory.length+offset>=rawBytes+Buffer.byteLength(JSON.stringify(record)))return undefined;
  const h=Buffer.alloc(headerSize);nativeStatePageMagic.copy(h);
  h.writeBigUInt64LE(BigInt(directory.length),8);
  Buffer.from(digest(directory),"hex").copy(h,16);
  return Buffer.concat([h,directory,...chunks],headerSize+directory.length+offset);
}
function layout(fd){
  const size=fstatSync(fd).size;
  const h=exact(fd,headerSize,0);
  if(!h.subarray(0,8).equals(nativeStatePageMagic))fail("invalid magic");
  const n=h.readBigUInt64LE(8);
  if(n===0n||n>BigInt(size-headerSize))fail("invalid directory size");
  const directory=exact(fd,Number(n),headerSize),directoryHash=digest(directory);
  if(directoryHash!==h.subarray(16).toString("hex"))fail("directory checksum mismatch");
  const data=JSON.parse(directory.toString("utf8"));
  if(!object(data)||!validRecord(data.record)||!Array.isArray(data.fields)||!data.fields.length)fail("invalid directory");
  const fields=new Map(),dataOffset=headerSize+directory.length;let end=0;
  for(const field of data.fields){
    if(!object(field)||typeof field.name!=="string"||fields.has(field.name)||Object.hasOwn(data.record.payload.state,field.name)||
      !natural(field.length)||field.length<nativeStatePageSize||field.length>4294967295||
      field.order!==undefined&&!["ascending","descending"].includes(field.order)||
      !Array.isArray(field.pages)||field.pages.length!==Math.ceil(field.length/nativeStatePageSize))fail("invalid field directory");
    let previous,bounded=Object.hasOwn(field.pages[0]??{},"first");
    for(const page of field.pages){
      if(!object(page)||page.offset!==end||!natural(page.stored)||!page.stored||!natural(page.raw)||!page.raw||
        !_r13g1_hash.test(page.hash)||page.stored>size-dataOffset-end)fail("invalid page directory");
      if(Object.hasOwn(page,"first")!==bounded||Object.hasOwn(page,"last")!==bounded||
        bounded&&(!field.order||typeof page.first!=="string"||!decimal.test(page.first)||typeof page.last!=="string"||!decimal.test(page.last)))
        fail("invalid page bounds");
      if(bounded){
        const first=BigInt(page.first),last=BigInt(page.last),asc=field.order==="ascending";
        if((asc?first>last:first<last)||previous!==undefined&&(asc?previous>=first:previous<=first))
          fail("invalid ordered page bounds");
        previous=last;
      }
      end+=page.stored;
    }
    fields.set(field.name,field);
  }
  if(end!==size-dataOffset)fail("trailing or missing page data");
  return {record:data.record,fields,directoryHash,dataOffset,size};
}
function readPage(fd,record,field,ordinal,metrics){
  const page=field.pages[ordinal],bytes=exact(fd,page.stored,record.dataOffset+page.offset);
  let raw;
  try{raw=inflateSync(bytes,{maxOutputLength:page.raw});}
  catch(error){throw new Error("Native state page decompression failed",{cause:error});}
  if(raw.length!==page.raw||digest(raw)!==page.hash)fail("page checksum mismatch");
  const values=JSON.parse(raw.toString("utf8"));
  if(!Array.isArray(values)||values.length!==Math.min(nativeStatePageSize,field.length-ordinal*nativeStatePageSize)||
    values.some(v=>typeof v!=="string"||!decimal.test(v)))fail("invalid page values");
  if(Object.hasOwn(page,"first")&&(values[0]!==page.first||values.at(-1)!==page.last))fail("page bounds mismatch");
  if(metrics){metrics.pages++;metrics.readBytes+=page.stored;metrics.decodedCells+=values.length;}
  return values;
}
export function readNativeStatePageRecord(fd,revision){
  const record=layout(fd);
  if(revision!==undefined&&record.record.revision!==revision)fail("revision mismatch");
  const fields=Object.entries(record.record.payload.state);
  for(const field of record.fields.values()){
    const values=new Array(field.length);let write=0,previous;
    for(let i=0;i<field.pages.length;i++)for(const value of readPage(fd,record,field,i)){
      if(field.order){
        const n=BigInt(value);
        if(previous!==undefined&&(field.order==="ascending"?n<=previous:n>=previous))fail("invalid ordered membership evidence");
        previous=n;
      }
      values[write++]=value;
    }
    fields.push([field.name,values]);
  }
  return {...record.record,payload:{...record.record.payload,state:Object.fromEntries(fields)}};
}
function descriptor(r){
  const {record}=r;
  return {schema:"gs-code/native-state-page-snapshot-v1",journalRevision:record.revision,
    revision:record.payload.revision,modelHash:record.identity,stateHash:record.payload.stateHash,
    recordHash:record.recordHash,directoryHash:r.directoryHash,
    ...(record.head?{headHash:record.head}:{}),
    fields:[...r.fields.values()].map(f=>({name:f.name,length:f.length,...(f.order?{order:f.order}:{})})),storedBytes:r.size};
}
export function describeNativeStatePageFile(file){
  const fd=openSync(file,"r");
  try{
    if(fstatSync(fd).size<8||!exact(fd,8,0).equals(nativeStatePageMagic))return undefined;
    return descriptor(layout(fd));
  }finally{closeSync(fd);}
}
// Callers pass the descriptor from a verified checkpoint publication.
// All reads use the same opened generation, including after its directory
// link is retired. The issued directory identity authenticates touched
// pages; a selective read does not rehash the entire logical state.
export function openNativeStatePageSnapshot(file,expected,{cachePages=8,cacheBytes=2*1024*1024}={}){
  if(!object(expected)||expected.schema!=="gs-code/native-state-page-snapshot-v1"||
    !natural(cachePages)||!natural(cacheBytes))fail("invalid snapshot request");
  const fd=openSync(file,"r");
  try{
    const r=layout(fd),actual=descriptor(r);
    for(const key of ["journalRevision","revision","modelHash","stateHash","recordHash","directoryHash","headHash"])
      if(actual[key]!==expected[key])fail("snapshot identity mismatch");
    const metrics={pages:0,readBytes:r.dataOffset,decodedCells:0,cacheHits:0},
      cache=new Map(),roots=new Map(),orders=new WeakMap(),locators=new WeakMap();let retainedBytes=0,closed=false;
    const assertOpen=()=>{if(closed)fail("snapshot reader closed");};
    function page(field,ordinal){
      assertOpen();
      const key=field.name+":"+ordinal;
      let entry=cache.get(key);
      if(entry){
        metrics.cacheHits++;cache.delete(key);cache.set(key,entry);return entry.values;
      }
      const values=readPage(fd,r,field,ordinal,metrics);
      // Conservative accounting of the encoded/decoded text and numeric
      // payload; this is a cache policy, not an allocator measurement.
      const bytes=field.pages[ordinal].raw*4+values.length*32;
      if(cachePages&&bytes<=cacheBytes){
        while(cache.size&&(cache.size>=cachePages||retainedBytes+bytes>cacheBytes)){
          const [first,old]=cache.entries().next().value;cache.delete(first);retainedBytes-=old.bytes;
        }
        entry={values,bytes};cache.set(key,entry);retainedBytes+=bytes;
      }
      return values;
    }
    function sequence(field){
      const value=r.fields.get(field);
      if(!value)fail("unknown paged sequence "+field);
      return value;
    }
    function range(field,start,count){
      assertOpen();const f=sequence(field);
      if(!natural(start)||!natural(count)||start>f.length||count>f.length-start)fail("range exceeds sequence");
      const values=[];
      for(let i=Math.floor(start/nativeStatePageSize);count&&i<=Math.floor((start+count-1)/nativeStatePageSize);i++){
        const items=page(f,i),base=i*nativeStatePageSize;
        for(let j=Math.max(0,start-base);j<Math.min(items.length,start+count-base);j++)values.push(items[j]);
      }
      return values;
    }
    function locator(f){
      const asc=f.order==="ascending";
      return key=>{
        assertOpen();
        const target=BigInt(key);
        let lo=0,hi=f.pages.length;
        while(lo<hi){
          const mid=Math.floor((lo+hi)/2),end=BigInt(f.pages[mid].last);
          if(asc?end<target:end>target)lo=mid+1;else hi=mid;
        }
        if(lo===f.pages.length)return undefined;
        const p=f.pages[lo],first=BigInt(p.first),last=BigInt(p.last),base=lo*nativeStatePageSize;
        if(asc?target<first:target>first)return undefined;
        if(target===first)return base;
        if(target===last)return Math.min(f.length,base+nativeStatePageSize)-1;
        const values=page(f,lo);let a=0,b=values.length;
        while(a<b){
          const mid=Math.floor((a+b)/2),v=BigInt(values[mid]);
          if(asc?v<target:v>target)a=mid+1;else b=mid;
        }
        return a<values.length&&values[a]===key?base+a:undefined;
      };
    }
    return Object.freeze({
      identity:Object.freeze({...actual,fields:Object.freeze(actual.fields.map(Object.freeze))}),
      fieldNames:()=>[...Object.keys(r.record.payload.state),...r.fields.keys()],
      hasPagedField:field=>r.fields.has(field),
      inlineValue(field){assertOpen();if(!Object.hasOwn(r.record.payload.state,field))fail("unknown inline field "+field);return structuredClone(r.record.payload.state[field]);},
      sequence(field){
        assertOpen();
        if(!roots.has(field)){
          const f=sequence(field);
          const root=lazyNativeSequence(f.length,(start,count)=>range(field,start,count).map(BigInt));
          roots.set(field,root);
          if(f.order){
            orders.set(root,f.order);
            if(Object.hasOwn(f.pages[0],"first"))locators.set(root,locator(f));
          }
        }
        return roots.get(field);
      },
      range,orderOf:value=>orders.get(value),keyLocator:value=>locators.get(value),
      metrics:()=>({...metrics,cachedPages:cache.size,cacheBytes:retainedBytes}),
      close(){if(!closed){closed=true;cache.clear();roots.clear();retainedBytes=0;closeSync(fd);}}
    });
  }catch(error){closeSync(fd);throw error;}
}
export function readNativeStatePageRange(file,expected,field,start,count){
  const reader=openNativeStatePageSnapshot(file,expected);
  try{
    const values=reader.range(field,start,count),length=reader.identity.fields.find(f=>f.name===field).length;
    const {pages,readBytes,decodedCells}=reader.metrics();
    return {revision:reader.identity.revision,stateHash:reader.identity.stateHash,field,length,start,values,metrics:{pages,readBytes,decodedCells}};
  }finally{reader.close();}
}

// --- Merged from src/native-journal.mjs (GS-CODE-RETIRE-ROOT-MJS-MASS-CLUSTER-R13) ---
// Seekable physical representation of a large semantic journal record.
// The logical record, ordered object array and recordHash are unchanged.
// Fixed-size ordinal pages use independent zlib streams; ordinary replay
// still reconstructs and verifies the complete logical record.

export const nativeObjectPageSize=64;
export const nativeObjectRecordMagic=Buffer.from("GSJOBJ01");
// Present only on records independently verified by the streaming reader.
// This is transport metadata, never part of a logical journal identity.
export const nativeObjectRecordStream=Symbol("nativeObjectRecordStream");
const _r13g2_headerSize=32,indexSize=24,minObjects=nativeObjectPageSize*2;
const objectField=kind=>kind==="program-objects"?"objects":["evolution","agent-memory"].includes(kind)?"records":undefined;
const _r13g2_natural=n=>Number.isSafeInteger(n)&&n>=0;
const _r13g2_fail=message=>{throw new Error("Native object page "+message);};
function _r13g2_exact(fd,size,offset){
  const result=Buffer.allocUnsafe(size);
  let done=0;
  while(done<size){
    const n=readSync(fd,result,done,size-done,offset+done);
    if(!n)_r13g2_fail("truncated");
    done+=n;
  }
  return result;
}
function integer(buffer,offset){
  const value=buffer.readBigUInt64LE(offset);
  if(value>BigInt(Number.MAX_SAFE_INTEGER))_r13g2_fail("invalid integer");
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
    objects.length>0xffffffff||!_r13g2_natural(entry.revision))return undefined;
  const {[field]:discarded,...payload}=entry.payload;
  const metadata=Buffer.from(JSON.stringify({...entry,payload}),"utf8");
  const pages=Math.ceil(objects.length/nativeObjectPageSize);
  const header=Buffer.alloc(_r13g2_headerSize+pages*indexSize);
  nativeObjectRecordMagic.copy(header);put(header,8,entry.revision);
  header.writeUInt32LE(objects.length,16);header.writeUInt32LE(nativeObjectPageSize,20);
  put(header,24,metadata.length);
  const chunks=[header,metadata];let offset=header.length+metadata.length,rawTotal=metadata.length;
  for(let page=0;page<pages;page++){
    const start=page*nativeObjectPageSize,raw=Buffer.from(JSON.stringify(objects.slice(start,start+nativeObjectPageSize)),"utf8");
    const compressed=deflateSync(raw),row=_r13g2_headerSize+page*indexSize;
    put(header,row,offset);put(header,row+8,compressed.length);put(header,row+16,raw.length);
    chunks.push(compressed);offset+=compressed.length;rawTotal+=raw.length;
  }
  // Very unusual, incompressible records keep their ordinary representation.
  if(offset>=rawTotal)return undefined;
  return Buffer.concat(chunks,offset);
}
function _r13g2_layout(fd,base,length,revision,expectedCount,pageSize=nativeObjectPageSize,read=(size,offset)=>_r13g2_exact(fd,size,offset)){
  if(!_r13g2_natural(base)||!_r13g2_natural(length)||length<_r13g2_headerSize||base>fstatSync(fd).size-length)
    _r13g2_fail("invalid record bounds");
  const header=read(_r13g2_headerSize,base),count=header.readUInt32LE(16),size=header.readUInt32LE(20);
  if(!header.subarray(0,8).equals(nativeObjectRecordMagic)||integer(header,8)!==revision||
    count<1||!_r13g2_natural(pageSize)||pageSize<1||pageSize>nativeObjectPageSize||
    size!==pageSize||expectedCount!==undefined&&count!==expectedCount)
    _r13g2_fail("invalid record header");
  const pages=Math.ceil(count/size),metadataLength=integer(header,24),metadataOffset=_r13g2_headerSize+pages*indexSize;
  if(!metadataLength||metadataOffset>length-metadataLength)_r13g2_fail("invalid metadata bounds");
  return {base,length,count,pages,pageSize:size,metadataOffset,metadataLength,dataOffset:metadataOffset+metadataLength};
}
function indexRow(record,row,at=0){
  const offset=integer(row,at),length=integer(row,at+8),rawLength=integer(row,at+16);
  if(!length||!rawLength||offset<record.dataOffset||offset>record.length-length)_r13g2_fail("invalid page bounds");
  return {offset,length,rawLength};
}
function decodePage(record,page,row,encoded){
  let raw;
  try{raw=inflateSync(encoded,{maxOutputLength:row.rawLength});}
  catch(error){throw new Error("Native object page decompression failed",{cause:error});}
  if(raw.length!==row.rawLength)_r13g2_fail("length mismatch");
  const objects=JSON.parse(raw.toString("utf8")),size=record.pageSize??nativeObjectPageSize,start=page*size;
  if(!Array.isArray(objects)||objects.length!==Math.min(size,record.count-start))
    _r13g2_fail("invalid object count");
  return {start,objects,storedBytes:row.length+_r13g2_headerSize+indexSize,rawBytes:row.rawLength};
}
function writeExact(fd,bytes,offset){
  let done=0;
  while(done<bytes.length){
    const n=writeSync(fd,bytes,done,bytes.length-done,offset+done);
    if(!n)_r13g2_fail("incomplete write");
    done+=n;
  }
}
function streamedHash(entry,field,count,values){
  const {recordHash,...metadata}=entry,array=[];
  if(!field||!metadata.payload||Object.hasOwn(metadata.payload,field))_r13g2_fail("invalid streamed metadata");
  const body={...metadata,payload:{...metadata.payload,[field]:array}},digest=createHash("sha256");
  for(const chunk of jsonChunks(body,{arraySource:{array,length:count,values}}))digest.update(chunk);
  return digest.digest("hex");
}
// Write the existing GSJOBJ01 representation directly. The source can
// resolve earlier ordinals while interning new fragments; the staging file
// itself is that backing store. At most the current and one prior page
// are materialized here, regardless of the retained record count.
export function writeNativeObjectRecordStream(fd,body,count,produce,{base=0,pageSize=nativeObjectPageSize,authenticate=false}={}){
  if(!_r13g2_natural(base)||fstatSync(fd).size!==base)_r13g2_fail("invalid streamed section base");
  if(!_r13g2_natural(pageSize)||pageSize<1||pageSize>nativeObjectPageSize)_r13g2_fail("invalid streamed page size");
  const write=(bytes,offset)=>writeExact(fd,bytes,base+offset);
  const field=objectField(body?.kind);
  if(!field||!body.payload||Object.hasOwn(body.payload,field)||!_r13g2_natural(count)||!count||
    count>0xffffffff||!_r13g2_natural(body.revision)||typeof produce!=="function")_r13g2_fail("invalid streamed publication");
  const entry={...body,recordHash:"0".repeat(64)},placeholder=Buffer.from(JSON.stringify(entry),"utf8"),
    pages=Math.ceil(count/pageSize),metadataOffset=_r13g2_headerSize+pages*indexSize,
    header=Buffer.alloc(_r13g2_headerSize),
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
    if(!_r13g2_natural(pageIndex))_r13g2_fail("invalid streamed page start");
    put(row,0,offset);put(row,8,compressed.length);put(row,16,raw.length);
    write(compressed,offset);write(row,_r13g2_headerSize+pageIndex*indexSize);
    if(proofIndex){
      row.copy(proofIndex,pageIndex*indexSize);
      createHash("sha256").update(compressed).digest().copy(proofDigests,pageIndex*32);
    }
    offset+=compressed.length;priorPage=page;priorStart=ordinal;page=[];
  }
  function read(sequence){
    if(!_r13g2_natural(sequence)||sequence<1||sequence>written)_r13g2_fail("invalid staged record ordinal");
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
      if(written>=count)_r13g2_fail("too many streamed records");
      page.push(value);written++;
      peakPageRecords=Math.max(peakPageRecords,page.length+(priorPage?.length??0));
      if(page.length===pageSize)flush();
      yield value;
    }
    if(written!==count)_r13g2_fail("incomplete streamed records");
    if(page.length)flush();
  }
  entry.recordHash=streamedHash(entry,field,count,values());
  const metadata=Buffer.from(JSON.stringify(entry),"utf8");
  if(metadata.length!==placeholder.length)_r13g2_fail("streamed metadata size mismatch");
  write(metadata,metadataOffset);
  if(written!==count||fstatSync(fd).size!==base+offset)_r13g2_fail("incomplete streamed record");
  return {entry,metrics:{records:count,pages,storedBytes:offset,stageReads,peakPageRecords},
    ...(proofIndex?{proof:{headerHash:createHash("sha256").update(header).update(proofIndex).update(metadata).digest("hex"),
      pageDigests:proofDigests}}:{})};
}
function physicalPageDirectory(record,index,digests){
  if(!Buffer.isBuffer(index)||index.length!==record.pages*indexSize||
    !Buffer.isBuffer(digests)||digests.length!==record.pages*32)_r13g2_fail("invalid verified page directory");
  return Object.freeze({length:record.pages,allocatedBytes:index.length+digests.length,
    row(page){
      if(!_r13g2_natural(page)||page>=record.pages)return undefined;
      return indexRow(record,index,page*indexSize);
    },
    digestAt(page){
      if(!_r13g2_natural(page)||page>=record.pages)return undefined;
      return digests.toString("hex",page*32,page*32+32);
    },
    matches(page,bytes){
      return _r13g2_natural(page)&&page<record.pages&&createHash("sha256").update(bytes).digest()
        .equals(digests.subarray(page*32,page*32+32));
    }});
}
// The caller supplies a commitment authenticated by its enclosing immutable
// generation. The directory proves physical bytes, not a new logical hash.
// Its publisher must have checked the complete original logical record.
export function openNativeObjectPageDirectory(fd,base,length,revision,{count,pageSize=nativeObjectPageSize,
  headerHash,recordHash,retainedSchema,pageDigests}){
  const initial=fstatSync(fd,{bigint:true}),record=_r13g2_layout(fd,base,length,revision,count,pageSize),
    prefix=_r13g2_exact(fd,record.dataOffset,base);
  if(createHash("sha256").update(prefix).digest("hex")!==headerHash)_r13g2_fail("verified page header fingerprint mismatch");
  const metadata=JSON.parse(prefix.toString("utf8",record.metadataOffset,record.dataOffset)),
    field=objectField(metadata?.kind);
  if(!field||metadata.revision!==revision||metadata.recordHash!==recordHash||
    metadata.payload?.schema!==retainedSchema||Object.hasOwn(metadata.payload,field))
    _r13g2_fail("invalid verified page record metadata");
  // Keep only the packed routing entries, not the full metadata prefix.
  const index=Buffer.from(prefix.subarray(_r13g2_headerSize,record.metadataOffset));
  let end=record.dataOffset;
  for(let page=0;page<record.pages;page++){
    const row=indexRow(record,index,page*indexSize);
    if(row.offset!==end)_r13g2_fail("noncontiguous verified page layout");
    end+=row.length;
  }
  if(end!==length)_r13g2_fail("trailing verified page bytes");
  const final=fstatSync(fd,{bigint:true});
  if(initial.dev!==final.dev||initial.ino!==final.ino||initial.size!==final.size||
    initial.mtimeNs!==final.mtimeNs||initial.ctimeNs!==final.ctimeNs)_r13g2_fail("verified page file changed during opening");
  return Object.freeze({count:record.count,pageSize,
    physicalPages:physicalPageDirectory(record,index,pageDigests),openingBytes:record.dataOffset});
}
// Decode and verify the logical hash incrementally, retaining only
// per-page fingerprints for the consumer's later authenticated reads.
export function readNativeObjectRecordStream(fd,base,length,revision,retainedSchema,
  {observePage,physicalPages=false,pageSize=nativeObjectPageSize,read=(size,offset)=>_r13g2_exact(fd,size,offset)}={}){
  const initial=fstatSync(fd,{bigint:true}),record=_r13g2_layout(fd,base,length,revision,undefined,pageSize,read),
    metadata=JSON.parse(read(record.metadataLength,base+record.metadataOffset).toString("utf8"));
  if(metadata.payload?.schema!==retainedSchema||metadata.kind!=="agent-memory")return undefined;
  const field=objectField(metadata.kind);
  if(metadata.revision!==revision||Object.hasOwn(metadata.payload,field)||
    typeof metadata.recordHash!=="string"||!/^[a-f0-9]{64}$/.test(metadata.recordHash))
    _r13g2_fail("invalid streamed record metadata");
  const pageHashes=[],physical=physicalPages?Buffer.allocUnsafe(record.pages*indexSize):undefined,
    digests=physicalPages?Buffer.allocUnsafe(record.pages*32):undefined;
  function* values(){
    let offset=record.dataOffset;
    for(let i=0;i<record.pages;i++){
      const row=indexRow(record,read(indexSize,base+_r13g2_headerSize+i*indexSize));
      if(row.offset!==offset)_r13g2_fail("noncontiguous page layout");
      const encoded=read(row.length,base+row.offset),{objects}=decodePage(record,i,row,encoded);
      if(physical){
        const at=i*indexSize;put(physical,at,row.offset);put(physical,at+8,row.length);put(physical,at+16,row.rawLength);
        createHash("sha256").update(encoded).digest().copy(digests,i*32);
      }else pageHashes.push(hashObject(objects));
      observePage?.(objects,i*pageSize);
      for(const value of objects)yield value;
      offset+=row.length;
    }
    if(offset!==length)_r13g2_fail("trailing record bytes");
  }
  if(streamedHash(metadata,field,record.count,values())!==metadata.recordHash)_r13g2_fail("streamed record fingerprint mismatch");
  const final=fstatSync(fd,{bigint:true});
  if(initial.dev!==final.dev||initial.ino!==final.ino||initial.size!==final.size||
    initial.mtimeNs!==final.mtimeNs)_r13g2_fail("streamed file changed during verification");
  Object.defineProperty(metadata,nativeObjectRecordStream,{value:Object.freeze({count:record.count,pageSize,pageHashes:Object.freeze(pageHashes),
    ...(physical?{physicalPages:physicalPageDirectory(record,physical,digests)}:{}),
    fileIdentity:Object.freeze({dev:final.dev,ino:final.ino,size:final.size,mtimeNs:final.mtimeNs,ctimeNs:final.ctimeNs})})});
  return metadata;
}

// A fully verified stream establishes the exact encoded bytes of each
// page as well as its logical content. Demand can check those bytes
// before decoding, rather than repeatedly canonicalizing all page rows.
export function readVerifiedNativeObjectPage(fd,base,verified,ordinal){
  if(!_r13g2_natural(ordinal)||ordinal>=verified?.count||!_r13g2_natural(base))_r13g2_fail("invalid verified object ordinal");
  const pageSize=verified.pageSize??nativeObjectPageSize,page=Math.floor(ordinal/pageSize),directory=verified.physicalPages,
    row=directory?.row(page);
  if(!row)_r13g2_fail("missing verified page");
  const encoded=_r13g2_exact(fd,row.length,base+row.offset);
  if(!directory.matches(page,encoded))_r13g2_fail("verified page changed after verification");
  return decodePage({count:verified.count,pageSize},page,row,encoded);
}
export function readNativeObjectPage(fd,base,length,revision,ordinal,expectedCount,
  {pageSize=nativeObjectPageSize,read=(size,offset)=>_r13g2_exact(fd,size,offset)}={}){
  const record=_r13g2_layout(fd,base,length,revision,expectedCount,pageSize,read);
  if(!_r13g2_natural(ordinal)||ordinal>=record.count)_r13g2_fail("invalid object ordinal");
  const page=Math.floor(ordinal/pageSize);
  const row=indexRow(record,read(indexSize,base+_r13g2_headerSize+page*indexSize));
  return decodePage(record,page,row,read(row.length,base+row.offset));
}
export function readNativeObjectRecord(fd,base,length,revision,{read=(size,offset)=>_r13g2_exact(fd,size,offset)}={}){
  const record=_r13g2_layout(fd,base,length,revision,undefined,nativeObjectPageSize,read);
  // Whole-record replay uses a single contiguous read, then decodes its
  // independently compressed pages in order. Selective reads never do so.
  const body=read(length-_r13g2_headerSize,base+_r13g2_headerSize);
  const metadata=JSON.parse(body.toString("utf8",record.metadataOffset-_r13g2_headerSize,record.dataOffset-_r13g2_headerSize));
  const field=objectField(metadata?.kind);
  if(!field||metadata.revision!==revision||
    !metadata.payload||Object.hasOwn(metadata.payload,field))_r13g2_fail("invalid record metadata");
  const objects=[];let offset=record.dataOffset;
  for(let page=0;page<record.pages;page++){
    const row=indexRow(record,body,page*indexSize);
    if(row.offset!==offset)_r13g2_fail("noncontiguous page layout");
    objects.push(...decodePage(record,page,row,body.subarray(row.offset-_r13g2_headerSize,row.offset-_r13g2_headerSize+row.length)).objects);
    offset+=row.length;
  }
  if(offset!==length)_r13g2_fail("trailing record bytes");
  return {...metadata,payload:{...metadata.payload,[field]:objects}};
}

// --- Merged from src/native-journal.mjs (GS-CODE-RETIRE-ROOT-MJS-MASS-CLUSTER-R13) ---
// Lossless physical packing of sealed native journal ranges. Every revision
// name remains present: the no-replace link used by append is still the CAS
// boundary. A shared inode replaces the physical representation, not history.

export const nativeJournalPackSize=32;
const magic=Buffer.from("GSJPACK1"),pagedMagic=Buffer.from("GSJPACK2"),_r13g3_headerSize=24,_r13g3_indexSize=24;
const _r13g3_fileName=n=>String(n).padStart(16,"0")+".json";
const packName=n=>".pack-"+String(n).padStart(16,"0")+".bin";
const _r13g3_missing=e=>e?.code==="ENOENT";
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
  const h=read(_r13g3_headerSize+nativeJournalPackSize*_r13g3_indexSize,0),start=readNumber(h,8),count=h.readUInt32LE(16);
  const paged=h.subarray(0,8).equals(pagedMagic);
  if(!(paged||h.subarray(0,8).equals(magic))||count!==nativeJournalPackSize||
    start<1||(start-1)%count!==0||h.readUInt32LE(20)!==0||
    !Number.isSafeInteger(revision)||revision<start||revision-start>=count)
    throw new Error("Invalid native journal pack range");
  const row=_r13g3_headerSize+(revision-start)*_r13g3_indexSize;
  const offset=readNumber(h,row),length=readNumber(h,row+8),rawLength=readNumber(h,row+16);
  if(offset<_r13g3_headerSize+count*_r13g3_indexSize||length===0||rawLength===0&&!paged||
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
  catch(error){if(_r13g3_missing(error))return false;throw error;}
  try{
    const prefix=Buffer.alloc(magic.length);
    return readSync(fd,prefix,0,prefix.length,0)===prefix.length&&(prefix.equals(magic)||prefix.equals(pagedMagic));
  }finally{closeSync(fd);}
}
export function readNativeJournalRecord(file,revision,{streamRetentionSchema,authenticate}={}){
  let fd;
  try{fd=openSync(file,"r");}
  catch(error){if(_r13g3_missing(error))return undefined;throw error;}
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
  const file=path.join(directory,_r13g3_fileName(0)),fd=openSync(file,"r");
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
    try{unlinkSync(temporary);}catch(error){if(!_r13g3_missing(error))throw error;}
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
    const fd=openSync(path.join(directory,_r13g3_fileName(n)),"r");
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
      const current=statSync(path.join(directory,_r13g3_fileName(n)),{bigint:true});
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
  }finally{try{unlinkSync(temporary);}catch(error){if(!_r13g3_missing(error))throw error;}}
}
// read(revision) validates the original journal record and readStage validates
// the exact encoded bytes. No trusted mutable manifest or secondary index.
export function compactNativeJournalRange(directory,start,{read,readStage,syncDirectory,objectPages=false,retainedPrefixSchema,obsolete=()=>false}){
  const count=nativeJournalPackSize;
  if(!Number.isSafeInteger(start)||start<1||(start-1)%count!==0||!Number.isSafeInteger(start+count-1))
    throw new Error("Invalid native journal pack start");
  const skipped={status:"not-beneficial",start,count};
  if(obsolete())return skipped;
  const files=Array.from({length:count},(_,i)=>path.join(directory,_r13g3_fileName(start+i)));
  const anchor=path.join(directory,packName(start));
  let existing;
  try{existing=statSync(anchor);}catch(error){if(!_r13g3_missing(error))throw error;}
  const before=storageOf(existing?[...files,anchor]:files);
  if(before.physicalFiles===1)return {status:"already-packed",start,count};
  const temporary=path.join(directory,".stage-pack-"+randomUUID());
  const header=Buffer.alloc(_r13g3_headerSize+count*_r13g3_indexSize),hashes=[];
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
        const encoded=paged??deflateRawSync(raw),row=_r13g3_headerSize+i*_r13g3_indexSize;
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
    try{unlinkSync(temporary);}catch(error){if(!_r13g3_missing(error))throw error;}
  }
}

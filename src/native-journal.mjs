// Native immutable revision journal. Uses only the local filesystem ABI:
// write+fsync a private file, atomic no-replace hard link, fsync directory.
// The link is the compare-and-swap point. No external lock service, database,
// wall-clock lease or mutable head pointer participates in publication.
import {mkdirSync,openSync,closeSync,fsyncSync,writeFileSync,linkSync,unlinkSync,renameSync,readdirSync,statSync} from "node:fs";
import {randomUUID} from "node:crypto";
import path from "node:path";
import {canonical,hashObject} from "./snapshot.mjs";
import {readNativeJournalRecord,nativeJournalPackSize,nativeJournalStorage,compactNativeJournalRange,nativeJournalPrefixDigest,
  readNativeJournalObjectPage,pageNativeJournalGenesis,isNativeJournalPacked,createNativeJournalSourceReader} from "./native-journal-pack.mjs";
import {encodeNativeObjectRecord,writeNativeObjectRecordStream,nativeObjectRecordStream} from "./native-journal-object-pages.mjs";
import {encodeNativeStatePages,describeNativeStatePageFile} from "./native-state-pages.mjs";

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

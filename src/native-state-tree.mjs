// Versioned, opt-in native runtime state. The journal commits small
// canonical root directories; sequence data is content addressed in
// immutable blocks. There is no mutable pointer or second business log.
import {statSync} from "node:fs";
import path from "node:path";
import {compileNativeState,establishNativeState,establishNativeTypedState,prepareNativeTypedStateRequest,nativeStateExecutionInfo,NativeStateConflictError} from "./native-state.mjs";
import {encodeNativeValue} from "./native-values.mjs";
import {nativeArguments} from "./native-language.mjs";
import {hashObject} from "./snapshot.mjs";
import {openNativeJournal,NativeJournalConflict} from "./native-journal.mjs";
import {openNativeStateBlocks,nativeStateTreeIdentity,nativeStateAnchoredIdentity,validNativeStateValueRef,nativeStateContainsCollection} from "./native-state-blocks.mjs";
import {acquireNativeStateIntent} from "./native-state-intent.mjs";
import {createStorageOwnership} from "./native-storage-lifetime.mjs";
import {maintainNativeStateBlockFiles,nativeStateBlockStorage} from "./native-state-block-pack.mjs";
import {nativeFunctions as geometry} from "./generated/native-state-directory.mjs";

const kind="runtime-state-tree",retentionSchema="gs-code/native-state-tree-retention-v1";
const valid=n=>Number.isSafeInteger(n)&&n>=0;
const object=x=>x!==null&&typeof x==="object"&&!Array.isArray(x);
const hash=/^[a-f0-9]{64}$/;
const exact=(x,keys)=>object(x)&&Object.keys(x).length===keys.length&&keys.every(k=>Object.hasOwn(x,k));
const fail=m=>{throw new Error("GS tree state: "+m);};
const exists=file=>{try{return statSync(file);}catch(error){if(error.code==="ENOENT")return;throw error;}};
const stale=revision=>new NativeStateConflictError("Stale native runtime revision; current="+revision);
const wire=value=>Object.fromEntries(Object.entries(value).map(([name,v])=>[name,encodeNativeValue(v)]));
export function encodeNativeTreeReceipt(result){
  const {before,after,proposed,state,changed,failedTransition,...rest}=result;
  return {...rest,...(before?{before:wire(before)}:{}),...(after?{after:wire(after)}:{}),
    ...(proposed?{proposed:wire(proposed)}:{}),...(state?{state:wire(state)}:{}),
    ...(changed?{changed:changed.map(c=>({field:c.field,before:encodeNativeValue(c.before),after:encodeNativeValue(c.after)}))}:{}),
    ...(failedTransition?{failedTransition:encodeNativeTreeReceipt(failedTransition)}:{})};
}
export function openNativeStateTree(directory,input,options={}){
  if(directory===":memory:")fail("persistent storage directory required");
  if(options.layout!==undefined&&!["ordinal","anchored"].includes(options.layout))fail("unknown initial tree layout");
  let schema=options.layout==="ordinal"?nativeStateTreeIdentity:nativeStateAnchoredIdentity;
  const layout=()=>schema===nativeStateTreeIdentity?"ordinal":"anchored";
  const root=path.resolve(directory),model=compileNativeState(input),execution=nativeStateExecutionInfo(input)?input:model;
  const blocks=openNativeStateBlocks(path.join(root,"state-blocks"),{...options,onRootReleased:scheduleReaderUpdate}),fields=new Map(model.fields.map(f=>[f.name,f]));
  const blockDirectory=path.join(root,"state-blocks"),intents=path.join(root,"state-intents");
  let journal,head,state,refs,stateHash,reader,readerPinned=false,origin=0,closed=false,poisoned=false;
  let readerRevision=-1,readerGeneration=-1,readerUpdateQueued=false,readerPinError,readerUpdates=0;
  let ownership;
  const scopes=new Map(),finishedScopeMetrics=Object.create(null);
  function readerRoots(hosted=blocks.liveRoots()){
    const live=new Map(hosted.map(ref=>[ref.hash,ref]));
    for(const node of ownership?.values()??[]){
      if(node.kind!=="root")continue;
      const ref=node.ref,old=live.get(ref.hash);
      if(old&&hashObject(old)!==hashObject(ref))fail("inconsistent owned root");
      live.set(ref.hash,ref);
    }
    return [...live.values()].sort((a,b)=>a.hash<b.hash?-1:a.hash>b.hash?1:0);
  }
  function acquireReader(){
    if(reader)return;
    const intent=acquireNativeStateIntent(intents,"reader");
    if(intent.status!=="acquired")throw new NativeStateConflictError("Native state history maintenance in progress");
    reader=intent;
  }
  function publishReaderPins(force=false){
    if(!reader||!head||closed||poisoned)return;
    if(!force&&readerPinned&&readerRevision===head.revision&&readerGeneration===blocks.rootGeneration())return;
    try{
      const roots=readerRoots();
      if(reader.update(head.revision,roots))readerUpdates++;
      readerPinned=true;readerRevision=head.revision;readerGeneration=blocks.rootGeneration();
      readerPinError=undefined;
    }catch(error){
      // An already-published manifest and cursor cover the roots
      // observed since that publication. Failed updates leave the old
      // manifest intact and only defer reclamation.
      if(!readerPinned)throw error;
      readerPinError=String(error.message??error);
    }
  }
  function pinReader(force=false){
    // A first observation must register before it escapes the handle.
    // Later publications can coalesce: the older cursor protects its
    // retained suffix and the previous manifest protects older roots.
    if(force||!readerPinned)publishReaderPins(force);
    else if(head&&(readerRevision!==head.revision||readerGeneration!==blocks.rootGeneration()))scheduleReaderUpdate();
  }
  function scheduleReaderUpdate(){
    if(readerUpdateQueued||closed||poisoned)return;
    readerUpdateQueued=true;
    queueMicrotask(()=>{
      readerUpdateQueued=false;
      if(readerPinned&&!closed&&!poisoned)publishReaderPins();
    });
  }
  function releasePendingReader(){
    if(reader&&!readerPinned){reader.release();reader=undefined;}
  }
  // Existing state commits already carry a complete immutable directory.
  // They can serve as a retention base without appending a fake mutation.
  function openJournal(initial){
    return openNativeJournal(root,{kind,identity:model.modelHash,
      retainedPrefixSchema:retentionSchema,separateRetention:true,
      retentionBase:entry=>entry.revision>0&&exact(entry.payload,["beforeHash","snapshot"])&&
        hash.test(entry.payload.beforeHash)&&object(entry.payload.snapshot),
      ...(initial===undefined?{}:{initial})});
  }
  function writer(){
    const intent=acquireNativeStateIntent(intents,"writer");
    if(intent.status!=="acquired")throw new NativeStateConflictError("Native state maintenance in progress");
    return intent;
  }
  const revision=()=>origin+head.revision;
  function assertOpen(){
    if(closed)fail("store closed");
    if(poisoned)fail("store requires reopening");
  }
  const digest=directory=>hashObject({schema,modelHash:model.modelHash,fields:directory});
  function checked(payload){
    if(!exact(payload,["schema","modelHash","revision","stateHash","fields"])||
      payload.schema!==schema||payload.modelHash!==model.modelHash||!valid(payload.revision)||
      !hash.test(payload.stateHash)||!object(payload.fields)||Object.keys(payload.fields).length!==fields.size||
      digest(payload.fields)!==payload.stateHash)fail("invalid committed state root");
    for(const [name,field] of fields){
      if(!validNativeStateValueRef(field.type,payload.fields[name],{legacyInline:layout()==="ordinal",layout:layout()}))
        fail("invalid typed field reference "+name);
    }
    return payload;
  }
  function restore(payload,previous,previousRefs,storage=blocks){
    // Keep exact typed identities for unchanged roots, including aliases
    // of fields that refer to the same immutable value. The state evaluator
    // rechecks invariants at the recovered boundary, not old operations.
    const same=new Map();
    return establishNativeTypedState(execution,payload.fields,{readValue:(field,ref)=>{
      const old=previousRefs?.[field.name],prior=previous?.[field.name];
      // Older tree stores represented noninteger collections inline.
      // Keep their committed encoding readable, including exact hashes.
      if(Object.hasOwn(ref,"value")&&nativeStateContainsCollection(field.type)){
        if(old&&hashObject(ref)===hashObject(old))return prior;
        return nativeArguments({parameters:[field]},{[field.name]:ref.value},{persistentSequences:true}).get(field.name);
      }
      return storage.restoreValue(field.type,ref,prior,old,same);
    }});
  }
  function attach(opened){
    journal=opened;
    const genesis=journal.takeGenesisPayload();
    if(![nativeStateTreeIdentity,nativeStateAnchoredIdentity].includes(genesis.schema))fail("unknown durable tree identity");
    schema=genesis.schema;
    const initial=checked(genesis);origin=initial.revision;head=journal.genesis;
    let payload=initial;
    const retained=journal.takeRetentionAnchor();
    if(retained){
      payload=checked(retained.entry.payload.snapshot);
      if(payload.revision!==origin+retained.head.revision)fail("retention revision mismatch");
      head=retained.head;
    }
    const checkpoint=journal.latestCheckpoint();
    if(checkpoint&&checkpoint.head.revision>=head.revision){
      payload=checked(checkpoint.payload);
      const committed=journal.read(checkpoint.head.revision),
        expected=checkpoint.head.revision===0?committed.payload:committed.payload.snapshot;
      if(payload.revision!==origin+checkpoint.head.revision||payload.stateHash!==checked(expected).stateHash)
        fail("checkpoint differs from committed revision");
      head=checkpoint.head;
    }
    return payload;
  }
  // Replay identities before constructing any lazy values. A cold open
  // never exposes the intermediate checkpoint/genesis, so its data must
  // not acquire reader ownership merely because it anchors the journal.
  function recover(payload,directoryOnly=false){
    let replayed=false;
    for(let entry=journal.next(head);entry;entry=journal.next(head)){
      const p=entry.payload;
      if(!exact(p,["beforeHash","snapshot"])||p.beforeHash!==(payload?.stateHash??stateHash))fail("transaction base mismatch");
      payload=checked(p.snapshot);
      if(payload.revision!==origin+entry.revision)fail("transaction revision mismatch");
      head=journal.cursor(entry);replayed=true;
    }
    if(payload){
      if(state!==undefined||!directoryOnly)state=restore(payload,state,state===undefined?undefined:refs);
      refs=payload.fields;stateHash=payload.stateHash;
      if(replayed)journal.sync();
    }else if(!directoryOnly&&state===undefined&&refs)state=restore({fields:refs});
  }
  function refresh(directoryOnly=false){
    assertOpen();
    if(!journal){
      if(!exists(path.join(root,"commits","0000000000000000.json")))return;
      acquireReader();
    }
    try{
      recover(journal?undefined:attach(openJournal()),directoryOnly);
      pinReader();
    }catch(error){releasePendingReader();poisoned=true;throw error;}
  }
  function requireHead(directoryOnly=false){refresh(directoryOnly);if(!head)fail("not initialized");}
  const metadata=()=>({modelHash:model.modelHash,revision:revision(),stateHash,stateIdentity:schema});
  const typedSnapshot=()=>Object.freeze({...metadata(),state});
  // An explicitly owned snapshot is a bounded reader capability. Its
  // loaders and all their derived lazy values share a closeable source.
  // The journal cursor can advance independently of this lease, while
  // the root graph pins exactly the leased immutable descriptors.
  function finishScope(storage){
    for(const [key,value] of Object.entries(storage.metrics()))
      if(key!=="cachedNodes"&&key!=="cacheBytes")finishedScopeMetrics[key]=(finishedScopeMetrics[key]??0)+value;
    storage.close();
  }
  function leaseSnapshot(){
    requireHead(true);
    ownership??=createStorageOwnership({equal:(a,b)=>a.kind===b.kind&&
      (a.kind==="root"?hashObject(a.ref)===hashObject(b.ref):a===b)});
    const snapshotKey="snapshot:"+revision()+":"+stateHash;
    let owned=ownership.retain(snapshotKey),scope;
    try{
      if(!owned){
        const storage=openNativeStateBlocks(blockDirectory,{...options,onRootReleased:undefined}),
          unique=new Map(),held=[];
        function visit(ref){
          if(ref.sequence){
            const old=unique.get(ref.sequence.hash);
            if(old&&hashObject(old)!==hashObject(ref.sequence))fail("inconsistent scoped root");
            unique.set(ref.sequence.hash,ref.sequence);
          }else if(ref.fields)for(const item of Object.values(ref.fields))visit(item);
          else if(ref.choice)visit(ref.choice.value);
        }
        try{
          for(const ref of Object.values(refs))visit(ref);
          for(const [key,ref] of unique)held.push(ownership.acquire("root:"+key,
            {value:{kind:"root",ref:Object.freeze({...ref})}}));
          const snapshot=Object.freeze({...metadata(),state:restore({fields:refs},undefined,undefined,storage)});
          // Equivalent snapshot leases share one immutable value and cache.
          owned=ownership.acquire(snapshotKey,{value:{kind:"snapshot",snapshot,storage},children:held});
        }finally{
          for(const lease of held)lease.close();
          if(!owned)storage.close();
        }
      }
      function source(){
        if(!owned)fail("snapshot ownership closed");
        return owned.value;
      }
      scope=Object.freeze({
        get snapshot(){return source().snapshot;},
        orderOf(value){return source().storage.orderOf(value);},
        keyLocator(value){return source().storage.keyLocator(value);},
        indexedMembership(value,previous){return source().storage.indexedMembership(value,previous);},
        close(){
          if(!owned)return;
          const storage=owned.value.storage,last=owned.close();
          owned=undefined;scopes.delete(scope);
          if(last)finishScope(storage);
          pinReader(true);
        }
      });
      scopes.set(scope,owned.value.storage);
      pinReader(true);
      return scope;
    }catch(error){
      if(scope)scope.close();
      else if(owned){const storage=owned.value.storage;if(owned.close())finishScope(storage);}
      throw error;
    }
  }
  function flatSnapshot(clone){
    // Preserve the hot resident path used by mutation/projection callers.
    // Cold flat readers never expose typed values beyond their scope.
    if(state!==undefined){
      requireHead();
      const value={...metadata(),state:wire(state)};
      return clone?structuredClone(value):value;
    }
    // The synchronous wire conversion never exports a lazy value and
    // never advances its cursor. Its current journal pin already owns
    // every source root; no additional manifest write is necessary.
    requireHead(true);
    const storage=openNativeStateBlocks(blockDirectory,{...options,onRootReleased:undefined});
    try{
      const value={...metadata(),state:wire(restore({fields:refs},undefined,undefined,storage))};
      return clone?structuredClone(value):value;
    }finally{finishScope(storage);}
  }
  function storageMetrics(){
    const metrics=blocks.metrics();
    for(const [key,value] of Object.entries(finishedScopeMetrics))metrics[key]=(metrics[key]??0)+value;
    const sources=new Set(scopes.values());
    for(const storage of sources)for(const [key,value] of Object.entries(storage.metrics()))
      metrics[key]=(metrics[key]??0)+value;
    return {...metrics,readerUpdates,readerRevision,
      ...(ownership?{ownedSnapshots:scopes.size,ownedSources:sources.size,ownership:ownership.metrics()}:{}),
      ...(readerPinError===undefined?{}:{readerPinError})};
  }
  function makePayload(next,rev,changed){
    const names=changed?new Set(changed.map(c=>c.field)):undefined;
    const directory=Object.fromEntries(model.fields.map(f=>{
      if(names&&!names.has(f.name))return [f.name,refs[f.name]];
      const value=next[f.name];
      const old=refs?.[f.name];
      // A legacy field retains its historical encoding; new roots use
      // the recursive directory. Representation never changes just
      // because an old journal is reopened or a value is restored.
      return [f.name,old&&Object.hasOwn(old,"value")&&nativeStateContainsCollection(f.type)?
        {value:encodeNativeValue(value)}:blocks.persistValue(f.type,value,state?.[f.name],old,layout())];
    }));
    return {schema,modelHash:model.modelHash,revision:rev,stateHash:digest(directory),fields:directory};
  }
  function initialize(initial,rev=0){
    refresh();if(journal)fail("already initialized");
    if(!valid(rev))fail("invalid initial revision");
    const admitted=establishNativeTypedState(execution,initial);
    acquireReader();
    let intent;
    try{intent=writer();}catch(error){releasePendingReader();throw error;}
    try{
      const payload=makePayload(admitted,rev);
      recover(attach(openJournal(payload)));pinReader();
    }catch(error){releasePendingReader();poisoned=true;throw error;}
    finally{intent.release();}
    return {...metadata(),state:wire(state)};
  }
  function prepare(request){
    requireHead();
    if(request.expectedRevision!==revision())throw stale(revision());
    if(request.expectedStateHash!==undefined&&request.expectedStateHash!==stateHash)
      throw new NativeStateConflictError("Stale native runtime state fingerprint");
    return prepareNativeTypedStateRequest(execution,state,request);
  }
  function apply(request,typed=false){
    const result=prepare(request);
    if(result.status!=="ok"){
      const rejected={...metadata(),...result,writtenFields:0};
      return typed?rejected:encodeNativeTreeReceipt(rejected);
    }
    const next=revision()+1;if(!valid(next))fail("revision exhausted");
    const beforeHash=stateHash;
    let payload,entry;
    const intent=writer();
    try{
      payload=makePayload(result.after,next,result.changed);
      entry=journal.append(head,{beforeHash,snapshot:payload});
    }catch(error){
      if(error instanceof NativeJournalConflict){refresh();throw stale(revision());}
      poisoned=true;throw error;
    }finally{intent.release();}
    head=journal.cursor(entry);state=result.after;refs=payload.fields;stateHash=payload.stateHash;
    for(const [name,field] of fields)blocks.rememberValue(field.type,state[name],refs[name]);
    pinReader();
    const receipt={status:"applied",...metadata(),baseStateHash:beforeHash,state,
      changed:result.changed,effects:result.effects,writtenFields:result.changed.length,
      ...(result.stepsApplied!==undefined?{stepsApplied:result.stepsApplied,execution:result.execution}:{})};
    return typed?receipt:encodeNativeTreeReceipt(receipt);
  }
  // The retained journal suffix is the authority. A new retention
  // anchor is published only after validating the old chain and every
  // surviving typed directory. Physical reclamation follows that durable
  // publication; repeating maintenance completes interrupted retirement.
  function collect(intent,options,target){
    const fresh=openNativeStateBlocks(blockDirectory,{cacheNodes:128});
    try{
      requireHead(true);
      if(state===undefined)restore({fields:refs},undefined,undefined,fresh);
      const retained=journal.latestRetention(),floor=retained?.head.revision??0;
      const nextFloor=target===undefined?floor:Number(geometry.state_retention_floor(
        BigInt(floor),BigInt(target),BigInt(head.revision),BigInt(intent.oldestReader??head.revision)));
      const reachable=new Map();
      let previous,prior,records=0,retainedRecords=0,base;
      for(let n=floor;n<=head.revision;n++){
        const entry=journal.read(n);
        if(!entry||(n===floor?(n===0?entry.previous!==null:entry.recordHash!==retained.head.recordHash):
          entry.previous!==previous))fail("maintenance history chain mismatch");
        const payload=checked(n===0?entry.payload:entry.payload?.snapshot);
        if(payload.revision!==origin+n||n>0&&(!exact(entry.payload,["beforeHash","snapshot"])||
          !hash.test(entry.payload.beforeHash)||n>floor&&entry.payload.beforeHash!==prior))
          fail("maintenance history revision mismatch");
        if(n>=nextFloor){
          for(const [name,field] of fields)fresh.traceValue(field.type,payload.fields[name],reachable,layout());
          retainedRecords++;
          if(n===nextFloor)base=journal.cursor(entry);
        }
        prior=payload.stateHash;previous=entry.recordHash;records++;
      }
      if(previous!==head.recordHash||prior!==stateHash)fail("maintenance head mismatch");
      const checkpoint=journal.latestCheckpoint();
      if(checkpoint&&checkpoint.head.revision>=floor){
        const committed=journal.read(checkpoint.head.revision),expected=checkpoint.head.revision===0?committed.payload:committed.payload.snapshot;
        if(checked(checkpoint.payload).stateHash!==expected.stateHash||checkpoint.payload.revision!==expected.revision)
          fail("maintenance checkpoint differs from committed state");
      }
      // The journal cursor and immutable data lifetimes are independent.
      // Historical roots can remain live after the corresponding journal
      // record is retired. Trace their full typed DAG using the same
      // validator and deduplicate it against the retained journal suffix.
      const historyBlocks=reachable.size;
      for(const ref of intent.readerRoots??[])
        fresh.traceValue(ref.type??"ints",{sequence:ref},reachable,layout());
      const report={...metadata(),historyRecords:retainedRecords,scannedHistoryRecords:records,
        retainedFrom:origin+nextFloor,retiredRevisions:nextFloor-floor,reachableBlocks:reachable.size,
        historyBlocks,liveReaderRoots:intent.readerRoots?.length??0,readerOnlyBlocks:reachable.size-historyBlocks,
        reapedIntents:intent.reaped};
      // Separate logical retention publication from physical compaction.
      // Once the anchor is durable, a failed sweep cannot roll it back.
      if(nextFloor>floor)journal.checkpoint(base,{schema:retentionSchema,snapshot:base.recordHash});
      try{
        const retirement=nextFloor>0?journal.retirePrefix(base):undefined;
        const result=maintainNativeStateBlockFiles(blockDirectory,reachable,options);
        const journalStorage=options.pack===false?undefined:journal.compact(head);
        return {status:"maintained",...report,...(retirement?{retirement}:{}),
          ...result,...(journalStorage?{journalStorage}:{})};
      }catch(error){
        if(nextFloor===floor)throw error;
        return {status:"retained",...report,maintenance:{status:"failed",message:String(error.message??error)}};
      }
    }finally{fresh.close();intent.release();}
  }
  function maintain(options={}){
    assertOpen();
    if(!object(options)||Object.keys(options).some(k=>!["pack","reclaim"].includes(k)||typeof options[k]!=="boolean"))
      fail("invalid maintenance options");
    pinReader(true);
    const intent=acquireNativeStateIntent(intents,"collector");
    return intent.status==="acquired"?collect(intent,options):intent;
  }
  function prune(beforeRevision){
    if(!valid(beforeRevision))fail("invalid requested retention revision");
    requireHead(true);pinReader(true);
    const intent=acquireNativeStateIntent(intents,"pruner");
    if(intent.status!=="acquired")return intent;
    const result=collect(intent,{},Math.max(0,beforeRevision-origin));
    return {...result,status:result.status==="maintained"?"pruned":result.status,requestedRevision:beforeRevision,
      ...(intent.oldestReader===undefined?{}:{oldestReaderRevision:origin+intent.oldestReader})};
  }
  return Object.freeze({
    initialize,
    initializeSnapshot(snapshot){
      if(snapshot?.modelHash!==model.modelHash||hashObject([model.modelHash,snapshot.state])!==snapshot.stateHash)
        fail("legacy source snapshot identity mismatch");
      const checked=establishNativeState(execution,snapshot.state);
      if(checked.stateHash!==snapshot.stateHash)fail("noncanonical legacy source snapshot");
      return initialize(checked.state,snapshot.revision);
    },
    stateIdentity(){refresh();return schema;},
    typedSnapshot(){requireHead();return typedSnapshot();},
    leaseSnapshot,
    residentSnapshot(){return flatSnapshot(false);},
    snapshot(){return flatSnapshot(true);},
    preview(request,{typed=false}={}){
      const result=prepare(request),receipt={...metadata(),...result};
      return typed?receipt:encodeNativeTreeReceipt(receipt);
    },
    apply(request,{typed=false}={}){return apply(request,typed);},
    checkpoint({maintenance=true}={}){
      requireHead();
      const payload={schema,modelHash:model.modelHash,revision:revision(),stateHash,fields:refs},
        checkpoint={...journal.checkpoint(head,payload),...metadata()};
      // A checkpoint is already durable. Optional physical maintenance
      // cannot change its publication outcome.
      if(!maintenance)return checkpoint;
      try{return {...checkpoint,maintenance:maintain()};}
      catch(error){return {...checkpoint,maintenance:{status:"failed",message:String(error.message??error)}};}
    },
    maintain,prune,blockStorage:()=>nativeStateBlockStorage(blockDirectory),
    orderOf:blocks.orderOf,keyLocator:blocks.keyLocator,indexedMembership:blocks.indexedMembership,
    storageMetrics,
    audit(){
      requireHead();
      // Audit uses an independent cold reader, not cached node bodies or
      // previously serialized values. It verifies every reachable block.
      const fresh=openNativeStateBlocks(path.join(root,"state-blocks"),options);
      try{
        const reachable=new Map(),shared=new Map();
        for(const [name,field] of fields)fresh.traceValue(field.type,refs[name],reachable,layout());
        establishNativeTypedState(execution,refs,{readValue:(field,ref)=>
          Object.hasOwn(ref,"value")&&nativeStateContainsCollection(field.type)?
            nativeArguments({parameters:[field]},{[field.name]:ref.value},{persistentSequences:true}).get(field.name):
            fresh.restoreValue(field.type,ref,undefined,undefined,shared)});
        const {readNodes,decodedCells}=fresh.metrics();
        return {...metadata(),status:"verified",readNodes,decodedCells};
      }finally{fresh.close();}
    },
    close(){if(!closed){closed=true;try{
      for(const scope of scopes.keys())scope.close();
      ownership?.close();blocks.close();state=refs=head=journal=undefined;
      }finally{reader?.release();reader=undefined;}}}
  });
}

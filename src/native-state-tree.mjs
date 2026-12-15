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
import {maintainNativeStateBlockFiles,nativeStateBlockStorage} from "./native-state-block-pack.mjs";

const kind="runtime-state-tree";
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
  const blocks=openNativeStateBlocks(path.join(root,"state-blocks"),options),fields=new Map(model.fields.map(f=>[f.name,f]));
  const blockDirectory=path.join(root,"state-blocks"),intents=path.join(root,"state-intents");
  let journal,head,state,refs,stateHash,origin=0,closed=false,poisoned=false;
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
  function restore(payload,previous,previousRefs){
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
      return blocks.restoreValue(field.type,ref,prior,old,same);
    }});
  }
  function attach(opened){
    journal=opened;
    const genesis=journal.takeGenesisPayload();
    if(![nativeStateTreeIdentity,nativeStateAnchoredIdentity].includes(genesis.schema))fail("unknown durable tree identity");
    schema=genesis.schema;
    const initial=checked(genesis);origin=initial.revision;head=journal.genesis;
    let payload=initial;
    const checkpoint=journal.latestCheckpoint();
    if(checkpoint){
      payload=checked(checkpoint.payload);
      if(payload.revision!==origin+checkpoint.head.revision)fail("checkpoint revision mismatch");
      head=checkpoint.head;
    }
    refs=payload.fields;stateHash=payload.stateHash;state=restore(payload);
  }
  function refresh(){
    assertOpen();
    try{
      if(!journal){
        if(!exists(path.join(root,"commits","0000000000000000.json")))return;
        attach(openNativeJournal(root,{kind,identity:model.modelHash}));
      }
      let payload;
      for(let entry=journal.next(head);entry;entry=journal.next(head)){
        const p=entry.payload;
        if(!exact(p,["beforeHash","snapshot"])||p.beforeHash!==(payload?.stateHash??stateHash))fail("transaction base mismatch");
        payload=checked(p.snapshot);
        if(payload.revision!==origin+entry.revision)fail("transaction revision mismatch");
        head=journal.cursor(entry);
      }
      if(payload){
        state=restore(payload,state,refs);refs=payload.fields;stateHash=payload.stateHash;
        journal.sync();
      }
    }catch(error){poisoned=true;throw error;}
  }
  function requireHead(){refresh();if(!head)fail("not initialized");}
  const metadata=()=>({modelHash:model.modelHash,revision:revision(),stateHash,stateIdentity:schema});
  const typedSnapshot=()=>Object.freeze({...metadata(),state});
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
    const admitted=establishNativeTypedState(execution,initial),intent=writer();
    try{
      const payload=makePayload(admitted,rev);
      attach(openNativeJournal(root,{kind,identity:model.modelHash,initial:payload}));
    }catch(error){poisoned=true;throw error;}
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
    const receipt={status:"applied",...metadata(),baseStateHash:beforeHash,state,
      changed:result.changed,effects:result.effects,writtenFields:result.changed.length,
      ...(result.stepsApplied!==undefined?{stepsApplied:result.stepsApplied,execution:result.execution}:{})};
    return typed?receipt:encodeNativeTreeReceipt(receipt);
  }
  // All committed generations remain roots, including those older than
  // the latest checkpoint. Therefore existing cold/historical readers
  // never lose the content behind their retained typed value.
  function maintain(options={}){
    assertOpen();
    if(!object(options)||Object.keys(options).some(k=>!["pack","reclaim"].includes(k)||typeof options[k]!=="boolean"))
      fail("invalid maintenance options");
    const intent=acquireNativeStateIntent(intents,"collector");
    if(intent.status!=="acquired")return intent;
    const fresh=openNativeStateBlocks(blockDirectory,{...options,cacheNodes:128});
    try{
      requireHead();
      const reachable=new Map();
      let previous,prior,records=0;
      for(let n=0;n<=head.revision;n++){
        const entry=journal.read(n);
        if(!entry||entry.previous!==(previous??null))fail("maintenance history chain mismatch");
        const payload=checked(n===0?entry.payload:entry.payload?.snapshot);
        if(payload.revision!==origin+n||n>0&&(!exact(entry.payload,["beforeHash","snapshot"])||
          entry.payload.beforeHash!==prior))fail("maintenance history revision mismatch");
        for(const [name,field] of fields)fresh.traceValue(field.type,payload.fields[name],reachable,layout());
        prior=payload.stateHash;previous=entry.recordHash;records++;
      }
      if(previous!==head.recordHash||prior!==stateHash)fail("maintenance head mismatch");
      const checkpoint=journal.latestCheckpoint();
      if(checkpoint){
        const committed=journal.read(checkpoint.head.revision),expected=checkpoint.head.revision===0?committed.payload:committed.payload.snapshot;
        if(checked(checkpoint.payload).stateHash!==expected.stateHash||checkpoint.payload.revision!==expected.revision)
          fail("maintenance checkpoint differs from committed state");
      }
      const result=maintainNativeStateBlockFiles(blockDirectory,reachable,options);
      const journalStorage=options.pack===false?undefined:journal.compact(head);
      return {status:"maintained",...metadata(),historyRecords:records,reachableBlocks:reachable.size,
        reapedIntents:intent.reaped,...result,...(journalStorage?{journalStorage}:{})};
    }finally{fresh.close();intent.release();}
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
    residentSnapshot(){requireHead();return {...metadata(),state:wire(state)};},
    snapshot(){requireHead();return structuredClone({...metadata(),state:wire(state)});},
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
    maintain,blockStorage:()=>nativeStateBlockStorage(blockDirectory),
    orderOf:blocks.orderOf,keyLocator:blocks.keyLocator,indexedMembership:blocks.indexedMembership,
    storageMetrics:()=>blocks.metrics(),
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
    close(){if(!closed){closed=true;blocks.close();state=refs=head=journal=undefined;}}
  });
}

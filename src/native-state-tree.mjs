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
import {openNativeStateBlocks,nativeStateTreeIdentity,validNativeStateBlockRef} from "./native-state-blocks.mjs";

const kind="runtime-state-tree",schema=nativeStateTreeIdentity;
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
  const root=path.resolve(directory),model=compileNativeState(input),execution=nativeStateExecutionInfo(input)?input:model;
  const blocks=openNativeStateBlocks(path.join(root,"state-blocks"),options),fields=new Map(model.fields.map(f=>[f.name,f]));
  let journal,head,state,refs,stateHash,origin=0,closed=false,poisoned=false;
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
      const r=payload.fields[name];
      if(field.type==="ints"){
        if(!exact(r,["sequence"])||!validNativeStateBlockRef(r.sequence))fail("invalid sequence reference");
      }else{
        if(!exact(r,["value"]))fail("invalid inline field");
        const value=nativeArguments({parameters:[field]},{[name]:r.value},{persistentSequences:true}).get(name);
        if(hashObject(encodeNativeValue(value))!==hashObject(r.value))fail("noncanonical inline field");
      }
    }
    return payload;
  }
  function restore(payload,previous,previousRefs){
    // Keep exact typed identities for unchanged roots, including aliases
    // of fields that refer to the same immutable value. The state evaluator
    // rechecks invariants at the recovered boundary, not old operations.
    const same=new Map(),values=Object.fromEntries([...fields].map(([name,f])=>{
      const r=payload.fields[name];
      return [name,f.type==="ints"?r.sequence:r.value];
    }));
    return establishNativeTypedState(execution,values,{readSequence:(name,ref)=>{
      const old=previousRefs?.[name]?.sequence;
      if(old?.hash===ref.hash&&old.length===ref.length)return previous[name];
      const key=ref.hash+":"+ref.length;
      if(!same.has(key))same.set(key,blocks.open(ref));
      return same.get(key);
    }});
  }
  function attach(opened){
    journal=opened;
    const initial=checked(journal.takeGenesisPayload());origin=initial.revision;head=journal.genesis;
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
      return [f.name,f.type==="ints"?{sequence:blocks.persist(value,state?.[f.name],refs?.[f.name]?.sequence)}:
        {value:encodeNativeValue(value)}];
    }));
    return {schema,modelHash:model.modelHash,revision:rev,stateHash:digest(directory),fields:directory};
  }
  function initialize(initial,rev=0){
    refresh();if(journal)fail("already initialized");
    if(!valid(rev))fail("invalid initial revision");
    const admitted=establishNativeTypedState(execution,initial),payload=makePayload(admitted,rev);
    try{attach(openNativeJournal(root,{kind,identity:model.modelHash,initial:payload}));}
    catch(error){poisoned=true;throw error;}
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
    try{
      payload=makePayload(result.after,next,result.changed);
      entry=journal.append(head,{beforeHash,snapshot:payload});
    }catch(error){
      if(error instanceof NativeJournalConflict){refresh();throw stale(revision());}
      poisoned=true;throw error;
    }
    head=journal.cursor(entry);state=result.after;refs=payload.fields;stateHash=payload.stateHash;
    const receipt={status:"applied",...metadata(),baseStateHash:beforeHash,state,
      changed:result.changed,effects:result.effects,writtenFields:result.changed.length,
      ...(result.stepsApplied!==undefined?{stepsApplied:result.stepsApplied,execution:result.execution}:{})};
    return typed?receipt:encodeNativeTreeReceipt(receipt);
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
    typedSnapshot(){requireHead();return typedSnapshot();},
    residentSnapshot(){requireHead();return {...metadata(),state:wire(state)};},
    snapshot(){requireHead();return structuredClone({...metadata(),state:wire(state)});},
    preview(request,{typed=false}={}){
      const result=prepare(request),receipt={...metadata(),...result};
      return typed?receipt:encodeNativeTreeReceipt(receipt);
    },
    apply(request,{typed=false}={}){return apply(request,typed);},
    checkpoint(){
      requireHead();
      const payload={schema,modelHash:model.modelHash,revision:revision(),stateHash,fields:refs};
      return {...journal.checkpoint(head,payload),...metadata()};
    },
    orderOf:blocks.orderOf,keyLocator:blocks.keyLocator,
    storageMetrics:()=>blocks.metrics(),
    audit(){
      requireHead();
      // Audit uses an independent cold reader, not cached node bodies or
      // previously serialized values. It verifies every reachable block.
      const fresh=openNativeStateBlocks(path.join(root,"state-blocks"),options);
      try{
        const values=Object.fromEntries([...fields].map(([name,field])=>[name,field.type==="ints"?
          fresh.auditSequence(refs[name].sequence).map(String):refs[name].value]));
        establishNativeTypedState(execution,values);
        const {readNodes,decodedCells}=fresh.metrics();
        return {...metadata(),status:"verified",readNodes,decodedCells};
      }finally{fresh.close();}
    },
    close(){if(!closed){closed=true;blocks.close();state=refs=head=journal=undefined;}}
  });
}

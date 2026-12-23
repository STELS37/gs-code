// State persistence uses the same atomic journal as program objects and
// relations. Recovery applies committed typed deltas, not operations.
import {statSync} from "node:fs";
import path from "node:path";
import {compileNativeState,establishNativeState,prepareNativeStateRequest,nativeStateExecutionInfo,validateNativeStateEvolutionOrigin,NativeStateConflictError} from "./native-state.mjs";
import {nativeArguments} from "./native-language.mjs";
import {encodeNativeValue,nativeEqual,nativeSequenceElementType} from "./native-values.mjs";
import {hashObject} from "./snapshot.mjs";
import {planNativeSequenceDelta,validateNativeSequenceDelta,applyNativeSequenceDelta,planNativeValueDelta,applyNativeValueDelta,nativeRecursiveDeltaType} from "./native-sequence-delta.mjs";
import {knownNativeSequence,nativeSequenceSplices,persistentNativeSequence} from "./native-persistent-sequence.mjs";
import {openNativeJournal,NativeJournalConflict} from "./native-journal.mjs";
import {readNativeStatePageRange,openNativeStatePageSnapshot} from "./native-state-pages.mjs";

const validRevision=n=>Number.isSafeInteger(n)&&n>=0;
const exists=file=>{try{return statSync(file);}catch(error){if(error.code==="ENOENT")return undefined;throw error;}};
const stale=revision=>new NativeStateConflictError("Stale native runtime revision; current="+revision);
// An immutable checkpoint token addresses only that published generation.
// If it has been retired, the read fails rather than switching revisions.
function checkpointFile(directory,token){
  if(!token||!validRevision(token.journalRevision)||typeof token.headHash!=="string")
    throw new Error("Invalid native state checkpoint token");
  return path.join(path.resolve(directory),"checkpoints",String(token.journalRevision).padStart(16,"0")+".json");
}
export function readNativeStateCheckpointRange(directory,token,{field,start,count}){
  return readNativeStatePageRange(checkpointFile(directory,token),token,field,start,count);
}
export function openNativeStateCheckpoint(directory,token,options){
  return openNativeStatePageSnapshot(checkpointFile(directory,token),token,options);
}
export function openNativeStateJournal(directory,input,{publisher}={}){
  const root=path.resolve(directory),model=compileNativeState(input);
  const execution=nativeStateExecutionInfo(input)?input:model;
  const fields=new Map(model.fields.map(f=>[f.name,f]));
  let journal,head,state,stateHash,originRevision=0,evolutionOrigin,closed=false,poisoned=false;
  function assertOpen(){
    if(closed)throw new Error("Native state store closed");
    if(poisoned)throw new Error("Native state store requires reopening");
  }
  function revision(){return originRevision+head.revision;}
  function checkSnapshot(snapshot){
    if(!snapshot||snapshot.modelHash!==model.modelHash||!validRevision(snapshot.revision))
      throw new Error("Native runtime state model mismatch or invalid revision");
    const checked=establishNativeState(model,snapshot.state);
    if(checked.stateHash!==snapshot.stateHash||hashObject([model.modelHash,snapshot.state])!==snapshot.stateHash)
      throw new Error("Native runtime state fingerprint mismatch");
    return {...checked,revision:snapshot.revision};
  }
  function attach(opened){
    journal=opened;
    const initial=checkSnapshot(journal.takeGenesisPayload());
    evolutionOrigin=journal.genesisOrigin?validateNativeStateEvolutionOrigin(journal.genesisOrigin(),
      model.modelHash,initial.revision,initial.stateHash):undefined;
    originRevision=initial.revision;head=journal.genesis;state=Object.freeze(initial.state);stateHash=initial.stateHash;
    const checkpoint=journal.latestCheckpoint();
    if(checkpoint){
      const restored=checkSnapshot(checkpoint.payload);
      if(restored.revision!==originRevision+checkpoint.head.revision)
        throw new Error("Native runtime checkpoint revision mismatch");
      head=checkpoint.head;state=Object.freeze(restored.state);stateHash=restored.stateHash;
    }
  }
  function replay(entry){
    const payload=entry.payload;
    if(!payload||payload.expectedRevision!==revision()||payload.beforeHash!==stateHash||
      !Array.isArray(payload.changed)||!validRevision(originRevision+entry.revision))
      throw new Error("Native runtime state journal base mismatch");
    const patch=new Map();
    for(const item of payload.changed){
      if(!item||!fields.has(item.field)||patch.has(item.field))
        throw new Error("Invalid native runtime delta");
      const field=fields.get(item.field),before=state[item.field];
      let canonical;
      if(Object.hasOwn(item,"valueDelta")){
        if(!nativeRecursiveDeltaType(field.type)||Object.keys(item).length!==2)throw new Error("Invalid native runtime value delta");
        canonical=applyNativeValueDelta(before,item.valueDelta,field.type);
      }else if(Object.hasOwn(item,"sequence")){
        if(!nativeSequenceElementType(field.type)||Object.keys(item).length!==2)throw new Error("Invalid native runtime sequence delta");
        // The base is already canonical. The shared codec checks every
        // insertion, so unchanged integers need no decode/encode roundtrip.
        if(field.type==="ints"){
          const base=knownNativeSequence(before)??persistentNativeSequence(before.map(BigInt));
          validateNativeSequenceDelta(base,item.sequence);
          const next=nativeSequenceSplices(base,item.sequence.edits.map(([at,remove,insert])=>({at,remove,insert:insert.map(BigInt)})));
          canonical=Object.freeze(encodeNativeValue(next));
        }else canonical=Object.freeze(applyNativeSequenceDelta(before,item.sequence,field.type));
      }else{
        if(!nativeEqual(before,item.before))throw new Error("Invalid native runtime delta");
        const typed=nativeArguments({parameters:[field]},{[item.field]:item.after}).get(item.field);
        canonical=Object.freeze(encodeNativeValue(typed));
        if(!nativeEqual(canonical,item.after))throw new Error("Invalid native runtime delta encoding");
      }
      if(nativeEqual(before,canonical))throw new Error("Invalid native runtime delta");
      patch.set(item.field,canonical);
    }
    const next={...state,...Object.fromEntries(patch)},hash=hashObject([model.modelHash,next]);
    if(hash!==payload.stateHash)throw new Error("Native runtime state fingerprint mismatch");
    state=Object.freeze(next);stateHash=hash;head=journal.cursor(entry);
  }
  function refresh(){
    assertOpen();
    try{
      if(!journal){
        if(!exists(path.join(root,"commits","0000000000000000.json")))return;
        attach(openNativeJournal(root,{kind:"runtime-state",identity:model.modelHash,publisher}));
      }
      let replayed=0;
      for(let entry=journal.next(head);entry;entry=journal.next(head)){replay(entry);replayed++;}
      if(replayed){
        // Validate the recovered boundary once, not each original operation.
        // The resident state's private admissibility evidence is then reused.
        const checked=establishNativeState(model,state);
        state=checked.state;
        journal.sync();
      }
    }catch(error){poisoned=true;throw error;}
  }
  function requireHead(){
    refresh();
    if(!head)throw new Error("Native runtime state not initialized");
  }
  function residentSnapshot(){
    return Object.freeze({modelHash:model.modelHash,revision:revision(),stateHash,state});
  }
  function snapshot(){return structuredClone(residentSnapshot());}
  function initializeSnapshot(initial,ifAbsent=false,origin){
    refresh();
    if(journal){
      if(ifAbsent)return {modelHash:model.modelHash,revision:revision(),stateHash};
      throw new Error("Native runtime state already initialized");
    }
    const seed=checkSnapshot(initial);
    const initialOrigin=origin===undefined?undefined:validateNativeStateEvolutionOrigin(origin,model.modelHash,seed.revision,seed.stateHash);
    try{attach(openNativeJournal(root,{kind:"runtime-state",identity:model.modelHash,initial:seed,publisher,adoptExistingInitial:ifAbsent,initialOrigin}));}
    catch(error){poisoned=true;throw error;}
    if(ifAbsent){refresh();return {modelHash:model.modelHash,revision:revision(),stateHash};}
    return snapshot();
  }
  function prepare(request){
    requireHead();
    if(request.expectedRevision!==revision())throw stale(revision());
    if(request.expectedStateHash!==undefined&&request.expectedStateHash!==stateHash)
      throw new NativeStateConflictError("Stale native runtime state fingerprint");
    return prepareNativeStateRequest(execution,state,request,{retainState:true});
  }
  // Keep initialization lazy, as in the existing adapter. A mismatched model
  // is rejected when the caller accesses the state, not when opening a handle.
  return {
    initialize(initial){return initializeSnapshot({...establishNativeState(model,initial),revision:0});},
    ensureInitialized(initial){
      refresh();if(journal)return {modelHash:model.modelHash,revision:revision(),stateHash};
      return initializeSnapshot({...establishNativeState(model,initial),revision:0},true);
    },
    initializeSnapshot:initial=>initializeSnapshot(initial),
    initializeEvolution(snapshot,origin){return initializeSnapshot(snapshot,false,origin);},
    evolutionOrigin(){requireHead();return evolutionOrigin;},
    residentSnapshot(){requireHead();return residentSnapshot();},
    snapshot(){requireHead();return snapshot();},
    preview(request){const result=prepare(request);return {revision:revision(),...result};},
    apply(request,{resident=false}={}){
      const result=prepare(request);
      if(result.status!=="ok")return {revision:revision(),...result,writtenFields:0};
      const nextRevision=revision()+1;
      if(!validRevision(nextRevision))throw new Error("Native runtime revision exhausted");
      const nextHash=hashObject([model.modelHash,result.after]);
      let entry;
      try{
        const changed=result.changed.map(item=>{
          const type=fields.get(item.field).type,recursive=nativeRecursiveDeltaType(type);
          const valueDelta=recursive?planNativeValueDelta(item.before,item.after,{journal:true,type}):null;
          const sequence=!valueDelta&&nativeSequenceElementType(type)?planNativeSequenceDelta(item.before,item.after,{journal:true,type}):null;
          return valueDelta?{field:item.field,valueDelta}:sequence?{field:item.field,sequence}:item;
        });
        entry=journal.append(head,{expectedRevision:revision(),beforeHash:stateHash,
          changed,stateHash:nextHash});
      }catch(error){
        if(error instanceof NativeJournalConflict){refresh();throw stale(revision());}
        poisoned=true;throw error;
      }
      head=journal.cursor(entry);state=Object.freeze(result.after);stateHash=nextHash;
      return {status:"applied",modelHash:model.modelHash,revision:nextRevision,stateHash,state:resident?state:structuredClone(state),
        changed:result.changed,effects:result.effects,writtenFields:result.changed.length,
        ...(result.stepsApplied!==undefined?{stepsApplied:result.stepsApplied,execution:result.execution}:{})};
    },
    checkpoint(){requireHead();return {...journal.checkpoint(head,snapshot()),revision:revision()};},
    close(){closed=true;state=undefined;head=undefined;journal=undefined;}
  };
}

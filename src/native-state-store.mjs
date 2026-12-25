import path from "node:path";
import { createRequire } from 'node:module';
import { realpathSync, statSync } from 'node:fs';
import { selectNativeStorageBackend } from './native-store.mjs';
import { openNativeStateTree } from './native-state-tree.mjs';
import { compileNativeState, establishNativeState, prepareNativeStateRequest, nativeStateExecutionInfo, compileNativeStateEvolution, verifyNativeStateEvolution, evaluateNativeStateEvolution, nativeStateEvolutionOrigin, NativeStateConflictError, validateNativeStateEvolutionOrigin } from './native-state.mjs';
import { hashObject } from './snapshot.mjs';
import { nativeArguments } from './native-language.mjs';
import { encodeNativeValue, nativeEqual, nativeSequenceElementType } from './native-values.mjs';
import { planNativeSequenceDelta, validateNativeSequenceDelta, applyNativeSequenceDelta, planNativeValueDelta, applyNativeValueDelta, nativeRecursiveDeltaType } from './native-sequence-delta.mjs';
import { knownNativeSequence, nativeSequenceSplices, persistentNativeSequence } from './native-persistent-sequence.mjs';
import { openNativeJournal, NativeJournalConflict } from './native-journal.mjs';
import { readNativeStatePageRange, openNativeStatePageSnapshot } from './native-state-pages.mjs';

// Durable runtime state, separate from the source/program object store.
// Writes and revision publication share one SQLite transaction.

const require=createRequire(import.meta.url);
export function openNativeStateStore(path,input,{backend,treeLayout,publisher}={}){
  if(backend==="tree")return openNativeStateTree(path,input,{layout:treeLayout,publisher});
  if(selectNativeStorageBackend(path,backend)==="native")return openNativeStateJournal(path,input,{publisher});
  if(publisher!==undefined)throw new Error("Immutable publication applies to journal or tree state storage");
  const {DatabaseSync}=require("node:sqlite");
  const model=compileNativeState(input),db=new DatabaseSync(path);
  const execution=nativeStateExecutionInfo(input)?input:model;
  let closed=false,resident,transactionVersion;
  const metrics={loads:0,reused:0};
  try{
    db.exec("PRAGMA busy_timeout=5000; PRAGMA journal_mode=WAL; PRAGMA synchronous=FULL;");
    db.exec(`
      CREATE TABLE IF NOT EXISTS gs_state_head(
        id INTEGER PRIMARY KEY CHECK(id=1), format TEXT NOT NULL,
        model_hash TEXT NOT NULL, revision INTEGER NOT NULL CHECK(revision>=0), state_hash TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS gs_state_fields(
        name TEXT PRIMARY KEY, value TEXT NOT NULL
      ) WITHOUT ROWID;
    `);
  }catch(error){db.close();throw error;}
  const header=db.prepare("SELECT format,model_hash AS modelHash,revision,state_hash AS stateHash FROM gs_state_head WHERE id=1");
  const values=db.prepare("SELECT name,value FROM gs_state_fields");
  const insertField=db.prepare("INSERT INTO gs_state_fields VALUES (?,?)");
  const updateField=db.prepare("UPDATE gs_state_fields SET value=? WHERE name=?");
  const insertHead=db.prepare("INSERT INTO gs_state_head VALUES (1,?,?,?,?)");
  const updateHead=db.prepare("UPDATE gs_state_head SET revision=?,state_hash=? WHERE id=1 AND revision=?");
  const format="gs-code/native-runtime-store-v1";
  const version=db.prepare("PRAGMA data_version");
  const immutable=snapshot=>Object.freeze(snapshot);
  function publish(snapshot){
    resident={version:transactionVersion,snapshot:immutable(snapshot)};
    return resident.snapshot;
  }
  function tx(write,fn){
    if(closed)throw new Error("Native state store closed");
    db.exec(write?"BEGIN IMMEDIATE":"BEGIN");
    const previous=resident;
    try{
      // Establish the SQLite read snapshot before recording its data_version.
      // An intervening external commit may conservatively cause a reload.
      const before=version.get().data_version;
      const h=header.get();
      const after=version.get().data_version;
      transactionVersion=before===after?after:undefined;
      const result=fn(h);db.exec("COMMIT");
      if(transactionVersion===undefined)resident=undefined;
      return result;
    }
    catch(error){resident=previous;db.exec("ROLLBACK");throw error;}
  }
  function read(h){
    if(!h)throw new Error("Native runtime state not initialized");
    if(h.format!==format||h.modelHash!==model.modelHash)throw new Error("Native runtime state model mismatch");
    if(!Number.isSafeInteger(h.revision)||h.revision<0)throw new Error("Invalid native runtime revision");
    const cached=resident?.snapshot;
    if(transactionVersion!==undefined&&resident?.version===transactionVersion&&cached&&
      cached.modelHash===h.modelHash&&cached.revision===h.revision&&cached.stateHash===h.stateHash){
      metrics.reused++;return cached;
    }
    metrics.loads++;
    const state=Object.fromEntries(values.all().map(r=>[r.name,JSON.parse(r.value)]));
    let checked;
    try{checked=establishNativeState(model,state);}
    catch(error){throw new Error("Native runtime state data invalid: "+error.message,{cause:error});}
    if(checked.stateHash!==h.stateHash||hashObject([model.modelHash,state])!==h.stateHash)
      throw new Error("Native runtime state fingerprint mismatch");
    return publish({modelHash:h.modelHash,revision:h.revision,stateHash:h.stateHash,state:checked.state});
  }
  function prepare(request,head){
    if(request.expectedRevision!==head.revision)throw new NativeStateConflictError("Stale native runtime revision; current="+head.revision);
    if(request.expectedStateHash!==undefined&&request.expectedStateHash!==head.stateHash)
      throw new NativeStateConflictError("Stale native runtime state fingerprint");
    return prepareNativeStateRequest(execution,head.state,request,{retainState:true});
  }
  function initialize(initial,ifAbsent=false){
    return tx(true,h=>{
      if(h){
        if(ifAbsent){const {modelHash,revision,stateHash}=read(h);return {modelHash,revision,stateHash};}
        throw new Error("Native runtime state already initialized");
      }
      const snapshot={...establishNativeState(model,initial),revision:0};
      for(const [name,value] of Object.entries(snapshot.state))insertField.run(name,JSON.stringify(value));
      insertHead.run(format,snapshot.modelHash,0,snapshot.stateHash);
      publish(snapshot);
      return ifAbsent?{modelHash:snapshot.modelHash,revision:0,stateHash:snapshot.stateHash}:structuredClone(snapshot);
    });
  }
  return {
    initialize:initial=>initialize(initial),
    ensureInitialized(initial){
      // An existing state is opened under a read transaction. Only a
      // missing genesis enters the atomic writer path, which rechecks it.
      const existing=tx(false,h=>{
        if(!h)return undefined;
        const {modelHash,revision,stateHash}=read(h);return {modelHash,revision,stateHash};
      });
      return existing??initialize(initial,true);
    },
    residentSnapshot(){return tx(false,read);},
    snapshot(){return tx(false,h=>structuredClone(read(h)));},
    storageMetrics:()=>({...metrics}),
    preview(request){return tx(false,h=>{
      const head=read(h);return structuredClone({revision:head.revision,...prepare(request,head)});
    });},
    apply(request,options={}){
      return tx(true,h=>{
        const head=read(h),result=prepare(request,head);
        if(result.status!=="ok")return structuredClone({revision:head.revision,...result,writtenFields:0});
        const revision=head.revision+1;
        if(!Number.isSafeInteger(revision))throw new Error("Native runtime revision exhausted");
        const stateHash=hashObject([model.modelHash,result.after]);
        for(const item of result.changed){
          if(updateField.run(JSON.stringify(item.after),item.field).changes!==1)throw new Error("Missing native state field "+item.field);
        }
        if(updateHead.run(revision,stateHash,head.revision).changes!==1)throw new Error("Concurrent native runtime revision");
        publish({modelHash:model.modelHash,revision,stateHash,state:result.after});
        const receipt={status:"applied",modelHash:model.modelHash,revision,stateHash,state:result.after,
          changed:result.changed,effects:result.effects,writtenFields:result.changed.length,
          ...(result.stepsApplied!==undefined?{stepsApplied:result.stepsApplied,execution:result.execution}:{})};
        return options.resident?receipt:structuredClone(receipt);
      });
    },
    close(){if(!closed){closed=true;resident=undefined;db.close();}}
  };
}


function migrationPaths(source,destination){
  const sourcePath=realpathSync(source),targetPath=path.resolve(destination);
  let targetReal;
  try{targetReal=realpathSync(targetPath);}catch(error){if(error.code!=="ENOENT")throw error;}
  if(sourcePath===targetPath||sourcePath===targetReal)throw new Error("Migration requires a separate destination");
  return {sourcePath,targetPath};
}
// Prepare an evolved instance at a separate destination. The source
// stays authoritative at its own revisions; this operation never switches
// a running service or asserts that later source updates were copied.
export async function prepareNativeStateStoreEvolution(oldModel,newModel,{mapping={},...proofOptions}={}){
  const {compileNativeApplicationModel}=await import("./native-projection.mjs");
  const fromModel=compileNativeApplicationModel(oldModel).state,toModel=compileNativeApplicationModel(newModel).state;
  const plan=compileNativeStateEvolution(fromModel,toModel,mapping);
  const proof=await verifyNativeStateEvolution(plan,proofOptions);
  return Object.freeze({plan,proof,stage:(source,destination,options)=>
    stagePreparedStateEvolution(source,destination,fromModel,toModel,plan,proof,options)});
}
export async function evolveNativeStateStore(source,destination,oldModel,newModel,{
  mapping={},sourceBackend,backend="tree",expectedRevision,expectedStateHash,preview=false,...proofOptions
}={}){
  const prepared=await prepareNativeStateStoreEvolution(oldModel,newModel,{mapping,...proofOptions});
  return prepared.stage(source,destination,{sourceBackend,backend,expectedRevision,expectedStateHash,preview});
}
function stagePreparedStateEvolution(source,destination,fromModel,toModel,plan,proof,{
  sourceBackend,backend="tree",expectedRevision,expectedStateHash,preview=false,metadataOnly=false
}={}){
  if(!["native","tree"].includes(backend))throw new Error("Unknown evolution destination backend");
  const {sourcePath,targetPath}=migrationPaths(source,destination);
  const from=openNativeStateStore(sourcePath,fromModel,{backend:sourceBackend});let to;
  try{
    if(metadataOnly&&!preview&&backend==="tree"&&from.prepareTypedEvolution){
      const token=from.prepareTypedEvolution(plan,{expectedRevision,expectedStateHash});
      try{
        to=openNativeStateStore(targetPath,toModel,{backend,treeLayout:token.pin.stateIdentity==="gs-code/native-state-tree-v1"?"ordinal":"anchored"});
        const {origin,reuse,execution,...target}=to.initializePreparedEvolution(token);
        return {schema:"gs-code/native-state-evolution-result-v1",origin,plan,proof,concreteAdmission:"validated",
          status:"staged",target,execution,...(reuse?{reuse}:{})};
      }finally{token.close();}
    }
    const pinned=from.snapshot();
    if(expectedRevision!==undefined&&expectedRevision!==pinned.revision)
      throw new NativeStateConflictError("Stale native state evolution revision; current="+pinned.revision);
    if(expectedStateHash!==undefined&&expectedStateHash!==pinned.stateHash)
      throw new NativeStateConflictError("Stale native state evolution fingerprint");
    const target={...evaluateNativeStateEvolution(plan,pinned.state),revision:pinned.revision+1};
    if(!Number.isSafeInteger(target.revision))throw new Error("Native runtime revision exhausted");
    const origin=nativeStateEvolutionOrigin(plan,pinned,target);
    const receipt={schema:"gs-code/native-state-evolution-result-v1",origin,plan,proof,concreteAdmission:"validated"};
    if(preview)return {...receipt,status:"preview",target};
    const treeLayout=pinned.stateIdentity==="gs-code/native-state-tree-v1"?"ordinal":undefined;
    to=openNativeStateStore(targetPath,toModel,{backend,treeLayout});
    let result,reuse;
    try{
      const token=backend==="tree"?from.prepareEvolutionReuse?.(plan,pinned):undefined;
      result=to.initializeEvolution(target,origin,token);
      // Reuse metrics describe this preparation, not its logical snapshot.
      if(result.reuse){({reuse,...result}=result);}
    }
    catch(error){
      // A repeated preparation may read the identical committed genesis.
      // An independently created or subsequently changed target is not
      // treated as the same prepared revision.
      if(!/already initialized/.test(error.message))throw error;
      result=to.snapshot();
      if(to.evolutionOrigin()?.id!==origin.id||result.revision!==target.revision||
        hashObject(result.state)!==hashObject(target.state))throw new Error("Destination state evolution differs from source");
    }
    return {...receipt,status:"staged",target:result,...(reuse?{reuse}:{})};
  }finally{try{to?.close();}finally{from.close();}}
}
// Legacy state stores retain only the latest state, not historical deltas.
// Preserve that exact revision and state fingerprint as the native genesis.
export function migrateNativeStateStore(source,destination,input,{backend="native"}={}){
  if(!["native","tree"].includes(backend))throw new Error("Unknown migration destination backend");
  const {sourcePath,targetPath}=migrationPaths(source,destination);
  const from=openNativeStateStore(sourcePath,input);let to;
  try{
    const snapshot=from.snapshot();
    to=openNativeStateStore(targetPath,input,{backend});
    let result;
    try{result=to.initializeSnapshot(snapshot);}
    catch(error){
      if(!/already initialized/.test(error.message))throw error;
      result=to.snapshot();
      if(result.revision!==snapshot.revision||result.modelHash!==snapshot.modelHash||
        (backend==="tree"?hashObject(result.state)!==hashObject(snapshot.state):result.stateHash!==snapshot.stateHash))
        throw new Error("Destination state differs from source");
    }
    return {status:"migrated",...result,...(backend==="tree"?{sourceStateHash:snapshot.stateHash}:{})};
  }finally{try{to?.close();}finally{from.close();}}
}

// --- Merged from src/native-state-store.mjs (GS-CODE-RETIRE-ROOT-MJS-MASS-CLUSTER-R12) ---
// State persistence uses the same atomic journal as program objects and
// relations. Recovery applies committed typed deltas, not operations.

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

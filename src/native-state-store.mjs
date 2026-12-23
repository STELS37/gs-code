// Durable runtime state, separate from the source/program object store.
// Writes and revision publication share one SQLite transaction.
import {createRequire} from "node:module";
import {realpathSync} from "node:fs";
import path from "node:path";
import {selectNativeStorageBackend} from "./native-storage-backend.mjs";
import {openNativeStateJournal} from "./native-state-journal.mjs";
import {openNativeStateTree} from "./native-state-tree.mjs";
import {compileNativeState,establishNativeState,prepareNativeStateRequest,nativeStateExecutionInfo,compileNativeStateEvolution,verifyNativeStateEvolution,evaluateNativeStateEvolution,nativeStateEvolutionOrigin,NativeStateConflictError} from "./native-state.mjs";
import {hashObject} from "./snapshot.mjs";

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

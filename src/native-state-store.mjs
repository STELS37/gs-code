// Durable runtime state, separate from the source/program object store.
// Writes and revision publication share one SQLite transaction.
import {createRequire} from "node:module";
import {realpathSync} from "node:fs";
import path from "node:path";
import {selectNativeStorageBackend} from "./native-storage-backend.mjs";
import {openNativeStateJournal} from "./native-state-journal.mjs";
import {compileNativeState,createNativeStateSession,prepareNativeStateRequest,nativeStateExecutionInfo,NativeStateConflictError} from "./native-state.mjs";
import {hashObject} from "./snapshot.mjs";

const require=createRequire(import.meta.url);
export function openNativeStateStore(path,input,{backend}={}){
  if(selectNativeStorageBackend(path,backend)==="native")return openNativeStateJournal(path,input);
  const {DatabaseSync}=require("node:sqlite");
  const model=compileNativeState(input),db=new DatabaseSync(path);
  const execution=nativeStateExecutionInfo(input)?input:model;
  let closed=false;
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
  function tx(write,fn){
    if(closed)throw new Error("Native state store closed");
    db.exec(write?"BEGIN IMMEDIATE":"BEGIN");
    try{const result=fn();db.exec("COMMIT");return result;}
    catch(error){db.exec("ROLLBACK");throw error;}
  }
  function read(){
    const h=header.get();
    if(!h)throw new Error("Native runtime state not initialized");
    if(h.format!==format||h.modelHash!==model.modelHash)throw new Error("Native runtime state model mismatch");
    if(!Number.isSafeInteger(h.revision)||h.revision<0)throw new Error("Invalid native runtime revision");
    const state=Object.fromEntries(values.all().map(r=>[r.name,JSON.parse(r.value)]));
    let checked;
    try{checked=createNativeStateSession(model,state).snapshot();}
    catch(error){throw new Error("Native runtime state data invalid: "+error.message,{cause:error});}
    if(checked.stateHash!==h.stateHash||hashObject([model.modelHash,state])!==h.stateHash)
      throw new Error("Native runtime state fingerprint mismatch");
    return {modelHash:h.modelHash,revision:h.revision,stateHash:h.stateHash,state:checked.state};
  }
  function prepare(request,head){
    if(request.expectedRevision!==head.revision)throw new NativeStateConflictError("Stale native runtime revision; current="+head.revision);
    if(request.expectedStateHash!==undefined&&request.expectedStateHash!==head.stateHash)
      throw new NativeStateConflictError("Stale native runtime state fingerprint");
    return prepareNativeStateRequest(execution,head.state,request);
  }
  return {
    initialize(initial){
      const snapshot=createNativeStateSession(model,initial).snapshot();
      return tx(true,()=>{
        if(header.get())throw new Error("Native runtime state already initialized");
        for(const [name,value] of Object.entries(snapshot.state))insertField.run(name,JSON.stringify(value));
        insertHead.run(format,snapshot.modelHash,0,snapshot.stateHash);
        return snapshot;
      });
    },
    snapshot(){return tx(false,read);},
    preview(request){return tx(false,()=>{
      const head=read();return {revision:head.revision,...prepare(request,head)};
    });},
    apply(request){
      return tx(true,()=>{
        const head=read(),result=prepare(request,head);
        if(result.status!=="ok")return {revision:head.revision,...result,writtenFields:0};
        const revision=head.revision+1;
        if(!Number.isSafeInteger(revision))throw new Error("Native runtime revision exhausted");
        const stateHash=hashObject([model.modelHash,result.after]);
        for(const item of result.changed){
          if(updateField.run(JSON.stringify(item.after),item.field).changes!==1)throw new Error("Missing native state field "+item.field);
        }
        if(updateHead.run(revision,stateHash,head.revision).changes!==1)throw new Error("Concurrent native runtime revision");
        return {status:"applied",modelHash:model.modelHash,revision,stateHash,state:result.after,
          changed:result.changed,effects:result.effects,writtenFields:result.changed.length,
          ...(result.stepsApplied!==undefined?{stepsApplied:result.stepsApplied,execution:result.execution}:{})};
      });
    },
    close(){if(!closed){closed=true;db.close();}}
  };
}


// Legacy state stores retain only the latest state, not historical deltas.
// Preserve that exact revision and state fingerprint as the native genesis.
export function migrateNativeStateStore(source,destination,input){
  const sourcePath=realpathSync(source),targetPath=path.resolve(destination);
  let targetReal;
  try{targetReal=realpathSync(targetPath);}catch(error){if(error.code!=="ENOENT")throw error;}
  if(sourcePath===targetPath||sourcePath===targetReal)throw new Error("Migration requires a separate destination");
  const from=openNativeStateStore(sourcePath,input);let to;
  try{
    const snapshot=from.snapshot();
    to=openNativeStateStore(targetPath,input,{backend:"native"});
    let result;
    try{result=to.initializeSnapshot(snapshot);}
    catch(error){
      if(!/already initialized/.test(error.message))throw error;
      result=to.snapshot();
      if(result.revision!==snapshot.revision||result.stateHash!==snapshot.stateHash)
        throw new Error("Destination state differs from source");
    }
    return {status:"migrated",...result};
  }finally{try{to?.close();}finally{from.close();}}
}

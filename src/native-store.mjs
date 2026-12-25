import path from "node:path";
import { createRequire } from "node:module";
import { realpathSync, statSync } from "node:fs";
import { openNativeProgramJournal } from "./native-program-journal.mjs";
import { encodeProgramObjects, decodeProgramObjects } from "./native-program-codec.mjs";
import { canonical, hashObject } from "./snapshot.mjs";
import { validateNativeProgram } from "./native-language.mjs";

// Content-addressed native program storage with atomic revision publication.
// SQLite is a transactional object store, not the source language. Objects
// reference immutable children by hash and are shared across revisions.

const encode=value=>JSON.stringify(canonical(value));
const require=createRequire(import.meta.url);

// Existing SQLite files retain their adapter. A new directory store uses
// native immutable revision packs, with the same public program API.
export function openNativeStore(path,options={}){
  const {backend,reuseFunctions=true,autoCompact=true,indexCheckpoints,indexCheckpointMinRecords,indexCheckpointMaxRatio,shareProgramExpressions,objectPages,compactLocations,sharedIndexMinObjects,authenticatedIndexPages,authenticatedSourceMinBytes,programCacheBytes,resources}=options;
  const selected=selectNativeStorageBackend(path,backend);
  if(selected==="native")return openNativeProgramJournal(path,{reuseFunctions,autoCompact,indexCheckpoints,indexCheckpointMinRecords,indexCheckpointMaxRatio,shareProgramExpressions,objectPages,compactLocations,sharedIndexMinObjects,authenticatedIndexPages,authenticatedSourceMinBytes,programCacheBytes,resources});
  const {DatabaseSync}=require("node:sqlite");
  const db=new DatabaseSync(path);
  let closed=false;
  try{
    db.exec("PRAGMA busy_timeout=5000; PRAGMA foreign_keys=ON; PRAGMA journal_mode=WAL; PRAGMA synchronous=FULL;");
    db.exec(`
      CREATE TABLE IF NOT EXISTS gs_native_meta (id INTEGER PRIMARY KEY CHECK(id=1), format TEXT NOT NULL);
      INSERT OR IGNORE INTO gs_native_meta VALUES (1,'gs-code/native-store-v1');
      CREATE TABLE IF NOT EXISTS gs_native_objects (
        hash TEXT PRIMARY KEY, body TEXT NOT NULL
      ) WITHOUT ROWID;
      CREATE TABLE IF NOT EXISTS gs_native_revisions (
        revision INTEGER PRIMARY KEY CHECK(revision>=0),
        parent INTEGER REFERENCES gs_native_revisions(revision),
        root TEXT NOT NULL REFERENCES gs_native_objects(hash),
        semantic_hash TEXT NOT NULL
      );
    `);
    if(db.prepare("SELECT format FROM gs_native_meta WHERE id=1").get()?.format!=="gs-code/native-store-v1")
      throw new Error("Unsupported native store format");
  }catch(e){db.close();throw e;}
  const insert=db.prepare("INSERT OR IGNORE INTO gs_native_objects(hash,body) VALUES (?,?)");
  const select=db.prepare("SELECT body FROM gs_native_objects WHERE hash=?");
  const headQuery=db.prepare("SELECT revision,parent,root,semantic_hash AS semanticHash FROM gs_native_revisions ORDER BY revision DESC LIMIT 1");
  const revisionQuery=db.prepare("SELECT revision,parent,root,semantic_hash AS semanticHash FROM gs_native_revisions WHERE revision=?");
  const append=db.prepare("INSERT INTO gs_native_revisions(revision,parent,root,semantic_hash) VALUES (?,?,?,?)");
  const dataVersion=db.prepare("PRAGMA data_version");
  let knownFunctions=new Map(),knownVersion=null;
  const assertOpen=()=>{if(closed)throw new Error("Native store closed");};
  function transaction(fn){
    assertOpen();db.exec("BEGIN IMMEDIATE");
    try{const result=fn();db.exec("COMMIT");return result;}
    catch(e){db.exec("ROLLBACK");throw e;}
  }
  function persist(program){
    const version=dataVersion.get().data_version;
    const prior=reuseFunctions&&version===knownVersion?knownFunctions:new Map();
    const result=encodeProgramObjects(program,(hash,value)=>{
      const body=encode(value),changed=insert.run(hash,body).changes;
      if(!changed&&select.get(hash)?.body!==body)throw new Error("Native object collision or corruption "+hash);
      return !!changed;
    },prior);
    return {...result,version};
  }
  function remember(publication){
    knownFunctions=publication.refs;knownVersion=publication.version;
    return publication.result;
  }
  function read(row){
    return decodeProgramObjects(row,hash=>{
      const record=select.get(hash);return record?JSON.parse(record.body):undefined;
    });
  }
  return {
    initialize(input,{moduleLayout}={}){
      if(moduleLayout!==undefined)throw new Error("Module layout storage requires the native directory backend");
      const program=validateNativeProgram(input);
      return remember(transaction(()=>{
        if(headQuery.get())throw new Error("Native store already initialized");
        const {saved,refs,version}=persist(program);
        append.run(0,null,saved.root,program.semanticHash);
        return {refs,version,result:{revision:0,...saved,semanticHash:program.semanticHash}};
      }));
    },
    head(){assertOpen();const row=headQuery.get();return row?read(row):null;},
    checkout(revision){assertOpen();return read(revisionQuery.get(revision));},
    commit(expectedRevision,input){
      const program=validateNativeProgram(input);
      return remember(transaction(()=>{
        const head=headQuery.get();
        if(!head||head.revision!==expectedRevision){
          const error=new Error("Stale native store revision; current="+(head?.revision??"none"));
          error.code="GS_NATIVE_STALE_REVISION";throw error;
        }
        const {saved,refs,version}=persist(program),revision=head.revision+1;
        append.run(revision,head.revision,saved.root,program.semanticHash);
        return {refs,version,result:{revision,...saved,semanticHash:program.semanticHash}};
      }));
    },
    stats(){
      assertOpen();
      return {objects:db.prepare("SELECT count(*) AS n FROM gs_native_objects").get().n,
        revisions:db.prepare("SELECT count(*) AS n FROM gs_native_revisions").get().n,
        headRevision:headQuery.get()?.revision??null};
    },
    close(){if(!closed){closed=true;db.close();}}
  };
}


// Copy a stable historical prefix into the native backend. Resume only
// after establishing that every existing destination revision is identical.
export function migrateNativeStore(source,destination){
  const sourcePath=realpathSync(source),destinationPath=path.resolve(destination);
  let destinationReal;
  try{destinationReal=realpathSync(destinationPath);}catch(error){if(error.code!=="ENOENT")throw error;}
  if(sourcePath===destinationPath||sourcePath===destinationReal)throw new Error("Migration requires a separate destination");
  const from=openNativeStore(sourcePath);let to;
  try{
    const sourceHead=from.stats().headRevision;
    if(sourceHead===null)throw new Error("Source program store not initialized");
    to=openNativeStore(destinationPath,{backend:"native"});
    const destinationHead=to.stats().headRevision??-1;
    if(destinationHead>sourceHead)throw new Error("Destination history differs from source");
    // Layout is historical metadata, independent of a revision's graph root.
    // Compare or copy only the new anchor, not the inherited full layout,
    // on each revision. Legacy SQLite stores do not contain module ownership.
    const transition=(store,revision)=>store.moduleLayoutRevision
      ? (store.moduleLayoutRevision(revision)===revision?store.moduleLayout(revision):undefined)
      : (revision===0?store.moduleLayout?.():undefined);
    const sameLayout=(a,b)=>a===b||(a!==undefined&&b!==undefined&&hashObject(a)===hashObject(b));
    let reusedRevisions=0,migratedRevisions=0;
    for(let revision=0;revision<=sourceHead;revision++){
      const original=from.checkout(revision),receipt=from.revisionReceipt?.(revision);
      const moduleLayout=transition(from,revision);
      if(revision<=destinationHead){
        if(!sameLayout(transition(to,revision),moduleLayout))
          throw new Error("Destination module layout differs from source at revision "+revision);
        const existing=to.checkout(revision);
        if(existing.root!==original.root||existing.program.semanticHash!==original.program.semanticHash||
          hashObject(to.revisionReceipt(revision)??null)!==hashObject(receipt??null))
          throw new Error("Destination history differs at revision "+revision);
        reusedRevisions++;
      }else{
        if(revision>0&&moduleLayout!==undefined&&!to.moduleLayoutRevision)
          throw new Error("Destination does not support revisioned module ownership");
        const result=revision===0?to.initialize(original.program,{moduleLayout}):
          to.commit(revision-1,original.program,receipt,moduleLayout===undefined?undefined:{moduleLayout});
        if(result.root!==original.root||result.semanticHash!==original.program.semanticHash||result.revision!==revision)
          throw new Error("Native migration fingerprint mismatch at revision "+revision);
        if(!sameLayout(transition(to,revision),moduleLayout))
          throw new Error("Native migration module layout mismatch at revision "+revision);
        migratedRevisions++;
      }
    }
    let memoryRecords=0,reclamation;
    if(from.agentMemory){
      const targetMemory=to.agentMemory(),sourceMemory=from.agentMemory();
      const ensureRetainedPrefix=()=>{
        if((from.memoryRetentionRevision?.()??0)>sourceHead){
          const error=new Error("Source memory retention advanced beyond the migration revision; retry against its new head");
          error.code="GS_NATIVE_STALE_REVISION";throw error;
        }
      };
      ensureRetainedPrefix();
      for(const record of sourceMemory.records({throughRevision:sourceHead})){
        const id=record.kind==="task"?targetMemory.putTask(record):targetMemory.putHandoff(record);
        if(id!==record.id)throw new Error("Native migration memory fingerprint mismatch");
        memoryRecords++;
      }
      const forgottenTaskHandoffs=sourceMemory.forgottenHandoffLinks();
      ensureRetainedPrefix();
      const reclaimed=targetMemory.reclaim({forgottenTaskHandoffs});
      if(reclaimed.status!=="unchanged")reclamation=reclaimed;
    }
    return {status:"migrated",sourceRevision:sourceHead,headRevision:to.stats().headRevision,
      reusedRevisions,migratedRevisions,objects:to.stats().objects,...(from.agentMemory?{memoryRecords}:{}),
      ...(reclamation?{reclamation}:{})};
  }finally{try{to?.close();}finally{from.close();}}
}

// --- merged from src/native-storage-backend.mjs (R8) ---
// Shared storage adapter selection. Existing files retain their format;
// new directory stores use the native journal without loading SQLite.
export function selectNativeStorageBackend(path,backend){
  if(backend!==undefined&&backend!=="native"&&backend!=="sqlite")throw new Error("Unknown native store backend");
  let existing;
  if(path!==":memory:")try{existing=statSync(path);}catch(error){if(error.code!=="ENOENT")throw error;}
  return backend??(existing?.isDirectory()?"native":existing?.isFile()||path===":memory:"||/\.(sqlite3?|db)$/i.test(path)?"sqlite":"native");
}

// Durable semantic intent and handoff records, independent of disposable
// proof memoization. A handoff stores a delta, not a duplicate program or
// verification report. Its mathematical evidence is reconstructed on resume.
import {statSync} from "node:fs";
import {deflateRawSync,inflateRawSync} from "node:zlib";
import path from "node:path";
import {hashObject} from "./snapshot.mjs";
import {openNativeJournal,NativeJournalConflict} from "./native-journal.mjs";
import {createNativeMemoryFragments,createMemoryReplayCache} from "./native-memory-fragments.mjs";

const indexSchema="gs-code/native-agent-memory-index-v1";
const hash=s=>typeof s==="string"&&/^[a-f0-9]{64}$/.test(s);
const rev=n=>Number.isSafeInteger(n)&&n>=0;
const fail=message=>{throw new Error("GS agent memory "+message);};
const exists=file=>{try{return statSync(file);}catch(e){if(e.code==="ENOENT")return undefined;throw e;}};
export const nativeTaskId=(revision,baseline,goalsHash)=>hashObject(["gs-code/native-task-v1",revision,baseline,goalsHash]);
function describe(record){
  const {kind,id,revision,baseline}=record;
  if(kind==="task")return {kind,id,revision,baseline,goalsHash:record.goalsHash,
    functions:[...new Set(record.goals.map(g=>g.function))],goalCount:record.goals.length};
  return {kind,id,revision,baseline,candidate:record.candidate,taskId:record.taskId,
    functions:[...new Set(record.operations.map(o=>o.target.function))],operationCount:record.operations.length};
}
function validate(record){
  if(!record||!hash(record.id)||!rev(record.revision)||!hash(record.baseline))fail("invalid record");
  if(record.kind==="task"){
    if(!hash(record.goalsHash)||!Array.isArray(record.goals)||!record.goals.length||
      record.goals.some(g=>typeof g?.function!=="string")||
      record.id!==nativeTaskId(record.revision,record.baseline,record.goalsHash))fail("invalid task identity");
  }else if(record.kind==="handoff"){
    const {id,...body}=record;
    if(id!==hashObject(["gs-code/native-handoff-v1",body])||!hash(record.candidate)||
      !Array.isArray(record.operations)||record.operations.some(o=>typeof o?.target?.function!=="string")||
      record.taskId!==undefined&&!hash(record.taskId)||
      record.intendedChanges!==undefined&&(!Array.isArray(record.intendedChanges)||record.intendedChanges.some(n=>typeof n!=="string")))
      fail("invalid handoff identity");
  }else fail("unknown record kind");
  return record;
}
export function openNativeAgentMemory(directory,{projectIdentity,revisionHash,handoffSnapshot,autoCompact=true,deduplicateFragments=true,indexCheckpoints=true,indexCheckpointMinRecords=256,indexCheckpointMaxRatio=0.5}){
  const root=path.resolve(directory),identity=hashObject(["gs-code/native-agent-memory-v1",projectIdentity]);
  const index=new Map(),byRevision=new Map(),byFunction=new Map(),byKind=new Map(),byGoal=new Map(),byTask=new Map();
  const fragments=createNativeMemoryFragments();
  if(!rev(indexCheckpointMinRecords)||indexCheckpointMinRecords<1||!Number.isFinite(indexCheckpointMaxRatio)||indexCheckpointMaxRatio<=0)
    fail("invalid index checkpoint configuration");
  let journal,head,closed=false,poisoned=false,lastReplay,indexRecovery,restoredPrefix;
  function addIndex(map,key,id){
    if(!map.has(key))map.set(key,new Set());
    map.get(key).add(id);
  }
  function clearIndexes(){
    index.clear();byRevision.clear();byFunction.clear();byKind.clear();byGoal.clear();byTask.clear();
    fragments.reset();restoredPrefix=undefined;
  }
  function indexSummary(summary,sequence,restored=false){
    const {kind,revision,baseline,taskId,functions}=summary;
    if(!rev(revision)||!hash(baseline)||!Array.isArray(functions)||
      functions.some(n=>typeof n!=="string")||new Set(functions).size!==functions.length||
      sequence!==index.size+1)fail("invalid index summary");
    if(kind==="task"){
      if(!hash(summary.goalsHash)||!rev(summary.goalCount)||summary.goalCount<1||
        summary.goalCount<functions.length||!functions.length||taskId!==undefined)fail("invalid task index summary");
      if(restored){
        const derived=nativeTaskId(revision,baseline,summary.goalsHash);
        if(summary.id!==undefined&&summary.id!==derived)fail("invalid indexed task identity");
        summary.id=derived;
      }
    }else if(kind==="handoff"){
      if(!hash(summary.candidate)||!rev(summary.operationCount)||summary.operationCount<functions.length||
        taskId!==undefined&&!hash(taskId))fail("invalid handoff index summary");
    }else fail("unknown index summary kind");
    const id=summary.id;
    if(!hash(id))fail("invalid index identity");
    if(revisionHash(revision)!==baseline)fail("record baseline differs from program history");
    if(index.has(id))fail("duplicate durable record");
    const task=taskId===undefined?undefined:index.get(taskId)?.summary;
    if(taskId!==undefined&&(task?.kind!=="task"||task.revision>revision))fail("missing or incompatible referenced task");
    if(kind==="handoff"){
      if(restored&&summary.goalsHash!==undefined&&summary.goalsHash!==task?.goalsHash)fail("invalid indexed handoff goal identity");
      if(task)summary.goalsHash=task.goalsHash;
    }
    index.set(id,{sequence,summary});
    addIndex(byRevision,revision,id);
    addIndex(byKind,kind,id);
    if(summary.goalsHash)addIndex(byGoal,summary.goalsHash,id);
    if(kind==="task"||taskId)addIndex(byTask,taskId??id,id);
    for(const name of functions)addIndex(byFunction,name,id);
  }
  function indexRecord(record,sequence){
    validate(record);indexSummary(describe(record),sequence);
  }
  function restoreIndex(checkpoint){
    const {payload}=checkpoint;
    if(payload?.schema!==indexSchema||!hash(payload.sourceDigest)||!rev(payload.rawBytes)||
      payload.rawBytes<1||typeof payload.compressed!=="string")fail("invalid index checkpoint");
    const source=journal.prefixDigest(checkpoint.head.revision);
    if(source.digest!==payload.sourceDigest)fail("index checkpoint source digest mismatch");
    const raw=inflateRawSync(Buffer.from(payload.compressed,"base64"),{maxOutputLength:payload.rawBytes});
    if(raw.length!==payload.rawBytes)fail("invalid index checkpoint length");
    const snapshot=JSON.parse(raw.toString("utf8")),summaries=snapshot.summaries;
    if(!Array.isArray(summaries)||summaries.length!==checkpoint.head.revision)fail("invalid index checkpoint rows");
    for(let i=0;i<summaries.length;i++)indexSummary(summaries[i],i+1,true);
    fragments.restore(snapshot.fragments,summaries);
    head=checkpoint.head;restoredPrefix={revision:head.revision,digest:source.digest};
    indexRecovery={status:"reused",revision:head.revision,sourceBytes:source.bytes,sourceFiles:source.physicalFiles};
  }
  function saveIndex(source){
    // Check the same physical prefix before and after validated replay.
    // A concurrently repacked slot or any byte change makes this cache
    // ineligible, not the underlying journal invalid.
    const after=journal.prefixDigest(head.revision);
    if(after.digest!==source.digest||restoredPrefix&&
      journal.prefixDigest(restoredPrefix.revision).digest!==restoredPrefix.digest)return;
    const summaries=[...index.values()].map(({summary})=>{
      // Derived identities are reconstructed, not redundantly stored.
      if(summary.kind==="task"){const {id,...rest}=summary;return rest;}
      const {goalsHash,...rest}=summary;return rest;
    });
    const raw=Buffer.from(JSON.stringify({summaries,fragments:fragments.snapshot()}),"utf8");
    const payload={schema:indexSchema,sourceDigest:source.digest,rawBytes:raw.length,
      compressed:deflateRawSync(raw).toString("base64")};
    // A derived acceleration structure is useful only while its physical
    // cost remains a fraction of the verified history.
    const storedBytes=Buffer.byteLength(JSON.stringify(payload))+512;
    if(storedBytes>source.bytes*indexCheckpointMaxRatio){
      if(!indexRecovery)indexRecovery={status:"not-beneficial",revision:head.revision,estimatedBytes:storedBytes};
      return;
    }
    const saved=journal.checkpoint(head,payload);
    if(!saved.superseded)indexRecovery={status:"created",revision:head.revision,sourceBytes:source.bytes,
      sourceFiles:source.physicalFiles,checkpointBytes:journal.checkpointStorage().storedBytes};
  }
  function refresh(create=false){
    if(closed)fail("closed");
    if(poisoned)fail("requires reopening");
    let checkpointSource,checkpointRevision,opened=false;
    if(!journal){
      if(!create&&!exists(path.join(root,"commits","0000000000000000.json")))return;
      journal=openNativeJournal(root,{kind:"agent-memory",identity,autoCompact,...(create?{initial:{schema:"gs-code/native-agent-memory-v1"}}:{})});
      const genesis=journal.takeGenesisPayload();
      if(genesis?.schema!=="gs-code/native-agent-memory-v1")fail("invalid genesis");
      head=journal.genesis;opened=true;
      if(indexCheckpoints){
        try{
          const checkpoint=journal.latestCheckpoint();
          if(checkpoint){checkpointRevision=checkpoint.head.revision;restoreIndex(checkpoint);}
        }catch(error){
          clearIndexes();head=journal.genesis;
          indexRecovery={status:"rejected",reason:String(error.message??error)};
        }
        const target=journal.openedRevision;
        const minimum=Math.max(indexCheckpointMinRecords,Math.ceil(head.revision/2));
        if(target>=(checkpointRevision??-1)+1&&target-head.revision>=minimum){
          try{checkpointSource=journal.prefixDigest(target);}
          catch(error){if(!indexRecovery)indexRecovery={status:"unavailable",reason:String(error.message??error)};}
        }
      }
    }
    const restoredRecords=opened?head.revision:0;
    let replayed=0;
    const cache=createMemoryReplayCache();
    try{
      for(let entry=journal.next(head);entry;entry=journal.next(head)){
        const record=fragments.decode(entry.payload,entry.revision,journal.read,cache);
        indexRecord(record,entry.revision);
        fragments.observe(entry.payload,record,entry.revision,cache);
        head=journal.cursor(entry);replayed++;
      }
      if(replayed)journal.sync();
      if(replayed||opened)lastReplay={records:replayed,...cache.stats(),...(restoredRecords?{restoredRecords}:{})};
    }catch(error){poisoned=true;throw error;}
    if(checkpointSource&&head.revision===journal.openedRevision){
      try{saveIndex(checkpointSource);}
      catch(error){
        const reason=String(error.message??error);
        if(indexRecovery)indexRecovery={...indexRecovery,maintenanceError:reason};
        else indexRecovery={status:"unavailable",reason};
      }
    }
  }
  function read(id,cache){
    const entry=index.get(id);
    if(!entry)return undefined;
    const stored=journal.read(entry.sequence);
    if(!stored)fail("missing durable record");
    const record=fragments.decode(stored.payload,entry.sequence,journal.read,cache);
    cache?.remember(entry.sequence,stored.payload);
    validate(record);
    if(record.id!==id)fail("record identity mismatch");
    const actual=describe(record);
    if(actual.kind==="handoff"&&actual.taskId)actual.goalsHash=index.get(actual.taskId)?.summary.goalsHash;
    if(hashObject(actual)!==hashObject(entry.summary))fail("record summary mismatch");
    return cache?structuredClone(record):record;
  }
  function put(record){
    validate(record);refresh(true);
    if(revisionHash(record.revision)!==record.baseline)fail("unknown record baseline");
    if(record.taskId!==undefined){
      const task=index.get(record.taskId)?.summary;
      if(task?.kind!=="task"||task.revision>record.revision)fail("unknown or incompatible handoff task");
    }
    for(let attempt=0;attempt<16;attempt++){
      if(index.has(record.id)){
        const old=read(record.id);
        if(hashObject(old)!==hashObject(record))fail("conflicting record identity");
        return record.id;
      }
      const payload=deduplicateFragments?fragments.encode(record):record;
      // A restored dictionary is a derived acceleration structure. Check
      // every reference it selects against the authoritative record before
      // allowing it to influence a new durable publication.
      if(restoredPrefix&&Array.isArray(payload))fragments.decode(payload,head.revision+1,journal.read);
      let entry;
      try{entry=journal.append(head,payload);}
      catch(error){if(error instanceof NativeJournalConflict){refresh();continue;}throw error;}
      try{
        indexRecord(record,entry.revision);fragments.observe(entry.payload,record,entry.revision);
        head=journal.cursor(entry);return record.id;
      }catch(error){poisoned=true;throw error;}
    }
    fail("concurrent writes require retry");
  }
  return Object.freeze({
    putTask({revision,baseline,goalsHash,goals}){
      return put({kind:"task",id:nativeTaskId(revision,baseline,goalsHash),revision,baseline,goalsHash,goals});
    },
    putHandoff({revision,baseline,candidate,taskId,operations,intendedChanges}){
      const body={kind:"handoff",revision,baseline,candidate,operations,
        ...(taskId!==undefined?{taskId}:{}),...(intendedChanges!==undefined?{intendedChanges}:{})};
      return put({...body,id:hashObject(["gs-code/native-handoff-v1",body])});
    },
    get(id){if(!hash(id))fail("invalid identity");refresh();return read(id);},
    list({kind,revision,functionName,goalsHash,taskId,state,offset=0,limit=32}={}){
      if(!rev(offset)||!rev(limit)||revision!==undefined&&!rev(revision)||
        kind!==undefined&&!["task","handoff"].includes(kind)||
        state!==undefined&&(!["pending","integrated"].includes(state)||kind==="task")||
        functionName!==undefined&&typeof functionName!=="string"||
        goalsHash!==undefined&&!hash(goalsHash)||taskId!==undefined&&!hash(taskId))fail("invalid query");
      refresh();
      const filters=[];
      if(kind!==undefined)filters.push(byKind.get(kind)??new Set());
      if(revision!==undefined)filters.push(byRevision.get(revision)??new Set());
      if(functionName!==undefined)filters.push(byFunction.get(functionName)??new Set());
      if(goalsHash!==undefined)filters.push(byGoal.get(goalsHash)??new Set());
      if(taskId!==undefined)filters.push(byTask.get(taskId)??new Set());
      filters.sort((a,b)=>a.size-b.size);
      const snapshot=handoffSnapshot?.(),records=[];let total=0;
      for(const id of filters[0]??index.keys()){
        if(!filters.every(set=>set.has(id)))continue;
        const summary=index.get(id).summary;
        const receipt=summary.kind==="handoff"?snapshot?.receipt(id):undefined;
        const lifecycle=summary.kind==="handoff"?(receipt?"integrated":"pending"):undefined;
        if(state!==undefined&&state!==lifecycle)continue;
        if(total++>=offset&&records.length<limit)records.push(structuredClone({...summary,
          ...(lifecycle?{state:lifecycle}:{}),...(receipt?{acceptedRevision:receipt.revision}:{})}));
      }
      return {records,total,offset,remaining:Math.max(0,total-offset-records.length),memoryRevision:head?.revision??0,
        ...(snapshot?{headRevision:snapshot.revision}:{})};
    },
    fragmentStats(){refresh();return {...fragments.stats(),...(lastReplay?{lastReplay}:{}),...(indexRecovery?{indexRecovery}:{})};},
    storage(){
      refresh();
      return journal?{revision:head.revision,...journal.storage(head.revision),indexCheckpoint:journal.checkpointStorage()}:
        {revision:null,entries:0,physicalFiles:0,storedBytes:0,allocatedBytes:0,packAnchors:0,indexCheckpoint:{files:0,storedBytes:0,allocatedBytes:0}};
    },
    compact(){
      refresh();
      if(journal)return journal.compact(head);
      const empty={entries:0,physicalFiles:0,storedBytes:0,allocatedBytes:0,packAnchors:0};
      return {revision:null,packed:0,alreadyPacked:0,notBeneficial:0,before:empty,after:empty};
    },
    *records({throughRevision=Number.MAX_SAFE_INTEGER}={}){
      if(!rev(throughRevision))fail("invalid export revision");
      refresh();
      const end=head?.revision??0,cache=createMemoryReplayCache();
      for(const [id,{sequence,summary}] of index){
        if(sequence>end)break;
        if(summary.revision<=throughRevision)yield read(id,cache);
      }
    },
    close(){closed=true;clearIndexes();journal=undefined;head=undefined;}
  });
}

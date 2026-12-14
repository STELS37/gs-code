// Durable semantic intent and handoff records, independent of disposable
// proof memoization. A handoff stores a delta, not a duplicate program or
// verification report. Its mathematical evidence is reconstructed on resume.
import {statSync} from "node:fs";
import path from "node:path";
import {hashObject} from "./snapshot.mjs";
import {openNativeJournal,NativeJournalConflict} from "./native-journal.mjs";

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
export function openNativeAgentMemory(directory,{projectIdentity,revisionHash,handoffSnapshot,autoCompact=true}){
  const root=path.resolve(directory),identity=hashObject(["gs-code/native-agent-memory-v1",projectIdentity]);
  const index=new Map(),byRevision=new Map(),byFunction=new Map(),byKind=new Map(),byGoal=new Map(),byTask=new Map();
  let journal,head,closed=false;
  function addIndex(map,key,id){
    if(!map.has(key))map.set(key,new Set());
    map.get(key).add(id);
  }
  function indexRecord(record,sequence){
    validate(record);
    if(revisionHash(record.revision)!==record.baseline)fail("record baseline differs from program history");
    if(index.has(record.id))fail("duplicate durable record");
    const task=record.taskId===undefined?undefined:index.get(record.taskId)?.summary;
    if(record.taskId!==undefined&&(task?.kind!=="task"||task.revision>record.revision))fail("missing or incompatible referenced task");
    const summary=describe(record);
    if(task)summary.goalsHash=task.goalsHash;
    index.set(record.id,{sequence,summary});
    addIndex(byRevision,record.revision,record.id);
    addIndex(byKind,record.kind,record.id);
    if(summary.goalsHash)addIndex(byGoal,summary.goalsHash,record.id);
    if(record.kind==="task"||record.taskId)addIndex(byTask,record.taskId??record.id,record.id);
    for(const name of summary.functions)addIndex(byFunction,name,record.id);
  }
  function refresh(create=false){
    if(closed)fail("closed");
    if(!journal){
      if(!create&&!exists(path.join(root,"commits","0000000000000000.json")))return;
      journal=openNativeJournal(root,{kind:"agent-memory",identity,autoCompact,...(create?{initial:{schema:"gs-code/native-agent-memory-v1"}}:{})});
      const genesis=journal.takeGenesisPayload();
      if(genesis?.schema!=="gs-code/native-agent-memory-v1")fail("invalid genesis");
      head=journal.genesis;
    }
    let replayed=0;
    for(let entry=journal.next(head);entry;entry=journal.next(head)){
      indexRecord(entry.payload,entry.revision);head=journal.cursor(entry);replayed++;
    }
    if(replayed)journal.sync();
  }
  function read(id){
    const entry=index.get(id);
    if(!entry)return undefined;
    const record=journal.read(entry.sequence)?.payload;
    validate(record);
    if(record.id!==id)fail("record identity mismatch");
    return record;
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
      let entry;
      try{entry=journal.append(head,record);}
      catch(error){if(error instanceof NativeJournalConflict){refresh();continue;}throw error;}
      indexRecord(entry.payload,entry.revision);head=journal.cursor(entry);return record.id;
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
    storage(){
      refresh();
      return journal?{revision:head.revision,...journal.storage(head.revision)}:
        {revision:null,entries:0,physicalFiles:0,storedBytes:0,allocatedBytes:0,packAnchors:0};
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
      const end=head?.revision??0;
      for(const [id,{sequence,summary}] of index){
        if(sequence>end)break;
        if(summary.revision<=throughRevision)yield read(id);
      }
    },
    close(){closed=true;index.clear();byRevision.clear();byKind.clear();byFunction.clear();byGoal.clear();byTask.clear();journal=undefined;head=undefined;}
  });
}

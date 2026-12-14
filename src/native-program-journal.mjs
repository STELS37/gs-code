// Native program store: immutable content-addressed objects published in
// revision packs by the shared filesystem journal. No SQLite dependency.
// Packs are atomic publication units; a hash is stored only at its first
// committed occurrence. Resident indexes retain locations, not object bodies.
import {statSync} from "node:fs";
import path from "node:path";
import {hashObject} from "./snapshot.mjs";
import {validateNativeProgram} from "./native-language.mjs";
import {openNativeAgentMemory,nativeTaskId} from "./native-agent-memory.mjs";
import {openNativeJournal,NativeJournalConflict} from "./native-journal.mjs";
import {encodeProgramObjects,decodeProgramObjects,isNativeObjectHash} from "./native-program-codec.mjs";

const kind="program-objects",identity=hashObject("gs-code/native-program-journal-v1");
const exists=file=>{try{return statSync(file);}catch(error){if(error.code==="ENOENT")return undefined;throw error;}};
const stale=revision=>{
  const e=new Error("Stale native store revision; current="+(revision??"none"));
  e.code="GS_NATIVE_STALE_REVISION";return e;
};
export function openNativeProgramJournal(directory,{reuseFunctions=true}={}){
  const root=path.resolve(directory);
  const status=exists(root);
  if(status&&!status.isDirectory())throw new Error("Native program journal requires a directory");
  const locations=new Map(),rows=[],receipts=new Map(),handoffReceipts=new Map(),receiptByRevision=new Map();
  let journal,head,decoded,memory,knownFunctions=new Map(),closed=false,poisoned=false;
  const assertOpen=()=>{
    if(closed)throw new Error("Native store closed");
    if(poisoned)throw new Error("Native program store requires reopening");
  };
  function validReceipt(receipt,revision){
    if(!receipt||!["proven","failed","unknown","unchecked"].includes(receipt.programStatus)||
      !["preserved","changed","not-established"].includes(receipt.behaviorStatus)||
      receipt.handoffId!==undefined&&!isNativeObjectHash(receipt.handoffId))
      throw new Error("Invalid native acceptance receipt");
    // Task-free edits also have a durable receipt, tied to the same atomic
    // publication. Historical task receipts retain their original format.
    if(receipt.taskId===undefined){
      if(!isNativeObjectHash(receipt.handoffId)||
        ["goalsHash","baselineRevision","baseline","taskStatus"].some(k=>Object.hasOwn(receipt,k)))
        throw new Error("Invalid native handoff receipt");
    }else if(!isNativeObjectHash(receipt.taskId)||!isNativeObjectHash(receipt.goalsHash)||
      !Number.isSafeInteger(receipt.baselineRevision)||receipt.baselineRevision<0||receipt.baselineRevision>=revision||
      rows[receipt.baselineRevision]?.semanticHash!==receipt.baseline||
      nativeTaskId(receipt.baselineRevision,receipt.baseline,receipt.goalsHash)!==receipt.taskId||
      !["proven","failed","not-established"].includes(receipt.taskStatus))
      throw new Error("Invalid native task receipt");
  }
  function index(payload,revision){
    if(!payload||!isNativeObjectHash(payload.root)||!isNativeObjectHash(payload.semanticHash)||
      !Array.isArray(payload.objects))throw new Error("Invalid native program pack");
    const staged=new Set();
    for(const item of payload.objects){
      if(!Array.isArray(item)||item.length!==2)throw new Error("Invalid native program object entry");
      const [hash,value]=item;
      if(!isNativeObjectHash(hash)||hashObject(value)!==hash)throw new Error("Native object fingerprint mismatch "+hash);
      if(staged.has(hash)||locations.has(hash))throw new Error("Duplicate native object "+hash);
      staged.add(hash);
    }
    if(!locations.has(payload.root)&&!staged.has(payload.root))throw new Error("Missing native revision root");
    if(payload.receipt!==undefined)validReceipt(payload.receipt,revision);
    const row=Object.freeze({revision,parent:revision===0?null:revision-1,root:payload.root,semanticHash:payload.semanticHash});
    for(const hash of staged)locations.set(hash,revision);
    rows.push(row);
    if(payload.receipt){
      const receipt=Object.freeze({...payload.receipt,revision,semanticHash:payload.semanticHash});
      if(receipt.taskId!==undefined){
        if(!receipts.has(receipt.taskId))receipts.set(receipt.taskId,[]);
        receipts.get(receipt.taskId).push(receipt);
      }
      if(receipt.handoffId!==undefined){
        if(!handoffReceipts.has(receipt.handoffId))handoffReceipts.set(receipt.handoffId,[]);
        handoffReceipts.get(receipt.handoffId).push(receipt);
      }
      receiptByRevision.set(revision,receipt);
    }
    return row;
  }
  function attach(opened){
    journal=opened;head=journal.genesis;
    index(journal.takeGenesisPayload(),0);
  }
  function refresh(){
    assertOpen();
    try{
      if(!journal){
        if(!exists(path.join(root,"commits","0000000000000000.json")))return;
        attach(openNativeJournal(root,{kind,identity}));
      }
      let replayed=0;
      for(let entry=journal.next(head);entry;entry=journal.next(head)){
        index(entry.payload,entry.revision);head=journal.cursor(entry);replayed++;
      }
      if(replayed)journal.sync();
    }catch(error){poisoned=true;throw error;}
  }
  function prepare(program){
    const objects=[];
    const encoded=encodeProgramObjects(program,(hash,value)=>{
      if(locations.has(hash))return false;
      objects.push([hash,value]);return true;
    },reuseFunctions?knownFunctions:new Map());
    const {root}=encoded.saved;
    return {...encoded,payload:{root,semanticHash:program.semanticHash,objects}};
  }
  function read(row,remember=false){
    if(!row)throw new Error("Native store revision not found");
    if(decoded?.revision===row.revision)return decoded;
    const packs=new Map();
    const loaded=decodeProgramObjects(row,hash=>{
      const revision=locations.get(hash);
      if(revision===undefined||revision>row.revision)return undefined;
      if(!packs.has(revision)){
        const entry=journal.read(revision);
        if(!entry)throw new Error("Missing native program pack "+revision);
        packs.set(revision,new Map(entry.payload.objects));
      }
      return packs.get(revision).get(hash);
    },{
      prior:remember?decoded?.program:undefined,
      onFunctions:remember?refs=>{knownFunctions=refs;}:undefined
    });
    if(remember)decoded=Object.freeze(loaded);
    return loaded;
  }
  function remember(prepared,program,revision){
    knownFunctions=prepared.refs;
    decoded=Object.freeze({revision,parent:revision===0?null:revision-1,root:prepared.saved.root,program});
    return {revision,...prepared.saved,semanticHash:program.semanticHash};
  }
  refresh();
  return {
    initialize(input){
      refresh();
      if(journal)throw new Error("Native store already initialized");
      const program=validateNativeProgram(input),prepared=prepare(program);
      // The existing journal constructor resolves concurrent genesis creation
      // by comparing the canonical initial payload. Identical creation is
      // idempotent; a different genesis cannot overwrite the winner.
      try{
        attach(openNativeJournal(root,{kind,identity,initial:prepared.payload}));
        return remember(prepared,program,0);
      }catch(error){poisoned=true;throw error;}
    },
    head(){refresh();return head?read(rows[head.revision],true):null;},
    checkout(revision){refresh();if(!Number.isSafeInteger(revision)||revision<0)throw new Error("Invalid native revision");return read(rows[revision]);},
    commit(expectedRevision,input,receipt){
      refresh();
      if(!head||head.revision!==expectedRevision)throw stale(head?.revision);
      const program=validateNativeProgram(input),prepared=prepare(program);
      if(receipt!==undefined){
        receipt=structuredClone(receipt);validReceipt(receipt,expectedRevision+1);
        prepared.payload.receipt=receipt;
      }
      let entry;
      try{entry=journal.append(head,prepared.payload);}
      catch(error){
        if(error instanceof NativeJournalConflict){refresh();throw stale(head.revision);}
        poisoned=true;throw error;
      }
      try{
        index(entry.payload,entry.revision);
        head=journal.cursor(entry);
        return remember(prepared,program,head.revision);
      }catch(error){poisoned=true;throw error;}
    },
    proofCacheDirectory(){assertOpen();return path.join(root,"proof-memo");},
    revisionReceipt(revision){
      refresh();
      const receipt=receiptByRevision.get(revision);
      if(!receipt)return undefined;
      const {revision:_,semanticHash,...body}=receipt;
      return structuredClone(body);
    },
    agentMemory(){
      refresh();
      if(!journal)throw new Error("Native store not initialized");
      return memory??=openNativeAgentMemory(path.join(root,"agent-memory"),{
        projectIdentity:journal.genesis.recordHash,revisionHash:revision=>{
          // The program and memory journals have independent cursors. A
          // memory record can refer to a program committed by another process.
          if(revision>=rows.length)refresh();
          return rows[revision]?.semanticHash;
        },
        // Capture one committed prefix for the entire paginated memory query.
        // No per-record journal refresh, duplicate status journal or full graph.
        handoffSnapshot:()=>{
          refresh();const revision=head.revision;
          return {revision,receipt:id=>{
            const first=handoffReceipts.get(id)?.[0];
            return first&&first.revision<=revision?first:undefined;
          }};
        }
      });
    },
    taskReceipts(taskId,{offset=0,limit=32}={}){
      refresh();
      if(!isNativeObjectHash(taskId)||!Number.isSafeInteger(offset)||offset<0||!Number.isSafeInteger(limit)||limit<0)
        throw new Error("Invalid native task receipt query");
      const all=receipts.get(taskId)??[],items=all.slice(offset,offset+limit);
      return {items:structuredClone(items),total:all.length,offset,remaining:Math.max(0,all.length-offset-items.length)};
    },
    handoffReceipts(handoffId,{offset=0,limit=32}={}){
      refresh();
      if(!isNativeObjectHash(handoffId)||!Number.isSafeInteger(offset)||offset<0||!Number.isSafeInteger(limit)||limit<0)
        throw new Error("Invalid native handoff receipt query");
      const all=handoffReceipts.get(handoffId)??[],items=all.slice(offset,offset+limit);
      return {items:structuredClone(items),total:all.length,offset,remaining:Math.max(0,all.length-offset-items.length)};
    },
    stats(){refresh();return {objects:locations.size,revisions:rows.length,headRevision:head?.revision??null};},
    close(){
      closed=true;memory?.close();memory=undefined;receipts.clear();handoffReceipts.clear();receiptByRevision.clear();locations.clear();rows.length=0;knownFunctions.clear();decoded=undefined;journal=undefined;head=undefined;
    }
  };
}

import path from "node:path";
import { statSync } from 'node:fs';
import { hashObject } from './snapshot.mjs';
import { validateNativeProgram } from './native-language.mjs';
import { validateNativeModuleLayout, validateNativeModuleAdmission, admitNativeSourceModules, adoptNativeModuleOwnership } from './native-source.mjs';
import { openNativeAgentMemory, nativeTaskId } from './native-agent-memory.mjs';
import { openNativeJournal, NativeJournalConflict } from './native-journal.mjs';
import { encodeProgramObjects, decodeProgramObjects, isNativeObjectHash, createNativeObjectReader, admitNativeObject, nativeGraphSchema } from './native-program-codec.mjs';
import { nativeObjectOrdinal, nativeRecoveredLocation, createNativeProgramLocations, encodeNativeProgramIndex, restoreNativeProgramIndex, createNativeSharedProgramIndexCodec } from './native-program-index.mjs';
import { createMemoryReplayCache } from './native-memory-fragments.mjs';
import { nativeResourceClient } from './native-resources.mjs';
import { createNativeContextQuery } from './native-context.mjs';
import { createNativeActiveGoalIndex, nativeActiveGoalFingerprint } from './native-edit-session.mjs';
import { compileNativeTask, nativeTaskGoalViews, verifyNativeRelationCertificate } from './native-proof.mjs';
import { deflateRawSync, inflateRawSync } from 'node:zlib';
import { nativeJournalPackSize, createNativeJournalFingerprintCache } from './native-journal-pack.mjs';

// Native program store: immutable content-addressed objects published in
// revision packs by the shared filesystem journal. No SQLite dependency.
// Packs are atomic publication units; a hash is stored only at its first
// committed occurrence. Resident indexes retain locations, not object bodies.

// Only this local signal is retryable: corruption, stale revisions, bad
// selections and missing files remain errors. Its receipt preserves work
// from the aborted attempt before the replay cache is cleared.
class NativeProgramSourceChanged extends Error {
  constructor(storageRead){super("Native journal source changed during demand");this.storageRead=storageRead;}
}
const kind="program-objects",identity=hashObject("gs-code/native-program-journal-v1");
const goalLifecycleV1="gs-code/native-goal-lifecycle-v1",goalLifecycleV2="gs-code/native-goal-lifecycle-v2",
  goalLifecycleV3="gs-code/native-goal-lifecycle-v3",goalLifecycleV4="gs-code/native-goal-lifecycle-v4";
// An optional, intentionally incompatible publication envelope. Unknown
// receipt schemas have always failed closed in the native journal. The raw
// envelope must survive replay/migration; the existing goal indexes consume
// its unchanged enclosed lifecycle/proof record.
const ownershipPublication="gs-code/native-ownership-publication-v1";
const isOwnedPublication=receipt=>receipt?.schema===ownershipPublication;
export {isOwnedPublication as isNativeOwnershipPublicationReceipt};
const acceptanceOf=receipt=>isOwnedPublication(receipt)?receipt.acceptance:receipt;
// The same unmodified envelope can be named before publication. This
// factory confers no authority; checkedPublication and the CAS still do.
export function nativeOwnershipPublicationReceipt(expectedRevision,program,acceptance,{moduleLayout,expectedRoot}){
  return {schema:ownershipPublication,expectedRevision,expectedRoot,resultSemanticHash:program.semanticHash,
    ownerLayoutHash:hashObject(moduleLayout),...(acceptance===undefined?{}:{acceptance})};
}
const isLifecycle=receipt=>[goalLifecycleV1,goalLifecycleV2,goalLifecycleV3,goalLifecycleV4].includes(receipt?.schema);
const exists=file=>{try{return statSync(file);}catch(error){if(error.code==="ENOENT")return undefined;throw error;}};
const stale=revision=>{
  const e=new Error("Stale native store revision; current="+(revision??"none"));
  e.code="GS_NATIVE_STALE_REVISION";return e;
};
export function openNativeProgramJournal(directory,{reuseFunctions=true,autoCompact=true,indexCheckpoints=true,
  indexCheckpointMinRecords=128,indexCheckpointMaxRatio=0.5,shareProgramExpressions=true,objectPages=true,compactLocations=true,sharedIndexMinObjects=32768,authenticatedIndexPages=true,authenticatedSourceMinBytes=1024*1024,programCacheBytes=2*1024*1024,resources}={}){
  const root=path.resolve(directory);
  const status=exists(root);
  if(status&&!status.isDirectory())throw new Error("Native program journal requires a directory");
  const locations=compactLocations?createNativeProgramLocations():new Map(),rows=[],receipts=new Map(),handoffReceipts=new Map(),receiptByRevision=new Map();
  const activeGoals=new Map(),retiredHandoffs=new Map(),forgottenHandoffs=new Map(),forgottenTasks=new Map(),functionNames=new Map(),goalIndex=createNativeActiveGoalIndex();
  // Same replay cache as a one-shot demand; only its bounded lifetime is
  // extended. The resource pool may reclaim it between any two requests.
  const programCache=createMemoryReplayCache(programCacheBytes);
  let programCacheClient;
  function cachedProgramDemand(consume){
    programCacheClient??=nativeResourceClient(resources,"program-replay",target=>programCache.trim(target));
    return programCacheClient.run(()=>{
      try{return consume(programCache);}
      catch(error){programCache.clear();throw error;}
      finally{programCacheClient.update(programCache.stats().cacheBytes);}
    });
  }
  const layoutAnchors=[],layoutCache=new Map();
  let firstOwnershipPublication;
  let journal,head,decoded,memory,genesisLayout,knownFunctions=new Map(),closed=false,poisoned=false;
  let indexRecovery,lastReplay,lastObjectRow,restoredThrough=-1,latestForgetRevision=0;
  const assertOpen=()=>{
    if(closed)throw new Error("Native store closed");
    if(poisoned)throw new Error("Native program store requires reopening");
  };
  function checkedPublication(raw,revision,semanticHash,layout){
    if(!isOwnedPublication(raw))return raw;
    if(!Number.isSafeInteger(revision)||revision<1||raw.expectedRevision!==revision-1||
      raw.expectedRoot!==rows[revision-1]?.root||raw.resultSemanticHash!==semanticHash||
      !layout||raw.ownerLayoutHash!==hashObject(layout)||isOwnedPublication(raw.acceptance)||
      Object.keys(raw).some(k=>!["schema","expectedRevision","expectedRoot","resultSemanticHash","ownerLayoutHash","acceptance"].includes(k)))
      throw new Error("Invalid native ownership publication envelope");
    return raw.acceptance;
  }
  function validSingleReceipt(receipt,revision,changes,forgetTasks){
    if(!receipt||receipt.schema!==undefined||!["proven","failed","unknown","unchecked"].includes(receipt.programStatus)||
      !["preserved","changed","not-established"].includes(receipt.behaviorStatus)||
      receipt.handoffId!==undefined&&!isNativeObjectHash(receipt.handoffId))
      throw new Error("Invalid native acceptance receipt");
    if(receipt.handoffId!==undefined&&(forgottenHandoffs.has(receipt.handoffId)||changes?.forget?.includes(receipt.handoffId)))
      throw new Error("Cannot publish a forgotten native handoff");
    if(receipt.handoffId!==undefined&&(
      changes?.retire.includes(receipt.handoffId)||
      retiredHandoffs.has(receipt.handoffId)&&!changes?.restore.includes(receipt.handoffId)))
      throw new Error("Cannot publish a retired native handoff without restoring it");
    if(receipt.taskId!==undefined&&(forgottenTasks.has(receipt.taskId)||forgetTasks?.includes(receipt.taskId)))
      throw new Error("Cannot publish a forgotten native task");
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
  // A composition is one publication, not a sequence of partially accepted
  // proposals. Keep the historical single-receipt format readable.
  function validAcceptance(receipt,revision,changes,forgetTasks){
    if(receipt?.schema!=="gs-code/native-composition-receipt-v1")
      return validSingleReceipt(receipt,revision,changes,forgetTasks);
    const {members,items,method}=receipt;
    if(!["structural","synthesized"].includes(method)||!Array.isArray(members)||!members.length||
      members.some((id,i)=>!isNativeObjectHash(id)||i>0&&members[i-1]>=id)||
      !Array.isArray(items)||!items.length)
      throw new Error("Invalid native composition receipt");
    const memberSet=new Set(members);
    for(let i=0;i<items.length;i++){
      const item=items[i];
      validSingleReceipt(item,revision,changes,forgetTasks);
      if(!memberSet.has(item.handoffId)||i>0&&items[i-1].handoffId>=item.handoffId||
        item.programStatus!=="proven"||item.taskId!==undefined&&item.taskStatus!=="proven"||
        item.replacedOperations!==undefined&&(method!=="synthesized"||item.taskId===undefined||
          !Array.isArray(item.replacedOperations)||!item.replacedOperations.length||
          item.replacedOperations.some(o=>!o||!isNativeObjectHash(o.hash)||!["joint-repair","equivalent-execution"].includes(o.reason))||
          new Set(item.replacedOperations.map(o=>o.hash)).size!==item.replacedOperations.length))
        throw new Error("Invalid native composition receipt item");
    }
  }
  function ordered(items,key){
    return Array.isArray(items)&&items.every((item,i)=>isNativeObjectHash(key(item))&&(i===0||key(items[i-1])<key(item)));
  }
  function validReceipt(receipt,revision,semanticHash){
    if(!isLifecycle(receipt)){
      if(activeGoals.size)throw new Error("Native active goals require a lifecycle verification receipt");
      if(receipt!==undefined)validAcceptance(receipt,revision);
      return;
    }
    const {activate,retire,rechecked,handoffs,forgetTasks}=receipt,v4=receipt.schema===goalLifecycleV4;
    if(v4?(!ordered(forgetTasks,x=>x)||!forgetTasks.length):forgetTasks!==undefined)
      throw new Error("Invalid native task retention receipt");
    if(receipt.schema===goalLifecycleV2||receipt.schema===goalLifecycleV3||v4&&handoffs!==undefined){
      const v3=receipt.schema===goalLifecycleV3||v4&&handoffs?.forget!==undefined;
      if(!handoffs||!ordered(handoffs.retire,x=>x)||!ordered(handoffs.restore,x=>x)||
        (v3?(!ordered(handoffs.forget,x=>x)||!handoffs.forget.length):
          (handoffs.forget!==undefined||!handoffs.retire.length&&!handoffs.restore.length)))
        throw new Error("Invalid native handoff lifecycle");
      const restoring=new Set(handoffs.restore),forgetting=new Set(handoffs.forget??[]);
      for(const id of handoffs.retire)
        if(restoring.has(id)||forgetting.has(id)||retiredHandoffs.has(id)||forgottenHandoffs.has(id)||handoffReceipts.has(id))
          throw new Error("Invalid native handoff retirement");
      for(const id of handoffs.restore)
        if(forgetting.has(id)||!retiredHandoffs.has(id))throw new Error("Invalid native handoff restoration");
      for(const id of forgetting)
        if(forgottenHandoffs.has(id)||handoffReceipts.has(id))throw new Error("Invalid native handoff forgetting");
    }else if(handoffs!==undefined)throw new Error("Native handoff lifecycle requires v2 or v3 receipt");
    if(receipt.parentRevision!==revision-1||receipt.candidate!==semanticHash||
      !ordered(activate,x=>x?.taskId)||!ordered(retire,x=>x)||!ordered(rechecked,x=>x?.taskId))
      throw new Error("Invalid native goal lifecycle receipt");
    const retired=new Set(retire),forgettingTasks=new Set(forgetTasks??[]);
    for(const id of forgettingTasks)
      if(forgottenTasks.has(id)||receipts.has(id)||activeGoals.has(id)&&!retired.has(id))
        throw new Error("Native task is still required or already forgotten");
    for(const id of retire)if(!activeGoals.has(id))throw new Error("Unknown active native goal");
    for(const item of activate){
      const {taskId,baselineRevision,baseline,goalsHash,functions,fingerprint}=item;
      if(activeGoals.has(taskId)||retired.has(taskId)||forgottenTasks.has(taskId)||forgettingTasks.has(taskId)||
        !isNativeObjectHash(goalsHash)||!isNativeObjectHash(fingerprint)||
        !Number.isSafeInteger(baselineRevision)||baselineRevision<0||baselineRevision>=revision||
        rows[baselineRevision]?.semanticHash!==baseline||nativeTaskId(baselineRevision,baseline,goalsHash)!==taskId||
        !Array.isArray(functions)||!functions.length||functions.some((name,i)=>
          typeof name!=="string"||!name.length||i>0&&functions[i-1]>=name))
        throw new Error("Invalid native goal activation");
    }
    for(const item of rechecked)
      if(!activeGoals.has(item.taskId)||retired.has(item.taskId)||!isNativeObjectHash(item.fingerprint))
        throw new Error("Invalid native goal recheck");
    // Optional shared bindings extend the existing lifecycle schema.
    // Their union is exact: each name appears once even when thousands
    // of tasks use the same established function execution.
    if(receipt.executionBindings!==undefined){
      const binding=receipt.executionBindings,functions=binding?.functions,reused=binding?.reused;
      if(!Array.isArray(functions)||functions.some((row,i)=>!Array.isArray(row)||row.length!==2||
        typeof row[0]!=="string"||!row[0]||!isNativeObjectHash(row[1])||i>0&&functions[i-1][0]>=row[0])||
        !ordered(reused,x=>x))throw new Error("Invalid native goal execution bindings");
      const executions=new Map(functions),names=new Set(),changed=new Set(rechecked.map(item=>item.taskId));
      const items=[...activate,...rechecked.map(item=>({...activeGoals.get(item.taskId),fingerprint:item.fingerprint}))];
      for(const id of reused){
        if(!activeGoals.has(id)||retired.has(id)||changed.has(id)||goalIndex.bound(id))
          throw new Error("Invalid native reused goal binding");
        items.push(activeGoals.get(id));
      }
      for(const item of items){
        for(const name of item.functions)names.add(name);
        if(nativeActiveGoalFingerprint(item,executions)!==item.fingerprint)
          throw new Error("Native goal execution binding fingerprint mismatch");
      }
      if(names.size!==executions.size)throw new Error("Unused native goal execution binding");
    }
    if(receipt.acceptance!==undefined)validAcceptance(receipt.acceptance,revision,handoffs,forgetTasks);
  }
  function applyGoalReceipt(body,revision){
    if(!isLifecycle(body))return body;
    for(const id of body.handoffs?.retire??[])retiredHandoffs.set(id,revision);
    for(const id of body.handoffs?.restore??[])retiredHandoffs.delete(id);
    for(const id of body.handoffs?.forget??[]){
      retiredHandoffs.delete(id);forgottenHandoffs.set(id,revision);latestForgetRevision=revision;
    }
    for(const id of body.forgetTasks??[]){forgottenTasks.set(id,revision);latestForgetRevision=revision;}
    const executions=body.executionBindings?new Map(body.executionBindings.functions):undefined;
    for(const id of body.retire){
      goalIndex.remove(activeGoals.get(id));activeGoals.delete(id);
    }
    for(const item of body.activate){
      const record=Object.freeze({...item,activatedRevision:revision,verifiedRevision:revision});
      activeGoals.set(item.taskId,record);goalIndex.add(record,executions);
    }
    for(const {taskId,fingerprint} of body.rechecked){
      const previous=activeGoals.get(taskId),record=Object.freeze({...previous,fingerprint,verifiedRevision:revision});
      goalIndex.remove(previous);activeGoals.set(taskId,record);goalIndex.add(record,executions);
    }
    for(const id of body.executionBindings?.reused??[]){
      const item=activeGoals.get(id);
      goalIndex.remove(item);goalIndex.add(item,executions);
    }
    return body.acceptance;
  }
  function index(payload,revision){
    if(!payload||!isNativeObjectHash(payload.root)||!isNativeObjectHash(payload.semanticHash)||
      !Array.isArray(payload.objects))throw new Error("Invalid native program pack");
    const staged=compactLocations?undefined:new Set(),names=new Map(),start=locations.size;
    for(const item of payload.objects){
      if(!Array.isArray(item)||item.length!==2)throw new Error("Invalid native program object entry");
      const [hash,value]=item;
      if(!isNativeObjectHash(hash)||hashObject(value)!==hash)throw new Error("Native object fingerprint mismatch "+hash);
      if(compactLocations)locations.appendVerified(hash);
      else{
        if(staged.has(hash)||locations.has(hash))throw new Error("Duplicate native object "+hash);
        staged.add(hash);
      }
      if(value.kind==="function"){
        if(typeof value.name!=="string"||!value.name)throw new Error("Invalid native function name");
        names.set(hash,value.name);
      }
    }
    return indexMetadata(payload,revision,staged,false,names,compactLocations?start:undefined);
  }
  function indexMetadata(payload,revision,staged,recovered=false,names=new Map(),indexedStart){
    if(!payload||revision!==rows.length||!isNativeObjectHash(payload.root)||!isNativeObjectHash(payload.semanticHash))
      throw new Error("Invalid native program revision metadata");
    const shared=recovered&&staged?.sharedCount!==undefined,
      packed=recovered&&Buffer.isBuffer(staged),preindexed=indexedStart!==undefined,
      start=preindexed?indexedStart:locations.size,
      count=preindexed?locations.size-start:shared?staged.sharedCount:packed?staged.length/32:staged.size;
    if(preindexed){
      // Authoritative replay verifies and interns each object in one pass.
      // An invalid durable row poisons the open store, just as before.
      if(!locations.has(payload.root))throw new Error("Missing native revision root");
    }else if(shared){
      locations.appendShared(count);
      if(!locations.has(payload.root))throw new Error("Missing native revision root");
    }else if(packed){
      // Recovery resets the complete derived state on any invalid row.
      // Append binary identities directly instead of expanding a second
      // full dictionary before installing the authoritative locations.
      locations.appendRecovered(staged);
      if(!locations.has(payload.root))throw new Error("Missing native revision root");
    }else{
      if(recovered)for(const hash of staged)if(locations.has(hash))throw new Error("Duplicate native object "+hash);
      if(!locations.has(payload.root)&&!staged.has(payload.root))throw new Error("Missing native revision root");
    }
    const originalLayout=isOwnedPublication(payload.receipt)&&recovered&&payload.moduleAnchor===true?
      journal.read(revision)?.payload?.moduleLayout:payload.moduleLayout;
    const acceptance=checkedPublication(payload.receipt,revision,payload.semanticHash,originalLayout);
    validReceipt(acceptance,revision,payload.semanticHash);
    if(isOwnedPublication(payload.receipt)&&firstOwnershipPublication===undefined)firstOwnershipPublication=revision;
    const moduleAnchor=revision>0&&(recovered?payload.moduleAnchor===true:payload.moduleLayout!==undefined);
    validateNativeModuleProofBinding(acceptance,{revision,base:rows[revision-1],candidate:payload.semanticHash,
      layout:originalLayout,hasAnchor:moduleAnchor,fenced:isOwnedPublication(payload.receipt),activeCount:activeGoals.size});
    if(moduleAnchor){
      if(!genesisLayout)throw new Error("Native module admission requires stored genesis ownership");
      if(!recovered){
        const layout=validateNativeModuleLayout(payload.moduleLayout);
        if(layout.semanticHash!==payload.semanticHash)throw new Error("Native admission layout identity mismatch");
        layoutCache.set(revision,layout);
      }
      layoutAnchors.push(revision);
    }
    const row=Object.freeze({revision,parent:revision===0?null:revision-1,root:payload.root,semanticHash:payload.semanticHash,
      ...(moduleAnchor?{moduleAnchor:true}:{}),
      objectStart:start,objectCount:count});
    if(!shared&&!packed&&!preindexed){
      let ordinal=start;
      for(const hash of staged){locations.set(hash,recovered?nativeRecoveredLocation(ordinal):ordinal);ordinal++;}
    }
    for(const [hash,name] of names){
      const ordinal=nativeObjectOrdinal(locations.get(hash));
      if(!Number.isSafeInteger(ordinal)||ordinal<start||ordinal>=start+count)
        throw new Error("Invalid native function name location");
      functionNames.set(hash,name);
    }
    rows.push(row);
    if(payload.receipt){
      const body=applyGoalReceipt(acceptance,revision);
      const composed=body?.schema==="gs-code/native-composition-receipt-v1";
      for(const item of body?(composed?body.items:[body]):[]){
        const receipt=Object.freeze({...item,revision,semanticHash:payload.semanticHash,
          ...(composed?{compositionMethod:body.method}:{})});
        if(receipt.taskId!==undefined){
          if(!receipts.has(receipt.taskId))receipts.set(receipt.taskId,[]);
          receipts.get(receipt.taskId).push(receipt);
        }
        if(receipt.handoffId!==undefined){
          if(!handoffReceipts.has(receipt.handoffId))handoffReceipts.set(receipt.handoffId,[]);
          handoffReceipts.get(receipt.handoffId).push(receipt);
        }
      }
      receiptByRevision.set(revision,payload.receipt);
    }
    return row;
  }
  function clearIndexes(){
    firstOwnershipPublication=undefined;
    layoutAnchors.length=0;layoutCache.clear();
    activeGoals.clear();retiredHandoffs.clear();forgottenHandoffs.clear();forgottenTasks.clear();goalIndex.clear();receipts.clear();handoffReceipts.clear();receiptByRevision.clear();locations.clear();rows.length=0;
    functionNames.clear();
    restoredThrough=-1;lastObjectRow=undefined;latestForgetRevision=0;
  }
  function objectLocation(position){
    const ordinal=nativeObjectOrdinal(position);
    if(lastObjectRow&&ordinal>=lastObjectRow.objectStart&&ordinal<lastObjectRow.objectStart+lastObjectRow.objectCount)
      return {revision:lastObjectRow.revision,ordinal:ordinal-lastObjectRow.objectStart,count:lastObjectRow.objectCount};
    // Find the first revision whose half-open object range ends after the
    // ordinal. Metadata-only revisions contribute no slots.
    let lo=0,hi=rows.length;
    while(lo<hi){
      const mid=lo+Math.floor((hi-lo)/2),row=rows[mid];
      if(row.objectStart+row.objectCount<=ordinal)lo=mid+1;else hi=mid;
    }
    const row=rows[lo];
    if(!row||ordinal<row.objectStart)throw new Error("Invalid native object location");
    lastObjectRow=row;
    return {revision:row.revision,ordinal:ordinal-row.objectStart,count:row.objectCount};
  }
  function indexedPack(payload,revision,materialize=true){
    const row=rows[revision];
    if(!payload||!row||payload.root!==row.root||payload.semanticHash!==row.semanticHash||
      hashObject(payload.receipt??null)!==hashObject(receiptByRevision.get(revision)??null)||
      !Array.isArray(payload.objects)||payload.objects.length!==row.objectCount)
      throw new Error("Native program checkpoint revision mismatch");
    const objects=materialize?new Map():undefined,chunk=locations.usesShared?65536:1024;
    for(let start=0;start<payload.objects.length;start+=chunk){
      const length=Math.min(chunk,payload.objects.length-start),keys=[];
      for(let i=0;i<length;i++){
        const item=payload.objects[start+i];
        if(!Array.isArray(item)||item.length!==2||!isNativeObjectHash(item[0]))
          throw new Error("Native program checkpoint object location mismatch");
        keys.push(item[0]);
      }
      const positions=locations.getMany?locations.getMany(keys):keys.map(key=>locations.get(key));
      for(let i=0;i<length;i++){
        const item=payload.objects[start+i],key=keys[i],position=positions[i];
        // An exact global first-occurrence ordinal also establishes
        // uniqueness within this row. No separate duplicate set needed.
        if(position===undefined||nativeObjectOrdinal(position)!==row.objectStart+start+i)
          throw new Error("Native program checkpoint object location mismatch");
        if(functionNames.has(key)&&(item[1]?.kind!=="function"||item[1]?.name!==functionNames.get(key)))
          throw new Error("Native program checkpoint function name mismatch");
        objects?.set(key,item[1]);
      }
    }
    return objects;
  }
  function attach(opened,recover=false){
    journal=opened;head=journal.genesis;
    const genesis=journal.takeGenesisPayload();
    // The authenticated genesis owns the layout even on checkpoint recovery.
    genesisLayout=genesis.moduleLayout===undefined?undefined:validateNativeModuleLayout(genesis.moduleLayout);
    if(genesisLayout&&genesisLayout.semanticHash!==genesis.semanticHash)
      throw new Error("Native genesis module layout identity mismatch");
    if(recover){
      indexRecovery=createNativeJournalIndexRecovery(journal,{schema:"gs-code/native-program-index-v2",enabled:indexCheckpoints,autoCompact,
        minRecords:indexCheckpointMinRecords,maxRatio:indexCheckpointMaxRatio,
        authenticateSource:authenticatedIndexPages,sourceProofMinBytes:authenticatedSourceMinBytes,
        shared:createNativeSharedProgramIndexCodec(path.join(root,"checkpoints"),{minObjects:sharedIndexMinObjects,
          authenticatedPages:authenticatedIndexPages})});
      head=indexRecovery.begin((raw,revision)=>{
        if(raw.reader&&compactLocations)locations.attachShared(raw.reader);
        try{restoreNativeProgramIndex(raw,revision,indexMetadata,{packedRows:compactLocations});}
        finally{if(raw.reader&&!compactLocations)raw.reader.close();}
        indexedPack(genesis,0,false);
        if(revision!==0)indexedPack(journal.read(revision)?.payload,revision,false);
        restoredThrough=revision;
      },clearIndexes);
    }
    if(restoredThrough<0)index(genesis,0);
  }
  function refresh(){
    assertOpen();
    try{
      locations.assertStable?.();
      let opened=false;
      if(!journal){
        if(!exists(path.join(root,"commits","0000000000000000.json")))return;
        attach(openNativeJournal(root,{kind,identity,autoCompact,objectPages}),true);opened=true;
      }
      let replayed=0,objects=0;
      for(let entry=journal.next(head);entry;entry=journal.next(head)){
        index(entry.payload,entry.revision);head=journal.cursor(entry);replayed++;objects+=entry.payload.objects.length;
        // Save only a validated prefix; the next iteration may read the tail.
        if(opened)indexRecovery?.atRevision(head,()=>encodeNativeProgramIndex(rows,locations,receiptByRevision,functionNames),
          compactLocations?reader=>locations.adoptEncodedShared(reader):undefined);
      }
      if(replayed)journal.sync();
      if(replayed||opened)lastReplay={records:replayed,objects,...(opened&&restoredThrough>=0?{restoredRecords:restoredThrough+1}:{})};
    }catch(error){poisoned=true;throw error;}
  }
  function prepare(program){
    const objects=[],cache=createMemoryReplayCache();
    const encode=load=>{
      if(!locations.usesShared)return encodeProgramObjects(program,(hash,value)=>{
        const position=locations.get(hash);
        if(position===undefined){objects.push([hash,value]);return true;}
        if(position<0){
          const stored=load(hash,position);
          if(!stored||hashObject(stored)!==hash)throw new Error("Native recovered object fingerprint mismatch "+hash);
        }
        return false;
      },reuseFunctions?knownFunctions:new Map());
      const staged=[];let reused=0;
      function flush(){
        if(!staged.length)return;
        const hashes=staged.map(item=>item[0]),
          positions=locations.getMany?locations.getMany(hashes):hashes.map(hash=>locations.get(hash));
        for(let i=0;i<staged.length;i++){
          const item=staged[i],hash=item[0],position=positions[i];
          if(position===undefined)objects.push(item);
          else{
            reused++;
            if(position<0){
              const stored=load(hash,position);
              if(!stored||hashObject(stored)!==hash)throw new Error("Native recovered object fingerprint mismatch "+hash);
            }
          }
        }
        staged.length=0;
      }
      const encoded=encodeProgramObjects(program,(hash,value)=>{
        staged.push([hash,value]);if(staged.length>=1024)flush();
        // The encoder uses this Boolean solely for insertion/reuse
        // accounting. Resolve actual membership for each bounded batch.
        return true;
      },reuseFunctions?knownFunctions:new Map());
      flush();encoded.saved.inserted-=reused;encoded.saved.reused+=reused;
      return encoded;
    };
    const encoded=head?withProgramObjects(head.revision,cache,encode):encode(()=>undefined);
    locations.assertStable?.();
    const {root}=encoded.saved;
    return {...encoded,payload:{root,semanticHash:program.semanticHash,objects}};
  }
  function read(row,remember=false){
    if(!row)throw new Error("Native store revision not found");
    if(decoded?.revision===row.revision)return decoded;
    const cache=createMemoryReplayCache();
    const loaded=withProgramObjects(row.revision,cache,load=>decodeProgramObjects(row,load,{
      prior:remember?decoded?.program:undefined,
      onFunctions:remember?refs=>{knownFunctions=refs;}:undefined
    }));
    if(remember)decoded=Object.freeze(loaded);
    return loaded;
  }
  function remember(prepared,program,revision){
    knownFunctions=prepared.refs;
    decoded=Object.freeze({revision,parent:revision===0?null:revision-1,root:prepared.saved.root,program});
    return {revision,...prepared.saved,semanticHash:program.semanticHash};
  }
  // The program prefix is the authoritative, immutable object namespace
  // for shared task and handoff references. Publication remains one-way:
  // a program commit never depends on a separate agent-memory write.
  const checkedPacks=new WeakSet();
  function programObjectPosition(hash,through){
    if(through>=rows.length)refresh();
    const position=locations.get(hash),row=rows[through];
    return position!==undefined&&row&&nativeObjectOrdinal(position)<row.objectStart+row.objectCount?position:undefined;
  }
  function withProgramObjects(through,context,consume){
    assertOpen();
    let lastPack,lastRevision;
    const verified=[],prefetched=new Map(),sources=new Map(),row=rows[through],end=row.objectStart+row.objectCount;
    const sourceIdentity=revision=>{
      if(!sources.has(revision))sources.set(revision,journal.sourceIdentity(revision));
      return sources.get(revision);
    };
    const load=(key,knownPosition)=>{
      let position=knownPosition;
      if(position===undefined){
        if(prefetched.has(key)){position=prefetched.get(key);prefetched.delete(key);}
        else position=programObjectPosition(key,through);
      }
      if(position!==undefined&&nativeObjectOrdinal(position)>=end)position=undefined;
      if(position===undefined)return undefined;
      const {revision,ordinal,count}=objectLocation(position);
      const stamp=sourceIdentity(revision),
        page=context.loadProgramPage?.(revision,ordinal,n=>journal.readObjectPage(revision,n,count),stamp);
      let item;
      if(page){
        item=page.objects[ordinal-page.start];
      }else{
        if(lastRevision!==revision){
          const payload=context.loadProgram(revision,journal.read,stamp);
          if(revision<=restoredThrough&&!checkedPacks.has(payload)){
            indexedPack(payload,revision,false);checkedPacks.add(payload);
          }
          // The existing authoritative location already supplies an exact
          // ordinal. Do not allocate a second hash-to-body map of this pack.
          lastPack=payload;lastRevision=revision;
        }
        item=lastPack.objects[ordinal];
      }
      if(!Array.isArray(item)||item.length!==2||item[0]!==key)
        throw new Error("Native program object page location mismatch");
      // Replace, rather than duplicate, the borrowed slot. Weak admission
      // evidence then survives exactly as long as this bounded cached page.
      const value=admitNativeObject(key,item[1]);item[1]=value;
      if(position<0&&value!==undefined)
        verified.push(compactLocations?nativeObjectOrdinal(position):[key,nativeObjectOrdinal(position)]);
      return value;
    };
    if(locations.usesShared)load.prefetch=keys=>{
      if(keys.length<2)return;
      // Keep only one bounded window of speculative positions. Any
      // unused location is disposable; no verification state changes.
      const selected=[...new Set(keys.filter(key=>!prefetched.has(key)))].slice(0,1024);
      if(prefetched.size+selected.length>2048)prefetched.clear();
      const positions=locations.getMany(selected);
      for(let i=0;i<selected.length;i++)prefetched.set(selected[i],positions[i]);
    };
    let result;
    try{
      result=consume(load);
      for(const [revision,identity] of sources)
        if(journal.sourceIdentity(revision)!==identity)
          throw new NativeProgramSourceChanged(context.stats?.());
    }catch(error){context.clear?.();throw error;}
    // The consumer uses the canonical object reader to hash and kind-check
    // all loaded objects before these recovered locations become established.
    if(compactLocations)for(const ordinal of verified)locations.establish(ordinal);
    else for(const [key,ordinal] of verified)locations.set(key,ordinal);
    return result;
  }
  const contextQuery=createNativeContextQuery({nameOf:key=>functionNames.get(key),
    activeGoals:(names,row)=>row.revision===head.revision?{status:"recorded",revision:row.revision,
      items:goalIndex.forNames(names).map(id=>activeGoals.get(id))}:
      {status:"historical-unavailable",revision:row.revision}});
  const programObjects=Object.freeze({
    has(hash,through){return programObjectPosition(hash,through)!==undefined;},
    // Positive locations were established by actual journal object-hash
    // validation or verified durable publication. Recovered locations
    // remain negative until their authoritative objects have been read.
    verified(hash,through){
      const position=programObjectPosition(hash,through);
      return position!==undefined&&position>=0;
    },
    resolve(hash,through,context){
      return withProgramObjects(through,context,load=>createNativeObjectReader(load).expression(hash).value);
    }
  });
  function taskState(id){
    const forgottenRevision=forgottenTasks.get(id);
    if(forgottenRevision!==undefined)return {state:"forgotten",forgottenRevision};
    return {state:"available",active:activeGoals.has(id),accepted:receipts.get(id)?.length??0};
  }
  function handoffState(id,taskId){
    const forgottenRevision=forgottenHandoffs.get(id)??forgottenTasks.get(taskId);
    if(forgottenRevision!==undefined)return {state:"forgotten",forgottenRevision};
    const accepted=handoffReceipts.get(id)?.[0];
    if(accepted)return {state:"integrated",acceptedRevision:accepted.revision};
    const retiredRevision=retiredHandoffs.get(id);
    return retiredRevision===undefined?{state:"pending"}:{state:"retired",retiredRevision};
  }
  // The existing revision receipts are also the incremental disposition
  // feed. No second journal or per-transition history is retained.
  function* changedHandoffs(after,through){
    for(let revision=after+1;revision<=through;revision++){
      const receipt=acceptanceOf(receiptByRevision.get(revision));
      if(!receipt)continue;
      for(const id of receipt.handoffs?.retire??[])yield id;
      for(const id of receipt.handoffs?.restore??[])yield id;
      for(const id of receipt.handoffs?.forget??[])yield id;
      const acceptance=isLifecycle(receipt)?receipt.acceptance:receipt;
      if(acceptance?.schema==="gs-code/native-composition-receipt-v1"){
        for(const item of acceptance.items)if(item.handoffId!==undefined)yield item.handoffId;
      }else if(acceptance?.handoffId!==undefined)yield acceptance.handoffId;
    }
  }
  function* changedTasks(after,through){
    for(let revision=after+1;revision<=through;revision++)
      yield* acceptanceOf(receiptByRevision.get(revision))?.forgetTasks??[];
  }
  function agentMemory(){
    refresh();
    if(!journal)throw new Error("Native store not initialized");
    return memory??=openNativeAgentMemory(path.join(root,"agent-memory"),{
      projectIdentity:journal.genesis.recordHash,autoCompact,programObjects,shareProgramExpressions,revisionHash:revision=>{
        // The program and memory journals have independent cursors. A
        // memory record can refer to a program committed by another process.
        if(revision>=rows.length)refresh();
        return rows[revision]?.semanticHash;
      },
      programHistoryAt:revision=>{
        if(revision>=rows.length)refresh();
        if(!Number.isSafeInteger(revision)||revision<0||revision>=rows.length)return undefined;
        // The exact record hash commits the preceding immutable chain.
        if(revision===0)return journal.genesis.recordHash;
        if(revision===head.revision)return head.recordHash;
        return journal.read(revision)?.recordHash;
      },
      handoffSnapshot:()=>{
        refresh();const revision=head.revision;
        return {revision,state:handoffState,taskState,changesSince:after=>changedHandoffs(after,revision),
          changedTasksSince:after=>changedTasks(after,revision),
          *nonPendingHandoffs(){
            yield* retiredHandoffs.keys();yield* forgottenHandoffs.keys();yield* handoffReceipts.keys();
          },
          forgottenTaskIds:()=>forgottenTasks.keys()};
      }
    });
  }
  function moduleAnchorAt(revision){
    if(!head&&revision===undefined)return undefined;
    if(!head||!Number.isSafeInteger(revision)||revision<0||revision>head.revision)throw new Error("Native store revision not found");
    if(!genesisLayout)return undefined;
    let lo=0,hi=layoutAnchors.length;
    while(lo<hi){const mid=Math.floor((lo+hi)/2);if(layoutAnchors[mid]<=revision)lo=mid+1;else hi=mid;}
    return lo?layoutAnchors[lo-1]:0;
  }
  function moduleLayoutAt(revision){
    const anchor=moduleAnchorAt(revision);
    if(anchor===undefined)return undefined;
    if(anchor===0)return genesisLayout;
    if(!layoutCache.has(anchor)){
      const layout=validateNativeModuleLayout(journal.read(anchor)?.payload?.moduleLayout);
      if(layout.semanticHash!==rows[anchor].semanticHash)throw new Error("Native admission layout identity mismatch");
      const receipt=receiptByRevision.get(anchor);
      validateNativeModuleProofBinding(acceptanceOf(receipt),{revision:anchor,base:rows[anchor-1],
        candidate:rows[anchor].semanticHash,layout,hasAnchor:true,fenced:isOwnedPublication(receipt)});
      layoutCache.set(anchor,layout);
    }
    return layoutCache.get(anchor);
  }
  refresh();
  const store={
    initialize(input,{moduleLayout}={}){
      refresh();
      if(journal)throw new Error("Native store already initialized");
      const program=validateNativeProgram(input),prepared=prepare(program);
      if(moduleLayout!==undefined)prepared.payload.moduleLayout=validateNativeModuleLayout(structuredClone(moduleLayout),program);
      // The existing journal constructor resolves concurrent genesis creation
      // by comparing the canonical initial payload. Identical creation is
      // idempotent; a different genesis cannot overwrite the winner.
      try{
        attach(openNativeJournal(root,{kind,identity,initial:prepared.payload,autoCompact,objectPages}));
        return remember(prepared,program,0);
      }catch(error){poisoned=true;throw error;}
    },
    head(){refresh();return head?read(rows[head.revision],true):null;},
    moduleLayoutRevision(revision){refresh();return moduleAnchorAt(revision??head?.revision);},
    moduleLayout(revision){refresh();return structuredClone(moduleLayoutAt(revision??head?.revision));},
    adoptModuleOwnership(expectedRevision,assignments){
      refresh();
      if(!head||expectedRevision!==head.revision)throw stale(head?.revision);
      const program=read(rows[expectedRevision],true).program;
      const moduleLayout=adoptNativeModuleOwnership(moduleLayoutAt(expectedRevision),program,assignments);
      return store.commit(expectedRevision,program,undefined,{moduleLayout});
    },
    admitModules(expectedRevision,modules){
      refresh();
      if(!head||expectedRevision!==head.revision)throw stale(head?.revision);
      const {program,moduleLayout}=admitNativeSourceModules(moduleLayoutAt(expectedRevision),read(rows[expectedRevision],true).program,modules);
      return store.commit(expectedRevision,program,undefined,{moduleLayout});
    },
    context(options={}){
      refresh();
      if(!head)throw new Error("Native store not initialized");
      const {expectedRevision,revision=head.revision,...selection}=options;
      if(expectedRevision!==undefined&&expectedRevision!==head.revision)throw stale(head.revision);
      if(!Number.isSafeInteger(revision)||revision<0||!rows[revision])throw new Error("Native store revision not found");
      return cachedProgramDemand(cache=>{
        const abortedRead=[];
        for(let attempt=0;attempt<2;attempt++){
          const before=cache.stats();
          try{
            const value=withProgramObjects(revision,cache,load=>contextQuery.read(rows[revision],selection,load));
            return structuredClone({...value,headRevision:head.revision,storageRead:{...cache.stats(before),
              ...(abortedRead.length?{sourceRetries:abortedRead.length,abortedRead}:{})}});
          }catch(error){
            if(!(error instanceof NativeProgramSourceChanged)||attempt!==0)throw error;
            // A physical rewrite (e.g. compaction) may be harmless. Retry
            // only this pure projection, never a publication or task write.
            // The first attempt established no recovered object locations.
            contextQuery.clear();
            abortedRead.push(Object.fromEntries(Object.entries(error.storageRead??{}).map(([key,value])=>
              [key,key==="cacheBytes"?value:value-(before[key]??0)])));
          }
        }
      });
    },
    checkout(revision){refresh();if(!Number.isSafeInteger(revision)||revision<0)throw new Error("Invalid native revision");return read(rows[revision]);},
    commitOwnedPublication(expectedRevision,input,acceptance,{moduleLayout,expectedRoot}={}){
      refresh();
      if(!head||head.revision!==expectedRevision)throw stale(head?.revision);
      if(!moduleLayout||!isNativeObjectHash(expectedRoot)||rows[expectedRevision].root!==expectedRoot)
        throw new Error("Native ownership publication requires exact expected root and owner layout");
      const program=validateNativeProgram(input);
      const receipt=nativeOwnershipPublicationReceipt(expectedRevision,program,acceptance,{moduleLayout,expectedRoot});
      return store.commit(expectedRevision,program,receipt,{moduleLayout});
    },
    commit(expectedRevision,input,receipt,{moduleLayout}={}){
      refresh();
      if(!head||head.revision!==expectedRevision)throw stale(head?.revision);
      const program=validateNativeProgram(input);
      if(moduleLayout!==undefined){
        moduleLayout=validateNativeModuleAdmission(moduleLayoutAt(expectedRevision),read(rows[expectedRevision],true).program,
          program,structuredClone(moduleLayout));
      }
      if(receipt!==undefined)receipt=structuredClone(receipt);
      const acceptance=checkedPublication(receipt,expectedRevision+1,program.semanticHash,moduleLayout);
      validReceipt(acceptance,expectedRevision+1,program.semanticHash);
      if(moduleProofAcceptance(acceptance))verifyNativeModuleProofReceipt(acceptance,read(rows[expectedRevision],true),
        {revision:expectedRevision+1,program},moduleLayout,{fenced:isOwnedPublication(receipt),activeCount:activeGoals.size});
      const prepared=prepare(program);
      if(moduleLayout!==undefined)prepared.payload.moduleLayout=moduleLayout;
      if(receipt!==undefined)prepared.payload.receipt=receipt;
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
    coordinationDirectory(){assertOpen();return root;},
    // revisionReceipt is always the serialized, migration-faithful receipt.
    // Consumers interested only in previously published goals use this view.
    revisionAcceptanceReceipt(revision){refresh();return structuredClone(acceptanceOf(receiptByRevision.get(revision)));},
    ownershipPublicationStatus(){
      refresh();
      const first=firstOwnershipPublication;
      return {requiredCapability:first===undefined?null:ownershipPublication,firstRevision:first??null,
        headRevision:head?.revision??null,headRoot:head?rows[head.revision].root:null};
    },
    revisionReceipt(revision){
      refresh();
      const receipt=receiptByRevision.get(revision);
      if(!receipt)return undefined;
      return structuredClone(receipt);
    },
    agentMemory,
    memoryRetentionRevision(){refresh();return latestForgetRevision;},
    taskStates(ids,expectedRevision){
      refresh();
      if(expectedRevision!==undefined&&head?.revision!==expectedRevision)throw stale(head?.revision);
      if(!Array.isArray(ids)||ids.some(id=>!isNativeObjectHash(id)))throw new Error("Invalid native task state query");
      return new Map(ids.map(id=>[id,taskState(id)]));
    },
    taskReceipts(taskId,{offset=0,limit=32}={}){
      refresh();
      if(!isNativeObjectHash(taskId)||!Number.isSafeInteger(offset)||offset<0||!Number.isSafeInteger(limit)||limit<0)
        throw new Error("Invalid native task receipt query");
      const all=receipts.get(taskId)??[],items=all.slice(offset,offset+limit);
      return {items:structuredClone(items),total:all.length,offset,remaining:Math.max(0,all.length-offset-items.length)};
    },
    activeGoals(expectedRevision,{countOnly=false}={}){
      refresh();
      if(expectedRevision!==undefined&&head?.revision!==expectedRevision)throw stale(head?.revision);
      if(countOnly)return {revision:head?.revision??null,total:activeGoals.size};
      return {revision:head?.revision??null,items:structuredClone([...activeGoals.values()].sort((a,b)=>a.taskId<b.taskId?-1:1))};
    },
    activeGoalSelection(expectedRevision,executions,{activate=[],retire=[]}={}){
      refresh();
      if(head?.revision!==expectedRevision)throw stale(head?.revision);
      if(!(executions instanceof Map)||!Array.isArray(activate)||!Array.isArray(retire)||
        [...activate,...retire].some(id=>!isNativeObjectHash(id)))throw new Error("Invalid native active goal selection");
      const retired=retire.filter(id=>activeGoals.has(id)),excluded=new Set(retired);
      const {ids,...selection}=goalIndex.select(executions,excluded);
      return {revision:expectedRevision,total:activeGoals.size,
        retired:[...excluded].sort(),existing:[...new Set(activate.filter(id=>activeGoals.has(id)))].sort(),
        items:structuredClone(ids.map(id=>activeGoals.get(id))),unbound:ids.filter(id=>!goalIndex.bound(id)),
        selection};
    },
    handoffStates(ids,expectedRevision){
      refresh();
      if(expectedRevision!==undefined&&head?.revision!==expectedRevision)throw stale(head?.revision);
      if(!Array.isArray(ids)||ids.some(id=>!isNativeObjectHash(id)))throw new Error("Invalid native handoff state query");
      const tasks=forgottenTasks.size?agentMemory().handoffTaskIds(ids):undefined;
      if(expectedRevision!==undefined&&head?.revision!==expectedRevision)throw stale(head?.revision);
      return new Map(ids.map(id=>[id,handoffState(id,tasks?.get(id))]));
    },
    firstHandoffReceipts(ids,throughRevision){
      refresh();
      if(!Array.isArray(ids)||ids.some(id=>!isNativeObjectHash(id))||
        !Number.isSafeInteger(throughRevision)||throughRevision<0||throughRevision>head.revision)
        throw new Error("Invalid native handoff snapshot query");
      const found=new Map();
      for(const id of ids){
        const receipt=handoffReceipts.get(id)?.[0];
        if(receipt&&receipt.revision<=throughRevision)found.set(id,structuredClone(receipt));
      }
      return found;
    },
    handoffReceipts(handoffId,{offset=0,limit=32,includeState=false}={}){
      refresh();
      if(!isNativeObjectHash(handoffId)||!Number.isSafeInteger(offset)||offset<0||!Number.isSafeInteger(limit)||limit<0)
        throw new Error("Invalid native handoff receipt query");
      const all=handoffReceipts.get(handoffId)??[],items=all.slice(offset,offset+limit);
      return {items:structuredClone(items),total:all.length,offset,remaining:Math.max(0,all.length-offset-items.length),
        ...(includeState?{lifecycle:handoffState(handoffId,forgottenTasks.size?agentMemory().handoffTaskIds([handoffId]).get(handoffId):undefined)}:{})};
    },
    storage(){
      refresh();
      if(!journal)throw new Error("Native store not initialized");
      const revision=head.revision;
      return {revision,program:{...journal.storage(revision),indexCheckpoint:journal.checkpointStorage()},
        agentMemory:agentMemory().storage(),agentFragments:agentMemory().fragmentStats(),
        programIndex:{...(lastReplay?{lastReplay}:{}),...(indexRecovery?.stats()?{recovery:indexRecovery.stats()}:{}),
          ...(locations.stats?{locations:locations.stats()}:{locations:{format:"string-map",objects:locations.size}})}};
    },
    compact(){
      refresh();
      if(!journal)throw new Error("Native store not initialized");
      const cursor=head,agents=agentMemory(),reclamation=agents.reclaim();
      return {revision:cursor.revision,program:journal.compact(cursor),agentMemory:agents.compact(),
        ...(reclamation.status==="unchanged"?{}:{reclamation})};
    },
    stats(){refresh();return {objects:locations.size,revisions:rows.length,headRevision:head?.revision??null};},
    close(){
      closed=true;programCache.clear();programCacheClient?.close();
      memory?.close();memory=undefined;contextQuery.clear();clearIndexes();knownFunctions.clear();decoded=undefined;
      journal=undefined;head=undefined;indexRecovery=undefined;lastReplay=undefined;
    }
  };
  return store;
}

// --- Merged from src/native-program-journal.mjs (GS-CODE-RETIRE-ROOT-MJS-MASS-CLUSTER-R11) ---
// Absolute, independent input-domain goals for appended declarations.  The
// candidate provides the new signature, never a substitute before.result.

export const nativeModuleProofSchema="gs-code/native-module-proof-v1";
const fail=message=>{throw new Error("Native module proof: "+message);};
export function moduleProofAcceptance(receipt){
  return receipt?.moduleProof!==undefined?receipt:receipt?.acceptance?.moduleProof!==undefined?receipt.acceptance:undefined;
}

export function compileNativeModuleGoalTask(baseline,program,goals){
  if(program.schema!==nativeGraphSchema||baseline.schema!==program.schema)fail("requires the pinned native graph schema");
  if(!Array.isArray(goals)||!goals.length||goals.length>32||
    goals.some(g=>!g||typeof g!=="object"||Array.isArray(g)||g.domain!=="inputs"))
    fail("requires 1–32 independent typed goals with domain inputs");
  const newNames=new Set(program.functions.slice(baseline.functions.length).map(f=>f.name));
  for(const {function:name} of goals)if(!newNames.has(name))fail("goal must select an appended declaration: "+name);
  const task=compileNativeTask(program,goals);
  for(const goal of nativeTaskGoalViews(program,task)){
    const pending=[goal.when,...goal.ensures],seen=new Set();
    while(pending.length){
      const e=pending.pop();
      if(seen.has(e))continue;
      seen.add(e);
      if(e.op==="var"&&e.name==="before.result")fail("new declaration goal cannot reference before.result");
      for(const child of e.args??[])pending.push(child);
    }
  }
  return task;
}

export async function createNativeModuleProof(verifier,base,program,moduleLayout,task){
  const goalsReport=await verifier.verifyGoals(program,program,task);
  if(goalsReport.status!=="proven"||goalsReport.goals.some(g=>g.status!=="proven"))
    return {status:"unproven-module-goal",goals:goalsReport.goals};
  const certificates=[];
  for(const [i,goal] of task.goals.entries()){
    const selector={kind:"goal",goal};
    const result=await verifier.relationCertificate(program,program,selector,goalsReport.goals[i]?.obligationHash);
    if(result.status!=="available"||result.certificate?.claim!=="proven")
      return {status:"unreplayable-module-goal",function:goal.function,reason:result.reason??result.status};
    certificates.push(result.certificate);
  }
  return {status:"proven",moduleProof:{schema:nativeModuleProofSchema,baseRevision:base.revision,baseRoot:base.root,
    baseline:base.program.semanticHash,programSchema:program.schema,candidate:program.semanticHash,
    ownership:hashObject(moduleLayout),goalsHash:task.goalsHash,goals:task.goals,certificates}};
}

// On journal replay verify binding to authenticated records without running
// the mathematical evaluator on every open. Commit/replay verification below
// reconstructs obligations once from the exact typed candidate.
function lifecycleBody(receipt){
  if(receipt?.acceptance?.moduleProof===undefined)return null;
  const {acceptance,...lifecycle}=receipt;
  return lifecycle;
}
export function moduleProofActiveGoals(lifecycle){
  const count=lifecycle.evidence?.active??0;
  return {status:count?"proven":"not-required",count,lifecycleHash:hashObject(lifecycle.receipt??null)};
}
export function validateNativeModuleProofBinding(receipt,{revision,base,candidate,layout,hasAnchor,fenced=false,activeCount}){
  const acceptance=moduleProofAcceptance(receipt);
  if(!acceptance)return;
  const p=acceptance.moduleProof;
  if(!["proven","unchecked","unknown"].includes(acceptance.programStatus)||acceptance.behaviorStatus!=="preserved"||
    !p||p.schema!==nativeModuleProofSchema||!hasAnchor||!base||
    p.baseRevision!==revision-1||p.baseRoot!==base.root||p.baseline!==base.semanticHash||
    p.programSchema!==nativeGraphSchema||p.candidate!==candidate||!isNativeObjectHash(p.ownership)||
    layout!==undefined&&hashObject(layout)!==p.ownership||
    !isNativeObjectHash(p.goalsHash)||!Array.isArray(p.goals)||p.goals.length<1||p.goals.length>32||
    !Array.isArray(p.certificates)||p.certificates.length!==p.goals.length||
    p.certificates.some(cert=>cert?.schema!=="gs-code/native-relation-certificate-v1"||cert.kind!=="goal"||
      cert.claim!=="proven"||!isNativeObjectHash(cert.obligationHash)))
    fail("receipt does not identify this proven program, parent and ownership");
  if(fenced||p.activeGoals!==undefined){
    const state=p.activeGoals,lifecycle=lifecycleBody(receipt);
    if(!state||!Number.isSafeInteger(state.count)||state.count<0||
      state.status!==(state.count?"proven":"not-required")||
      activeCount!==undefined&&state.count!==activeCount||
      Boolean(state.count)!==Boolean(lifecycle)||
      state.lifecycleHash!==hashObject(lifecycle))
      fail("active goals evidence differs from the pinned lifecycle");
  }
  return p;
}

export function verifyNativeModuleProofReceipt(receipt,base,{revision,program},moduleLayout,{fenced=false,activeCount}={}){
  const p=validateNativeModuleProofBinding(receipt,{revision,base:{root:base.root,semanticHash:base.program.semanticHash},
    candidate:program.semanticHash,layout:moduleLayout,hasAnchor:moduleLayout!==undefined,fenced,activeCount});
  if(!p)fail("exact module proof receipt required");
  if(base.revision!==p.baseRevision||program.schema!==p.programSchema)fail("program or baseline schema mismatch");
  if(program.functions.length<=base.program.functions.length||
    base.program.functions.some((fn,i)=>fn.semanticHash!==program.functions[i]?.semanticHash))
    fail("program is not an additive extension of the pinned parent");
  if(moduleProofAcceptance(receipt).programStatus==="unchecked"&&program.functions.some(f=>f.ensures.length))
    fail("cannot mark declared program contracts unchecked");
  const task=compileNativeModuleGoalTask(base.program,program,p.goals);
  if(task.goalsHash!==p.goalsHash||hashObject(task.goals)!==hashObject(p.goals))fail("typed goal identity mismatch");
  const results=task.goals.map((goal,i)=>verifyNativeRelationCertificate(program,program,{kind:"goal",goal},p.certificates[i]));
  if(results.some(r=>r.status!=="verified"||r.claim!=="proven"))
    fail("independent certificate rejected: "+results.find(r=>r.status!=="verified"||r.claim!=="proven").reason);
  return {status:"verified",goalsHash:p.goalsHash,goals:results};
}

// --- Merged from src/native-program-journal.mjs (GS-CODE-RETIRE-ROOT-MJS-MASS-CLUSTER-R12) ---
// Shared recovery protocol for immutable, derived journal indexes.

const hash=value=>typeof value==="string"&&/^[a-f0-9]{64}$/.test(value);
const natural=value=>Number.isSafeInteger(value)&&value>=0;
const _r12g1_fail=message=>{throw new Error("Native journal index "+message);};
// Use the journal's existing immutable checkpoint and physical-prefix
// digest. A checkpoint is written at a sealed boundary, not the moving
// partial tail: subsequent appends cannot invalidate an ordinary prefix.
// No successful logical commit depends on this optional maintenance.
export function createNativeJournalIndexRecovery(journal,{schema,enabled=true,autoCompact=true,
  minRecords=128,maxRatio=0.5,shared,baseHead=journal.genesis,baseRecords=0,throughRevision=journal.openedRevision,
  authenticateSource=false,sourceProofMinBytes=1024*1024}={}){
  if(typeof schema!=="string"||!schema||!natural(minRecords)||minRecords<1||!Number.isFinite(maxRatio)||maxRatio<=0||
    !natural(baseHead?.revision)||!hash(baseHead.recordHash)||!natural(baseRecords)||
    !natural(throughRevision)||throughRevision<baseHead.revision||!natural(sourceProofMinBytes))
    _r12g1_fail("invalid checkpoint configuration");
  const base=baseHead.revision?{revision:baseHead.revision,recordHash:baseHead.recordHash}:undefined,
    fingerprints=createNativeJournalFingerprintCache(),checks={passes:0,hashedBytes:0,reusedFiles:0,
      committedFiles:0,committedBytes:0},
    physicalDigest=(revision,captureProof=false,reuseCommitted=false)=>{
      const result=journal.prefixDigest(revision,{from:base?.revision??0,fingerprints,captureProof,reuseCommitted});
      checks.passes++;checks.hashedBytes+=result.hashedBytes;checks.reusedFiles+=result.reusedFiles;
      checks.committedFiles+=result.committedFiles??0;checks.committedBytes+=result.committedBytes??0;
      return result;
    },
    inGeneration=checkpoint=>checkpoint&&checkpoint.head.revision>=baseHead.revision&&
      checkpoint.head.revision<=throughRevision;
  let status,source,target,restored,checkpointRevision;
  function restoreCheckpoint(checkpoint,restore){
    const {payload}=checkpoint;
    if(payload?.schema!==schema||(base?
      payload.base?.revision!==base.revision||payload.base?.recordHash!==base.recordHash:payload.base!==undefined)||
      checkpoint.head.revision<baseHead.revision||!hash(payload.sourceDigest)||!natural(payload.rawBytes)||
      payload.rawBytes<1||(payload.shared!==undefined?
        !shared||payload.compressed!==undefined:typeof payload.compressed!=="string"))_r12g1_fail("invalid checkpoint envelope");
    let installed;
    try{
      // A published proof is a commitment to the exact source bytes
      // checked while building the index, not a filesystem timestamp.
      const physical=authenticateSource&&payload.sourceProof?
        (installed=journal.installSourceProof(payload.sourceProof,{from:base?.revision??0,
          through:checkpoint.head.revision,digest:payload.sourceDigest})).physical:
        physicalDigest(checkpoint.head.revision);
      if(physical.digest!==payload.sourceDigest)_r12g1_fail("checkpoint source digest mismatch");
      if(payload.shared!==undefined){
        const raw=shared.open(payload.shared,checkpoint.head.revision);
        try{restore(raw,checkpoint.head.revision);}
        catch(error){raw.reader.close();throw error;}
      }else{
        const raw=inflateRawSync(Buffer.from(payload.compressed,"base64"),{maxOutputLength:payload.rawBytes});
        if(raw.length!==payload.rawBytes)_r12g1_fail("checkpoint length mismatch");
        restore(raw,checkpoint.head.revision);
      }
      return {...physical,sourceMode:installed?"demand":"full"};
    }catch(error){installed?.rollback();throw error;}
  }
  function restorePrefix(throughRevision,restore){
    if(!enabled)return undefined;
    // A delayed consumer of the same derived index can reuse a durable
    // prefix without retaining its inflated snapshot in every process.
    try{
      const checkpoint=journal.latestCheckpoint();
      if(!checkpoint||checkpoint.head.revision<baseHead.revision||checkpoint.head.revision>throughRevision)return undefined;
      restoreCheckpoint(checkpoint,restore);
      return checkpoint.head.revision;
    }catch{return undefined;}
  }
  function begin(restore,reset){
    let head=baseHead;
    if(!enabled)return head;
    try{
      const checkpoint=journal.latestCheckpoint();
      if(inGeneration(checkpoint)){
        checkpointRevision=checkpoint.head.revision;
        const physical=restoreCheckpoint(checkpoint,restore);
        head=checkpoint.head;restored={revision:checkpointRevision,digest:physical.digest,sourceMode:physical.sourceMode};
        status={status:"reused",revision:checkpointRevision,sourceBytes:physical.bytes,sourceFiles:physical.physicalFiles,
          sourceMode:physical.sourceMode};
      }
    }catch(error){
      reset();status={status:"rejected",reason:String(error.message??error)};
    }
    target=Math.max(baseHead.revision,autoCompact?Math.floor(throughRevision/nativeJournalPackSize)*nativeJournalPackSize:throughRevision);
    const minimum=Math.max(minRecords,Math.ceil((baseRecords+head.revision-baseHead.revision)/2)),
      initialRetained=base&&!restored&&baseRecords+target-baseHead.revision>=minRecords;
    if((initialRetained||target>=head.revision+minimum)&&target>=head.revision&&target>(checkpointRevision??-1)){
      try{source=physicalDigest(target,authenticateSource,restored?.sourceMode==="demand");}
      catch(error){status={...status,status:status?.status??"unavailable",maintenanceError:String(error.message??error)};}
    }
    return head;
  }
  function atRevision(head,encode,adopt,{stageDirect}={}){
    if(!source||head.revision!==target)return;
    const captured=source;source=undefined;
    let direct,published;
    try{
      // Genesis is read by openNativeJournal before the prefix capture.
      // Recheck its exact identity before certifying the replayed prefix.
      if(journal.read(0)?.recordHash!==journal.genesis.recordHash||
        base&&journal.read(base.revision)?.recordHash!==base.recordHash||
        physicalDigest(target,false,!!captured.committedFiles).digest!==captured.digest||
        restored&&physicalDigest(restored.revision,false,!!captured.committedFiles).digest!==restored.digest)
        _r12g1_fail("checkpoint source changed during replay");
      journal.sync();
      const sourceProof=captured.bytes>=sourceProofMinBytes||captured.committedFiles?captured.proof:undefined,
        envelope=rawBytes=>({schema,sourceDigest:captured.digest,rawBytes,...(base?{base}:{}),
          ...(sourceProof?{sourceProof}:{})});
      let raw,staged,payload,estimate;
      const useShared=candidate=>{
        if(!candidate)return false;
        payload={...envelope(candidate.rawBytes??raw?.length),shared:candidate.descriptor};
        estimate=candidate.bytes+Buffer.byteLength(JSON.stringify(payload))+512;
        if(estimate>captured.bytes*maxRatio)return false;
        staged=candidate;return true;
      };
      direct=stageDirect?.(target,{acceptAttachment:candidate=>
        candidate.bytes+Buffer.byteLength(JSON.stringify({...envelope(candidate.rawBytes),shared:candidate.descriptor}))+512
          <=captured.bytes*maxRatio});
      if(!useShared(direct)){
        direct?.discard?.();
        raw=encode();
        // A direct candidate already established the exact file size.
        // If it was uneconomic, do not reconstruct that same file again.
        if(direct||!useShared(shared?.stage(raw,target))){
          payload={...envelope(raw.length),compressed:deflateRawSync(raw).toString("base64")};
          estimate=Buffer.byteLength(JSON.stringify(payload))+512;
        }
      }
      if(estimate>captured.bytes*maxRatio){
        status={...status,status:status?.status??"not-beneficial",estimatedBytes:estimate,consideredRevision:target};return;
      }
      published=staged?.publish({adopt:!!adopt});
      const result=journal.checkpoint(head,payload);
      if(!result.superseded){
        status={status:"created",revision:target,sourceBytes:captured.bytes,
          sourceFiles:captured.physicalFiles,checkpointBytes:journal.checkpointStorage().storedBytes,
          sourceMode:sourceProof?"committed":"full",
          ...(captured.committedFiles?{extension:{committedFiles:captured.committedFiles,
            committedBytes:captured.committedBytes,hashedBytes:captured.hashedBytes}}:{}),
          ...(staged?.metrics?{construction:staged.metrics}:{})};
        if(sourceProof)journal.installSourceProof(sourceProof,{from:base?.revision??0,through:target,digest:captured.digest});
        if(staged&&adopt){
          const opened=published??shared.open(staged.descriptor,target);
          published=undefined;
          try{adopt(opened.reader,opened);}
          catch(error){opened.reader.close();throw error;}
        }
      }
    }catch(error){status={...status,status:status?.status??"unavailable",maintenanceError:String(error.message??error)};}
    finally{
      // A derived attachment is optional maintenance. Its cleanup must
      // not change the outcome of the authoritative journal operation.
      try{published?.reader.close();direct?.discard?.();}
      catch(error){status={...status,status:status?.status??"unavailable",maintenanceError:String(error.message??error)};}
    }
  }
  return Object.freeze({begin,atRevision,restorePrefix,willBuild:()=>!!source,stats:()=>status&&{
    ...status,verification:{...checks,cachedFiles:fingerprints.size,
      ...(journal.sourceVerification?.()?{demand:journal.sourceVerification()}: {})}}});
}

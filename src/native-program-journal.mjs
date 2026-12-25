import path from "node:path";
import { statSync } from "node:fs";
import { hashObject } from "./snapshot.mjs";
import { validateNativeProgram, traceNativeContextDeclaration } from "./native-language.mjs";
import { validateNativeModuleLayout, validateNativeModuleAdmission, admitNativeSourceModules, adoptNativeModuleOwnership, renderNativeDeclaration, NativeSourceProjectionOverflow } from "./native-source.mjs";
import { openNativeJournal, NativeJournalConflict, nativeJournalPackSize, createNativeJournalFingerprintCache, nativeObjectPageSize, nativeObjectRecordStream } from "./native-journal.mjs";
import { encodeProgramObjects, decodeProgramObjects, isNativeObjectHash, createNativeObjectReader, admitNativeObject, nativeGraphSchema, createNativeFunctionDirectory } from "./native-program-codec.mjs";
import { nativeObjectOrdinal, nativeRecoveredLocation, createNativeProgramLocations, encodeNativeProgramIndex, restoreNativeProgramIndex, createNativeSharedProgramIndexCodec, createNativeSharedMemoryIndexCodec, createNativeHashTupleIndex } from "./native-program-index.mjs";
import { nativeResourceClient } from "./native-resources.mjs";
import { createNativeActiveGoalIndex, nativeActiveGoalFingerprint } from "./native-edit-session.mjs";
import { compileNativeTask, nativeTaskGoalViews, verifyNativeRelationCertificate } from "./native-proof.mjs";
import { deflateRawSync, inflateRawSync } from "node:zlib";
import { createHash } from "node:crypto";
import { isNativeInvocation } from "./native-values.mjs";
import { projectNativeSourcePieces, nativeSourceViewProfile, nativeSourceViewNeedsTrace } from "./native-source-view.mjs";
import { encodeNativeExpressionGraph, nativeExpressionObject } from "./native-expression-graph.mjs";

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

// --- Merged from src/native-agent-memory.mjs (GS-CODE-RETIRE-ROOT-MJS-MASS-CLUSTER-R14) ---
// Durable semantic intent and handoff records, independent of disposable
// proof memoization. A handoff stores a delta, not a duplicate program or
// verification report. Its mathematical evidence is reconstructed on resume.
const indexSchema="gs-code/native-agent-memory-index-v1";
const retentionSchema="gs-code/native-agent-memory-retained-v1";
const _r14_0_hash=s=>typeof s==="string"&&/^[a-f0-9]{64}$/.test(s);
const rev=n=>Number.isSafeInteger(n)&&n>=0;
const _r14_0_fail=message=>{throw new Error("GS agent memory "+message);};
const _r14_0_exists=file=>{try{return statSync(file);}catch(e){if(e.code==="ENOENT")return undefined;throw e;}};
function describe(record){
  const {kind,id,revision,baseline}=record;
  if(kind==="task")return {kind,id,revision,baseline,goalsHash:record.goalsHash,
    functions:[...new Set(record.goals.map(g=>g.function))],goalCount:record.goals.length};
  return {kind,id,revision,baseline,candidate:record.candidate,taskId:record.taskId,
    functions:[...new Set(record.operations.map(o=>o.target.function))],operationCount:record.operations.length};
}
// Canonical preparation is also used by release preflight to name the
// exact handoff without appending to agent memory.
export function prepareNativeHandoff({revision,baseline,candidate,taskId,operations,intendedChanges}){
  const body={kind:"handoff",revision,baseline,candidate,operations,
    ...(taskId!==undefined?{taskId}:{}),...(intendedChanges!==undefined?{intendedChanges}:{})};
  return {...body,id:hashObject(["gs-code/native-handoff-v1",body])};
}
function validate(record){
  if(!record||!_r14_0_hash(record.id)||!rev(record.revision)||!_r14_0_hash(record.baseline))_r14_0_fail("invalid record");
  if(record.kind==="task"){
    if(!_r14_0_hash(record.goalsHash)||!Array.isArray(record.goals)||!record.goals.length||
      record.goals.some(g=>typeof g?.function!=="string")||
      record.id!==nativeTaskId(record.revision,record.baseline,record.goalsHash))_r14_0_fail("invalid task identity");
  }else if(record.kind==="handoff"){
    const {id,...body}=record;
    if(id!==hashObject(["gs-code/native-handoff-v1",body])||!_r14_0_hash(record.candidate)||
      !Array.isArray(record.operations)||record.operations.some(o=>typeof o?.target?.function!=="string")||
      record.taskId!==undefined&&!_r14_0_hash(record.taskId)||
      record.intendedChanges!==undefined&&(!Array.isArray(record.intendedChanges)||record.intendedChanges.some(n=>typeof n!=="string")))
      _r14_0_fail("invalid handoff identity");
  }else _r14_0_fail("unknown record kind");
  return record;
}
// Primary identity lookup is a packed exact ordinal directory. The
// immutable prefix lives in shared summary pages; only unpublished
// suffix summaries are ordinary objects owned by this process.
export function createNativeMemoryRows(){
  const locations=createNativeProgramLocations(),tail=[];
  let shared;
  const at=sequence=>{
    if(!rev(sequence)||sequence<1||sequence>locations.size)return undefined;
    return sequence<=(shared?.length??0)?shared.at(sequence-1):tail[sequence-1-(shared?.length??0)];
  };
  function atMany(sequences){
    if(!shared||sequences.length<8)return sequences.map(at);
    const result=new Array(sequences.length).fill(undefined),ordinals=[],positions=[];
    for(let i=0;i<sequences.length;i++){
      const sequence=sequences[i];
      if(!rev(sequence)||sequence<1||sequence>locations.size)continue;
      if(sequence<=shared.length){ordinals.push(sequence-1);positions.push(i);}
      else result[i]=tail[sequence-1-shared.length];
    }
    const rows=shared.getMany(ordinals);
    for(let i=0;i<positions.length;i++)result[positions[i]]=rows[i];
    return result;
  }
  function* values(){
    let sequence=0;
    if(shared)for(const summary of shared){
      if(sequence===locations.size)return;
      yield {sequence:++sequence,summary};
    }
    for(const summary of tail)yield {sequence:++sequence,summary};
  }
  return Object.freeze({
    get size(){return locations.size;},
    at,atMany,
    has:key=>locations.has(key),
    sequencesOf:keys=>locations.getMany(keys).map(ordinal=>ordinal===undefined?undefined:nativeObjectOrdinal(ordinal)+1),
    sequenceOf(key){
      const ordinal=locations.get(key);
      return ordinal===undefined?undefined:nativeObjectOrdinal(ordinal)+1;
    },
    get(key){
      const sequence=this.sequenceOf(key);
      if(sequence===undefined)return undefined;
      const summary=at(sequence);
      if(summary?.id!==key)_r14_0_fail("primary summary identity mismatch");
      return {sequence,summary};
    },
    getMany(keys){
      const sequences=this.sequencesOf(keys),rows=atMany(sequences);
      return sequences.map((sequence,i)=>{
        if(sequence===undefined)return undefined;
        if(rows[i]?.id!==keys[i])_r14_0_fail("primary summary identity mismatch");
        return {sequence,summary:rows[i]};
      });
    },
    sameSharedPage(reader,ordinal){
      if(!shared||shared.pageSize!==reader.pageSize||!reader.pageSize||ordinal%reader.pageSize||
        typeof shared.pageDigest!=="function"||typeof reader.pageDigest!=="function")return false;
      const end=Math.min(reader.length,ordinal+reader.pageSize);
      if(end>locations.size||end>shared.length||
        end!==Math.min(shared.length,ordinal+reader.pageSize))return false;
      const page=ordinal/reader.pageSize,digest=reader.pageDigest(page);
      return _r14_0_hash(digest)&&digest===shared.pageDigest(page);
    },
    set(key,{sequence,summary}){
      if(sequence!==locations.size+1||summary?.id!==key)_r14_0_fail("invalid primary summary append");
      if(sequence<=(shared?.length??0))locations.appendShared(1);
      else{locations.appendVerified(key);tail.push(summary);}
    },
    attachShared(reader,identities){
      if(shared||locations.size||tail.length||!rev(reader?.length)||typeof reader.at!=="function"||
        identities?.count!==reader.length)_r14_0_fail("invalid shared summary attachment");
      locations.attachShared(identities);shared=reader;
    },
    exposeValidatedPrefix(count){
      if(!shared||count!==shared.length||locations.size||tail.length)_r14_0_fail("invalid validated shared prefix");
      locations.appendShared(count);
    },
    adoptShared(reader,identities){
      if(reader.length!==locations.size||identities?.count!==reader.length)_r14_0_fail("shared summary adoption count mismatch");
      locations.adoptEncodedShared(identities);shared?.close();shared=reader;tail.length=0;
    },
    sortedSource:()=>locations.sortedSource(),
    values,
    *keys(){for(const {summary} of values())yield summary.id;},
    *[Symbol.iterator](){for(const entry of values())yield [entry.summary.id,entry];},
    stats(){
      const identities=locations.stats();
      return {records:locations.size,localRecords:tail.length,sharedRecords:shared?.length??0,
        identities,...(shared?{sharedPages:shared.stats()}: {})};
    },
    clear(){shared?.close();shared=undefined;tail.length=0;locations.clear();}
  });
}
export function openNativeAgentMemory(directory,{projectIdentity,revisionHash,programHistoryAt,handoffSnapshot,autoCompact=true,deduplicateFragments=true,deduplicateExpressions=true,programObjects,shareProgramExpressions=true,indexCheckpoints=true,indexCheckpointMinRecords=256,indexCheckpointMaxRatio=0.5,sharedIndexMinObjects=32768,
  sharedSummaryMinRecords=Math.min(4096,sharedIndexMinObjects),sharedSummaryPageSize=16,
  sharedSelectionMinRecords=Math.max(4096,sharedSummaryMinRecords),authenticatedIndexPages=true,authenticatedSourceMinBytes=1024*1024,resources}){
  const root=path.resolve(directory),identity=hashObject(["gs-code/native-agent-memory-v1",projectIdentity]);
  const index=createNativeMemoryRows(),byRevision=createNativeMemoryPostings(),byFunction=createNativeMemoryPostings(),
    byKind=createNativeMemoryPostings(),byGoal=createNativeMemoryPostings(),byTask=createNativeMemoryPostings(),
    forgottenTaskHandoffs=new Map();
  const summaryAt=sequence=>index.at(sequence),selections={byRevision,byFunction,byGoal,byTask};
  function taskRecords(taskId){
    const sequence=index.sequenceOf(taskId),task=byKind.get("task").has(sequence)?sequence:undefined;
    return mergeNativePostingGroups(singletonNativePosting(task),byTask.get(taskId));
  }
  function attachKind(shape){
    byKind.attachShared({get:kind=>shape.kind(kind),stats:()=>({
      groups:Number(shape.kind("task").size>0)+Number(shape.kind("handoff").size>0),entries:shape.records})},shape.records);
  }
  let selectionReader;
  function attachSelections(reader){
    if(!reader||reader.records<1)_r14_0_fail("invalid shared selection reader");
    for(const [domain,postings] of Object.entries(selections))postings.attachShared(reader.domain(domain),reader.records);
    selectionReader?.close();selectionReader=reader;
  }
  const newFragments=()=>createNativeMemoryFragments({deduplicateExpressions,preferPackedSize:autoCompact,programObjects,shareProgramExpressions});
  let fragments=newFragments(),catalogResident=false,catalogDemand=false,catalogStats,
    catalogBuilds=0,catalogReleases=0,catalogRestored=0,catalogReplayed=0;
  let catalogPool=resources,catalogResource,catalogDepth=0,catalogAccounted=0,catalogEvictions=0;
  let retentionHead,retainedCount=0,retainedPageHashes=[];
  if(!rev(indexCheckpointMinRecords)||indexCheckpointMinRecords<1||!Number.isFinite(indexCheckpointMaxRatio)||indexCheckpointMaxRatio<=0||
    !rev(sharedIndexMinObjects)||sharedIndexMinObjects<1||!rev(sharedSummaryMinRecords)||sharedSummaryMinRecords<1||
    !rev(sharedSummaryPageSize)||sharedSummaryPageSize<1||sharedSummaryPageSize>nativeObjectPageSize||
    !rev(sharedSelectionMinRecords)||sharedSelectionMinRecords<1)
    _r14_0_fail("invalid index checkpoint configuration");
  const history=typeof programHistoryAt==="function"?{projectIdentity,revisionHash,recordHash:programHistoryAt}:undefined,
    sharedIndex=createNativeSharedMemoryIndexCodec(path.join(root,"checkpoints"),{minObjects:sharedIndexMinObjects,
      authenticatedPages:authenticatedIndexPages,history});
  let journal,head,closed=false,poisoned=false,lastReplay,indexRecovery,restoredPrefix,publicationCache,pendingProjection,lifecycleProjection,lastPrefixComparison,
    summaryValidation;
  function clearIndexes(){
    index.clear();byRevision.clear();byFunction.clear();byKind.clear();byGoal.clear();byTask.clear();forgottenTaskHandoffs.clear();
    selectionReader?.close();selectionReader=undefined;
    fragments.reset();catalogResident=false;catalogStats=undefined;restoredPrefix=undefined;
    publicationCache?.clear();publicationCache=undefined;pendingProjection=lifecycleProjection=lastPrefixComparison=summaryValidation=undefined;
    retentionHead=undefined;retainedCount=0;retainedPageHashes=[];
  }
  function indexSummary(summary,sequence,restored=false,sharedRow=false){
    if(sequence!==index.size+1)_r14_0_fail("invalid index summary sequence");
    validateNativeMemorySummary(summary,{revisionHash,taskOf:id=>index.get(id)?.summary,restored,sharedRow});
    const {id,kind}=summary;
    // The ordered identity directory proves the shared prefix bijection.
    if((!sharedRow&&index.has(id))||forgottenTaskHandoffs.has(id))_r14_0_fail("duplicate durable record");
    index.set(id,{sequence,summary});
    if(!sharedRow)byKind.append(kind,sequence);
    if(kind==="handoff"&&pendingProjection)pendingProjection.unseen.add(sequence);
    if(sequence>(selectionReader?.records??0))
      for(const [domain,key] of nativeMemorySelectionKeys(summary))selections[domain].append(key,sequence);
  }
  function indexRecord(record,sequence){
    validate(record);indexSummary(describe(record),sequence);
  }
  const indexSnapshot=raw=>Buffer.isBuffer(raw)?JSON.parse(raw.toString("utf8")):raw.metadata;
  const logicalCount=revision=>retainedCount+revision-(retentionHead?.revision??0);
  function recoveryFor(baseHead=journal.genesis,baseRecords=0,throughRevision=journal.openedRevision){
    return createNativeJournalIndexRecovery(journal,{schema:indexSchema,enabled:indexCheckpoints,autoCompact,
      minRecords:indexCheckpointMinRecords,maxRatio:indexCheckpointMaxRatio,shared:sharedIndex,
      authenticateSource:authenticatedIndexPages,sourceProofMinBytes:authenticatedSourceMinBytes,
      baseHead,baseRecords,throughRevision});
  }
  function restoreIndex(raw,revision){
    const snapshot=indexSnapshot(raw),summaries=snapshot.summaries;
    const sharedRows=raw.readers?.summaries;
    if((!Array.isArray(summaries)&&summaries!==sharedRows)||summaries?.length!==logicalCount(revision))
      _r14_0_fail("invalid index checkpoint rows");
    if(sharedRows){index.attachShared(sharedRows,raw.readers.identities);attachKind(sharedRows.shape);}
    if(raw.readers?.selections)attachSelections(raw.readers.selections);
    const validation=sharedRows?.historyValidation;
    if(validation&&raw.readers?.selections){
      // The publisher checked the same semantic contract on every row.
      // The current program cursor matches the committed history root.
      index.exposeValidatedPrefix(summaries.length);
      summaryValidation={mode:"history-commitment",reusedRows:summaries.length,validatedRows:0,
        through:validation.through,recordHash:validation.recordHash};
    }else{
      let sequence=0;
      for(const summary of summaries)indexSummary(summary,++sequence,true,!!sharedRows);
      summaryValidation={mode:"rows",reusedRows:0,validatedRows:sequence};
    }
    // A shared catalog needs only its routing buffers even during cold
    // replay. Adopt it temporarily for the suffix and release it for
    // read-only sessions at the existing operation boundary.
    if(catalogDemand||raw.readers){
      fragments.restore(snapshot.fragments,summaries,raw.readers);catalogResident=true;
    }
    restoredPrefix=true;
  }
  function encodedSummary(summary){
    // Derived identities are reconstructed, not redundantly stored.
    if(summary.kind==="task"){const {id,...rest}=summary;return rest;}
    const {goalsHash,...rest}=summary;return rest;
  }
  const indexSummaries=()=>Array.from(index.values(),({summary})=>encodedSummary(summary));
  function encodeIndex(){
    ensureCatalog();
    return Buffer.from(JSON.stringify({summaries:indexSummaries(),fragments:fragments.snapshot()}),"utf8");
  }
  function stageIndex(revision,options){
    ensureCatalog();
    const tables=fragments.indexStorage();
    const paged=index.size>=sharedSummaryMinRecords,objects=tables.fragments.objects+tables.expressions.objects;
    if(objects+(paged?index.size:0)<sharedIndexMinObjects)return undefined;
    // Small metadata catalogs are inexpensive to retain, and sequential
    // selection is faster in memory. Large catalogs use shared pages
    // independently of the number of interned expression vertices.
    if(!paged)return sharedIndex.stageDirect({summaries:indexSummaries(),...fragments.sortedSnapshot()},revision);
    const summaries={length:index.size,*[Symbol.iterator](){for(const {summary} of index.values())yield summary;}};
    return sharedIndex.stageDirect({summaries,pagedSummaries:true,summaryPageSize:sharedSummaryPageSize,
      sharedSelections:authenticatedIndexPages&&index.size>=sharedSelectionMinRecords,
      primary:index.sortedSource(),...fragments.sortedSnapshot()},revision,options);
  }
  function checkpointIndex(recovery=indexRecovery){
    recovery?.atRevision(head,encodeIndex,(_reader,raw)=>{
      const snapshot=indexSnapshot(raw),summaries=checkCatalogPrefix(snapshot,head.revision),codec=newFragments();
      try{codec.restore(snapshot.fragments,summaries,raw.readers);}
      catch(error){codec.reset();throw error;}
      if(raw.readers?.summaries){
        index.adoptShared(raw.readers.summaries,raw.readers.identities);attachKind(raw.readers.summaries.shape);
      }
      if(raw.readers?.selections)attachSelections(raw.readers.selections);
      fragments.reset();fragments=codec;catalogResident=true;
    },{stageDirect:stageIndex});
  }
  function releaseCatalog(){
    if(!catalogResident)return false;
    catalogStats={head:head?.recordHash,stats:fragments.stats()};
    fragments.reset();catalogResident=false;catalogReleases++;
    publicationCache?.clear();publicationCache=undefined;
    return true;
  }
  function catalogBytes(){
    if(!catalogResident)return 0;
    const tables=fragments.indexStorage();
    return tables.fragments.allocatedBytes+tables.expressions.allocatedBytes;
  }
  function accountCatalog(){
    const bytes=catalogBytes();
    if(!catalogResource&&bytes&&catalogPool!==false)
      catalogResource=nativeResourceClient(catalogPool,"memory-fragments",target=>{
        if(target>=catalogAccounted)return catalogAccounted;
        // The pool invokes this only outside a pinned catalog operation.
        // The journal remains authoritative; eviction cannot retire tasks.
        catalogDemand=false;
        if(releaseCatalog())catalogEvictions++;
        catalogAccounted=0;return 0;
      },{priority:0,atomic:true});
    if(catalogResource&&bytes!==catalogAccounted){
      catalogAccounted=bytes;catalogResource.update(bytes);
    }
  }
  function withCatalogWork(fn){
    const outer=catalogDepth++===0,pin=outer?catalogResource:undefined;
    pin?.begin();
    try{return fn();}
    finally{
      catalogDepth--;
      if(outer){try{accountCatalog();}finally{pin?.end();}}
    }
  }
  function setResourcePool(pool){
    if(catalogPool===pool)return;
    if(catalogDepth)_r14_0_fail("cannot replace a pinned catalog resource pool");
    catalogResource?.close();catalogResource=undefined;catalogAccounted=0;
    catalogPool=pool;accountCatalog();
  }
  function catalogResidency(){
    const tables=fragments.indexStorage();
    return {resident:catalogResident,records:catalogResident?index.size:0,
      locations:tables.fragments.objects+tables.expressions.objects,
      sharedLocations:(tables.fragments.sharedObjects??0)+(tables.expressions.sharedObjects??0),
      localLocations:(tables.fragments.tailObjects??tables.fragments.objects)+(tables.expressions.tailObjects??tables.expressions.objects),
      sharedFileBytes:(tables.fragments.sharedFileBytes??0)+(tables.expressions.sharedFileBytes??0),
      sharedReads:(tables.fragments.sharedReads??0)+(tables.expressions.sharedReads??0),
      allocatedBytes:catalogResident?tables.fragments.allocatedBytes+tables.expressions.allocatedBytes:0,
      builds:catalogBuilds,releases:catalogReleases,evictions:catalogEvictions,
      restoredRecords:catalogRestored,replayedRecords:catalogReplayed};
  }
  function checkCatalogPrefix(snapshot,revision){
    const summaries=snapshot.summaries,count=logicalCount(revision);
    if(!summaries||typeof summaries[Symbol.iterator]!=="function"||summaries.length!==count||count>index.size)
      _r14_0_fail("invalid catalog checkpoint rows");
    const paged=!Array.isArray(summaries);
    let comparedRows=0,reusedRows=0,reusedPages=0;
    if(paged&&rev(summaries.pageSize)&&summaries.pageSize>0&&typeof summaries.at==="function"){
      for(let start=0;start<count;start+=summaries.pageSize){
        const end=Math.min(count,start+summaries.pageSize);
        // Both readers independently established the exact compressed
        // page bytes and their logical hashes. Equality of a complete
        // page proves equality of every row, without decoding it again.
        if(index.sameSharedPage(summaries,start)){reusedRows+=end-start;reusedPages++;continue;}
        for(let i=start;i<end;i++){
          if(hashObject(summaryAt(i+1))!==hashObject(summaries.at(i)))_r14_0_fail("catalog checkpoint summary mismatch");
          comparedRows++;
        }
      }
    }else{
      let i=0;
      for(const row of summaries){
        const summary=summaryAt(++i);
        if(hashObject(paged?summary:encodedSummary(summary))!==hashObject(row))
          _r14_0_fail("catalog checkpoint summary mismatch");
        comparedRows++;
      }
      if(i!==count)_r14_0_fail("incomplete catalog checkpoint rows");
    }
    lastPrefixComparison={comparedRows,reusedRows,reusedPages};
    return summaries;
  }
  function ensureCatalog(){
    if(catalogResident)return;
    const codec=newFragments(),cache=createMemoryReplayCache();
    let restored=0;
    // On first write, prefer the verified derived prefix already present
    // in the journal. A reader never keeps its inflated location arrays.
    if(indexRecovery&&head){
      const revision=indexRecovery.restorePrefix(head.revision,(raw,revision)=>{
        const snapshot=indexSnapshot(raw),summaries=checkCatalogPrefix(snapshot,revision);
        try{codec.restore(snapshot.fragments,summaries,raw.readers);}
        finally{raw.readers?.summaries?.close();raw.readers?.identities?.close();raw.readers?.selections?.close();}
      });
      if(revision!==undefined)restored=logicalCount(revision);
      else codec.reset();
    }
    const load=sequentialSource(cache);
    let replayed=0;
    try{
      for(const [id,{sequence,summary}] of index){
        if(sequence<=restored)continue;
        const entry=load(sequence);
        if(!entry)_r14_0_fail("missing catalog record");
        const record=codec.decode(entry.payload,sequence,load,cache);
        validate(record);
        const actual=describe(record);
        if(actual.kind==="handoff"&&actual.taskId)actual.goalsHash=index.get(actual.taskId)?.summary.goalsHash;
        if(record.id!==id||hashObject(actual)!==hashObject(summary))_r14_0_fail("catalog record summary mismatch");
        codec.observe(entry.payload,record,sequence,cache,load);replayed++;
      }
    }finally{cache.clear();}
    fragments.reset();fragments=codec;catalogResident=true;catalogBuilds++;
    catalogRestored=restored;catalogReplayed=replayed;
    if(restored)restoredPrefix=true;
  }
  const retentionAdvanced=()=>journal&&journal.checkpointRevision()>(retentionHead?.revision??0);
  // Fragment references are logical record ordinals, independent of the
  // physical journal revision. A replacement snapshot renumbers its live
  // records; later single-record commits continue the same ordinal space.
  function retainedPage(page,cache){
    const key="retained:"+retentionHead.revision+":"+page;
    return cache.load(key,()=>{
      const at=page*nativeObjectPageSize;
      let result=journal.readObjectPage(retentionHead.revision,at,retainedCount)?.objects;
      if(!result){
        const allKey="retained-all:"+retentionHead.revision;
        const all=cache.load(allKey,()=>{
          const entry=journal.read(retentionHead.revision);
          if(!entry||entry.recordHash!==retentionHead.recordHash||!Array.isArray(entry.payload.records))
            _r14_0_fail("missing retained snapshot");
          return {revision:allKey,payload:entry.payload.records};
        });
        result=all.slice(at,at+nativeObjectPageSize);
      }
      if(hashObject(result)!==retainedPageHashes[page])_r14_0_fail("retained page fingerprint mismatch");
      return {revision:key,payload:result};
    });
  }
  function source(sequence,cache){
    if(sequence<=retainedCount){
      const items=retainedPage(Math.floor((sequence-1)/nativeObjectPageSize),cache);
      return {revision:sequence,payload:items[(sequence-1)%nativeObjectPageSize]};
    }
    const revision=(retentionHead?.revision??0)+sequence-retainedCount;
    const entry=journal.read(revision);
    return entry&&{revision:sequence,payload:entry.payload};
  }
  // Sequential reconstruction keeps its current page even when that
  // page is individually larger than the optional replay cache.
  function sequentialSource(cache){
    let primary,primaryStart=-1;
    return sequence=>{
      if(sequence<=retainedCount){
        const start=Math.floor((sequence-1)/nativeObjectPageSize)*nativeObjectPageSize;
        if(start!==primaryStart&&start>primaryStart){
          primary=retainedPage(start/nativeObjectPageSize,cache);primaryStart=start;
        }
        const at=sequence-1-primaryStart;
        if(primary&&at>=0&&at<primary.length)return {revision:sequence,payload:primary[at]};
      }
      return source(sequence,cache);
    };
  }
  function bindRetention(entry){
    const {schema,records,forgottenTaskHandoffs:links=[]}=entry.payload,stream=entry[nativeObjectRecordStream],
      count=stream?.count??records?.length;
    if(schema!==retentionSchema||!rev(count)||!stream&&!Array.isArray(records))_r14_0_fail("invalid retained snapshot");
    validateLinks(links);
    clearIndexes();
    // The verified page fingerprints come from the complete logical
    // journal hash check. Fragment references can read prior pages without
    // retaining the full replacement array.
    retentionHead=journal.cursor(entry);retainedCount=count;
    if(stream)retainedPageHashes=stream.pageHashes.slice();
    else for(let i=0;i<count;i+=nativeObjectPageSize)
      retainedPageHashes.push(hashObject(records.slice(i,i+nativeObjectPageSize)));
    head=retentionHead;
    return {records,stream,links,count};
  }
  function restoreRetentionLinks(links){
    for(const [id,taskId] of links){
      if(index.has(id))_r14_0_fail("forgotten handoff remains in retained records");
      forgottenTaskHandoffs.set(id,taskId);
    }
  }
  function ingestSnapshot(entry,prepared,forceCatalog=false){
    const {records,stream,links,count}=bindRetention(entry);
    const adopted=!!(prepared&&prepared.summaries.length===count&&
      (stream?prepared.streamed===true:prepared.records===records));
    if(adopted){
      fragments=prepared.codec;catalogResident=true;
      for(let i=0;i<count;i++)indexSummary(prepared.summaries[i],i+1);
    }else{
      const cache=createMemoryReplayCache(),local=stream?sequentialSource(cache):
        sequence=>({revision:sequence,payload:records[sequence-1]});
      catalogResident=catalogDemand||forceCatalog;
      for(let i=0;i<count;i++){
        const sequence=i+1,payload=local(sequence)?.payload,record=fragments.decode(payload,sequence,local,cache);
        indexRecord(record,sequence);
        if(catalogResident)fragments.observe(payload,record,sequence,cache,local);
        else fragments.rememberSource(payload,sequence,cache);
      }
    }
    restoreRetentionLinks(links);
    head=retentionHead;indexRecovery=undefined;return adopted;
  }
  function openRetainedGeneration(entry){
    const info=bindRetention(entry),recovery=recoveryFor(retentionHead,retainedCount,
      Math.max(journal.openedRevision,retentionHead.revision));
    const restored=recovery.begin((raw,revision)=>{
      restoreIndex(raw,revision);restoreRetentionLinks(info.links);
    },()=>bindRetention(entry));
    if(recovery.stats()?.status==="reused")head=restored;
    else ingestSnapshot(entry,undefined,recovery.willBuild());
    indexRecovery=recovery;
    checkpointIndex(recovery);
  }
  function checkpointRetainedCatalog(){
    if(!indexCheckpoints||retentionAdvanced())return;
    const recovery=recoveryFor(retentionHead,retainedCount,head.revision);
    // The publisher already owns the exact checked replacement. If
    // another agent has published its derived index, validate its summary
    // prefix but do not replace the authoritative resident state.
    recovery.begin((raw,revision)=>{
      try{checkCatalogPrefix(indexSnapshot(raw),revision);}
      finally{raw.reader?.close();}
    },()=>{});
    indexRecovery=recovery;checkpointIndex(recovery);
  }
  function refresh(create=false){return withCatalogWork(()=>refreshInner(create));}
  function refreshInner(create=false){
    if(closed)_r14_0_fail("closed");
    if(poisoned)_r14_0_fail("requires reopening");
    let opened=false;
    if(!journal){
      if(!create&&!_r14_0_exists(path.join(root,"commits","0000000000000000.json")))return;
      journal=openNativeJournal(root,{kind:"agent-memory",identity,autoCompact,objectPages:true,streamRetention:true,
        retainedPrefixSchema:retentionSchema,separateRetention:true,...(create?{initial:{schema:"gs-code/native-agent-memory-v1"}}:{})});
      const genesis=journal.takeGenesisPayload();
      if(genesis?.schema!=="gs-code/native-agent-memory-v1")_r14_0_fail("invalid genesis");
      opened=true;
      let retained=journal.takeRetentionAnchor();
      if(retained){
        for(;;){
          try{openRetainedGeneration(retained.entry);break;}
          catch(error){
            if(journal.checkpointRevision()<=retained.head.revision){poisoned=true;throw error;}
            retained=journal.latestRetention();
            if(!retained)_r14_0_fail("missing retention anchor");
          }
        }
      }else{
        indexRecovery=recoveryFor();
        head=indexRecovery.begin(restoreIndex,clearIndexes);
      }
    }
    const restoredRecords=opened?index.size:0;
    let replayed=0;
    for(;;){
      const cache=createMemoryReplayCache(),load=sequence=>source(sequence,cache);
      try{
        // A writer or a process constructing a sealed checkpoint needs
        // the authoring catalog. Ordinary readers do not.
        if((catalogDemand||opened&&indexRecovery?.willBuild())&&!catalogResident)ensureCatalog();
        // Every old CAS slot remains occupied, even after its body is
        // retired. A missing next slot is therefore the ordinary exact
        // tail; only an encountered sentinel or failed historical read
        // requires discovering a newer retention anchor. Do not scan the
        // checkpoint directory on every unchanged queue query.
        const options={requireRetained:true};
        for(let entry=journal.next(head,options);entry;entry=journal.next(head,options)){
          if(entry.payload?.schema===retentionSchema){
            if(journal.checkpointRevision()===entry.revision)openRetainedGeneration(entry);
            else ingestSnapshot(entry);
            cache.clear();
          }
          else{
            const sequence=index.size+1,record=fragments.decode(entry.payload,sequence,load,cache);
            indexRecord(record,sequence);
            if(catalogResident)fragments.observe(entry.payload,record,sequence,cache,load);
            else fragments.rememberSource(entry.payload,sequence,cache);
            head=journal.cursor(entry);
          }
          replayed++;
          checkpointIndex();
        }
        if(replayed)journal.sync();
        if(replayed||opened)lastReplay={records:replayed,...cache.stats(),...(restoredRecords?{restoredRecords}:{})};
        if(!catalogDemand)releaseCatalog();
        break;
      }catch(error){
        if(retentionAdvanced()){
          const retained=journal.latestRetention();
          if(!retained)_r14_0_fail("missing retention anchor");
          openRetainedGeneration(retained.entry);replayed++;continue;
        }
        poisoned=true;throw error;
      }
    }
  }
  function read(id,cache){
    const entry=index.get(id);
    if(!entry)return undefined;
    const context=cache??createMemoryReplayCache(),load=sequence=>source(sequence,context),stored=load(entry.sequence);
    if(!stored)_r14_0_fail("missing durable record");
    const record=fragments.decode(stored.payload,entry.sequence,load,context);
    context.remember(entry.sequence,stored.payload);
    validate(record);
    if(record.id!==id)_r14_0_fail("record identity mismatch");
    const actual=describe(record);
    if(actual.kind==="handoff"&&actual.taskId)actual.goalsHash=index.get(actual.taskId)?.summary.goalsHash;
    if(hashObject(actual)!==hashObject(entry.summary))_r14_0_fail("record summary mismatch");
    return cache?structuredClone(record):record;
  }
  function validateLinks(links){
    if(!Array.isArray(links)||links.some((row,i)=>!Array.isArray(row)||row.length!==2||
      !_r14_0_hash(row[0])||!_r14_0_hash(row[1])||i>0&&links[i-1][0]>=row[0]))_r14_0_fail("invalid forgotten task handoff identities");
  }
  function retentionLinks(snapshot){
    const links=new Map(forgottenTaskHandoffs);
    // Explicit handoff tombstones are already in the program journal.
    // Only the late dependent handoffs need a compact identity link.
    for(const sequence of byKind.get("handoff")){
      const {id,taskId}=summaryAt(sequence);
      if(taskId&&snapshot?.taskState?.(taskId).state==="forgotten"&&snapshot.state(id).state!=="forgotten")
        links.set(id,taskId);
    }
    return links;
  }
  function disposition(snapshot,summary){
    if(!summary)return {};
    return summary.kind==="task"?(snapshot?.taskState?.(summary.id)??{}):
      (snapshot?.state(summary.id,summary.taskId)??{state:"pending"});
  }
  function assertWritable(record){
    const snapshot=handoffSnapshot?.();
    if(disposition(snapshot,record).state==="forgotten"||
      record.taskId!==undefined&&snapshot?.taskState?.(record.taskId).state==="forgotten"){
      const error=new Error("GS agent memory forgotten "+record.kind+" "+record.id);
      error.code=record.kind==="task"?"GS_NATIVE_FORGOTTEN_TASK":"GS_NATIVE_FORGOTTEN_HANDOFF";
      throw error;
    }
  }
  function get(id){
    for(let attempt=0;attempt<16;attempt++){
      refresh();
      if(disposition(handoffSnapshot?.(),index.get(id)?.summary).state==="forgotten")return undefined;
      try{return read(id);}
      catch(error){if(!retentionAdvanced())throw error;}
    }
    _r14_0_fail("concurrent read requires retry");
  }
  function put(record){return withCatalogWork(()=>putInner(record));}
  function putInner(record){
    validate(record);catalogDemand=true;refresh(true);
    if(revisionHash(record.revision)!==record.baseline)_r14_0_fail("unknown record baseline");
    for(let attempt=0;attempt<16;attempt++){
      assertWritable(record);
      if(record.taskId!==undefined){
        const task=index.get(record.taskId)?.summary;
        if(task?.kind!=="task"||task.revision>record.revision)_r14_0_fail("unknown or incompatible handoff task");
      }
      if(index.has(record.id)){
        let old;
        try{old=read(record.id);}
        catch(error){if(retentionAdvanced()){refresh();continue;}throw error;}
        if(hashObject(old)!==hashObject(record))_r14_0_fail("conflicting record identity");
        return record.id;
      }
      if(!catalogResident){
        try{ensureCatalog();}
        catch(error){if(retentionAdvanced()){refresh();continue;}throw error;}
      }
      const programProofs=shareProgramExpressions&&programObjects?new Map():undefined;
      const payload=deduplicateFragments?fragments.encode(record,programProofs):record;
      // A restored dictionary is a derived acceleration structure. Check
      // every reference it selects against the authoritative record before
      // allowing it to influence a new durable publication.
      const verify=restoredPrefix&&Array.isArray(payload)||fragments.requiresVerification(payload);
      const cache=verify?(publicationCache??=createMemoryReplayCache(256*1024)):createMemoryReplayCache();
      const sequence=index.size+1,load=n=>source(n,cache);
      try{if(verify)fragments.decode(payload,sequence,load,cache,programProofs);}
      catch(error){if(retentionAdvanced()){refresh();continue;}throw error;}
      let entry;
      try{entry=journal.append(head,payload);}
      catch(error){if(error instanceof NativeJournalConflict){refresh();continue;}throw error;}
      try{
        indexRecord(record,sequence);fragments.observe(entry.payload,record,sequence,cache,load,false);
        head=journal.cursor(entry);
      }catch(error){poisoned=true;throw error;}
      // The task can be forgotten by a program CAS between the memory
      // preflight and append. Such an unaccepted record is unreachable;
      // report the concurrent deletion rather than returning success.
      assertWritable(record);return record.id;
    }
    _r14_0_fail("concurrent writes require retry");
  }
  // Program receipts already enumerate every exception to the default
  // available-task / pending-handoff disposition. Resolve only those
  // ordinals and changed/new rows, rather than scanning summary pages.
  function lifecycleExceptions(snapshot){
    if(typeof snapshot?.nonPendingHandoffs!=="function"||typeof snapshot.forgottenTaskIds!=="function"||
      typeof snapshot.changesSince!=="function"||typeof snapshot.changedTasksSince!=="function")return undefined;
    const initial=!lifecycleProjection||snapshot.revision<lifecycleProjection.revision,
      states=initial?new Map():lifecycleProjection.states,affected=new Set();
    const handoffs=byKind.get("handoff");
    function addHandoffs(ids){
      let batch=[];
      function flush(){
        for(const sequence of index.sequencesOf(batch))if(sequence!==undefined&&handoffs.has(sequence))affected.add(sequence);
        batch=[];
      }
      for(const id of ids){batch.push(id);if(batch.length===4096)flush();}
      if(batch.length)flush();
    }
    const addTask=id=>{for(const sequence of taskRecords(id))affected.add(sequence);};
    if(initial){
      addHandoffs(snapshot.nonPendingHandoffs());
      for(const id of snapshot.forgottenTaskIds())addTask(id);
    }else{
      addHandoffs(snapshot.changesSince(lifecycleProjection.revision));
      for(const id of snapshot.changedTasksSince(lifecycleProjection.revision))addTask(id);
      for(let sequence=lifecycleProjection.records+1;sequence<=index.size;sequence++)affected.add(sequence);
    }
    let batch=[];
    function apply(){
      const summaries=index.atMany(batch);
      for(let i=0;i<batch.length;i++){
        const sequence=batch[i],summary=summaries[i],life=disposition(snapshot,summary);
        if(life.state==="forgotten"||summary.kind==="handoff"&&life.state!=="pending")states.set(sequence,life);
        else states.delete(sequence);
      }
      batch=[];
    }
    for(const sequence of affected){batch.push(sequence);if(batch.length===4096)apply();}
    if(batch.length)apply();
    lifecycleProjection={states,revision:snapshot.revision,records:index.size,
      last:{examined:affected.size,mode:initial?"initial":"incremental"}};
    return states;
  }
  function pendingHandoffs(snapshot,exceptions){
    // Only outstanding IDs are retained in this derived selection. Build
    // lazily on first demand, then touch only new memory records or IDs
    // mentioned by subsequent program receipts. No proposal body is loaded.
    if(!pendingProjection||snapshot.revision<pendingProjection.revision){
      const ids=new Set();let examined=0;
      for(const sequence of byKind.get("handoff")){
        examined++;
        if((exceptions?exceptions.get(sequence)?.state??"pending":disposition(snapshot,summaryAt(sequence)).state)==="pending")
          ids.add(sequence);
      }
      pendingProjection={ids,revision:snapshot.revision,unseen:new Set(),
        builds:(pendingProjection?.builds??0)+1,last:{examined,mode:"initial"}};
    }else{
      const {ids,unseen}=pendingProjection,affected=new Set(unseen);
      for(const id of snapshot.changesSince(pendingProjection.revision)){
        const sequence=index.sequenceOf(id);
        if(sequence!==undefined&&byKind.get("handoff").has(sequence))affected.add(sequence);
      }
      for(const taskId of snapshot.changedTasksSince?.(pendingProjection.revision)??[])
        for(const sequence of byTask.get(taskId))if(byKind.get("handoff").has(sequence))affected.add(sequence);
      let reorder=false;
      // New memory rows have monotonically increasing sequence numbers.
      // A restored old handoff can precede them; preserve authoring order
      // for pagination regardless of the order of program transactions.
      for(const sequence of affected){
        if((exceptions?exceptions.get(sequence)?.state??"pending":disposition(snapshot,summaryAt(sequence)).state)==="pending"){
          if(!ids.has(sequence)){
            ids.add(sequence);
            if(!unseen.has(sequence))reorder=true;
          }
        }else ids.delete(sequence);
      }
      if(reorder)pendingProjection.ids=new Set([...ids].sort((a,b)=>a-b));
      unseen.clear();pendingProjection.revision=snapshot.revision;
      pendingProjection.last={examined:affected.size,mode:"incremental"};
    }
    return pendingProjection.ids;
  }
  function storageTotals(){
    const commits=journal.storage(head.revision),checkpoints=journal.checkpointStorage();
    return {...commits,storedBytes:commits.storedBytes+checkpoints.storedBytes,
      allocatedBytes:commits.allocatedBytes+checkpoints.allocatedBytes,checkpointFiles:checkpoints.files};
  }
  return Object.freeze({
    putTask({revision,baseline,goalsHash,goals}){
      return put({kind:"task",id:nativeTaskId(revision,baseline,goalsHash),revision,baseline,goalsHash,goals});
    },
    putHandoff(input){return put(prepareNativeHandoff(input));},
    get(id){if(!_r14_0_hash(id))_r14_0_fail("invalid identity");return get(id);},
    missingTasks(ids){
      if(!Array.isArray(ids)||ids.some(id=>!_r14_0_hash(id)))_r14_0_fail("invalid task identities");
      refresh();
      const tasks=byKind.get("task"),sequences=index.sequencesOf(ids);
      return ids.filter((_id,i)=>!tasks.has(sequences[i]));
    },
    handoffTaskIds(ids){
      if(!Array.isArray(ids)||ids.some(id=>!_r14_0_hash(id)))_r14_0_fail("invalid handoff identities");
      refresh();
      const entries=index.getMany(ids);
      return new Map(ids.map((id,i)=>[id,entries[i]?.summary.taskId??forgottenTaskHandoffs.get(id)]));
    },
    forgottenHandoffLinks(){
      refresh();return [...retentionLinks(handoffSnapshot?.())].sort((a,b)=>a[0]<b[0]?-1:1);
    },
    taskDependents(ids){
      if(!Array.isArray(ids)||ids.some(id=>!_r14_0_hash(id)))_r14_0_fail("invalid task identities");
      refresh();const snapshot=handoffSnapshot?.(),handoffs=byKind.get("handoff"),result=new Map(),
        positions=[],sequences=[];
      function flush(){
        const summaries=index.atMany(sequences);
        for(let i=0;i<summaries.length;i++){
          const summary=summaries[i];
          if(disposition(snapshot,summary).state!=="forgotten")positions[i].push(summary.id);
        }
        positions.length=sequences.length=0;
      }
      for(let start=0;start<ids.length;start+=4096){
        const keys=ids.slice(start,start+4096),groups=byTask.getMany(keys);
        for(let i=0;i<keys.length;i++){
          const taskId=keys[i];if(result.has(taskId))continue;
          const selected=[];result.set(taskId,selected);
          for(const sequence of groups[i])if(handoffs.has(sequence)){
            positions.push(selected);sequences.push(sequence);
            if(sequences.length===4096)flush();
          }
        }
      }
      if(sequences.length)flush();
      return result;
    },
    missingHandoffs(ids){
      if(!Array.isArray(ids)||ids.some(id=>!_r14_0_hash(id)))_r14_0_fail("invalid handoff identities");
      refresh();
      const handoffs=byKind.get("handoff"),sequences=index.sequencesOf(ids);
      return ids.filter((_id,i)=>!handoffs.has(sequences[i]));
    },
    list({kind,revision,functionName,goalsHash,taskId,state,offset=0,limit=32}={}){
      if(!rev(offset)||!rev(limit)||revision!==undefined&&!rev(revision)||
        kind!==undefined&&!["task","handoff"].includes(kind)||
        state!==undefined&&(!["pending","integrated","retired"].includes(state)||kind==="task")||
        functionName!==undefined&&typeof functionName!=="string"||
        goalsHash!==undefined&&!_r14_0_hash(goalsHash)||taskId!==undefined&&!_r14_0_hash(taskId))_r14_0_fail("invalid query");
      refresh();
      const snapshot=handoffSnapshot?.(),filters=[],exceptions=lifecycleExceptions(snapshot);
      const selective=revision!==undefined||functionName!==undefined||goalsHash!==undefined||taskId!==undefined;
      const projected=state==="pending"&&typeof snapshot?.changesSince==="function"&&(pendingProjection||!selective);
      if(projected)filters.push(pendingHandoffs(snapshot,exceptions));
      else if(kind!==undefined||state!==undefined)filters.push(byKind.get(kind??"handoff"));
      if(revision!==undefined)filters.push(byRevision.get(revision));
      if(functionName!==undefined)filters.push(byFunction.get(functionName));
      if(goalsHash!==undefined)filters.push(byGoal.get(goalsHash));
      if(taskId!==undefined)filters.push(taskRecords(taskId));
      filters.sort((a,b)=>a.size-b.size);
      const records=[];let total=0;
      function* allSequences(){for(let sequence=1;sequence<=index.size;sequence++)yield sequence;}
      const source=filters[0]??allSequences();
      // The unfiltered queue count is already known; do not walk it for
      // limit:0. Other filters use the smallest applicable semantic index.
      if(projected&&filters.length===1){
        total=source.size;
        if(limit&&offset<total){
          let position=0;
          for(const sequence of source){
            if(position++<offset)continue;
            records.push(structuredClone({...summaryAt(sequence),state:"pending"}));
            if(records.length===limit)break;
          }
        }
      }else if(projected||!snapshot||exceptions){
        const handoffs=byKind.get("handoff"),knownTotal=filters.length<=1&&state===undefined;
        if(knownTotal){
          total=filters[0]?.size??index.size;
          for(const [sequence,life] of exceptions??[])
            if(life.state==="forgotten"&&(!filters.length||filters[0].has(sequence)))total--;
        }
        let position=0;
        if(!knownTotal||limit&&offset<total)for(const sequence of source){
          if(filters.length>1&&!filters.every(set=>set.has(sequence)))continue;
          const life=projected?{state:"pending"}:exceptions?.get(sequence)??{state:handoffs.has(sequence)?"pending":"available"};
          if(life.state==="forgotten"||state!==undefined&&life.state!==state)continue;
          if(!knownTotal)total++;
          if(position++>=offset&&records.length<limit){
            const summary=summaryAt(sequence);
            records.push(structuredClone({...summary,...(summary.kind==="handoff"?life:{})}));
          }
          if(knownTotal&&records.length===limit)break;
        }
      }else for(const sequence of source){
        if(!filters.every(set=>set.has(sequence)))continue;
        const summary=summaryAt(sequence);
        const lifecycle=projected?{state:"pending"}:disposition(snapshot,summary);
        if(lifecycle.state==="forgotten"||state!==undefined&&state!==lifecycle.state)continue;
        if(total++>=offset&&records.length<limit)
          records.push(structuredClone({...summary,...(summary.kind==="handoff"?lifecycle:{})}));
      }
      return {records,total,offset,remaining:Math.max(0,total-offset-records.length),memoryRevision:head?.revision??0,
        ...(snapshot?{headRevision:snapshot.revision}:{})};
    },
    selectionStorage(){
      refresh();
      const indexes=Object.fromEntries(Object.entries({byRevision,byFunction,byKind,byGoal,byTask})
        .map(([name,postings])=>[name,postings.stats()]));
      return {records:index.size,primary:index.stats(),indexes,
        ...(lastPrefixComparison?{prefixComparison:lastPrefixComparison}:{}),
        ...(summaryValidation?{summaryValidation:{...summaryValidation}}:{}),
        ...(lifecycleProjection?{lifecycle:{exceptions:lifecycleProjection.states.size,revision:lifecycleProjection.revision,
          ...lifecycleProjection.last}}:{}),
        ...(selectionReader?{sharedSelections:selectionReader.stats()}:{}),
        allocatedBytes:Object.values(indexes).reduce((n,row)=>n+row.allocatedBytes,0)+(selectionReader?.stats().allocatedBytes??0),
        entries:Object.values(indexes).reduce((n,row)=>n+row.entries,0)};
    },
    setResourcePool,
    catalogResidency(){refresh();return catalogResidency();},
    releaseCatalog(){return withCatalogWork(()=>{refresh();catalogDemand=false;return releaseCatalog();});},
    fragmentStats(){
      const result=withCatalogWork(()=>{
      for(let attempt=0;attempt<16;attempt++){
        refresh();
        let stats;
        try{
          if(catalogResident)stats=fragments.stats();
          else if(catalogStats?.head===head?.recordHash&&catalogStats)stats=catalogStats.stats;
          else{
            ensureCatalog();stats=fragments.stats();
            if(!catalogDemand)releaseCatalog();
          }
        }catch(error){if(retentionAdvanced())continue;throw error;}
        return {...structuredClone(stats),catalogResidency:catalogResidency(),
          ...(lastReplay?{lastReplay}:{}),...(indexRecovery?.stats()?{indexRecovery:indexRecovery.stats()}:{}),
          ...(pendingProjection?{pendingSelection:{active:pendingProjection.ids.size,revision:pendingProjection.revision,
            unseen:pendingProjection.unseen.size,builds:pendingProjection.builds,...pendingProjection.last}}:{})};
      }
      _r14_0_fail("concurrent catalog statistics require retry");
      });
      return {...result,catalogResidency:catalogResidency()};
    },
    storage(){
      refresh();
      return journal?{revision:head.revision,...journal.storage(head.revision),indexCheckpoint:journal.checkpointStorage(),
        ...(retentionHead?{retention:{revision:retentionHead.revision,records:retainedCount}}:{})}:
        {revision:null,entries:0,physicalFiles:0,storedBytes:0,allocatedBytes:0,packAnchors:0,indexCheckpoint:{files:0,storedBytes:0,allocatedBytes:0}};
    },
    reclaim({apply=true,forgottenTaskHandoffs:imported=[]}={}){
      return withCatalogWork(()=>{
      if(typeof apply!=="boolean")_r14_0_fail("invalid retention apply flag");
      validateLinks(imported);
      for(let attempt=0;attempt<16;attempt++){
        refresh(apply&&imported.length>0);
        if(!journal)return {status:"unchanged",removed:0,retained:0};
        const expected=head,snapshot=handoffSnapshot?.(),omit=new Set(),links=retentionLinks(snapshot);
        for(const [id,taskId] of imported){
          const prior=links.get(id),record=index.get(id)?.summary;
          if(snapshot?.taskState?.(taskId).state!=="forgotten"||prior!==undefined&&prior!==taskId||
            record&&(record.kind!=="handoff"||record.taskId!==taskId))
            _r14_0_fail("incompatible forgotten task handoff identity");
          if(snapshot.state(id).state!=="forgotten")links.set(id,taskId);
        }
        let removedTasks=0;
        if(snapshot)for(const [id,{summary}] of index)
          if(disposition(snapshot,summary).state==="forgotten"){
            omit.add(id);if(summary.kind==="task")removedTasks++;
          }
        const before=storageTotals(),counts={removed:omit.size,retained:index.size-omit.size,
          ...(removedTasks?{removedTasks}: {})};
        if(!apply)return {status:"planned",memoryRevision:expected.revision,...counts,before};
        if(!omit.size&&links.size===forgottenTaskHandoffs.size){
          const retired=retentionHead?journal.retirePrefix(retentionHead):undefined;
          return {status:retired?.removed?"reclaimed":"unchanged",memoryRevision:head.revision,...counts,
            ...(retired?{retired}:{}),before,after:storageTotals()};
        }
        // Re-intern reachable fragments in a single streamed pass. The
        // staged journal pages are the backing store for already emitted
        // fragment references, rather than an in-memory retained array.
        const codec=newFragments(),summaries=[],oldCache=createMemoryReplayCache(),newCache=createMemoryReplayCache(),
          payload={schema:retentionSchema,...(links.size?{forgottenTaskHandoffs:[...links].sort((a,b)=>a[0]<b[0]?-1:1)}:{})};
        function* produce(readStaged){
          const local=n=>({revision:n,payload:readStaged(n)});
          for(const id of index.keys()){
            if(omit.has(id))continue;
            const record=read(id,oldCache),encoded=deduplicateFragments?codec.encode(record,new Map()):record,
              sequence=summaries.length+1,reconstructed=codec.decode(encoded,sequence,local,newCache);
            if(hashObject(reconstructed)!==hashObject(record))_r14_0_fail("retention reconstruction mismatch");
            summaries.push(describe(record));
            yield encoded;
            codec.observe(encoded,record,sequence,newCache,local);
          }
        }
        let entry,streaming,empty;
        try{
          if(counts.retained){
            const written=journal.appendRetainedRecords(expected,payload,counts.retained,produce);
            entry=written.entry;streaming=written.metrics;
          }else{
            empty=[];entry=journal.append(expected,{...payload,records:empty});
          }
        }catch(error){
          if(error instanceof NativeJournalConflict||retentionAdvanced())continue;
          throw error;
        }finally{oldCache.clear();newCache.clear();}
        const adopted=ingestSnapshot(entry,{codec,summaries,streamed:!!streaming,records:empty});
        const retired=journal.retirePrefix(retentionHead);
        checkpointRetainedCatalog();
        if(!catalogDemand)releaseCatalog();
        return {status:"reclaimed",memoryRevision:head.revision,...counts,retired,before,after:storageTotals(),
          adoption:{records:counts.retained,reconstructed:counts.retained,replayed:adopted?0:counts.retained},
          ...(streaming?{streaming}: {})};
      }
      _r14_0_fail("concurrent retention requires retry");
      });
    },
    compact(){
      refresh();
      if(journal)return journal.compact(head);
      const empty={entries:0,physicalFiles:0,storedBytes:0,allocatedBytes:0,packAnchors:0};
      return {revision:null,packed:0,alreadyPacked:0,notBeneficial:0,before:empty,after:empty};
    },
    *records({throughRevision=Number.MAX_SAFE_INTEGER}={}){
      if(!rev(throughRevision))_r14_0_fail("invalid export revision");
      refresh();
      // A concurrent retention can invalidate physical positions, but not
      // the identities selected for this export. Re-resolve on demand.
      const selected=[...index].filter(([,entry])=>entry.summary.revision<=throughRevision).map(([id])=>id);
      const snapshot=handoffSnapshot?.(),cache=createMemoryReplayCache();
      let generation=retentionHead?.revision??0;
      for(const id of selected){
        const nextGeneration=retentionHead?.revision??0;
        if(nextGeneration!==generation){cache.clear();generation=nextGeneration;}
        if(disposition(snapshot,index.get(id)?.summary).state==="forgotten")continue;
        let record;
        try{record=read(id,cache);}
        catch(error){
          if(!retentionAdvanced())throw error;
          cache.clear();record=get(id);generation=retentionHead?.revision??0;
        }
        if(record)yield record;
      }
    },
    close(){
      closed=true;catalogResource?.close();catalogResource=undefined;catalogAccounted=0;
      clearIndexes();journal=undefined;head=undefined;indexRecovery=undefined;
    }
  });
}

// --- Merged from src/native-agent-memory.mjs (GS-CODE-RETIRE-ROOT-MJS-MASS-CLUSTER-R12) ---
// Exact semantic selection projection and its mutable ordinal tail.
// Shared snapshots use this same projection, not a separate query language.
const _r12g1_rev=n=>Number.isSafeInteger(n)&&n>=0;
const _r14_0__r12g1_fail=message=>{throw new Error("GS agent memory "+message);};
// A single semantic summary contract serves replay and publication.
const _r12g1_hash=value=>typeof value==="string"&&/^[a-f0-9]{64}$/.test(value);
export const nativeTaskId=(revision,baseline,goalsHash)=>hashObject(["gs-code/native-task-v1",revision,baseline,goalsHash]);
export function validateNativeMemorySummary(summary,{revisionHash,taskOf,restored=false,sharedRow=false}={}){
  const {kind,revision,baseline,taskId,functions}=summary??{};
  if(!_r12g1_rev(revision)||!_r12g1_hash(baseline)||!Array.isArray(functions)||
    functions.some(n=>typeof n!=="string")||new Set(functions).size!==functions.length)
    _r14_0__r12g1_fail("invalid index summary");
  if(kind==="task"){
    if(!_r12g1_hash(summary.goalsHash)||!_r12g1_rev(summary.goalCount)||summary.goalCount<1||
      summary.goalCount<functions.length||!functions.length||taskId!==undefined)_r14_0__r12g1_fail("invalid task index summary");
    if(restored){
      const derived=nativeTaskId(revision,baseline,summary.goalsHash);
      if((sharedRow||summary.id!==undefined)&&summary.id!==derived)_r14_0__r12g1_fail("invalid indexed task identity");
      if(!sharedRow)summary.id=derived;
    }
  }else if(kind==="handoff"){
    if(!_r12g1_hash(summary.candidate)||!_r12g1_rev(summary.operationCount)||summary.operationCount<functions.length||
      taskId!==undefined&&!_r12g1_hash(taskId))_r14_0__r12g1_fail("invalid handoff index summary");
  }else _r14_0__r12g1_fail("unknown index summary kind");
  if(!_r12g1_hash(summary.id))_r14_0__r12g1_fail("invalid index identity");
  if(revisionHash&&revisionHash(revision)!==baseline)_r14_0__r12g1_fail("record baseline differs from program history");
  const task=taskId===undefined?undefined:taskOf?.(taskId);
  if(taskId!==undefined&&(task?.kind!=="task"||task.revision>revision))_r14_0__r12g1_fail("missing or incompatible referenced task");
  if(kind==="handoff"){
    if(restored&&(sharedRow||summary.goalsHash!==undefined)&&summary.goalsHash!==task?.goalsHash)
      _r14_0__r12g1_fail("invalid indexed handoff goal identity");
    if(task&&!sharedRow)summary.goalsHash=task.goalsHash;
  }
  return summary;
}
export const nativeMemorySelectionDomains=Object.freeze(["byRevision","byFunction","byGoal","byTask"]);
export const nativeMemorySelectionKey=(domain,key)=>{
  const value=["gs-code/native-memory-selection-key-v1",domain,key];
  // JSON scalar arrays already have canonical byte order.
  return typeof domain==="string"&&(typeof key==="string"||typeof key==="number"&&Number.isFinite(key))?
    createHash("sha256").update(JSON.stringify(value)).digest("hex"):hashObject(value);
};
export function* nativeMemorySelectionKeys(summary){
  yield ["byRevision",summary.revision];
  for(const name of summary.functions)yield ["byFunction",name];
  if(summary.goalsHash!==undefined)yield ["byGoal",summary.goalsHash];
  // The task itself is already addressable in the primary identity
  // index. Only its distinct linked handoffs need reverse postings.
  if(summary.kind==="handoff"&&summary.taskId!==undefined)yield ["byTask",summary.taskId];
}
export const emptyNativePostingGroup=Object.freeze({size:0,has:()=>false,*[Symbol.iterator](){}});
export function mergeNativePostingGroups(prefix,tail){
  if(!prefix?.size)return tail??emptyNativePostingGroup;
  if(!tail?.size)return prefix;
  return {size:prefix.size+tail.size,has:sequence=>prefix.has(sequence)||tail.has(sequence),
    *[Symbol.iterator](){yield* prefix;yield* tail;}};
}
export function singletonNativePosting(sequence){
  return sequence===undefined?emptyNativePostingGroup:
    {size:1,has:value=>value===sequence,*[Symbol.iterator](){yield sequence;}};
}
// Semantic selections use one logical record sequence. Small groups
// share a slab, dense groups use bit ranges, and sparse groups keep exact
// numeric membership. The representation follows actual group geometry.
export function createNativeMemoryPostings(){
  const groups=new Map(),empty=Object.freeze({size:0,has:()=>false,*[Symbol.iterator](){}});
  const slotsPerPage=1024;
  let pages=[],free=[],nextSlot=0,entries=0,bytes=0,singletons=0,smallGroups=0,denseGroups=0,sparseGroups=0,
    shared,prefixCount=0;
  function smallSlot(handle){
    const ordinal=-handle-1;
    return [pages[Math.floor(ordinal/slotsPerPage)],(ordinal%slotsPerPage)*4];
  }
  function allocateSmall(a,b){
    const ordinal=free.length?free.pop():nextSlot++;
    const page=Math.floor(ordinal/slotsPerPage),offset=(ordinal%slotsPerPage)*4;
    let cells=pages[page];
    if(!cells){cells=pages[page]=new Uint32Array(64*4);bytes+=cells.byteLength;}
    if(offset+4>cells.length){
      const grown=new Uint32Array(Math.min(slotsPerPage*4,cells.length*2));
      grown.set(cells);bytes+=grown.byteLength-cells.byteLength;pages[page]=cells=grown;
    }
    cells[offset]=a;cells[offset+1]=b;cells[offset+2]=cells[offset+3]=0;
    smallGroups++;return -ordinal-1;
  }
  function releaseSmall(handle){
    const [cells,at]=smallSlot(handle);cells.fill(0,at,at+4);
    free.push(-handle-1);smallGroups--;
  }
  function sparse(values,first,last){
    sparseGroups++;return {kind:"sparse",values,first,last,size:values.size};
  }
  function* denseValues(row){
    const {words,first}=row;
    for(let i=0;i<words.length;i++){
      let word=words[i];
      while(word){
        const bit=31-Math.clz32(word&-word);
        yield first+i*32+bit;word=(word&(word-1))>>>0;
      }
    }
  }
  function dense(row){
    const words=new Uint32Array(Math.floor((row.last-row.first)/32)+1);
    for(const sequence of row.values){
      const offset=sequence-row.first;words[Math.floor(offset/32)]|=1<<(offset%32);
    }
    bytes+=words.byteLength;sparseGroups--;denseGroups++;
    return {kind:"dense",words,first:row.first,last:row.last,size:row.size};
  }
  function append(key,sequence){
    if(!_r12g1_rev(sequence)||sequence<1||sequence<=prefixCount)_r14_0__r12g1_fail("invalid posting sequence");
    const prior=groups.get(key);
    if(prior===undefined){groups.set(key,sequence);entries++;singletons++;return;}
    if(typeof prior==="number"){
      if(prior>0){
        if(sequence===prior)return;
        if(sequence<prior)_r14_0__r12g1_fail("posting order changed");
        groups.set(key,sequence<=0xffffffff?allocateSmall(prior,sequence):sparse(new Set([prior,sequence]),prior,sequence));
        singletons--;entries++;return;
      }
      const [cells,at]=smallSlot(prior);
      let size=2;while(size<4&&cells[at+size])size++;
      const last=cells[at+size-1];
      if(sequence===last)return;
      if(sequence<last)_r14_0__r12g1_fail("posting order changed");
      if(size<4&&sequence<=0xffffffff)cells[at+size]=sequence;
      else{
        const values=new Set(cells.subarray(at,at+size));values.add(sequence);
        groups.set(key,sparse(values,cells[at],sequence));releaseSmall(prior);
      }
      entries++;return;
    }
    if(sequence===prior.last)return;
    if(sequence<prior.last)_r14_0__r12g1_fail("posting order changed");
    let row=prior;
    if(row.kind==="dense"){
      const offset=sequence-row.first;
      // A distant new coordinate may make a previously dense range
      // sparse. Convert before allocating its intervening empty words.
      if(offset+1>16*(row.size+1)){
        const values=new Set(denseValues(row));
        bytes-=row.words.byteLength;denseGroups--;
        groups.set(key,row=sparse(values,row.first,row.last));
      }else{
        const word=Math.floor(offset/32);
        if(word>=row.words.length){
          const grown=new Uint32Array(Math.max(word+1,row.words.length*2));
          grown.set(row.words);bytes+=grown.byteLength-row.words.byteLength;row.words=grown;
        }
        row.words[word]|=1<<(offset%32);row.last=sequence;row.size++;entries++;return;
      }
    }
    row.values.add(sequence);row.last=sequence;row.size++;entries++;
    // Reconsider only at geometrically spaced growth boundaries, not
    // after every insertion. Membership never becomes probabilistic.
    if(row.size>=32&&Number.isInteger(Math.log2(row.size))&&row.last-row.first+1<=8*row.size)
      groups.set(key,dense(row));
  }
  function local(key){
    const row=groups.get(key);
    if(row===undefined)return empty;
    if(typeof row==="number"){
      if(row>0)return {size:1,has:sequence=>sequence===row,*[Symbol.iterator](){yield row;}};
      const [cells,at]=smallSlot(row);let size=2;while(size<4&&cells[at+size])size++;
      return {size,has:sequence=>{
        for(let i=0;i<size;i++)if(cells[at+i]===sequence)return true;return false;
      },*[Symbol.iterator](){for(let i=0;i<size;i++)yield cells[at+i];}};
    }
    if(row.kind==="sparse")return {get size(){return row.size;},has:sequence=>row.values.has(sequence),
      *[Symbol.iterator](){yield* row.values;}};
    return {get size(){return row.size;},has(sequence){
      if(!_r12g1_rev(sequence)||sequence<row.first||sequence>row.last)return false;
      const offset=sequence-row.first;return (row.words[Math.floor(offset/32)]&(1<<(offset%32)))!==0;
    },*[Symbol.iterator](){yield* denseValues(row);}};
  }
  function get(key){
    const tail=local(key);
    return shared?mergeNativePostingGroups(shared.get(key),tail):tail;
  }
  function clear(){
    groups.clear();pages=[];free=[];nextSlot=entries=bytes=singletons=smallGroups=denseGroups=sparseGroups=0;
    shared=undefined;prefixCount=0;
  }
  return Object.freeze({append,get,
    getMany(keys){
      if(!shared)return keys.map(local);
      const prefix=typeof shared.getMany==="function"?shared.getMany(keys):keys.map(key=>shared.get(key));
      return keys.map((key,i)=>mergeNativePostingGroups(prefix[i],local(key)));
    },
    // Construction owns only the local groups. A new shared generation
    // is derived from the canonical primary summaries, never from a
    // potentially partial local projection.
    *localGroups(){for(const key of groups.keys())yield [key,local(key)];},
    attachShared(reader,records){
      if(!reader||typeof reader.get!=="function"||!_r12g1_rev(records))_r14_0__r12g1_fail("invalid shared postings");
      clear();shared=reader;prefixCount=records;
    },
    stats(){
      const prefix=shared?.stats();
      let overlap=0;
      if(shared)for(const key of groups.keys())if(shared.get(key).size)overlap++;
      return {groups:groups.size+(prefix?.groups??0)-overlap,entries:entries+(prefix?.entries??0),
        singletons,smallGroups,denseGroups,sparseGroups,allocatedBytes:bytes,
        ...(prefix?{sharedRecords:prefixCount,sharedGroups:prefix.groups,sharedEntries:prefix.entries,
          localGroups:groups.size,localEntries:entries}: {})};
    },
    clear});
}

// --- Merged from src/native-context.mjs (GS-CODE-RETIRE-ROOT-MJS-MASS-CLUSTER-R14) ---
// A context is an authenticated projection of a committed program, not a
// replacement program or a proof of its contracts. All selected functions
// are reached through the original ordered Merkle index. Expressions use
// the same content-addressed objects as the compiler and storage adapters.

const _r14_1_natural=n=>Number.isSafeInteger(n)&&n>=0;
const text=s=>typeof s==="string"&&s.length>0;
const _r14_1_fail=s=>{throw new Error("Native context "+s);};
const modes=["signatures","contracts","implementation"];
const schema="gs-code/native-context-v1";
const sourceViewDefault=options=>options.sourceView===undefined?"dag":"source";

export function createNativeContextQuery({nameOf,activeGoals}={}){
  // Only one immutable root's ordered name directory is retained. Neither
  // expression bodies nor function descriptors are kept between queries.
  let catalog;
  function read(row,options={},loadObject){
    const {names,indices,query,offset=0,limit=32,mode=names||indices?"implementation":"signatures",
      dependencyDepth=0,dependencyMode="contracts",knownObjects=[],transport=knownObjects?.length?"objects":sourceViewDefault(options),includeActiveGoals=false,includeMembership=false,sourceView}=options;
    if(!_r14_1_natural(offset)||!_r14_1_natural(limit)||!_r14_1_natural(dependencyDepth)||!modes.includes(mode)||!modes.includes(dependencyMode)||
      typeof includeActiveGoals!=="boolean"||typeof includeMembership!=="boolean"||names!==undefined&&(!Array.isArray(names)||!names.every(text))||
      indices!==undefined&&(!Array.isArray(indices)||!indices.every(_r14_1_natural))||
      query!==undefined&&typeof query!=="string"||
      [names,indices,query].filter(x=>x!==undefined).length>1||
      !Array.isArray(knownObjects)||!knownObjects.every(isNativeObjectHash)||
      !["dag","objects","source"].includes(transport)||transport!=="objects"&&knownObjects.length||
      sourceView!==undefined&&transport!=="source")
      _r14_1_fail("invalid selection");
    const known=new Set(knownObjects),objects=new Map(),reader=createNativeObjectReader(loadObject);
    const get=(key,kind)=>reader.get(key,kind);
    const {root,count,range}=createNativeFunctionDirectory(row,reader);
    function directory(){
      if(catalog?.root===row.root)return catalog;
      const byName=new Map(),ordered=[];
      for(const [ordinal,key] of range(0,count)){
        const name=nameOf?.(key)??get(key,"function").name;
        if(!text(name)||byName.has(name))_r14_1_fail("invalid function name directory");
        const entry={ordinal,key,name};
        byName.set(name,entry);ordered.push(entry);
      }
      catalog={root:row.root,byName,ordered};return catalog;
    }
    function at(ordinal){
      if(ordinal>=count)_r14_1_fail("unknown function ordinal "+ordinal);
      const pair=range(ordinal,ordinal+1).next().value;
      if(!pair)_r14_1_fail("missing function ordinal");
      return {ordinal,key:pair[1]};
    }
    function byName(name){
      const entry=directory().byName.get(name);
      if(!entry)_r14_1_fail("unknown function "+name);
      return entry;
    }
    let selected,total;
    if(names!==undefined){
      const items=[...new Set(names)].map(byName).sort((a,b)=>a.ordinal-b.ordinal);
      total=items.length;selected=items.slice(offset,offset+limit);
    }else if(indices!==undefined){
      const items=[...new Set(indices)].sort((a,b)=>a-b);
      if(items.some(i=>i>=count))_r14_1_fail("unknown function ordinal");
      total=items.length;selected=items.slice(offset,offset+limit).map(at);
    }else if(query!==undefined){
      const needle=query.toLowerCase(),items=directory().ordered.filter(e=>e.name.toLowerCase().includes(needle));
      total=items.length;selected=items.slice(offset,offset+limit);
    }else{
      total=count;selected=[...range(Math.min(count,offset),Math.min(count,offset+limit))]
        .map(([ordinal,key])=>({ordinal,key}));
    }
    const queue=selected.map(e=>({...e,distance:0})),enqueued=new Set(queue.map(e=>e.key)),functions=[],deferred=new Set();
    let reusedObjects=0,expressionObjects=0,expressionVisits=0,reusedScans=0;
    const hidden=new Set(),emittedRoots=new Set(),facts=new Map(),pending=Symbol("pending");
    // Project each canonical expression into a shared invocation-only DAG.
    // Pure nodes disappear and single-child projections share their child.
    // Keep unions as references, not a copied transitive set at every node.
    function finish(key,node){
      const invocation=isNativeInvocation(node);
      if(invocation&&!text(node.callee))_r14_1_fail("invalid invocation");
      let fact=invocation?node.callee:null,parts;
      for(const child of node.children??[]){
        const next=facts.get(child);
        if(next===undefined||next===pending)_r14_1_fail("incomplete invocation projection");
        if(next===null||next===fact)continue;
        if(fact===null){fact=next;continue;}
        (parts??=[fact]).push(next);
      }
      facts.set(key,parts??fact);
    }
    function scan(roots,emit,calls){
      if(!roots.length)return;
      if(emit)for(const key of roots)emittedRoots.add(key);
      if(roots.every(key=>facts.has(key)&&(!emit||!hidden.has(key))))reusedScans++;
      // Validation and emission are independent: a signature-only traversal
      // may establish facts before another declaration requests its objects.
      // Emit in the original depth-first order, including known-object counts.
      const stack=roots.slice();
      while(stack.length){
        const item=stack.pop();
        if(typeof item!=="string"){finish(item.key,item.node);continue;}
        const key=item,prior=facts.get(key);
        if(prior===pending)_r14_1_fail("cyclic expression projection");
        if(prior!==undefined&&(!emit||!hidden.has(key)))continue;
        const node=get(key,"expression");
        expressionVisits++;
        if(prior===undefined){
          expressionObjects++;
          if(node.children?.length){facts.set(key,pending);stack.push({key,node});}
          else finish(key,node);
        }
        // Only nodes first visited without emission need extra state.
        if(emit){
          hidden.delete(key);
          if(transport==="objects"){
            if(known.has(key))reusedObjects++;
            else objects.set(key,node);
          }
        }else{
          hidden.add(key);
        }
        for(let n=(node.children?.length??0)-1;n>=0;n--)stack.push(node.children[n]);
      }
      // Only visit the invocation projection to enumerate per-declaration
      // dependencies. Its size is independent of intervening pure arithmetic.
      const seen=new Set();
      for(const key of roots)stack.push(facts.get(key));
      while(stack.length){
        const fact=stack.pop();
        if(fact===null)continue;
        if(typeof fact==="string"){calls.add(fact);continue;}
        if(seen.has(fact))continue;
        seen.add(fact);
        for(const next of fact)stack.push(next);
      }
    }
    for(let i=0;i<queue.length;i++){
      const {key,ordinal,distance,name:expectedName}=queue[i],fn=get(key,"function");
      if(!text(fn.name)||expectedName!==undefined&&fn.name!==expectedName||
        !Array.isArray(fn.parameters)||!Array.isArray(fn.requires)||!Array.isArray(fn.ensures)||
        ![fn.body,...fn.requires,...fn.ensures].every(isNativeObjectHash))_r14_1_fail("invalid function descriptor");
      const view=distance===0?mode:dependencyMode,contracts=[...fn.requires,...fn.ensures],contractCalls=new Set();
      const contractsScanned=view!=="signatures"||distance<dependencyDepth;
      if(contractsScanned)scan(contracts,view!=="signatures",contractCalls);
      const calls=new Set(contractCalls),bodyScanned=view==="implementation"||distance<dependencyDepth;
      if(bodyScanned)scan([fn.body],view==="implementation",calls);
      const {kind,semanticHash,...descriptor}=fn;
      functions.push({ordinal,functionHash:key,semanticHash:semanticHash??key,distance,mode:view,...descriptor,
        ...(contractsScanned?{contractDependencies:[...contractCalls].sort()}:{}),
        ...(bodyScanned?{dependencies:[...calls].sort()}: {})});
      for(const name of [...calls].sort()){
        if(distance<dependencyDepth){
          const next=byName(name);
          if(!enqueued.has(next.key)){enqueued.add(next.key);queue.push({...next,distance:distance+1});}
        }else deferred.add(name);
      }
    }
    const selectedNames=new Set(functions.map(f=>f.name)),rootHashes=[...emittedRoots];
    const graph=transport!=="objects"?reader.expressionGraph(rootHashes):undefined;
    let projection=graph?{graph,rootHashes}:{objects:[...objects]},actualTransport=transport,sourceCharacters,sourceWireBytes,sourceGraphBytes,sourceSignatureReads;
    if(transport==="source"){
      // The expression DAG is the lossless fallback. Bound rendering by
      // its wire size so highly shared graphs are never expanded just
      // to present a textual view to the model.
      const graphBytes=Buffer.byteLength(JSON.stringify(projection)),pieces=[];
      // Signature-only selections have no expression graph to pay for a
      // human-readable header. Account for the authenticated signatures
      // already present in the response when source localization is asked.
      // The bound applies to canonical rendering, before explicit aliases.
      const signatureBytes=sourceView===undefined?0:Buffer.byteLength(JSON.stringify(functions.map(({name,parameters,resultType})=>({name,parameters,resultType}))));
      const budget=graphBytes+signatureBytes;
      const typed=sourceView!==undefined&&nativeSourceViewNeedsTrace(sourceView),traces=[],resolved=new Map(functions.map(f=>[f.name,f]));
      let used=0,signatureReads=0;
      function resolveSignature(name){
        if(!resolved.has(name)){
          const entry=directory().byName.get(name);
          resolved.set(name,entry?get(entry.key,"function"):undefined);
          if(entry)signatureReads++;
        }
        return resolved.get(name);
      }
      try{
        for(const fn of functions){
          const f={name:fn.name,parameters:fn.parameters,resultType:fn.resultType,
            requires:fn.mode==="signatures"?[]:fn.requires.map(k=>reader.expression(k).value),
            ensures:fn.mode==="signatures"?[]:fn.ensures.map(k=>reader.expression(k).value),
            ...(fn.mode==="implementation"?{body:reader.expression(fn.body).value}:{})};
          const piece=renderNativeDeclaration(f,{mode:fn.mode,compact:true,maxCharacters:budget-used});
          used+=piece.length+(pieces.length?2:0);
          if(used>budget)throw new NativeSourceProjectionOverflow();
          pieces.push(piece);
          if(typed)traces.push(traceNativeContextDeclaration(piece,fn,resolveSignature));
        }
        const view=sourceView===undefined?undefined:projectNativeSourcePieces(pieces,{...sourceView,includeSpans:sourceView.includeSpans===true},{
          names:functions.map(f=>f.name),schema:root.schema,...(typed?{traces}:{})});
        const source=view?.source??pieces.join("\n\n");
        if(sourceView!==undefined||Buffer.byteLength(JSON.stringify({source}))<budget){
          projection={source,...(view?{sourceView:nativeSourceViewProfile(view),sourceViewScope:view.profileScope??"selection",
            ...(sourceView.includeSpans?{sourceSpans:view.spans}:{}),
            ...(view.bindingLabelsProjected!==undefined?{bindingLabelsProjected:view.bindingLabelsProjected}:{}),
            ...(view.modelLabelsProjected!==undefined?{modelLabelsProjected:view.modelLabelsProjected}:{})}:{})};
          sourceCharacters=source.length;sourceWireBytes=Buffer.byteLength(JSON.stringify(projection));sourceGraphBytes=graphBytes;
          if(typed)sourceSignatureReads=signatureReads;
        }else actualTransport="dag";
      }catch(error){
        if(!(error instanceof NativeSourceProjectionOverflow))throw error;
        actualTransport="dag";
      }
    }
    let membership;
    if(includeMembership){
      // Revisit only selected ordinal paths, not the name-directory scan.
      // Shared index objects occur once; canonical identities never change.
      const nodes=new Map(),directory=createNativeFunctionDirectory(row,{
        get(key,kind){const value=get(key,kind);if(kind==="function-index")nodes.set(key,value);return value;},
        prefetch:reader.prefetch
      });
      for(const fn of functions){
        const pair=directory.range(fn.ordinal,fn.ordinal+1).next().value;
        if(!pair||pair[1]!==fn.functionHash)_r14_1_fail("membership path mismatch");
      }
      membership=structuredClone({schema:nativeContextMembershipSchema,program:root,index:[...nodes].filter(([key])=>!known.has(key))});
    }
    return {schema,revision:row.revision,semanticHash:row.semanticHash,root:row.root,programSchema:root.schema,transport:actualTransport,
      ...(membership?{membership}:{}),
      functionCount:count,total,offset,remaining:Math.max(0,total-offset-selected.length),
      selected: selected.length,functions,...projection,
      unexpandedDependencies:[...deferred].filter(n=>!selectedNames.has(n)).sort(),
      ...(includeActiveGoals?{goalEvidence:activeGoals?.(selectedNames,row)??{status:"unavailable"}}:{}),
      selection:{expressionObjects,expressionVisits,reusedScans,reusedObjects,emittedObjects:actualTransport==="source"?0:graph?.nodes.length??objects.size,
        ...(sourceCharacters!==undefined?{sourceCharacters,sourceWireBytes,sourceGraphBytes}:{})},
      ...(sourceSignatureReads!==undefined?{sourceSignatureReads}:{})};
  }
  return Object.freeze({read,clear(){catalog=undefined;}});
}

// --- Merged from src/native-context.mjs (GS-CODE-RETIRE-ROOT-MJS-MASS-CLUSTER-R12) ---
// A portable consumer of the EXISTING canonical program and expression
// objects. No compiler, store, parser, solver, MCP or model is initialized.
// The expected root must arrive independently of the untrusted response.
// Membership authenticates content, NOT contracts, freshness or authority.

export const nativeContextMembershipSchema="gs-code/native-context-membership-v1";
const graphSchema="gs-code/native-v1",legacySchema="gs-code/native-v0";
const _r14_1__r12g1_fail=message=>{throw new Error("Native context membership: "+message);};
const _r14_1_hash=value=>typeof value==="string"&&/^[a-f0-9]{64}$/.test(value);
const _r12g1_natural=value=>Number.isSafeInteger(value)&&value>=0;
const record=value=>value!==null&&typeof value==="object"&&!Array.isArray(value)&&
  (Object.getPrototypeOf(value)===Object.prototype||Object.getPrototypeOf(value)===null);
const keys=(value,allowed)=>record(value)&&Object.keys(value).every(key=>allowed.includes(key));
const _r12g1_modes=["signatures","contracts","implementation"];
function own(value){
  // The synchronous checker only retains an owned snapshot, never caller
  // aliases. structuredClone also rejects proxies and functions.
  try{return structuredClone(value);}catch{_r14_1__r12g1_fail("expected portable data");}
}
function seal(value,seen=new Set()){
  if(value&&typeof value==="object"&&!seen.has(value)){
    seen.add(value);for(const child of Object.values(value))seal(child,seen);Object.freeze(value);
  }
  return value;
}
function table(entries,kind){
  if(!Array.isArray(entries))_r14_1__r12g1_fail("missing "+kind+" objects");
  const result=new Map();
  for(const pair of entries){
    if(!Array.isArray(pair)||pair.length!==2||!_r14_1_hash(pair[0])||result.has(pair[0])||
      !record(pair[1])||pair[1].kind!==kind||hashObject(pair[1])!==pair[0])_r14_1__r12g1_fail("invalid "+kind+" fingerprint or duplicate");
    result.set(pair[0],pair[1]);
  }
  return result;
}
function descriptor(fn,graph){
  if(!record(fn)||!_r12g1_natural(fn.ordinal)||!_r14_1_hash(fn.functionHash)||!_r14_1_hash(fn.semanticHash)||
    !_r12g1_modes.includes(fn.mode))_r14_1__r12g1_fail("invalid function selection");
  const {ordinal,functionHash,semanticHash,distance,mode,contractDependencies,dependencies,...fields}=fn;
  const value={kind:"function",...fields,...(graph?{}:{semanticHash})};
  if(graph&&semanticHash!==functionHash||hashObject(value)!==functionHash)_r14_1__r12g1_fail("function fingerprint mismatch");
  if(typeof fields.name!=="string"||!fields.name||!Array.isArray(fields.parameters)||
    typeof fields.resultType!=="string"||!_r14_1_hash(fields.body)||
    !Array.isArray(fields.requires)||!fields.requires.every(_r14_1_hash)||
    !Array.isArray(fields.ensures)||!fields.ensures.every(_r14_1_hash))_r14_1__r12g1_fail("invalid function descriptor");
  return {ordinal,functionHash,descriptor:value};
}
function verifyIndex(program,entries,functions,loadKnownObject){
  const count=program.functions===undefined?program.functionCount:program.functions.length;
  const nodes=table(entries,"function-index"),supplied=new Set(nodes.keys()),used=new Set();
  let level=0,capacity=32;
  while(capacity<count){capacity*=32;level++;}
  function node(key,depth,length){
    let n=nodes.get(key);
    if(!n&&typeof loadKnownObject==="function"){
      n=own(loadKnownObject(key));
      if(!record(n)||n.kind!=="function-index"||hashObject(n)!==key)_r14_1__r12g1_fail("cached index fingerprint mismatch");
      nodes.set(key,n);
    }
    const stride=32**depth;
    if(!keys(n,["kind","level","children"])||n.level!==depth||!Array.isArray(n.children)||
      n.children.length!==Math.ceil(length/stride)||n.children.length>32||!n.children.every(_r14_1_hash))
      _r14_1__r12g1_fail("missing or invalid index path");
    used.add(key);return n;
  }
  if(program.functions===undefined&&count===0)node(program.functionsRoot,0,0);
  for(const fn of functions){
    if(fn.ordinal>=count)_r14_1__r12g1_fail("function ordinal outside root");
    let key;
    if(program.functions!==undefined)key=program.functions[fn.ordinal];
    else{
      key=program.functionsRoot;
      let base=0,length=count;
      for(let depth=level;depth>=0;depth--){
        const n=node(key,depth,length),stride=32**depth,index=Math.floor((fn.ordinal-base)/stride);
        key=n.children[index];
        const next=base+index*stride;
        length=Math.min(stride,base+length-next);base=next;
      }
    }
    if(key!==fn.functionHash)_r14_1__r12g1_fail("function is not at claimed ordinal");
  }
  if([...supplied].some(key=>!used.has(key)))_r14_1__r12g1_fail("unreferenced index objects");
  return {count,indexObjects:used.size,directoryObjects:[...used].map(key=>[key,nodes.get(key)])};
}
function expressionContent(context,functions,loadKnownObject){
  const roots=new Set();
  for(let i=0;i<functions.length;i++){
    const fn=functions[i].descriptor,mode=context.functions[i].mode;
    if(mode!=="signatures")for(const key of [...fn.requires,...fn.ensures])roots.add(key);
    if(mode==="implementation")roots.add(fn.body);
  }
  if(context.transport==="source"){
    if(typeof context.source!=="string")_r14_1__r12g1_fail("missing presentation source");
    // Translated/human-readable source is a presentation. Returning it as
    // verified content would require a separate typed source admission.
    return {status:"commitments-only",roots:[],objects:[],sourceVerified:false};
  }
  let objects;
  if(context.transport==="dag"){
    const graph=context.graph;
    if(!keys(graph,["schema","nodes","roots"])||graph.schema!=="gs-code/native-expression-dag-v1"||
      !Array.isArray(graph.nodes)||!Array.isArray(graph.roots)||!Array.isArray(context.rootHashes))_r14_1__r12g1_fail("invalid expression DAG");
    const identities=[],heights=[];objects=new Map();
    for(const n of graph.nodes){
      if(!record(n)||Object.hasOwn(n,"kind")||Object.hasOwn(n,"children")||typeof n.op!=="string"||typeof n.type!=="string")
        _r14_1__r12g1_fail("invalid DAG node");
      const {args,...fields}=n;
      if(args!==undefined&&(!Array.isArray(args)||!args.every(id=>_r12g1_natural(id)&&id<identities.length)))_r14_1__r12g1_fail("invalid DAG edge");
      const value={kind:"expression",...fields,...(args===undefined?{}:{children:args.map(id=>identities[id])})},
        key=hashObject(value),height=args?.reduce((h,id)=>Math.max(h,heights[id]+1),0)??0;
      if(height>128)_r14_1__r12g1_fail("expression nesting exceeds 128");
      if(objects.has(key))_r14_1__r12g1_fail("duplicate DAG object");
      identities.push(key);heights.push(height);objects.set(key,value);
    }
    if(!graph.roots.every(id=>_r12g1_natural(id)&&id<identities.length)||
      graph.roots.length!==context.rootHashes.length||
      graph.roots.some((id,i)=>identities[id]!==context.rootHashes[i]))_r14_1__r12g1_fail("DAG root fingerprint mismatch");
    if(context.rootHashes.length!==roots.size||new Set(context.rootHashes).size!==roots.size||
      context.rootHashes.some(key=>!roots.has(key)))_r14_1__r12g1_fail("DAG roots do not match selected commitments");
  }else if(context.transport==="objects")objects=table(context.objects,"expression");
  else _r14_1__r12g1_fail("unsupported transport");
  const supplied=new Set(objects.keys()),done=new Map(),active=new Set(),used=new Set();
  function visit(key,depth){
    if(depth>128)_r14_1__r12g1_fail("expression nesting exceeds 128");
    if(done.has(key)){
      if(depth+done.get(key)>128)_r14_1__r12g1_fail("expression nesting exceeds 128");
      return done.get(key);
    }
    if(active.has(key))_r14_1__r12g1_fail("cyclic expression content");
    let value=objects.get(key);
    if(!value&&typeof loadKnownObject==="function"){
      value=own(loadKnownObject(key));
      if(!record(value)||value.kind!=="expression"||hashObject(value)!==key)_r14_1__r12g1_fail("cached expression fingerprint mismatch");
      objects.set(key,value);
    }
    if(!value)_r14_1__r12g1_fail("missing expression object "+key);
    if(Object.hasOwn(value,"args")||typeof value.op!=="string"||typeof value.type!=="string"||
      value.children!==undefined&&(!Array.isArray(value.children)||!value.children.every(_r14_1_hash)))_r14_1__r12g1_fail("invalid expression object");
    active.add(key);used.add(key);
    let height=0;
    for(const child of value.children??[])height=Math.max(height,1+visit(child,depth+1));
    active.delete(key);done.set(key,height);return height;
  }
  for(const key of roots)visit(key,0);
  if([...supplied].some(key=>!used.has(key)))_r14_1__r12g1_fail("unreferenced expression objects");
  return {status:"authenticated-objects",roots:[...roots],objects:[...used].map(key=>[key,objects.get(key)]),sourceVerified:false};
}

/** Authenticate selected descriptors and optional expression objects.
 * expectedRoot MUST be obtained from a trusted/pinned checkpoint, not copied
 * from input.root. requiredNames/requiredIndices detect omitted explicit
 * requests; substring search completeness and outgoing dependency completeness
 * are NOT attested. Revision numbers, active goals, annotations, source views,
 * costs and proofs of program behavior are deliberately absent from the result.
 * minimumMode sets the minimum content for explicitly required functions
 * (or all returned functions when no explicit selection was supplied).
 * loadKnownObject supplies actual cached canonical objects, not _r14_1_hash claims.
 */
export function verifyNativeContextMembership(input,{expectedRoot,requiredNames=[],requiredIndices=[],
  requireExpressions=false,minimumMode="signatures",loadKnownObject}={}){
  if(!_r14_1_hash(expectedRoot))_r14_1__r12g1_fail("an independently pinned expectedRoot is required");
  if(!Array.isArray(requiredNames)||!requiredNames.every(n=>typeof n==="string"&&n)||
    !Array.isArray(requiredIndices)||!requiredIndices.every(_r12g1_natural)||typeof requireExpressions!=="boolean"||!_r12g1_modes.includes(minimumMode))_r14_1__r12g1_fail("invalid expected selection");
  const context=own(input),proof=context?.membership,program=proof?.program;
  if(context?.schema!=="gs-code/native-context-v1"||context.root!==expectedRoot||
    !keys(proof,["schema","program","index"])||proof.schema!==nativeContextMembershipSchema||
    !record(program)||program.kind!=="program"||hashObject(program)!==expectedRoot)_r14_1__r12g1_fail("program root mismatch or missing witness");
  const graph=program.schema===graphSchema;
  if(!graph&&program.schema!==legacySchema)_r14_1__r12g1_fail("unsupported program schema");
  if(graph?(!keys(program,["kind","schema","functionCount","functionsRoot"])||context.semanticHash!==expectedRoot):
    (!keys(program,["kind","schema","functionCount","functionsRoot","functions","semanticHash"])||
      !_r14_1_hash(program.semanticHash)||context.semanticHash!==program.semanticHash))_r14_1__r12g1_fail("invalid program identity");
  const count=program.functions===undefined?program.functionCount:program.functions?.length;
  if(!_r12g1_natural(count)||context.functionCount!==count||context.programSchema!==program.schema||
    (program.functions===undefined?!_r14_1_hash(program.functionsRoot):
      !Array.isArray(program.functions)||!program.functions.every(_r14_1_hash))||!Array.isArray(context.functions))_r14_1__r12g1_fail("invalid program directory");
  const functions=context.functions.map(fn=>descriptor(fn,graph)),names=new Set(),ordinals=new Set();
  for(const fn of functions){
    if(names.has(fn.descriptor.name)||ordinals.has(fn.ordinal))_r14_1__r12g1_fail("duplicate function selection");
    names.add(fn.descriptor.name);ordinals.add(fn.ordinal);
  }
  if(requiredNames.some(name=>!names.has(name))||requiredIndices.some(i=>!ordinals.has(i)))_r14_1__r12g1_fail("required function missing");
  const explicit=requiredNames.length+requiredIndices.length>0;
  for(let i=0;i<functions.length;i++){
    const fn=functions[i];
    if((!explicit||requiredNames.includes(fn.descriptor.name)||requiredIndices.includes(fn.ordinal))&&
      _r12g1_modes.indexOf(context.functions[i].mode)<_r12g1_modes.indexOf(minimumMode))_r14_1__r12g1_fail("required content mode was downgraded");
  }
  const index=verifyIndex(program,proof.index,functions,loadKnownObject),content=expressionContent(context,functions,loadKnownObject);
  if((requireExpressions||minimumMode!=="signatures")&&content.status!=="authenticated-objects")_r14_1__r12g1_fail("source presentation is not authenticated expression content");
  return seal({schema:"gs-code/native-context-authentication-v1",status:"authenticated",root:expectedRoot,
    programSchema:program.schema,semanticHash:context.semanticHash,functionCount:count,functions,content,
    directoryObjects:index.directoryObjects,
    checked:{functionObjects:functions.length,indexObjects:index.indexObjects,expressionObjects:content.objects.length},
    scope:"membership and supplied canonical content only; not behavioral correctness, selection completeness, revision freshness or authority"});
}

// --- Merged from src/native-memory-expressions.mjs (GS-CODE-RETIRE-ROOT-MJS-MASS-CLUSTER-R14) ---
// Exact sharing of canonical typed expression subgraphs between tasks.
// A record stores only new DAG vertices and references to prior canonical
// roots. An external reference always targets an actual inline definition,
// never an alias. Child edges remain topological; cross-record traversal
// follows expression dependencies, not a chain of historical aliases.

export const memoryExpressionSchema="gs-code/native-memory-expressions-v1";
export const memorySharedExpressionSchema="gs-code/native-memory-expressions-v2";
const _r14_2_graphSchema="gs-code/native-expression-dag-v1";
const inline=value=>value!==null&&typeof value==="object"&&!Array.isArray(value);
const _r14_2_natural=n=>Number.isSafeInteger(n)&&n>=0;
const _r14_2_hash=s=>typeof s==="string"&&/^[a-f0-9]{64}$/.test(s);
const bytes=value=>Buffer.byteLength(JSON.stringify(value));
const _r14_2_fail=message=>{throw new Error("GS agent memory expressions "+message);};
const ref=(n,limit)=>_r14_2_natural(n)&&n<limit;
export const isPackedMemoryFragment=item=>Array.isArray(item)&&["t","g","et","eg","dg"].includes(item[0]);
function nodeFields(value){
  if(!inline(value)||typeof value.op!=="string"||typeof value.type!=="string"||
    Object.hasOwn(value,"args")||Object.hasOwn(value,"children")||Object.hasOwn(value,"kind"))
    _r14_2_fail("invalid typed node fields");
  return value;
}
function splitNode(node,limit){
  if(!inline(node))_r14_2_fail("invalid graph node");
  const {args,...fields}=node;
  nodeFields(fields);
  if(args!==undefined&&(!Array.isArray(args)||!args.every(n=>ref(n,limit))))
    _r14_2_fail("invalid local child reference");
  return {fields,args};
}
function makeNode(fields,children){
  return {tree:{...fields,...(children===undefined?{}:{args:children.map(n=>n.tree)})},
    key:hashObject(nativeExpressionObject(fields,children?.map(n=>n.key)))};
}
function graphNodes(graph){
  const nodes=[];
  for(let i=0;i<graph.nodes.length;i++){
    const {fields,args}=splitNode(graph.nodes[i],i);
    nodes.push(makeNode(fields,args?.map(n=>nodes[n])));
  }
  return nodes;
}
// Retain unknown or noncanonical historical representations verbatim.
// Canonical compiler graphs round-trip from their ordered roots without
// preserving an additional copy of every local graph ordinal.
function graphDescriptor(graph,tag,metadata){
  try{
      if(graph?.schema!==_r14_2_graphSchema||!Array.isArray(graph.nodes)||!Array.isArray(graph.roots)||
        !graph.roots.length||!graph.roots.every(n=>ref(n,graph.nodes.length))||
        Object.keys(graph).length!==3)return undefined;
      const nodes=graphNodes(graph);
      const reconstructed=encodeNativeExpressionGraph(graph.roots.map(n=>nodes[n].tree));
      if(hashObject(reconstructed)!==hashObject(graph))return undefined;
      return {tag,metadata,graph,nodes};
  }catch{return undefined;}
}
function treeDescriptor(roots,tag,metadata){
  if(!roots.every(inline))return undefined;
  try{
    const graph=encodeNativeExpressionGraph(roots);
    return {tag,metadata,graph,nodes:graphNodes(graph)};
  }catch{return undefined;}
}
const fragmentItems=record=>record.kind==="task"?record.goals:record.kind==="handoff"?record.operations:undefined;
function fragmentGraph(item,kind){
  if(!inline(item))return undefined;
  if(kind==="task"){
    if(typeof item.function!=="string")return undefined;
    if(Object.hasOwn(item,"graph")){
      const {graph,...metadata}=item;
      return graphDescriptor(graph,"g",metadata);
    }
    const {when,ensures,...metadata}=item;
    if(!inline(when)||!Array.isArray(ensures)||!ensures.length)return undefined;
    return treeDescriptor([when,...ensures],"t",metadata);
  }
  if(kind==="handoff"&&item.kind==="replace-expression"&&typeof item.target?.function==="string"){
    const {expression,...metadata}=item;
    if(expression?.schema===_r14_2_graphSchema){
      if(expression.roots?.length!==1)return undefined;
      return graphDescriptor(expression,"eg",metadata);
    }
    return treeDescriptor([expression],"et",metadata);
  }
  if(kind==="handoff"&&item.kind==="declare-function"&&typeof item.target?.function==="string"&&inline(item.declaration)){
    const {graph,...declaration}=item.declaration;
    if(!_r14_2_natural(declaration.requiresCount)||graph?.roots?.length<=declaration.requiresCount)return undefined;
    return graphDescriptor(graph,"dg",{...item,declaration});
  }
}
function expandGoal(item,pool,kind){
  if(!isPackedMemoryFragment(item)||item.length!==3)_r14_2_fail("invalid packed fragment");
  const [tag,metadata,ids]=item;
  const task=kind==="task";
  if(!inline(metadata)||!Array.isArray(ids)||!ids.every(n=>ref(n,pool.length))||
    (task?(!["t","g"].includes(tag)||typeof metadata.function!=="string"||ids.length<2||
      ["when","ensures","graph"].some(k=>Object.hasOwn(metadata,k))):
      (kind!=="handoff"||typeof metadata.target?.function!=="string"||
        (tag==="dg"?(metadata.kind!=="declare-function"||metadata.target.section!=="declaration"||
          !inline(metadata.declaration)||Object.hasOwn(metadata.declaration,"graph")||
          !_r14_2_natural(metadata.declaration.requiresCount)||ids.length<=metadata.declaration.requiresCount):
          (!["et","eg"].includes(tag)||metadata.kind!=="replace-expression"||ids.length!==1||Object.hasOwn(metadata,"expression"))))))
    _r14_2_fail("invalid packed fragment plan");
  const roots=ids.map(n=>pool[n].tree);
  if(tag==="t"){const [when,...ensures]=roots;return {...metadata,when,ensures};}
  if(tag==="g")return {...metadata,graph:encodeNativeExpressionGraph(roots)};
  if(tag==="dg")return {...metadata,declaration:{...metadata.declaration,graph:encodeNativeExpressionGraph(roots)}};
  return {...metadata,expression:tag==="et"?roots[0]:encodeNativeExpressionGraph(roots)};
}

export function createNativeMemoryExpressions({programObjects,shareProgramExpressions=true}={}){
  let locations=createNativeHashTupleIndex(3),handoffSequences=new Set(),sharedShape,storedNodes=0,reusedNodes=0,pooledRecords=0,packedGoals=0,packedOperations=0,programReferences=0;
  // A read context owns its bounded source cache. Weak keys ensure that a
  // decoded source DAG is released when that source payload is evicted.
  const contexts=new WeakMap();
  function contextState(context){
    let state=contexts.get(context);
    if(!state){state=new WeakMap();contexts.set(context,state);}
    return state;
  }
  function stateFor(payload,sequence,unpack,context){
    const states=contextState(context);
    let state=states.get(payload);
    if(!state){
      state={sequence,source:unpack(payload),raw:new Map(),resolved:[]};states.set(payload,state);
    }
    if(state.sequence!==sequence)_r14_2_fail("source sequence mismatch");
    return state;
  }
  function rawGoal(state,slot){
    if(!state.raw.has(slot))state.raw.set(slot,fragmentGraph(fragmentItems(state.source.record)?.[slot],state.source.record.kind));
    return state.raw.get(slot);
  }
  function poolEntry(state,index){
    const entry=state.source.pool?.[index];
    if(!Array.isArray(entry)||entry.length<1||entry.length>2)_r14_2_fail("invalid expression pool entry");
    const [body,args]=entry;
    if(inline(body)){
      nodeFields(body);
      if(entry.length===2&&(!Array.isArray(args)||!args.every(n=>ref(n,index))))
        _r14_2_fail("invalid pool child reference");
      return {fields:body,args};
    }
    if(state.source.shared&&entry.length===1&&_r14_2_hash(body))return {programHash:body};
    if(entry.length!==1||!Array.isArray(body)||body.length!==3||
      !_r14_2_natural(body[0])||body[0]<1||body[0]>=state.sequence||
      !(body[1]===-1||_r14_2_natural(body[1]))||!_r14_2_natural(body[2]))
      _r14_2_fail("invalid backward node reference");
    return {reference:body};
  }
  // Demand-resolve one canonical vertex. A reference to a previous pool
  // must name an inline node; every other step descends a child edge.
  // The explicit stack handles deep compact expression graphs without
  // recursive expansion or repeated deserialization of source records.
  function resolve(state,index,load,unpack,context,programProofs){
    const stack=[{state,index,ready:false}];
    while(stack.length){
      const frame=stack.pop(),{state:s,index:i}=frame;
      if(s.resolved[i]!==undefined)continue;
      if(frame.ready){
        if(frame.target){
          const {state:prior,node}=frame.target;
          if(prior.resolved[node]===undefined)_r14_2_fail("unresolved source node");
          s.resolved[i]=prior.resolved[node];
        }else{
          s.resolved[i]=makeNode(frame.fields,frame.args?.map(n=>s.resolved[n]));
        }
        continue;
      }
      const entry=poolEntry(s,i);
      if(entry.programHash){
        if(!programObjects||!_r14_2_natural(s.source.record.revision))_r14_2_fail("program expression source unavailable");
        // Publication already has the candidate's canonical DAG. When
        // every member of its closure is present in the validated program
        // prefix, its content identity proves the reference without an
        // additional physical read. Never apply this evidence to older
        // source records, recovered index locations, or ordinary reads.
        const proof=s===state?programProofs?.get(entry.programHash):undefined;
        if(proof?.revision===s.source.record.revision&&programObjects.verified(entry.programHash,proof.revision)){
          s.resolved[i]=proof.node;continue;
        }
        const tree=programObjects.resolve(entry.programHash,s.source.record.revision,context);
        if(!inline(tree))_r14_2_fail("missing shared program expression");
        s.resolved[i]={tree,key:entry.programHash};continue;
      }
      if(entry.reference){
        const [sequence,slot,node]=entry.reference,payload=load(sequence),prior=stateFor(payload,sequence,unpack,context);
        if(!fragmentItems(prior.source.record))_r14_2_fail("node source kind mismatch");
        if(!s.source.shared&&prior.source.record.kind!=="task")_r14_2_fail("node source kind mismatch");
        if(slot!==-1){
          if(!inline(fragmentItems(prior.source.record)?.[slot]))_r14_2_fail("node reference must address an inline goal or operation");
          const goal=rawGoal(prior,slot);
          if(!goal||!ref(node,goal.nodes.length))_r14_2_fail("missing referenced node");
          s.resolved[i]=goal.nodes[node];continue;
        }
        if(!Array.isArray(prior.source.pool?.[node])||!inline(prior.source.pool[node][0]))
          _r14_2_fail("node reference must address inline fields");
        if(prior.resolved[node]!==undefined){s.resolved[i]=prior.resolved[node];continue;}
        stack.push({...frame,ready:true,target:{state:prior,node}},{state:prior,index:node,ready:false});
      }else{
        stack.push({...frame,ready:true,fields:entry.fields,args:entry.args});
        for(let n=(entry.args?.length??0)-1;n>=0;n--){
          const child=entry.args[n];
          if(s.resolved[child]===undefined)stack.push({state:s,index:child,ready:false});
        }
      }
    }
    return state.resolved[index];
  }
  function decodePool(payload,pool,sequence,load,unpack,context,programProofs){
    if(!Array.isArray(pool)||!pool.length)_r14_2_fail("empty expression pool");
    const state=stateFor(payload,sequence,unpack,context);
    for(let n=0;n<pool.length;n++)resolve(state,n,load,unpack,context,programProofs);
    return state.resolved;
  }
  function encode(record,baseRecord,logicalHash,programProofs){
    const items=fragmentItems(baseRecord);
    if(!items)return undefined;
    const pool=[],byKey=new Map(),goals=[];
    let count=0,shared=record.kind==="handoff";
    for(const goal of items){
      if(!inline(goal)){goals.push(goal);continue;}
      const descriptor=fragmentGraph(goal,record.kind);
      if(!descriptor){goals.push(goal);continue;}
      const {tag,metadata,graph,nodes}=descriptor,needed=new Set(),cuts=new Map();
      // Compute verified closure once in topological order, using the
      // canonical hashes already computed for encoding. No second object
      // index, no persistent witness cache, and no new trust in a derived
      // checkpoint.
      const verified=[];
      if(programProofs&&shareProgramExpressions&&programObjects?.verified)
        for(let i=0;i<nodes.length;i++)
          verified[i]=programObjects.verified(nodes[i].key,record.revision)&&
            (graph.nodes[i].args??[]).every(child=>verified[child]);
      const stack=graph.roots.slice();
      // Cut the graph at the largest already available subexpressions.
      // No descendants of a reused root need a new local representation.
      function demand(i,location){
        const key=nodes[i].key,{fields,args}=splitNode(graph.nodes[i],i);
        // Earlier materialized memory roots retain their shorter references.
        // Otherwise use the already committed program object by its identity.
        if(location&&(args?.length||bytes([location])<bytes([fields]))){cuts.set(i,location);return;}
        if(shareProgramExpressions&&programObjects?.has(key,record.revision)&&
          (args?.length||bytes([key])<bytes([fields]))){cuts.set(i,key);return;}
        for(const n of args??[])stack.push(n);
      }
      while(stack.length){
        if(!locations.usesShared||stack.length<8){
          const i=stack.pop();
          if(byKey.has(nodes[i].key)||needed.has(i))continue;
          needed.add(i);demand(i,locations.get(nodes[i].key));continue;
        }
        // Batch only the live demand frontier. Descendants of a reusable
        // root are never looked up just to fill an I/O batch.
        const frontier=[];
        while(stack.length&&frontier.length<4096){
          const i=stack.pop();
          if(byKey.has(nodes[i].key)||needed.has(i))continue;
          needed.add(i);frontier.push(i);
        }
        const found=locations.getMany(frontier.map(i=>nodes[i].key));
        for(let at=0;at<frontier.length;at++)demand(frontier[at],found[at]);
      }
      for(let i=0;i<graph.nodes.length;i++){
        const key=nodes[i].key;
        if(!needed.has(i)||byKey.has(key))continue;
        const cut=cuts.get(i);
        if(cut){
          pool.push([cut]);
          if(typeof cut==="string"){
            shared=true;
            if(verified[i])programProofs.set(cut,{revision:record.revision,node:nodes[i]});
          }else if(sharedShape?.isHandoff(cut[0])||handoffSequences.has(cut[0]))shared=true;
        }
        else{
          const {fields,args}=splitNode(graph.nodes[i],i),children=args?.map(n=>byKey.get(nodes[n].key));
          if(children?.some(n=>n===undefined))_r14_2_fail("missing encoded child");
          pool.push([fields,...(children===undefined?[]:[children])]);
        }
        byKey.set(key,pool.length-1);
      }
      goals.push([tag,metadata,graph.roots.map(n=>byKey.get(nodes[n].key))]);count++;
    }
    if(!count||!pool.length)return undefined;
    // The caller chooses the economical encoding, then binds it to the
    // original logical hash and independently verifies before publication.
    return [shared?memorySharedExpressionSchema:memoryExpressionSchema,
      {...baseRecord,[record.kind==="task"?"goals":"operations"]:goals},logicalHash??"0".repeat(64),pool];
  }
  function observe(payload,source,logical,sequence,firstFragments,load,unpack,context){
    const items=fragmentItems(source.record);
    if(!items)return;
    if(source.record.kind==="handoff")handoffSequences.add(sequence);
    if(source.pool){
      const pool=decodePool(payload,source.pool,sequence,load,unpack,context);
      pooledRecords++;
      const packed=items.filter(isPackedMemoryFragment).length;
      if(source.record.kind==="task")packedGoals+=packed;else packedOperations+=packed;
      for(let n=0;n<source.pool.length;n++){
        if(!inline(source.pool[n][0])){
          reusedNodes++;if(typeof source.pool[n][0]==="string")programReferences++;continue;
        }
        storedNodes++;
        const key=pool[n].key;
        locations.insert(key,[sequence,-1,n]);
      }
    }
    for(const slot of firstFragments){
      const item=items[slot];
      if(!inline(item))continue;
      const descriptor=rawGoal(stateFor(payload,sequence,unpack,context),slot);
      if(!descriptor)continue;
      for(let n=0;n<descriptor.nodes.length;n++){
        storedNodes++;
        const key=descriptor.nodes[n].key;
        locations.insert(key,[sequence,slot,n]);
      }
    }
  }
  function stats(){return {uniqueNodes:locations.size,storedNodes,reusedNodes,pooledRecords,packedGoals,packedOperations,programReferences};}
  function reset(){locations.clear();handoffSequences.clear();sharedShape=undefined;storedNodes=reusedNodes=pooledRecords=packedGoals=packedOperations=programReferences=0;}
  function restore(snapshot,summaries,shared,shape){
    reset();if(snapshot===undefined&&!shared)return;
    const s=snapshot?.stats,entries=snapshot?.locations,count=shared?.count??entries?.length;
    if(!s||(shared?entries!==undefined||shared.width!==3:!Array.isArray(entries))||
      ["uniqueNodes","storedNodes","reusedNodes","pooledRecords","packedGoals"].some(k=>!_r14_2_natural(s[k]))||
      s.uniqueNodes!==count||s.uniqueNodes>s.storedNodes||s.pooledRecords>summaries.length||
      !_r14_2_natural(s.packedOperations??0)||!_r14_2_natural(s.programReferences??0)||(s.programReferences??0)>s.reusedNodes)
      _r14_2_fail("invalid node index snapshot");
    const restored=createNativeHashTupleIndex(3);
    if(shared)restored.attachShared(shared);
    else for(const item of entries){
      if(!Array.isArray(item)||item.length!==4)_r14_2_fail("invalid node location");
      const [key,sequence,slot,node]=item,summary=summaries[sequence-1];
      if(!_r14_2_hash(key)||restored.has(key)||!_r14_2_natural(sequence)||sequence<1||!["task","handoff"].includes(summary?.kind)||
        !(slot===-1||_r14_2_natural(slot)&&slot<(summary.goalCount??summary.operationCount))||!_r14_2_natural(node))_r14_2_fail("invalid node location");
      restored.insert(key,[sequence,slot,node]);
    }
    locations=restored;
    if(shape){
      if(shape.records!==summaries.length||typeof shape.isHandoff!=="function")_r14_2_fail("invalid node summary shape");
      sharedShape=shape;
    }else{
      let sequence=0;
      for(const summary of summaries){sequence++;if(summary.kind==="handoff")handoffSequences.add(sequence);}
    }
    ({storedNodes,reusedNodes,pooledRecords,packedGoals}=s);
    packedOperations=s.packedOperations??0;programReferences=s.programReferences??0;
  }
  return Object.freeze({encode,decodePool,expandGoal,observe,stats,reset,restore,
    indexStorage:()=>locations.stats(),
    sortedSnapshot:()=>({stats:stats(),locations:locations.sortedSource()}),
    snapshot:()=>({stats:stats(),locations:Array.from(locations,([key,location])=>[key,...location])})});
}

// --- Merged from src/native-memory-fragments.mjs (GS-CODE-RETIRE-ROOT-MJS-MASS-CLUSTER-R14) ---
// Canonical fragment interning for durable agent memory. The logical task
// and handoff format stays unchanged. Physical references point to a first
// inline occurrence in an earlier immutable record, never to another ref.

const _r14_3_schema="gs-code/native-memory-fragments-v1";
const fieldFor=kind=>kind==="task"?"goals":kind==="handoff"?"operations":undefined;
const _r14_3_hash=s=>typeof s==="string"&&/^[a-f0-9]{64}$/.test(s);
const validIndex=n=>Number.isSafeInteger(n)&&n>=0;
const _r14_3_fail=message=>{throw new Error("GS agent memory fragments "+message);};
const _r14_3_bytes=value=>Buffer.byteLength(JSON.stringify(value));
const _r14_3_inline=value=>value!==null&&typeof value==="object"&&!Array.isArray(value);
function unpack(payload){
  if(!Array.isArray(payload))return {record:payload};
  const shared=payload[0]===memorySharedExpressionSchema,pooled=payload[0]===memoryExpressionSchema||shared;
  if(!(pooled?payload.length===4&&Array.isArray(payload[3])&&payload[3].length:
      payload.length===3&&payload[0]===_r14_3_schema)||!_r14_3_inline(payload[1])||!_r14_3_hash(payload[2]))
    _r14_3_fail("invalid referenced record envelope");
  return {record:payload[1],logicalHash:payload[2],...(pooled?{pool:payload[3],shared}:{})};
}
function parts(record){
  const field=fieldFor(record?.kind);
  if(!field||!Array.isArray(record[field]))_r14_3_fail("invalid fragment list");
  return {field,items:record[field]};
}
function fingerprint(kind,fragment){
  return hashObject(["gs-code/native-memory-fragment-v1",kind,fragment]);
}
// Bounded source cache for replay, export or publication. The resident
// dictionary holds locations and fingerprints, never all historical bodies.
export function createMemoryReplayCache(maxBytes=2*1024*1024){
  if(!Number.isSafeInteger(maxBytes)||maxBytes<0)throw new Error("Invalid replay cache capacity");
  const entries=new Map();let used=0;
  const counters={sourceReads:0,sourceCacheHits:0,programReads:0,programCacheHits:0,
    programPageReads:0,programPageHits:0,programPageStoredBytes:0,programPageRawBytes:0,
    programSourceInvalidations:0};
  function drop(key){
    const entry=entries.get(key);
    if(entry){used-=entry.size;entries.delete(key);}
  }
  function trim(target=maxBytes){
    if(!Number.isSafeInteger(target)||target<0)throw new Error("Invalid replay cache capacity");
    while(used>target&&entries.size)drop(entries.keys().next().value);
    return used;
  }
  function lookup(key,sourceIdentity){
    const cached=entries.get(key);
    if(!cached)return undefined;
    // Undefined is a real lifetime too: a query without a source fence may
    // not silently consume an entry admitted under a different source.
    if(cached.sourceIdentity!==sourceIdentity){
      drop(key);counters.programSourceInvalidations++;return undefined;
    }
    entries.delete(key);entries.set(key,cached);return cached;
  }
  function remember(sequence,payload,knownSize,sourceIdentity){
    if(entries.has(sequence))return;
    const size=knownSize??_r14_3_bytes(payload);
    if(!Number.isSafeInteger(size)||size<1)throw new Error("Invalid replay cache entry size");
    if(size>maxBytes)return;
    trim(maxBytes-size);entries.set(sequence,{payload,size,sourceIdentity});used+=size;
  }
  function load(sequence,read,program=false,sourceIdentity){
    const key=program?"program:"+sequence:sequence,cached=lookup(key,sourceIdentity);
    if(cached){
      counters[program?"programCacheHits":"sourceCacheHits"]++;return cached.payload;
    }
    const entry=read(sequence);
    if(!entry||entry.revision!==sequence)_r14_3_fail("missing referenced "+(program?"program ":"")+"revision");
    counters[program?"programReads":"sourceReads"]++;
    remember(key,entry.payload,undefined,sourceIdentity);return entry.payload;
  }
  function loadProgramPage(revision,ordinal,read,sourceIdentity){
    const legacy="program-legacy:"+revision;
    if(lookup(legacy,sourceIdentity))return null;
    const key="program-page:"+revision+":"+Math.floor(ordinal/nativeObjectPageSize),cached=lookup(key,sourceIdentity);
    if(cached){counters.programPageHits++;return cached.payload;}
    const page=read(ordinal);
    if(!page){remember(legacy,null,1,sourceIdentity);return null;}
    counters.programPageReads++;counters.programPageStoredBytes+=page.storedBytes;counters.programPageRawBytes+=page.rawBytes;
    remember(key,page,page.rawBytes,sourceIdentity);return page;
  }
  function stats(since){
    const delta=key=>counters[key]-(since?.[key]??0),program=counters.programReads||counters.programCacheHits,
      pages=counters.programPageReads||counters.programPageHits;
    return {sourceReads:delta("sourceReads"),sourceCacheHits:delta("sourceCacheHits"),cacheBytes:used,
      ...(program?{programReads:delta("programReads"),programCacheHits:delta("programCacheHits")}:{}),
      ...(pages?{programPageReads:delta("programPageReads"),programPageHits:delta("programPageHits"),
        programPageStoredBytes:delta("programPageStoredBytes"),programPageRawBytes:delta("programPageRawBytes")}:{}),
      ...(counters.programSourceInvalidations?{programSourceInvalidations:delta("programSourceInvalidations")}:{} )};
  }
  return {
    remember,load,loadProgramPage,trim,stats,
    loadProgram:(sequence,read,sourceIdentity)=>load(sequence,read,true,sourceIdentity),
    clear(){entries.clear();used=0;for(const key of Object.keys(counters))counters[key]=0;}
  };
}
export function createNativeMemoryFragments({deduplicateExpressions=true,preferPackedSize=false,programObjects,shareProgramExpressions=true}={}){
  let locations=createNativeHashTupleIndex(2);
  const expressions=createNativeMemoryExpressions({programObjects,shareProgramExpressions});
  let records=0,referencedRecords=0,references=0,inlineOccurrences=0,logicalBytes=0,encodedBytes=0;
  function decode(payload,sequence,read,cache=createMemoryReplayCache(),programProofs){
    const source=unpack(payload),{record,logicalHash}=source,{field,items}=parts(record);
    if(logicalHash===undefined){
      if(items.some(item=>!_r14_3_inline(item)))_r14_3_fail("invalid inline fragment");
      return record;
    }
    let used=0;
    const load=n=>cache.load(n,read);
    if(source.pool&&record.kind!=="task"&&!(source.shared&&record.kind==="handoff"))_r14_3_fail("invalid expression pool kind");
    const pool=source.pool?expressions.decodePool(payload,source.pool,sequence,load,unpack,cache,programProofs):undefined;
    const decoded=items.map(item=>{
      if(_r14_3_inline(item))return item;
      if(pool&&isPackedMemoryFragment(item)){used++;return expressions.expandGoal(item,pool,record.kind);}
      if(!Array.isArray(item)||item.length!==2||!validIndex(item[0])||item[0]<1||
        item[0]>=sequence||!validIndex(item[1]))_r14_3_fail("invalid backward fragment reference");
      used++;
      const prior=load(item[0]),original=unpack(prior);
      if(original.record.kind!==record.kind)_r14_3_fail("fragment kind mismatch");
      const value=parts(original.record).items[item[1]];
      if(_r14_3_inline(value))return value;
      // A packed goal owns a local plan, never a whole-goal reference.
      // Its node field references remain one-hop into earlier inline data.
      if(original.pool&&isPackedMemoryFragment(value))
        return expressions.expandGoal(value,expressions.decodePool(prior,original.pool,item[0],load,unpack,cache),record.kind);
      _r14_3_fail("reference must address an inline fragment");
    });
    if(!used)_r14_3_fail("empty reference envelope");
    const logical={...record,[field]:decoded};
    if(hashObject(logical)!==logicalHash)_r14_3_fail("logical record fingerprint mismatch");
    return logical;
  }
  function encode(record,programProofs){
    const {field,items}=parts(record);
    let reused=0;
    const key=item=>{
      if(!_r14_3_inline(item))_r14_3_fail("invalid inline fragment");
      return fingerprint(record.kind,item);
    };
    const found=locations.usesShared&&items.length>=8?locations.getMany(items.map(key)):undefined;
    const refs=items.map((item,i)=>{
      const location=found?found[i]:locations.get(key(item));
      if(!location)return item;
      const ref=location;
      if(_r14_3_bytes(ref)>=_r14_3_bytes(item))return item;
      reused++;return ref;
    });
    const base={...record,[field]:refs},logicalHash=reused?hashObject(record):undefined;
    let best=record,bestBytes=_r14_3_bytes(record);
    if(reused){
      const encoded=[_r14_3_schema,base,logicalHash],size=_r14_3_bytes(encoded);
      if(size<bestBytes){best=encoded;bestBytes=size;}
    }
    if(deduplicateExpressions){
      const pooled=expressions.encode(record,base,logicalHash,programProofs);
      if(pooled&&_r14_3_bytes(pooled)<bestBytes){
        pooled[2]=logicalHash??hashObject(record);
        // Sealed journals already compress repeated fields. A smaller raw
        // payload is not necessarily a smaller packed representation.
        if(!preferPackedSize||deflateRawSync(JSON.stringify(pooled)).length<deflateRawSync(JSON.stringify(best)).length)
          best=pooled;
      }
    }
    return best;
  }
  function observe(payload,logical,sequence,cache,read,rememberSource=true){
    const source=unpack(payload),{record,logicalHash}=source,{items}=parts(record),{items:expanded}=parts(logical);
    if(record.kind!==logical.kind||items.length!==expanded.length)_r14_3_fail("fragment observation mismatch");
    const physicalBytes=_r14_3_bytes(payload);
    records++;logicalBytes+=logicalHash===undefined?physicalBytes:_r14_3_bytes(logical);encodedBytes+=physicalBytes;
    let hasInline=false,hasWholeReference=false;const firstFragments=[];
    for(let slot=0;slot<items.length;slot++){
      if(!_r14_3_inline(items[slot])&&!(source.pool&&isPackedMemoryFragment(items[slot]))){references++;hasWholeReference=true;continue;}
      hasInline=true;inlineOccurrences++;
      const key=fingerprint(record.kind,expanded[slot]);
      if(locations.insert(key,[sequence,slot]))firstFragments.push(slot);
    }
    if(hasWholeReference)referencedRecords++;
    if(deduplicateExpressions||source.pool){
      const context=cache??createMemoryReplayCache();
      expressions.observe(payload,source,logical,sequence,firstFragments,n=>context.load(n,read),unpack,context);
    }
    if(hasInline&&rememberSource)cache?.remember(sequence,payload,physicalBytes);
  }
  // Reading an immutable record can seed backward-reference demand
  // without also creating its authoring dictionary.
  function rememberSource(payload,sequence,cache){
    const source=unpack(payload),{items}=parts(source.record);
    if(items.some(item=>_r14_3_inline(item)||source.pool&&isPackedMemoryFragment(item)))
      cache.remember(sequence,payload);
  }
  function stats(){return {records,referencedRecords,references,inlineOccurrences,uniqueFragments:locations.size,logicalBytes,encodedBytes,
    expressions:expressions.stats()};}
  function reset(){
    locations.clear();expressions.reset();records=referencedRecords=references=inlineOccurrences=logicalBytes=encodedBytes=0;
  }
  function restore(snapshot,summaries,shared){
    const whole=shared?.fragments;
    if(!snapshot||(whole?snapshot.locations!==undefined||whole.width!==2:!Array.isArray(snapshot.locations))||
      !snapshot.stats)_r14_3_fail("invalid fragment index snapshot");
    const s=snapshot.stats,keys=["records","referencedRecords","references","inlineOccurrences","uniqueFragments","logicalBytes","encodedBytes"];
    if(keys.some(k=>!validIndex(s[k]))||s.records!==summaries.length||
      s.referencedRecords>s.records||s.uniqueFragments!==(whole?.count??snapshot.locations.length)||
      s.uniqueFragments>s.inlineOccurrences||s.logicalBytes<s.encodedBytes)
      _r14_3_fail("invalid fragment snapshot counters");
    const shape=shared?.summaries?.shape;
    let count=0;
    if(shape){
      if(shape.records!==summaries.length||!validIndex(shape.occurrences))_r14_3_fail("invalid fragment summary shape");
      count=shape.occurrences;
    }else for(const row of summaries)count+=row.goalCount??row.operationCount;
    if(s.inlineOccurrences+s.references!==count)_r14_3_fail("invalid fragment snapshot occurrence count");
    let previousSequence=0,previousSlot=-1;
    const restored=createNativeHashTupleIndex(2);
    if(whole)restored.attachShared(whole);
    else for(const item of snapshot.locations){
      if(!Array.isArray(item)||item.length!==3)_r14_3_fail("invalid fragment location");
      const [key,sequence,slot]=item;
      if(!_r14_3_hash(key)||!validIndex(sequence)||sequence<1||sequence>summaries.length||
        !validIndex(slot)||slot>=(summaries[sequence-1].goalCount??summaries[sequence-1].operationCount)||
        sequence<previousSequence||sequence===previousSequence&&slot<=previousSlot||restored.has(key))
        _r14_3_fail("invalid fragment snapshot location");
      restored.insert(key,[sequence,slot]);previousSequence=sequence;previousSlot=slot;
    }
    reset();locations=restored;
    ({records,referencedRecords,references,inlineOccurrences,logicalBytes,encodedBytes}=s);
    expressions.restore(snapshot.expressions,summaries,shared?.expressions,shape);
  }
  return Object.freeze({encode,decode,observe,rememberSource,stats,reset,restore,
    sortedSnapshot:()=>({fragments:{stats:stats(),locations:locations.sortedSource()},expressions:expressions.sortedSnapshot()}),
    snapshot:()=>({stats:stats(),locations:Array.from(locations,([key,location])=>[key,...location]),expressions:expressions.snapshot()}),
    indexStorage:()=>({fragments:locations.stats(),expressions:expressions.indexStorage()}),
    requiresVerification:payload=>Array.isArray(payload)&&[memoryExpressionSchema,memorySharedExpressionSchema].includes(payload[0]),
    close:reset});
}

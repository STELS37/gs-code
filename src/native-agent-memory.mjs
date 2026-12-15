// Durable semantic intent and handoff records, independent of disposable
// proof memoization. A handoff stores a delta, not a duplicate program or
// verification report. Its mathematical evidence is reconstructed on resume.
import {statSync} from "node:fs";
import {createNativeJournalIndexRecovery} from "./native-journal-index.mjs";
import {createNativeSharedMemoryIndexCodec} from "./native-program-index.mjs";
import path from "node:path";
import {hashObject} from "./snapshot.mjs";
import {openNativeJournal,NativeJournalConflict} from "./native-journal.mjs";
import {createNativeMemoryFragments,createMemoryReplayCache} from "./native-memory-fragments.mjs";
import {nativeObjectPageSize,nativeObjectRecordStream} from "./native-journal-object-pages.mjs";
import {nativeResourceClient} from "./native-resources.mjs";

const indexSchema="gs-code/native-agent-memory-index-v1";
const retentionSchema="gs-code/native-agent-memory-retained-v1";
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
export function openNativeAgentMemory(directory,{projectIdentity,revisionHash,handoffSnapshot,autoCompact=true,deduplicateFragments=true,deduplicateExpressions=true,programObjects,shareProgramExpressions=true,indexCheckpoints=true,indexCheckpointMinRecords=256,indexCheckpointMaxRatio=0.5,sharedIndexMinObjects=32768,resources}){
  const root=path.resolve(directory),identity=hashObject(["gs-code/native-agent-memory-v1",projectIdentity]);
  const index=new Map(),byRevision=new Map(),byFunction=new Map(),byKind=new Map(),byGoal=new Map(),byTask=new Map(),
    forgottenTaskHandoffs=new Map();
  const newFragments=()=>createNativeMemoryFragments({deduplicateExpressions,preferPackedSize:autoCompact,programObjects,shareProgramExpressions});
  let fragments=newFragments(),catalogResident=false,catalogDemand=false,catalogStats,
    catalogBuilds=0,catalogReleases=0,catalogRestored=0,catalogReplayed=0;
  let catalogPool=resources,catalogResource,catalogDepth=0,catalogAccounted=0,catalogEvictions=0;
  let retentionHead,retainedCount=0,retainedPageHashes=[];
  if(!rev(indexCheckpointMinRecords)||indexCheckpointMinRecords<1||!Number.isFinite(indexCheckpointMaxRatio)||indexCheckpointMaxRatio<=0||
    !rev(sharedIndexMinObjects)||sharedIndexMinObjects<1)fail("invalid index checkpoint configuration");
  const sharedIndex=createNativeSharedMemoryIndexCodec(path.join(root,"checkpoints"),{minObjects:sharedIndexMinObjects});
  let journal,head,closed=false,poisoned=false,lastReplay,indexRecovery,restoredPrefix,publicationCache,pendingProjection;
  function addIndex(map,key,id){
    if(!map.has(key))map.set(key,new Set());
    map.get(key).add(id);
  }
  function clearIndexes(){
    index.clear();byRevision.clear();byFunction.clear();byKind.clear();byGoal.clear();byTask.clear();forgottenTaskHandoffs.clear();
    fragments.reset();catalogResident=false;catalogStats=undefined;restoredPrefix=undefined;
    publicationCache?.clear();publicationCache=undefined;pendingProjection=undefined;
    retentionHead=undefined;retainedCount=0;retainedPageHashes=[];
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
    if(index.has(id)||forgottenTaskHandoffs.has(id))fail("duplicate durable record");
    const task=taskId===undefined?undefined:index.get(taskId)?.summary;
    if(taskId!==undefined&&(task?.kind!=="task"||task.revision>revision))fail("missing or incompatible referenced task");
    if(kind==="handoff"){
      if(restored&&summary.goalsHash!==undefined&&summary.goalsHash!==task?.goalsHash)fail("invalid indexed handoff goal identity");
      if(task)summary.goalsHash=task.goalsHash;
    }
    index.set(id,{sequence,summary});
    addIndex(byRevision,revision,id);
    addIndex(byKind,kind,id);
    if(kind==="handoff"&&pendingProjection)pendingProjection.unseen.add(id);
    if(summary.goalsHash)addIndex(byGoal,summary.goalsHash,id);
    if(kind==="task"||taskId)addIndex(byTask,taskId??id,id);
    for(const name of functions)addIndex(byFunction,name,id);
  }
  function indexRecord(record,sequence){
    validate(record);indexSummary(describe(record),sequence);
  }
  const indexSnapshot=raw=>Buffer.isBuffer(raw)?JSON.parse(raw.toString("utf8")):raw.metadata;
  const logicalCount=revision=>retainedCount+revision-(retentionHead?.revision??0);
  function recoveryFor(baseHead=journal.genesis,baseRecords=0,throughRevision=journal.openedRevision){
    return createNativeJournalIndexRecovery(journal,{schema:indexSchema,enabled:indexCheckpoints,autoCompact,
      minRecords:indexCheckpointMinRecords,maxRatio:indexCheckpointMaxRatio,shared:sharedIndex,
      baseHead,baseRecords,throughRevision});
  }
  function restoreIndex(raw,revision){
    const snapshot=indexSnapshot(raw),summaries=snapshot.summaries;
    if(!Array.isArray(summaries)||summaries.length!==logicalCount(revision))fail("invalid index checkpoint rows");
    for(let i=0;i<summaries.length;i++)indexSummary(summaries[i],i+1,true);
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
  function encodeIndex(){
    ensureCatalog();
    const summaries=Array.from(index.values(),({summary})=>encodedSummary(summary));
    return Buffer.from(JSON.stringify({summaries,fragments:fragments.snapshot()}),"utf8");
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
    if(catalogDepth)fail("cannot replace a pinned catalog resource pool");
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
    if(!Array.isArray(summaries)||summaries.length!==count||count>index.size)fail("invalid catalog checkpoint rows");
    let i=0;
    for(const {summary} of index.values()){
      if(i===count)break;
      if(hashObject(encodedSummary(summary))!==hashObject(summaries[i++]))
        fail("catalog checkpoint summary mismatch");
    }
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
        codec.restore(snapshot.fragments,summaries,raw.readers);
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
        if(!entry)fail("missing catalog record");
        const record=codec.decode(entry.payload,sequence,load,cache);
        validate(record);
        const actual=describe(record);
        if(actual.kind==="handoff"&&actual.taskId)actual.goalsHash=index.get(actual.taskId)?.summary.goalsHash;
        if(record.id!==id||hashObject(actual)!==hashObject(summary))fail("catalog record summary mismatch");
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
            fail("missing retained snapshot");
          return {revision:allKey,payload:entry.payload.records};
        });
        result=all.slice(at,at+nativeObjectPageSize);
      }
      if(hashObject(result)!==retainedPageHashes[page])fail("retained page fingerprint mismatch");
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
    if(schema!==retentionSchema||!rev(count)||!stream&&!Array.isArray(records))fail("invalid retained snapshot");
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
      if(index.has(id))fail("forgotten handoff remains in retained records");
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
    recovery.atRevision(head,encodeIndex);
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
    indexRecovery=recovery;recovery.atRevision(head,encodeIndex);
  }
  function refresh(create=false){return withCatalogWork(()=>refreshInner(create));}
  function refreshInner(create=false){
    if(closed)fail("closed");
    if(poisoned)fail("requires reopening");
    let opened=false;
    if(!journal){
      if(!create&&!exists(path.join(root,"commits","0000000000000000.json")))return;
      journal=openNativeJournal(root,{kind:"agent-memory",identity,autoCompact,objectPages:true,streamRetention:true,
        retainedPrefixSchema:retentionSchema,separateRetention:true,...(create?{initial:{schema:"gs-code/native-agent-memory-v1"}}:{})});
      const genesis=journal.takeGenesisPayload();
      if(genesis?.schema!=="gs-code/native-agent-memory-v1")fail("invalid genesis");
      opened=true;
      let retained=journal.takeRetentionAnchor();
      if(retained){
        for(;;){
          try{openRetainedGeneration(retained.entry);break;}
          catch(error){
            if(journal.checkpointRevision()<=retained.head.revision){poisoned=true;throw error;}
            retained=journal.latestRetention();
            if(!retained)fail("missing retention anchor");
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
          indexRecovery?.atRevision(head,encodeIndex);
        }
        if(replayed)journal.sync();
        if(replayed||opened)lastReplay={records:replayed,...cache.stats(),...(restoredRecords?{restoredRecords}:{})};
        if(!catalogDemand)releaseCatalog();
        break;
      }catch(error){
        if(retentionAdvanced()){
          const retained=journal.latestRetention();
          if(!retained)fail("missing retention anchor");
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
    if(!stored)fail("missing durable record");
    const record=fragments.decode(stored.payload,entry.sequence,load,context);
    context.remember(entry.sequence,stored.payload);
    validate(record);
    if(record.id!==id)fail("record identity mismatch");
    const actual=describe(record);
    if(actual.kind==="handoff"&&actual.taskId)actual.goalsHash=index.get(actual.taskId)?.summary.goalsHash;
    if(hashObject(actual)!==hashObject(entry.summary))fail("record summary mismatch");
    return cache?structuredClone(record):record;
  }
  function validateLinks(links){
    if(!Array.isArray(links)||links.some((row,i)=>!Array.isArray(row)||row.length!==2||
      !hash(row[0])||!hash(row[1])||i>0&&links[i-1][0]>=row[0]))fail("invalid forgotten task handoff identities");
  }
  function retentionLinks(snapshot){
    const links=new Map(forgottenTaskHandoffs);
    // Explicit handoff tombstones are already in the program journal.
    // Only the late dependent handoffs need a compact identity link.
    for(const id of byKind.get("handoff")??[]){
      const taskId=index.get(id).summary.taskId;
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
    fail("concurrent read requires retry");
  }
  function put(record){return withCatalogWork(()=>putInner(record));}
  function putInner(record){
    validate(record);catalogDemand=true;refresh(true);
    if(revisionHash(record.revision)!==record.baseline)fail("unknown record baseline");
    for(let attempt=0;attempt<16;attempt++){
      assertWritable(record);
      if(record.taskId!==undefined){
        const task=index.get(record.taskId)?.summary;
        if(task?.kind!=="task"||task.revision>record.revision)fail("unknown or incompatible handoff task");
      }
      if(index.has(record.id)){
        let old;
        try{old=read(record.id);}
        catch(error){if(retentionAdvanced()){refresh();continue;}throw error;}
        if(hashObject(old)!==hashObject(record))fail("conflicting record identity");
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
    fail("concurrent writes require retry");
  }
  function pendingHandoffs(snapshot){
    // Only outstanding IDs are retained in this derived selection. Build
    // lazily on first demand, then touch only new memory records or IDs
    // mentioned by subsequent program receipts. No proposal body is loaded.
    if(!pendingProjection||snapshot.revision<pendingProjection.revision){
      const ids=new Set();let examined=0;
      for(const id of byKind.get("handoff")??[]){
        examined++;
        if(disposition(snapshot,index.get(id)?.summary).state==="pending")ids.add(id);
      }
      pendingProjection={ids,revision:snapshot.revision,unseen:new Set(),
        builds:(pendingProjection?.builds??0)+1,last:{examined,mode:"initial"}};
    }else{
      const {ids,unseen}=pendingProjection,affected=new Set(unseen);
      for(const id of snapshot.changesSince(pendingProjection.revision))
        if(index.has(id))affected.add(id);
      for(const taskId of snapshot.changedTasksSince?.(pendingProjection.revision)??[])
        for(const id of byTask.get(taskId)??[])if(index.get(id)?.summary.kind==="handoff")affected.add(id);
      let reorder=false;
      // New memory rows have monotonically increasing sequence numbers.
      // A restored old handoff can precede them; preserve authoring order
      // for pagination regardless of the order of program transactions.
      for(const id of affected){
        if(disposition(snapshot,index.get(id)?.summary).state==="pending"){
          if(!ids.has(id)){
            ids.add(id);
            if(!unseen.has(id))reorder=true;
          }
        }else ids.delete(id);
      }
      if(reorder)pendingProjection.ids=new Set([...ids].sort((a,b)=>index.get(a).sequence-index.get(b).sequence));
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
    putHandoff({revision,baseline,candidate,taskId,operations,intendedChanges}){
      const body={kind:"handoff",revision,baseline,candidate,operations,
        ...(taskId!==undefined?{taskId}:{}),...(intendedChanges!==undefined?{intendedChanges}:{})};
      return put({...body,id:hashObject(["gs-code/native-handoff-v1",body])});
    },
    get(id){if(!hash(id))fail("invalid identity");return get(id);},
    missingTasks(ids){
      if(!Array.isArray(ids)||ids.some(id=>!hash(id)))fail("invalid task identities");
      refresh();return ids.filter(id=>index.get(id)?.summary.kind!=="task");
    },
    handoffTaskIds(ids){
      if(!Array.isArray(ids)||ids.some(id=>!hash(id)))fail("invalid handoff identities");
      refresh();
      return new Map(ids.map(id=>[id,index.get(id)?.summary.taskId??forgottenTaskHandoffs.get(id)]));
    },
    forgottenHandoffLinks(){
      refresh();return [...retentionLinks(handoffSnapshot?.())].sort((a,b)=>a[0]<b[0]?-1:1);
    },
    taskDependents(ids){
      if(!Array.isArray(ids)||ids.some(id=>!hash(id)))fail("invalid task identities");
      refresh();const snapshot=handoffSnapshot?.();
      return new Map(ids.map(taskId=>[taskId,[...(byTask.get(taskId)??[])]
        .filter(id=>index.get(id)?.summary.kind==="handoff"&&disposition(snapshot,index.get(id).summary).state!=="forgotten")]));
    },
    missingHandoffs(ids){
      if(!Array.isArray(ids)||ids.some(id=>!hash(id)))fail("invalid handoff identities");
      refresh();return ids.filter(id=>index.get(id)?.summary.kind!=="handoff");
    },
    list({kind,revision,functionName,goalsHash,taskId,state,offset=0,limit=32}={}){
      if(!rev(offset)||!rev(limit)||revision!==undefined&&!rev(revision)||
        kind!==undefined&&!["task","handoff"].includes(kind)||
        state!==undefined&&(!["pending","integrated","retired"].includes(state)||kind==="task")||
        functionName!==undefined&&typeof functionName!=="string"||
        goalsHash!==undefined&&!hash(goalsHash)||taskId!==undefined&&!hash(taskId))fail("invalid query");
      refresh();
      const snapshot=handoffSnapshot?.(),filters=[];
      const selective=revision!==undefined||functionName!==undefined||goalsHash!==undefined||taskId!==undefined;
      const projected=state==="pending"&&typeof snapshot?.changesSince==="function"&&(pendingProjection||!selective);
      if(projected)filters.push(pendingHandoffs(snapshot));
      else if(kind!==undefined||state!==undefined)filters.push(byKind.get(kind??"handoff")??new Set());
      if(revision!==undefined)filters.push(byRevision.get(revision)??new Set());
      if(functionName!==undefined)filters.push(byFunction.get(functionName)??new Set());
      if(goalsHash!==undefined)filters.push(byGoal.get(goalsHash)??new Set());
      if(taskId!==undefined)filters.push(byTask.get(taskId)??new Set());
      filters.sort((a,b)=>a.size-b.size);
      const records=[];let total=0;
      const source=filters[0]??index.keys();
      // The unfiltered queue count is already known; do not walk it for
      // limit:0. Other filters use the smallest applicable semantic index.
      if(projected&&filters.length===1){
        total=source.size;
        if(limit&&offset<total){
          let position=0;
          for(const id of source){
            if(position++<offset)continue;
            records.push(structuredClone({...index.get(id).summary,state:"pending"}));
            if(records.length===limit)break;
          }
        }
      }else for(const id of source){
        if(!filters.every(set=>set.has(id)))continue;
        const summary=index.get(id).summary;
        const lifecycle=projected?{state:"pending"}:disposition(snapshot,summary);
        if(lifecycle.state==="forgotten"||state!==undefined&&state!==lifecycle.state)continue;
        if(total++>=offset&&records.length<limit)
          records.push(structuredClone({...summary,...(summary.kind==="handoff"?lifecycle:{})}));
      }
      return {records,total,offset,remaining:Math.max(0,total-offset-records.length),memoryRevision:head?.revision??0,
        ...(snapshot?{headRevision:snapshot.revision}:{})};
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
      fail("concurrent catalog statistics require retry");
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
      if(typeof apply!=="boolean")fail("invalid retention apply flag");
      validateLinks(imported);
      for(let attempt=0;attempt<16;attempt++){
        refresh(apply&&imported.length>0);
        if(!journal)return {status:"unchanged",removed:0,retained:0};
        const expected=head,snapshot=handoffSnapshot?.(),omit=new Set(),links=retentionLinks(snapshot);
        for(const [id,taskId] of imported){
          const prior=links.get(id),record=index.get(id)?.summary;
          if(snapshot?.taskState?.(taskId).state!=="forgotten"||prior!==undefined&&prior!==taskId||
            record&&(record.kind!=="handoff"||record.taskId!==taskId))
            fail("incompatible forgotten task handoff identity");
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
            if(hashObject(reconstructed)!==hashObject(record))fail("retention reconstruction mismatch");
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
      fail("concurrent retention requires retry");
      });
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

import path from "node:path";
import { statSync } from 'node:fs';
import { createNativeJournalIndexRecovery } from './native-program-journal.mjs';
import { createNativeSharedMemoryIndexCodec, createNativeProgramLocations, nativeObjectOrdinal } from './native-program-index.mjs';
import { hashObject } from './snapshot.mjs';
import { openNativeJournal, NativeJournalConflict } from './native-journal.mjs';
import { createNativeMemoryFragments, createMemoryReplayCache } from './native-memory-fragments.mjs';
import { nativeObjectPageSize, nativeObjectRecordStream } from './native-journal-object-pages.mjs';
import { nativeResourceClient } from './native-resources.mjs';
import { createHash } from 'node:crypto';

// Durable semantic intent and handoff records, independent of disposable
// proof memoization. A handoff stores a delta, not a duplicate program or
// verification report. Its mathematical evidence is reconstructed on resume.
const indexSchema="gs-code/native-agent-memory-index-v1";
const retentionSchema="gs-code/native-agent-memory-retained-v1";
const hash=s=>typeof s==="string"&&/^[a-f0-9]{64}$/.test(s);
const rev=n=>Number.isSafeInteger(n)&&n>=0;
const fail=message=>{throw new Error("GS agent memory "+message);};
const exists=file=>{try{return statSync(file);}catch(e){if(e.code==="ENOENT")return undefined;throw e;}};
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
      if(summary?.id!==key)fail("primary summary identity mismatch");
      return {sequence,summary};
    },
    getMany(keys){
      const sequences=this.sequencesOf(keys),rows=atMany(sequences);
      return sequences.map((sequence,i)=>{
        if(sequence===undefined)return undefined;
        if(rows[i]?.id!==keys[i])fail("primary summary identity mismatch");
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
      return hash(digest)&&digest===shared.pageDigest(page);
    },
    set(key,{sequence,summary}){
      if(sequence!==locations.size+1||summary?.id!==key)fail("invalid primary summary append");
      if(sequence<=(shared?.length??0))locations.appendShared(1);
      else{locations.appendVerified(key);tail.push(summary);}
    },
    attachShared(reader,identities){
      if(shared||locations.size||tail.length||!rev(reader?.length)||typeof reader.at!=="function"||
        identities?.count!==reader.length)fail("invalid shared summary attachment");
      locations.attachShared(identities);shared=reader;
    },
    exposeValidatedPrefix(count){
      if(!shared||count!==shared.length||locations.size||tail.length)fail("invalid validated shared prefix");
      locations.appendShared(count);
    },
    adoptShared(reader,identities){
      if(reader.length!==locations.size||identities?.count!==reader.length)fail("shared summary adoption count mismatch");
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
    if(!reader||reader.records<1)fail("invalid shared selection reader");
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
    fail("invalid index checkpoint configuration");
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
    if(sequence!==index.size+1)fail("invalid index summary sequence");
    validateNativeMemorySummary(summary,{revisionHash,taskOf:id=>index.get(id)?.summary,restored,sharedRow});
    const {id,kind}=summary;
    // The ordered identity directory proves the shared prefix bijection.
    if((!sharedRow&&index.has(id))||forgottenTaskHandoffs.has(id))fail("duplicate durable record");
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
      fail("invalid index checkpoint rows");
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
    if(!summaries||typeof summaries[Symbol.iterator]!=="function"||summaries.length!==count||count>index.size)
      fail("invalid catalog checkpoint rows");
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
          if(hashObject(summaryAt(i+1))!==hashObject(summaries.at(i)))fail("catalog checkpoint summary mismatch");
          comparedRows++;
        }
      }
    }else{
      let i=0;
      for(const row of summaries){
        const summary=summaryAt(++i);
        if(hashObject(paged?summary:encodedSummary(summary))!==hashObject(row))
          fail("catalog checkpoint summary mismatch");
        comparedRows++;
      }
      if(i!==count)fail("incomplete catalog checkpoint rows");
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
          checkpointIndex();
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
    get(id){if(!hash(id))fail("invalid identity");return get(id);},
    missingTasks(ids){
      if(!Array.isArray(ids)||ids.some(id=>!hash(id)))fail("invalid task identities");
      refresh();
      const tasks=byKind.get("task"),sequences=index.sequencesOf(ids);
      return ids.filter((_id,i)=>!tasks.has(sequences[i]));
    },
    handoffTaskIds(ids){
      if(!Array.isArray(ids)||ids.some(id=>!hash(id)))fail("invalid handoff identities");
      refresh();
      const entries=index.getMany(ids);
      return new Map(ids.map((id,i)=>[id,entries[i]?.summary.taskId??forgottenTaskHandoffs.get(id)]));
    },
    forgottenHandoffLinks(){
      refresh();return [...retentionLinks(handoffSnapshot?.())].sort((a,b)=>a[0]<b[0]?-1:1);
    },
    taskDependents(ids){
      if(!Array.isArray(ids)||ids.some(id=>!hash(id)))fail("invalid task identities");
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
      if(!Array.isArray(ids)||ids.some(id=>!hash(id)))fail("invalid handoff identities");
      refresh();
      const handoffs=byKind.get("handoff"),sequences=index.sequencesOf(ids);
      return ids.filter((_id,i)=>!handoffs.has(sequences[i]));
    },
    list({kind,revision,functionName,goalsHash,taskId,state,offset=0,limit=32}={}){
      if(!rev(offset)||!rev(limit)||revision!==undefined&&!rev(revision)||
        kind!==undefined&&!["task","handoff"].includes(kind)||
        state!==undefined&&(!["pending","integrated","retired"].includes(state)||kind==="task")||
        functionName!==undefined&&typeof functionName!=="string"||
        goalsHash!==undefined&&!hash(goalsHash)||taskId!==undefined&&!hash(taskId))fail("invalid query");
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

// --- Merged from src/native-agent-memory.mjs (GS-CODE-RETIRE-ROOT-MJS-MASS-CLUSTER-R12) ---
// Exact semantic selection projection and its mutable ordinal tail.
// Shared snapshots use this same projection, not a separate query language.
const _r12g1_rev=n=>Number.isSafeInteger(n)&&n>=0;
const _r12g1_fail=message=>{throw new Error("GS agent memory "+message);};
// A single semantic summary contract serves replay and publication.
const _r12g1_hash=value=>typeof value==="string"&&/^[a-f0-9]{64}$/.test(value);
export const nativeTaskId=(revision,baseline,goalsHash)=>hashObject(["gs-code/native-task-v1",revision,baseline,goalsHash]);
export function validateNativeMemorySummary(summary,{revisionHash,taskOf,restored=false,sharedRow=false}={}){
  const {kind,revision,baseline,taskId,functions}=summary??{};
  if(!_r12g1_rev(revision)||!_r12g1_hash(baseline)||!Array.isArray(functions)||
    functions.some(n=>typeof n!=="string")||new Set(functions).size!==functions.length)
    _r12g1_fail("invalid index summary");
  if(kind==="task"){
    if(!_r12g1_hash(summary.goalsHash)||!_r12g1_rev(summary.goalCount)||summary.goalCount<1||
      summary.goalCount<functions.length||!functions.length||taskId!==undefined)_r12g1_fail("invalid task index summary");
    if(restored){
      const derived=nativeTaskId(revision,baseline,summary.goalsHash);
      if((sharedRow||summary.id!==undefined)&&summary.id!==derived)_r12g1_fail("invalid indexed task identity");
      if(!sharedRow)summary.id=derived;
    }
  }else if(kind==="handoff"){
    if(!_r12g1_hash(summary.candidate)||!_r12g1_rev(summary.operationCount)||summary.operationCount<functions.length||
      taskId!==undefined&&!_r12g1_hash(taskId))_r12g1_fail("invalid handoff index summary");
  }else _r12g1_fail("unknown index summary kind");
  if(!_r12g1_hash(summary.id))_r12g1_fail("invalid index identity");
  if(revisionHash&&revisionHash(revision)!==baseline)_r12g1_fail("record baseline differs from program history");
  const task=taskId===undefined?undefined:taskOf?.(taskId);
  if(taskId!==undefined&&(task?.kind!=="task"||task.revision>revision))_r12g1_fail("missing or incompatible referenced task");
  if(kind==="handoff"){
    if(restored&&(sharedRow||summary.goalsHash!==undefined)&&summary.goalsHash!==task?.goalsHash)
      _r12g1_fail("invalid indexed handoff goal identity");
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
    if(!_r12g1_rev(sequence)||sequence<1||sequence<=prefixCount)_r12g1_fail("invalid posting sequence");
    const prior=groups.get(key);
    if(prior===undefined){groups.set(key,sequence);entries++;singletons++;return;}
    if(typeof prior==="number"){
      if(prior>0){
        if(sequence===prior)return;
        if(sequence<prior)_r12g1_fail("posting order changed");
        groups.set(key,sequence<=0xffffffff?allocateSmall(prior,sequence):sparse(new Set([prior,sequence]),prior,sequence));
        singletons--;entries++;return;
      }
      const [cells,at]=smallSlot(prior);
      let size=2;while(size<4&&cells[at+size])size++;
      const last=cells[at+size-1];
      if(sequence===last)return;
      if(sequence<last)_r12g1_fail("posting order changed");
      if(size<4&&sequence<=0xffffffff)cells[at+size]=sequence;
      else{
        const values=new Set(cells.subarray(at,at+size));values.add(sequence);
        groups.set(key,sparse(values,cells[at],sequence));releaseSmall(prior);
      }
      entries++;return;
    }
    if(sequence===prior.last)return;
    if(sequence<prior.last)_r12g1_fail("posting order changed");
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
      if(!reader||typeof reader.get!=="function"||!_r12g1_rev(records))_r12g1_fail("invalid shared postings");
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

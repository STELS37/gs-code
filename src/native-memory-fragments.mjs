// Canonical fragment interning for durable agent memory. The logical task
// and handoff format stays unchanged. Physical references point to a first
// inline occurrence in an earlier immutable record, never to another ref.
import {hashObject} from "./snapshot.mjs";
import {deflateRawSync} from "node:zlib";
import {nativeObjectPageSize} from "./native-journal-object-pages.mjs";
import {createNativeHashTupleIndex} from "./native-program-index.mjs";
import {createNativeMemoryExpressions,memoryExpressionSchema,memorySharedExpressionSchema,isPackedMemoryFragment} from "./native-memory-expressions.mjs";

const schema="gs-code/native-memory-fragments-v1";
const fieldFor=kind=>kind==="task"?"goals":kind==="handoff"?"operations":undefined;
const hash=s=>typeof s==="string"&&/^[a-f0-9]{64}$/.test(s);
const validIndex=n=>Number.isSafeInteger(n)&&n>=0;
const fail=message=>{throw new Error("GS agent memory fragments "+message);};
const bytes=value=>Buffer.byteLength(JSON.stringify(value));
const inline=value=>value!==null&&typeof value==="object"&&!Array.isArray(value);
function unpack(payload){
  if(!Array.isArray(payload))return {record:payload};
  const shared=payload[0]===memorySharedExpressionSchema,pooled=payload[0]===memoryExpressionSchema||shared;
  if(!(pooled?payload.length===4&&Array.isArray(payload[3])&&payload[3].length:
      payload.length===3&&payload[0]===schema)||!inline(payload[1])||!hash(payload[2]))
    fail("invalid referenced record envelope");
  return {record:payload[1],logicalHash:payload[2],...(pooled?{pool:payload[3],shared}:{})};
}
function parts(record){
  const field=fieldFor(record?.kind);
  if(!field||!Array.isArray(record[field]))fail("invalid fragment list");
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
    const size=knownSize??bytes(payload);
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
    if(!entry||entry.revision!==sequence)fail("missing referenced "+(program?"program ":"")+"revision");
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
      if(items.some(item=>!inline(item)))fail("invalid inline fragment");
      return record;
    }
    let used=0;
    const load=n=>cache.load(n,read);
    if(source.pool&&record.kind!=="task"&&!(source.shared&&record.kind==="handoff"))fail("invalid expression pool kind");
    const pool=source.pool?expressions.decodePool(payload,source.pool,sequence,load,unpack,cache,programProofs):undefined;
    const decoded=items.map(item=>{
      if(inline(item))return item;
      if(pool&&isPackedMemoryFragment(item)){used++;return expressions.expandGoal(item,pool,record.kind);}
      if(!Array.isArray(item)||item.length!==2||!validIndex(item[0])||item[0]<1||
        item[0]>=sequence||!validIndex(item[1]))fail("invalid backward fragment reference");
      used++;
      const prior=load(item[0]),original=unpack(prior);
      if(original.record.kind!==record.kind)fail("fragment kind mismatch");
      const value=parts(original.record).items[item[1]];
      if(inline(value))return value;
      // A packed goal owns a local plan, never a whole-goal reference.
      // Its node field references remain one-hop into earlier inline data.
      if(original.pool&&isPackedMemoryFragment(value))
        return expressions.expandGoal(value,expressions.decodePool(prior,original.pool,item[0],load,unpack,cache),record.kind);
      fail("reference must address an inline fragment");
    });
    if(!used)fail("empty reference envelope");
    const logical={...record,[field]:decoded};
    if(hashObject(logical)!==logicalHash)fail("logical record fingerprint mismatch");
    return logical;
  }
  function encode(record,programProofs){
    const {field,items}=parts(record);
    let reused=0;
    const key=item=>{
      if(!inline(item))fail("invalid inline fragment");
      return fingerprint(record.kind,item);
    };
    const found=locations.usesShared&&items.length>=8?locations.getMany(items.map(key)):undefined;
    const refs=items.map((item,i)=>{
      const location=found?found[i]:locations.get(key(item));
      if(!location)return item;
      const ref=location;
      if(bytes(ref)>=bytes(item))return item;
      reused++;return ref;
    });
    const base={...record,[field]:refs},logicalHash=reused?hashObject(record):undefined;
    let best=record,bestBytes=bytes(record);
    if(reused){
      const encoded=[schema,base,logicalHash],size=bytes(encoded);
      if(size<bestBytes){best=encoded;bestBytes=size;}
    }
    if(deduplicateExpressions){
      const pooled=expressions.encode(record,base,logicalHash,programProofs);
      if(pooled&&bytes(pooled)<bestBytes){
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
    if(record.kind!==logical.kind||items.length!==expanded.length)fail("fragment observation mismatch");
    const physicalBytes=bytes(payload);
    records++;logicalBytes+=logicalHash===undefined?physicalBytes:bytes(logical);encodedBytes+=physicalBytes;
    let hasInline=false,hasWholeReference=false;const firstFragments=[];
    for(let slot=0;slot<items.length;slot++){
      if(!inline(items[slot])&&!(source.pool&&isPackedMemoryFragment(items[slot]))){references++;hasWholeReference=true;continue;}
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
    if(items.some(item=>inline(item)||source.pool&&isPackedMemoryFragment(item)))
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
      !snapshot.stats)fail("invalid fragment index snapshot");
    const s=snapshot.stats,keys=["records","referencedRecords","references","inlineOccurrences","uniqueFragments","logicalBytes","encodedBytes"];
    if(keys.some(k=>!validIndex(s[k]))||s.records!==summaries.length||
      s.referencedRecords>s.records||s.uniqueFragments!==(whole?.count??snapshot.locations.length)||
      s.uniqueFragments>s.inlineOccurrences||s.logicalBytes<s.encodedBytes)
      fail("invalid fragment snapshot counters");
    const shape=shared?.summaries?.shape;
    let count=0;
    if(shape){
      if(shape.records!==summaries.length||!validIndex(shape.occurrences))fail("invalid fragment summary shape");
      count=shape.occurrences;
    }else for(const row of summaries)count+=row.goalCount??row.operationCount;
    if(s.inlineOccurrences+s.references!==count)fail("invalid fragment snapshot occurrence count");
    let previousSequence=0,previousSlot=-1;
    const restored=createNativeHashTupleIndex(2);
    if(whole)restored.attachShared(whole);
    else for(const item of snapshot.locations){
      if(!Array.isArray(item)||item.length!==3)fail("invalid fragment location");
      const [key,sequence,slot]=item;
      if(!hash(key)||!validIndex(sequence)||sequence<1||sequence>summaries.length||
        !validIndex(slot)||slot>=(summaries[sequence-1].goalCount??summaries[sequence-1].operationCount)||
        sequence<previousSequence||sequence===previousSequence&&slot<=previousSlot||restored.has(key))
        fail("invalid fragment snapshot location");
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

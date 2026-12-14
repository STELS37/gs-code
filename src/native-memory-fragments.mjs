// Canonical fragment interning for durable agent memory. The logical task
// and handoff format stays unchanged. Physical references point to a first
// inline occurrence in an earlier immutable record, never to another ref.
import {hashObject} from "./snapshot.mjs";

const schema="gs-code/native-memory-fragments-v1";
const fieldFor=kind=>kind==="task"?"goals":kind==="handoff"?"operations":undefined;
const hash=s=>typeof s==="string"&&/^[a-f0-9]{64}$/.test(s);
const validIndex=n=>Number.isSafeInteger(n)&&n>=0;
const fail=message=>{throw new Error("GS agent memory fragments "+message);};
const bytes=value=>Buffer.byteLength(JSON.stringify(value));
const inline=value=>value!==null&&typeof value==="object"&&!Array.isArray(value);
function unpack(payload){
  if(!Array.isArray(payload))return {record:payload};
  if(payload.length!==3||payload[0]!==schema||!inline(payload[1])||!hash(payload[2]))
    fail("invalid referenced record envelope");
  return {record:payload[1],logicalHash:payload[2]};
}
function parts(record){
  const field=fieldFor(record?.kind);
  if(!field||!Array.isArray(record[field]))fail("invalid fragment list");
  return {field,items:record[field]};
}
function fingerprint(kind,fragment){
  return hashObject(["gs-code/native-memory-fragment-v1",kind,fragment]);
}
// Cache only during a replay/read operation. The resident dictionary holds
// locations and fingerprints, never all historical object bodies.
export function createMemoryReplayCache(maxBytes=2*1024*1024){
  const entries=new Map();let used=0,loaded=0,hits=0;
  function remember(sequence,payload,knownSize){
    if(entries.has(sequence))return;
    const size=knownSize??bytes(payload);
    if(size>maxBytes)return;
    while(used+size>maxBytes&&entries.size){
      const first=entries.keys().next().value;used-=entries.get(first).size;entries.delete(first);
    }
    entries.set(sequence,{payload,size});used+=size;
  }
  return {
    remember,
    load(sequence,read){
      const cached=entries.get(sequence);
      if(cached){
        entries.delete(sequence);entries.set(sequence,cached);hits++;return cached.payload;
      }
      const entry=read(sequence);
      if(!entry||entry.revision!==sequence)fail("missing referenced revision");
      loaded++;remember(sequence,entry.payload);return entry.payload;
    },
    stats:()=>({sourceReads:loaded,sourceCacheHits:hits,cacheBytes:used})
  };
}
export function createNativeMemoryFragments(){
  let locations=new Map();
  let records=0,referencedRecords=0,references=0,inlineOccurrences=0,logicalBytes=0,encodedBytes=0;
  function decode(payload,sequence,read,cache=createMemoryReplayCache()){
    const {record,logicalHash}=unpack(payload),{field,items}=parts(record);
    if(logicalHash===undefined){
      if(items.some(item=>!inline(item)))fail("invalid inline fragment");
      return record;
    }
    let used=0;
    const decoded=items.map(item=>{
      if(inline(item))return item;
      if(!Array.isArray(item)||item.length!==2||!validIndex(item[0])||item[0]<1||
        item[0]>=sequence||!validIndex(item[1]))fail("invalid backward fragment reference");
      used++;
      const source=cache.load(item[0],read),{record:original}=unpack(source);
      if(original.kind!==record.kind)fail("fragment kind mismatch");
      const value=parts(original).items[item[1]];
      if(!inline(value))fail("reference must address an inline fragment");
      return value;
    });
    if(!used)fail("empty reference envelope");
    const logical={...record,[field]:decoded};
    if(hashObject(logical)!==logicalHash)fail("logical record fingerprint mismatch");
    return logical;
  }
  function encode(record){
    const {field,items}=parts(record);
    let reused=0;
    const refs=items.map(item=>{
      if(!inline(item))fail("invalid inline fragment");
      const location=locations.get(fingerprint(record.kind,item));
      if(!location)return item;
      const ref=[location.sequence,location.slot];
      if(bytes(ref)>=bytes(item))return item;
      reused++;return ref;
    });
    if(!reused)return record;
    const encoded=[schema,{...record,[field]:refs},hashObject(record)];
    // Unique or very small goals retain the original representation when
    // the explicit reference envelope would cost more bytes.
    return bytes(encoded)<bytes(record)?encoded:record;
  }
  function observe(payload,logical,sequence,cache){
    const {record,logicalHash}=unpack(payload),{items}=parts(record),{items:expanded}=parts(logical);
    if(record.kind!==logical.kind||items.length!==expanded.length)fail("fragment observation mismatch");
    const physicalBytes=bytes(payload);
    records++;logicalBytes+=logicalHash===undefined?physicalBytes:bytes(logical);encodedBytes+=physicalBytes;
    if(logicalHash!==undefined)referencedRecords++;
    let hasInline=false;
    for(let slot=0;slot<items.length;slot++){
      if(!inline(items[slot])){references++;continue;}
      hasInline=true;inlineOccurrences++;
      const key=fingerprint(record.kind,items[slot]);
      if(!locations.has(key))locations.set(key,{sequence,slot});
    }
    if(hasInline)cache?.remember(sequence,payload,physicalBytes);
  }
  function stats(){return {records,referencedRecords,references,inlineOccurrences,uniqueFragments:locations.size,logicalBytes,encodedBytes};}
  function reset(){
    locations.clear();records=referencedRecords=references=inlineOccurrences=logicalBytes=encodedBytes=0;
  }
  function restore(snapshot,summaries){
    if(!snapshot||!Array.isArray(snapshot.locations)||!snapshot.stats)fail("invalid fragment index snapshot");
    const s=snapshot.stats,keys=["records","referencedRecords","references","inlineOccurrences","uniqueFragments","logicalBytes","encodedBytes"];
    if(keys.some(k=>!validIndex(s[k]))||s.records!==summaries.length||
      s.referencedRecords>s.records||s.uniqueFragments!==snapshot.locations.length||
      s.uniqueFragments>s.inlineOccurrences||s.logicalBytes<s.encodedBytes)
      fail("invalid fragment snapshot counters");
    const count=summaries.reduce((n,r)=>n+(r.goalCount??r.operationCount),0);
    if(s.inlineOccurrences+s.references!==count)fail("invalid fragment snapshot occurrence count");
    let previousSequence=0,previousSlot=-1;
    const restored=new Map();
    for(const item of snapshot.locations){
      if(!Array.isArray(item)||item.length!==3)fail("invalid fragment location");
      const [key,sequence,slot]=item;
      if(!hash(key)||!validIndex(sequence)||sequence<1||sequence>summaries.length||
        !validIndex(slot)||slot>=(summaries[sequence-1].goalCount??summaries[sequence-1].operationCount)||
        sequence<previousSequence||sequence===previousSequence&&slot<=previousSlot||restored.has(key))
        fail("invalid fragment snapshot location");
      restored.set(key,{sequence,slot});previousSequence=sequence;previousSlot=slot;
    }
    reset();locations=restored;
    ({records,referencedRecords,references,inlineOccurrences,logicalBytes,encodedBytes}=s);
  }
  return Object.freeze({encode,decode,observe,stats,reset,restore,
    snapshot:()=>({stats:stats(),locations:[...locations].map(([key,location])=>[key,location.sequence,location.slot])}),
    close:reset});
}

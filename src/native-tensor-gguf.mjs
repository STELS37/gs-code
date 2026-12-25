import { openSync, closeSync, readSync } from 'node:fs';
import { hashObject } from './snapshot.mjs';
import { nativeResources, nativeResourceClient } from './native-resources.mjs';
import { nativeTensorGGMLType, createNativeTensorGGMLFileReader, readNativeTensorGGMLColumn } from './native-tensor-packed.mjs';
import { createNativeWorkCoordinator } from './native-work.mjs';

// Read-only GGUF v2/v3 index and bounded tensor access. No dependency on a
// particular inference engine, model registry, or quantization toolchain.
const fail=m=>{throw new Error("GS GGUF: "+m);};
const schema="gs-code/native-gguf-v1";
const sourceCacheOwners=new WeakMap();
const integer=(x,what)=>{
  const n=typeof x==="bigint"?Number(x):x;
  if(!Number.isSafeInteger(n)||n<0)fail("invalid "+what);
  return n;
};
const product=(a,what)=>a.reduce((p,v)=>integer(p*v,what),1);
function readExact(fd,buffer,position){
  let at=0;while(at<buffer.length){const n=readSync(fd,buffer,at,buffer.length-at,position+at);if(!n)fail("unexpected end of file");at+=n;}
  return buffer;
}
function cursor(fd,size){
  const buffer=Buffer.allocUnsafe(Math.min(size,65536));let base=-1,end=-1,p=0;
  function seek(n){if(!Number.isSafeInteger(n)||n<0||n>size)fail("invalid file position");p=n;}
  function take(n){
    const next=p+integer(n,"read length");
    if(!Number.isSafeInteger(next)||next>size)fail("truncated metadata");
    let value;
    if(n>buffer.length)value=readExact(fd,Buffer.allocUnsafe(n),p);
    else{
      if(p<base||next>end){base=p;end=p+Math.min(buffer.length,size-p);readExact(fd,buffer.subarray(0,end-base),p);}
      value=buffer.subarray(p-base,next-base);
    }
    p=next;return value;
  }
  const u32=()=>take(4).readUInt32LE(),u64=()=>integer(take(8).readBigUInt64LE(),"uint64");
  const string=()=>{const n=u64();return take(n).toString("utf8");};
  const skip=n=>seek(p+n);
  return {take,u32,u64,string,skip,get position(){return p;},size};
}
const scalarBytes=Object.freeze({0:1,1:1,2:2,3:2,4:4,5:4,6:4,7:1,10:8,11:8,12:8});
function scalar(c,type){
  const b=c.take(scalarBytes[type]);
  switch(type){
    case 0:return b.readUInt8();
    case 1:return b.readInt8();
    case 2:return b.readUInt16LE();
    case 3:return b.readInt16LE();
    case 4:return b.readUInt32LE();
    case 5:return b.readInt32LE();
    case 6:return b.readFloatLE();
    case 7:{const v=b[0];if(v>1)fail("invalid boolean");return Boolean(v);}
    case 10:case 11:{const v=type===10?b.readBigUInt64LE():b.readBigInt64LE();return v>=BigInt(Number.MIN_SAFE_INTEGER)&&v<=BigInt(Number.MAX_SAFE_INTEGER)?Number(v):v.toString();}
    case 12:return b.readDoubleLE();
    default:fail("unsupported metadata value type "+type);
  }
}
function metadataValue(c,type,includeTokenizer,key){
  if(type===8)return c.string();
  if(type!==9){
    if(!Object.hasOwn(scalarBytes,type))fail("unsupported metadata value type "+type);
    return scalar(c,type);
  }
  const itemType=c.u32(),count=c.u64();
  if(itemType!==8&&!Object.hasOwn(scalarBytes,itemType))fail("unsupported metadata array type "+itemType);
  // Large tokenizer tables are not needed for a tensor inventory. Skip their
  // bytes without retaining them. Small arrays remain available to adapters.
  const retain=count<=256||includeTokenizer&&key.startsWith("tokenizer.");
  if(itemType===8){
    if(count>Math.floor((c.size-c.position)/8))fail("truncated string array");
    if(retain)return Array.from({length:count},()=>c.string());
    for(let i=0;i<count;i++)c.skip(c.u64());
  }else{
    if(retain)return Array.from({length:count},()=>scalar(c,itemType));
    c.skip(product([count,scalarBytes[itemType]],"metadata array bytes"));
  }
  return Object.freeze({arrayType:itemType,count,omitted:true});
}
function readShard(path,includeTokenizer){
  const fd=openSync(path,"r");
  try{
    const reader=createNativeTensorGGMLFileReader(fd),stat={size:reader.size};
    const c=cursor(fd,integer(stat.size,"file size"));
    if(c.take(4).toString("ascii")!=="GGUF")fail("invalid magic");
    const version=c.u32();if(version!==2&&version!==3)fail("unsupported version "+version);
    const tensorCount=c.u64(),metadataCount=c.u64(),metadata=Object.create(null),tensors=[];
    if(metadataCount>Math.floor((stat.size-c.position)/13))fail("invalid metadata count");
    for(let i=0;i<metadataCount;i++){
      const key=c.string(),type=c.u32();
      if(Object.hasOwn(metadata,key))fail("duplicate metadata key "+key);
      metadata[key]=metadataValue(c,type,includeTokenizer,key);
    }
    if(tensorCount>Math.floor((stat.size-c.position)/24))fail("invalid tensor count");
    const names=new Set(),alignment=metadata["general.alignment"]??32;
    if(!Number.isSafeInteger(alignment)||alignment<=0||alignment>2**31||(BigInt(alignment)&BigInt(alignment-1))!==0n)fail("invalid alignment");
    for(let i=0;i<tensorCount;i++){
      const name=c.string(),rank=c.u32();
      if(!name||names.has(name)||rank<1||rank>4)fail("invalid tensor name or rank");
      names.add(name);
      const dimensions=Array.from({length:rank},()=>c.u64());
      if(dimensions.some(d=>!d))fail("zero tensor dimension");
      const type=c.u32(),offset=c.u64(),layout=nativeTensorGGMLType(type);
      if(offset%alignment)fail("misaligned tensor "+name);
      if(layout&&dimensions[0]%layout.elements)fail("invalid quantized row width "+name);
      const elements=product(dimensions,"tensor elements");
      const bytes=layout?product([elements/layout.elements,layout.bytes],"tensor bytes"):null;
      tensors.push({name,dimensions:Object.freeze(dimensions),type,format:layout?.format??"unsupported:"+type,elements,bytes,offset});
    }
    const dataOffset=Math.ceil(c.position/alignment)*alignment;
    if(dataOffset>stat.size)fail("truncated alignment padding");
    const sorted=[...tensors].sort((a,b)=>a.offset-b.offset);
    for(let i=0;i<sorted.length;i++){
      const t=sorted[i],limit=sorted[i+1]?.offset??stat.size-dataOffset;
      if(t.offset>=limit||limit>stat.size-dataOffset||t.bytes!==null&&t.bytes>limit-t.offset)fail("overlapping or truncated tensor "+t.name);
    }
    reader.assertUnchanged();
    return {fd,path,stat,reader,version,alignment,dataOffset,metadata:Object.freeze(metadata),tensors};
  }catch(e){closeSync(fd);throw e;}
}
// Split models are opened as a checked collection. For conventional split
// filenames a first-shard path is enough; the actual metadata is verified.
export function openNativeGGUF(paths,{includeTokenizer=false}={}){
  if(typeof paths==="string"){
    const match=paths.match(/-(\d{5})-of-(\d{5})\.gguf$/i);
    if(match&&Number(match[2])>1){
      const count=Number(match[2]),prefix=paths.slice(0,-match[0].length),suffix=match[2];
      paths=Array.from({length:count},(_,i)=>prefix+"-"+String(i+1).padStart(5,"0")+"-of-"+suffix+".gguf");
    }else paths=[paths];
  }
  if(!Array.isArray(paths)||!paths.length||new Set(paths).size!==paths.length||paths.some(p=>typeof p!=="string"||!p))fail("expected distinct GGUF paths");
  const shards=[],lookup=new Map(),pending=new Set();let closed=false,closing;
  try{
    for(const path of paths)shards.push(readShard(path,includeTokenizer));
    const count=shards[0].metadata["split.count"]??1;
    if(count!==shards.length)fail("incomplete split model");
    const numbers=new Set();
    for(let i=0;i<shards.length;i++){
      const s=shards[i],number=s.metadata["split.no"]??0;
      if((s.metadata["split.count"]??1)!==count||!Number.isSafeInteger(number)||number<0||number>=count||numbers.has(number))fail("inconsistent split metadata");
      numbers.add(number);
    }
    shards.sort((a,b)=>(a.metadata["split.no"]??0)-(b.metadata["split.no"]??0));
    const metadata=shards[0].metadata;
    for(let i=0;i<shards.length;i++){
      const s=shards[i],expected=s.metadata["split.tensors.count"];
      if(s.metadata["general.architecture"]!==undefined&&s.metadata["general.architecture"]!==metadata["general.architecture"]||
        expected!==undefined&&expected!==metadata["split.tensors.count"])fail("inconsistent model metadata across shards");
      for(const t of s.tensors){
        if(lookup.has(t.name))fail("duplicate tensor "+t.name);
        const descriptor=Object.freeze({...t,shard:i,position:s.dataOffset+t.offset});
        lookup.set(t.name,descriptor);
      }
    }
    if(metadata["split.tensors.count"]!==undefined&&metadata["split.tensors.count"]!==lookup.size)fail("split tensor count mismatch");
    function assertUnchanged(){
      if(closed)fail("model is closed");
      for(const s of shards)s.reader.assertUnchanged();
    }
    function tensor(name){
      if(closed)fail("model is closed");
      const t=lookup.get(name);if(!t)fail("unknown tensor "+name);
      if(t.bytes===null)fail("unsupported tensor format "+t.format);
      return t;
    }
    function ioMetrics(){
      const all=shards.map(s=>s.reader.describe());
      return Object.fromEntries(Object.keys(all[0]).map(k=>[k,all.reduce((sum,x)=>sum+x[k],0)]));
    }
    function matrixRange(name,{slice=[],columns}={}){
      const t=tensor(name),[k,n=1,...outer]=t.dimensions;
      if(!Array.isArray(slice)||slice.length!==outer.length||slice.some((x,i)=>!Number.isSafeInteger(x)||x<0||x>=outer[i]))fail("invalid matrix slice for "+name);
      let index=0,stride=1;
      for(let i=0;i<outer.length;i++){index+=slice[i]*stride;stride*=outer[i];}
      const [start,count]=columnRange(n,columns),layout=nativeTensorGGMLType(t.type),rowBytes=k/layout.elements*layout.bytes;
      const offset=(index*n+start)*rowBytes,length=count*rowBytes,end=integer(offset+length,"tensor read end");
      if(offset<0||end>t.bytes)fail("tensor read out of bounds");
      return {reader:shards[t.shard].reader,position:t.position+offset,options:{shape:[k,count],format:t.format}};
    }
    function matrix(name,options){
      const r=matrixRange(name,options);return r.reader.read(r.position,r.options);
    }
    async function matrixAsync(name,options){
      const r=matrixRange(name,options),work=r.reader.readAsync(r.position,r.options);
      pending.add(work);
      try{
        const weight=await work;assertUnchanged();return weight;
      }finally{pending.delete(work);}
    }
    function row(name,column,{slice=[]}={}){
      return readNativeTensorGGMLColumn(matrix(name,{slice,columns:[column,1]}),0);
    }
    const descriptors=Object.freeze([...lookup.values()]);
    const formats=Object.create(null);
    for(const t of descriptors)formats[t.format]=(formats[t.format]??0)+1;
    const fileRevision=hashObject(["gs-code/gguf-file-revision-v1",shards.map(s=>s.reader.fileRevision)]);
    const caches=new Set(),source=Object.freeze({schema,metadata,tensors:descriptors,fileRevision,
      describe(){return {schema,architecture:metadata["general.architecture"]??null,name:metadata["general.name"]??null,
        shards:shards.map(s=>({path:s.path,version:s.version,bytes:s.stat.size,tensors:s.tensors.length})),
        fileBytes:shards.reduce((sum,s)=>sum+s.stat.size,0),tensorCount:descriptors.length,formats,
        supportedTensorCount:descriptors.filter(t=>t.bytes!==null).length,
        metadata:Object.fromEntries(Object.entries(metadata).filter(([k])=>!k.startsWith("tokenizer.")))};},
      matrix,matrixAsync,row,assertUnchanged,ioMetrics,close(){
        if(closed)return closing;
        closed=true;
        const cleanup=[];
        try{for(const cache of caches){const work=cache.close();if(work)cleanup.push(work);}}finally{
          const release=()=>{for(const s of shards)closeSync(s.fd);};
          // Hold descriptor leases until all reads and staging releases
          // settle; do not permit a recycled descriptor to serve a read.
          if(pending.size||cleanup.length)closing=Promise.allSettled([...pending,...cleanup]).then(release);
          else release();
        }
        return closing;
      }});
    sourceCacheOwners.set(source,caches);return source;
  }catch(e){for(const s of shards)closeSync(s.fd);throw e;}
}

function columnRange(n,columns){
  if(columns===undefined)return [0,n];
  if(!Array.isArray(columns)||columns.length!==2||!columns.every(Number.isSafeInteger)||columns[0]<0||columns[1]<=0||columns[0]>n-columns[1])fail("invalid row or slice column range");
  return columns;
}

// Read-through placement is independent of tensor semantics. With repeated
// scans longer than capacity, LRU has zero steady-state reuse. Frequency
// admission retains equally useful residents and admits an incoming range
// only when it can replace enough lower-frequency payload. A bounded,
// periodically aged history learns demand without retaining cold weights.
// Content aliases share a physical payload and are considered as one victim.
export function createNativeGGUFMatrixCache(source,{capacityBytes=64*1024*1024,policy="reuse",metadataCapacity=32768,historyCapacity=65536,resources=nativeResources,prefetchWork}={}){
  if(!Number.isSafeInteger(capacityBytes)||capacityBytes<0||!["reuse","lru"].includes(policy)||
    ![metadataCapacity,historyCapacity].every(n=>Number.isSafeInteger(n)&&n>0))fail("invalid compact cache configuration");
  if(resources!==false&&(!resources||typeof resources.budget!=="function"||typeof resources.register!=="function"))fail("invalid compact cache resource pool");
  source.assertUnchanged();
  const descriptors=new Map(source.tensors.map(t=>[t.name,t])),entries=new Map(),contents=new Map(),
    history=new Map(),buckets=Array.from({length:256},()=>new Set());
  const learned=policy==="reuse";
  let residentBytes=0,peakResidentBytes=0,hits=0,misses=0,evictions=0,bypasses=0,readBytes=0,sharedBytes=0,
    hitBytes=0,admissionRejectedBytes=0,admissionRejections=0,accesses=0,ages=0,
    historyBytes=0,repeatedDemandBytes=0,resourceEvictions=0,resourceReclaimedBytes=0,estimatedAvoidedLoadNs=0,closed=false;
  const limit=()=>Math.min(capacityBytes,resources===false?capacityBytes:resources.budget());
  const client=nativeResourceClient(resources,"tensor-gguf-matrices",reclaim,{retainHistory:true});
  function reclaim(target){
    const before=residentBytes,evicted=evictions;
    if(learned){
      // Release complete payloads, not an arbitrary subset of aliases.
      for(let f=1;f<256&&residentBytes>target;f++)for(const item of buckets[f]){
        for(const key of item.keys)remove(key,true);
        if(residentBytes<=target)break;
      }
    }else while(residentBytes>target&&entries.size)remove(entries.keys().next().value,true);
    resourceEvictions+=evictions-evicted;resourceReclaimedBytes+=before-residentBytes;
    return residentBytes;
  }
  function dropHistory(key){
    const old=history.get(key);if(!old)return;
    historyBytes-=old.bytes;if(old.count>=2)repeatedDemandBytes-=old.bytes;history.delete(key);
  }
  function scoreItem(item,score){
    if(!learned||score===item.score)return;
    buckets[item.score].delete(item);item.score=score;buckets[score].add(item);
  }
  function age(){
    for(const [key,entry] of history){
      if(entry.count<=1)dropHistory(key);
      else{entry.count>>=1;if(entry.count===1)repeatedDemandBytes-=entry.bytes;}
    }
    for(const item of contents.values())scoreItem(item,Math.max(1,item.score>>1));
    ages++;
  }
  function observe(key,item,bytes){
    if(!learned||!capacityBytes)return 1;
    if(++accesses>=historyCapacity){accesses=0;age();}
    const previous=history.get(key),count=Math.min(255,(previous?.count??0)+1),score=Math.min(255,Math.max(count,(item?.score??0)+1));
    dropHistory(key);history.set(key,{count,bytes});historyBytes+=bytes;if(count>=2)repeatedDemandBytes+=bytes;
    if(history.size>historyCapacity)dropHistory(history.keys().next().value);
    return score;
  }
  function remove(key,evict){
    const item=entries.get(key);
    entries.delete(key);item.keys.delete(key);
    if(!item.keys.size){
      buckets[item.score].delete(item);
      contents.delete(item.weight.identity);residentBytes-=item.weight.storageBytes;
    }
    if(evict)evictions++;
  }
  function touch(key,item,score){
    entries.delete(key);entries.set(key,item);scoreItem(item,score);
  }
  function makeRoom(bytes,score,budget){
    if(!learned){
      while((residentBytes+bytes>budget||entries.size>=metadataCapacity)&&entries.size)remove(entries.keys().next().value,true);
      return true;
    }
    if(residentBytes+bytes<=budget&&entries.size<metadataCapacity)return true;
    const victims=[];let freed=0,keys=0;
    for(let f=1;f<score;f++)for(const item of buckets[f]){
      victims.push(item);freed+=item.weight.storageBytes;keys+=item.keys.size;
      if(residentBytes+bytes-freed<=budget&&entries.size-keys<metadataCapacity){
        for(const victim of victims)for(const key of victim.keys)remove(key,true);
        return true;
      }
    }
    // Never partially evict when admission ultimately cannot fit.
    return false;
  }
  let prefetcher;
  function request(name,{slice=[],columns}={}){
    const desc=descriptors.get(name);
    if(!desc||desc.bytes===null)fail("unknown or unsupported matrix "+name);
    const outer=desc.dimensions.slice(2);
    if(!Array.isArray(slice)||slice.length!==outer.length||slice.some((x,i)=>!Number.isSafeInteger(x)||x<0||x>=outer[i]))fail("invalid matrix slice");
    const n=desc.dimensions[1]??1,[start,count]=columnRange(n,columns),
      bytes=desc.bytes/outer.reduce((a,b)=>a*b,1)/n*count;
    return {name,slice:slice.slice(),columns:[start,count],bytes,key:JSON.stringify([name,slice,start,count])};
  }
  function prefetch(requests,options){
    if(closed)fail("compact matrix cache is closed");
    source.assertUnchanged();
    if(!Array.isArray(requests))fail("expected matrix prefetch requests");
    const ranges=requests.map(r=>typeof r==="string"?request(r):request(r.name,r));
    prefetcher??=createNativeMatrixPrefetch(source,{resources,work:prefetchWork,onRead:bytes=>{readBytes+=bytes;}});
    return prefetcher.start(ranges.filter(r=>!entries.has(r.key)),options);
  }
  function get(name,options){
    if(closed)fail("compact matrix cache is closed");
    source.assertUnchanged();
    const {key,bytes,slice,columns}=request(name,options),resident=entries.get(key),score=observe(key,resident,bytes);
    if(resident){
      prefetcher?.discard(key);
      touch(key,resident,score);hits++;hitBytes+=resident.weight.storageBytes;
      estimatedAvoidedLoadNs+=resident.loadNs;client.observe(resident.loadNs);return resident.weight;
    }
    misses++;
    const prefetched=prefetcher?.take(key),started=performance.now(),weight=prefetched??source.matrix(name,{slice,columns}),
      loadNs=prefetched?0:Math.max(0,(performance.now()-started)*1e6),budget=limit();
    if(!prefetched)readBytes+=weight.storageBytes;
    if(weight.storageBytes!==bytes)fail("unexpected compact storage size");
    if(weight.storageBytes>budget){bypasses++;return weight;}
    let item=contents.get(weight.identity);
    // Resolve aliases before considering eviction; equal contents need
    // no additional resident payload, even at full byte capacity.
    if(item){
      sharedBytes+=weight.storageBytes;
      item.loadNs=loadNs;
      scoreItem(item,Math.min(255,Math.max(score,item.score+1)));
      if(entries.size>=metadataCapacity){bypasses++;return item.weight;}
    }else{
      if(!makeRoom(bytes,score,budget)){
        bypasses++;admissionRejections++;admissionRejectedBytes+=bytes;return weight;
      }
      item={weight,keys:new Set(),score,loadNs};contents.set(weight.identity,item);
      if(learned)buckets[score].add(item);
      residentBytes+=weight.storageBytes;peakResidentBytes=Math.max(peakResidentBytes,residentBytes);
    }
    item.keys.add(key);entries.set(key,item);client.update(residentBytes);return item.weight;
  }
  function describe(){return {capacityBytes,policy,residentBytes,peakResidentBytes,entries:entries.size,uniqueMatrices:contents.size,hits,misses,evictions,bypasses,
    readBytes,hitBytes,admissionRejections,admissionRejectedBytes,contentDeduplicatedBytes:sharedBytes,
    historyEntries:history.size,historyBytes,repeatedDemandBytes,metadataCapacity,historyCapacity,ages,sourceIO:source.ioMetrics?.(),
    effectiveCapacityBytes:limit(),sharedResources:resources!==false,resourceEvictions,resourceReclaimedBytes,estimatedAvoidedLoadNs,...(prefetcher?{prefetch:prefetcher.describe()}:{}),
    accounting:"Compact payloads retained by this cache; excludes bounded index metadata, live caller handles, temporary reads and OS page cache. Source IO counters are shared by caches of this source."};}
  function clear(){
    prefetcher?.clear();
    for(const key of entries.keys())remove(key,false);
    history.clear();historyBytes=0;repeatedDemandBytes=0;accesses=0;
    if(!closed)client.update(0);
    return describe();
  }
  const owners=sourceCacheOwners.get(source);let closing;
  const cache=Object.freeze({get,prefetch,describe,clear,close(){
    if(!closed){
      clear();closed=true;client.close();
      const cleanup=prefetcher?.close();
      if(cleanup)closing=cleanup.finally(()=>owners?.delete(cache));else owners?.delete(cache);
    }
    return closing;
  }});
  owners?.add(cache);return cache;
}

// --- Merged from src/native-tensor-gguf.mjs (GS-CODE-RETIRE-ROOT-MJS-MASS-CLUSTER-R11) ---
// One-shot read-ahead of immutable matrix ranges. The source's asynchronous
// reader creates the original private packed handle; no intermediate copy.
// Staging is separate from retention: speculative reads do not count as
// demand, displace the resident set, or acquire an immortal cache identity.
const storageWork=createNativeWorkCoordinator();
const _r11g1_fail=m=>{throw Error("GS matrix prefetch: "+m);};
const capacity=n=>Number.isSafeInteger(n)&&n>=0;
export function createNativeMatrixPrefetch(source,{resources=nativeResources,onRead=()=>{},work=storageWork}={}){
  if(typeof source.matrixAsync!=="function")_r11g1_fail("source has no asynchronous reader");
  const staged=new Map(),batches=new Set(),tasks=new Set();
  let bytes=0,peakBytes=0,closed=false,pinned=false,scheduledReads=0,scheduledBytes=0,
    completedReads=0,completedBytes=0,consumedReads=0,consumedBytes=0,discardedBytes=0,failedReads=0,
    skippedBytes=0,skippedReads=0,pendingDemandReads=0,
    deferredReads=0,deferredBytes=0,cancelledReads=0,cancelledBytes=0,activeReads=0,peakActiveReads=0;
  const client=nativeResourceClient(resources,"tensor-gguf-prefetch",()=>bytes);
  function account(next){
    if(next>0&&!pinned){client.begin();pinned=true;}
    bytes=next;peakBytes=Math.max(peakBytes,bytes);
    if(pinned){
      client.reserve(bytes);
      if(!bytes){pinned=false;client.end();if(closed)client.close();}
    }
  }
  function release(item){
    if(staged.get(item.key)===item)staged.delete(item.key);
    if(item.released)return;
    item.released=true;item.weight=undefined;account(bytes-item.bytes);
  }
  function discard(item){
    item.discard=true;
    if(item.done&&!item.released){
      if(item.weight)discardedBytes+=item.bytes;
      release(item);
    }
  }
  function take(key){
    const item=staged.get(key);
    if(!item)return;
    if(!item.done){pendingDemandReads++;discard(item);return;}
    if(!item.weight||item.discard)return;
    const w=item.weight;consumedReads++;consumedBytes+=item.bytes;release(item);return w;
  }
  function start(requests,{maxBytes=32*1024*1024,maxRequests=32}={}){
    if(closed)_r11g1_fail("closed staging");
    if(!capacity(maxBytes)||!capacity(maxRequests))_r11g1_fail("invalid staging capacity");
    // Only spend currently free shared bytes on speculation. Other active
    // clients can subsequently reserve memory, as with ordinary pinned
    // working sets; in-flight reads cannot be reclaimed mid-write.
    const headroom=resources===false?maxBytes:Math.max(0,resources.budget()-resources.stats().estimatedBytes);
    const allowance=Math.max(0,Math.min(maxBytes-bytes,headroom)),items=[];
    let reserved=0;
    for(const request of requests){
      if(staged.has(request.key))continue;
      if(staged.size>=maxRequests||request.bytes>allowance-reserved){
        skippedReads++;skippedBytes+=request.bytes;continue;
      }
      const item={...request,done:false,released:false,discard:false,weight:undefined,error:undefined};
      items.push(item);staged.set(item.key,item);reserved+=item.bytes;
    }
    account(bytes+reserved);scheduledReads+=items.length;scheduledBytes+=reserved;
    async function read(item){
      // Partial I/O grants can leave requests queued. Do not perform
      // an obsolete speculative read after a demand read or an ordinary
      // batch cancellation. Source shutdown retains its existing
      // outstanding-read error reporting and descriptor lifetime.
      if(item.discard&&!closed){
        item.done=true;cancelledReads++;cancelledBytes+=item.bytes;release(item);return;
      }
      activeReads++;peakActiveReads=Math.max(peakActiveReads,activeReads);
      try{
        const weight=await source.matrixAsync(item.name,{slice:item.slice,columns:item.columns});
        if(weight.storageBytes!==item.bytes)_r11g1_fail("unexpected compact storage size");
        item.weight=weight;completedReads++;completedBytes+=item.bytes;onRead(item.bytes);
      }catch(error){item.error=error;failedReads++;}
      finally{
        activeReads--;item.done=true;
        if(item.discard||item.error){if(item.weight)discardedBytes+=item.bytes;release(item);}
      }
    }
    let signalAdmission;
    const admitted=new Promise(resolve=>{signalAdmission=resolve;});
    async function admit(){
      if(!items.length){signalAdmission();return;}
      // Partial grants bound the actual concurrent asynchronous readers.
      // No wait for a storage slot while holding speculative RAM.
      try{
        const attempt=await work.tryIOGroup(items.length,async granted=>{
          let cursor=0;
          const readers=Array.from({length:Math.min(granted,items.length)},async()=>{
            while(cursor<items.length)await read(items[cursor++]);
          });
          // All granted readers have initiated their first asynchronous
          // operation. A synchronous compute stage can now overlap I/O.
          signalAdmission();
          const results=await Promise.allSettled(readers);
          const failure=results.find(r=>r.status==="rejected");
          if(failure)throw failure.reason;
        },{kind:"matrix-prefetch"});
        if(!attempt.ran){
          // Optional read-ahead can disappear without affecting correctness.
          // The ordinary authenticated demand read remains available.
          for(const item of items){
            item.done=true;deferredReads++;deferredBytes+=item.bytes;
            release(item);
          }
        }
      }catch(error){
        for(const item of items)if(!item.done){
          item.error=error;item.done=true;failedReads++;release(item);
        }
        throw error;
      }finally{signalAdmission();}
    }
    const settled=admit();
    tasks.add(settled);settled.then(()=>tasks.delete(settled),()=>tasks.delete(settled));
    let ended=false;
    const batch=Object.freeze({
      requestedReads:items.length,requestedBytes:reserved,
      admitted:()=>admitted,
      async wait(){await settled;const failed=items.find(i=>i.error);if(failed)throw failed.error;},
      close(){
        if(!ended){ended=true;for(const item of items)discard(item);batches.delete(batch);}
        return settled;
      }
    });
    if(items.length)batches.add(batch);
    return batch;
  }
  function clear(){for(const b of batches)b.close();}
  function close(){
    if(!closed){closed=true;clear();if(!pinned)client.close();}
    if(tasks.size)return Promise.allSettled([...tasks]);
  }
  return Object.freeze({start,take,discard(key){const item=staged.get(key);if(item)discard(item);},clear,close,describe:()=>({stagedBytes:bytes,peakStagedBytes:peakBytes,stagedEntries:staged.size,
    scheduledReads,scheduledBytes,completedReads,completedBytes,consumedReads,consumedBytes,discardedBytes,failedReads,
    skippedReads,skippedBytes,pendingDemandReads,deferredReads,deferredBytes,cancelledReads,cancelledBytes,activeReads,peakActiveReads})});
}

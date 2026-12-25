import path from "node:path";
import { statSync, linkSync, openSync, closeSync, readSync, readFileSync, writeFileSync, fsyncSync, fstatSync, readdirSync, renameSync, unlinkSync } from 'node:fs';
import { hashObject, digest } from './snapshot.mjs';
import { nativeFunctions as directoryGeometry } from '../scripts/legacy-archive/generated/native-state-directory.mjs';
import { createNativeChunkMembership, validNativeWireValue } from './native-sequence-demand.mjs';
import { ensureDirectory, publishFile, publishCanonicalBytes, syncDirectory } from './native-journal.mjs';
import { lazyNativeSequence, lazyNativeTypedStorage, nativeSequenceCommonEdge, nativeSequenceEqualRange, nativeSequenceValues, isNativeSequence, createNativeIntegerPage, nativeSequenceDecimalValues } from './native-persistent-sequence.mjs';
import { nativeRecordFields, nativeChoiceCases, nativeCaseType, nativeSequenceElementType, nativeGenericSequenceType, nativeCollectionStorage, persistentNativeSequenceValue, encodeNativeValue, decodeNativeValue, variant, nativeEqual } from './native-values.mjs';
import { deflateRawSync, inflateRawSync } from 'node:zlib';
import { randomUUID } from 'node:crypto';

// Canonical typed-sequence identity, independent of the interpreter's
// AVL shape, edit history, file locations and checkpoint compression.
// Ordinal and content-anchored leaves share the same immutable radix directory.
// All records use the existing native immutable publication primitive.
export const nativeStateTreeIdentity="gs-code/native-state-tree-v1";
export const nativeStateAnchoredIdentity="gs-code/native-state-tree-v2";
const leafSize=1024,fanout=32,leafSchema="gs-code/native-state-leaf-v1",branchSchema="gs-code/native-state-branch-v1";
const typedLeafSchema="gs-code/native-state-typed-leaf-v1",typedBranchSchema="gs-code/native-state-typed-branch-v1";
const anchorBranchSchema="gs-code/native-state-anchor-branch-v1";
const chunkCount=ref=>ref.chunks??1;
// A scalar string's canonical JSON is exactly JSON.stringify(string).
// Preserve every v2 boundary while avoiding the generic streamed-object
// serializer for the common integer-cell path.
const anchorPolicy=Uint8Array.from({length:leafSize+1},(_,n)=>Number(directoryGeometry.state_anchor_policy(BigInt(n))));
const anchor=(value,count)=>{
  const policy=anchorPolicy[Math.min(count,leafSize)];
  return policy===2||policy===1&&parseInt((typeof value==="string"?digest(JSON.stringify(value)):hashObject(value)).slice(0,4),16)%512===0;
};
const hash=/^[a-f0-9]{64}$/,decimal=/^(0|-?[1-9][0-9]*)$/;
const natural=n=>Number.isSafeInteger(n)&&n>=0;
const fail=m=>{throw new Error("GS state tree: "+m);};
const object=x=>x!==null&&typeof x==="object"&&!Array.isArray(x);
const exact=(x,keys)=>object(x)&&Object.keys(x).length===keys.length&&keys.every(k=>Object.hasOwn(x,k));
const anchored=r=>Object.hasOwn(r,"chunks");
const chunkGeometry=r=>!anchored(r)||natural(r.chunks)&&r.chunks>=2&&r.chunks<=r.length;
const refKeys=(r,keys)=>anchored(r)?[...keys,"chunks"]:keys;
export const validNativeStateBlockRef=r=>object(r)&&exact(r,refKeys(r,["hash","length","first","last","order"]))&&typeof r.hash==="string"&&hash.test(r.hash)&&
  natural(r.length)&&r.length<=4294967295&&chunkGeometry(r)&&["ascending","descending","unordered"].includes(r.order)&&
  (r.length===0?r.first===null&&r.last===null&&r.order==="ascending":
    typeof r.first==="string"&&decimal.test(r.first)&&typeof r.last==="string"&&decimal.test(r.last));
// Integer references retain their historical representation. Typed
// references and content-anchored directories have distinct hash domains.
const refType=ref=>ref.type??"ints";
const refValid=ref=>validNativeStateBlockRef(ref)||object(ref)&&exact(ref,refKeys(ref,["hash","length","type"]))&&
  typeof ref.hash==="string"&&hash.test(ref.hash)&&natural(ref.length)&&ref.length<=4294967295&&chunkGeometry(ref)&&
  ref.type!=="ints"&&nativeSequenceElementType(ref.type)!==undefined;
const sameRef=(a,b)=>a.hash===b.hash&&a.length===b.length&&a.type===b.type&&a.chunks===b.chunks&&a.first===b.first&&a.last===b.last&&a.order===b.order;
export function nativeStateContainsCollection(type){
  if(nativeSequenceElementType(type))return true;
  return (nativeRecordFields(type)??nativeChoiceCases(type)??[]).some(f=>nativeStateContainsCollection(f.type));
}
// This is a recursive directory of typed values, not a second sequence
// format. Products without collections keep their existing compact wire ABI.
export function validNativeStateValueRef(type,ref,{legacyInline=false,layout}={}){
  const element=nativeSequenceElementType(type);
  if(element&&exact(ref,["sequence"]))return refValid(ref.sequence)&&refType(ref.sequence)===type&&
    (layout!=="ordinal"||!anchored(ref.sequence))&&(layout!=="anchored"||anchored(ref.sequence)||ref.sequence.length<=leafSize);
  if(exact(ref,["value"]))return type!=="ints"&&(legacyInline||!nativeStateContainsCollection(type))&&validNativeWireValue(type,ref.value);
  if(element||!nativeStateContainsCollection(type))return false;
  const fields=nativeRecordFields(type);
  if(fields)return exact(ref,["fields"])&&exact(ref.fields,fields.map(f=>f.name))&&
    fields.every(f=>validNativeStateValueRef(f.type,ref.fields[f.name],{layout}));
  if(nativeChoiceCases(type)&&exact(ref,["choice"])&&exact(ref.choice,["tag","value"])){
    const selected=nativeCaseType(type,ref.choice.tag);
    return selected!==undefined&&validNativeStateValueRef(selected,ref.choice.value,{layout});
  }
  return false;
}
function freezeNode(node){
  if(node&&typeof node==="object"&&!Object.isFrozen(node)){
    for(const value of Object.values(node))freezeNode(value);
    Object.freeze(node);
  }
  return node;
}
// Canonical decimal strings have exact sign/length/lexical order.
// Checking a durable leaf's order therefore needs no temporary BigInts.
function compareDecimal(a,b){
  if(a===b)return 0;
  const negative=a[0]==="-",other=b[0]==="-";
  if(negative!==other)return negative?-1:1;
  const magnitude=a.length===b.length?(a<b?-1:1):(a.length<b.length?-1:1);
  return negative?-magnitude:magnitude;
}
function summary(node){
  let first=null,last=null,asc=true,desc=true;
  const cells=node.values??node.children;
  for(const cell of cells){
    const value=typeof cell==="string"?{first:cell,last:cell,length:1,order:"ascending"}:cell;
    if(first===null)first=value.first;
    if(value.length>1){asc&&=value.order==="ascending";desc&&=value.order==="descending";}
    if(last!==null){
      const order=compareDecimal(last,value.first);
      if(order>=0)asc=false;if(order<=0)desc=false;
    }
    last=value.last;
  }
  return {first,last,order:asc?"ascending":desc?"descending":"unordered"};
}
const chunkStride=count=>Number(directoryGeometry.state_chunk_stride(BigInt(count)));
const stride=length=>Number(directoryGeometry.state_ordinal_stride(BigInt(length)));
function validate(ref,node){
  if(!refValid(ref)||!object(node)||hashObject(node)!==ref.hash)fail("node identity mismatch");
  const n=ref.length,type=refType(ref),typed=type!=="ints",element=nativeSequenceElementType(type),
    keys=kind=>typed?["schema","type",kind]:["schema",kind];
  if(typed&&node.type!==type)fail("invalid typed node type");
  if(anchored(ref)){
    const size=chunkStride(ref.chunks);
    if(!exact(node,keys("children"))||node.schema!==anchorBranchSchema||!Array.isArray(node.children)||
      node.children.length!==Math.ceil(ref.chunks/size)||
      node.children.some((r,i)=>!refValid(r)||refType(r)!==type||!r.length||
        chunkCount(r)!==Math.min(size,ref.chunks-i*size)||!anchored(r)&&r.length>leafSize)||
      node.children.reduce((sum,r)=>sum+r.length,0)!==n)fail("invalid anchored directory");
  }else if(n<=leafSize){
    if(!exact(node,keys("values"))||node.schema!==(typed?typedLeafSchema:leafSchema)||!Array.isArray(node.values)||node.values.length!==n||
      node.values.some(v=>typed?!validNativeStateValueRef(element,v):typeof v!=="string"||!decimal.test(v)))fail("invalid canonical leaf");
  }else{
    const size=stride(n);
    if(!exact(node,keys("children"))||node.schema!==(typed?typedBranchSchema:branchSchema)||!Array.isArray(node.children)||
      node.children.length!==Math.ceil(n/size)||
      node.children.some((r,i)=>!refValid(r)||refType(r)!==type||r.length!==Math.min(size,n-i*size)))fail("invalid canonical branch");
  }
  if(!typed){
    const observed=summary(node);
    if(observed.first!==ref.first||observed.last!==ref.last||observed.order!==ref.order)fail("invalid ordered membership evidence");
  }
  return freezeNode(node);
}
export function openNativeStateBlocks(directory,{cacheNodes=128,cacheBytes=2*1024*1024,publisher,onRootReleased}={}){
  if(!natural(cacheNodes)||!natural(cacheBytes))fail("invalid cache geometry");
  const root=path.resolve(directory),cache=new Map();
  let roots=new WeakMap(),restored=new WeakMap(),distinct=new WeakMap(),anchorAudits=new WeakMap(),membershipIndexes=new WeakSet();
  let bytes=0,integerPageBytes=0,closed=false;
  // The descriptor is the lifetime capability, shared by lazy loaders,
  // derived persistent subtrees and identity-based lookup closures.
  // A weak registry observes it without keeping historical data alive.
  const live=onRootReleased?new Map():undefined;
  let rootGeneration=0;
  const finalizer=live?new FinalizationRegistry(({hash,weak})=>{
    if(closed||live.get(hash)!==weak)return;
    live.delete(hash);rootGeneration++;
    onRootReleased();
  }):undefined;
  function rootCapability(ref){
    if(!live)return Object.freeze({...ref});
    const previous=live.get(ref.hash)?.deref();
    if(previous){
      if(!sameRef(previous,ref))fail("inconsistent live root reference");
      return previous;
    }
    const stable=Object.freeze({...ref}),weak=new WeakRef(stable);
    live.set(ref.hash,weak);rootGeneration++;
    finalizer.register(stable,{hash:ref.hash,weak},weak);
    return stable;
  }
  function liveRoots(){
    const refs=[];
    for(const [hash,weak] of live??[]){
      const ref=weak.deref();
      if(ref)refs.push(ref);
      else{live.delete(hash);rootGeneration++;}
    }
    refs.sort((a,b)=>a.hash<b.hash?-1:a.hash>b.hash?1:0);
    return refs;
  }
  // Only a store that has not exposed typed values may discard its entire
  // hosted value graph. Immutable disk node caches have separate ownership.
  function releaseReaderRoots(){
    if(!live)fail("reader ownership is not tracked");
    for(const weak of live.values())finalizer.unregister(weak);
    live.clear();rootGeneration++;
    roots=new WeakMap();restored=new WeakMap();distinct=new WeakMap();
    anchorAudits=new WeakMap();membershipIndexes=new WeakSet();
  }
  const counters={readNodes:0,readBytes:0,decodedCells:0,cacheHits:0,writtenNodes:0,writtenBytes:0,reusedNodes:0,hashedCells:0,reusedChunks:0,reusedDirectories:0,builtDirectories:0,packedReads:0,integerPageBuilds:0,integerPageHits:0,integerConversions:0,wordCopyCalls:0,wordCopiedCells:0,scalarReads:0,distinctProofs:0,distinctProofFallbacks:0,distinctProofCells:0,membershipUpdates:0,membershipLoadedBlocks:0,membershipLoadedCells:0,membershipAffectedKeys:0,membershipRebuiltChunks:0,membershipRetainedChunks:0};
  function assertOpen(){if(closed)fail("store closed");}
  function file(ref){if(!refValid(ref))fail("invalid node reference");return path.join(root,ref.hash+".json");}
  function evict(key){
    const old=cache.get(key);if(!old)return;
    cache.delete(key);bytes-=old.weight;integerPageBytes-=old.integers?.bytes??0;
  }
  function cacheNode(ref,node,weight){
    if(!cacheNodes||weight>cacheBytes)return;
    evict(ref.hash);
    while(cache.size&&(cache.size>=cacheNodes||bytes+weight>cacheBytes))evict(cache.keys().next().value);
    cache.set(ref.hash,{node,ref:Object.freeze({...ref}),weight});bytes+=weight;
  }
  // Decoded words belong to the verified block's existing LRU entry,
  // never an independent unbounded cache or an escaping mutable view.
  function integerPage(ref,node,demand,bulk=false){
    const entry=cache.get(ref.hash);
    if(entry?.integers){counters.integerPageHits++;return entry.integers;}
    if(!bulk){
      if(!entry||entry.integerUncacheable||entry.weight+96+4*ref.length>cacheBytes)return;
      // Sparse reads pay only for the requested cells. Promote a page
      // once accumulated demand covers its length; bulk machine copies
      // can use the packed representation immediately.
      entry.integerDemand=(entry.integerDemand??0)+demand;
      if(entry.integerDemand<ref.length)return;
    }
    const page=createNativeIntegerPage(node.values);
    counters.integerPageBuilds++;counters.integerConversions+=page.length;
    if(entry&&entry.node===node&&entry.weight+page.bytes<=cacheBytes){
      while(cache.size>1&&bytes+page.bytes>cacheBytes){
        const key=cache.keys().next().value;
        if(key===ref.hash)break;
        evict(key);
      }
      if(bytes+page.bytes<=cacheBytes){
        entry.integers=page;entry.weight+=page.bytes;
        bytes+=page.bytes;integerPageBytes+=page.bytes;
        return page;
      }
    }
    if(entry)entry.integerUncacheable=true;
    return page;
  }
  function read(ref){
    assertOpen();const location=file(ref),cached=cache.get(ref.hash);
    if(cached){
      if(!sameRef(cached.ref,ref))fail("inconsistent node reference");
      counters.cacheHits++;cache.delete(ref.hash);cache.set(ref.hash,cached);return cached.node;
    }
    const {raw,readBytes,packed}=readNativeStateBlockFile(location,ref.hash);
    const node=validate(ref,JSON.parse(raw.toString("utf8")));
    counters.readNodes++;counters.readBytes+=readBytes;if(packed)counters.packedReads++;
    if(node.values)counters.decodedCells+=node.values.length;
    cacheNode(ref,node,raw.length*4+(node.values?.length??node.children.length)*32);
    return node;
  }
  function put(length,node){
    assertOpen();
    // The integer leaf's canonical object keys are schema, values;
    // its cells are canonical signed decimal strings. Hash the exact
    // serialized bytes (excluding the final newline) that will be
    // published, rather than walking and encoding the leaf twice.
    const encoded=node.schema===leafSchema?Buffer.from(JSON.stringify({schema:leafSchema,values:node.values})+"\n","utf8"):undefined;
    const ref=Object.freeze({hash:encoded?digest(encoded.subarray(0,-1)):hashObject(node),length,...(node.type?{type:node.type}:summary(node)),
      ...(node.schema===anchorBranchSchema?{chunks:node.children.reduce((n,r)=>n+chunkCount(r),0)}:{})});
    const location=file(ref),existing=cache.get(ref.hash);
    if(existing&&!sameRef(existing.ref,ref))fail("inconsistent node reference");
    // The cache may contain an uncommitted candidate reclaimed while this
    // handle was idle. Only a present durable name can satisfy reuse.
    let present;
    try{present=statSync(location).isFile();}catch(error){if(error.code!=="ENOENT")throw error;}
    if(present){
      read(ref);syncDirectory(root);counters.reusedNodes++;return ref;
    }
    // The directory is content-addressed, so failed competing publications
    // cannot replace a block. A later writer can reuse an identical block.
    ensureDirectory(root);
    const created=encoded?publishCanonicalBytes(root,location,encoded,publisher):publishFile(root,location,node,undefined,publisher);
    if(created){
      const size=statSync(location).size;
      counters.writtenNodes++;counters.writtenBytes+=size;
      cacheNode(ref,freezeNode(node),size*4+(node.values?.length??node.children.length)*32);
    }else{
      read(ref);syncDirectory(root);counters.reusedNodes++;
    }
    return ref;
  }
  function visitRange(ref,start,count,leaf){
    assertOpen();
    if(!natural(start)||!natural(count)||!refValid(ref)||start>ref.length||count>ref.length-start)fail("range exceeds sequence");
    function visit(r,at,n){
      if(!n)return true;
      const node=read(r);
      if(node.values)return leaf(r,node,at,n)!==false;
      const end=at+n;let base=0;
      for(const child of node.children){
        const next=base+child.length;
        if(next>at&&base<end&&!visit(child,Math.max(0,at-base),Math.min(next,end)-Math.max(base,at)))return false;
        if(next>=end)break;
        base=next;
      }
      return true;
    }
    return visit(ref,start,count);
  }
  function range(ref,start,count){
    const values=[],shared=new Map();
    visitRange(ref,start,count,(r,node,at,n)=>{
      const type=refType(r),element=nativeSequenceElementType(type),page=type==="ints"?integerPage(r,node,n):undefined;
      for(let i=at;i<at+n;i++){
        if(type!=="ints")values.push(restoreValue(element,node.values[i],undefined,undefined,shared));
        else if(page)values.push(page.at(i));
        else{values.push(BigInt(node.values[i]));counters.integerConversions++;}
      }
    });
    return values;
  }
  function integerAt(ref,index){
    let value;
    counters.scalarReads++;
    visitRange(ref,index,1,(r,node,at)=>{
      const page=integerPage(r,node,1);
      if(page)value=page.at(at);
      else{value=BigInt(node.values[at]);counters.integerConversions++;}
    });
    return value;
  }
  function copyWords(ref,start,count,target,offset){
    if(refType(ref)!=="ints"||!natural(offset)||offset>target.length-count)fail("invalid word destination");
    counters.wordCopyCalls++;
    let cursor=offset;
    return visitRange(ref,start,count,(r,node,at,n)=>{
      if(!integerPage(r,node,n,true).copy(target,at,n,cursor))return false;
      cursor+=n;counters.wordCopiedCells+=n;return true;
    });
  }
  function locate(ref,key){
    assertOpen();
    const target=BigInt(key),asc=ref.order==="ascending";
    if(!ref.length||ref.order==="unordered")return undefined;
    function search(r,base){
      if(asc?target<BigInt(r.first)||target>BigInt(r.last):target>BigInt(r.first)||target<BigInt(r.last))return undefined;
      const node=read(r),items=node.values??node.children;
      let lo=0,hi=items.length;
      while(lo<hi){
        const mid=Math.floor((lo+hi)/2),end=BigInt(node.values?items[mid]:items[mid].last);
        if(asc?end<target:end>target)lo=mid+1;else hi=mid;
      }
      if(lo===items.length)return undefined;
      return node.values?(items[lo]===key?base+lo:undefined):search(items[lo],base+items.slice(0,lo).reduce((n,r)=>n+r.length,0));
    }
    return search(ref,0);
  }
  // Ordered runs whose closed integer ranges are disjoint constitute
  // an exact uniqueness proof. Explore only unordered branches. A
  // conservative proof budget controls speculative work; failure falls
  // back to the ordinary exact first-occurrence membership algorithm.
  function proveDistinct(ref){
    const segments=[];
    const budget=Math.max(1,Math.ceil(Math.sqrt(Math.ceil(ref.length/leafSize))));
    let leaves=0;
    function add(r,base,from,to,first,last,asc){
      const a=BigInt(first),b=BigInt(last);
      segments.push({ref:r,base,from,to,asc,min:asc?a:b,max:asc?b:a});
    }
    function visit(r,base){
      if(!r.length)return true;
      if(r.order!=="unordered"){
        add(r,base,0,r.length,r.first,r.last,r.order==="ascending");return true;
      }
      if(!anchored(r)&&r.length<=leafSize&&++leaves>budget)return false;
      const node=read(r);
      if(node.children){
        let offset=base;
        for(const child of node.children){
          if(!visit(child,offset))return false;
          offset+=child.length;
        }
      }else{
        const values=node.values;
        counters.distinctProofCells+=values.length;
        for(let lo=0;lo<values.length;){
          let hi=lo+1,asc=true;
          if(hi<values.length&&values[hi]!==values[lo]){
            asc=BigInt(values[hi])>BigInt(values[lo]);
            while(hi<values.length&&(asc?BigInt(values[hi])>BigInt(values[hi-1]):BigInt(values[hi])<BigInt(values[hi-1])))hi++;
          }
          add(r,base,lo,hi,values[lo],values[hi-1],asc);lo=hi;
        }
      }
      return true;
    }
    if(!visit(ref,0))return;
    segments.sort((a,b)=>a.min<b.min?-1:a.min>b.min?1:0);
    for(let i=1;i<segments.length;i++)if(segments[i-1].max>=segments[i].min)return;
    return key=>{
      const target=BigInt(key);
      let lo=0,hi=segments.length;
      while(lo<hi){const mid=Math.floor((lo+hi)/2);if(segments[mid].max<target)lo=mid+1;else hi=mid;}
      const segment=segments[lo];
      if(!segment||target<segment.min)return undefined;
      const {ref:r,base,from,to,asc}=segment;
      if(r.order!=="unordered"){const ordinal=locate(r,key);return ordinal===undefined?undefined:base+ordinal;}
      const values=read(r).values;lo=from;hi=to;
      while(lo<hi){
        const mid=Math.floor((lo+hi)/2),v=BigInt(values[mid]);
        if(asc?v<target:v>target)lo=mid+1;else hi=mid;
      }
      return lo<to&&values[lo]===key?base+lo:undefined;
    };
  }
  function keyLocator(value){
    assertOpen();
    const ref=roots.get(value);
    if(!ref||refType(ref)!=="ints")return;
    if(ref.order==="ascending"||ref.order==="descending")return key=>locate(ref,key);
    if(ref.length<=leafSize)return;
    if(!distinct.has(value)){
      const locator=proveDistinct(ref);
      if(locator)counters.distinctProofs++;else counters.distinctProofFallbacks++;
      // Even a locator retained after its value wrapper dies owns the
      // root on which its segment references depend.
      distinct.set(value,locator?(key=>ref.length?locator(key):undefined):null);
    }
    return distinct.get(value)??undefined;
  }
  // General unordered membership reuses the exact immutable leaf bodies.
  // The first query establishes the index; later edits revise its chunks.
  function indexedMembership(value,previous){
    assertOpen();
    const root=roots.get(value);
    if(!root||refType(root)!=="ints")return;
    const leaves=[];
    function visit(ref){
      if(!anchored(ref)&&ref.length<=leafSize){if(ref.length)leaves.push(ref);return;}
      for(const child of read(ref).children)visit(child);
    }
    visit(root);
    const index=membershipIndexes.has(previous)?previous:createNativeChunkMembership();
    const result=index.replace(leaves,ref=>read(ref).values);
    membershipIndexes.add(index);counters.membershipUpdates++;
    for(const [field,key] of [["LoadedBlocks","loadedBlocks"],["LoadedCells","loadedCells"],["AffectedKeys","affectedKeys"],
      ["RebuiltChunks","rebuiltChunks"],["RetainedChunks","retainedChunks"]])counters["membership"+field]+=result[key];
    return index;
  }
  function open(ref){
    if(!refValid(ref))fail("invalid sequence reference");
    const stable=rootCapability(ref),load=(start,count)=>range(stable,start,count),type=refType(ref),
      value=type==="ints"?lazyNativeSequence(ref.length,load,{
        at:index=>integerAt(stable,index),copy:(start,count,target,offset)=>copyWords(stable,start,count,target,offset)
      }):persistentNativeSequenceValue(type,lazyNativeTypedStorage(ref.length,load));
    roots.set(value,stable);return value;
  }
  // The old canonical directory has exact ordinal ranges. Reuse a node
  // without decoding descendants whenever the entire interval is retained.
  function at(ref,start,length){
    if(!ref||start+length>ref.length)return;
    if(!start&&ref.length===length)return ref;
    if(ref.length<=leafSize)return;
    const size=stride(ref.length),i=Math.floor(start/size);
    if(start+length>(i+1)*size)return;
    return at(read(ref).children[i],start-i*size,length);
  }
  function restoreValue(type,ref,prior,priorRef,shared){
    assertOpen();
    if(!validNativeStateValueRef(type,ref))fail("invalid typed value reference");
    if(priorRef&&prior!==undefined&&hashObject(ref)===hashObject(priorRef))return prior;
    const cached=restored.get(ref);if(cached?.type===type)return cached.value;
    let value;
    if(ref.sequence){
      const key=ref.sequence.hash;
      value=shared?.get(key);
      if(value===undefined){value=open(ref.sequence);shared?.set(key,value);}
    }else if(Object.hasOwn(ref,"value"))value=decodeNativeValue(type,ref.value);
    else if(ref.fields)value=Object.freeze(Object.fromEntries(nativeRecordFields(type).map(f=>[f.name,
      restoreValue(f.type,ref.fields[f.name],prior?.[f.name],priorRef?.fields?.[f.name],shared)])));
    else{
      const tag=ref.choice.tag,same=prior?.tag===tag&&priorRef?.choice?.tag===tag;
      value=variant(type,tag,restoreValue(nativeCaseType(type,tag),ref.choice.value,same?prior.value:undefined,same?priorRef.choice.value:undefined,shared));
    }
    // The descriptor belongs to a bounded page or committed directory.
    // Weak ownership prevents a decoded old page from extending its life.
    restored.set(ref,{type,value});return value;
  }
  function persistValue(type,value,prior,priorRef,layout="ordinal"){
    if(priorRef&&value===prior)return priorRef;
    if(nativeSequenceElementType(type))return {sequence:persist(value,prior,priorRef?.sequence,layout)};
    if(!nativeStateContainsCollection(type))return {value:encodeNativeValue(value)};
    const fields=nativeRecordFields(type);
    if(fields)return {fields:Object.fromEntries(fields.map(f=>[f.name,persistValue(f.type,value[f.name],prior?.[f.name],priorRef?.fields?.[f.name],layout)]))};
    const tag=value.tag,same=prior?.tag===tag&&priorRef?.choice?.tag===tag;
    return {choice:{tag,value:persistValue(nativeCaseType(type,tag),value.value,same?prior.value:undefined,same?priorRef.choice.value:undefined,layout)}};
  }
  // Canonical anchor leaves depend on cell content, not its ordinal.
  // The same old leaf is reusable at a shifted position once both
  // partitions reach the same content boundary. The directory groups
  // leaves by count, so changing chunk count rewrites only metadata.
  function persistAnchored(type,storage,old,priorRef,prefix,suffix){
    const typed=type!=="ints",element=nativeSequenceElementType(type),equal=typed?nativeEqual:undefined,
      spans=[],shift=storage.length-(old?.length??0),tail=storage.length-suffix;
    let position=0,totalChunks=0,lastDescriptorLeaf,terminalBoundary;
    function oldAt(at){
      if(!old)return undefined;
      if(at<prefix)return at;
      if(at>=tail)return at-shift;
      return shift===0?at:undefined;
    }
    // Navigate by exact element lengths, without enumerating unrelated
    // leaves. A reusable directory is a whole canonical run of chunks.
    function childAt(ref,base,at){
      if(!anchored(ref))return;
      for(const child of read(ref).children){
        if(at<base+child.length)return {ref:child,start:base};
        base+=child.length;
      }
    }
    function finalBoundary(){
      if(terminalBoundary!==undefined)return terminalBoundary;
      let ref=priorRef;
      while(anchored(ref))ref=read(ref).children.at(-1);
      terminalBoundary=ref.length===leafSize||
        anchor(read(ref).values.at(-1),ref.length);
      return terminalBoundary;
    }
    function reusableAt(at){
      if(!priorRef||at===undefined||at<0||at>=priorRef.length)return;
      let entry={ref:priorRef,start:0};
      while(entry){
        const {ref,start}=entry,end=position+ref.length;
        if(at===start&&end<=storage.length){
          const unchanged=end<=prefix||position>=tail||
            shift===0&&nativeSequenceEqualRange(old,storage,at,at+ref.length,equal,position);
          const terminal=start+ref.length===priorRef.length;
          if(unchanged&&(!terminal||end===storage.length||finalBoundary()))return ref;
        }
        entry=childAt(ref,start,at);
      }
    }
    function descriptor(at){
      const priorAt=oldAt(at);
      if(priorAt===undefined||priorAt<0||priorAt>=old.length||!typed)return;
      if(!lastDescriptorLeaf||priorAt<lastDescriptorLeaf.start||priorAt>=lastDescriptorLeaf.start+lastDescriptorLeaf.ref.length){
        let entry={ref:priorRef,start:0};
        while(anchored(entry.ref))entry=childAt(entry.ref,entry.start,priorAt);
        lastDescriptorLeaf=entry;
      }
      return read(lastDescriptorLeaf.ref).values[priorAt-lastDescriptorLeaf.start];
    }
    function append(ref,reused=false){
      const count=chunkCount(ref);
      spans.push({ref,start:totalChunks,end:totalChunks+count});totalChunks+=count;
      if(reused){counters.reusedNodes++;counters.reusedChunks+=count;}
    }
    function putLeaf(values){
      counters.hashedCells+=values.length;
      return put(values.length,typed?{schema:typedLeafSchema,type,values}:{schema:leafSchema,values});
    }
    while(position<storage.length){
      const retained=reusableAt(oldAt(position));
      if(retained){append(retained,true);position+=retained.length;continue;}
      const values=[];
      const end=Math.min(storage.length,position+leafSize);
      for(const value of typed?nativeSequenceValues(storage,position,end):nativeSequenceDecimalValues(storage,position,end)){
        const previous=descriptor(position+values.length);
        const cell=typed?persistValue(element,value,previous===undefined?undefined:restoreValue(element,previous),previous,"anchored"):value;
        values.push(cell);
        if(anchor(cell,values.length))break;
      }
      append(putLeaf(values));position+=values.length;
    }
    if(!spans.length)return putLeaf([]);
    // Group by chunk ordinals exactly as the v2 format specifies. An
    // unchanged subtree can be adopted directly if its canonical chunk
    // interval aligns; only crossed or regrouped directories are rebuilt.
    function chunkSubtree(ref,offset,count){
      while(ref){
        if(offset===0&&count===chunkCount(ref))return ref;
        if(!anchored(ref))return;
        const stride=chunkStride(ref.chunks),i=Math.floor(offset/stride);
        const child=read(ref).children[i],local=offset-i*stride;
        if(!child||local+count>chunkCount(child))return;
        ref=child;offset=local;
      }
    }
    let spanIndex=0;
    function directory(start,count){
      while(start>=spans[spanIndex].end)spanIndex++;
      const span=spans[spanIndex];
      if(start+count<=span.end){
        const existing=chunkSubtree(span.ref,start-span.start,count);
        if(existing){if(anchored(existing))counters.reusedDirectories++;return existing;}
      }
      if(count===1)fail("invalid anchored chunk interval");
      const size=chunkStride(count),children=[];
      for(let at=0;at<count;at+=size)children.push(directory(start+at,Math.min(size,count-at)));
      const length=children.reduce((n,r)=>n+r.length,0);
      counters.builtDirectories++;
      return put(length,typed?{schema:anchorBranchSchema,type,children}:{schema:anchorBranchSchema,children});
    }
    return directory(0,totalChunks);
  }
  function persist(value,prior,priorRef,layout="ordinal"){
    assertOpen();
    const type=nativeGenericSequenceType(value)??"ints",typed=type!=="ints",
      element=nativeSequenceElementType(type),storage=nativeCollectionStorage(value),
      old=prior===undefined?undefined:nativeCollectionStorage(prior),equal=typed?nativeEqual:undefined;
    if(!element||!typed&&!isNativeSequence(value))fail("expected admitted sequence");
    const known=roots.get(value);
    if(known){counters.reusedNodes++;return known;}
    let prefix=0,suffix=0;
    if(old&&priorRef){
      if(!refValid(priorRef)||refType(priorRef)!==type||priorRef.length!==old.length)fail("invalid prior sequence reference");
      prefix=nativeSequenceCommonEdge(old,storage,false,Math.min(old.length,storage.length),equal);
      if(prefix===storage.length&&prefix===old.length)return priorRef;
      suffix=nativeSequenceCommonEdge(old,storage,true,Math.min(storage.length,old.length)-prefix,equal);
    }else priorRef=undefined;
    if(layout==="anchored"){
      // Old ordinal directories are never mistaken for anchor leaves.
      if(priorRef&&!anchored(priorRef)&&priorRef.length>leafSize){priorRef=undefined;prefix=suffix=0;}
      return persistAnchored(type,storage,priorRef?old:undefined,priorRef,prefix,suffix);
    }
    function save(start,length){
      let retained;
      if(priorRef){
        const shifted=suffix&&start>=storage.length-suffix,
          oldStart=shifted?start-(storage.length-old.length):start;
        if(oldStart>=0&&oldStart+length<=priorRef.length){
          retained=at(priorRef,oldStart,length);
          if(retained&&(start+length<=prefix||shifted||
            nativeSequenceEqualRange(old,storage,oldStart,oldStart+length,equal,start))){
            counters.reusedNodes++;return retained;
          }
        }
      }
      if(length<=leafSize){
        counters.hashedCells+=length;
        if(!typed)return put(length,{schema:leafSchema,values:Array.from(nativeSequenceDecimalValues(storage,start,start+length))});
        const oldCells=retained?read(retained).values:undefined;
        return put(length,{schema:typedLeafSchema,type,values:Array.from(nativeSequenceValues(storage,start,start+length),(v,i)=>{
          const descriptor=oldCells?.[i],previous=descriptor===undefined?undefined:restoreValue(element,descriptor);
          return persistValue(element,v,previous,descriptor);
        })});
      }
      const size=stride(length),children=[];
      for(let offset=0;offset<length;offset+=size)children.push(save(start+offset,Math.min(size,length-offset)));
      return put(length,typed?{schema:typedBranchSchema,type,children}:{schema:branchSchema,children});
    }
    return save(0,storage.length);
  }
  function remember(value,ref){
    const type=nativeGenericSequenceType(value)??"ints";
    if(!Object.isFrozen(value)||!refValid(ref)||refType(ref)!==type||
      nativeCollectionStorage(value).length!==ref.length)fail("invalid committed sequence");
    roots.set(value,rootCapability(ref));
  }
  function rememberValue(type,value,ref){
    if(ref.sequence)remember(value,ref.sequence);
    else if(ref.fields)for(const f of nativeRecordFields(type))rememberValue(f.type,value[f.name],ref.fields[f.name]);
    else if(ref.choice)rememberValue(nativeCaseType(type,ref.choice.tag),value.value,ref.choice.value);
  }
  function trace(ref,seen,load=read){
    if(!refValid(ref))fail("invalid reachable sequence reference");
    const prior=seen.get(ref.hash);
    if(prior){if(!sameRef(prior,ref))fail("inconsistent reachable reference");return;}
    const node=load(ref);
    seen.set(ref.hash,ref);
    for(const child of node.children??[])trace(child,seen,load);
    if(ref.type&&node.values)for(const value of node.values)traceValue(nativeSequenceElementType(ref.type),value,seen,undefined,load);
  }
  // A directory's anchor certificate composes from its children.
  // Every nonterminal child must end at a real content boundary; only
  // the last child may be short. Memoize the final-boundary evidence by
  // verified content identity, not by its position in a historical root.
  // This makes tracing a history DAG proportional to distinct blocks
  // and edges, rather than repeatedly enumerating every root's leaves.
  function traceAnchored(ref,seen,verified,load=read){
    if(!refValid(ref)||!anchored(ref)&&ref.length>leafSize)fail("ordinal root in anchored state");
    const prior=seen.get(ref.hash);
    if(prior&&!sameRef(prior,ref))fail("inconsistent reachable reference");
    if(verified.has(ref.hash))return verified.get(ref.hash);
    const node=load(ref);seen.set(ref.hash,ref);
    let boundary=false;
    if(node.children){
      for(let i=0;i<node.children.length;i++){
        boundary=traceAnchored(node.children[i],seen,verified,load);
        if(!boundary&&i+1<node.children.length)fail("noncanonical anchored boundary");
      }
    }else{
      for(let i=0;i<node.values.length;i++){
        boundary=anchor(node.values[i],i+1);
        if(boundary&&i+1<node.values.length)fail("noncanonical anchored boundary");
      }
      if(ref.type)for(const value of node.values)traceValue(nativeSequenceElementType(ref.type),value,seen,"anchored",load);
    }
    verified.set(ref.hash,boundary);
    return boundary;
  }
  function traceValue(type,ref,seen,layout,load=read){
    if(!validNativeStateValueRef(type,ref,{legacyInline:true}))fail("invalid reachable typed value");
    if(ref.sequence){
      if(layout==="anchored"){
        let verified=anchorAudits.get(seen);
        if(!verified){verified=new Map();anchorAudits.set(seen,verified);}
        traceAnchored(ref.sequence,seen,verified,load);
      }else trace(ref.sequence,seen,load);
    }else if(ref.fields)for(const f of nativeRecordFields(type))traceValue(f.type,ref.fields[f.name],seen,layout,load);
    else if(ref.choice)traceValue(nativeCaseType(type,ref.choice.tag),ref.choice.value,seen,layout,load);
  }
  // Each destination owns its durable names independently. The actual
  // immutable inode can be shared across generations (including packs).
  // A later pack replacement or unlink in either directory cannot remove
  // the other generation's names.
  function importValues(sourceDirectory,entries,layout){
    let linked=0,copied=0,reused=0,additionalSourceChecks=0,initialized=false;
    const seen=new Map(),startNodes=counters.readNodes,startCells=counters.decodedCells;
    function load(ref){
      if(!initialized){ensureDirectory(root);initialized=true;}
      const source=path.join(sourceDirectory,ref.hash+".json"),destination=file(ref);
      const verifySource=()=>{
        const {raw}=readNativeStateBlockFile(source,ref.hash);
        additionalSourceChecks++;
        return validate(ref,JSON.parse(raw.toString("utf8")));
      };
      try{linkSync(source,destination);linked++;}
      catch(error){
        if(error.code==="EEXIST"){
          const a=statSync(source,{bigint:true}),b=statSync(destination,{bigint:true});
          // A different inode requires both validations. The same inode
          // is observed once, through its new durable name.
          if(a.dev!==b.dev||a.ino!==b.ino)verifySource();
          reused++;
        }else if(error.code==="EXDEV"){
          const node=verifySource();
          if(publishFile(root,destination,node,undefined,publisher))copied++;else reused++;
        }else throw error;
      }
      // No old cache entry can certify a newly imported physical name.
      evict(ref.hash);
      return read(ref);
    }
    // Link and verify each reachable node once through the destination.
    // The ordinary trace still checks descriptor consistency and exact
    // anchored boundaries, including recursively stored collections.
    // The caller holds the source intent until all names are durable.
    for(const {type,ref} of entries)traceValue(type,ref,seen,layout,load);
    if(initialized)syncDirectory(root);
    return {metrics:{linked,copied,reused},validation:{
      verifiedBlocks:counters.readNodes-startNodes,decodedCells:counters.decodedCells-startCells,additionalSourceChecks}};
  }
  return Object.freeze({open,persist,remember,trace,restoreValue,persistValue,rememberValue,traceValue,importValues,range,orderOf:value=>roots.get(value)?.order,
    keyLocator,indexedMembership,auditSequence(ref){read(ref);return range(ref,0,ref.length);},metrics:()=>({...counters,cachedNodes:cache.size,cacheBytes:bytes,integerPageBytes}),
    liveRoots,releaseReaderRoots,rootGeneration:()=>rootGeneration,
    close(){closed=true;cache.clear();live?.clear();bytes=integerPageBytes=0;}});
}

// --- Merged from src/native-state-blocks.mjs (GS-CODE-RETIRE-ROOT-MJS-MASS-CLUSTER-R13) ---
// Physical packs keep the existing content-hash filenames. Each logical
// name is an ordinary hard link to a verified seekable inode. No mutable
// directory index and no extra full copy are necessary.
const magic=Buffer.from("GSSTPK01"),headerSize=16,rowSize=56,groupSize=64;
const namePattern=/^([a-f0-9]{64})\.json$/;
const _r13g1_natural=n=>Number.isSafeInteger(n)&&n>=0;
const missing=e=>e?.code==="ENOENT";
const _r13g1_fail=m=>{throw new Error("GS state pack: "+m);};
const inode=s=>s.dev+":"+s.ino;
function readExact(fd,size,offset){
  if(!_r13g1_natural(size)||!_r13g1_natural(offset)||offset>fstatSync(fd).size-size)_r13g1_fail("invalid frame bounds");
  const b=Buffer.allocUnsafe(size);
  for(let n=0;n<size;){
    const read=readSync(fd,b,n,size-n,offset+n);
    if(!read)_r13g1_fail("truncated frame");
    n+=read;
  }
  return b;
}
function integer(b,offset){
  const n=b.readBigUInt64LE(offset);
  if(n>BigInt(Number.MAX_SAFE_INTEGER))_r13g1_fail("invalid frame integer");
  return Number(n);
}
function isPack(fd){
  const prefix=Buffer.alloc(magic.length);
  return readSync(fd,prefix,0,prefix.length,0)===prefix.length&&prefix.equals(magic);
}
function directory(fd){
  const h=readExact(fd,headerSize,0),count=h.readUInt32LE(8);
  if(!h.subarray(0,8).equals(magic)||!count||count>groupSize||h.readUInt32LE(12)!==0)_r13g1_fail("invalid header");
  const index=readExact(fd,count*rowSize,headerSize),size=fstatSync(fd).size;
  let offset=headerSize+index.length,previous;
  const frames=[];
  for(let i=0;i<count;i++){
    const row=i*rowSize,key=index.toString("hex",row,row+32),at=integer(index,row+32),
      stored=integer(index,row+40),raw=integer(index,row+48);
    if((previous!==undefined&&key<=previous)||at!==offset||!stored||!raw||at>size-stored)_r13g1_fail("invalid frame directory");
    frames.push({key,offset,stored,raw});offset+=stored;previous=key;
  }
  if(offset!==size)_r13g1_fail("trailing bytes");
  return frames;
}
function decode(fd,frame,encoded=readExact(fd,frame.stored,frame.offset)){
  let raw;
  try{raw=inflateRawSync(encoded,{maxOutputLength:frame.raw});}
  catch(error){throw new Error("GS state pack: decompression failed",{cause:error});}
  if(raw.length!==frame.raw)_r13g1_fail("decoded length mismatch");
  return raw;
}
function findFrame(frames,key){
  let lo=0,hi=frames.length;
  while(lo<hi){
    const i=Math.floor((lo+hi)/2);
    if(frames[i].key<key)lo=i+1;else hi=i;
  }
  if(frames[lo]?.key!==key)_r13g1_fail("missing addressed frame");
  return frames[lo];
}
export function readNativeStateBlockFile(file,key){
  const fd=openSync(file,"r");
  try{
    if(!isPack(fd)){
      const raw=readFileSync(fd);
      return {raw,readBytes:raw.length,packed:false};
    }
    const frames=directory(fd),frame=findFrame(frames,key);
    return {raw:decode(fd,frame),readBytes:headerSize+frames.length*rowSize+frame.stored,packed:true};
  }finally{closeSync(fd);}
}
function blockNames(root){
  try{return readdirSync(root).filter(n=>namePattern.test(n)).sort();}
  catch(error){if(missing(error))return [];throw error;}
}
export function nativeStateBlockStorage(root){
  const names=blockNames(root),seen=new Set();
  let storedBytes=0,allocatedBytes=0,entries=0;
  for(const name of names){
    let s;
    try{s=statSync(path.join(root,name),{bigint:true});}
    catch(error){if(missing(error))continue;throw error;}
    entries++;
    const id=inode(s);
    if(seen.has(id))continue;
    seen.add(id);storedBytes+=Number(s.size);allocatedBytes+=Number(s.blocks)*512;
  }
  return {entries,physicalFiles:seen.size,storedBytes,allocatedBytes};
}
function remove(file){try{unlinkSync(file);}catch(error){if(!missing(error))throw error;}}
function verify(raw,key){
  const node=JSON.parse(raw.toString("utf8"));
  if(hashObject(node)!==key)_r13g1_fail("block fingerprint mismatch");
}
function replace(anchor,file,root){
  const temporary=path.join(root,".stage-state-link-"+randomUUID());
  try{linkSync(anchor,temporary);renameSync(temporary,file);}
  finally{remove(temporary);}
}
// Inventory physical ownership, not merely the frame directory. A pack
// may contain dead frames or frames whose names already moved to another
// verified inode during a previous interrupted compaction.
function physicalGroups(root,names){
  const groups=new Map();
  for(const name of names){
    const fd=openSync(path.join(root,name),"r");
    try{
      const stat=fstatSync(fd,{bigint:true}),id=inode(stat);
      let group=groups.get(id);
      if(!group){
        group={names:[],frames:isPack(fd)?directory(fd):undefined,stat};
        groups.set(id,group);
      }
      if(group.frames)findFrame(group.frames,name.slice(0,-5));
      group.names.push(name);
    }finally{closeSync(fd);}
  }
  return [...groups.values()];
}
function packGroup(root,groups){
  const names=groups.flatMap(g=>g.names).sort();
  if(!names.length||names.length>groupSize)_r13g1_fail("invalid packing cohort");
  const header=Buffer.alloc(headerSize+names.length*rowSize);
  magic.copy(header);header.writeUInt32LE(names.length,8);
  let offset=header.length;
  const chunks=[header],before={storedBytes:0,allocatedBytes:0};
  const result={packedBlocks:0,repackedBlocks:0,reclaimedFrames:0,reclaimedFrameBytes:0};
  const sources=new Map();
  for(const group of groups){
    before.storedBytes+=Number(group.stat.size);
    before.allocatedBytes+=Number(group.stat.blocks)*512;
    for(const name of group.names)sources.set(name,group);
    if(group.frames){
      result.repackedBlocks+=group.names.length;
      const owned=new Set(group.names.map(n=>n.slice(0,-5)));
      for(const frame of group.frames)if(!owned.has(frame.key)){
        result.reclaimedFrames++;result.reclaimedFrameBytes+=frame.stored;
      }
    }else result.packedBlocks+=group.names.length;
  }
  for(let i=0;i<names.length;i++){
    const name=names[i],key=name.slice(0,-5),source=sources.get(name),fd=openSync(path.join(root,name),"r");
    let raw,encoded;
    try{
      if(inode(fstatSync(fd,{bigint:true}))!==inode(source.stat))_r13g1_fail("packing source changed");
      if(source.frames){
        const frame=findFrame(source.frames,key);
        encoded=readExact(fd,frame.stored,frame.offset);
        raw=decode(fd,frame,encoded);
      }else{
        raw=readFileSync(fd);
        encoded=deflateRawSync(raw);
      }
      verify(raw,key);
    }finally{closeSync(fd);}
    const row=headerSize+i*rowSize;
    Buffer.from(key,"hex").copy(header,row);
    header.writeBigUInt64LE(BigInt(offset),row+32);
    header.writeBigUInt64LE(BigInt(encoded.length),row+40);
    header.writeBigUInt64LE(BigInt(raw.length),row+48);
    chunks.push(encoded);offset+=encoded.length;
  }
  const staged=path.join(root,".stage-state-pack-"+randomUUID());
  let fd;
  try{
    fd=openSync(staged,"wx",0o600);
    for(const chunk of chunks)writeFileSync(fd,chunk);
    fsyncSync(fd);closeSync(fd);fd=undefined;
    // Check each independently decoded frame before replacing a name.
    fd=openSync(staged,"r");
    for(const frame of directory(fd))verify(decode(fd,frame),frame.key);
    closeSync(fd);fd=undefined;
    const s=statSync(staged);
    if(s.blocks*512>before.allocatedBytes||
      s.blocks*512===before.allocatedBytes&&s.size>=before.storedBytes)return undefined;
    // Keep each source inode's full surviving ownership in one cohort.
    // A successful replacement therefore releases the old inode, not
    // just some of its links. Crash states remain independently readable.
    for(const name of names)replace(staged,path.join(root,name),root);
    syncDirectory(root);return result;
  }finally{if(fd!==undefined)closeSync(fd);remove(staged);}
}
// Called only while publication is quiescent. Every supplied hash is
// reachable from committed history. A partial physical replacement is
// recoverable from any surviving link to its verified pack.
export function maintainNativeStateBlockFiles(root,reachable,{pack=true,reclaim=true}={}){
  const before=nativeStateBlockStorage(root),names=blockNames(root);
  const counts={packedGroups:0,packedBlocks:0,repackedGroups:0,repackedBlocks:0,reclaimedFrames:0,reclaimedFrameBytes:0,
    recoveredLinks:0,reclaimedBlocks:0,reclaimedStages:0};
  let inventory;
  try{inventory=readdirSync(root);}
  catch(error){if(!missing(error))throw error;return {before,after:before,...counts};}
  const retained=names.filter(n=>reachable.has(n.slice(0,-5)));
  if(reclaim)for(const name of names){
    if(!reachable.has(name.slice(0,-5))){remove(path.join(root,name));counts.reclaimedBlocks++;}
  }
  // A crash may leave private stage names, but no writer/packer can
  // currently be using them. No committed reference addresses a stage.
  if(reclaim)for(const name of inventory){
    if(/^\.stage-(?:state-pack-|state-link-)?[a-f0-9-]{36}$/.test(name)){
      remove(path.join(root,name));counts.reclaimedStages++;
    }
  }
  if(pack){
    const inspected=new Set();
    // Finish interrupted link replacement without creating a new copy.
    for(const name of retained){
      const file=path.join(root,name),fd=openSync(file,"r");
      try{
        if(!isPack(fd))continue;
        const id=inode(fstatSync(fd,{bigint:true}));
        if(inspected.has(id))continue;
        inspected.add(id);
        for(const frame of directory(fd)){
          if(!reachable.has(frame.key))continue;
          const target=path.join(root,frame.key+".json");
          const targetFd=openSync(target,"r");let original;
          try{original=inode(fstatSync(targetFd,{bigint:true}))!==id&&!isPack(targetFd);}
          finally{closeSync(targetFd);}
          if(!original)continue;
          // Only finish a remaining loose original. Moving an already
          // packed name to a different inode could duplicate its frame.
          verify(decode(fd,frame),frame.key);
          replace(file,target,root);counts.recoveredLinks++;
        }
      }finally{closeSync(fd);}
    }
    // Repacking must preserve even nonreachable names when reclamation
    // is disabled. Group by actual inode ownership after link recovery.
    const ownership=physicalGroups(root,reclaim?retained:names);
    // Cross-generation hard links are actual physical sharing. Repacking
    // only the locally owned names would create a second inode while the
    // other generation still references the original. Reclaim names
    // normally, but defer that physical rewrite until ownership is local.
    const candidates=ownership.filter(g=>g.stat.nlink===BigInt(g.names.length)&&
      g.names.some(n=>reachable.has(n.slice(0,-5)))&&(!g.frames||g.frames.length!==g.names.length));
    // Cohorts are deterministic and never split a source inode. Reuse
    // the original compressed payload of surviving packed frames.
    candidates.sort((a,b)=>b.names.length-a.names.length||(a.names[0]<b.names[0]?-1:1));
    const cohorts=[],available=Array.from({length:groupSize+1},()=>[]);
    for(const group of candidates){
      const count=group.names.length;
      let cohort;
      for(let free=count;free<=groupSize;free++){
        if(available[free].length){cohort=available[free].pop();break;}
      }
      if(!cohort){cohort={size:0,groups:[]};cohorts.push(cohort);}
      cohort.groups.push(group);cohort.size+=count;
      if(cohort.size<groupSize)available[groupSize-cohort.size].push(cohort);
    }
    for(const cohort of cohorts){
      const result=packGroup(root,cohort.groups);
      if(!result)continue;
      if(result.packedBlocks)counts.packedGroups++;
      if(result.repackedBlocks)counts.repackedGroups++;
      for(const key of Object.keys(result))counts[key]+=result[key];
    }
  }
  syncDirectory(root);
  return {before,after:nativeStateBlockStorage(root),...counts};
}

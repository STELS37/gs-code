// Canonical typed-sequence identity, independent of the interpreter's
// AVL shape, edit history, file locations and checkpoint compression.
// Fixed ordinal leaves and a radix directory commit to exact ordered data.
// All records use the existing native immutable publication primitive.
import {statSync} from "node:fs";
import path from "node:path";
import {hashObject} from "./snapshot.mjs";
import {readNativeStateBlockFile} from "./native-state-block-pack.mjs";
import {ensureDirectory,publishFile,syncDirectory} from "./native-journal.mjs";
import {lazyNativeSequence,lazyNativeTypedStorage,nativeSequenceCommonEdge,nativeSequenceEqualRange,nativeSequenceValues,isNativeSequence} from "./native-persistent-sequence.mjs";
import {nativeRecordFields,nativeChoiceCases,nativeCaseType,nativeSequenceElementType,nativeGenericSequenceType,nativeCollectionStorage,persistentNativeSequenceValue,encodeNativeValue,decodeNativeValue,variant,nativeEqual} from "./native-values.mjs";
export const nativeStateTreeIdentity="gs-code/native-state-tree-v1";
const leafSize=1024,fanout=32,leafSchema="gs-code/native-state-leaf-v1",branchSchema="gs-code/native-state-branch-v1";
const typedLeafSchema="gs-code/native-state-typed-leaf-v1",typedBranchSchema="gs-code/native-state-typed-branch-v1";
const hash=/^[a-f0-9]{64}$/,decimal=/^(0|-?[1-9][0-9]*)$/;
const natural=n=>Number.isSafeInteger(n)&&n>=0;
const fail=m=>{throw new Error("GS state tree: "+m);};
const object=x=>x!==null&&typeof x==="object"&&!Array.isArray(x);
const exact=(x,keys)=>object(x)&&Object.keys(x).length===keys.length&&keys.every(k=>Object.hasOwn(x,k));
export const validNativeStateBlockRef=r=>exact(r,["hash","length","first","last","order"])&&typeof r.hash==="string"&&hash.test(r.hash)&&
  natural(r.length)&&r.length<=4294967295&&["ascending","descending","unordered"].includes(r.order)&&
  (r.length===0?r.first===null&&r.last===null&&r.order==="ascending":
    typeof r.first==="string"&&decimal.test(r.first)&&typeof r.last==="string"&&decimal.test(r.last));
// Integer references retain their exact historical representation. A
// typed reference carries its canonical sequence type in the hash domain.
const refType=ref=>ref.type??"ints";
const refValid=ref=>validNativeStateBlockRef(ref)||exact(ref,["hash","length","type"])&&
  typeof ref.hash==="string"&&hash.test(ref.hash)&&natural(ref.length)&&ref.length<=4294967295&&
  ref.type!=="ints"&&nativeSequenceElementType(ref.type)!==undefined;
const sameRef=(a,b)=>a.hash===b.hash&&a.length===b.length&&a.type===b.type&&a.first===b.first&&a.last===b.last&&a.order===b.order;
export function nativeStateContainsCollection(type){
  if(nativeSequenceElementType(type))return true;
  return (nativeRecordFields(type)??nativeChoiceCases(type)??[]).some(f=>nativeStateContainsCollection(f.type));
}
function validWire(type,value){
  if(type==="int")return typeof value==="string"&&decimal.test(value);
  if(type==="bool")return typeof value==="boolean";
  if(type==="text")return typeof value==="string";
  const element=nativeSequenceElementType(type);
  if(element)return Array.isArray(value)&&value.every(v=>validWire(element,v));
  const fields=nativeRecordFields(type);
  if(fields)return exact(value,fields.map(f=>f.name))&&fields.every(f=>validWire(f.type,value[f.name]));
  if(nativeChoiceCases(type)){
    if(!exact(value,["tag","value"]))return false;
    const selected=nativeCaseType(type,value.tag);
    return selected!==undefined&&validWire(selected,value.value);
  }
  return false;
}
// This is a recursive directory of typed values, not a second sequence
// format. Products without collections keep their existing compact wire ABI.
export function validNativeStateValueRef(type,ref,{legacyInline=false}={}){
  const element=nativeSequenceElementType(type);
  if(element&&exact(ref,["sequence"]))return refValid(ref.sequence)&&refType(ref.sequence)===type;
  if(exact(ref,["value"]))return type!=="ints"&&(legacyInline||!nativeStateContainsCollection(type))&&validWire(type,ref.value);
  if(element||!nativeStateContainsCollection(type))return false;
  const fields=nativeRecordFields(type);
  if(fields)return exact(ref,["fields"])&&exact(ref.fields,fields.map(f=>f.name))&&
    fields.every(f=>validNativeStateValueRef(f.type,ref.fields[f.name]));
  if(nativeChoiceCases(type)&&exact(ref,["choice"])&&exact(ref.choice,["tag","value"])){
    const selected=nativeCaseType(type,ref.choice.tag);
    return selected!==undefined&&validNativeStateValueRef(selected,ref.choice.value);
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
function summary(node){
  let first=null,last=null,asc=true,desc=true;
  const cells=node.values??node.children;
  for(const cell of cells){
    const value=typeof cell==="string"?{first:cell,last:cell,length:1,order:"ascending"}:cell;
    if(first===null)first=value.first;
    if(value.length>1){asc&&=value.order==="ascending";desc&&=value.order==="descending";}
    if(last!==null){
      const a=BigInt(last),b=BigInt(value.first);
      if(a>=b)asc=false;if(a<=b)desc=false;
    }
    last=value.last;
  }
  return {first,last,order:asc?"ascending":desc?"descending":"unordered"};
}
function stride(length){
  let size=leafSize;
  while(length>size*fanout)size*=fanout;
  return size;
}
function validate(ref,node){
  if(!refValid(ref)||!object(node)||hashObject(node)!==ref.hash)fail("node identity mismatch");
  const n=ref.length,type=refType(ref),typed=type!=="ints",element=nativeSequenceElementType(type),
    keys=kind=>typed?["schema","type",kind]:["schema",kind];
  if(typed&&node.type!==type)fail("invalid typed node type");
  if(n<=leafSize){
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
export function openNativeStateBlocks(directory,{cacheNodes=128,cacheBytes=2*1024*1024}={}){
  if(!natural(cacheNodes)||!natural(cacheBytes))fail("invalid cache geometry");
  const root=path.resolve(directory),cache=new Map(),roots=new WeakMap(),restored=new WeakMap(),distinct=new WeakMap();
  let bytes=0,closed=false;
  const counters={readNodes:0,readBytes:0,decodedCells:0,cacheHits:0,writtenNodes:0,writtenBytes:0,reusedNodes:0,hashedCells:0,packedReads:0,distinctProofs:0,distinctProofFallbacks:0,distinctProofCells:0};
  function assertOpen(){if(closed)fail("store closed");}
  function file(ref){if(!refValid(ref))fail("invalid node reference");return path.join(root,ref.hash+".json");}
  function cacheNode(ref,node,weight){
    if(!cacheNodes||weight>cacheBytes)return;
    if(cache.has(ref.hash)){bytes-=cache.get(ref.hash).weight;cache.delete(ref.hash);}
    while(cache.size&&(cache.size>=cacheNodes||bytes+weight>cacheBytes)){
      const [key,old]=cache.entries().next().value;cache.delete(key);bytes-=old.weight;
    }
    cache.set(ref.hash,{node,ref:Object.freeze({...ref}),weight});bytes+=weight;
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
    const ref=Object.freeze({hash:hashObject(node),length,...(node.type?{type:node.type}:summary(node))});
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
    const created=publishFile(root,location,node);
    if(created){
      const size=statSync(location).size;
      counters.writtenNodes++;counters.writtenBytes+=size;
      cacheNode(ref,freezeNode(node),size*4+(node.values?.length??node.children.length)*32);
    }else{
      read(ref);syncDirectory(root);counters.reusedNodes++;
    }
    return ref;
  }
  function range(ref,start,count){
    assertOpen();
    if(!natural(start)||!natural(count)||!refValid(ref)||start>ref.length||count>ref.length-start)fail("range exceeds sequence");
    const values=[],shared=new Map();
    function visit(r,at,n){
      if(!n)return;
      const node=read(r);
      if(node.values){
        const type=refType(r),element=nativeSequenceElementType(type);
        for(let i=at;i<at+n;i++)values.push(type==="ints"?BigInt(node.values[i]):restoreValue(element,node.values[i],undefined,undefined,shared));
        return;
      }
      const size=stride(r.length),end=at+n;
      for(let i=Math.floor(at/size);i*size<end;i++){
        const base=i*size,child=node.children[i];
        const from=Math.max(0,at-base),to=Math.min(child.length,end-base);
        visit(child,from,to-from);
      }
    }
    visit(ref,start,count);return values;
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
      return node.values?(items[lo]===key?base+lo:undefined):search(items[lo],base+lo*stride(r.length));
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
      if(r.length<=leafSize&&++leaves>budget)return false;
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
      distinct.set(value,locator??null);
    }
    return distinct.get(value)??undefined;
  }
  function open(ref){
    if(!refValid(ref))fail("invalid sequence reference");
    const stable=Object.freeze({...ref}),load=(start,count)=>range(stable,start,count),type=refType(ref),
      value=type==="ints"?lazyNativeSequence(ref.length,load):persistentNativeSequenceValue(type,lazyNativeTypedStorage(ref.length,load));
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
  function persistValue(type,value,prior,priorRef){
    if(priorRef&&value===prior)return priorRef;
    if(nativeSequenceElementType(type))return {sequence:persist(value,prior,priorRef?.sequence)};
    if(!nativeStateContainsCollection(type))return {value:encodeNativeValue(value)};
    const fields=nativeRecordFields(type);
    if(fields)return {fields:Object.fromEntries(fields.map(f=>[f.name,persistValue(f.type,value[f.name],prior?.[f.name],priorRef?.fields?.[f.name])]))};
    const tag=value.tag,same=prior?.tag===tag&&priorRef?.choice?.tag===tag;
    return {choice:{tag,value:persistValue(nativeCaseType(type,tag),value.value,same?prior.value:undefined,same?priorRef.choice.value:undefined)}};
  }
  function persist(value,prior,priorRef){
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
      if(storage.length===old.length)suffix=nativeSequenceCommonEdge(old,storage,true,storage.length-prefix,equal);
    }else priorRef=undefined;
    function save(start,length){
      let retained;
      if(priorRef&&start+length<=priorRef.length){
        retained=at(priorRef,start,length);
        if(retained&&(start+length<=prefix||suffix&&start>=storage.length-suffix||
          nativeSequenceEqualRange(old,storage,start,start+length,equal))){
          counters.reusedNodes++;return retained;
        }
      }
      if(length<=leafSize){
        counters.hashedCells+=length;
        if(!typed)return put(length,{schema:leafSchema,values:Array.from(nativeSequenceValues(storage,start,start+length),v=>{
          if(typeof v!=="bigint")fail("invalid typed integer");return v.toString();
        })});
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
    roots.set(value,Object.freeze({...ref}));
  }
  function rememberValue(type,value,ref){
    if(ref.sequence)remember(value,ref.sequence);
    else if(ref.fields)for(const f of nativeRecordFields(type))rememberValue(f.type,value[f.name],ref.fields[f.name]);
    else if(ref.choice)rememberValue(nativeCaseType(type,ref.choice.tag),value.value,ref.choice.value);
  }
  function trace(ref,seen){
    if(!refValid(ref))fail("invalid reachable sequence reference");
    const prior=seen.get(ref.hash);
    if(prior){if(!sameRef(prior,ref))fail("inconsistent reachable reference");return;}
    const node=read(ref);
    seen.set(ref.hash,ref);
    for(const child of node.children??[])trace(child,seen);
    if(ref.type&&node.values)for(const value of node.values)traceValue(nativeSequenceElementType(ref.type),value,seen);
  }
  function traceValue(type,ref,seen){
    if(!validNativeStateValueRef(type,ref,{legacyInline:true}))fail("invalid reachable typed value");
    if(ref.sequence)trace(ref.sequence,seen);
    else if(ref.fields)for(const f of nativeRecordFields(type))traceValue(f.type,ref.fields[f.name],seen);
    else if(ref.choice)traceValue(nativeCaseType(type,ref.choice.tag),ref.choice.value,seen);
  }
  return Object.freeze({open,persist,remember,trace,restoreValue,persistValue,rememberValue,traceValue,range,orderOf:value=>roots.get(value)?.order,
    keyLocator,auditSequence(ref){read(ref);return range(ref,0,ref.length);},metrics:()=>({...counters,cachedNodes:cache.size,cacheBytes:bytes}),
    close(){closed=true;cache.clear();bytes=0;}});
}

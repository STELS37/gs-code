// Canonical integer-sequence identity, independent of the interpreter's
// AVL shape, edit history, file locations and checkpoint compression.
// Fixed ordinal leaves and a radix directory commit to exact ordered data.
// All records use the existing native immutable publication primitive.
import {readFileSync,statSync} from "node:fs";
import path from "node:path";
import {hashObject} from "./snapshot.mjs";
import {ensureDirectory,publishFile,syncDirectory} from "./native-journal.mjs";
import {lazyNativeSequence,nativeSequenceCommonEdge,nativeSequenceEqualRange,nativeSequenceValues,isNativeSequence} from "./native-persistent-sequence.mjs";
export const nativeStateTreeIdentity="gs-code/native-state-tree-v1";
const leafSize=1024,fanout=32,leafSchema="gs-code/native-state-leaf-v1",branchSchema="gs-code/native-state-branch-v1";
const hash=/^[a-f0-9]{64}$/,decimal=/^(0|-?[1-9][0-9]*)$/;
const natural=n=>Number.isSafeInteger(n)&&n>=0;
const fail=m=>{throw new Error("GS state tree: "+m);};
const object=x=>x!==null&&typeof x==="object"&&!Array.isArray(x);
const exact=(x,keys)=>object(x)&&Object.keys(x).length===keys.length&&keys.every(k=>Object.hasOwn(x,k));
export const validNativeStateBlockRef=r=>exact(r,["hash","length","first","last","order"])&&typeof r.hash==="string"&&hash.test(r.hash)&&
  natural(r.length)&&r.length<=4294967295&&["ascending","descending","unordered"].includes(r.order)&&
  (r.length===0?r.first===null&&r.last===null&&r.order==="ascending":
    typeof r.first==="string"&&decimal.test(r.first)&&typeof r.last==="string"&&decimal.test(r.last));
const refValid=validNativeStateBlockRef;
const sameRef=(a,b)=>a.hash===b.hash&&a.length===b.length&&a.first===b.first&&a.last===b.last&&a.order===b.order;
function freezeNode(node){
  if(node.values)Object.freeze(node.values);
  else{for(const child of node.children)Object.freeze(child);Object.freeze(node.children);}
  return Object.freeze(node);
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
  const n=ref.length;
  if(n<=leafSize){
    if(!exact(node,["schema","values"])||node.schema!==leafSchema||!Array.isArray(node.values)||node.values.length!==n||
      node.values.some(v=>typeof v!=="string"||!decimal.test(v)))fail("invalid canonical leaf");
  }else{
    const size=stride(n);
    if(!exact(node,["schema","children"])||node.schema!==branchSchema||!Array.isArray(node.children)||
      node.children.length!==Math.ceil(n/size)||
      node.children.some((r,i)=>!refValid(r)||r.length!==Math.min(size,n-i*size)))fail("invalid canonical branch");
  }
  const observed=summary(node);
  if(observed.first!==ref.first||observed.last!==ref.last||observed.order!==ref.order)fail("invalid ordered membership evidence");
  return freezeNode(node);
}
export function openNativeStateBlocks(directory,{cacheNodes=128,cacheBytes=2*1024*1024}={}){
  if(!natural(cacheNodes)||!natural(cacheBytes))fail("invalid cache geometry");
  const root=path.resolve(directory),cache=new Map(),roots=new WeakMap();
  let bytes=0,closed=false;
  const counters={readNodes:0,readBytes:0,decodedCells:0,cacheHits:0,writtenNodes:0,writtenBytes:0,reusedNodes:0,hashedCells:0};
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
    const raw=readFileSync(location);
    const node=validate(ref,JSON.parse(raw.toString("utf8")));
    counters.readNodes++;counters.readBytes+=raw.length;
    if(node.values)counters.decodedCells+=node.values.length;
    cacheNode(ref,node,raw.length*4+(node.values?.length??node.children.length)*32);
    return node;
  }
  function put(length,node){
    assertOpen();
    const ref=Object.freeze({hash:hashObject(node),length,...summary(node)});
    const location=file(ref),existing=cache.get(ref.hash);
    if(existing){
      if(!sameRef(existing.ref,ref))fail("inconsistent node reference");
      counters.reusedNodes++;return ref;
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
    const values=[];
    function visit(r,at,n){
      if(!n)return;
      const node=read(r);
      if(node.values){for(let i=at;i<at+n;i++)values.push(BigInt(node.values[i]));return;}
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
  function open(ref){
    if(!refValid(ref))fail("invalid sequence reference");
    const stable=Object.freeze({...ref}),value=lazyNativeSequence(ref.length,(start,count)=>range(stable,start,count));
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
  function persist(value,prior,priorRef){
    assertOpen();
    if(!isNativeSequence(value))fail("expected admitted integer sequence");
    const known=roots.get(value);
    if(known){counters.reusedNodes++;return known;}
    let prefix=0,suffix=0;
    if(prior&&priorRef){
      if(!refValid(priorRef)||priorRef.length!==prior.length)fail("invalid prior sequence reference");
      prefix=nativeSequenceCommonEdge(prior,value);
      if(prefix===value.length&&prefix===prior.length)return priorRef;
      // Suffix spans are reusable at their original ordinals only for
      // equal-length edits. Insertions can shift fixed leaf boundaries.
      if(value.length===prior.length)suffix=nativeSequenceCommonEdge(prior,value,true,value.length-prefix);
    }
    function save(start,length){
      if(priorRef&&start+length<=priorRef.length){
        const retained=at(priorRef,start,length);
        if(retained&&(start+length<=prefix||suffix&&start>=value.length-suffix||
          nativeSequenceEqualRange(prior,value,start,start+length))){
          counters.reusedNodes++;return retained;
        }
      }
      if(length<=leafSize){
        counters.hashedCells+=length;
        return put(length,{schema:leafSchema,values:Array.from(nativeSequenceValues(value,start,start+length),v=>{
          if(typeof v!=="bigint")fail("invalid typed integer");return v.toString();
        })});
      }
      const size=stride(length),children=[];
      for(let offset=0;offset<length;offset+=size)children.push(save(start+offset,Math.min(size,length-offset)));
      return put(length,{schema:branchSchema,children});
    }
    const result=save(0,value.length);
    if(!Array.isArray(value))roots.set(value,result);
    return result;
  }
  return Object.freeze({open,persist,range,orderOf:value=>roots.get(value)?.order,
    keyLocator:value=>{const ref=roots.get(value);return ref&&ref.order!=="unordered"?key=>locate(ref,key):undefined;},auditSequence(ref){read(ref);return range(ref,0,ref.length);},metrics:()=>({...counters,cachedNodes:cache.size,cacheBytes:bytes}),
    close(){closed=true;cache.clear();bytes=0;}});
}

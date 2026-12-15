// Seekable physical representation of runtime snapshots in the existing
// native journal. The logical record and state fingerprints do not change.
// Each page is independently compressed and verified; a directory identity
// returned by verified checkpoint publication binds selective cold reads.
import {readSync,fstatSync,openSync,closeSync} from "node:fs";
import {deflateSync,inflateSync} from "node:zlib";
import {digest} from "./snapshot.mjs";
import {lazyNativeSequence} from "./native-persistent-sequence.mjs";

export const nativeStatePageSize=1024;
export const nativeStatePageMagic=Buffer.from("GSJSTA01");
const headerSize=48,hash=/^[a-f0-9]{64}$/,decimal=/^(0|-?[1-9][0-9]*)$/;
const natural=n=>Number.isSafeInteger(n)&&n>=0;
const object=x=>x!==null&&typeof x==="object"&&!Array.isArray(x);
const fail=m=>{throw new Error("Native state page "+m);};
function exact(fd,size,offset){
  if(!natural(size)||!natural(offset)||offset>fstatSync(fd).size-size)fail("invalid read bounds");
  const b=Buffer.allocUnsafe(size);
  for(let done=0;done<size;){
    const n=readSync(fd,b,done,size-done,offset+done);
    if(!n)fail("truncated");done+=n;
  }
  return b;
}
function validRecord(entry){
  return entry?.kind==="runtime-state"&&hash.test(entry.identity)&&hash.test(entry.recordHash)&&natural(entry.revision)&&
    object(entry.payload)&&entry.payload.modelHash===entry.identity&&natural(entry.payload.revision)&&
    hash.test(entry.payload.stateHash)&&object(entry.payload.state);
}
export function encodeNativeStatePages(entry){
  if(!validRecord(entry))return undefined;
  const state=[],fields=[],chunks=[];let rawBytes=0,offset=0;
  for(const [name,value] of Object.entries(entry.payload.state)){
    if(!Array.isArray(value)||value.length<nativeStatePageSize||value.some(v=>typeof v!=="string"||!decimal.test(v))){state.push([name,value]);continue;}
    const pages=[];let previous,ascending=true,descending=true;
    for(let start=0;start<value.length;start+=nativeStatePageSize){
      const items=value.slice(start,start+nativeStatePageSize);
      for(const item of items){
        if(typeof item!=="string"||!decimal.test(item))fail("invalid integer encoding");
        if(ascending||descending){
          const n=BigInt(item);
          if(previous!==undefined){if(n<=previous)ascending=false;if(n>=previous)descending=false;}
          previous=n;
        }
      }
      const raw=Buffer.from(JSON.stringify(items)),stored=deflateSync(raw);
      pages.push({offset,stored:stored.length,raw:raw.length,hash:digest(raw),first:items[0],last:items.at(-1)});
      chunks.push(stored);offset+=stored.length;rawBytes+=raw.length;
    }
    if(!ascending&&!descending)for(const p of pages){delete p.first;delete p.last;}
    fields.push({name,length:value.length,pages,...(ascending?{order:"ascending"}:descending?{order:"descending"}:{})});
  }
  if(!fields.length)return undefined;
  // An entry is already bound to its exact logical fingerprint by the
  // generic journal. Its physical directory also has a separate digest.
  const record={...entry,payload:{...entry.payload,state:Object.fromEntries(state)}};
  const directory=Buffer.from(JSON.stringify({record,fields}));
  if(headerSize+directory.length+offset>=rawBytes+Buffer.byteLength(JSON.stringify(record)))return undefined;
  const h=Buffer.alloc(headerSize);nativeStatePageMagic.copy(h);
  h.writeBigUInt64LE(BigInt(directory.length),8);
  Buffer.from(digest(directory),"hex").copy(h,16);
  return Buffer.concat([h,directory,...chunks],headerSize+directory.length+offset);
}
function layout(fd){
  const size=fstatSync(fd).size;
  const h=exact(fd,headerSize,0);
  if(!h.subarray(0,8).equals(nativeStatePageMagic))fail("invalid magic");
  const n=h.readBigUInt64LE(8);
  if(n===0n||n>BigInt(size-headerSize))fail("invalid directory size");
  const directory=exact(fd,Number(n),headerSize),directoryHash=digest(directory);
  if(directoryHash!==h.subarray(16).toString("hex"))fail("directory checksum mismatch");
  const data=JSON.parse(directory.toString("utf8"));
  if(!object(data)||!validRecord(data.record)||!Array.isArray(data.fields)||!data.fields.length)fail("invalid directory");
  const fields=new Map(),dataOffset=headerSize+directory.length;let end=0;
  for(const field of data.fields){
    if(!object(field)||typeof field.name!=="string"||fields.has(field.name)||Object.hasOwn(data.record.payload.state,field.name)||
      !natural(field.length)||field.length<nativeStatePageSize||field.length>4294967295||
      field.order!==undefined&&!["ascending","descending"].includes(field.order)||
      !Array.isArray(field.pages)||field.pages.length!==Math.ceil(field.length/nativeStatePageSize))fail("invalid field directory");
    let previous,bounded=Object.hasOwn(field.pages[0]??{},"first");
    for(const page of field.pages){
      if(!object(page)||page.offset!==end||!natural(page.stored)||!page.stored||!natural(page.raw)||!page.raw||
        !hash.test(page.hash)||page.stored>size-dataOffset-end)fail("invalid page directory");
      if(Object.hasOwn(page,"first")!==bounded||Object.hasOwn(page,"last")!==bounded||
        bounded&&(!field.order||typeof page.first!=="string"||!decimal.test(page.first)||typeof page.last!=="string"||!decimal.test(page.last)))
        fail("invalid page bounds");
      if(bounded){
        const first=BigInt(page.first),last=BigInt(page.last),asc=field.order==="ascending";
        if((asc?first>last:first<last)||previous!==undefined&&(asc?previous>=first:previous<=first))
          fail("invalid ordered page bounds");
        previous=last;
      }
      end+=page.stored;
    }
    fields.set(field.name,field);
  }
  if(end!==size-dataOffset)fail("trailing or missing page data");
  return {record:data.record,fields,directoryHash,dataOffset,size};
}
function readPage(fd,record,field,ordinal,metrics){
  const page=field.pages[ordinal],bytes=exact(fd,page.stored,record.dataOffset+page.offset);
  let raw;
  try{raw=inflateSync(bytes,{maxOutputLength:page.raw});}
  catch(error){throw new Error("Native state page decompression failed",{cause:error});}
  if(raw.length!==page.raw||digest(raw)!==page.hash)fail("page checksum mismatch");
  const values=JSON.parse(raw.toString("utf8"));
  if(!Array.isArray(values)||values.length!==Math.min(nativeStatePageSize,field.length-ordinal*nativeStatePageSize)||
    values.some(v=>typeof v!=="string"||!decimal.test(v)))fail("invalid page values");
  if(Object.hasOwn(page,"first")&&(values[0]!==page.first||values.at(-1)!==page.last))fail("page bounds mismatch");
  if(metrics){metrics.pages++;metrics.readBytes+=page.stored;metrics.decodedCells+=values.length;}
  return values;
}
export function readNativeStatePageRecord(fd,revision){
  const record=layout(fd);
  if(revision!==undefined&&record.record.revision!==revision)fail("revision mismatch");
  const fields=Object.entries(record.record.payload.state);
  for(const field of record.fields.values()){
    const values=new Array(field.length);let write=0,previous;
    for(let i=0;i<field.pages.length;i++)for(const value of readPage(fd,record,field,i)){
      if(field.order){
        const n=BigInt(value);
        if(previous!==undefined&&(field.order==="ascending"?n<=previous:n>=previous))fail("invalid ordered membership evidence");
        previous=n;
      }
      values[write++]=value;
    }
    fields.push([field.name,values]);
  }
  return {...record.record,payload:{...record.record.payload,state:Object.fromEntries(fields)}};
}
function descriptor(r){
  const {record}=r;
  return {schema:"gs-code/native-state-page-snapshot-v1",journalRevision:record.revision,
    revision:record.payload.revision,modelHash:record.identity,stateHash:record.payload.stateHash,
    recordHash:record.recordHash,directoryHash:r.directoryHash,
    ...(record.head?{headHash:record.head}:{}),
    fields:[...r.fields.values()].map(f=>({name:f.name,length:f.length,...(f.order?{order:f.order}:{})})),storedBytes:r.size};
}
export function describeNativeStatePageFile(file){
  const fd=openSync(file,"r");
  try{
    if(fstatSync(fd).size<8||!exact(fd,8,0).equals(nativeStatePageMagic))return undefined;
    return descriptor(layout(fd));
  }finally{closeSync(fd);}
}
// Callers pass the descriptor from a verified checkpoint publication.
// All reads use the same opened generation, including after its directory
// link is retired. The issued directory identity authenticates touched
// pages; a selective read does not rehash the entire logical state.
export function openNativeStatePageSnapshot(file,expected,{cachePages=8,cacheBytes=2*1024*1024}={}){
  if(!object(expected)||expected.schema!=="gs-code/native-state-page-snapshot-v1"||
    !natural(cachePages)||!natural(cacheBytes))fail("invalid snapshot request");
  const fd=openSync(file,"r");
  try{
    const r=layout(fd),actual=descriptor(r);
    for(const key of ["journalRevision","revision","modelHash","stateHash","recordHash","directoryHash","headHash"])
      if(actual[key]!==expected[key])fail("snapshot identity mismatch");
    const metrics={pages:0,readBytes:r.dataOffset,decodedCells:0,cacheHits:0},
      cache=new Map(),roots=new Map(),orders=new WeakMap(),locators=new WeakMap();let retainedBytes=0,closed=false;
    const assertOpen=()=>{if(closed)fail("snapshot reader closed");};
    function page(field,ordinal){
      assertOpen();
      const key=field.name+":"+ordinal;
      let entry=cache.get(key);
      if(entry){
        metrics.cacheHits++;cache.delete(key);cache.set(key,entry);return entry.values;
      }
      const values=readPage(fd,r,field,ordinal,metrics);
      // Conservative accounting of the encoded/decoded text and numeric
      // payload; this is a cache policy, not an allocator measurement.
      const bytes=field.pages[ordinal].raw*4+values.length*32;
      if(cachePages&&bytes<=cacheBytes){
        while(cache.size&&(cache.size>=cachePages||retainedBytes+bytes>cacheBytes)){
          const [first,old]=cache.entries().next().value;cache.delete(first);retainedBytes-=old.bytes;
        }
        entry={values,bytes};cache.set(key,entry);retainedBytes+=bytes;
      }
      return values;
    }
    function sequence(field){
      const value=r.fields.get(field);
      if(!value)fail("unknown paged sequence "+field);
      return value;
    }
    function range(field,start,count){
      assertOpen();const f=sequence(field);
      if(!natural(start)||!natural(count)||start>f.length||count>f.length-start)fail("range exceeds sequence");
      const values=[];
      for(let i=Math.floor(start/nativeStatePageSize);count&&i<=Math.floor((start+count-1)/nativeStatePageSize);i++){
        const items=page(f,i),base=i*nativeStatePageSize;
        for(let j=Math.max(0,start-base);j<Math.min(items.length,start+count-base);j++)values.push(items[j]);
      }
      return values;
    }
    function locator(f){
      const asc=f.order==="ascending";
      return key=>{
        assertOpen();
        const target=BigInt(key);
        let lo=0,hi=f.pages.length;
        while(lo<hi){
          const mid=Math.floor((lo+hi)/2),end=BigInt(f.pages[mid].last);
          if(asc?end<target:end>target)lo=mid+1;else hi=mid;
        }
        if(lo===f.pages.length)return undefined;
        const p=f.pages[lo],first=BigInt(p.first),last=BigInt(p.last),base=lo*nativeStatePageSize;
        if(asc?target<first:target>first)return undefined;
        if(target===first)return base;
        if(target===last)return Math.min(f.length,base+nativeStatePageSize)-1;
        const values=page(f,lo);let a=0,b=values.length;
        while(a<b){
          const mid=Math.floor((a+b)/2),v=BigInt(values[mid]);
          if(asc?v<target:v>target)a=mid+1;else b=mid;
        }
        return a<values.length&&values[a]===key?base+a:undefined;
      };
    }
    return Object.freeze({
      identity:Object.freeze({...actual,fields:Object.freeze(actual.fields.map(Object.freeze))}),
      fieldNames:()=>[...Object.keys(r.record.payload.state),...r.fields.keys()],
      hasPagedField:field=>r.fields.has(field),
      inlineValue(field){assertOpen();if(!Object.hasOwn(r.record.payload.state,field))fail("unknown inline field "+field);return structuredClone(r.record.payload.state[field]);},
      sequence(field){
        assertOpen();
        if(!roots.has(field)){
          const f=sequence(field);
          const root=lazyNativeSequence(f.length,(start,count)=>range(field,start,count).map(BigInt));
          roots.set(field,root);
          if(f.order){
            orders.set(root,f.order);
            if(Object.hasOwn(f.pages[0],"first"))locators.set(root,locator(f));
          }
        }
        return roots.get(field);
      },
      range,orderOf:value=>orders.get(value),keyLocator:value=>locators.get(value),
      metrics:()=>({...metrics,cachedPages:cache.size,cacheBytes:retainedBytes}),
      close(){if(!closed){closed=true;cache.clear();roots.clear();retainedBytes=0;closeSync(fd);}}
    });
  }catch(error){closeSync(fd);throw error;}
}
export function readNativeStatePageRange(file,expected,field,start,count){
  const reader=openNativeStatePageSnapshot(file,expected);
  try{
    const values=reader.range(field,start,count),length=reader.identity.fields.find(f=>f.name===field).length;
    const {pages,readBytes,decodedCells}=reader.metrics();
    return {revision:reader.identity.revision,stateHash:reader.identity.stateHash,field,length,start,values,metrics:{pages,readBytes,decodedCells}};
  }finally{reader.close();}
}

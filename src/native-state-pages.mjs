// Seekable physical representation of runtime snapshots in the existing
// native journal. The logical record and state fingerprints do not change.
// Each page is independently compressed and verified; a directory identity
// returned by verified checkpoint publication binds selective cold reads.
import {readSync,fstatSync,openSync,closeSync} from "node:fs";
import {deflateSync,inflateSync} from "node:zlib";
import {digest} from "./snapshot.mjs";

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
    if(!Array.isArray(value)||value.length<nativeStatePageSize){state.push([name,value]);continue;}
    const pages=[];
    for(let start=0;start<value.length;start+=nativeStatePageSize){
      const items=value.slice(start,start+nativeStatePageSize);
      for(const item of items)if(typeof item!=="string"||!decimal.test(item))fail("invalid integer encoding");
      const raw=Buffer.from(JSON.stringify(items)),stored=deflateSync(raw);
      pages.push({offset,stored:stored.length,raw:raw.length,hash:digest(raw)});
      chunks.push(stored);offset+=stored.length;rawBytes+=raw.length;
    }
    fields.push({name,length:value.length,pages});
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
      !Array.isArray(field.pages)||field.pages.length!==Math.ceil(field.length/nativeStatePageSize))fail("invalid field directory");
    for(const page of field.pages){
      if(!object(page)||page.offset!==end||!natural(page.stored)||!page.stored||!natural(page.raw)||!page.raw||
        !hash.test(page.hash)||page.stored>size-dataOffset-end)fail("invalid page directory");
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
  if(metrics){metrics.pages++;metrics.readBytes+=page.stored;metrics.decodedCells+=values.length;}
  return values;
}
export function readNativeStatePageRecord(fd,revision){
  const record=layout(fd);
  if(revision!==undefined&&record.record.revision!==revision)fail("revision mismatch");
  const fields=Object.entries(record.record.payload.state);
  for(const field of record.fields.values()){
    const values=new Array(field.length);let write=0;
    for(let i=0;i<field.pages.length;i++)for(const value of readPage(fd,record,field,i))values[write++]=value;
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
    fields:[...r.fields.values()].map(f=>({name:f.name,length:f.length})),storedBytes:r.size};
}
export function describeNativeStatePageFile(file){
  const fd=openSync(file,"r");
  try{
    if(fstatSync(fd).size<8||!exact(fd,8,0).equals(nativeStatePageMagic))return undefined;
    return descriptor(layout(fd));
  }finally{closeSync(fd);}
}
// Callers pass the descriptor from a verified checkpoint publication.
// A selective read verifies that exact directory and every touched page.
// It deliberately does not pretend to rehash the entire logical state.
export function readNativeStatePageRange(file,expected,field,start,count){
  if(!object(expected)||expected.schema!=="gs-code/native-state-page-snapshot-v1"||
    !natural(start)||!natural(count)||typeof field!=="string")fail("invalid range");
  const fd=openSync(file,"r");
  try{
    const r=layout(fd),actual=descriptor(r);
    for(const key of ["journalRevision","revision","modelHash","stateHash","recordHash","directoryHash","headHash"])
      if(actual[key]!==expected[key])fail("snapshot identity mismatch");
    const sequence=r.fields.get(field);
    if(!sequence)fail("unknown paged sequence "+field);
    if(start>sequence.length||count>sequence.length-start)fail("range exceeds sequence");
    const metrics={pages:0,readBytes:r.dataOffset,decodedCells:0},values=[];
    for(let i=Math.floor(start/nativeStatePageSize);count&&i<=Math.floor((start+count-1)/nativeStatePageSize);i++){
      const page=readPage(fd,r,sequence,i,metrics),base=i*nativeStatePageSize;
      for(let j=Math.max(0,start-base);j<Math.min(page.length,start+count-base);j++)values.push(page[j]);
    }
    return {revision:actual.revision,stateHash:actual.stateHash,field,length:sequence.length,start,values,metrics};
  }finally{closeSync(fd);}
}

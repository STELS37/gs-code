// The packed window is borrowed by the source-owned GS search kernel.
// The host reads file bytes directly into the first 64 KiB. Only the
// request lanes are written by the kernel. There is no second key table.
import {kernelHex,semanticHash} from "../scripts/legacy-archive/generated/native-index-search.mjs";
import {openSync,closeSync,fstatSync} from "node:fs";
const windowBytes=65536,requestWords=11,maxRequests=256;
let module;
export function createNativeIndexSearchWindow(){
  module??=new WebAssembly.Module(Buffer.from(kernelHex,"hex"));
  const memory=new WebAssembly.Memory({initial:2,maximum:2}),
    run=new WebAssembly.Instance(module,{env:{memory}}).exports["index_lookup_batch$word"],
    bytes=Buffer.from(memory.buffer,0,windowBytes),requests=Buffer.from(memory.buffer,windowBytes,requestWords*maxRequests*4),
    words=new Uint32Array(memory.buffer,windowBytes,requestWords*maxRequests);
  if(typeof run!=="function")throw new Error("GS index search kernel ABI mismatch");
  return Object.freeze({bytes,capacity:maxRequests,allocatedBytes:memory.buffer.byteLength,
    set(i,key,lo,hi){
      if(!Number.isInteger(i)||i<0||i>=maxRequests||typeof key!=="string"||key.length!==64||
        !Number.isInteger(lo)||!Number.isInteger(hi)||lo<0||hi<lo||hi>2048)
        throw new Error("Invalid GS index request");
      const at=i*requestWords;
      if(requests.write(key,at*4,32,"hex")!==32)throw new Error("Invalid GS index key");
      words[at+8]=lo;words[at+9]=hi;words[at+10]=0;
    },
    run(count,entryBytes,rows){
      if(!Number.isInteger(count)||count<0||count>maxRequests||!Number.isInteger(entryBytes)||
        entryBytes%4||entryBytes<36||entryBytes>164||!Number.isInteger(rows)||rows<0||
        rows>2048||rows*entryBytes>windowBytes)throw new Error("Invalid GS index window");
      const stride=entryBytes/4;
      if(!run(count*requestWords,windowBytes,rows*stride,0,stride,count))
        throw new Error("GS index search rejected its physical regions");
    },
    result(i){
      const at=i*requestWords,value=words[at+10];
      if(value&&(value<=words[at+8]||value>words[at+9]))throw new Error("GS index result outside candidate range");
      return value?value-1:undefined;
    }});
}

// One mapped resident image evaluates the same source-owned key search
// against a complete immutable index. The file descriptor remains the
// authority for the bytes; it is never reopened by a mutable pathname.
let mappedRuntime;
const mappedImage=new URL("./generated/native-index-search-linux.elf",import.meta.url);
const mappedHeaderWords=3,mappedRequestWords=10;
export async function openNativeMappedIndexSearch({fileDescriptor,offset,rows,entryBytes=36,capacity=4096,timeout}={}){
  if(process.platform!=="linux"||process.arch!=="x64")throw new Error("GS mapped index requires Linux x86-64");
  if(!Number.isInteger(fileDescriptor)||fileDescriptor<0||!Number.isSafeInteger(offset)||offset<0||
    !Number.isInteger(rows)||rows<1||rows>119304647||
    !Number.isInteger(entryBytes)||entryBytes<36||entryBytes>164||entryBytes%4||
    !Number.isInteger(capacity)||capacity<1||capacity>65536)
    throw new Error("Invalid GS mapped index geometry");
  // Acquire the inode lease before the first asynchronous boundary.
  // The generic resident owner takes its own descriptor before launch.
  const st=fstatSync(fileDescriptor,{bigint:true});
  if(!st.isFile()||st.size<BigInt(offset)+BigInt(rows)*BigInt(entryBytes))
    throw new Error("Invalid GS mapped index file extent");
  const lease=openSync("/proc/self/fd/"+fileDescriptor,"r");
  let session;
  try{
    const actual=fstatSync(lease,{bigint:true});
    if(actual.dev!==st.dev||actual.ino!==st.ino)throw new Error("GS mapped index descriptor changed");
    mappedRuntime??=Promise.all([import("../scripts/legacy-archive/generated/native-index-search-linux.mjs"),import("./native-deployment.mjs")])
      .then(([{manifest},{openCheckedResident}])=>{
        if(manifest.semanticHash!==semanticHash||manifest.function!=="index_lookup_ordinal_compact"||
          manifest.input.fileRegion?.dynamic!==true||manifest.runtime.isolation?.kind!=="linux-seccomp-bpf")
          throw new Error("GS mapped bootstrap receipt mismatch");
        return {manifest,openCheckedResident};
      }).catch(error=>{mappedRuntime=undefined;throw error;});
    const {manifest,openCheckedResident}=await mappedRuntime;
    const current=fstatSync(lease,{bigint:true});
    if(current.dev!==st.dev||current.ino!==st.ino||current.size!==st.size||current.mtimeNs!==st.mtimeNs||
      current.ctimeNs!==st.ctimeNs&&current.nlink===st.nlink)
      throw new Error("GS mapped index changed during opening");
    session=openCheckedResident({imageFile:mappedImage,manifest},{fileDescriptor:lease,timeout,
      fileGeometry:{offset,records:rows*entryBytes/4}});
  }finally{closeSync(lease);}
  const stride=entryBytes/4;
  let closed=false,batches=0,queries=0,wireBytes=0;
  // One exchange planner owns both direct demands and prefix-routed
  // keys. Route the key bytes in their actual wire position, avoiding a
  // second hex decode and an object for each candidate.
  async function find(values,route){
    if(closed)throw new Error("Closed GS mapped index");
    if(!Array.isArray(values))throw new Error("Expected GS mapped index demands");
    session.assertStable();
    const result=new Array(values.length).fill(undefined);
    for(let base=0;base<values.length;base+=capacity){
      const extent=Math.min(capacity,values.length-base),frame=Buffer.alloc(44+extent*40),
        positions=route?new Uint32Array(extent):undefined;
      let count=0;
      for(let i=0;i<extent;i++){
        const value=values[base+i],key=route?value:value?.key,at=44+count*40;
        if(typeof key!=="string"||! /^[a-f0-9]{64}$/.test(key)){
          if(route)continue;
          throw new Error("Invalid GS mapped index demand");
        }
        frame.write(key,at,32,"hex");
        if(route){
          if(!route(frame,at))continue;
          positions[count]=i;
        }else{
          const {lo,hi}=value;
          if(!Number.isInteger(lo)||!Number.isInteger(hi)||lo<0||hi<lo||hi>rows)
            throw new Error("Invalid GS mapped index demand");
          frame.writeUInt32LE(lo,at+32);frame.writeUInt32LE(hi,at+36);
        }
        count++;
      }
      if(!count)continue;
      frame.writeBigUInt64LE(BigInt(mappedHeaderWords+count*mappedRequestWords),0);
      frame.writeBigUInt64LE(BigInt(rows*stride),8);
      frame.writeBigUInt64LE(BigInt(stride),16);
      frame.writeBigUInt64LE(BigInt(count),24);
      const wire=frame.subarray(0,44+count*40),{status,stdout}=await session.run(wire);
      batches++;queries+=count;wireBytes+=wire.length+16+stdout.length;
      if(status!==0||stdout.length!==count*4)throw new Error("GS mapped index execution rejected");
      for(let i=0;i<count;i++){
        const value=stdout.readUInt32LE(i*4);
        if(value>rows)throw new Error("GS mapped index returned an invalid ordinal");
        result[base+(positions?positions[i]:i)]=value?value-1:undefined;
      }
    }
    session.assertStable();
    return result;
  }
  return Object.freeze({pid:session.pid,manifest:session.manifest,capacity,
    findMany:values=>find(values),
    findKeys(values,route){
      if(typeof route!=="function")throw new Error("Expected GS mapped prefix router");
      return find(values,route);
    },
    stats:()=>({batches,queries,wireBytes,mappedFileBytes:rows*entryBytes,filePayloadCopies:0,
      requestCapacityBytes:(mappedHeaderWords+capacity*mappedRequestWords)*4}),
    close(){closed=true;return session.close();},
    abort(){closed=true;return session.abort();}});
}

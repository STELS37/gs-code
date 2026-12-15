// The packed window is borrowed by the source-owned GS search kernel.
// The host reads file bytes directly into the first 64 KiB. Only the
// request lanes are written by the kernel. There is no second key table.
import {kernelHex} from "./generated/native-index-search.mjs";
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

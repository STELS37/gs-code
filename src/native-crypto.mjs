// The SHA-256 and HMAC round algorithms are owned by selfhost/sha256.gs.
// This host ABI handles byte transport, message framing and digest state.
// No crypto-library hashing is used by this implementation.
import {kernelHex,initialWords,semanticHash} from "../scripts/legacy-archive/generated/native-sha256.mjs";
export const nativeSha256SemanticHash=semanticHash;
const blockBytes=64,hashBytes=32,maximumBytes=(1n<<61n)-1n,
  workspaceWords=initialWords.length,messageOffset=16,mutableWords=workspaceWords-64;
const fail=m=>{throw new Error("GS SHA-256: "+m);};
let kernel;
function getKernel(){
  if(kernel)return kernel;
  const memory=new WebAssembly.Memory({initial:1,maximum:1});
  const run=new WebAssembly.Instance(new WebAssembly.Module(Buffer.from(kernelHex,"hex")),{env:{memory}}).exports;
  const words=new DataView(memory.buffer),raw=new Uint8Array(memory.buffer),scratch=raw.subarray(0,mutableWords*4);
  initialWords.forEach((v,i)=>words.setUint32(i*4,v,true));
  return kernel={run,words,raw,scratch};
}
function bytes(value){
  if(!(value instanceof Uint8Array))fail("expected bytes");
  return Buffer.from(value.buffer,value.byteOffset,value.byteLength);
}
function initial(){return Uint32Array.from(initialWords.slice(0,8));}
function compress(state,data,start,end,mask){
  const {run,words,raw,scratch}=getKernel(),inputOffset=workspaceWords*4,
    blocksPerPage=Math.floor((raw.byteLength-inputOffset)/blockBytes);
  let staged=0;
  try{
    for(let i=0;i<8;i++)words.setUint32(i*4,state[i],true);
    if(mask===undefined){
      for(let at=start;at<end;){
        const count=Math.min(blocksPerPage,(end-at)/blockBytes),size=count*blockBytes;
        staged=Math.max(staged,size);raw.set(data.subarray(at,at+size),inputOffset);
        if(run.sha256_batch(workspaceWords+size/4,0,BigInt(count))!==1)fail("compression did not publish its region");
        at+=size;
      }
    }else{
      for(let at=start;at<end;at+=blockBytes){
        for(let i=0;i<16;i++)words.setUint32((messageOffset+i)*4,data.readUInt32BE(at+4*i),true);
        if(run.sha256_hmac_seed(workspaceWords,0,BigInt(mask))!==1)fail("compression did not publish its region");
      }
    }
    for(let i=0;i<8;i++)state[i]=words.getUint32(i*4,true);
  }finally{scratch.fill(0);raw.fill(0,inputOffset,inputOffset+staged);}
}
function createHashState(state=initial(),total=0n){
  let used=0,finished=false;
  const pending=Buffer.alloc(blockBytes);
  function clear(){pending.fill(0);state.fill(0);used=0;total=0n;finished=true;}
  function update(value){
    if(finished)fail("hash already finalized");
    const data=bytes(value),next=total+BigInt(data.length);
    if(next>maximumBytes)fail("message exceeds SHA-256 bit-length field");
    let at=0;
    try{
      if(used){
        const n=Math.min(blockBytes-used,data.length);
        data.copy(pending,used,0,n);used+=n;at=n;
        if(used===blockBytes){compress(state,pending,0,blockBytes);used=0;pending.fill(0);}
      }
      const end=at+Math.floor((data.length-at)/blockBytes)*blockBytes;
      if(end>at){compress(state,data,at,end);at=end;}
      if(at<data.length){data.copy(pending,0,at);used=data.length-at;}
      total=next;return api;
    }catch(error){clear();throw error;}
  }
  function digest(){
    if(finished)fail("hash already finalized");
    const tail=Buffer.alloc(used<56?64:128),result=Buffer.alloc(hashBytes);
    try{
      pending.copy(tail,0,0,used);tail[used]=128;tail.writeBigUInt64BE(total*8n,tail.length-8);
      compress(state,tail,0,tail.length);
      for(let i=0;i<8;i++)result.writeUInt32BE(state[i],i*4);
      return result;
    }finally{tail.fill(0);clear();}
  }
  const api=Object.freeze({update,digest,close:clear});
  return api;
}
export function createNativeSha256(){return createHashState();}
export function nativeSha256(data){
  const hash=createNativeSha256();
  try{return hash.update(data).digest();}finally{hash.close();}
}
export function createNativeHmacSha256(key){
  const source=bytes(key),normalized=source.length>64?nativeSha256(source):undefined,
    padded=Buffer.alloc(64),inner=initial(),outer=initial();
  let active,finished=false;
  try{
    (normalized??source).copy(padded);
    compress(inner,padded,0,64,0x36363636);
    compress(outer,padded,0,64,0x5c5c5c5c);
    active=createHashState(inner,64n);
  }catch(error){inner.fill(0);outer.fill(0);throw error;}
  finally{normalized?.fill(0);padded.fill(0);}
  function close(){finished=true;active.close();outer.fill(0);}
  function update(data){
    if(finished)fail("HMAC already finalized");
    try{active.update(data);return api;}catch(error){close();throw error;}
  }
  function digest(){
    if(finished)fail("HMAC already finalized");
    let value,final;
    try{
      value=active.digest();final=createHashState(outer,64n);
      return final.update(value).digest();
    }finally{value?.fill(0);final?.close();close();}
  }
  const api=Object.freeze({update,digest,close});
  return api;
}
export function nativeHmacSha256(key,data){
  const hmac=createNativeHmacSha256(key);
  try{return hmac.update(data).digest();}finally{hmac.close();}
}
// HKDF (RFC 5869) uses the same GS HMAC kernel for extraction and expansion.
// A missing salt is the standard 32-byte zero salt.
export function nativeHkdfSha256(ikm,{salt=Buffer.alloc(32),info=Buffer.alloc(0),length}={}){
  if(!Number.isSafeInteger(length)||length<0||length>255*hashBytes)fail("invalid HKDF output extent");
  const context=Buffer.from(bytes(info)),prk=nativeHmacSha256(salt,bytes(ikm)),out=Buffer.alloc(length);
  let previous=Buffer.alloc(0),offset=0;
  try{
    for(let i=1;offset<length;i++){
      const hmac=createNativeHmacSha256(prk);
      let next;
      try{next=hmac.update(previous).update(context).update(Buffer.from([i])).digest();}finally{hmac.close();}
      previous.fill(0);previous=next;
      const count=Math.min(hashBytes,length-offset);next.copy(out,offset,0,count);offset+=count;
    }
    return out;
  }catch(error){out.fill(0);throw error;}
  finally{previous.fill(0);prk.fill(0);}
}


// AES-256-GCM is authored in GS as an owned packed-word kernel. The
// byte adapter only frames public sizes and copies the result. This
// software backend is suitable for differential/portability work; it
// is not yet an independently audited production crypto provider.
import {kernelHex as aesGcmHex,semanticHash as aesGcmHash} from "../scripts/legacy-archive/generated/native-aes-gcm.mjs";
export const nativeAesGcmSemanticHash=aesGcmHash;
let gcmKernel;
function getGcmKernel(){
  if(!gcmKernel){
    const memory=new WebAssembly.Memory({initial:1});
    const run=new WebAssembly.Instance(new WebAssembly.Module(Buffer.from(aesGcmHex,"hex")),{env:{memory}}).exports;
    gcmKernel={memory,run,header:Number(run.gcm_header_words()),recordBytes:Number(run.gcm_record_bytes())};
  }
  return gcmKernel;
}
function gcmArena(kernel,count){
  const {memory,run}=kernel,missing=count*4-memory.buffer.byteLength;
  if(missing>0)memory.grow(Math.ceil(missing/65536));
  return {run,words:new Uint32Array(memory.buffer,0,count)};
}
function gcmBytes(value,name){
  if(!(value instanceof Uint8Array))throw new TypeError("GS AES-GCM: expected "+name+" bytes");
  return Buffer.from(value.buffer,value.byteOffset,value.byteLength);
}
function packWords(words,offset,bytes){
  // Padded suffix bytes remain zero; the workspace is cleared before use.
  const full=bytes.length-bytes.length%4;
  for(let at=0;at<full;at+=4)words[offset+at/4]=bytes.readUInt32BE(at);
  if(full<bytes.length){let word=0;for(let i=full;i<bytes.length;i++)word|=bytes[i]<<(24-8*(i-full));words[offset+full/4]=word>>>0;}
}
function unpackWords(words,offset,size){
  const out=Buffer.alloc(size),full=size-size%4;
  for(let at=0;at<full;at+=4)out.writeUInt32BE(words[offset+at/4],at);
  if(full<size){const word=words[offset+full/4];for(let i=full;i<size;i++)out[i]=word>>>(24-8*(i-full));}
  return out;
}
function gcmRecordShape(key,nonce,aad,data,tag,{header,recordBytes}){
  key=gcmBytes(key,"key");nonce=gcmBytes(nonce,"nonce");aad=gcmBytes(aad,"AAD");data=gcmBytes(data,"record");
  const decrypt=tag!==undefined;
  if(decrypt)tag=gcmBytes(tag,"tag");
  if(key.length!==32||nonce.length!==12||(decrypt&&tag.length!==16))
    throw new Error("GS AES-GCM: invalid key, nonce or tag extent");
  if(aad.length>recordBytes||data.length>recordBytes)
    throw new Error("GS AES-GCM: record exceeds compiled region extent");
  const an=aad.length,dn=data.length,ab=Math.ceil(an/16),db=Math.ceil(dn/16),base=header+4*ab,count=base+4*db;
  return {key,nonce,aad,data,tag,decrypt,header,ab,db,an,dn,base,count};
}
function fillGcmRecord(words,{key,nonce,aad,data,tag,decrypt,header,base}){
  words.fill(0);
  packWords(words,0,key);packWords(words,88,nonce);packWords(words,header,aad);packWords(words,base,data);
  if(decrypt)packWords(words,96,tag);
}
function readGcmRecord(words,{base,dn,decrypt},admitted){
  if(!admitted||words[100]!==1)throw new Error("GS AES-GCM: "+(decrypt?"authentication failed":"seal failed"));
  // Both machine projections authenticate ciphertext before running CTR.
  // No caller-visible plaintext is allocated on authentication failure.
  const output=unpackWords(words,base,dn);
  return decrypt?output:{ciphertext:output,tag:unpackWords(words,96,16)};
}
function transformGcm(key,nonce,aad,data,tag){
  const kernel=getGcmKernel(),shape=gcmRecordShape(key,nonce,aad,data,tag,kernel),
    {ab,db,count,decrypt}=shape,{words,run}=gcmArena(kernel,count);
  try{
    fillGcmRecord(words,shape);
    const result=(decrypt?run.aes256_gcm_open:run.aes256_gcm_seal)(count,0,BigInt(ab),BigInt(db),BigInt(shape.an),BigInt(shape.dn));
    return readGcmRecord(words,shape,result===1);
  }finally{words.fill(0);}
}

// The authenticated resident transport uses precisely the same byte
// framing and result projection as the synchronous WASM adapter.
// The owner supplies a verified, serial record transport; all crypto
// arithmetic remains inside its source-owned GS kernel.
export function bindNativeGcmRecordTransport(run,{header,recordBytes}){
  if(typeof run!=="function"||!Number.isSafeInteger(header)||header<104||
    !Number.isSafeInteger(recordBytes)||recordBytes<0)throw new Error("GS AES-GCM: invalid record transport");
  async function execute(key,nonce,aad,data,tag){
    const shape=gcmRecordShape(key,nonce,aad,data,tag,{header,recordBytes}),
      {count,ab,db,decrypt}=shape,frame=Buffer.alloc(48+4*count),
      words=new Uint32Array(frame.buffer,frame.byteOffset+48,count);
    let result;
    try{
      [count,ab,db,shape.an,shape.dn,decrypt?1:0].forEach((n,i)=>frame.writeBigUInt64LE(BigInt(n),8*i));
      fillGcmRecord(words,shape);
      result=await run(frame);
      if(result.status!==0||!(result.stdout instanceof Uint8Array)||result.stdout.length!==count*4)
        throw new Error("GS AES-GCM: resident record admission failed");
      // A Buffer can begin at an arbitrary byte offset. Decode into the
      // already allocated, aligned request region, not a second word array.
      Buffer.from(result.stdout.buffer,result.stdout.byteOffset,result.stdout.byteLength).copy(frame,48);
      return readGcmRecord(words,shape,true);
    }finally{frame.fill(0);result?.stdout?.fill(0);}
  }
  return Object.freeze({seal:(key,nonce,aad,data)=>execute(key,nonce,aad,data),
    open(key,nonce,aad,ciphertext,tag){
      if(tag===undefined)return Promise.reject(new Error("GS AES-GCM: authentication tag required"));
      return execute(key,nonce,aad,ciphertext,tag);
    }});
}
export function nativeAes256GcmSeal(key,nonce,aad,data){return transformGcm(key,nonce,aad,data);}
export function nativeAes256GcmOpen(key,nonce,aad,ciphertext,tag){
  if(tag===undefined)throw new Error("GS AES-GCM: authentication tag required");
  return transformGcm(key,nonce,aad,ciphertext,tag);
}


// One FIPS 202 permutation supplies all four SHA-3 digests and both XOFs.
// The source owns the state XOR, theta, rho, pi, chi and iota. This byte
// adapter owns the public rate, padding suffix and output framing.
import {kernelHex as keccakHex,initialWords as keccakInitialWords,semanticHash as keccakHash} from "../scripts/legacy-archive/generated/native-keccak.mjs";
export const nativeKeccakSemanticHash=keccakHash;
const keccakProfiles=Object.freeze({
  "sha3-224":Object.freeze({rate:144,digest:28,suffix:6}),
  "sha3-256":Object.freeze({rate:136,digest:32,suffix:6}),
  "sha3-384":Object.freeze({rate:104,digest:48,suffix:6}),
  "sha3-512":Object.freeze({rate:72,digest:64,suffix:6}),
  "shake128":Object.freeze({rate:168,suffix:31}),
  "shake256":Object.freeze({rate:136,suffix:31})
});
const keccakWords=keccakInitialWords.length,keccakInput=keccakWords-42;
let keccakKernel;
function getKeccakKernel(){
  if(!keccakKernel){
    const memory=new WebAssembly.Memory({initial:1,maximum:1});
    const run=new WebAssembly.Instance(new WebAssembly.Module(Buffer.from(keccakHex,"hex")),{env:{memory}}).exports;
    const view=new DataView(memory.buffer),arena=new Uint8Array(memory.buffer);
    keccakInitialWords.forEach((v,i)=>view.setUint32(i*4,v,true));
    keccakKernel={run,view,arena};
  }
  return keccakKernel;
}
function keccakTransform(state,data,start,end,rate){
  const {run,view,arena}=getKeccakKernel(),offset=keccakInput*4,
    capacity=Math.floor((arena.byteLength-offset)/rate);
  let staged=0;
  try{
    for(let i=0;i<50;i++)view.setUint32(i*4,state[i],true);
    if(data===undefined){
      if(run.keccak_permute(keccakWords,0)!==1)throw Error("GS Keccak: permutation did not publish");
    }else{
      for(let at=start;at<end;){
        const blocks=Math.min(capacity,(end-at)/rate),size=blocks*rate;
        staged=Math.max(staged,size);arena.set(data.subarray(at,at+size),offset);
        if(run.keccak_absorb_batch(Math.max(keccakWords,keccakInput+size/4),0,BigInt(blocks),BigInt(rate/4))!==1)
          throw Error("GS Keccak: absorption did not publish");
        at+=size;
      }
    }
    for(let i=0;i<50;i++)state[i]=view.getUint32(i*4,true);
  }finally{
    // Keep the generated public tables, erase the private state and input.
    arena.fill(0,0,110*4);arena.fill(0,offset,offset+staged);
  }
}
function createKeccakState(name){
  if(!Object.hasOwn(keccakProfiles,name))throw Error("GS Keccak: unknown standard profile");
  const {rate,digest:extent,suffix}=keccakProfiles[name],state=new Uint32Array(50),pending=Buffer.alloc(rate),
    output=Buffer.alloc(rate);
  let used=0,position=0,phase="absorb";
  function close(){state.fill(0);pending.fill(0);output.fill(0);used=position=0;phase="closed";}
  function update(value){
    if(phase!=="absorb")throw Error("GS Keccak: absorption already finalized");
    const data=bytes(value);let at=0;
    try{
      if(used){
        const n=Math.min(rate-used,data.length);
        data.copy(pending,used,0,n);used+=n;at=n;
        if(used===rate){keccakTransform(state,pending,0,rate,rate);used=0;pending.fill(0);}
      }
      const end=at+Math.floor((data.length-at)/rate)*rate;
      if(end>at){keccakTransform(state,data,at,end,rate);at=end;}
      if(at<data.length){data.copy(pending,0,at);used=data.length-at;}
      return api;
    }catch(error){close();throw error;}
  }
  function snapshotOutput(){
    for(let i=0;i<rate/4;i++)output.writeUInt32LE(state[i],4*i);
  }
  function squeeze(length){
    if(phase==="closed")throw Error("GS Keccak: already closed");
    if(!Number.isSafeInteger(length)||length<0)throw Error("GS Keccak: invalid output extent");
    if(extent!==undefined&&length!==extent)throw Error("GS Keccak: fixed digest extent");
    const out=Buffer.alloc(length);
    try{
      if(phase==="absorb"){
        pending[used]=suffix;pending[rate-1]^=128;
        keccakTransform(state,pending,0,rate,rate);pending.fill(0);used=0;
        snapshotOutput();position=0;phase="squeeze";
      }
      let at=0;
      while(at<length){
        if(position===rate){
          keccakTransform(state,undefined,0,0,rate);snapshotOutput();position=0;
        }
        const n=Math.min(rate-position,length-at);
        output.copy(out,at,position,position+n);at+=n;position+=n;
      }
      if(extent!==undefined)close();
      return out;
    }catch(error){out.fill(0);close();throw error;}
  }
  const api=Object.freeze({update,close,...(extent===undefined?{read:squeeze}:{digest:()=>squeeze(extent)})});
  return api;
}
export function createNativeSha3(bits=256){return createKeccakState("sha3-"+bits);}
export function nativeSha3(data,bits=256){
  const h=createNativeSha3(bits);
  try{return h.update(data).digest();}finally{h.close();}
}
export function createNativeShake(bits=256){return createKeccakState("shake"+bits);}
export function nativeShake(data,length,bits=256){
  const h=createNativeShake(bits);
  try{return h.update(data).read(length);}finally{h.close();}
}


// FIPS 203 packed coefficient kernel. Protocol orchestration below
// composes these operations with the existing source-owned SHA-3/SHAKE.
import {kernelHex as mlkemPolynomialHex,initialWords as mlkemInitialWords,semanticHash as mlkemPolynomialHash} from "../scripts/legacy-archive/generated/native-mlkem-polynomial.mjs";
export const nativeMlKemPolynomialSemanticHash=mlkemPolynomialHash;
let mlkemPolynomialKernel;
function getMlKemPolynomialKernel(){
  if(!mlkemPolynomialKernel){
    const memory=new WebAssembly.Memory({initial:1,maximum:1}),
      run=new WebAssembly.Instance(new WebAssembly.Module(Buffer.from(mlkemPolynomialHex,"hex")),{env:{memory}}).exports,
      view=new DataView(memory.buffer),arena=new Uint8Array(memory.buffer,0,512*2);
    mlkemInitialWords.forEach((v,i)=>view.setUint16(i*2,v,true));
    mlkemPolynomialKernel={run,view,arena};
  }
  return mlkemPolynomialKernel;
}
function fieldCoefficients(value,limit,ArrayType,name){
  if(!(Array.isArray(value)||value instanceof Uint16Array||value instanceof Uint32Array)||value.length!==256)
    throw Error("GS "+name+" polynomial: expected 256 canonical coefficients");
  const a=new ArrayType(256);
  try{
    for(let i=0;i<a.length;i++){
      const v=value[i];
      if(!Number.isInteger(v)||v<0||v>=limit)throw Error("GS "+name+" polynomial: coefficient outside the field");
      a[i]=v;
    }
    return a;
  }catch(error){a.fill(0);throw error;}
}
// Both FIPS rings share the same packed physical dot-product ABI.
// Operands are canonical private arrays created by the protocol kernels;
// no temporary polynomial or per-column result leaves the GS region.
function packedFieldDot(kernel,operation,initial,width,ArrayType,left,right){
  const count=left.length,base=initial.length,extent=base+512*count;
  if(!count||right.length!==count||extent*width>kernel.view.byteLength)
    throw Error("GS cryptography: invalid field dot-product extent");
  const staging=new Uint8Array(kernel.view.buffer,kernel.view.byteOffset+base*width,512*count*width);
  try{
    for(let column=0;column<count;column++){
      const a=left[column],b=right[column];
      if(a.length!==256||b.length!==256)throw Error("GS cryptography: invalid field operand extent");
      const x=(base+256*column)*width,y=(base+256*(count+column))*width;
      if(width===2)for(let i=0;i<256;i++){
        kernel.view.setUint16(x+2*i,a[i],true);kernel.view.setUint16(y+2*i,b[i],true);
      }else for(let i=0;i<256;i++){
        kernel.view.setUint32(x+4*i,a[i],true);kernel.view.setUint32(y+4*i,b[i],true);
      }
    }
    if(kernel.run[operation](extent,0,BigInt(count))!==1)throw Error("GS cryptography: field dot product did not publish");
    const result=new ArrayType(256);
    if(width===2)for(let i=0;i<256;i++)result[i]=kernel.view.getUint16(i*2,true);
    else for(let i=0;i<256;i++)result[i]=kernel.view.getUint32(i*4,true);
    return result;
  }finally{staging.fill(0);kernel.arena.fill(0);}
}
function mlkemCoefficients(value,limit=3329){return fieldCoefficients(value,limit,Uint16Array,"ML-KEM");}
function mlkemPolynomialOperation(operation,first,second,parameter,limit=3329){
  const a=mlkemCoefficients(first,limit);
  let b,kernel;
  try{
    if(second!==undefined)b=mlkemCoefficients(second);
    kernel=getMlKemPolynomialKernel();
    for(let i=0;i<256;i++){
      kernel.view.setUint16(i*2,a[i],true);
      if(b)kernel.view.setUint16((256+i)*2,b[i],true);
    }
    if(kernel.run[operation](mlkemInitialWords.length,0,...(parameter===undefined?[]:[BigInt(parameter)]))!==1)
      throw Error("GS ML-KEM polynomial: arithmetic did not publish");
    const result=new Uint16Array(256);
    for(let i=0;i<256;i++)result[i]=kernel.view.getUint16(i*2,true);
    return result;
  }finally{a.fill(0);b?.fill(0);kernel?.arena.fill(0);}
}
export function nativeMlKemNtt(poly){return mlkemPolynomialOperation("mlkem_forward",poly);}
export function nativeMlKemInverseNtt(poly){return mlkemPolynomialOperation("mlkem_inverse",poly);}
export function nativeMlKemMultiplyNtts(a,b){
  if(b===undefined)throw Error("GS ML-KEM polynomial: second operand required");
  return mlkemPolynomialOperation("mlkem_multiply_ntts",a,b);
}
export function nativeMlKemPolynomialMultiply(a,b){
  if(b===undefined)throw Error("GS ML-KEM polynomial: second operand required");
  return mlkemPolynomialOperation("mlkem_multiply",a,b);
}


// Standard ML-KEM profiles. The host composition owns fixed protocol
// geometry, public matrix rejection sampling and byte packing; secret
// polynomial arithmetic, rounding, CBD and all hashes execute GS kernels.
// These software implementations have not been independently audited for
// side channels. Entropy comes from the standard host random provider.
import {randomBytes,timingSafeEqual} from "node:crypto";
const mlkemProfiles=Object.freeze({
  512:Object.freeze({k:2,eta1:3,eta2:2,du:10,dv:4}),
  768:Object.freeze({k:3,eta1:2,eta2:2,du:10,dv:4}),
  1024:Object.freeze({k:4,eta1:2,eta2:2,du:11,dv:5})
});
function mlkemProfile(set){
  if(!Number.isInteger(set)||!Object.hasOwn(mlkemProfiles,set))throw Error("GS ML-KEM: unknown parameter set");
  const p=mlkemProfiles[set];return {...p,ekBytes:384*p.k+32,dkBytes:768*p.k+96,ctBytes:32*(p.du*p.k+p.dv)};
}
function mlkemExtent(value,size,name){
  if(!(value instanceof Uint8Array)||value.length!==size)throw Error("GS ML-KEM: invalid "+name+" extent");
  return Buffer.from(value);
}
function cryptoScope(fn){
  const scratch=new Set(),own=value=>{scratch.add(value);return value;};
  try{return fn(own);}finally{for(const value of scratch)value.fill(0);}
}
function packCoefficients(poly,bits){
  const out=Buffer.alloc(32*bits);let accumulator=0,count=0,at=0;
  for(let i=0;i<256;i++){
    accumulator|=poly[i]<<count;count+=bits;
    while(count>=8){out[at++]=accumulator&255;accumulator>>>=8;count-=8;}
  }
  return out;
}
function unpackCoefficients(data,bits,ArrayType=Uint16Array){
  const poly=new ArrayType(256);let accumulator=0,count=0,at=0;
  for(let i=0;i<256;i++){
    while(count<bits){accumulator|=data[at++]<<count;count+=8;}
    poly[i]=accumulator&((1<<bits)-1);accumulator>>>=bits;count-=bits;
  }
  return poly;
}
function mlkemDecodeVector(data,k,own){
  const result=[];let invalid=0;
  for(let i=0;i<k;i++){
    const p=own(unpackCoefficients(data.subarray(384*i,384*(i+1)),12));
    for(const x of p)invalid|=(3328-x)>>>31;
    result.push(p);
  }
  if(invalid)throw Error("GS ML-KEM: noncanonical encoded field coefficient");
  return result;
}
function mlkemEncodeVector(v,own){return Buffer.concat(v.map(p=>own(packCoefficients(p,12))));}
function mlkemSampleMatrix(rho,i,j){
  const xof=createNativeShake(128),p=new Uint16Array(256);let at=0;
  try{
    xof.update(rho).update(Buffer.from([j,i]));
    while(at<256){
      const block=xof.read(168);
      try{
        for(let n=0;n<168&&at<256;n+=3){
          const a=block[n]|((block[n+1]&15)<<8),b=(block[n+1]>>>4)|(block[n+2]<<4);
          if(a<3329)p[at++]=a;
          if(b<3329&&at<256)p[at++]=b;
        }
      }finally{block.fill(0);}
    }
    return p;
  }catch(error){p.fill(0);throw error;}finally{xof.close();}
}
function mlkemSampleNoise(seed,nonce,eta,own){
  const prf=createNativeShake(256);
  let raw;
  try{
    raw=prf.update(seed).update(Buffer.from([nonce])).read(64*eta);
    const input=own(new Uint16Array(256));input.set(raw);
    return own(mlkemPolynomialOperation("mlkem_noise",own(new Uint16Array(256)),input,eta));
  }finally{raw?.fill(0);prf.close();}
}
function mlkemVectorProduct(k,left,right,own){
  const row=Array.from({length:k},(_,j)=>left(j));
  return own(packedFieldDot(getMlKemPolynomialKernel(),"mlkem_dot",mlkemInitialWords,2,Uint16Array,row,right));
}
function mlkemCompress(p,bits,own){
  return own(mlkemPolynomialOperation("mlkem_compress_poly",p,undefined,bits));
}
function mlkemDecompress(p,bits,own){
  return own(mlkemPolynomialOperation("mlkem_decompress_poly",p,undefined,bits,1<<bits));
}
function mlkemEncryptionKey(ek,p,own){
  return {t:mlkemDecodeVector(ek,p.k,own),rho:ek.subarray(384*p.k)};
}
function mlkemPkeEncrypt(ek,m,r,p,own){
  const {t,rho}=mlkemEncryptionKey(ek,p,own),y=[],e1=[];
  for(let i=0;i<p.k;i++)y.push(own(nativeMlKemNtt(mlkemSampleNoise(r,i,p.eta1,own))));
  for(let i=0;i<p.k;i++)e1.push(mlkemSampleNoise(r,p.k+i,p.eta2,own));
  const e2=mlkemSampleNoise(r,2*p.k,p.eta2,own),encoded=[];
  for(let i=0;i<p.k;i++){
    const product=mlkemVectorProduct(p.k,j=>own(mlkemSampleMatrix(rho,j,i)),y,own);
    const u=own(mlkemPolynomialOperation("mlkem_poly_add",own(nativeMlKemInverseNtt(product)),e1[i]));
    encoded.push(own(packCoefficients(mlkemCompress(u,p.du,own),p.du)));
  }
  const product=mlkemVectorProduct(p.k,j=>t[j],y,own),v0=own(nativeMlKemInverseNtt(product));
  const v1=own(mlkemPolynomialOperation("mlkem_poly_add",v0,e2));
  const message=mlkemDecompress(own(unpackCoefficients(m,1)),1,own);
  const v=own(mlkemPolynomialOperation("mlkem_poly_add",v1,message));
  encoded.push(own(packCoefficients(mlkemCompress(v,p.dv,own),p.dv)));
  return Buffer.concat(encoded);
}
function mlkemPkeDecrypt(secret,c,p,own){
  const s=mlkemDecodeVector(secret,p.k,own),u=[];
  for(let i=0;i<p.k;i++){
    const start=32*p.du*i,decoded=own(unpackCoefficients(c.subarray(start,start+32*p.du),p.du));
    u.push(own(nativeMlKemNtt(mlkemDecompress(decoded,p.du,own))));
  }
  const v=mlkemDecompress(own(unpackCoefficients(c.subarray(32*p.du*p.k),p.dv)),p.dv,own);
  const product=mlkemVectorProduct(p.k,j=>s[j],u,own);
  const w=own(mlkemPolynomialOperation("mlkem_poly_sub",v,own(nativeMlKemInverseNtt(product))));
  return packCoefficients(mlkemCompress(w,1,own),1);
}
// The seed is the owner's 64-byte d||z. This deterministic entry
// supports reproducible key import and independent conformance vectors.
export function nativeMlKemKeyGenFromSeed(seed,set=768){
  const p=mlkemProfile(set);
  return cryptoScope(own=>{
    const dz=own(mlkemExtent(seed,64,"key seed")),input=own(Buffer.concat([dz.subarray(0,32),Buffer.from([p.k])])),
      expanded=own(nativeSha3(input,512)),rho=expanded.subarray(0,32),sigma=expanded.subarray(32),s=[],e=[],t=[];
    for(let i=0;i<p.k;i++)s.push(own(nativeMlKemNtt(mlkemSampleNoise(sigma,i,p.eta1,own))));
    for(let i=0;i<p.k;i++)e.push(own(nativeMlKemNtt(mlkemSampleNoise(sigma,p.k+i,p.eta1,own))));
    for(let i=0;i<p.k;i++){
      const product=mlkemVectorProduct(p.k,j=>own(mlkemSampleMatrix(rho,i,j)),s,own);
      t.push(own(mlkemPolynomialOperation("mlkem_poly_add",product,e[i])));
    }
    const publicKey=Buffer.concat([own(mlkemEncodeVector(t,own)),rho]);
    const privateKey=Buffer.concat([own(mlkemEncodeVector(s,own)),publicKey,own(nativeSha3(publicKey)),dz.subarray(32)]);
    return {publicKey,privateKey};
  });
}
export function nativeMlKemKeyGen(set=768){
  const seed=randomBytes(64);
  try{return nativeMlKemKeyGenFromSeed(seed,set);}finally{seed.fill(0);}
}
// Deterministic encapsulation is exposed for test-vector reproduction.
export function nativeMlKemEncapsulateFromSeed(publicKey,entropy,set=768){
  const p=mlkemProfile(set);
  return cryptoScope(own=>{
    const ek=own(mlkemExtent(publicKey,p.ekBytes,"public key")),m=own(mlkemExtent(entropy,32,"encapsulation entropy"));
    const expanded=own(nativeSha3(own(Buffer.concat([m,own(nativeSha3(ek))])),512));
    const ciphertext=mlkemPkeEncrypt(ek,m,expanded.subarray(32),p,own);
    return {ciphertext,sharedSecret:Buffer.from(expanded.subarray(0,32))};
  });
}
export function nativeMlKemEncapsulate(publicKey,set=768){
  const entropy=randomBytes(32);
  try{return nativeMlKemEncapsulateFromSeed(publicKey,entropy,set);}finally{entropy.fill(0);}
}
export function nativeMlKemDecapsulate(privateKey,ciphertext,set=768){
  const p=mlkemProfile(set);
  return cryptoScope(own=>{
    const dk=own(mlkemExtent(privateKey,p.dkBytes,"private key")),c=own(mlkemExtent(ciphertext,p.ctBytes,"ciphertext"));
    const secret=dk.subarray(0,384*p.k),ek=dk.subarray(384*p.k,768*p.k+32),
      h=dk.subarray(768*p.k+32,768*p.k+64),z=dk.subarray(768*p.k+64);
    if(!timingSafeEqual(h,own(nativeSha3(ek))))throw Error("GS ML-KEM: private key integrity mismatch");
    const m=own(mlkemPkeDecrypt(secret,c,p,own)),expanded=own(nativeSha3(own(Buffer.concat([m,h])),512));
    const fallback=own(nativeShake(own(Buffer.concat([z,c])),32,256));
    const check=own(mlkemPkeEncrypt(ek,m,expanded.subarray(32),p,own));
    // Constant-time library comparison and mask selection. No rejection
    // flag is returned; this alone is not a whole-runtime timing proof.
    const mask=-Number(timingSafeEqual(c,check)),sharedSecret=Buffer.alloc(32);
    for(let i=0;i<32;i++)sharedSecret[i]=(expanded[i]&mask)|(fallback[i]&~mask);
    return sharedSecret;
  });
}


// The FIPS 204 arithmetic uses the existing owned-record compiler and
// the exact high word of an unsigned multiplication. The pure ML-DSA
// protocol below shares packing, scratch lifetimes and row execution
// with ML-KEM; the host supplies entropy and protocol composition.
import {kernelHex as mldsaPolynomialHex,initialWords as mldsaInitialWords,semanticHash as mldsaPolynomialHash} from "../scripts/legacy-archive/generated/native-mldsa-polynomial.mjs";
export const nativeMlDsaPolynomialSemanticHash=mldsaPolynomialHash;
let mldsaPolynomialKernel;
function getMlDsaPolynomialKernel(){
  if(!mldsaPolynomialKernel){
    const memory=new WebAssembly.Memory({initial:1,maximum:1}),
      run=new WebAssembly.Instance(new WebAssembly.Module(Buffer.from(mldsaPolynomialHex,"hex")),{env:{memory}}).exports,
      view=new DataView(memory.buffer),arena=new Uint8Array(memory.buffer,0,512*4);
    mldsaInitialWords.forEach((v,i)=>view.setUint32(i*4,v,true));
    mldsaPolynomialKernel={run,view,arena};
  }
  return mldsaPolynomialKernel;
}
function mldsaPolynomialOperation(operation,first,second,parameter){
  const a=fieldCoefficients(first,8380417,Uint32Array,"ML-DSA");
  let b,kernel;
  try{
    if(second!==undefined)b=fieldCoefficients(second,8380417,Uint32Array,"ML-DSA");
    kernel=getMlDsaPolynomialKernel();
    for(let i=0;i<256;i++){
      kernel.view.setUint32(i*4,a[i],true);
      if(b)kernel.view.setUint32((256+i)*4,b[i],true);
    }
    if(kernel.run[operation](mldsaInitialWords.length,0,...(parameter===undefined?[]:[BigInt(parameter)]))!==1)
      throw Error("GS ML-DSA polynomial: arithmetic did not publish");
    if(operation==="mldsa_norm")return kernel.view.getUint32(256*4,true);
    const out=new Uint32Array(256);
    for(let i=0;i<256;i++)out[i]=kernel.view.getUint32(i*4,true);
    return out;
  }finally{a.fill(0);b?.fill(0);kernel?.arena.fill(0);}
}
export function nativeMlDsaNtt(poly){return mldsaPolynomialOperation("mldsa_forward",poly);}
export function nativeMlDsaInverseNtt(poly){return mldsaPolynomialOperation("mldsa_inverse",poly);}
export function nativeMlDsaMultiplyNtts(a,b){
  if(b===undefined)throw Error("GS ML-DSA polynomial: second operand required");
  return mldsaPolynomialOperation("mldsa_multiply_ntts",a,b);
}
export function nativeMlDsaPolynomialMultiply(a,b){
  if(b===undefined)throw Error("GS ML-DSA polynomial: second operand required");
  return mldsaPolynomialOperation("mldsa_multiply",a,b);
}


// FIPS 204 pure ML-DSA. The host composes the source-owned field,
// coefficient transforms and SHAKE kernels. Wire encoding and rejection
// sampling are explicit protocol operations, not host signature calls.
const dsaQ=8380417;
const dsaProfiles=Object.freeze({
  44:Object.freeze({k:4,l:4,eta:2,tau:39,beta:78,gamma1:131072,gamma2:95232,omega:80,challengeBytes:32}),
  65:Object.freeze({k:6,l:5,eta:4,tau:49,beta:196,gamma1:524288,gamma2:261888,omega:55,challengeBytes:48}),
  87:Object.freeze({k:8,l:7,eta:2,tau:60,beta:120,gamma1:524288,gamma2:261888,omega:75,challengeBytes:64})
});
function dsaProfile(set){
  if(!Number.isInteger(set)||!Object.hasOwn(dsaProfiles,set))throw Error("GS ML-DSA: unknown parameter set");
  const p=dsaProfiles[set],etaBits=p.eta===2?3:4,zBits=p.gamma1===131072?18:20,wBits=p.gamma2===95232?6:4;
  return {...p,etaBits,zBits,wBits,pkBytes:32+320*p.k,
    skBytes:128+32*etaBits*(p.l+p.k)+416*p.k,
    sigBytes:p.challengeBytes+32*zBits*p.l+p.omega+p.k};
}
function dsaBytes(value,extent,name){
  if(!(value instanceof Uint8Array)||extent!==undefined&&value.length!==extent)
    throw Error("GS ML-DSA: invalid "+name+" extent");
  return Buffer.from(value);
}
function dsaShake(parts,length){
  const h=createNativeShake(256);
  try{for(const p of parts)h.update(p);return h.read(length);}finally{h.close();}
}
function dsaMessage(tr,message,context){
  const m=bytes(message),ctx=bytes(context);
  if(ctx.length>255)throw Error("GS ML-DSA: context exceeds 255 bytes");
  return dsaShake([tr,Buffer.from([0,ctx.length]),ctx,m],64);
}
function dsaNonce(n){
  if(!Number.isInteger(n)||n<0||n>65535)throw Error("GS ML-DSA: nonce extent exhausted");
  const b=Buffer.alloc(2);b.writeUInt16LE(n);return b;
}
function dsaCanonical(n){return n+(n<0?dsaQ:0);}
function dsaCentered(n){return n>(dsaQ-1)/2?n-dsaQ:n;}
function dsaSampleMatrix(rho,i,j,own){
  const h=createNativeShake(128),out=own(new Uint32Array(256));let at=0;
  try{
    h.update(rho).update(Buffer.from([j,i]));
    while(at<256){
      const block=own(h.read(168));
      for(let n=0;n<168&&at<256;n+=3){
        const x=block[n]|block[n+1]<<8|(block[n+2]&127)<<16;
        if(x<dsaQ)out[at++]=x;
      }
    }
    return out;
  }finally{h.close();}
}
function dsaSampleSmall(seed,nonce,eta,own){
  const h=createNativeShake(256),out=own(new Uint32Array(256));let at=0;
  try{
    h.update(seed).update(dsaNonce(nonce));
    while(at<256){
      const block=own(h.read(136));
      for(const b of block){
        for(const x of [b&15,b>>>4]){
          if(eta===2?x<15:x<9){
            out[at++]=dsaCanonical(eta-(eta===2?x%5:x));
            if(at===256)return out;
          }
        }
      }
    }
    return out;
  }finally{h.close();}
}
function dsaChallenge(seed,tau,own){
  const h=createNativeShake(256),out=own(new Uint32Array(256));
  try{
    h.update(seed);let signs=own(h.read(8)).readBigUInt64LE();
    for(let i=256-tau;i<256;i++){
      let j;do{j=h.read(1)[0];}while(j>i);
      out[i]=out[j];out[j]=(signs&1n)?dsaQ-1:1;signs>>=1n;
    }
    return own(nativeMlDsaNtt(out));
  }finally{h.close();}
}
function dsaMatrix(rho,p,own){
  return Array.from({length:p.k},(_,i)=>Array.from({length:p.l},(_,j)=>dsaSampleMatrix(rho,i,j,own)));
}
function dsaTransform(name,a,own,b,param){return own(mldsaPolynomialOperation(name,a,b,param));}
function dsaAdd(a,b,own){return dsaTransform("mldsa_poly_add",a,own,b);}
function dsaSub(a,b,own){return dsaTransform("mldsa_poly_sub",a,own,b);}
function dsaNtt(a,own){return own(nativeMlDsaNtt(a));}
function dsaInv(a,own){return own(nativeMlDsaInverseNtt(a));}
function dsaProduct(a,b,own){return own(nativeMlDsaMultiplyNtts(a,b));}
function dsaMatrixVector(matrix,v,own){
  const kernel=getMlDsaPolynomialKernel();
  return matrix.map(row=>own(packedFieldDot(kernel,"mldsa_dot",mldsaInitialWords,4,Uint32Array,row,v)));
}
function dsaSignedPack(poly,bound,width,own){
  const values=own(Uint32Array.from(poly,n=>bound-dsaCentered(n)));
  return own(packCoefficients(values,width));
}
function dsaSignedUnpack(data,bound,width,maximum,own){
  const values=own(unpackCoefficients(data,width,Uint32Array));let bad=0;
  for(let i=0;i<256;i++){bad|=(maximum-values[i])>>>31;values[i]=dsaCanonical(bound-values[i]);}
  if(bad)throw Error("GS ML-DSA: noncanonical secret coefficient");
  return values;
}
function dsaPackVector(v,width,own){return own(Buffer.concat(v.map(poly=>own(packCoefficients(poly,width)))));}
function dsaSecret(sk,p,own){
  const rho=sk.subarray(0,32),key=sk.subarray(32,64),tr=sk.subarray(64,128);
  let at=128;
  function vector(count,bound,width,max){
    return Array.from({length:count},()=>{
      const n=32*width,poly=dsaSignedUnpack(sk.subarray(at,at+n),bound,width,max,own);at+=n;return poly;
    });
  }
  const s1=vector(p.l,p.eta,p.etaBits,2*p.eta),s2=vector(p.k,p.eta,p.etaBits,2*p.eta),
    t0=vector(p.k,4096,13,8191);
  return {rho,key,tr,s1:s1.map(a=>dsaNtt(a,own)),s2:s2.map(a=>dsaNtt(a,own)),t0:t0.map(a=>dsaNtt(a,own))};
}
function dsaMask(seed,nonce,p,own){
  const encoded=own(dsaShake([seed,dsaNonce(nonce)],32*p.zBits));
  return dsaSignedUnpack(encoded,p.gamma1,p.zBits,2*p.gamma1-1,own);
}
function dsaNormExceeded(v,bound){
  let bad=0;
  for(const a of v)bad|=mldsaPolynomialOperation("mldsa_norm",a,undefined,bound);
  return bad!==0;
}
function dsaEncodeHints(hints,p,own){
  const out=own(Buffer.alloc(p.omega+p.k));let at=0;
  for(let i=0;i<p.k;i++){
    for(let j=0;j<256;j++)if(hints[i][j]){
      if(at===p.omega)return undefined;
      out[at++]=j;
    }
    out[p.omega+i]=at;
  }
  return out;
}
function dsaDecodeHints(bytes,p,own){
  const h=[];let at=0;
  for(let i=0;i<p.k;i++){
    const end=bytes[p.omega+i];
    if(end<at||end>p.omega)return undefined;
    const poly=own(new Uint32Array(256));let previous=-1;
    for(;at<end;at++){
      const j=bytes[at];if(j<=previous)return undefined;
      poly[j]=1;previous=j;
    }
    h.push(poly);
  }
  for(;at<p.omega;at++)if(bytes[at]!==0)return undefined;
  return h;
}
export function nativeMlDsaKeyGenFromSeed(seed,set=65){
  const p=dsaProfile(set);
  return cryptoScope(own=>{
    const xi=own(dsaBytes(seed,32,"key seed")),expanded=own(dsaShake([xi,Buffer.from([p.k,p.l])],128)),
      rho=expanded.subarray(0,32),noise=expanded.subarray(32,96),key=expanded.subarray(96),
      matrix=dsaMatrix(rho,p,own);
    const s1=Array.from({length:p.l},(_,i)=>dsaSampleSmall(noise,i,p.eta,own)),
      s2=Array.from({length:p.k},(_,i)=>dsaSampleSmall(noise,p.l+i,p.eta,own));
    const product=dsaMatrixVector(matrix,s1.map(a=>dsaNtt(a,own)),own),
      t=product.map((a,i)=>dsaAdd(dsaInv(a,own),s2[i],own)),
      t1=t.map(a=>dsaTransform("mldsa_power_high_poly",a,own)),
      t0=t.map(a=>dsaTransform("mldsa_power_low_poly",a,own));
    const publicKey=Buffer.concat([rho,dsaPackVector(t1,10,own)]),
      tr=own(dsaShake([publicKey],64));
    const privateKey=Buffer.concat([rho,key,tr,
      ...s1.map(a=>dsaSignedPack(a,p.eta,p.etaBits,own)),
      ...s2.map(a=>dsaSignedPack(a,p.eta,p.etaBits,own)),
      ...t0.map(a=>dsaSignedPack(a,4096,13,own))]);
    return {publicKey,privateKey};
  });
}
export function nativeMlDsaKeyGen(set=65){
  const seed=randomBytes(32);
  try{return nativeMlDsaKeyGenFromSeed(seed,set);}finally{seed.fill(0);}
}
export function nativeMlDsaSignFromRandomness(privateKey,message,randomness,set=65,{context=Buffer.alloc(0)}={}){
  const p=dsaProfile(set);
  return cryptoScope(own=>{
    const sk=own(dsaBytes(privateKey,p.skBytes,"private key")),rnd=own(dsaBytes(randomness,32,"signing randomness")),
      secret=dsaSecret(sk,p,own),matrix=dsaMatrix(secret.rho,p,own),
      mu=own(dsaMessage(secret.tr,message,context)),maskSeed=own(dsaShake([secret.key,rnd,mu],64));
    for(let nonce=0;nonce<=65536-p.l;nonce+=p.l){
      const signature=cryptoScope(local=>{
        const y=Array.from({length:p.l},(_,i)=>dsaMask(maskSeed,nonce+i,p,local)),
          w=dsaMatrixVector(matrix,y.map(a=>dsaNtt(a,local)),local).map(a=>dsaInv(a,local)),
          w1=w.map(a=>dsaTransform("mldsa_high_poly",a,local,undefined,p.gamma2)),
          challenge=local(dsaShake([mu,dsaPackVector(w1,p.wBits,local)],p.challengeBytes)),
          c=dsaChallenge(challenge,p.tau,local);
        const z=y.map((a,i)=>dsaAdd(a,dsaInv(dsaProduct(c,secret.s1[i],local),local),local)),
          r=w.map((a,i)=>dsaSub(a,dsaInv(dsaProduct(c,secret.s2[i],local),local),local)),
          low=r.map(a=>dsaTransform("mldsa_low_poly",a,local,undefined,p.gamma2));
        const zBad=dsaNormExceeded(z,p.gamma1-p.beta),rBad=dsaNormExceeded(low,p.gamma2-p.beta);
        if(zBad||rBad)return undefined;
        const ct=secret.t0.map(a=>dsaInv(dsaProduct(c,a,local),local));
        if(dsaNormExceeded(ct,p.gamma2))return undefined;
        const hint=r.map((a,i)=>dsaTransform("mldsa_hint_poly",dsaAdd(a,ct[i],local),local,a,p.gamma2)),
          encoded=dsaEncodeHints(hint,p,local);
        if(encoded===undefined)return undefined;
        return Buffer.concat([challenge,...z.map(a=>dsaSignedPack(a,p.gamma1,p.zBits,local)),encoded]);
      });
      if(signature!==undefined)return signature;
    }
    throw Error("GS ML-DSA: signing nonce extent exhausted");
  });
}
export function nativeMlDsaSign(privateKey,message,set=65,options={}){
  const rnd=randomBytes(32);
  try{return nativeMlDsaSignFromRandomness(privateKey,message,rnd,set,options);}finally{rnd.fill(0);}
}
export function nativeMlDsaVerify(publicKey,message,signature,set=65,{context=Buffer.alloc(0)}={}){
  const p=dsaProfile(set);
  if(!(publicKey instanceof Uint8Array)||publicKey.length!==p.pkBytes||
     !(signature instanceof Uint8Array)||signature.length!==p.sigBytes)return false;
  return cryptoScope(own=>{
    const pk=own(Buffer.from(publicKey)),sig=own(Buffer.from(signature)),rho=pk.subarray(0,32),challenge=sig.subarray(0,p.challengeBytes),
      z=[],t1=[];
    let at=p.challengeBytes;
    for(let i=0;i<p.l;i++){const n=32*p.zBits;z.push(dsaSignedUnpack(sig.subarray(at,at+n),p.gamma1,p.zBits,2*p.gamma1-1,own));at+=n;}
    const h=dsaDecodeHints(sig.subarray(at),p,own);
    if(h===undefined||dsaNormExceeded(z,p.gamma1-p.beta))return false;
    for(let i=0;i<p.k;i++)t1.push(own(unpackCoefficients(pk.subarray(32+320*i,32+320*(i+1)),10,Uint32Array)));
    const matrix=dsaMatrix(rho,p,own),tr=own(dsaShake([pk],64)),mu=own(dsaMessage(tr,message,context)),
      c=dsaChallenge(challenge,p.tau,own),az=dsaMatrixVector(matrix,z.map(a=>dsaNtt(a,own)),own);
    const w1=az.map((a,i)=>{
      const t=dsaNtt(dsaTransform("mldsa_scale_public",t1[i],own),own),
        w=dsaInv(dsaSub(a,dsaProduct(c,t,own),own),own);
      return dsaTransform("mldsa_use_hint_poly",w,own,h[i],p.gamma2);
    });
    const expected=own(dsaShake([mu,dsaPackVector(w1,p.wBits,own)],p.challengeBytes));
    return timingSafeEqual(challenge,expected);
  });
}


// The native SHA protocol owns all padding, HMAC normalization and
// HKDF expansion. The adapter sends one byte frame and receives only
// the verified packed output span; no chaining value crosses the ABI.
export function bindNativeSha256RecordTransport(run,{header,capacityBytes,workspace}){
  if(typeof run!=="function"||!Number.isSafeInteger(header)||header<192||
     !Number.isSafeInteger(capacityBytes)||capacityBytes<4*header||
     !Array.isArray(workspace)||workspace.length!==96)fail("invalid resident SHA transport");
  const seed=Uint32Array.from(workspace);
  async function execute(mode,key,data,info,length){
    key=bytes(key);data=bytes(data);info=bytes(info);
    if(!Number.isSafeInteger(length)||length<0||length>255*hashBytes)
      fail("invalid HKDF output extent");
    const words=n=>Math.ceil(n/4),keyBase=header+words(length),
      dataBase=keyBase+words(key.length),infoBase=dataBase+words(data.length)+8,
      count=infoBase+words(info.length+1);
    if(count*4>capacityBytes)fail("resident SHA record exceeds arena capacity");
    const frame=Buffer.alloc(48+4*count);
    try{
      [count,mode,key.length,data.length,info.length,length].forEach((n,i)=>frame.writeBigUInt64LE(BigInt(n),8*i));
      for(let i=0;i<seed.length;i++)frame.writeUInt32LE(seed[i],48+4*i);
      key.copy(frame,48+4*keyBase);data.copy(frame,48+4*dataBase);info.copy(frame,48+4*infoBase);
      const result=await run(frame);
      if(result.status!==0||!(result.stdout instanceof Uint8Array)||result.stdout.length!==length){
        result.stdout?.fill(0);fail("resident SHA record admission failed");
      }
      return result.stdout;
    }finally{frame.fill(0);}
  }
  const empty=Buffer.alloc(0);
  return Object.freeze({sha256:data=>execute(0,empty,data,empty,hashBytes),
    hmac:(key,data)=>execute(1,key,data,empty,hashBytes),
    hkdf:(ikm,{salt=empty,info=empty,length}={})=>execute(2,salt,ikm,info,length)});
}


// One deterministic FIPS 203 transaction per record. A sampling quantum
// can be extended by replaying identical input, without exposing any
// intermediate polynomial or changing the rejection distribution.
export function bindNativeMlKemRecordTransport(run,{words,workspace,inputBase,extraBase,initialBudget=8}){
  if(typeof run!=="function"||!Number.isSafeInteger(words)||words<1||
    !Array.isArray(workspace)||workspace.length>inputBase||
    !Number.isSafeInteger(inputBase)||!Number.isSafeInteger(extraBase)||
    inputBase<0||extraBase<inputBase+792||words<extraBase+392||
    !Number.isSafeInteger(initialBudget)||initialBudget<1||initialBudget>0xffffffff)
    throw Error("GS ML-KEM: invalid native record geometry");
  const seed=Uint32Array.from(workspace);
  async function execute(mode,p,input,extra,extent){
    const frame=Buffer.alloc(32+4*words);
    try{
      [words,mode,p.k,initialBudget].forEach((n,i)=>frame.writeBigUInt64LE(BigInt(n),8*i));
      for(let i=0;i<seed.length;i++)frame.writeUInt32LE(seed[i],32+4*i);
      input.copy(frame,32+4*inputBase);extra?.copy(frame,32+4*extraBase);
      for(let budget=initialBudget;;budget=Math.min(0xffffffff,budget*2)){
        frame.writeBigUInt64LE(BigInt(budget),24);
        const response=await run(frame),out=response.stdout;
        try{
          if(response.status!==0||!Buffer.isBuffer(out)||out.length<4)
            throw Error("GS ML-KEM: native record admission failed");
          const code=out.readUInt32LE();
          if(code===0&&out.length===4+extent)return Buffer.from(out.subarray(4));
          if(code===2&&out.length===4)throw Error("GS ML-KEM: invalid encoded key or private key integrity");
          if(code!==1||out.length!==4)throw Error("GS ML-KEM: invalid native result");
          if(budget===0xffffffff)throw Error("GS ML-KEM: physical sampling quantum exhausted");
        }finally{out?.fill(0);}
      }
    }finally{frame.fill(0);input.fill(0);extra?.fill(0);}
  }
  async function keyGenFromSeed(seed,set=768){
    const p=mlkemProfile(set),input=mlkemExtent(seed,64,"key seed"),
      out=await execute(0,p,input,undefined,p.ekBytes+p.dkBytes);
    try{return {publicKey:Buffer.from(out.subarray(0,p.ekBytes)),privateKey:Buffer.from(out.subarray(p.ekBytes))};}
    finally{out.fill(0);}
  }
  async function encapsulateFromSeed(publicKey,entropy,set=768){
    const p=mlkemProfile(set),input=mlkemExtent(publicKey,p.ekBytes,"public key");let m;
    try{
      m=mlkemExtent(entropy,32,"encapsulation entropy");
      const out=await execute(1,p,input,m,p.ctBytes+32);
      try{return {ciphertext:Buffer.from(out.subarray(0,p.ctBytes)),sharedSecret:Buffer.from(out.subarray(p.ctBytes))};}
      finally{out.fill(0);}
    }finally{input.fill(0);m?.fill(0);}
  }
  async function decapsulate(privateKey,ciphertext,set=768){
    const p=mlkemProfile(set),input=mlkemExtent(privateKey,p.dkBytes,"private key");let c;
    try{c=mlkemExtent(ciphertext,p.ctBytes,"ciphertext");return await execute(2,p,input,c,32);}
    finally{input.fill(0);c?.fill(0);}
  }
  return Object.freeze({keyGenFromSeed,encapsulateFromSeed,decapsulate,
    async keyGen(set=768){const seed=randomBytes(64);try{return await keyGenFromSeed(seed,set);}finally{seed.fill(0);}},
    async encapsulate(publicKey,set=768){const m=randomBytes(32);try{return await encapsulateFromSeed(publicKey,m,set);}finally{m.fill(0);}}});
}


// FIPS 204 pure signatures use a single resident computation, including
// message binding, matrix expansion, rejection attempts and wire output.
// The host only snapshots bytes, supplies entropy and interprets the
// completed result. A sampling retry repeats the identical transaction.
export function bindNativeMlDsaRecordTransport(run,{minWords,capacityBytes,workspace,inputBase,signatureBase,randomBase,messageBase,initialBudget=8}){
  if(typeof run!=="function"||![minWords,capacityBytes,inputBase,signatureBase,randomBase,messageBase,initialBudget].every(Number.isSafeInteger)||
    !Array.isArray(workspace)||workspace.length>inputBase||inputBase<0||
    signatureBase<inputBase+1224||randomBase<signatureBase+1157||messageBase<randomBase+8||
    messageBase!==minWords||capacityBytes<4*minWords||capacityBytes>0xffffffff||
    initialBudget<1||initialBudget>0xffffffff)
    throw Error("GS ML-DSA: invalid native record geometry");
  const seed=Uint32Array.from(workspace),empty=Buffer.alloc(0);
  async function execute(mode,set,input,signature,rnd,message,context,extent){
    let frame;
    try{
      const msg=bytes(message),ctx=bytes(context);
      if(ctx.length>255)throw Error("GS ML-DSA: context exceeds 255 bytes");
      const size=mode===0?0:2+ctx.length+msg.length,
        words=minWords+Math.ceil(size/4);
      if(words*4>capacityBytes||size>4294967231)throw Error("GS ML-DSA: resident record exceeds arena capacity");
      frame=Buffer.alloc(40+4*words);
      [words,mode,set,initialBudget,size].forEach((n,i)=>frame.writeBigUInt64LE(BigInt(n),8*i));
      for(let i=0;i<seed.length;i++)frame.writeUInt32LE(seed[i],40+4*i);
      input.copy(frame,40+4*inputBase);
      signature?.copy(frame,40+4*signatureBase);rnd?.copy(frame,40+4*randomBase);
      if(mode!==0){
        const at=40+4*messageBase;
        frame[at+1]=ctx.length;ctx.copy(frame,at+2);msg.copy(frame,at+2+ctx.length);
      }
      for(let budget=initialBudget;;budget=Math.min(0xffffffff,budget*2)){
        frame.writeBigUInt64LE(BigInt(budget),24);
        const response=await run(frame),out=response.stdout;
        try{
          if(response.status!==0||!Buffer.isBuffer(out)||out.length<4)
            throw Error("GS ML-DSA: native record admission failed");
          const code=out.readUInt32LE();
          if(code===0&&out.length===4+extent)return Buffer.from(out.subarray(4));
          if(code===2&&out.length===4){
            if(mode===2)return undefined;
            throw Error("GS ML-DSA: invalid encoded key");
          }
          if(code===3&&out.length===4&&mode===1)throw Error("GS ML-DSA: signing nonce extent exhausted");
          if(code!==1||out.length!==4)throw Error("GS ML-DSA: invalid native result");
          if(budget===0xffffffff)throw Error("GS ML-DSA: physical sampling quantum exhausted");
        }finally{out?.fill(0);}
      }
    }finally{frame?.fill(0);input.fill(0);signature?.fill(0);rnd?.fill(0);}
  }
  async function keyGenFromSeed(seed,set=65){
    const p=dsaProfile(set),input=dsaBytes(seed,32,"key seed"),
      out=await execute(0,set,input,undefined,undefined,empty,empty,p.pkBytes+p.skBytes);
    try{return {publicKey:Buffer.from(out.subarray(0,p.pkBytes)),privateKey:Buffer.from(out.subarray(p.pkBytes))};}
    finally{out.fill(0);}
  }
  async function signFromRandomness(privateKey,message,randomness,set=65,{context=empty}={}){
    const p=dsaProfile(set),input=dsaBytes(privateKey,p.skBytes,"private key");let rnd;
    try{rnd=dsaBytes(randomness,32,"signing randomness");return await execute(1,set,input,undefined,rnd,message,context,p.sigBytes);}
    finally{input.fill(0);rnd?.fill(0);}
  }
  async function verify(publicKey,message,signature,set=65,{context=empty}={}){
    const p=dsaProfile(set);
    if(!(publicKey instanceof Uint8Array)||publicKey.length!==p.pkBytes||
       !(signature instanceof Uint8Array)||signature.length!==p.sigBytes)return false;
    const input=Buffer.from(publicKey),sig=Buffer.from(signature);
    const out=await execute(2,set,input,sig,undefined,message,context,4);
    if(out===undefined)return false;
    try{
      const value=out.readUInt32LE();
      if(value>1)throw Error("GS ML-DSA: invalid native verification result");
      return value===1;
    }finally{out.fill(0);}
  }
  return Object.freeze({keyGenFromSeed,signFromRandomness,verify,
    async keyGen(set=65){const seed=randomBytes(32);try{return await keyGenFromSeed(seed,set);}finally{seed.fill(0);}},
    async sign(privateKey,message,set=65,options={}){const rnd=randomBytes(32);try{return await signFromRandomness(privateKey,message,rnd,set,options);}finally{rnd.fill(0);}}});
}


// The composed WASM projection uses the exact same source closure and
// byte protocol as the resident ELF. It is an in-process alternative,
// not another implementation of FIPS 203/204.
import {kernelHex as kemProtocolHex,initialWords as kemProtocolWords} from "../scripts/legacy-archive/generated/native-mlkem-protocol.mjs";
import {kernelHex as dsaProtocolHex,initialWords as dsaProtocolWords} from "../scripts/legacy-archive/generated/native-mldsa-protocol.mjs";
function composedPackedCrypto(hex,name,arity,capacityBytes){
  if(!Number.isSafeInteger(capacityBytes)||capacityBytes<1||capacityBytes>0xffffffff)
    throw Error("GS cryptography: invalid packed arena capacity");
  const pages=Math.ceil(capacityBytes/65536);
  let memory=new WebAssembly.Memory({initial:pages,maximum:pages}),
    exports=new WebAssembly.Instance(new WebAssembly.Module(Buffer.from(hex,"hex")),{env:{memory}}).exports;
  const prefix=name.split("_")[0],constant=n=>{
    if(!exports)throw Error("GS cryptography: packed session closed");
    return Number(exports[prefix+"_"+n]());
  };
  const statusWord=constant("status_word"),startWord=constant("start_word"),lengthWord=constant("length_word"),
    header=8*(1+arity);
  function run(frame){
    if(!exports)throw Error("GS cryptography: packed session closed");
    if(!Buffer.isBuffer(frame)||frame.length<header)throw Error("GS cryptography: invalid packed frame");
    const count=frame.readBigUInt64LE();
    if(count*4n>BigInt(capacityBytes)||count*4n!==BigInt(frame.length-header))
      throw Error("GS cryptography: invalid packed frame extent");
    const size=Number(count)*4,raw=new Uint8Array(memory.buffer,0,size),view=new DataView(memory.buffer,0,size);
    try{
      raw.set(frame.subarray(header));
      const args=Array.from({length:arity},(_,i)=>frame.readBigUInt64LE(8*(i+1)));
      if(exports[name](Number(count),0,...args)!==1||4*(Math.max(statusWord,startWord,lengthWord)+1)>size||
        view.getUint32(4*statusWord,true)!==1)return {status:3,stdout:Buffer.alloc(0)};
      const start=view.getUint32(4*startWord,true),length=view.getUint32(4*lengthWord,true);
      if(start>size||length>size-start)throw Error("GS cryptography: invalid packed output span");
      return {status:0,stdout:Buffer.from(raw.subarray(start,start+length))};
    }finally{raw.fill(0);}
  }
  function close(){
    if(memory)new Uint8Array(memory.buffer).fill(0);
    exports=undefined;memory=undefined;
  }
  return {run,constant,close};
}
export function createNativeComposedMlKem({initialBudget=8}={}){
  // The generated workspace is public. The arena extent is obtained
  // from the same source-owned geometry export used by the ELF path.
  const session=composedPackedCrypto(kemProtocolHex,"kem_protocol",3,65536);
  try{
    const words=session.constant("arena_words"),api=bindNativeMlKemRecordTransport(session.run,{
      words,workspace:kemProtocolWords,inputBase:session.constant("input_base"),
      extraBase:session.constant("extra_base"),initialBudget});
    return Object.freeze({...api,close:session.close});
  }catch(error){session.close();throw error;}
}
export function createNativeComposedMlDsa({capacityBytes=1048576,initialBudget=8}={}){
  const session=composedPackedCrypto(dsaProtocolHex,"dsa_protocol",4,capacityBytes);
  try{
    const api=bindNativeMlDsaRecordTransport(session.run,{capacityBytes,workspace:dsaProtocolWords,
      minWords:session.constant("min_words"),inputBase:session.constant("input_base"),
      signatureBase:session.constant("signature_base"),randomBase:session.constant("random_base"),
      messageBase:session.constant("message_base"),initialBudget});
    return Object.freeze({...api,close:session.close});
  }catch(error){session.close();throw error;}
}

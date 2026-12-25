// Immutable binary objects use the same publication ABI as the native
// journal. Logical names, owners and permissions belong to relations;
// the physical directory is not a second database of logical files.
import {openSync,closeSync,fstatSync,readSync,readFileSync,createReadStream,constants,unlinkSync,statSync,readdirSync} from "node:fs";
import {open} from "node:fs/promises";
import {createHash,createHmac,createCipheriv,createDecipheriv,hkdfSync,randomBytes,randomUUID,timingSafeEqual} from "node:crypto";
import {Readable} from "node:stream";
import {pipeline} from "node:stream/promises";
import {validateHeaderValue} from "node:http";
import path from "node:path";
import {ensureDirectory,publishFile,publishStagedFile,syncDirectory} from "./native-journal.mjs";
import {kernelHex as binaryGeometryHex} from "../scripts/legacy-archive/generated/native-binary-geometry.mjs";
import {createNativeSha256,nativeHmacSha256,nativeHkdfSha256,nativeAes256GcmSeal,nativeAes256GcmOpen} from "./native-crypto.mjs";
const geometry=new WebAssembly.Instance(new WebAssembly.Module(Buffer.from(binaryGeometryHex,"hex")),
  {env:{memory:new WebAssembly.Memory({initial:0})}}).exports;

const digest=value=>typeof value==="string"&&/^[a-f0-9]{64}$/.test(value);
const natural=value=>Number.isSafeInteger(value)&&value>=0;
const fail=message=>{throw Error("GS binary: "+message);};
function sizeOf(value){
  if(typeof value==="string"&&/^(0|[1-9][0-9]*)$/.test(value))value=Number(value);
  if(!natural(value))fail("invalid byte size");
  return value;
}
export class NativeByteRangeError extends Error{
  constructor(size){super("Requested byte range is unsatisfiable");this.size=size;this.name="NativeByteRangeError";}
}
export function resolveNativeByteRange(size,header){
  size=sizeOf(size);
  if(header===undefined)return {start:0,length:size,partial:false};
  const match=typeof header==="string"&&/^bytes=(\d*)-(\d*)$/i.exec(header.trim());
  if(!match||(!match[1]&&!match[2]))return {start:0,length:size,partial:false};
  if(size===0)throw new NativeByteRangeError(size);
  const n=BigInt(size);let start,end;
  if(!match[1]){
    const suffix=BigInt(match[2]);
    if(suffix===0n)throw new NativeByteRangeError(size);
    start=suffix>=n?0n:n-suffix;end=n-1n;
  }else{
    start=BigInt(match[1]);end=match[2]?BigInt(match[2]):n-1n;
    if(start>=n||end<start)throw new NativeByteRangeError(size);
    if(end>=n)end=n-1n;
  }
  return {start:Number(start),length:Number(end-start+1n),partial:true};
}

// An authenticated object has one fixed header and independent 64 KiB
// AES-GCM records. Every object uses fresh 256-bit salt-derived keys;
// monotonically numbered record nonces are unique under that data key.
// A separate HKDF key authenticates the complete header (digest/length).
// Neither source bytes nor a plaintext temporary file reaches disk.
const magic=Buffer.from("GSBENC01"),blockBytes=Number(geometry.binary_block_bytes()),tagBytes=Number(geometry.binary_tag_bytes()),
  headerBytes=Number(geometry.binary_header_bytes()),headerBodyBytes=headerBytes-32;
function physicalSize(size){return sizeOf(Number(geometry.binary_physical_bytes(BigInt(size))));}
const blockFloor=offset=>Number(geometry.binary_floor_blocks(BigInt(offset)));
const hashBackends=Object.freeze({
  host:Object.freeze({hash:()=>createHash("sha256"),
    mac:(key,bytes)=>createHmac("sha256",key).update(bytes).digest(),
    hkdf:(master,salt,info)=>Buffer.from(hkdfSync("sha256",master,salt,info,64))}),
  gs:Object.freeze({hash:createNativeSha256,mac:nativeHmacSha256,
    hkdf:(master,salt,info)=>nativeHkdfSha256(master,{salt,info,length:64})})
});
function derive(master,salt,crypto){
  const keys=crypto.hkdf(master,salt,Buffer.from("GS binary authenticated object v1"));
  return {data:keys.subarray(0,32),header:keys.subarray(32)};
}
function recordParameters(index,length){
  const nonce=Buffer.alloc(12),aad=Buffer.alloc(20);nonce.writeBigUInt64BE(BigInt(index),4);
  magic.copy(aad);aad.writeBigUInt64BE(BigInt(index),8);aad.writeUInt32BE(length,16);
  return {nonce,aad};
}
const cipherBackends=Object.freeze({
  host:Object.freeze({
    seal(key,nonce,aad,bytes){
      const cipher=createCipheriv("aes-256-gcm",key,nonce);cipher.setAAD(aad);
      return {ciphertext:Buffer.concat([cipher.update(bytes),cipher.final()]),tag:cipher.getAuthTag()};
    },
    open(key,nonce,aad,bytes,tag){
      const decipher=createDecipheriv("aes-256-gcm",key,nonce);decipher.setAAD(aad);decipher.setAuthTag(tag);
      return Buffer.concat([decipher.update(bytes),decipher.final()]);
    }
  }),
  gs:Object.freeze({seal:nativeAes256GcmSeal,open:nativeAes256GcmOpen})
});
function encryptRecord(key,index,bytes,cipher){
  const {nonce,aad}=recordParameters(index,bytes.length),sealed=cipher.seal(key,nonce,aad,bytes);
  return Buffer.concat([sealed.ciphertext,sealed.tag]);
}
function readExact(fd,length,position){
  const buffer=Buffer.allocUnsafe(length);let offset=0;
  while(offset<length){
    const n=readSync(fd,buffer,offset,length-offset,position+offset);
    if(!n)fail("truncated binary object");offset+=n;
  }
  return buffer;
}
function decodeRecord(opened,index){
  const length=Number(geometry.binary_record_length(BigInt(opened.size),BigInt(index)));
  if(length<=0)fail("invalid authenticated block");
  const offset=sizeOf(Number(geometry.binary_record_offset(BigInt(index))));
  const bytes=readExact(opened.fd,length+tagBytes,offset);
  const {nonce,aad}=recordParameters(index,length);
  try{return opened.cipher.open(opened.keys.data,nonce,aad,bytes.subarray(0,length),bytes.subarray(length));}
  catch(error){throw new Error("GS binary: block authentication failed",{cause:error});}
}
function makeHeader(size,hash,salt,keys,crypto){
  const header=Buffer.alloc(headerBytes);magic.copy(header);
  header.writeUInt32LE(blockBytes,8);header.writeBigUInt64LE(BigInt(size),16);
  salt.copy(header,24);Buffer.from(hash,"hex").copy(header,56);
  crypto.mac(keys.header,header.subarray(0,headerBodyBytes)).copy(header,headerBodyBytes);return header;
}
function readHeader(fd,physical,master,hash,crypto){
  if(physical<headerBytes)fail("truncated authenticated header");
  const header=readExact(fd,headerBytes,0);
  if(!header.subarray(0,8).equals(magic)||header.readUInt32LE(8)!==blockBytes||header.readUInt32LE(12)!==0)
    fail("invalid authenticated header");
  const keys=derive(master,header.subarray(24,56),crypto);
  if(!timingSafeEqual(crypto.mac(keys.header,header.subarray(0,headerBodyBytes)),header.subarray(headerBodyBytes)))
    fail("header authentication failed");
  const size=sizeOf(header.readBigUInt64LE(16).toString());
  if(header.subarray(56,88).toString("hex")!==hash||physicalSize(size)!==physical)fail("authenticated object identity or size mismatch");
  return {size,keys};
}
async function writeAll(handle,bytes,position){
  let offset=0;
  while(offset<bytes.length){
    const {bytesWritten}=await handle.write(bytes,offset,bytes.length-offset,position+offset);
    if(!bytesWritten)fail("short binary write");offset+=bytesWritten;
  }
}
// A durable profile prevents opening an encrypted store as plain bytes,
// changing keys implicitly, or mixing incompatible encodings under the
// same content identity. Key material itself is never written here.
function configure(root,key,crypto){
  if(key!==undefined&&(!(key instanceof Uint8Array)||key.byteLength!==32))fail("expected a 256-bit storage key");
  const master=key===undefined?undefined:Buffer.from(key),file=path.join(root,".profile");
  const profile={schema:"gs-code/native-binary-v1",encoding:master?"aes-256-gcm-blocks":"raw",
    ...(master?{keyIdentity:crypto.mac(master,Buffer.from("GS binary store key identity v1")).toString("hex")}:{})};
  const read=()=>{
    let fd;
    try{fd=openSync(file,constants.O_RDONLY|constants.O_NOFOLLOW|constants.O_NONBLOCK);
      const stat=fstatSync(fd);if(!stat.isFile()||stat.size>4096)fail("invalid storage profile");
      return JSON.parse(readFileSync(fd,"utf8"));
    }catch(error){if(error.code==="ENOENT")return;throw error;}finally{if(fd!==undefined)closeSync(fd);}
  };
  let current=read();
  if(!current){
    // Legacy unprofiled data can only be adopted as raw. No implicit
    // conversion of already-published object bytes is performed.
    if(master&&readdirSync(root).some(n=>/^[a-f0-9]{2}$/.test(n))&&!read())fail("unprofiled objects require explicit migration");
    publishFile(root,file,profile);syncDirectory(root);current=read();
  }
  if(!current||current.schema!==profile.schema||current.encoding!==profile.encoding||
    current.keyIdentity!==profile.keyIdentity)fail("storage profile or key mismatch");
  syncDirectory(root); // another opener may have observed its link before fsync
  return master;
}
export function openNativeBinaryStore(directory,{key,cryptoBackend="host",hashBackend=cryptoBackend,cipherBackend=cryptoBackend}={}){
  if(!Object.hasOwn(hashBackends,hashBackend))fail("unknown hash backend");
  if(!Object.hasOwn(cipherBackends,cipherBackend))fail("unknown cipher backend");
  const crypto=hashBackends[hashBackend],cipher=cipherBackends[cipherBackend],root=path.resolve(directory);ensureDirectory(root);
  const master=configure(root,key,crypto);
  function location(hash){
    if(!digest(hash))fail("invalid content identity");
    const dir=path.join(root,hash.slice(0,2));return {dir,file:path.join(dir,hash.slice(2))};
  }
  function acquire(hash,expectedSize){
    const {file}=location(hash),fd=openSync(file,constants.O_RDONLY|constants.O_NOFOLLOW|constants.O_NONBLOCK);
    try{
      const st=fstatSync(fd);
      if(!st.isFile()||!natural(st.size))fail("not an ordinary binary object");
      const decoded=master?readHeader(fd,st.size,master,hash,crypto):{size:st.size};
      if(expectedSize!==undefined&&decoded.size!==sizeOf(expectedSize))fail("binary size mismatch");
      return {fd,...decoded,physical:st.size,cipher};
    }catch(error){closeSync(fd);throw error;}
  }
  function audit(hash,size){
    const opened=acquire(hash,size),h=crypto.hash();
    try{
      for(let position=0;position<opened.size;position+=blockBytes){
        const bytes=opened.keys?decodeRecord(opened,position/blockBytes):readExact(opened.fd,Math.min(blockBytes,opened.size-position),position);
        h.update(bytes);
      }
      if(h.digest().toString("hex")!==hash||fstatSync(opened.fd).size!==opened.physical)fail("binary checksum mismatch");
      return Object.freeze({hash,size:opened.size});
    }finally{h.close?.();closeSync(opened.fd);}
  }
  async function put(source,{maxBytes=Number.MAX_SAFE_INTEGER,expectedHash,expectedSize}={}){
    maxBytes=sizeOf(maxBytes);
    if(expectedHash!==undefined&&!digest(expectedHash))fail("invalid expected content identity");
    if(expectedSize!==undefined)expectedSize=sizeOf(expectedSize);
    const temporary=path.join(root,".stage-"+randomUUID()),h=crypto.hash();
    const salt=master?randomBytes(32):undefined,keys=salt?derive(master,salt,crypto):undefined;
    const block=keys?Buffer.allocUnsafe(blockBytes):undefined;
    let handle,length=0,used=0,record=0,position=keys?headerBytes:0;
    async function writeRecord(bytes){
      const encoded=encryptRecord(keys.data,record++,bytes,cipher);
      await writeAll(handle,encoded,position);position+=encoded.length;
    }
    try{
      handle=await open(temporary,"wx",0o600);
      const sequence=source instanceof Uint8Array?[source]:source;
      for await(const chunk of sequence){
        if(!(chunk instanceof Uint8Array))fail("expected binary chunks");
        if(chunk.byteLength>maxBytes-length)fail("binary capacity exceeded");
        const bytes=Buffer.from(chunk);h.update(bytes);
        if(keys){
          let offset=0;
          while(offset<bytes.length){
            const n=Math.min(blockBytes-used,bytes.length-offset);
            bytes.copy(block,used,offset,offset+n);offset+=n;used+=n;
            if(used===blockBytes){await writeRecord(block);used=0;}
          }
        }else {await writeAll(handle,bytes,position);position+=bytes.length;}
        length+=bytes.length;
      }
      const hash=h.digest().toString("hex");
      if(expectedHash!==undefined&&hash!==expectedHash)fail("incoming checksum mismatch");
      if(expectedSize!==undefined&&length!==expectedSize)fail("incoming size mismatch");
      if(keys){
        if(used)await writeRecord(block.subarray(0,used));
        if(position!==physicalSize(length))fail("authenticated physical length mismatch");
        await writeAll(handle,makeHeader(length,hash,salt,keys,crypto),0);
      }
      await handle.sync();await handle.close();handle=undefined;
      const {dir,file}=location(hash);ensureDirectory(dir);
      const created=publishStagedFile(dir,file,temporary);
      if(!created){audit(hash,length);syncDirectory(dir);}
      return Object.freeze({hash,size:length,created});
    }finally{
      h.close?.();
      if(handle)await handle.close();
      try{unlinkSync(temporary);}catch(error){if(error.code!=="ENOENT")throw error;}
    }
  }
  function acquireRead(hash,size){
    const opened=acquire(hash,size),actual=opened.size;let owned=true,prepared,preparedIndex;
    function close(){if(owned){owned=false;closeSync(opened.fd);}}
    function validate(range){
      if(!owned)fail("binary descriptor already consumed");
      if(!natural(range.start)||!natural(range.length)||range.start>actual||range.length>actual-range.start)
        fail("invalid binary interval");
    }
    return Object.freeze({hash,size:actual,close,
      // Authenticate the first requested block before a durable view
      // claim. The rest are authenticated lazily before yielding bytes.
      prepare(range){validate(range);if(opened.keys&&range.length){preparedIndex=blockFloor(range.start);prepared=decodeRecord(opened,preparedIndex);}},
      stream(range={start:0,length:actual}){
        validate(range);
        if(!range.length){close();return Readable.from([]);}
        if(!opened.keys){
          const stream=createReadStream(null,{fd:opened.fd,autoClose:true,start:range.start,end:range.start+range.length-1});
          owned=false;return stream;
        }
        owned=false;let closed=false;
        const closeFd=()=>{if(!closed){closed=true;closeSync(opened.fd);}};
        function* records(){
          try{
            const end=range.start+range.length;
            for(let i=blockFloor(range.start);i*blockBytes<end;i++){
              const bytes=i===preparedIndex?prepared:decodeRecord(opened,i);
              yield bytes.subarray(Math.max(0,range.start-i*blockBytes),Math.min(bytes.length,end-i*blockBytes));
            }
          }finally{closeFd();}
        }
        const stream=Readable.from(records(),{objectMode:false,highWaterMark:blockBytes});
        stream.once("close",closeFd);return stream;
      }});
  }
  return Object.freeze({put,acquireRead,audit,
    has(hash){try{return statSync(location(hash).file).isFile();}catch(error){if(error.code==="ENOENT")return false;throw error;}}});
}

// Bind descriptor acquisition and a durable read claim to one revision.
// The host supplies the authenticated action and reference resolver.
export function acquireNativeBinaryRead({store,objects,request,resolve,range}){
  if(Object.hasOwn(request,"expectedRevision"))fail("read acquisition manages its revision");
  const conflict=error=>/^GS relations revision conflict(?:; current revision \d+)?$/.test(error?.message??"");
  for(let rebases=0;;rebases++){
    let descriptor;
    try{
      const observed=store.preview(request),revision=observed.revision;
      const query=options=>store.query({...options,expectedRevision:revision});
      const metadata=resolve(observed.result,query);
      if(!metadata||!digest(metadata.hash))fail("missing binary reference");
      if(metadata.mime!==undefined)validateHeaderValue("Content-Type",metadata.mime);
      descriptor=objects.acquireRead(metadata.hash,metadata.size);
      const interval=resolveNativeByteRange(descriptor.size,range);descriptor.prepare(interval);
      const committed=store.apply({...request,expectedRevision:revision});
      return Object.freeze({descriptor,interval,metadata,revision:committed.revision,result:committed.result});
    }catch(error){
      descriptor?.close();
      if(conflict(error)&&rebases<16)continue;
      throw error;
    }
  }
}

// Thin HTTP streaming boundary. Closing a response destroys its stream
// and descriptor; no file path is reopened after authorization.
export async function serveNativeBinaryRead(response,read){
  const {descriptor,interval,metadata}=read;
  try{
    const filename=String(metadata.name??"file").toWellFormed();
    const encoded=encodeURIComponent(filename).replace(/['()*]/g,c=>"%"+c.charCodeAt(0).toString(16).toUpperCase());
    const headers={"Content-Type":metadata.mime||"application/octet-stream",
      "Content-Length":interval.length,"Content-Disposition":"attachment; filename*=UTF-8''"+encoded,
      "Accept-Ranges":"bytes","Cache-Control":"private, no-store","Vary":"Authorization","X-Content-Type-Options":"nosniff"};
    if(interval.partial)headers["Content-Range"]="bytes "+interval.start+"-"+(interval.start+interval.length-1)+"/"+descriptor.size;
    response.writeHead(interval.partial?206:200,headers);
    await pipeline(descriptor.stream(interval),response);
  }finally{descriptor.close();}
}

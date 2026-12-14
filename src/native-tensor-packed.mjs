// Compact, immutable weight bindings for the native f32 semantic graph.
// Quantization is an explicit conversion of input values, not an identity
// rewrite of the mathematical program. The executor never owns the source.
import {createHash} from "node:crypto";
import {fstatSync,readSync,read as readFileRange} from "node:fs";
import {dispatchPackedTensorMatmul} from "./native-tensor-backend.mjs";
const schema="gs-code/native-packed-weights-v1",ggmlSchema="gs-code/native-ggml-weights-v1",f=Math.fround;
export const packedTensorFormats=Object.freeze(["fp16","bf16","int8","int4"]);
const owned=new WeakMap();
const fail=(m,code)=>{throw Object.assign(new Error("GS packed weights: "+m),code?{code}:{});};
const bits=new DataView(new ArrayBuffer(4));
function f32Bits(x){bits.setFloat32(0,x,true);return bits.getUint32(0,true);}
function fromBits(x){bits.setUint32(0,x,true);return bits.getFloat32(0,true);}
function roundShift(value,shift){
  const divisor=2**shift,q=Math.floor(value/divisor),r=value-q*divisor;
  return q+Number(r>divisor/2||r===divisor/2&&q%2===1);
}
export function encodeTensorFP16(value){
  const raw=f32Bits(value),sign=(raw>>>16)&0x8000,exponent=(raw>>>23)&255,mantissa=raw&0x7fffff;
  if(exponent===255)return sign|(mantissa?0x7e00:0x7c00);
  if(exponent===0)return sign;
  const e=exponent-127;
  if(e>15)return sign|0x7c00;
  if(e< -25)return sign;
  if(e< -14)return sign|roundShift(0x800000+mantissa,-e-1);
  return sign|(((e+15)<<10)+roundShift(mantissa,13));
}
export function decodeTensorFP16(word){
  const sign=word&0x8000?-1:1,exponent=(word>>>10)&31,mantissa=word&1023;
  if(exponent===31)return mantissa?NaN:sign*Infinity;
  if(exponent===0)return sign*mantissa*2**-24;
  return sign*(1024+mantissa)*2**(exponent-25);
}
export function encodeTensorBF16(value){
  const raw=f32Bits(value);
  if((raw&0x7f800000)===0x7f800000&&(raw&0x7fffff))return (raw>>>16)|0x40;
  return ((raw+0x7fff+((raw>>>16)&1))>>>16)&0xffff;
}
export function decodeTensorBF16(word){return fromBits(word<<16);}
const quantized=format=>format==="int8"||format==="int4";
const sizeOf=shape=>shape[0]*shape[1];
function shapeOf(shape){
  if(!Array.isArray(shape)||shape.length!==2||!shape.every(n=>Number.isSafeInteger(n)&&n>0)||!Number.isSafeInteger(sizeOf(shape)*4))
    fail("expected positive rank-two matrix shape");
  return Object.freeze([...shape]);
}
function config(shape,format,groupSize){
  shape=shapeOf(shape);
  if(!packedTensorFormats.includes(format))fail("unknown format "+format);
  if(quantized(format)){
    groupSize??=64;
    if(!Number.isSafeInteger(groupSize)||groupSize<1||groupSize>0xffffffff)fail("invalid quantization group size");
  }else if(groupSize!==undefined)fail("group size is only meaningful for integer quantization");
  const size=sizeOf(shape),payloadBytes=format==="int4"?Math.ceil(size/2):format==="int8"?size:size*2;
  return {shape,format,groupSize,size,payloadBytes,scaleCount:quantized(format)?Math.ceil(size/groupSize):0};
}
// GGML blocks are stored by output column, as in the source GGUF tensor.
// Preserve those bytes and scales rather than requantizing or transposing.
const ggmlTypes=Object.freeze({
  0:Object.freeze({format:"ggml-f32",elements:1,bytes:4}),
  1:Object.freeze({format:"ggml-f16",elements:1,bytes:2}),
  8:Object.freeze({format:"ggml-q8_0",elements:32,bytes:34}),
  12:Object.freeze({format:"ggml-q4_k",elements:256,bytes:144}),
  20:Object.freeze({format:"ggml-iq4_nl",elements:32,bytes:18}),
  30:Object.freeze({format:"ggml-bf16",elements:1,bytes:2})
});
export function nativeTensorGGMLType(type){return ggmlTypes[type];}
function ggmlConfig(shape,format){
  shape=shapeOf(shape);
  const block=Object.values(ggmlTypes).find(t=>t.format===format);
  if(!block||shape[0]%block.elements)fail("invalid GGML matrix block layout");
  const rowBytes=shape[0]/block.elements*block.bytes,size=sizeOf(shape);
  return {shape,format,size,ggml:true,block,rowBytes,payloadBytes:rowBytes*shape[1],scaleCount:0};
}
const iq4Values=Object.freeze([-127,-104,-83,-65,-49,-35,-22,-10,1,13,25,38,53,69,89,113]);
const le16=(data,p)=>data[p]|data[p+1]<<8;
function ggmlDecodeBlock(c,data,p,out,start=0){
  const format=c.format;
  if(format==="ggml-f32"){out[start]=fromBits(data[p]|data[p+1]<<8|data[p+2]<<16|data[p+3]<<24);return;}
  const half=le16(data,p);
  if(format==="ggml-f16"||format==="ggml-bf16"){out[start]=format==="ggml-f16"?decodeTensorFP16(half):decodeTensorBF16(half);return;}
  const d=decodeTensorFP16(half);
  if(format==="ggml-q8_0"){
    for(let i=0;i<32;i++){const q=data[p+2+i];out[start+i]=f(d*(q<128?q:q-256));}
  }else if(format==="ggml-iq4_nl"){
    for(let i=0;i<16;i++){const q=data[p+2+i];out[start+i]=f(d*iq4Values[q&15]);out[start+16+i]=f(d*iq4Values[q>>>4]);}
  }else if(format==="ggml-q4_k"){
    const min=decodeTensorFP16(le16(data,p+2)),s=p+4;
    for(let g=0;g<8;g++){
      const sc=g<4?data[s+g]&63:(data[s+g+4]&15)|((data[s+g-4]>>>6)<<4);
      const mn=g<4?data[s+g+4]&63:(data[s+g+4]>>>4)|((data[s+g]>>>6)<<4);
      const ds=f(d*sc),dm=f(min*mn),q=p+16+Math.floor(g/2)*32;
      for(let j=0;j<32;j++){const code=(data[q+j]>>>((g%2)*4))&15;out[start+g*32+j]=f(f(ds*code)-dm);}
    }
  }else fail("unsupported GGML block");
}
// Content identity covers the actual quantized bytes and their logical shape.
// Ownership is private; no full decoded weight matrix is constructed here.
export function createNativeTensorGGMLWeights(data,{shape,format}={}){
  const c=ggmlConfig(shape,format);
  if(!(data instanceof Uint8Array)||data.byteLength!==c.payloadBytes)fail("GGML weight byte length mismatch");
  return make(c,Uint8Array.from(data),new Float32Array(0));
}
// File ranges are read straight into a compiler-owned allocation. The
// first access hashes actual bytes; subsequent reads of that same range
// may reuse its digest only while the open file's revision is unchanged.
// Unlike mmap, a concurrently truncated file is a checked read failure,
// not a process-level SIGBUS. No caller receives the mutable payload.
export function createNativeTensorGGMLFileReader(fd,{identityCapacity=16384}={}){
  if(!Number.isSafeInteger(fd)||fd<0||!Number.isSafeInteger(identityCapacity)||identityCapacity<0)fail("invalid file reader configuration");
  const revision=fstatSync(fd,{bigint:true}),size=Number(revision.size);
  if(!revision.isFile()||!Number.isSafeInteger(size))fail("expected a regular weight file");
  const identities=new Map(),empty=new Float32Array(0);
  let readCalls=0,readBytes=0,hashedBytes=0,identityHits=0,readMs=0,hashMs=0;
  function assertUnchanged(){
    const now=fstatSync(fd,{bigint:true});
    if(["dev","ino","size","mtimeNs","ctimeNs"].some(k=>now[k]!==revision[k]))fail("model file changed");
  }
  let asyncReads=0,asyncReadBytes=0;
  function admit(position,shape,format){
    const c=ggmlConfig(shape,format),length=c.payloadBytes;
    if(!Number.isSafeInteger(position)||position<0||position>size-length)fail("file matrix range out of bounds");
    assertUnchanged();
    return {c,length,key:JSON.stringify([position,c.shape,format]),data:Buffer.allocUnsafeSlow(length),started:performance.now()};
  }
  function finish({c,length,key,data,started},async=false){
    assertUnchanged();readMs+=performance.now()-started;readCalls++;readBytes+=length;
    if(async){asyncReads++;asyncReadBytes+=length;}
    const previous=identities.get(key),begin=performance.now(),weight=make(c,data,empty,undefined,previous);
    if(previous){identityHits++;identities.delete(key);}
    else{hashedBytes+=length;hashMs+=performance.now()-begin;}
    if(identityCapacity){
      identities.set(key,weight.identity);
      if(identities.size>identityCapacity)identities.delete(identities.keys().next().value);
    }
    return weight;
  }
  function read(position,{shape,format}={}){
    const range=admit(position,shape,format),{data,length}=range;
    for(let offset=0;offset<length;){
      const n=readSync(fd,data,offset,length-offset,position+offset);
      if(!n)fail("unexpected end of weight file");
      offset+=n;
    }
    return finish(range);
  }
  // libuv positional reads write into the very same private allocation as
  // synchronous reads. The source owns the descriptor lease until completion.
  async function readAsync(position,{shape,format}={}){
    const range=admit(position,shape,format),{data,length}=range;
    for(let offset=0;offset<length;){
      const n=await new Promise((resolve,reject)=>readFileRange(fd,data,offset,length-offset,position+offset,(e,n)=>e?reject(e):resolve(n)));
      if(!n)fail("unexpected end of weight file");
      offset+=n;
    }
    return finish(range,true);
  }
  const fileRevision=createHash("sha256").update(JSON.stringify(["dev","ino","size","mtimeNs","ctimeNs"].map(k=>String(revision[k])))).digest("hex");
  return Object.freeze({size,fileRevision,assertUnchanged,read,readAsync,describe:()=>({readCalls,readBytes,hashedBytes,
    identityHits,identityEntries:identities.size,readMs,hashMs,ownershipCopyBytes:0,asyncReads,asyncReadBytes})});
}
function decodeGGMLColumn(s,column,out){
  const {c,data}=s,{elements,bytes}=c.block;
  for(let t=0,p=column*c.rowBytes;t<c.shape[0];t+=elements,p+=bytes)ggmlDecodeBlock(c,data,p,out,t);
  return out;
}
// Embedding lookup is a direct column read from the same private weights.
export function readNativeTensorGGMLColumn(weights,column,out){
  const s=state(weights);
  if(!s.c.ggml||!Number.isSafeInteger(column)||column<0||column>=s.c.shape[1])fail("invalid GGML column");
  out??=new Float32Array(s.c.shape[0]);
  if(!(out instanceof Float32Array)||out.length!==s.c.shape[0])fail("invalid GGML column output");
  return decodeGGMLColumn(s,column,out);
}
function scaleBytes(scales){
  const bytes=Buffer.allocUnsafe(scales.length*4);
  for(let i=0;i<scales.length;i++)bytes.writeFloatLE(scales[i],i*4);
  return bytes;
}
function make(c,data,scales,calibration,verifiedIdentity){
  const metadata={schema:c.ggml?ggmlSchema:schema,shape:c.shape,format:c.format,...(c.groupSize===undefined?{}:{groupSize:c.groupSize})};
  const identity=verifiedIdentity??createHash("sha256").update(JSON.stringify(metadata)).update(data).update(scaleBytes(scales)).digest("hex");
  const weights=Object.freeze({...metadata,identity,storageBytes:data.byteLength+scales.byteLength,denseBytes:c.size*4,
    ...(calibration?{calibration:Object.freeze(calibration)}:{})});
  owned.set(weights,{c,data,scales});return weights;
}
function state(weights){
  const s=owned.get(weights);if(!s)fail("expected compiler-owned packed weights");return s;
}
export const isPackedNativeTensorWeights=value=>owned.has(value);
function rne(x){
  const lower=Math.floor(x),fraction=x-lower;
  return lower+Number(fraction>.5||fraction===.5&&lower%2!==0);
}
function codeAt(s,i){
  const {data,c}=s;
  if(c.format==="int8"){const q=data[i];return q<128?q:q-256;}
  const q=(data[Math.floor(i/2)]>>((i%2)*4))&15;return q<8?q:q-16;
}
function at(s,i){
  const {c,data,scales}=s;
  if(quantized(c.format))return f(codeAt(s,i)*scales[Math.floor(i/c.groupSize)]);
  const word=data[i*2]|data[i*2+1]<<8;
  return c.format==="fp16"?decodeTensorFP16(word):decodeTensorBF16(word);
}
function numberAt(data,i){
  const raw=data[i]==="-0"?-0:data[i];
  if(typeof raw!=="number"||!Number.isFinite(raw)||!Number.isFinite(f(raw)))fail("non-finite source weight at "+i);
  return f(raw);
}
export function validateNativeTensorErrorBudget(budget){
  if(!budget||typeof budget!=="object"||Array.isArray(budget))fail("expected error budget object");
  for(const [k,v] of Object.entries(budget))
    if(!["maxAbsoluteError","rmse","relativeL2Error","changed","signedZeroChanges"].includes(k)||typeof v!=="number"||!Number.isFinite(v)||v<0||(["changed","signedZeroChanges"].includes(k)&&!Number.isSafeInteger(v)))fail("invalid error budget "+k);
}
export function packNativeTensorWeights(source,{shape,format,groupSize,budget={}}={}){
  const c=config(shape,format,groupSize);validateNativeTensorErrorBudget(budget);
  if(!(source instanceof Float32Array||Array.isArray(source))||source.length!==c.size)fail("source length does not match shape");
  const data=new Uint8Array(c.payloadBytes),scales=new Float32Array(c.scaleCount),s={c,data,scales};
  if(quantized(format)){
    const bound=format==="int8"?127:7;
    for(let g=0;g<scales.length;g++){
      const start=g*c.groupSize,end=Math.min(c.size,start+c.groupSize);
      let maximum=0;
      for(let i=start;i<end;i++)maximum=Math.max(maximum,Math.abs(numberAt(source,i)));
      let scale=maximum===0?0:f(maximum/bound)||2**-149;
      // A finite f32 maximum near the overflow boundary can round the
      // reconstructed top code to infinity. Move the positive scale down.
      if(!Number.isFinite(f(scale*bound)))scale=fromBits(f32Bits(scale)-1);
      scales[g]=scale;
      for(let i=start;i<end;i++){
        const q=scale===0?0:Math.max(-bound,Math.min(bound,rne(numberAt(source,i)/scale)));
        if(format==="int8")data[i]=q&255;
        else data[Math.floor(i/2)]|=(q&15)<<((i%2)*4);
      }
    }
  }else for(let i=0;i<c.size;i++){
    const value=numberAt(source,i),word=format==="fp16"?encodeTensorFP16(value):encodeTensorBF16(value);
    data[2*i]=word&255;data[2*i+1]=word>>>8;
  }
  let maxAbsoluteError=0,squaredError=0,squaredSource=0,changed=0,signedZeroChanges=0;
  for(let i=0;i<c.size;i++){
    const original=numberAt(source,i),decoded=at(s,i);
    if(!Number.isFinite(decoded))fail("format overflow at "+i,"GS_PACKED_OVERFLOW");
    const delta=decoded-original;
    if(!Object.is(original,decoded))changed++;
    if(original===0&&decoded===0&&!Object.is(original,decoded))signedZeroChanges++;
    maxAbsoluteError=Math.max(maxAbsoluteError,Math.abs(delta));squaredError+=delta*delta;squaredSource+=original*original;
  }
  const calibration={elements:c.size,changed,signedZeroChanges,maxAbsoluteError,rmse:Math.sqrt(squaredError/c.size),
    relativeL2Error:squaredSource===0?0:Math.sqrt(squaredError/squaredSource)};
  for(const [key,limit] of Object.entries(budget))if(calibration[key]>limit)fail("error budget exceeded: "+key+" = "+calibration[key]+" > "+limit,"GS_PACKED_BUDGET");
  return make(c,data,scales,calibration);
}
export function decodeNativeTensorWeights(weights,out){
  const s=state(weights);out??=new Float32Array(s.c.size);
  if(!(out instanceof Float32Array)||out.length!==s.c.size)fail("invalid dense output");
  if(s.c.ggml){
    const [k,n]=s.c.shape,column=new Float32Array(k);
    for(let j=0;j<n;j++){decodeGGMLColumn(s,j,column);for(let t=0;t<k;t++)out[t*n+j]=column[t];}
  }else for(let i=0;i<out.length;i++)out[i]=at(s,i);
  return out;
}
// Portable wire representation contains the actual packed bytes and scales,
// not an unverifiable claim about the unavailable original calibration data.
export function exportNativeTensorWeights(weights){
  const {c,data,scales}=state(weights);
  return {schema:c.ggml?ggmlSchema:schema,shape:c.shape,format:c.format,...(c.groupSize===undefined?{}:{groupSize:c.groupSize}),
    data:Buffer.from(data).toString("base64"),scales:scaleBytes(scales).toString("base64"),identity:weights.identity};
}
function base64(text,expected){
  if(typeof text!=="string"||text.length!==Math.ceil(expected/3)*4)fail("incorrect packed byte length");
  const bytes=Buffer.from(text,"base64");
  if(bytes.length!==expected||bytes.toString("base64")!==text)fail("invalid canonical base64");
  return bytes;
}
export function importNativeTensorWeights(wire){
  if(isPackedNativeTensorWeights(wire))return wire;
  if(!wire||typeof wire!=="object"||Array.isArray(wire)||![schema,ggmlSchema].includes(wire.schema)||
    Object.keys(wire).some(k=>!["schema","shape","format","groupSize","data","scales","identity"].includes(k)))fail("invalid packed representation");
  if(wire.schema===ggmlSchema){
    if(wire.groupSize!==undefined||wire.scales!=="")fail("GGML scales are embedded in blocks");
    const c=ggmlConfig(wire.shape,wire.format),result=make(c,Uint8Array.from(base64(wire.data,c.payloadBytes)),new Float32Array(0));
    if(result.identity!==wire.identity)fail("packed weight identity mismatch");
    return result;
  }
  const c=config(wire.shape,wire.format,wire.groupSize),data=Uint8Array.from(base64(wire.data,c.payloadBytes)),raw=base64(wire.scales,c.scaleCount*4),scales=new Float32Array(c.scaleCount);
  for(let i=0;i<scales.length;i++){
    scales[i]=raw.readFloatLE(i*4);
    if(!Number.isFinite(scales[i])||scales[i]<0||Object.is(scales[i],-0))fail("invalid quantization scale");
  }
  if(c.format==="int4"&&c.size%2&&data.at(-1)&0xf0)fail("noncanonical nibble padding");
  const s={c,data,scales};
  for(let i=0;i<c.size;i++){
    if(quantized(c.format)){
      const q=codeAt(s,i),bound=c.format==="int8"?127:7;
      if(Math.abs(q)>bound||scales[Math.floor(i/c.groupSize)]===0&&q!==0)fail("invalid quantization code");
    }
    if(!Number.isFinite(at(s,i)))fail("non-finite packed weight");
  }
  const result=make(c,data,scales);
  if(result.identity!==wire.identity)fail("packed weight identity mismatch");
  return result;
}
export function resolveNativeTensorWeight(value){
  if(isPackedNativeTensorWeights(value))return value;
  return [schema,ggmlSchema].includes(value?.schema)?importNativeTensorWeights(value):undefined;
}
// The packed representation is decoded in bounded pieces at use. No full
// dense weight matrix is constructed. Each output accumulates increasing k
// with the existing GS f32 mul/add rounding sequence.
export function packedNativeTensorMatmul(weights,a,out,m,k,n,backend){
  const s=state(weights);
  if(!Number.isSafeInteger(m)||m<=0||s.c.shape[0]!==k||s.c.shape[1]!==n||!(a instanceof Float32Array)||!(out instanceof Float32Array)||a.length!==m*k||out.length!==m*n)
    fail("matmul shape mismatch");
  if(a.buffer===out.buffer&&a.byteOffset<out.byteOffset+out.byteLength&&out.byteOffset<a.byteOffset+a.byteLength)fail("overlapping matmul output");
  if(backend!==undefined&&dispatchPackedTensorMatmul(backend,a,s.data,s.scales,out,m,k,n,s.c.format,s.c.groupSize??0))return;
  out.fill(0);
  if(s.c.ggml){
    const {elements,bytes}=s.c.block,block=new Float32Array(elements);
    for(let j=0;j<n;j++)for(let t=0,p=j*s.c.rowBytes;t<k;t+=elements,p+=bytes){
      ggmlDecodeBlock(s.c,s.data,p,block);
      for(let i=0;i<m;i++){
        let sum=out[i*n+j];for(let b=0;b<elements;b++)sum=f(sum+f(a[i*k+t+b]*block[b]));out[i*n+j]=sum;
      }
    }
    return;
  }
  for(let t=0;t<k;t++)for(let j=0;j<n;j++){
    const weight=at(s,t*n+j);
    for(let i=0;i<m;i++)out[i*n+j]=f(out[i*n+j]+f(a[i*k+t]*weight));
  }
}

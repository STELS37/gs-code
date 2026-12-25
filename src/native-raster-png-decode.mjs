// Memory/ABI transport only. PNG parsing, checksums, allocation arithmetic,
// DEFLATE, filters, Adam7 and sample conversion execute the generated GS kernel.
// No node:zlib, image package, host pixel decoder or filesystem is involved.
import {kernelHex,semanticHash} from "../scripts/legacy-archive/generated/native-png-decode.mjs";
export const rasterPNGDecodeKernelHash=semanticHash;
export const rasterPNGDecodeWorkspaceBytes=1280;
const addressSpaceBytes=0x100000000,pageBytes=65536;
let module;
function machine(){
  module??=new WebAssembly.Module(Uint8Array.from({length:kernelHex.length/2},(_,i)=>Number.parseInt(kernelHex.slice(2*i,2*i+2),16)));
  return module;
}
export class NativePNGDecodeError extends Error {
  constructor(stage,status){super(`GS PNG ${stage} rejected the image: ${status}`);this.name="NativePNGDecodeError";this.stage=stage;this.status=status;}
}
function inputBytes(input){
  if(!(input instanceof Uint8Array))throw new TypeError("PNG input must be a Uint8Array");
  if(input.byteLength>0xffffffff)throw new RangeError("PNG input exceeds its packed-region ABI");
  return input;
}
function session(bytes,maximumMemoryBytes){
  if(!Number.isSafeInteger(maximumMemoryBytes)||maximumMemoryBytes<pageBytes||maximumMemoryBytes>addressSpaceBytes)
    throw new RangeError("Invalid PNG memory capacity");
  const pagesFor=n=>{
    if(!Number.isSafeInteger(n)||n<0||n>addressSpaceBytes)throw new RangeError("PNG regions exceed the physical address space");
    const pages=Math.max(1,Math.ceil(n/pageBytes));
    if(pages*pageBytes>maximumMemoryBytes)throw new RangeError("PNG regions exceed caller memory capacity");
    return pages;
  };
  const memory=new WebAssembly.Memory({initial:pagesFor(bytes),maximum:Math.floor(maximumMemoryBytes/pageBytes)}),
    functions=new WebAssembly.Instance(machine(),{env:{memory}}).exports;
  const grow=n=>{const pages=pagesFor(n),current=memory.buffer.byteLength/pageBytes;if(pages>current)memory.grow(pages-current);};
  const word=(offset,index)=>new DataView(memory.buffer).getUint32(offset+4*index,true);
  const call=(name,args,offset,checkStatus=true)=>{
    const accepted=functions[name+"$word"](...args);
    if(accepted!==1)throw new NativePNGDecodeError(name,4);
    const status=word(offset,0);if(checkStatus&&status!==1)throw new NativePNGDecodeError(name,status);
    return status;
  };
  return {memory,grow,word,call};
}
function metadata(s){return Object.freeze({width:s.word(0,3),height:s.word(0,4),bitDepth:s.word(0,5),
  colorType:s.word(0,6),interlaced:s.word(0,7)===1,compressedBytes:s.word(0,28),bytesRead:s.word(0,21)});}
// CRC-valid framing inspection does not claim that the compressed pixels
// are valid. decodeNativeRasterPNG additionally validates the full stream.
export function inspectNativeRasterPNG(input,{maximumMemoryBytes=addressSpaceBytes}={}){
  input=inputBytes(input);const inputWords=Math.ceil(input.length/4),inputOffset=1280,
    s=session(inputOffset+4*inputWords,maximumMemoryBytes);
  new Uint8Array(s.memory.buffer).set(input,inputOffset);
  s.call("pngd_inspect",[320,0,inputWords,inputOffset,input.length],0);
  return metadata(s);
}
export function decodeNativeRasterPNG(input,{outputDepth=8,maximumMemoryBytes=addressSpaceBytes}={}){
  input=inputBytes(input);
  if(outputDepth!==8&&outputDepth!==16)throw new RangeError("PNG RGBA output depth must be 8 or 16");
  const inputWords=Math.ceil(input.length/4),extractWords=320+inputWords,inputOffset=4*extractWords,
    planOffset=inputOffset+4*inputWords,s=session(planOffset+1280,maximumMemoryBytes);
  new Uint8Array(s.memory.buffer).set(input,inputOffset);
  s.call("pngd_extract",[extractWords,0,inputWords,inputOffset,input.length],0);
  const source=metadata(s);
  s.call("pngd_plan",[320,planOffset,320,0,outputDepth],planOffset);
  const compressedBytes=s.word(planOffset,32),outputBytes=s.word(planOffset,34),
    inflateWords=s.word(planOffset,35),pixelWords=s.word(planOffset,36),
    compressedWords=Math.ceil(compressedBytes/4),inflateOffset=1280+4*compressedWords,
    pixelOffset=inflateOffset+4*inflateWords;
  // Parsed PNG input and plan storage are now dead. Their space is reused
  // by the two output arenas; the extracted IDAT stays in place throughout.
  s.grow(pixelOffset+4*pixelWords);
  s.call("compression_inflate",[inflateWords,inflateOffset,compressedWords,1280,compressedBytes,1],inflateOffset,false);
  s.call("pngd_finish",[pixelWords,pixelOffset,320,0,inflateWords,inflateOffset,outputDepth],pixelOffset);
  if(s.word(pixelOffset,1)!==1280||s.word(pixelOffset,2)!==outputBytes)
    throw new NativePNGDecodeError("output-span",4);
  // The returned pixels own their bytes; a subsequent call cannot mutate
  // them or retain a previous image's peak-sized WebAssembly allocation.
  const rgba=new Uint8Array(s.memory.buffer,pixelOffset+1280,outputBytes).slice();
  return {width:source.width,height:source.height,depth:outputDepth,channels:4,rgba,source};
}

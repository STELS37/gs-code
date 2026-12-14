// Minimal standard PNG adapter over the portable RGBA framebuffer.
import {deflateSync} from "node:zlib";
const signature=Buffer.from([137,80,78,71,13,10,26,10]);
const table=Uint32Array.from({length:256},(_,n)=>{
  for(let i=0;i<8;i++)n=(n&1)?0xedb88320^(n>>>1):n>>>1;
  return n>>>0;
});
function chunk(name,data){
  const kind=Buffer.from(name,"ascii"),result=Buffer.alloc(data.length+12);
  result.writeUInt32BE(data.length,0);kind.copy(result,4);data.copy(result,8);
  let crc=0xffffffff;
  for(const v of result.subarray(4,result.length-4))crc=table[(crc^v)&255]^(crc>>>8);
  result.writeUInt32BE((crc^0xffffffff)>>>0,result.length-4);
  return result;
}
export function encodeNativeRasterPNG(width,height,rgba){
  if(!Number.isSafeInteger(width)||width<=0||width>0x7fffffff||!Number.isSafeInteger(height)||height<=0||
    height>0x7fffffff||!Number.isSafeInteger(width*height*4)||!(rgba instanceof Uint8Array)||rgba.length!==width*height*4)
    throw new Error("Invalid PNG framebuffer");
  const header=Buffer.alloc(13);
  header.writeUInt32BE(width,0);header.writeUInt32BE(height,4);header[8]=8;header[9]=6;
  const stride=width*4,raw=Buffer.alloc((stride+1)*height);
  for(let y=0;y<height;y++)raw.set(rgba.subarray(y*stride,(y+1)*stride),y*(stride+1)+1);
  return Buffer.concat([signature,chunk("IHDR",header),chunk("IDAT",deflateSync(raw)),chunk("IEND",Buffer.alloc(0))]);
}

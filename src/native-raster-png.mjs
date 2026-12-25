// Transport adapter only. GS owns PNG chunks, scanlines, DEFLATE, CRC-32
// and Adler-32. The identical source also produces the standalone ELF.
import {kernelHex,semanticHash} from "../scripts/legacy-archive/generated/native-png.mjs";
export const rasterPNGKernelHash=semanticHash;
export const rasterPNGWorkspaceBytes=8192;
let module,workspace;
function acquire(bytes){
  const pages=Math.max(1,Math.ceil(bytes/65536));
  if(pages>65536)throw new RangeError("PNG packed regions exceed the WebAssembly address space");
  // Reuse normal tile storage, but release an exceptional large frame when
  // the workload returns to small tiles instead of retaining its peak size.
  if(!workspace||workspace.memory.buffer.byteLength<bytes||
    workspace.memory.buffer.byteLength>Math.max(65536,bytes*4)){
    module??=new WebAssembly.Module(Buffer.from(kernelHex,"hex"));
    const memory=new WebAssembly.Memory({initial:pages,maximum:pages});
    const encode=new WebAssembly.Instance(module,{env:{memory}}).exports["png_encode$word"];
    workspace={memory,encode};
  }
  return workspace;
}
export function encodeNativeRasterPNG(width,height,rgba){
  if(!Number.isSafeInteger(width)||width<=0||width>0x7fffffff||!Number.isSafeInteger(height)||height<=0||
    height>0x7fffffff||!Number.isSafeInteger(width*height*4)||!(rgba instanceof Uint8Array)||rgba.length!==width*height*4)
    throw new Error("Invalid PNG framebuffer");
  // GS packs the filtered image into a disjoint arena tail. The shared
  // LZ77 engine then sees one complete stream, preserving cross-row matches.
  const filteredBytes=rgba.length+height,capacity=67+filteredBytes+Math.floor(filteredBytes/8),
    outputWords=Math.ceil(capacity/4),arenaWords=2048+outputWords+Math.ceil(filteredBytes/4),inputOffset=arenaWords*4,
    total=inputOffset+rgba.length,{memory,encode}=acquire(total),bytes=new Uint8Array(memory.buffer);
  bytes.set(rgba,inputOffset);
  const accepted=encode(arenaWords,0,rgba.length/4,inputOffset,width,height),header=new DataView(memory.buffer),
    status=header.getUint32(0,true),start=header.getUint32(4,true),count=header.getUint32(8,true);
  if(accepted!==1||status!==1||start!==rasterPNGWorkspaceBytes||count>outputWords*4)
    throw new Error("GS PNG encoder rejected the framebuffer: "+status);
  return Buffer.from(bytes.subarray(start,start+count));
}

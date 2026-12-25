// RGBA memory transport for source-owned crop/orientation/resampling and
// composition. Every pixel operation is implemented in stdlib/raster-image.gs.
import {kernelHex,semanticHash} from "../scripts/legacy-archive/generated/native-raster-image.mjs";
export const rasterImageKernelHash=semanticHash;
export const rasterImageWorkspaceBytes=128;
let module;
const addressSpaceBytes=0x100000000,pageBytes=65536;
function integer(value,name,min,max){
  if(!Number.isSafeInteger(value)||value<min||value>max)throw new RangeError(`Invalid image ${name}`);
  return value;
}
function imageInput(image){
  if(!image||typeof image!=="object")throw new TypeError("Expected an RGBA image");
  const width=integer(image.width,"width",1,1073741823),height=integer(image.height,"height",1,1073741823),rgba=image.rgba;
  if(!(rgba instanceof Uint8Array)&&!(rgba instanceof Uint8ClampedArray))throw new TypeError("RGBA pixels must be a byte typed array");
  if(image.depth!==undefined&&image.depth!==8||image.channels!==undefined&&image.channels!==4||
     !Number.isSafeInteger(width*height)||rgba.byteLength!==4*width*height)
    throw new RangeError("Image storage does not match RGBA8 geometry");
  return {width,height,rgba:new Uint8Array(rgba.buffer,rgba.byteOffset,rgba.byteLength)};
}
function execute(name,width,height,inputs,scalarArguments,maximumMemoryBytes){
  integer(maximumMemoryBytes,"memory capacity",pageBytes,addressSpaceBytes);
  const pixels=width*height,ownedWords=32+pixels,ownedBytes=4*ownedWords,
    bytes=ownedBytes+inputs.reduce((sum,a)=>sum+a.byteLength,0),pages=Math.ceil(bytes/pageBytes);
  if(!Number.isSafeInteger(pixels)||!Number.isSafeInteger(bytes)||bytes>addressSpaceBytes||pages*pageBytes>maximumMemoryBytes)
    throw new RangeError("Image regions exceed caller memory capacity");
  module??=new WebAssembly.Module(Uint8Array.from({length:kernelHex.length/2},(_,i)=>parseInt(kernelHex.slice(2*i,2*i+2),16)));
  const memory=new WebAssembly.Memory({initial:pages,maximum:pages}),run=new WebAssembly.Instance(module,{env:{memory}}).exports,
    bytesView=new Uint8Array(memory.buffer),args=[ownedWords,0];
  let offset=ownedBytes;
  for(const input of inputs){bytesView.set(input,offset);args.push(input.byteLength/4,offset);offset+=input.byteLength;}
  const accepted=run[name+"$word"](...args,...scalarArguments),view=new DataView(memory.buffer),status=view.getUint32(0,true);
  if(accepted!==1||status!==1){const e=new Error(`GS image operation ${name} rejected its input: ${status}`);e.name="NativeImageError";e.status=status;throw e;}
  if(view.getUint32(4,true)!==128||view.getUint32(8,true)!==4*pixels||
     view.getUint32(12,true)!==width||view.getUint32(16,true)!==height)
    throw new Error("GS image result has an inconsistent owned span");
  return {width,height,depth:8,channels:4,rgba:bytesView.slice(128,128+4*pixels)};
}
// Crop is measured before orientation; output dimensions apply afterward.
// Nearest preserves exact bytes. Bilinear uses alpha-weighted interpolation.
export function transformNativeRasterImage(image,{crop,orientation=1,width,height,filter="bilinear",maximumMemoryBytes=addressSpaceBytes}={}){
  const input=imageInput(image);integer(orientation,"orientation",1,8);
  const {x=0,y=0,width:cropWidth=input.width,height:cropHeight=input.height}=crop??{};
  integer(x,"crop x",0,input.width);integer(y,"crop y",0,input.height);
  integer(cropWidth,"crop width",1,input.width-x);integer(cropHeight,"crop height",1,input.height-y);
  width??=orientation>=5?cropHeight:cropWidth;height??=orientation>=5?cropWidth:cropHeight;
  integer(width,"output width",1,1073741823);integer(height,"output height",1,1073741823);
  const sampling=filter==="nearest"?0:filter==="bilinear"?1:undefined;
  if(sampling===undefined)throw new TypeError("Unknown image sampling filter");
  const descriptor=new Uint8Array(44),view=new DataView(descriptor.buffer);
  [input.width,input.height,0,x,y,cropWidth,cropHeight,orientation,width,height,sampling].forEach((v,i)=>view.setUint32(4*i,v,true));
  return execute("image_transform",width,height,[input.rgba,descriptor],[],maximumMemoryBytes);
}
export function compositeNativeRasterImages(background,foreground,{left=0,top=0,opacity=255,maximumMemoryBytes=addressSpaceBytes}={}){
  const back=imageInput(background),front=imageInput(foreground);
  integer(left,"left",-2147483648,2147483647);integer(top,"top",-2147483648,2147483647);integer(opacity,"opacity",0,255);
  return execute("image_composite",back.width,back.height,[front.rgba,back.rgba],
    [front.width,front.height,back.width,back.height,left,top,opacity],maximumMemoryBytes);
}

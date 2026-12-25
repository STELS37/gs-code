// Physical resolution policy independent of the scene's logical coordinates.
import {nativeFunctions as k} from "../scripts/legacy-archive/generated/native-raster.mjs";
export const rasterScratchBytes=Number(k.raster_frame_bytes(0n,0n));
export const defaultRasterMemoryBudget=128*1024*1024;
export const interactiveRasterMemoryBudget=16*1024*1024;
const positive=x=>Number.isSafeInteger(x)&&x>0;
export function rasterFrameBytes(width,height){
  if(!positive(width)||!positive(height))throw new Error("Invalid raster dimensions");
  return k.raster_frame_bytes(BigInt(width),BigInt(height));
}
export function planNativeRasterResolution({width,height,memoryBudget=interactiveRasterMemoryBudget}){
  if(!positive(width)||!positive(height)||!positive(memoryBudget)||memoryBudget<rasterScratchBytes+4)
    throw new Error("Invalid raster resolution request");
  const budget=BigInt(memoryBudget);
  if(rasterFrameBytes(width,height)<=budget)return {width,height};
  const transpose=height>width,major=BigInt(transpose?height:width),minor=BigInt(transpose?width:height);
  // Choose the largest aspect-preserving integer size that fits. Binary
  // search uses exact products, including huge requested resolutions.
  const dims=m=>{
    const n=(m*minor+major/2n)/major;
    return [m,n>0n?n:1n];
  };
  let lo=1n,hi=major;
  while(lo<hi){
    const mid=(lo+hi+1n)/2n,[a,b]=dims(mid);
    if(k.raster_frame_bytes(a,b)<=budget)lo=mid;else hi=mid-1n;
  }
  const [a,b]=dims(lo);
  return transpose?{width:Number(b),height:Number(a)}:{width:Number(a),height:Number(b)};
}

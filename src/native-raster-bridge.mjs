import { createNativeRasterScene, needsNativeRasterScene } from "./native-raster-scene.mjs";
import { kernelHex, semanticHash } from "../scripts/legacy-archive/generated/native-png.mjs";
import {nativeFunctions as k} from "../scripts/legacy-archive/generated/native-raster.mjs";

// Host-owned raster scenes for native window adapters. Only changed PNG
// tiles cross the renderer boundary; all coverage and paint remain canonical.
const pngTileText=(width,height,rgba)=>encodeNativeRasterPNG(width,height,rgba).toString("base64");

export function createNativeRasterBridge(presentation,read,{reduced=false,adaptive=false,collections=[]}={}){
  const scenes=new Map(),owners=new Map(),active=new Set(),instances=new Map();
  function visit(node,added){
    if(node.kind==="repeat")return;
    if(node.kind==="scene"&&needsNativeRasterScene(node)){
      const size=adaptive?{width:1,height:1}:planNativeRasterResolution({width:node.width,height:node.height});
      const renderer=createNativeRasterScene(node,read,{...size,memoryBudget:interactiveRasterMemoryBudget,reduceMotion:reduced});
      const item={id:node.id,renderer};scenes.set(node.id,item);if(added)added.push(item);
      for(const shape of node.children)owners.set(shape.id,item);
      return;
    }
    for(const child of node.children??[])visit(child,added);
  }
  for(const child of presentation.children)visit(child);
  for(const group of collections){
    const map=new Map(group.instances.map(i=>[i.key,i]));instances.set(group.id,map);
    for(const i of map.values())for(const child of i.children)visit(child);
  }
  function remove(node){
    const item=scenes.get(node.id);
    if(item){
      scenes.delete(node.id);active.delete(item);
      for(const shape of node.children)owners.delete(shape.id);
    }else for(const child of node.children??[])remove(child);
  }
  function flush(item,initial=false){
    const {renderer}=item,{surface}=renderer;
    if(initial)surface.invalidateAll();
    const {tiles}=surface.flush();
    if(renderer.active())active.add(item);else active.delete(item);
    return {id:item.id,width:surface.width,height:surface.height,active:!!renderer.active(),
      tiles:tiles.map(tile=>({...tile,png:surface.tileText(tile,pngTileText)}))};
  }
  return Object.freeze({
    get size(){return scenes.size;},
    collections(changes){
      const added=[];
      for(const change of changes){
        const map=instances.get(change.id);
        for(const key of change.removed){
          const i=map.get(key);for(const child of i.children)remove(child);
          map.delete(key);
        }
        for(const i of change.added){
          map.set(i.key,i);for(const child of i.children)visit(child,added);
        }
      }
      return added.map(item=>flush(item,true));
    },
    initialize(){return [...scenes.values()].map(item=>flush(item,true));},
    update(updates,now){
      const batches=new Map();
      for(const update of updates){
        const item=owners.get(update.id);if(!item)continue;
        let batch=batches.get(item);if(!batch)batches.set(item,batch=[]);batch.push(update);
      }
      const frames=[];
      for(const [item,batch] of batches){item.renderer.update(batch,now);frames.push(flush(item));}
      return frames;
    },
    tick(now,nextReduced,sizes=[]){
      // Validate and plan the complete batch before changing any scene.
      const planned=new Map();
      if(!Array.isArray(sizes))throw new Error("Invalid raster size batch");
      for(const size of sizes){
        const item=scenes.get(size?.id);
        if(!item||planned.has(item)||Object.keys(size).length!==3)throw new Error("Invalid raster scene identity or size");
        planned.set(item,planNativeRasterResolution({width:size.width,height:size.height}));
      }
      const work=new Set([...active,...planned.keys()]);
      // Store the preference even on idle scenes; work still contains
      // timelines which have just snapped to their endpoint.
      if(reduced!==nextReduced){
        reduced=nextReduced;
        for(const item of scenes.values())item.renderer.setReducedMotion(reduced,now);
      }
      const frames=[];
      for(const item of work){
        item.renderer.tick(now,reduced);
        const size=planned.get(item);
        if(size){
          if(!item.renderer.resize(size.width,size.height)&&!active.has(item))continue;
        }
        frames.push(flush(item));
      }
      return frames;
    }
  });
}

// --- merged from src/native-raster-png.mjs (R9) ---
// Transport adapter only. GS owns PNG chunks, scanlines, DEFLATE, CRC-32
// and Adler-32. The identical source also produces the standalone ELF.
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

// --- merged from src/native-raster-resolution.mjs (R10) ---
// Physical resolution policy independent of the scene's logical coordinates.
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

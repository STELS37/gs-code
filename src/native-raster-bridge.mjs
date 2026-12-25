import { kernelHex, semanticHash } from '../scripts/legacy-archive/generated/native-png.mjs';
import { nativeFunctions as k } from '../scripts/legacy-archive/generated/native-raster.mjs';
import { createNativeRasterSurface, rasterKernelHash, nativeRasterFacts } from './native-raster.mjs';
import { createNativeVectorShape, vectorKernelHash } from './native-vector.mjs';
import { createNativeMotion, createNativeMotionIndex, motionKernelHash } from './native-motion.mjs';
import { createNativeAffineShape, createNativeAffineMatrix, affineSlots, affineKernelHash } from './native-affine.mjs';
import { curveKernelHash } from './native-curve.mjs';
import { semanticHash as pathKernelHash } from '../scripts/legacy-archive/generated/native-path.mjs';
import { createNativeMaterial, materialSlots, materialKernelHash, hasNativeMaterialScene } from './native-material.mjs';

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

// --- Merged from src/native-raster-bridge.mjs (GS-CODE-RETIRE-ROOT-MJS-MASS-CLUSTER-R11) ---
// Memory/ABI transport only. PNG parsing, checksums, allocation arithmetic,
// DEFLATE, filters, Adam7 and sample conversion execute the generated GS kernel.
// No node:zlib, image package, host pixel decoder or filesystem is involved.
export const rasterPNGDecodeKernelHash=semanticHash;
export const rasterPNGDecodeWorkspaceBytes=1280;
const addressSpaceBytes=0x100000000,pageBytes=65536;
let _r11g1_module;
function machine(){
  _r11g1_module??=new WebAssembly.Module(Uint8Array.from({length:kernelHex.length/2},(_,i)=>Number.parseInt(kernelHex.slice(2*i,2*i+2),16)));
  return _r11g1_module;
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

// --- Merged from src/native-raster-bridge.mjs (GS-CODE-RETIRE-ROOT-MJS-MASS-CLUSTER-R11) ---
// Shared headless/application scene target. The same retained scene consumes
// canonical sparse renderer slots in Node or a browser; no painting toolkit.
export {rasterKernelHash,curveKernelHash,pathKernelHash};
export const needsNativeRasterScene=scene=>hasNativeMaterialScene(scene)||scene.children.some(shape=>shape.kind==="bezier"||shape.kind==="path");
export function createNativeRasterScene(scene,read,{width=scene.width,height=scene.height,background="#00000000",memoryBudget,reduceMotion=false,sharedFacts=nativeRasterFacts}={}){
  const makeSurface=(width,height)=>createNativeRasterSurface({width,height,logicalWidth:scene.width,logicalHeight:scene.height,background,memoryBudget,sharedFacts});
  let surface=makeSurface(width,height);
  const shapes=new Map(),active=createNativeMotionIndex();
  function rasterCommand(item,command,material){
    const spec=item.spec;
    return {...command,kind:item.matrix?spec.kind:spec.transform&&spec.kind!=="line"?"polygon":spec.kind,...material,
      ...(item.matrix?{transform:item.matrix.current()}:{}),
      ...(spec.kind==="path"?{segments:spec.segments,fill:spec.fill}:{}),
      ...(spec.kind==="line"?{stroke:spec.stroke}:{})};
  }
  function paint(item,command){
    if(command)item.local=command;
    if(item.affine){item.affine.resolve(item.local);command=item.affine.current();}
    else command=item.local;
    const spec=item.spec,material=item.material.current();
    const matrix=item.matrix?.current();
    if(item.paintedCommand===command&&item.paintedMaterial===material&&item.paintedMatrix===matrix)return;
    surface.set(spec.id,rasterCommand(item,command,material));
    item.paintedCommand=command;item.paintedMaterial=material;item.paintedMatrix=matrix;
  }
  for(const spec of scene.children){
    const vector=createNativeVectorShape(scene,spec,read),initial=vector.resolve();
    const item={spec,vector,local:initial,material:createNativeMaterial(scene,spec,read),
      ...(spec.transform?(["bezier","ellipse","path"].includes(spec.kind)?{matrix:createNativeAffineMatrix(spec,read)}:{affine:createNativeAffineShape(scene,spec,read)}):{}),
      ...(spec.motion?{motion:createNativeMotion(spec,initial,vector.enabled())}:{})};
    shapes.set(spec.id,item);paint(item,initial);
  }
  function update(updates,now=0){
    const changed=new Set();
    for(const {id,slot,value} of updates){
      const item=shapes.get(id);
      if(!item)continue;
      const model=materialSlots.includes(slot)?item.material:affineSlots.includes(slot)?item.matrix??item.affine:item.vector;
      if(!model)throw new Error("Unknown raster scene slot "+slot);
      if(model.set(slot,value))changed.add(item);
    }
    for(const item of changed){
      let command=item.vector.resolve();
      if(item.motion){
        command=item.motion.retarget(item.vector.current(),item.vector.enabled(),now,reduceMotion);
        active.track(item.spec.id,item.motion);
      }
      paint(item,command);
    }
    return changed.size;
  }
  function tick(now,reduced=reduceMotion){
    reduceMotion=Boolean(reduced);
    for(const {id,command} of active.tick(now,reduceMotion))paint(shapes.get(id),command);
  }
  function resize(width,height){
    if(width===surface.width&&height===surface.height)return false;
    // Construct and populate the new device projection before publishing it.
    // Logical geometry, material identities and timeline clocks are retained.
    const next=makeSurface(width,height);
    for(const item of shapes.values()){
      const spec=item.spec;
      next.set(spec.id,rasterCommand(item,item.paintedCommand,item.paintedMaterial));
    }
    surface=next;return true;
  }
  return Object.freeze({get surface(){return surface;},resize,update,tick,
    active:active.size,
    setReducedMotion(value,now){reduceMotion=Boolean(value);if(reduceMotion)tick(now);}
  });
}
export function createNativeRasterPresentation(presentation,sceneId,read,options){
  if(presentation.vectorKernel!==vectorKernelHash||
    presentation.motionKernel!==undefined&&presentation.motionKernel!==motionKernelHash||
    presentation.affineKernel!==undefined&&presentation.affineKernel!==affineKernelHash||
    presentation.materialKernel!==undefined&&presentation.materialKernel!==materialKernelHash||
    presentation.curveKernel!==undefined&&presentation.curveKernel!==curveKernelHash||
    presentation.pathKernel!==undefined&&presentation.pathKernel!==pathKernelHash)throw new Error("Incompatible raster presentation geometry");
  let found,conditions=[];
  function visit(node,parents){
    const path=node.when===undefined?parents:[...parents,node.when];
    if(node.kind==="scene"&&node.id===sceneId){found=node;conditions=path;return;}
    for(const child of node.children??[])visit(child,path);
  }
  for(const node of presentation.children)visit(node,[]);
  if(!found)throw new Error("Unknown raster scene "+sceneId);
  return {scene:found,visible:conditions.every(b=>read(b)===true),
    renderer:createNativeRasterScene({...found,children:conditions.every(b=>read(b)===true)?found.children:[]},read,options)};
}

import { nativeFunctions as k, semanticHash } from "../scripts/legacy-archive/generated/native-raster.mjs";
import { createNativeGradientRamp, createNativeGradientAxis, rgbColor, nativeTransferRange, createNativePhaseTransfer, createNativeMaterial, materialSlots, materialKernelHash, hasNativeMaterialScene } from "./native-material.mjs";
import { withRasterPixelWorkspace, rasterPixelWorkspaceBytes } from "./native-raster-pixels.mjs";
import { scanNativePolygonBand, decodeNativePolygonBandRow } from "./native-raster-geometry.mjs";
import { projectNativeCurve, projectNativePath, curveKernelHash } from "./native-curve.mjs";
import { nativePathTopology, pathFillRules } from "./native-path.mjs";
import { nativeFunctions as pathKernel, semanticHash as pathKernelHash } from "../scripts/legacy-archive/generated/native-path.mjs";
import { nativeResources } from "./evolution.mjs";
import { kernelHex } from "../scripts/legacy-archive/generated/native-png.mjs";
import { createNativeVectorShape, vectorKernelHash } from "./native-vector.mjs";
import { createNativeMotion, createNativeMotionIndex, motionKernelHash } from "./native-motion.mjs";
import { createNativeAffineShape, createNativeAffineMatrix, affineSlots, affineKernelHash } from "./native-affine.mjs";

// Retained CPU rasterizer. No DOM, Canvas, GPU or external imaging library.
// Coverage: 2x2 sample grid; geometry quantized to 1/256 device pixel.
// Color: RGBA8 premultiplied per sample, ordered source-over, straight RGBA output.
export const rasterKernelHash=semanticHash;
const Q=256n,H=128n,C=64n,TILE=32;
// Packed prefix sums of the eight bits of a transition byte. The
// native byte view defines lane order on either machine endianness.
// Adding/subtracting a replicated phase cannot carry between lanes:
// every decoded phase is already proved to be a byte.
let phaseByteSums;
function phaseBytePrefixes(){
  if(phaseByteSums)return phaseByteSums;
  const words=new Uint32Array(512),bytes=new Uint8Array(words.buffer);
  for(let mask=0;mask<256;mask++){
    let sum=0;
    for(let bit=0;bit<8;bit++){sum+=(mask>>>bit)&1;bytes[mask*8+bit]=sum;}
  }
  return phaseByteSums={words,bytes};
}
const equal=(a,b)=>a.length===b.length&&a.every((x,i)=>x===b[i]);
const integer=(x,min)=>Number.isSafeInteger(x)&&x>=min;
const color=(value)=>{
  if(typeof value!=="string"||!/^#[0-9a-fA-F]{6}([0-9a-fA-F]{2})?$/.test(value))throw new Error("Invalid raster RGB(A) color");
  return [1,3,5,7].map((i)=>i===7&&value.length===7?255:parseInt(value.slice(i,i+2),16));
};
const divRound=(n,d)=>Math.floor((n+d/2)/d);
const ceilDiv=(a,b)=>{if(b<0n){a=-a;b=-b;}return a>=0n?(a+b-1n)/b:a/b;};
const floorDiv=(a,b)=>-ceilDiv(-a,b);
const sampleStart=x=>Number(ceilDiv(x-C,H));
function isqrt(n){
  if(n<=0n)return 0n;
  // Integer Newton iteration, including inputs above floating-point range.
  let x=1n<<BigInt(Math.ceil(n.toString(2).length/2));
  for(;;){const y=(x+n/x)/2n;if(y>=x)return x;x=y;}
}
function makePaint(rgb,opacity){
  const a=divRound(rgb[3]*opacity,255),channels=[...rgb.slice(0,3),255];
  const premul=channels.map(v=>divRound(v*a,255));
  const transferKey=channels.slice(0,3).join(",")+","+a;
  if(a===0||a===255)return {a,premul,transferKey};
  // Compile the GS numerator into lookup tables once per distinct paint.
  const tables=channels.map(s=>Uint8Array.from({length:256},(_,d)=>
    Number((k.raster_over(BigInt(s),BigInt(d),BigInt(a))+127n)/255n)));
  return {a,premul,tables,transferKey};
}
function boundsFor(kind,points,width,height){
  if(!points.length)return null;
  let x0=points[0],x1=x0,y0=points[1],y1=y0;
  for(let i=2;i<points.length;i+=2){
    if(points[i]<x0)x0=points[i];if(points[i]>x1)x1=points[i];
    if(points[i+1]<y0)y0=points[i+1];if(points[i+1]>y1)y1=points[i+1];
  }
  // Conservative pixel bounds, including the right/bottom boundary sample.
  const l=Math.max(0,Math.floor(Number(x0)/256)),t=Math.max(0,Math.floor(Number(y0)/256));
  const r=Math.min(width,Math.floor(Number(x1)/256)+1),b=Math.min(height,Math.floor(Number(y1)/256)+1);
  return l<r&&t<b?{l,t,r,b}:null;
}
function makeGeometry(command,fit,width,height,previous){
  const {kind,coords,visible}=command;
  if(!visible)return null;
  const q=(x,i)=>BigInt(Math.round((x*fit.scale+(i%2?fit.y:fit.x))*256));
  let points,type=kind,clip,curveMetrics,path;
  if(kind==="path"){
    path=projectNativePath(command,fit,width,height,previous?.path);
    clip=path.clip;curveMetrics=path.metrics;type="polygon";
    points=path.contours.flatMap(c=>c.points);
    if(points.length<6)return null;
  }else if(kind==="bezier"||kind==="ellipse"&&command.transform){
    const curve=projectNativeCurve(command,fit,width,height);
    points=curve.points.flat();clip=curve.clip;curveMetrics=curve.metrics;type="polygon";
    if(points.length<6)return null;
  }else points=coords.map(q);
  if(kind==="line"){
    const [a,b,c,d]=coords,dx=c-a,dy=d-b,len=Math.hypot(dx,dy);
    if(!len)return null;
    const w=(command.stroke??2)/2,nx=-dy/len*w,ny=dx/len*w;
    // Butt caps. Stroke expansion is quantized at the same pixel boundary.
    points=[a+nx,b+ny,c+nx,d+ny,c-nx,d-ny,a-nx,b-ny].map(q);type="polygon";
  }
  if(type!=="polygon"){
    const [a,b,c,d]=points;
    if(a>=c||b>=d)return null;
  }
  const bounds=boundsFor(type,points,width,height);
  if(!bounds)return null;
  if(clip){
    bounds.l=Math.max(bounds.l,Math.floor(Number(clip[0])/256));
    bounds.t=Math.max(bounds.t,Math.floor(Number(clip[1])/256));
    bounds.r=Math.min(bounds.r,Math.ceil(Number(clip[2])/256));
    bounds.b=Math.min(bounds.b,Math.ceil(Number(clip[3])/256));
    if(bounds.l>=bounds.r||bounds.t>=bounds.b)return null;
  }
  // A compound path covers only the union of its contour bounds. Keep
  // independently reusable contours and avoid scanning disjoint Y ranges.
  const sameClip=previous?.clip===undefined?clip===undefined:clip!==undefined&&equal(previous.clip,clip);
  const oldContours=new Map(sameClip?previous?.contours?.map(c=>[c.source,c])??[]:[]);
  const contours=path?.contours.map(c=>{
    const old=oldContours.get(c);
    if(old)return old;
    const b=boundsFor(type,c.points,width,height);
    if(b&&clip){
      b.l=Math.max(b.l,Math.floor(Number(clip[0])/256));b.t=Math.max(b.t,Math.floor(Number(clip[1])/256));
      b.r=Math.min(b.r,Math.ceil(Number(clip[2])/256));b.b=Math.min(b.b,Math.ceil(Number(clip[3])/256));
    }
    return {source:c,points:c.points,bounds:b&&b.l<b.r&&b.t<b.b?b:null};
  });
  // Rectangles have an exact rectangular support in the existing 2x2
  // sample lattice. A full opaque cover is a constructive overwrite
  // witness, not an approximation based on conservative pixel bounds.
  const sampleRect=type==="rect"?[
    Math.max(0,sampleStart(points[0])),Math.max(0,sampleStart(points[1])),
    Math.min(width*2,sampleStart(points[2])),Math.min(height*2,sampleStart(points[3]))
  ]:undefined;
  if(sampleRect){
    const [l,t,r,b]=sampleRect;
    if(l>=r||t>=b)return null;
    // Exact discrete support: an edge touching the next tile without
    // covering any of its samples has no raster dependency there.
    bounds.l=Math.floor(l/2);bounds.t=Math.floor(t/2);
    bounds.r=Math.ceil(r/2);bounds.b=Math.ceil(b/2);
  }
  return {type,points,bounds,clip,curveMetrics,path,contours,sampleRect,fill:command.fill??"evenodd"};
}
function scanSpan(g,sy,width){
  const y=BigInt(sy)*H+C,p=g.points;
  if(g.clip&&(y<g.clip[1]||y>=g.clip[3]))return null;
  const minX=g.clip?Math.max(0,sampleStart(g.clip[0])):0,maxX=g.clip?Math.min(width*2,sampleStart(g.clip[2])):width*2;
  let lo,hi;
  if(g.type==="rect"){
    if(y<p[1]||y>=p[3])return null;
    lo=sampleStart(p[0]);hi=sampleStart(p[2]);
  }else if(g.type==="ellipse"){
    const [a,b,c,d]=p,w=c-a,h=d-b,dy=2n*y-b-d;
    if(dy< -h||dy>h)return null;
    const dx=isqrt(k.raster_ellipse_limit(w,h,dy)/(h*h));
    lo=Number(ceilDiv(a+c-dx-2n*C,2n*H));
    hi=Number(floorDiv(a+c+dx-2n*C,2n*H)+1n);
  }else{
    // Even-odd filling, including concave paths. Crossing positions are
    // exact rational values projected onto the discrete sample lattice.
    const crossings=[],nonzero=g.fill==="nonzero";
    function edges(points){
      for(let i=0;i<points.length;i+=2){
        const j=(i+2)%points.length,x0=points[i],y0=points[i+1],x1=points[j],y1=points[j+1];
        // The existing fast half-open filter is equivalent to the proved
        // oriented rule; use the GS sign for winding accumulation.
        if((y0<=y&&y<y1)||(y1<=y&&y<y0)){
          const den=y1-y0,n=k.raster_crossing(x0,y0,x1,y1,y),s=ceilDiv(n-C*den,H*den);
          crossings.push({s,delta:nonzero?Number(pathKernel.path_crossing_sign(y0,y1,y)):1});
        }
      }
    }
    if(g.contours){
      for(const contour of g.contours){
        const b=contour.bounds;
        // A contour outside the horizontal viewport contributes cancelling
        // crossings, but a containing contour must still participate.
        if(b&&sy>=b.t*2&&sy<b.b*2)edges(contour.points);
      }
    }else edges(p);
    crossings.sort((a,b)=>a.s<b.s?-1:a.s>b.s?1:0);
    const spans=[];
    let winding=0,inside=false,start=0n;
    for(let i=0;i<crossings.length;){
      const s=crossings[i].s,was=inside;
      do{
        if(nonzero)winding+=crossings[i].delta;
        else inside=g.contours?pathKernel.path_even_crossing(inside,1n):!inside;
        i++;
      }while(i<crossings.length&&crossings[i].s===s);
      if(nonzero)inside=winding!==0;
      if(!was&&inside)start=s;
      else if(was&&!inside){
        const a=Math.max(minX,Number(start)),b=Math.min(maxX,Number(s));
        if(a<b)spans.push([a,b]);
      }
    }
    return spans.length?spans:null;
  }
  lo=Math.max(minX,lo);hi=Math.min(maxX,hi);
  return lo<hi?[[lo,hi]]:null;
}
function validate(command){
  const path=command?.kind==="path",fillable=path||command?.kind==="polygon"||command?.kind==="bezier"||
    command?.kind==="ellipse"&&command.transform!==undefined,
    expected=path?nativePathTopology(command.segments).keys.length:command?.kind==="bezier"?8:4;
  if(fillable&&!pathFillRules.includes(command.fill??"evenodd"))throw new Error("Invalid raster fill rule");
  if(!command||!["rect","ellipse","line","polygon","bezier","path"].includes(command.kind)||typeof command.visible!=="boolean"||
    !Array.isArray(command.coords)||!command.coords.every(Number.isFinite)||
    (command.visible?(command.kind==="polygon"?(command.coords.length<6||command.coords.length%2):command.coords.length!==expected):
      command.coords.length!==0&&command.coords.length!==expected&&command.kind!=="polygon")||
    (command.transform!==undefined&&(!["ellipse","bezier","path"].includes(command.kind)||!Array.isArray(command.transform)||command.transform.length!==6||
      !command.transform.every(v=>typeof v==="string"&&/^(0|-?[1-9][0-9]*)$/.test(v))))||
    (path||command.kind==="bezier"||command.transform)&&!command.coords.every(v=>Number.isInteger(v*2048))||
    !integer(command.opacity??255,0)||(command.opacity??255)>255||
    (command.kind==="line"&&(!Number.isFinite(command.stroke??2)||(command.stroke??2)<=0)))throw new Error("Invalid raster command");
  const gradient=command.gradient;
  if(gradient!==undefined){
    if(command.color!==undefined||!gradient||!Array.isArray(gradient.coords)||gradient.coords.length!==4||
      !gradient.coords.every(Number.isFinite)||!rgbColor(gradient.from)||!rgbColor(gradient.to))throw new Error("Invalid raster gradient");
  }else color(command.color);
  return {kind:command.kind,visible:command.visible,coords:[...command.coords],...(path?{segments:[...command.segments]}:{}),
    ...(fillable?{fill:command.fill??"evenodd"}:{}),...(command.transform?{transform:[...command.transform]}:{}),
    ...(gradient?{gradient:{coords:[...gradient.coords],from:gradient.from.toLowerCase(),to:gradient.to.toLowerCase()}}:{color:command.color.toLowerCase()}),
    opacity:command.opacity??255,...(command.kind==="line"?{stroke:command.stroke??2}:{})};
}
const sameGradient=(a,b)=>a===undefined?b===undefined:b!==undefined&&a.from===b.from&&a.to===b.to&&equal(a.coords,b.coords);
const sameGeometry=(a,b)=>a&&a.kind===b.kind&&a.visible===b.visible&&a.stroke===b.stroke&&equal(a.coords,b.coords)&&a.fill===b.fill&&
  (a.segments===undefined?b.segments===undefined:b.segments!==undefined&&equal(a.segments,b.segments))&&
  (a.transform===undefined?b.transform===undefined:b.transform!==undefined&&equal(a.transform,b.transform));
const sameCommand=(a,b)=>sameGeometry(a,b)&&a.color===b.color&&sameGradient(a.gradient,b.gradient)&&a.opacity===b.opacity;
// The fill operation is a commutative crossing count over a multiset of
// contours. A row outside every changed contour support has exactly the
// old crossing count. Multiplicity and clip identity matter.
function changedContourBounds(before,after){
  if(!before?.contours||!after?.contours||before.fill!==after.fill||
    (before.clip===undefined?after.clip!==undefined:after.clip===undefined||!equal(before.clip,after.clip)))return;
  const counts=new Map();
  for(const c of before.contours)counts.set(c,(counts.get(c)??0)-1);
  for(const c of after.contours)counts.set(c,(counts.get(c)??0)+1);
  return [...counts].filter(([c,n])=>n&&c.bounds).map(([c])=>c.bounds);
}

// Cross-surface facts have no scene identity or mutable renderer state.
// The exact key is the authority; interned ordinals are never recycled.
// An evicted identity can only cause a miss, not a false equivalence.
const rasterFactPools=new WeakMap(),zeroRasterFrame=Object.freeze({mode:"constant",value:0,bytes:132});
export function createNativeRasterFactPool({maxBytes=8*1024*1024,resources=nativeResources}={}){
  if(!integer(maxBytes,0))throw new Error("Invalid raster fact budget");
  if(resources!==false&&(!resources||typeof resources.register!=="function"||typeof resources.budget!=="function"))
    throw new Error("Invalid raster resource pool");
  const entries=new Map(),payloads=new Map(),objects=new WeakMap();
  let bytes=0,payloadBytes=0,serial=0n,hits=0,misses=0,evictions=0,closed=false;
  function drop(key,entry){
    entries.delete(key);bytes-=entry.bytes;
    if(entry.payload){
      const owner=payloads.get(entry.payload);
      if(!--owner.refs){payloads.delete(entry.payload);bytes-=owner.bytes;payloadBytes-=owner.bytes;}
    }
  }
  function evict(){
    const [key,entry]=entries.entries().next().value;
    drop(key,entry);evictions++;
  }
  function reclaim(target){
    while(bytes>target&&entries.size)evict();
    return bytes;
  }
  const client=resources===false?null:resources.register("raster-facts",reclaim);
  function account(){client?.update(bytes);}
  function get(key){
    if(closed)return;
    const entry=entries.get(key);
    if(!entry){misses++;return;}
    entries.delete(key);entries.set(key,entry);hits++;
    return entry.value;
  }
  function put(key,value,cost,payload,payloadCost=0){
    if(closed)return value;
    const size=cost+128+key.length*2,
      budget=resources===false?maxBytes:Math.min(maxBytes,resources.budget());
    if(!Number.isSafeInteger(size+payloadCost)||size+payloadCost>budget)return value;
    const old=entries.get(key);if(old)drop(key,old);
    while(bytes+size+(payload&&!payloads.has(payload)?payloadCost:0)>budget)evict();
    if(payload){
      let owner=payloads.get(payload);
      if(!owner){
        owner={refs:0,bytes:payloadCost};payloads.set(payload,owner);
        bytes+=payloadCost;payloadBytes+=payloadCost;
      }
      owner.refs++;
    }
    entries.set(key,{value,bytes:size,payload});bytes+=size;account();
    return value;
  }
  const internal={get,put,capacity(){
    return closed?0:resources===false?maxBytes:Math.min(maxBytes,resources.budget());
  },intern(key){
    key="identity:"+key;
    return get(key)??put(key,(++serial).toString(),32);
  },objectIdentity(value){
    let id=objects.get(value);
    if(id===undefined){id=(++serial).toString();objects.set(value,id);}
    return id;
  },run(fn){return closed||!client?fn():client.run(fn);}};
  const pool=Object.freeze({
    stats(){
      const kinds={};
      for(const [key,entry] of entries){
        const kind=key.slice(0,key.indexOf(":"));
        const group=kinds[kind]??={entries:0,estimatedBytes:0};
        group.entries++;group.estimatedBytes+=entry.bytes;
      }
      return {maxBytes,estimatedBytes:bytes,entries:entries.size,hits,misses,evictions,kinds,closed,
        sharedPayloads:payloads.size,sharedPayloadEstimatedBytes:payloadBytes};
    },
    setBudget(value){
      if(!integer(value,0)||closed)throw new Error("Invalid raster fact budget");
      maxBytes=value;reclaim(value);account();
    },
    clear(){if(!closed){reclaim(0);account();}},
    close(){if(!closed){reclaim(0);client?.close();closed=true;}}
  });
  rasterFactPools.set(pool,internal);return pool;
}
let _nativeRasterFacts;
const getDefaultNativeRasterFacts=()=>_nativeRasterFacts??=createNativeRasterFactPool();
export const nativeRasterFacts=new Proxy({},{get(_t,p){const m=getDefaultNativeRasterFacts(),v=m[p];return typeof v==='function'?v.bind(m):v;},has(_t,p){return p in getDefaultNativeRasterFacts();},ownKeys(){return Reflect.ownKeys(getDefaultNativeRasterFacts());},getOwnPropertyDescriptor(_t,p){return Object.getOwnPropertyDescriptor(getDefaultNativeRasterFacts(),p);}});
function immutableFactBytes(value,seen=new Set()){
  if(value===null||value===undefined)return 8;
  if(typeof value==="string")return 32+value.length*2;
  if(typeof value==="bigint")return 32+Math.ceil(value.toString(16).length/2);
  if(typeof value!=="object")return 16;
  if(seen.has(value))return 8;
  seen.add(value);
  if(ArrayBuffer.isView(value))return 64+value.byteLength;
  if(Array.isArray(value))return 48+value.reduce((n,v)=>n+8+immutableFactBytes(v,seen),0);
  return 64+Object.entries(value).reduce((n,[key,v])=>n+24+key.length*2+immutableFactBytes(v,seen),0);
}
export function createNativeRasterSurface({width,height,logicalWidth=width,logicalHeight=height,background="#00000000",memoryBudget=defaultRasterMemoryBudget,sharedFacts=false}){
  if(!integer(width,1)||!integer(height,1)||!integer(logicalWidth,1)||!integer(logicalHeight,1)||
     !integer(memoryBudget,1)||rasterFrameBytes(width,height)>BigInt(memoryBudget))
    throw new Error("Raster dimensions exceed frame allocation budget");
  const shared=sharedFacts===false?undefined:rasterFactPools.get(sharedFacts);
  if(sharedFacts!==false&&!shared)throw new Error("Invalid raster fact pool");
  const fit={logicalWidth,logicalHeight,scale:Math.min(width/logicalWidth,height/logicalHeight)};
  fit.x=(width-logicalWidth*fit.scale)/2;fit.y=(height-logicalHeight*fit.scale)/2;
  let pixelWorkspace,scratchWords;
  const columns=Math.ceil(width/TILE),rows=Math.ceil(height/TILE),count=columns*rows,
    frames=new Array(count);
  const zeroFrame=zeroRasterFrame;
  let framePayloadBytes=0,frameEstimatedBytes=0,residentFrameTiles=0,frameFactBuilds=0,sharedFrameAdoptions=0,
    contentFrameAdoptions=0,tileTextBuilds=0,tileTextHits=0;
  const entries=new Map(),buckets=new Map(),dirty=new Set(),dirtyRanks=new Map();
  const paintCache=new Map(),paletteCache=new Map(),opaqueRanks=new WeakMap();
  const bg=makePaint(color(background),255).premul;
  const packBytes=new Uint8Array(4),packWord=new Uint32Array(packBytes.buffer);
  const word=rgba=>{packBytes.set(rgba);return packWord[0];};
  const bgWord=word(bg),backgroundWord=word([...bg.slice(0,3).map(v=>bg[3]?Math.min(255,divRound(v*255,bg[3])):0),bg[3]]),
    projectionKey=JSON.stringify([width,height,logicalWidth,logicalHeight]);
  let sharedGeometryHits=0,sharedPaintHits=0,flushGeneration=0;
  const phaseObservations=new WeakMap();
  // Exact retained facts share one spare-memory budget. Both sample
  // coverage and ordered compositing prefixes are optional accelerators.
  // Metadata estimates are accounted alongside actual sample buffers.
  const coverageBudget=Math.max(0,Math.min(8*1024*1024,memoryBudget-Number(rasterFrameBytes(width,height)))),
    coverage=new Map(),prefixes=new Map(),factsLRU=new Map();
  let coverageBytes=0,prefixBytes=0,rowCount=0,sequence=0,geometryBuilds=0,
    coveredUpdates=0,partialCoveredUpdates=0,reusedContourRows=0,forceAll=true,committed=false;
  function dropFact(record){
    factsLRU.delete(record);
    if(record.kind==="prefix"){
      prefixes.delete(record.tile);prefixBytes-=record.bytes;
    }else{
      coverageBytes-=record.bytes;rowCount--;
      const rows=coverage.get(record.geometry);
      rows.delete(record.sy);if(!rows.size)coverage.delete(record.geometry);
    }
  }
  function touchFact(record){factsLRU.delete(record);factsLRU.set(record,true);}
  function retainFact(record){
    if(record.bytes>coverageBudget)return false;
    while(coverageBytes+prefixBytes+record.bytes>coverageBudget)dropFact(factsLRU.keys().next().value);
    if(record.kind==="prefix"){
      prefixes.set(record.tile,record);prefixBytes+=record.bytes;
    }else{
      let rows=coverage.get(record.geometry);
      if(!rows)coverage.set(record.geometry,rows=new Map());
      rows.set(record.sy,record);coverageBytes+=record.bytes;rowCount++;
    }
    factsLRU.set(record,true);return true;
  }
  function forgetCoverage(geometry){
    const rows=coverage.get(geometry);
    if(rows)for(const record of rows.values())dropFact(record);
  }
  function reviseCoverage(before,after,bounds){
    if(before===after)return;
    const rows=coverage.get(before);
    if(!rows)return;
    if(bounds===undefined){forgetCoverage(before);return;}
    // Move only exact unchanged sample rows to the new geometry root.
    // The LRU keeps its original residency and cost; no second copy.
    let retained;
    for(const record of rows.values()){
      if(bounds.some(b=>record.sy>=b.t*2&&record.sy<b.b*2))dropFact(record);
      else{
        rows.delete(record.sy);record.geometry=after;
        if(!retained)retained=new Map();
        retained.set(record.sy,record);reusedContourRows++;
      }
    }
    coverage.delete(before);
    if(retained)coverage.set(after,retained);
  }
  function retainedSpan(geometry,sy,stats){
    const record=coverage.get(geometry)?.get(sy);
    if(record){
      touchFact(record);stats.coverageHits++;return record.span;
    }
    const key=shared&&geometry.sharedIdentity!==undefined?"row:"+geometry.sharedIdentity+":"+sy:undefined;
    let span=key===undefined?undefined:shared.get(key);
    if(span!==undefined)stats.sharedRowHits++;
    else{
      span=scanSpan(geometry,sy,width);stats.scanlines++;
      if(key!==undefined)shared.put(key,span,64+64*(span?.length??0));
    }
    retainFact({kind:"row",geometry,sy,span,bytes:128+64*(span?.length??0)});
    return span;
  }
  function sampleSupport(g){
    return g.sampleRect??[g.bounds.l*2,g.bounds.t*2,g.bounds.r*2,g.bounds.b*2];
  }
  function rectangleCoversChange(tile,rank,g,bucket){
    if(!g||!bucket?.size)return false;
    const b=sampleSupport(g),x=tile%columns*TILE*2,y=Math.floor(tile/columns)*TILE*2,
      l=Math.max(x,b[0]),t=Math.max(y,b[1]),r=Math.min(x+TILE*2,width*2,b[2]),
      bottom=Math.min(y+TILE*2,height*2,b[3]);
    if(l>=r||t>=bottom)return true;
    // Use the current ordered scene, not an obsolete committed mask.
    // A changed cover is itself an edit and must either be hidden by
    // a still higher cover or dirty its own old/new support.
    for(const item of bucket){
      const cover=item.geometry?.sampleRect;
      if(item.rank>rank&&item.paint.paint.a===255&&cover&&
        cover[0]<=l&&cover[1]<=t&&cover[2]>=r&&cover[3]>=bottom)return true;
    }
    return false;
  }
  function markTile(tile,rank,g){
    // The prefix is an exact source-over result before an exclusive
    // layer rank. An edit below that boundary invalidates it even if a
    // higher opaque cover makes the edit invisible in the current frame.
    const prefix=prefixes.get(tile);
    if(prefix&&rank<prefix.cut)dropFact(prefix);
    const bucket=buckets.get(tile),barrier=opaqueRanks.get(bucket);
    // If the last committed tile contains an unchanged higher opaque
    // cover, edits strictly below it cannot affect a single sample.
    // A changed/deleted cover always marks its own tiles; lower edits
    // then become visible when that tile is recomputed.
    if(barrier!==undefined&&rank<barrier){coveredUpdates++;return;}
    if(committed&&!dirty.has(tile)&&rectangleCoversChange(tile,rank,g,bucket)){
      partialCoveredUpdates++;return;
    }
    dirty.add(tile);
    if(committed)dirtyRanks.set(tile,Math.min(dirtyRanks.get(tile)??rank,rank));
  }
  for(let i=0;i<count;i++)dirty.add(i);
  function addBoundsTiles(out,bounds){
    if(!bounds)return;
    const {l,t,r,b}=bounds;
    for(let y=Math.floor(t/TILE);y<=Math.floor((b-1)/TILE);y++)
      for(let x=Math.floor(l/TILE);x<=Math.floor((r-1)/TILE);x++)out.add(y*columns+x);
  }
  function tileKeys(g){
    const out=new Set();
    if(g?.contours){for(const c of g.contours)addBoundsTiles(out,c.bounds);}
    else addBoundsTiles(out,g?.bounds);
    return out;
  }
  function remove(entry,mark=true){
    for(const tile of entry.tiles){
      if(mark)markTile(tile,entry.rank,entry.geometry);
      const bucket=buckets.get(tile);bucket.delete(entry);
      if(!bucket.size)buckets.delete(tile);
    }
  }
  function add(entry,mark=true){
    for(const tile of entry.tiles){
      if(mark)markTile(tile,entry.rank,entry.geometry);
      let bucket=buckets.get(tile);
      if(!bucket)buckets.set(tile,bucket=new Set());
      bucket.add(entry);
    }
  }
  function retainPaint(c){
    const g=c.gradient,key=g?"gradient:"+g.coords.join(",")+":"+g.from+":"+g.to+":"+c.opacity:c.color+":"+c.opacity;
    let entry=paintCache.get(key);
    if(!entry){
      if(g){
        const paletteKey=g.from+":"+g.to;
        let palette=paletteCache.get(paletteKey);
        if(!palette){
          const factKey="palette:"+paletteKey;
          let ramp=shared?.get(factKey);
          if(ramp!==undefined)sharedPaintHits++;
          else{
            ramp=createNativeGradientRamp(g.from,g.to);
            shared?.put(factKey,ramp,ramp.byteLength+64);
          }
          palette={key:paletteKey,refs:0,ramp};paletteCache.set(paletteKey,palette);
        }
        palette.refs++;
        const axisKey="axis:"+projectionKey+":"+JSON.stringify(g.coords);
        let axis=shared?.get(axisKey);
        if(axis!==undefined)sharedPaintHits++;
        else{axis=createNativeGradientAxis(g.coords,fit);shared?.put(axisKey,axis,512);}
        entry={key,refs:0,palette,paint:{a:c.opacity,axis,ramp:palette.ramp,
          rampKey:paletteKey+":"+c.opacity}};
      }else{
        const factKey="paint:"+key;
        let paint=shared?.get(factKey);
        if(paint!==undefined)sharedPaintHits++;
        else{
          paint=makePaint(color(c.color),c.opacity);
          if(paint.a===255)paint.word=word(paint.premul);
          shared?.put(factKey,paint,immutableFactBytes(paint));
        }
        entry={key,paint,refs:0};
      }
      paintCache.set(key,entry);
    }
    entry.refs++;return entry;
  }
  function releasePaint(entry){
    if(--entry.refs)return;
    paintCache.delete(entry.key);
    if(entry.palette&&!--entry.palette.refs)paletteCache.delete(entry.palette.key);
  }
  function geometryBasis(g){
    if(!shared||!g||g.sampleRect)return;
    const [ox,oy]=g.points,relative=points=>points.map((v,i)=>(v-(i%2?oy:ox)).toString()),
      points=g.contours?g.contours.map(c=>relative(c.points)):relative(g.points),
      identity=shared.intern(JSON.stringify([g.type,g.fill,points]));
    const b=g.bounds;
    return {identity,ox,oy,bounds:[b.l*2,b.t*2,b.r*2,b.b*2],
      clip:g.clip?.map(sampleStart),contours:g.contours?.map(c=>c.bounds?[c.bounds.t*2,c.bounds.b*2]:null)};
  }
  function materialBasis(command,paint){
    if(!shared)return;
    if(!command.gradient)return {solid:command.color.slice(0,7)+":"+paint.a};
    const [x0,y0,x1,y1]=paint.axis.key.split(",").map(BigInt),dx=x1-x0,dy=y1-y0,
      identity=shared.intern(JSON.stringify([command.gradient.from,command.gradient.to,paint.a,dx.toString(),dy.toString()]));
    return {identity,dx,dy,phase:C*(dx+dy)-x0*dx-y0*dy};
  }
  function set(id,command){
    if(typeof id!=="string"||!id)throw new Error("Invalid raster shape identity");
    const next=validate(command),old=entries.get(id);
    if(sameCommand(old?.command,next))return false;
    const paint=retainPaint(next);
    let geometry;
    try{
      if(paint.paint.a){
        if(old?.paint.paint.a&&sameGeometry(old.command,next))geometry=old.geometry;
        else{
          const identity=shared?.intern(JSON.stringify([projectionKey,next.kind,next.visible,next.coords,next.stroke,next.segments,next.fill,next.transform])),
            key=identity===undefined?undefined:"geometry:"+identity;
          // Keep local path lineage when a contour changes. A cached
          // cold projection must not replace its incremental provenance.
          let fact=key===undefined||next.kind==="path"&&old?.geometry?undefined:shared.get(key);
          if(fact!==undefined)sharedGeometryHits++;
          else{
            fact=makeGeometry(next,fit,width,height,old?.geometry);geometryBuilds++;
            if(key!==undefined&&!(next.kind==="path"&&old?.geometry))shared.put(key,fact,immutableFactBytes(fact));
          }
          // Local geometry identity remains distinct for row transfer
          // and deletion. Only immutable coordinates/contours are shared.
          geometry=fact?{...fact,sharedIdentity:identity,basis:geometryBasis(fact)}:null;
        }
      }else geometry=null;
    }
    catch(e){releasePaint(paint);throw e;}
    const tiles=tileKeys(geometry);
    // A change to one closed contour can affect the winding only inside
    // its old/new support. Other contours remain in the same paint layer.
    const bounds=changedContourBounds(old?.geometry,geometry),local=bounds!==undefined&&old.paint===paint;
    if(local){
      for(const b of bounds)addBoundsTiles({add:tile=>markTile(tile,old.rank,{bounds:b})},b);
    }
    if(old){
      remove(old,!local);releasePaint(old.paint);
      reviseCoverage(old.geometry,geometry,bounds);
    }
    const entry={id,rank:old?.rank??sequence++,command:next,geometry,tiles,paint,
      materialBasis:geometry?materialBasis(next,paint.paint):undefined};
    entries.set(id,entry);add(entry,!local);
    return true;
  }
  function region(index){
    const x=index%columns*TILE,y=Math.floor(index/columns)*TILE;
    return {x,y,width:Math.min(TILE,width-x),height:Math.min(TILE,height-y)};
  }
  function spanAt(g,sy,rowCache,stats,tileX,tileY,sw,sh){
    if(g.sampleRect){
      const [l,t,r,b]=g.sampleRect;
      return sy>=t&&sy<b?[[l,r]]:null;
    }
    let cache=rowCache.get(g);
    if(!cache)rowCache.set(g,cache=new Map());
    if(coverage.get(g)?.has(sy))return retainedSpan(g,sy,stats);
    const geometryVertices=(g.points?.length??0)/2;
    if(g.type==="polygon"&&!g.contours&&g.fill==="nonzero"&&geometryVertices>=192&&geometryVertices<=320&&tileX!==undefined){
      const windowX=Math.floor(tileX/1024)*1024,
        bandX=Math.max(windowX,Math.floor(g.bounds.l*2/64)*64),
        bandEnd=Math.min(windowX+1024,Math.ceil(g.bounds.r*2/64)*64,width*2),
        segments=Math.ceil((bandEnd-bandX)/64),
        bandY=Math.max(tileY,g.bounds.t*2),bandBottom=Math.min(tileY+sh,g.bounds.b*2),
        bandRows=bandBottom-bandY;
      if(segments>0&&segments<=16&&bandRows>0){
        const key="band:"+bandX+":"+bandY+":"+segments+":"+bandRows;
        let band=cache.get(key);
        if(band===undefined){
          const result=scanNativePolygonBand(g,bandX,bandY,segments,bandRows);
          if(result){
            band={...result,bandX,bandY,rows:new Map()};
            stats.nativeGeometryBands++;stats.nativeGeometryTiles+=segments;stats.nativeGeometryEdges+=result.edges;
          }else{band=null;stats.geometryFallbackBands++;stats.geometryFallbackTiles++;}
          cache.set(key,band);
        }
        if(band){
          let row=band.rows.get(sy-bandY);
          if(row===undefined){
            row=decodeNativePolygonBandRow(band,sy-bandY,bandX);
            if(row)row=row.map(([a,b])=>[a,Math.min(b,width*2)]).filter(([a,b])=>a<b);
            if(row&&!row.length)row=null;
            band.rows.set(sy-bandY,row);
            if(!coverage.get(g)?.has(sy))
              retainFact({kind:"row",geometry:g,sy,span:row,bytes:128+64*(row?.length??0)});
          }
          return row;
        }
      }
    }
    const key="row:"+sy;
    let span=cache.get(key);
    if(span===undefined){span=retainedSpan(g,sy,stats);cache.set(key,span);}
    return span;
  }
  function coversTile(g,x,y,w,h,rowCache,stats){
    const l=x*2,t=y*2,r=(x+w)*2,b=(y+h)*2,rect=g.sampleRect;
    if(rect)return rect[0]<=l&&rect[1]<=t&&rect[2]>=r&&rect[3]>=b;
    // No convexity assumption is required. Bounds are only a rejection
    // filter, never a coverage proof. All sample rows must contain the
    // complete interval, including the first and last sample.
    if(g.bounds.l>x||g.bounds.t>y||g.bounds.r<x+w||g.bounds.b<y+h)return false;
    const full=sy=>spanAt(g,sy,rowCache,stats,x*2,y*2,w*2,h*2)?.some(([a,z])=>a<=l&&z>=r)===true;
    if(!full(t)||!full(b-1))return false;
    for(let sy=t+1;sy<b-1;sy++)if(!full(sy))return false;
    return true;
  }
  const lowMask=n=>n===32?0xffffffff:(2**n-1)>>>0;
  // Reverse ordered opaque support union. The existing scratch tile is
  // temporarily a 64-row, two-word-per-row coverage lattice. No sample
  // buffer or resident mask is allocated. A bit is set only by a proved
  // opaque span; all bits set means every incoming destination is erased.
  function jointCoverage(items,candidates,x,y,sw,sh,rowCache,stats){
    const lowFull=lowMask(Math.min(sw,32)),highFull=lowMask(Math.max(0,sw-32));
    scratchWords.fill(0,0,sh*2);
    let missing=sh*(sw>32?2:1);
    function merge(i,mask,full){
      const before=scratchWords[i],after=(before|mask)>>>0;
      if(before!==full&&after===full)missing--;
      scratchWords[i]=after;
    }
    for(let j=0;j<candidates.length;j++){
      const g=items[candidates[j]].geometry,b=g.sampleRect??[g.bounds.l*2,g.bounds.t*2,g.bounds.r*2,g.bounds.b*2],
        top=Math.max(y*2,b[1]),bottom=Math.min(y*2+sh,b[3]),
        rowSpan=g.sampleRect?[[b[0],b[2]]]:undefined;
      for(let sy=top;sy<bottom;sy++){
        const i=(sy-y*2)*2;
        if(scratchWords[i]===lowFull&&scratchWords[i+1]===highFull)continue;
        const spans=rowSpan??spanAt(g,sy,rowCache,stats,x*2,y*2,sw,sh);
        if(!spans)continue;
        for(const [lo,hi] of spans){
          const l=Math.max(0,lo-x*2),r=Math.min(sw,hi-x*2);
          if(l>=r)continue;
          if(l<32)merge(i,lowMask(Math.min(32,r))&~lowMask(l),lowFull);
          if(r>32)merge(i+1,lowMask(r-32)&~lowMask(Math.max(0,l-32)),highFull);
        }
      }
      if(!missing)return j;
    }
    return -1;
  }
  // Common UI backgrounds and axis-aligned gradients do not need a
  // dense sample tile. These are lossless physical representations of
  // the same ordered prefix, chosen only after exact word comparison.
  function sampleFact(source,w,h,stride=w,offset=0,maxBytes=coverageBudget){
    let rows=true,columns=true;
    outer:for(let y=0;y<h;y++){
      const start=offset+y*stride;
      for(let x=0;x<w;x++){
        const value=source[start+x];
        if(rows&&value!==source[offset+x])rows=false;
        if(columns&&value!==source[start])columns=false;
        if(!rows&&!columns)break outer;
      }
    }
    if(rows&&columns)return maxBytes>=132?{mode:"constant",value:source[offset],bytes:132}:undefined;
    const length=rows?w:columns?h:w*h,bytes=128+length*4;
    if(bytes>maxBytes)return;
    if(rows)return {mode:"row",data:source.slice(offset,offset+w),bytes};
    if(columns)return {mode:"column",data:Uint32Array.from({length:h},(_,y)=>source[offset+y*stride]),bytes};
    const data=new Uint32Array(length);
    for(let y=0;y<h;y++)data.set(source.subarray(offset+y*stride,offset+y*stride+w),y*w);
    return {mode:"dense",data,bytes};
  }
  function restorePrefix(prefix,sw,sh){
    if(prefix.mode==="constant")scratchWords.fill(prefix.value,0,sw*sh);
    else if(prefix.mode==="row")for(let y=0;y<sh;y++)scratchWords.set(prefix.data,y*sw);
    else if(prefix.mode==="column")for(let y=0;y<sh;y++)scratchWords.fill(prefix.data[y],y*sw,(y+1)*sw);
    else scratchWords.set(prefix.data,0);
  }
  function sameFrame(a,b){
    if(a===b)return true;
    if(a.mode!==b.mode)return false;
    if(a.mode==="constant")return a.value===b.value;
    if(a.data.length!==b.data.length)return false;
    for(let i=0;i<a.data.length;i++)if(a.data[i]!==b.data[i])return false;
    return true;
  }
  const payloadBytes=fact=>fact.mode==="constant"?4:fact.data.byteLength;
  function internFrame(fact){
    if(!shared)return fact;
    if(fact.mode==="constant"&&fact.value===0)return zeroFrame;
    let key;
    if(fact.mode==="constant")key="pixels:constant:"+fact.value;
    else{
      // The fingerprint selects a candidate only. Exact word equality
      // proves the identity; a collision merely replaces a cache entry.
      let hash=2166136261;
      for(const value of fact.data)hash=Math.imul(hash^value,16777619);
      key="pixels:"+fact.mode+":"+fact.data.length+":"+(hash>>>0);
    }
    const retained=shared.get(key);
    if(retained!==undefined&&sameFrame(retained,fact))return retained;
    return shared.put(key,fact,32,fact,fact.bytes);
  }
  function publishFrame(index,fact,adopt=false){
    const old=frames[index]??zeroFrame,changed=!sameFrame(old,fact);
    if(old===fact||!changed&&!adopt)return false;
    // Live frame references are independent of optional fact residency.
    // A cache eviction can never erase a visible pixel or mutate a peer.
    if(adopt)sharedFrameAdoptions++;
    else if(shared){
      const canonical=internFrame(fact);
      if(canonical!==fact){fact=canonical;adopt=true;contentFrameAdoptions++;}
    }
    const next=fact.mode==="constant"&&fact.value===0?undefined:fact;
    if(frames[index]){
      framePayloadBytes-=payloadBytes(old);frameEstimatedBytes-=old.bytes;residentFrameTiles--;
    }
    frames[index]=next;
    if(next){
      framePayloadBytes+=payloadBytes(next);frameEstimatedBytes+=next.bytes;residentFrameTiles++;
      if(!adopt&&old!==next)frameFactBuilds++;
    }
    return changed;
  }
  function readRegion({x,y,width:w,height:h}){
    const bytes=new Uint8Array(w*h*4),words=new Uint32Array(bytes.buffer);
    for(let ty=Math.floor(y/TILE);ty<=Math.floor((y+h-1)/TILE);ty++)
      for(let tx=Math.floor(x/TILE);tx<=Math.floor((x+w-1)/TILE);tx++){
        const index=ty*columns+tx,fact=frames[index];
        if(!fact)continue;
        const tile=region(index),left=Math.max(x,tile.x),right=Math.min(x+w,tile.x+tile.width),
          top=Math.max(y,tile.y),bottom=Math.min(y+h,tile.y+tile.height),length=right-left;
        for(let py=top;py<bottom;py++){
          const out=(py-y)*w+left-x,localY=py-tile.y,localX=left-tile.x;
          if(fact.mode==="constant"||fact.mode==="column"){
            words.fill(fact.mode==="constant"?fact.value:fact.data[localY],out,out+length);
          }else{
            const start=(fact.mode==="row"?0:localY*tile.width)+localX;
            words.set(fact.data.subarray(start,start+length),out);
          }
        }
      }
    return bytes;
  }
  function validateRegion({x,y,width:w,height:h}){
    if(!integer(x,0)||!integer(y,0)||!integer(w,1)||!integer(h,1)||x+w>width||y+h>height)
      throw new Error("Invalid raster tile");
  }
  function tileText(tile,encode){
    validateRegion(tile);
    if(typeof encode!=="function")throw new Error("Invalid raster text projection");
    const {x,y,width:w,height:h}=tile,index=Math.floor(y/TILE)*columns+Math.floor(x/TILE),
      canonical=region(index),exact=x===canonical.x&&y===canonical.y&&w===canonical.width&&h===canonical.height,
      fact=exact?frames[index]??zeroFrame:undefined;
    // The caller supplies the pure transport encoder. Its function
    // identity, pixel identity and dimensions are the complete input.
    const key=shared&&fact?"text:"+shared.objectIdentity(encode)+":"+shared.objectIdentity(fact)+":"+w+":"+h:undefined;
    const project=()=>{
      const known=key===undefined?undefined:shared.get(key);
      if(known!==undefined){tileTextHits++;return known;}
      const value=encode(w,h,readRegion(tile));
      if(typeof value!=="string")throw new Error("Invalid raster text result");
      tileTextBuilds++;
      if(key!==undefined)shared.put(key,value,32+value.length*2);
      return value;
    };
    return shared?shared.run(project):project();
  }
  function tileGeometryKey(g,sx,sy,sw,sh,qx,qy){
    const cx=v=>Math.max(0,Math.min(sw,v-sx)),cy=v=>Math.max(0,Math.min(sh,v-sy)),
      support=r=>cx(r[0])+","+cy(r[1])+","+cx(r[2])+","+cy(r[3]);
    // All fields are canonical integers, hex colors or interned ordinals.
    // Delimiters cannot occur in those atoms. No hashing or ambiguous
    // concatenation is used in the semantic key.
    let geometry;
    if(g.sampleRect)geometry="r/"+support(g.sampleRect);
    else{
      const b=g.basis;
      geometry="s/"+b.identity+"/"+(b.ox-qx)+"/"+(b.oy-qy)+"/"+support(b.bounds)+"/"+
        (b.clip?support(b.clip):"0,0,"+sw+","+sh)+"/"+
        (b.contours?"c"+b.contours.map(c=>c?cy(c[0])+","+cy(c[1]):"n").join(";"):"n");
    }
    return geometry;
  }
  function tileMaterialKey(m,qx,qy){
    const paint=m.solid??m.identity+":"+(qx*m.dx+qy*m.dy+m.phase);
    return (m.solid?"s":"g")+paint;
  }
  // Canonical row-major program of surviving source-over contributions.
  // Local construction ordinals are never part of its identity. Only
  // stacks reachable from actual sample runs are serialized, in first
  // observation order, with exact material and parent identities.
  function visibleIdentity(items,first,x,y,sw,sh,qx,qy,rowCache,stats){
    const limit=Math.min(shared.capacity(),Math.max(4096,sw*sh*8));
    if(limit<1024)return;
    const materials=[],materialIds=new Map(),nodes=[{parent:0,sealed:false,canonical:0}],
      transitions=new Map(),canonical=[],bands=[],row=new Uint32Array(sw),
      layers=[];
    let cost=256,needsBackground=false;
    const top=y*2,bottom=top+sh;
    // A rectangular support has constant row intervals until an edge.
    // A gradient changes its values but not its material program;
    // the exact tile-local phase remains part of that program.
    const boundaries=new Uint8Array(sh+1);
    boundaries[0]=boundaries[sh]=1;
    for(let i=first;i<items.length;i++){
      const item=items[i],g=item.geometry,p=item.paint.paint,b=sampleSupport(g);
      const minY=Math.max(top,b[1]),maxY=Math.min(bottom,b[3]);
      if(minY>=maxY||b[2]<=x*2||b[0]>=x*2+sw)continue;
      layers.push({item,g,p,minY,maxY,
        span:g.sampleRect?[[b[0],b[2]]]:undefined,material:undefined});
      boundaries[minY-top]=boundaries[maxY-top]=1;
      if(!g.sampleRect)boundaries.fill(1,minY-top,maxY-top+1);
      cost+=64;
      if(cost>limit)return;
    }
    function material(layer){
      if(layer.material!==undefined)return layer.material;
      const key=tileMaterialKey(layer.item.materialBasis,qx,qy);
      let id=materialIds.get(key);
      if(id===undefined){
        id=materials.length;materials.push(key);materialIds.set(key,id);cost+=64+key.length*2;
      }
      return layer.material=id;
    }
    function extend(parent,layer){
      const m=material(layer),key=parent+":"+m;
      let id=transitions.get(key);
      if(id===undefined){
        id=nodes.length;nodes.push({parent,material:m,sealed:layer.p.a===255});
        transitions.set(key,id);cost+=80;
      }
      return id;
    }
    function canonicalId(id){
      const original=id;
      if(nodes[id].canonical!==undefined)return nodes[id].canonical;
      const chain=[];
      while(nodes[id].canonical===undefined){chain.push(id);id=nodes[id].parent;}
      while(chain.length){
        const n=nodes[chain.pop()];
        n.canonical=canonical.length+1;
        canonical.push([nodes[n.parent].canonical,materials[n.material]]);
        cost+=24+materials[n.material].length*2;
      }
      return nodes[original].canonical;
    }
    for(let sy=top;sy<bottom;){
      let next=sy+1;
      while(next<bottom&&!boundaries[next-top])next++;
      row.fill(0);
      let remaining=sw;
      for(let j=layers.length-1;j>=0&&remaining;j--){
        const layer=layers[j];
        if(sy<layer.minY||sy>=layer.maxY)continue;
        const spans=layer.span??spanAt(layer.g,sy,rowCache,stats,x*2,y*2,sw,sh);
        if(!spans)continue;
        for(const [lo,hi] of spans){
          const l=Math.max(0,lo-x*2),r=Math.min(sw,hi-x*2);
          for(let a=l;a<r;){
            const parent=row[a];let b=a+1;
            while(b<r&&row[b]===parent)b++;
            if(!nodes[parent].sealed){
              const id=extend(parent,layer);
              if(cost>limit)return;
              row.fill(id,a,b);
              if(nodes[id].sealed)remaining-=b-a;
            }
            a=b;
          }
        }
      }
      if(remaining)needsBackground=true;
      const runs=[];
      for(let a=0;a<sw;){
        const id=row[a];let b=a+1;
        while(b<sw&&row[b]===id)b++;
        runs.push(b,canonicalId(id));
        if(cost>limit)return;
        a=b;
      }
      const encoded=runs.join(","),last=bands.at(-1);
      if(last?.[1]===encoded)last[0]=next-top;
      else{bands.push([next-top,encoded]);cost+=32+encoded.length*2;}
      stats.visibleRowsAnalysed++;
      if(cost>limit)return;
      sy=next;
    }
    const key="visible:"+JSON.stringify([sw,sh,needsBackground?bgWord:null,canonical,bands]);
    if(key.length*2+160>limit)return;
    stats.visibleIdentityBuilds++;
    stats.visibleStackNodes+=canonical.length;
    stats.visibleIdentityBytes+=key.length*2;
    return key;
  }
  function drawTile(index,rowCache,stats){
    const tile=region(index),{x,y,width:w,height:h}=tile,sw=w*2,sh=h*2;
    const samples=sw*sh,bucket=buckets.get(index),items=[...(bucket??[])].sort((a,b)=>a.rank-b.rank),
      keyBase=shared&&items.length?w+","+h+",":undefined,
      qx=keyBase===undefined?0n:BigInt(x)*Q,qy=keyBase===undefined?0n:BigInt(y)*Q,
      geometryKeys=keyBase===undefined?undefined:[];
    const geometryKey=i=>geometryKeys[i]??=tileGeometryKey(items[i].geometry,x*2,y*2,sw,sh,qx,qy);
    let prefix=prefixes.get(index);
    const rankIndex=cut=>{
      let lo=0,hi=items.length;
      while(lo<hi){const mid=(lo+hi)>>1;if(items[mid].rank<cut)lo=mid+1;else hi=mid;}
      return lo;
    };
    function setBarrier(rank){
      if(bucket){if(rank!==undefined)opaqueRanks.set(bucket,rank);else opaqueRanks.delete(bucket);}
    }
    function completeCoverage(i){
      const g=items[i].geometry;
      if(!shared||g.sampleRect||g.bounds.l>x||g.bounds.t>y||g.bounds.r<x+w||g.bounds.b<y+h)
        return coversTile(g,x,y,w,h,rowCache,stats);
      // Exact tile-local geometry, independent of paint and source ID.
      // The cached Boolean is an optional proof result, not a bounds
      // approximation; both successful and failed witnesses are reusable.
      const key="cover:"+keyBase+geometryKey(i),known=shared.get(key);
      if(known!==undefined){stats.sharedCoverHits++;return known;}
      const result=coversTile(g,x,y,w,h,rowCache,stats);
      shared.put(key,result,16);
      return result;
    }
    let resume=prefix?rankIndex(prefix.cut):0,first=0,overwrite,restored=false;
    let candidates,area=0;
    // A valid prefix already establishes its last complete overwrite.
    // Search the suffix from top to bottom. Before a single witness,
    // partial opaque supports can jointly establish a later boundary.
    for(let i=items.length-1;i>=resume;i--){
      const item=items[i],g=item.geometry;
      if(item.paint.paint.a!==255)continue;
      if(completeCoverage(i)){
        overwrite={start:i,end:i,uniform:true};break;
      }
      const b=g.sampleRect??[g.bounds.l*2,g.bounds.t*2,g.bounds.r*2,g.bounds.b*2],
        a=Math.max(0,Math.min(x*2+sw,b[2])-Math.max(x*2,b[0]))*
          Math.max(0,Math.min(y*2+sh,b[3])-Math.max(y*2,b[1]));
      if(a){(candidates??=[]).push(i);area+=a;}
    }
    const inherited=prefix?.barrier===undefined?undefined:{
      start:rankIndex(prefix.barrier),end:rankIndex(prefix.barrierEnd),uniform:prefix.barrierUniform};
    function effectKeys(effect){
      const start=effect?.start??0,keys=[],
        head=keyBase+(effect===undefined?bgWord:"opaque")+":",
        collapsed=effect?.uniform?effect.end-effect.start:0;
      for(let i=start;i<items.length;i++){
        const uniform=effect?.uniform&&i===effect.start,
          geometry=uniform?"r/0,0,"+sw+","+sh:
            geometryKeys[i]??tileGeometryKey(items[i].geometry,x*2,y*2,sw,sh,qx,qy);
        keys.push(geometry+"/"+tileMaterialKey(items[i].materialBasis,qx,qy));
        if(uniform)i=effect.end;
      }
      return {keys,head,collapsed,frameKey:"frame:"+head+keys.join("|")};
    }
    function reuseFrame(effect,known){
      setBarrier(effect===undefined?undefined:items[effect.start].rank);
      if(effect){stats.keyElidedLayers+=effect.start;stats.sharedOpaqueFrameHits++;}
      stats.sharedFrameHits++;stats.sharedPixels+=w*h;
      return {tile,changed:publishFrame(index,known,true)};
    }
    let effect=overwrite??inherited,identity,checked=false;
    if(candidates?.length>1&&area>=samples){
      // If the conservative effect already has an exact frame, a
      // stronger overwrite proof would not eliminate any current work.
      // Retain its valid barrier and defer the optional proof until a
      // different effect actually needs evaluation.
      if(keyBase!==undefined){
        identity=effectKeys(effect);
        const known=shared.get(identity.frameKey);
        if(known!==undefined){stats.jointProofElisions++;return reuseFrame(effect,known);}
        checked=true;
      }
      stats.jointCoverageAttempts++;
      const key=shared?"union:"+keyBase+candidates.map(geometryKey).join("|"):undefined;
      let witness=key===undefined?undefined:shared.get(key);
      if(witness!==undefined)stats.sharedJointCoverageHits++;
      else{
        witness=jointCoverage(items,candidates,x,y,sw,sh,rowCache,stats);
        if(key!==undefined)shared.put(key,witness,16);
      }
      if(witness>=0){
        const start=candidates[witness],end=candidates[0],paint=items[start].paint;
        let uniform=true;
        for(let i=start+1;i<=end;i++)if(items[i].paint!==paint){uniform=false;break;}
        overwrite={start,end,uniform};effect=overwrite;identity=undefined;checked=false;
        stats.jointOpaqueTiles++;stats.jointOccludedShapes+=start;
      }
    }
    const barrier=effect===undefined?undefined:items[effect.start].rank,
      barrierEnd=effect===undefined?undefined:items[effect.end].rank,
      barrierUniform=effect?.uniform;
    // A collective overwrite erases its incoming destination only after
    // the final witness has executed. Equal opaque paints over the whole
    // support are also one full-tile effect, independent of subdivision.
    const start=effect?.start??0;
    if(keyBase!==undefined)identity??=effectKeys(effect);
    const {keys,head:keyHead,collapsed=0,frameKey}=identity??{},
      known=frameKey===undefined||checked?undefined:shared.get(frameKey);
    if(known!==undefined)return reuseFrame(effect,known);
    // Structural equality remains the cheap first route. A partial
    // opaque candidate permits a stronger exact observation identity
    // on a miss; no identity is retained for discarded hidden sources.
    let visibleKey;
    if(keyBase!==undefined&&candidates?.length){
      stats.visibleIdentityAttempts++;
      visibleKey=visibleIdentity(items,start,x,y,sw,sh,qx,qy,rowCache,stats);
      if(visibleKey!==undefined){
        const visible=shared.get(visibleKey);
        if(visible!==undefined){stats.sharedVisibleFrameHits++;return reuseFrame(effect,visible);}
      }else stats.visibleIdentityDeferrals++;
    }
    setBarrier(barrier);
    if(shared&&effect)stats.keyElidedLayers+=effect.start;
    const cut=dirtyRanks.get(index)??items.at(-1)?.rank,cutIndex=cut===undefined?0:rankIndex(cut),
      prefixSafe=effect===undefined||cutIndex>effect.end,
      prefixKey=keys&&prefixSafe&&cutIndex>start?"prefix:"+keyHead+keys.slice(0,cutIndex-start-collapsed).join("|"):undefined;
    if(prefixKey!==undefined&&cutIndex>resume){
      const knownPrefix=shared.get(prefixKey);
      if(knownPrefix!==undefined){
        prefix={...knownPrefix,cut,barrier,barrierEnd,barrierUniform};
        resume=cutIndex;stats.sharedPrefixHits++;
        overwrite=undefined;
      }
    }
    if(overwrite)first=overwrite.start;
    else if(prefix){first=resume;restored=true;}
    function finishFrame(fact){
      const changed=publishFrame(index,fact);
      if(frameKey!==undefined){
        const frame=frames[index]??zeroFrame;
        shared.put(frameKey,frame,32,frame,frame.bytes);
        if(visibleKey!==undefined)shared.put(visibleKey,frame,32,frame,frame.bytes);
        stats.sharedFrameStores++;
      }
      return {tile,changed};
    }
    if(overwrite)stats.occludedShapes+=first;
    const uniformPaint=overwrite?.uniform?items[overwrite.start].paint.paint:undefined;
    if(!items.length||uniformPaint?.word!==undefined&&overwrite.end===items.length-1){
      // A uniform, fully resolved tile bypasses sample buffers entirely.
      // Compare with the committed pixels so a reverted or hidden edit
      // does not cross the renderer boundary.
      const value=uniformPaint?.word??backgroundWord;
      stats.constantTiles++;stats.shapeVisits+=uniformPaint?1:0;stats.pixels+=w*h;
      if(overwrite?.uniform)stats.collapsedOpaqueLayers+=overwrite.end-overwrite.start;
      return finishFrame({mode:"constant",value,bytes:132});
    }
    if(restored){
      restorePrefix(prefix,sw,sh);
      if(factsLRU.has(prefix))touchFact(prefix);
      else if(prefixKey!==undefined&&prefix.cut===cut){
        const old=prefixes.get(index);if(old)dropFact(old);
        retainFact({kind:"prefix",tile:index,...prefix});
      }
      stats.prefixHits++;stats.prefixElidedLayers+=resume;
    }else if(!overwrite)scratchWords.fill(bgWord,0,samples);
    // Estimate the work potentially hidden by later opaque supports.
    // Bounds only select an execution route; they never suppress a
    // sample. Cheap opaque fills keep the existing contiguous path.
    function partialOpportunity(begin,end){
      if(!candidates?.length||end-begin<2)return 0;
      let l=Infinity,t=Infinity,r=-Infinity,b=-Infinity,cost=0;
      for(let i=end-1;i>=begin;i--){
        const item=items[i],p=item.paint.paint,g=item.geometry;
        const q=sampleSupport(g),x0=Math.max(x*2,q[0]),y0=Math.max(y*2,q[1]),
          x1=Math.min(x*2+sw,q[2]),y1=Math.min(y*2+sh,q[3]);
        if((p.axis||p.a!==255)&&r>l&&b>t){
          const overlap=Math.max(0,Math.min(r,x1)-Math.max(l,x0))*
            Math.max(0,Math.min(b,y1)-Math.max(t,y0));
          cost+=overlap*(p.axis?(p.axis.horizontal||p.axis.vertical?2:4):1);
        }
        if(p.a===255&&x1>x0&&y1>y0){l=Math.min(l,x0);t=Math.min(t,y0);r=Math.max(r,x1);b=Math.max(b,y1);}
      }
      return cost;
    }
    const partialThreshold=512;
    // An exact prefix is a separate observation boundary: a suffix
    // must never erase its inputs. On a cold frame, defer an optional
    // prefix if constructing it would defeat substantial sample elision.
    let save=cut!==undefined&&cutIndex>first&&prefixSafe&&(coverageBudget>=132||prefixKey!==undefined)&&
        !(uniformPaint?.word!==undefined&&cutIndex===overwrite.end+1);
    if(save&&!committed&&partialOpportunity(first,items.length)-
        partialOpportunity(first,cutIndex)-partialOpportunity(cutIndex,items.length)>=partialThreshold){
      save=false;stats.partialPrefixDeferrals++;
    }
    function rememberPrefix(){
      pixelWorkspace.flush();
      const fact=sampleFact(scratchWords,sw,sh,sw,0,prefixKey===undefined?coverageBudget:Infinity);
      if(!fact)return;
      const old=prefixes.get(index);if(old)dropFact(old);
      if(retainFact({kind:"prefix",tile:index,cut,barrier,barrierEnd,barrierUniform,...fact})){
        stats.prefixStores++;
        if(fact.mode!=="dense")stats.compactPrefixStores++;
      }
      if(prefixKey!==undefined)shared.put(prefixKey,fact,fact.bytes);
    }
    // Equal support permits exact composition of source-over transfer
    // functions. Each channel has a finite domain of 256 values;
    // function composition retains every original rounding operation.
    // Keys contain effective paint parameters, not geometry, scene IDs,
    // positions, dimensions, or transient material ordinals.
    function composePaint(group,area){
      if(group.length<2||area<64)return;
      const key=shared?"transfer:"+group.map(p=>p.transferKey).join("|"):undefined;
      let composed=key===undefined?undefined:shared.get(key);
      if(composed!==undefined){stats.sharedTransferHits++;return composed;}
      // An opaque first operand reduces the entire program to a
      // constant. Otherwise building a table must be cheaper than
      // the sample operations it eliminates. Tiny cold groups keep
      // their original contiguous execution.
      if(group[0].word===undefined&&area<1024)return;
      if(group[0].word!==undefined){
        const rgba=group[0].premul.slice();
        for(let i=1;i<group.length;i++){
          const p=group[i];
          for(let c=0;c<4;c++)rgba[c]=p.tables[c][rgba[c]];
        }
        composed={a:255,word:word(rgba)};
        stats.constantTransferBuilds++;
      }else{
        const tables=Array.from({length:4},(_,c)=>{
          const map=group[0].tables[c].slice();
          for(let i=1;i<group.length;i++){
            const t=group[i].tables[c];
            for(let d=0;d<256;d++)map[d]=t[map[d]];
          }
          return map;
        });
        // Rounding can make a long translucent chain independent
        // of its destination even without an individually opaque
        // layer. Detect equality of the entire finite domain.
        if(tables.every(t=>t.every(v=>v===t[0]))){
          composed={a:255,word:word(tables.map(t=>t[0]))};
          stats.constantTransferBuilds++;
        }else composed={a:1,tables};
        stats.transferTableEvaluations+=(group.length-1)*1024;
      }
      stats.transferBuilds++;
      if(key!==undefined)shared.put(key,composed,immutableFactBytes(composed));
      return composed;
    }
    // A common quantized gradient phase is a finite scalar domain.
    // When the incoming color is known, compose the entire sequence
    // into 256 exact premultiplied RGBA words, independent of axis,
    // position, geometry and dimensions. A leading opaque material
    // also supplies its own incoming observation.
    function composeRamp(group,axis,area,incoming){
      if(group.length<2||!axis||area<256||incoming===undefined&&group[0].a!==255)return;
      const key=shared?"ramp-transfer:"+(group[0].a===255?"opaque":incoming)+":"+
        group.map(p=>p.axis?"g"+p.rampKey:"s"+p.transferKey).join("|"):undefined;
      let words=key===undefined?undefined:shared.get(key);
      if(words!==undefined)stats.sharedRampTransferHits++;
      else{
        if(area<512&&group.length<4)return;
        words=new Uint32Array(256);
        const rgba=new Uint8Array(4),initial=new Uint8Array(new Uint32Array([incoming??0]).buffer);
        for(let t=0;t<256;t++){
          rgba.set(initial);
          for(const p of group){
            if(p.axis){
              for(let c=0;c<4;c++){
                const src=c===3?255:p.ramp[t*3+c];
                rgba[c]=Math.floor((src*p.a+rgba[c]*(255-p.a)+127)/255);
              }
            }else if(p.a===255)rgba.set(p.premul);
            else for(let c=0;c<4;c++)rgba[c]=p.tables[c][rgba[c]];
          }
          words[t]=word(rgba);
        }
        stats.rampTransferBuilds++;
        stats.rampTransferEvaluations+=group.length*256;
        if(key!==undefined)shared.put(key,words,words.byteLength+64);
      }
      return {a:255,axis,wordRamp:words};
    }
    // Unlike a resolved palette, this compact transfer accepts an
    // arbitrary destination. Retain it by material program alone:
    // independent backgrounds, motion and axis changes can all reuse it.
    function composePhaseTransfer(group,axis,area){
      if(group.length<3||!axis||area<64)return;
      const range=nativeTransferRange(group.map(p=>p.a));
      if(range>4)return;
      const key=shared?"phase-transfer:"+group.map(p=>p.axis?"g"+p.rampKey:"s"+p.transferKey).join("|"):undefined;
      let transfer=key===undefined?undefined:shared.get(key);
      if(transfer!==undefined)stats.sharedPhaseTransferHits++;
      else{
        // Select a narrow representation only when its application and
        // construction are economically competitive. Ordinary rendering
        // is still the exact route for wider or very small transfers.
        const bytes=256*4*(range+1)*2;
        if(area<256*(2+range)||(shared?.capacity()??coverageBudget)<bytes+512)return;
        const materials=group.map(p=>p.axis?{a:p.a,ramp:p.ramp}:
          {a:p.a,rgb:p.transferKey.split(",").slice(0,3).map(Number)});
        transfer=createNativePhaseTransfer(materials,range);
        stats.phaseTransferBuilds++;
        stats.phaseTransferEntries+=transfer.table.length;
        if(key!==undefined)shared.put(key,transfer,transfer.table.byteLength+128);
      }
      return {a:1,axis,phaseTransfer:transfer};
    }
    // Factor projection away from the palette. Only an axis already
    // observed in an earlier flush is admitted to the shared field pool;
    // continuously moving axes need no retained sample lattice.
    // A field contains bytes of phase, not colors or source identities.
    let phaseFields,phaseFieldBytes=0;
    function packPhaseField(data){
      // For the common shallow projection, consecutive quantized
      // values differ by zero or one in a fixed direction. Each row
      // then needs its first byte and at most two transition words.
      const words=Math.ceil(sw/32),base=new Uint8Array(sh),bits=new Uint32Array(sh*words);
      let direction=0;
      for(let j=0;j<sh;j++){
        const offset=j*sw;
        base[j]=data[offset];
        for(let i=1;i<sw;i++){
          const delta=data[offset+i]-data[offset+i-1];
          if(!delta)continue;
          if(Math.abs(delta)!==1||direction&&direction!==delta)
            return {mode:"dense",data,bytes:data.byteLength+96};
          direction=delta;bits[j*words+(i>>>5)]|=1<<(i&31);
        }
      }
      if(!direction)return {mode:"column",base,bytes:base.byteLength+96};
      return {mode:"delta",base,bits,direction,bytes:base.byteLength+bits.byteLength+144};
    }
    function expandPhaseField(fact){
      if(fact.mode==="dense")return fact.data;
      const data=new Uint8Array(sw*sh);
      if(fact.mode==="column")for(let j=0;j<sh;j++)data.fill(fact.base[j],j*sw,(j+1)*sw);
      else{
        const words=Math.ceil(sw/32),{base,bits,direction}=fact;
        if(sw%8===0){
          const packed=new Uint32Array(data.buffer),prefix=phaseBytePrefixes();
          for(let j=0;j<sh;j++){
            let phase=base[j],offset=j*sw/4;
            for(let k=0;k<words;k++){
              let mask=bits[j*words+k];
              for(let i=k*32,end=Math.min(sw,i+32);i<end;i+=8){
                const byte=mask&255,replicated=phase*0x01010101;
                packed[offset++]=replicated+direction*prefix.words[byte*2];
                packed[offset++]=replicated+direction*prefix.words[byte*2+1];
                phase+=direction*prefix.bytes[byte*8+7];mask>>>=8;
              }
            }
          }
        }else for(let j=0;j<sh;j++){
          let phase=base[j],offset=j*sw;
          for(let k=0;k<words;k++){
            let mask=bits[j*words+k];
            for(let i=k*32,end=Math.min(sw,i+32);i<end;i++){
              phase+=direction*(mask&1);mask>>>=1;
              data[offset+i]=phase;
            }
          }
        }
      }
      stats.phaseFieldExpandedSamples+=data.length;
      return data;
    }
    function phaseField(axis,g){
      if(!shared||!axis||axis.horizontal||axis.vertical)return;
      const b=sampleSupport(g),area=Math.max(0,Math.min(x*2+sw,b[2])-Math.max(x*2,b[0]))*
        Math.max(0,Math.min(y*2+sh,b[3])-Math.max(y*2,b[1]));
      if(area<2048)return;
      let seen=phaseObservations.get(axis);
      if(!seen){phaseObservations.set(axis,{generation:flushGeneration,recurrent:false});return;}
      if(seen.generation!==flushGeneration){seen.generation=flushGeneration;seen.recurrent=true;}
      if(!seen.recurrent)return;
      const capacity=shared.capacity();
      if(capacity<65536)return;
      phaseFields??=new Map();
      if(phaseFields.has(axis))return phaseFields.get(axis);
      // Local execution holds references only to a bounded tile working
      // set, including facts evicted by another operation in this tile.
      if(phaseFieldBytes+sw*sh>Math.min(65536,capacity/8))return;
      const key="phase-field:"+sw+","+sh+":"+axis.localPhaseKey(x*2,y*2);
      const known=shared.get(key);
      let data;
      if(known!==undefined){
        stats.sharedPhaseFieldHits++;stats.phaseSamplesReused+=sw*sh;
        data=expandPhaseField(known);
      }else{
        data=new Uint8Array(sw*sh);
        for(let j=0;j<sh;j++){
          if(pixelWorkspace.projectRow(axis,x*2,y*2+j,sw,data,j*sw))stats.nativePhaseSamples+=sw;
          else stats.widePhaseSamples+=sw;
        }
        stats.phaseFieldBuilds++;stats.phaseFieldSamples+=data.length;
        const fact=packPhaseField(data);
        if(fact.mode!=="dense")stats.compactPhaseFieldBuilds++;
        shared.put(key,fact,fact.bytes);
      }
      phaseFields.set(axis,data);phaseFieldBytes+=data.byteLength;
      return data;
    }
    function paintSpan(p,horizontal,sy,start,end,field){
      const count=end-start,offset=(sy-y*2)*sw+start-x*2;
      stats.sampleWrites+=count;
      stats.nativePixelSamples+=count;
      stats.nativePixelSpans++;
      if(!p.axis){pixelWorkspace.solid(p,offset,count);return;}
      const phaseData=field??horizontal,phaseOffset=(field?(sy-y*2)*sw:0)+start-x*2;
      if(field)stats.phaseFieldReads+=count;
      if(pixelWorkspace.gradient(p,offset,count,phaseData,phaseOffset,start,sy))stats.nativePhaseSamples+=count;
      else if(!phaseData)stats.widePhaseSamples+=count;
      stats.nativeGradientSamples+=count;
    }
    function paintRange(begin,end){
      if(begin>=end)return;
      const partial=partialOpportunity(begin,end)>=partialThreshold;
      // Construct only row-local execution schedules, not a full
      // per-layer mask or an extra framebuffer.
      const layers=partial?[]:undefined;
      let deferredUntil=begin,deferredPhaseUntil=begin;
      for(let i=begin;i<end;i++){
        const item=items[i];stats.shapeVisits++;
        const uniform=overwrite?.uniform&&i===overwrite.start,
          g=uniform?{sampleRect:[x*2,y*2,x*2+sw,y*2+sh]}:item.geometry;
        let p=item.paint.paint,compositionLength=1;
        if(uniform){stats.collapsedOpaqueLayers+=overwrite.end-overwrite.start;i=overwrite.end;}
        // Equal clipped supports admit an ordered finite composition.
        // A gradient ramp is independent of its projection, but all
        // varying operands must observe the same exact phase.
        // A known incoming value is available only at a real range
        // start, before any earlier layer in that range has executed.
        const incoming=i===begin&&begin===first&&!overwrite?
          (!restored?bgWord:prefix.mode==="constant"?prefix.value:undefined):undefined;
        const phaseAllowed=p.a===255||incoming!==undefined||i>=deferredPhaseUntil;
        const nextPaint=i+1<end?items[i+1].paint.paint:undefined;
        if(i>=deferredUntil&&nextPaint&&nextPaint.a!==255&&
            (!p.axis||!nextPaint.axis||p.axis.phaseKey===nextPaint.axis.phaseKey)&&
            (phaseAllowed||!p.axis&&!nextPaint.axis)){
          const [l,t,r,b]=sampleSupport(g),clipped=[Math.max(x*2,l),Math.max(y*2,t),Math.min(x*2+sw,r),Math.min(y*2+sh,b)],
            area=Math.max(0,clipped[2]-clipped[0])*Math.max(0,clipped[3]-clipped[1]);
          if(area>=64){
            let j=i+1,axis=p.axis;
            const group=[p];
            for(;j<end;j++){
              const next=items[j],np=next.paint.paint,q=next.geometry.sampleRect;
              if(np.a===255||np.axis&&(!phaseAllowed||axis&&axis.phaseKey!==np.axis.phaseKey))break;
              const identical=g.sampleRect?q&&
                Math.max(x*2,q[0])===clipped[0]&&Math.max(y*2,q[1])===clipped[1]&&
                Math.min(x*2+sw,q[2])===clipped[2]&&Math.min(y*2+sh,q[3])===clipped[3]:
                !q&&sameGeometry(item.command,next.command);
              if(!identical)break;
              if(np.axis)axis??=np.axis;
              group.push(np);
            }
            let composed=axis?(p.a===255||incoming!==undefined?
              composeRamp(group,axis,area,incoming):composePhaseTransfer(group,axis,area)):composePaint(group,area);
            // A rejected phase program must not remove an independently
            // useful solid prefix. Preserve the existing cheaper route.
            if(!composed&&axis&&!p.axis){
              const solidEnd=group.findIndex(q=>q.axis);
              if(solidEnd>1){
                composed=composePaint(group.slice(0,solidEnd),area);
                if(composed){group.length=solidEnd;j=i+solidEnd;}
              }
            }
            if(composed){
              p=composed;compositionLength=group.length;
              stats.composedTransfers++;stats.composedLayers+=group.length-1;
              if(p.wordRamp)stats.composedRampTransfers++;
              if(p.phaseTransfer)stats.composedPhaseTransfers++;
              stats.shapeVisits+=group.length-1;i=j-1;
            }else if(!axis)deferredUntil=j;
            else if(incoming===undefined&&p.a!==255)deferredPhaseUntil=j;
          }
        }
        let horizontal=null;
        if(p.axis?.horizontal){
          horizontal=new Uint8Array(sw);
          if(pixelWorkspace.projectRow(p.axis,x*2,y*2,sw,horizontal,0))stats.nativePhaseSamples+=sw;
          else stats.widePhaseSamples+=sw;
        }
        const field=p.axis?phaseField(p.axis,g):undefined,
          rowSpan=g.sampleRect?[[g.sampleRect[0],g.sampleRect[2]]]:undefined,
          minY=Math.max(y*2,g.sampleRect?.[1]??g.bounds.t*2),maxY=Math.min((y+h)*2,g.sampleRect?.[3]??g.bounds.b*2);
        if(partial){layers.push({g,p,horizontal,field,rowSpan,minY,maxY,compositionLength,painted:false});continue;}
        for(let sy=minY;sy<maxY;sy++){
          const span=rowSpan??spanAt(g,sy,rowCache,stats,x*2,y*2,sw,sh);
          if(!span)continue;
          for(const [lo,hi] of span){
            const start=Math.max(x*2,lo),end=Math.min((x+w)*2,hi);
            if(start<end){
              if(compositionLength>1)stats.composedSampleElisions+=(compositionLength-1)*(end-start);
              paintSpan(p,horizontal,sy,start,end,field);
            }
          }
        }
      }
      if(!partial)return;
      stats.partialRanges++;
      const lowFull=lowMask(Math.min(sw,32)),highFull=lowMask(Math.max(0,sw-32)),schedule=[];
      function emitRuns(mask,base,j){
        mask>>>=0;
        while(mask){
          const a=31-Math.clz32(mask&-mask),inverse=~(mask>>>a),
            b=a+(inverse===0?32:31-Math.clz32(inverse&-inverse));
          schedule.push(j,x*2+base+a,x*2+base+b);
          mask=(mask&~lowMask(b))>>>0;
        }
      }
      for(let sy=y*2;sy<y*2+sh;sy++){
        let low=0,high=0;
        schedule.length=0;
        for(let j=layers.length-1;j>=0;j--){
          if(low===lowFull&&high===highFull){stats.partialSkippedLayerRows+=j+1;break;}
          const layer=layers[j];
          if(sy<layer.minY||sy>=layer.maxY)continue;
          const spans=layer.rowSpan??spanAt(layer.g,sy,rowCache,stats,x*2,y*2,sw,sh);
          if(!spans)continue;
          for(const [lo,hi] of spans){
            const a=Math.max(0,lo-x*2),b=Math.min(sw,hi-x*2);
            if(a>=b)continue;
            const loMask=a<32?(lowMask(Math.min(b,32))&~lowMask(a))>>>0:0,
              hiMask=b>32?(lowMask(b-32)&~lowMask(Math.max(0,a-32)))>>>0:0,
              liveLo=(loMask&~low)>>>0,liveHi=(hiMask&~high)>>>0;
            if(liveLo===loMask&&liveHi===hiMask)schedule.push(j,x*2+a,x*2+b);
            else{
              emitRuns(liveLo,0,j);emitRuns(liveHi,32,j);
              stats.partialClippedSpans++;
            }
            if(layer.p.a===255){low=(low|loMask)>>>0;high=(high|hiMask)>>>0;}
          }
        }
        // The reverse liveness pass changes support only. Replay
        // surviving contributions in the original source order,
        // preserving exact per-operation RGBA8 rounding.
        for(let i=schedule.length-3;i>=0;i-=3){
          const layer=layers[schedule[i]];
          layer.painted=true;
          if(layer.compositionLength>1)stats.composedSampleElisions+=(layer.compositionLength-1)*(schedule[i+2]-schedule[i+1]);
          paintSpan(layer.p,layer.horizontal,sy,schedule[i+1],schedule[i+2],layer.field);
        }
      }
      stats.partialElidedLayers+=layers.reduce((n,layer)=>n+(layer.painted?0:layer.compositionLength),0);
    }
    if(save){paintRange(first,cutIndex);rememberPrefix();paintRange(cutIndex,items.length);}
    else paintRange(first,items.length);
    // Resolve the four-sample premultiplied buffer in place in GS.
    pixelWorkspace.resolve(w,h);
    stats.nativeResolvedPixels+=w*h;
    stats.pixels+=w*h;
    return finishFrame(sampleFact(scratchWords,w,h,w,0,Infinity));
  }
  return Object.freeze({
    width,height,
    set:(id,command)=>shared?shared.run(()=>set(id,command)):set(id,command),
    delete(id){
      const old=entries.get(id);if(!old)return false;
      remove(old);releasePaint(old.paint);forgetCoverage(old.geometry);entries.delete(id);return true;
    },
    flush(){
      const run=()=>withRasterPixelWorkspace(workspace=>{
      pixelWorkspace=workspace;scratchWords=workspace.samples;
      try{
      flushGeneration++;
      const stats={shapeVisits:0,scanlines:0,pixels:0,coverageHits:0,occludedShapes:0,constantTiles:0,unchangedTiles:0,
        prefixHits:0,prefixElidedLayers:0,prefixStores:0,compactPrefixStores:0,sharedRowHits:0,sharedFrameHits:0,
        sharedFrameStores:0,sharedPixels:0,sharedPrefixHits:0,sharedCoverHits:0,sharedOpaqueFrameHits:0,keyElidedLayers:0,jointCoverageAttempts:0,sharedJointCoverageHits:0,
        jointOpaqueTiles:0,jointOccludedShapes:0,collapsedOpaqueLayers:0,jointProofElisions:0,
        sampleWrites:0,partialRanges:0,partialClippedSpans:0,partialSkippedLayerRows:0,
        partialElidedLayers:0,partialPrefixDeferrals:0,visibleIdentityAttempts:0,
        visibleIdentityBuilds:0,visibleIdentityDeferrals:0,visibleStackNodes:0,visibleIdentityBytes:0,visibleRowsAnalysed:0,
        sharedVisibleFrameHits:0,composedTransfers:0,composedLayers:0,composedSampleElisions:0,
        transferBuilds:0,constantTransferBuilds:0,sharedTransferHits:0,transferTableEvaluations:0,
        composedRampTransfers:0,rampTransferBuilds:0,sharedRampTransferHits:0,rampTransferEvaluations:0,
        composedPhaseTransfers:0,phaseTransferBuilds:0,sharedPhaseTransferHits:0,phaseTransferEntries:0,
        phaseFieldBuilds:0,phaseFieldSamples:0,sharedPhaseFieldHits:0,phaseSamplesReused:0,phaseFieldReads:0,
        compactPhaseFieldBuilds:0,phaseFieldExpandedSamples:0,
        nativePixelSamples:0,nativePixelSpans:0,nativeGradientSamples:0,nativeResolvedPixels:0,nativePhaseSamples:0,widePhaseSamples:0,nativePixelBatches:0,
        nativeGeometryTiles:0,nativeGeometryBands:0,nativeGeometryEdges:0,geometryFallbackTiles:0,geometryFallbackBands:0},cache=new Map(),tiles=[];
      let row=-1;
      for(const i of [...dirty].sort((a,b)=>a-b)){
        const nextRow=Math.floor(i/columns);
        if(nextRow!==row){cache.clear();row=nextRow;}
        const {tile,changed}=drawTile(i,cache,stats);
        if(forceAll||changed)tiles.push(tile);else stats.unchangedTiles++;
      }
      stats.nativePixelBatches=workspace.batches;
      dirty.clear();dirtyRanks.clear();forceAll=false;committed=true;return {tiles,...stats};
      }finally{pixelWorkspace=undefined;scratchWords=undefined;}
      });
      return shared?shared.run(run):run();
    },
    invalidateAll(){forceAll=true;for(let i=0;i<count;i++)dirty.add(i);},
    pixels:()=>readRegion({x:0,y:0,width,height}),
    readTile(tile){validateRegion(tile);return readRegion(tile);},
    tileText,
    curveStats(id){
      const g=entries.get(id)?.geometry;
      return g?.curveMetrics?{vertices:g.points.length/2,...g.curveMetrics}:null;
    },
    stats(){
      const unique=new Set(frames.filter(Boolean));
      let uniqueFramePayloadBytes=0;
      for(const fact of unique)uniqueFramePayloadBytes+=payloadBytes(fact);
      return {shapes:entries.size,geometryBuilds,dirtyTiles:dirty.size,totalTiles:count,paintEntries:paintCache.size,paletteEntries:paletteCache.size,frameBytes:width*height*4,scratchBytes:TILE*TILE*16,sharedPixelWorkspaceBytes:rasterPixelWorkspaceBytes,
        framePayloadBytes,frameEstimatedBytes,residentFrameTiles,uniqueFrameFacts:unique.size,uniqueFramePayloadBytes,
        frameFactBuilds,sharedFrameAdoptions,contentFrameAdoptions,tileTextBuilds,tileTextHits,
        coverageEntries:rowCount,coverageEstimatedBytes:coverageBytes,coverageBudget,coveredUpdates,partialCoveredUpdates,reusedContourRows,
        prefixEntries:prefixes.size,prefixEstimatedBytes:prefixBytes,retainedEstimatedBytes:coverageBytes+prefixBytes,
        sharedGeometryHits,sharedPaintHits};
    }
  });
}

// --- Merged from src/native-raster.mjs (GS-CODE-RETIRE-ROOT-MJS-MASS-CLUSTER-R13) ---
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

// --- Merged from src/native-raster.mjs (GS-CODE-RETIRE-ROOT-MJS-MASS-CLUSTER-R11) ---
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

// --- Merged from src/native-raster.mjs (GS-CODE-RETIRE-ROOT-MJS-MASS-CLUSTER-R11) ---
// Shared headless/application scene target. The same retained scene consumes
// canonical sparse renderer slots in Node or a browser; no painting toolkit.
export const needsNativeRasterScene=scene=>hasNativeMaterialScene(scene)||scene.children.some(shape=>shape.kind==="bezier"||shape.kind==="path");
export function createNativeRasterScene(scene,read,{width=scene.width,height=scene.height,background="#00000000",memoryBudget,reduceMotion=false,sharedFacts=getDefaultNativeRasterFacts()}={}){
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

// --- Merged from src/native-raster-image.mjs (GS-CODE-RETIRE-ROOT-MJS-MASS-CLUSTER-R14) ---
// RGBA memory transport for source-owned crop/orientation/resampling and
// composition. Every pixel operation is implemented in stdlib/raster-image.gs.
export const rasterImageKernelHash=semanticHash;
export const rasterImageWorkspaceBytes=128;
let _r14_0_module;
const _r14_0_addressSpaceBytes=0x100000000,_r14_0_pageBytes=65536;
function _r14_0_integer(value,name,min,max){
  if(!Number.isSafeInteger(value)||value<min||value>max)throw new RangeError(`Invalid image ${name}`);
  return value;
}
function imageInput(image){
  if(!image||typeof image!=="object")throw new TypeError("Expected an RGBA image");
  const width=_r14_0_integer(image.width,"width",1,1073741823),height=_r14_0_integer(image.height,"height",1,1073741823),rgba=image.rgba;
  if(!(rgba instanceof Uint8Array)&&!(rgba instanceof Uint8ClampedArray))throw new TypeError("RGBA pixels must be a byte typed array");
  if(image.depth!==undefined&&image.depth!==8||image.channels!==undefined&&image.channels!==4||
     !Number.isSafeInteger(width*height)||rgba.byteLength!==4*width*height)
    throw new RangeError("Image storage does not match RGBA8 geometry");
  return {width,height,rgba:new Uint8Array(rgba.buffer,rgba.byteOffset,rgba.byteLength)};
}
function execute(name,width,height,inputs,scalarArguments,maximumMemoryBytes){
  _r14_0_integer(maximumMemoryBytes,"memory capacity",_r14_0_pageBytes,_r14_0_addressSpaceBytes);
  const pixels=width*height,ownedWords=32+pixels,ownedBytes=4*ownedWords,
    bytes=ownedBytes+inputs.reduce((sum,a)=>sum+a.byteLength,0),pages=Math.ceil(bytes/_r14_0_pageBytes);
  if(!Number.isSafeInteger(pixels)||!Number.isSafeInteger(bytes)||bytes>_r14_0_addressSpaceBytes||pages*_r14_0_pageBytes>maximumMemoryBytes)
    throw new RangeError("Image regions exceed caller memory capacity");
  _r14_0_module??=new WebAssembly.Module(Uint8Array.from({length:kernelHex.length/2},(_,i)=>parseInt(kernelHex.slice(2*i,2*i+2),16)));
  const memory=new WebAssembly.Memory({initial:pages,maximum:pages}),run=new WebAssembly.Instance(_r14_0_module,{env:{memory}}).exports,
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
export function transformNativeRasterImage(image,{crop,orientation=1,width,height,filter="bilinear",maximumMemoryBytes=_r14_0_addressSpaceBytes}={}){
  const input=imageInput(image);_r14_0_integer(orientation,"orientation",1,8);
  const {x=0,y=0,width:cropWidth=input.width,height:cropHeight=input.height}=crop??{};
  _r14_0_integer(x,"crop x",0,input.width);_r14_0_integer(y,"crop y",0,input.height);
  _r14_0_integer(cropWidth,"crop width",1,input.width-x);_r14_0_integer(cropHeight,"crop height",1,input.height-y);
  width??=orientation>=5?cropHeight:cropWidth;height??=orientation>=5?cropWidth:cropHeight;
  _r14_0_integer(width,"output width",1,1073741823);_r14_0_integer(height,"output height",1,1073741823);
  const sampling=filter==="nearest"?0:filter==="bilinear"?1:undefined;
  if(sampling===undefined)throw new TypeError("Unknown image sampling filter");
  const descriptor=new Uint8Array(44),view=new DataView(descriptor.buffer);
  [input.width,input.height,0,x,y,cropWidth,cropHeight,orientation,width,height,sampling].forEach((v,i)=>view.setUint32(4*i,v,true));
  return execute("image_transform",width,height,[input.rgba,descriptor],[],maximumMemoryBytes);
}
export function compositeNativeRasterImages(background,foreground,{left=0,top=0,opacity=255,maximumMemoryBytes=_r14_0_addressSpaceBytes}={}){
  const back=imageInput(background),front=imageInput(foreground);
  _r14_0_integer(left,"left",-2147483648,2147483647);_r14_0_integer(top,"top",-2147483648,2147483647);_r14_0_integer(opacity,"opacity",0,255);
  return execute("image_composite",back.width,back.height,[front.rgba,back.rgba],
    [front.width,front.height,back.width,back.height,left,top,opacity],maximumMemoryBytes);
}

// Retained CPU rasterizer. No DOM, Canvas, GPU or external imaging library.
// Coverage: 2x2 sample grid; geometry quantized to 1/256 device pixel.
// Color: RGBA8 premultiplied per sample, ordered source-over, straight RGBA output.
import {nativeFunctions as k,semanticHash} from "./generated/native-raster.mjs";
import {createNativeGradientRamp,createNativeGradientAxis,rgbColor,nativeTransferRange,createNativePhaseTransfer,createNativePackedGradient,applyNativePackedGradient} from "./native-material.mjs";
import {rasterFrameBytes,defaultRasterMemoryBudget} from "./native-raster-resolution.mjs";
import {projectNativeCurve,projectNativePath} from "./native-curve.mjs";
import {nativePathTopology,pathFillRules} from "./native-path.mjs";
import {nativeFunctions as pathKernel} from "./generated/native-path.mjs";
import {nativeResources} from "./native-resources.mjs";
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
  const path=command?.kind==="path",expected=path?nativePathTopology(command.segments).keys.length:command?.kind==="bezier"?8:4;
  if(path&&!pathFillRules.includes(command.fill??"evenodd"))throw new Error("Invalid raster path fill");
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
  return {kind:command.kind,visible:command.visible,coords:[...command.coords],...(path?{segments:[...command.segments],fill:command.fill??"evenodd"}:{}),...(command.transform?{transform:[...command.transform]}:{}),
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
export const nativeRasterFacts=createNativeRasterFactPool();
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
  const scratch=new Uint8Array(TILE*TILE*16);
  const columns=Math.ceil(width/TILE),rows=Math.ceil(height/TILE),count=columns*rows,
    frames=new Array(count);
  const zeroFrame=zeroRasterFrame;
  let framePayloadBytes=0,frameEstimatedBytes=0,residentFrameTiles=0,frameFactBuilds=0,sharedFrameAdoptions=0,
    contentFrameAdoptions=0,tileTextBuilds=0,tileTextHits=0;
  const entries=new Map(),buckets=new Map(),dirty=new Set(),dirtyRanks=new Map();
  const paintCache=new Map(),paletteCache=new Map(),opaqueRanks=new WeakMap();
  const bg=makePaint(color(background),255).premul;
  const scratchWords=new Uint32Array(scratch.buffer),
    packBytes=new Uint8Array(4),packWord=new Uint32Array(packBytes.buffer);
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
  function spanAt(g,sy,rowCache,stats){
    if(g.sampleRect){
      const [l,t,r,b]=g.sampleRect;
      return sy>=t&&sy<b?[[l,r]]:null;
    }
    let cache=rowCache.get(g);
    if(!cache)rowCache.set(g,cache=new Map());
    let span=cache.get(sy);
    if(span===undefined){span=retainedSpan(g,sy,stats);cache.set(sy,span);}
    return span;
  }
  function coversTile(g,x,y,w,h,rowCache,stats){
    const l=x*2,t=y*2,r=(x+w)*2,b=(y+h)*2,rect=g.sampleRect;
    if(rect)return rect[0]<=l&&rect[1]<=t&&rect[2]>=r&&rect[3]>=b;
    // No convexity assumption is required. Bounds are only a rejection
    // filter, never a coverage proof. All sample rows must contain the
    // complete interval, including the first and last sample.
    if(g.bounds.l>x||g.bounds.t>y||g.bounds.r<x+w||g.bounds.b<y+h)return false;
    const full=sy=>spanAt(g,sy,rowCache,stats)?.some(([a,z])=>a<=l&&z>=r)===true;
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
        const spans=rowSpan??spanAt(g,sy,rowCache,stats);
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
        const spans=layer.span??spanAt(layer.g,sy,rowCache,stats);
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
  function drawTile(index,rowCache,stats,gradientOperators){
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
          const phase=axis.row(x*2,y*2+j),offset=j*sw;
          for(let i=0;i<sw;i++)data[offset+i]=phase();
        }
        stats.phaseFieldBuilds++;stats.phaseFieldSamples+=data.length;
        const fact=packPhaseField(data);
        if(fact.mode!=="dense")stats.compactPhaseFieldBuilds++;
        shared.put(key,fact,fact.bytes);
      }
      phaseFields.set(axis,data);phaseFieldBytes+=data.byteLength;
      return data;
    }
    function packedGradient(p){
      const local=gradientOperators.get(p.rampKey);
      if(local!==undefined){stats.gradientOperatorReuses++;return local;}
      // Compiling 256 phase terms is cheap relative to their repeated
      // application. Keep the coefficients for this flush, not forever:
      // animated opacity and colors must not fill the shared fact pool.
      const bytes=(p.a===255?1024:2048)+96;
      if(stats.gradientOperatorPeakBytes+bytes>Math.min(65536,coverageBudget)){
        stats.gradientOperatorDeferrals++;return;
      }
      const operator=createNativePackedGradient(p.ramp,p.a);
      stats.gradientOperatorBuilds++;
      stats.gradientOperatorPeakBytes+=operator.bytes;
      gradientOperators.set(p.rampKey,operator);
      return operator;
    }
    function paintSpan(p,horizontal,sy,start,end,field,operator){
      stats.sampleWrites+=end-start;
      let offset=((sy-y*2)*sw+start-x*2)*4;
      if(!p.axis){
        if(p.a===255)scratchWords.fill(p.word,offset/4,offset/4+end-start);
        else for(let sx=start;sx<end;sx++,offset+=4)
          for(let c=0;c<4;c++)scratch[offset+c]=p.tables[c][scratch[offset+c]];
        return;
      }
      const phaseData=field??horizontal,phaseOffset=field?(sy-y*2)*sw:0;
      if(field)stats.phaseFieldReads+=end-start;
      if(p.wordRamp){
        const phase=phaseData?null:p.axis.row(start,sy);
        for(let sx=start;sx<end;sx++,offset+=4)scratchWords[offset/4]=p.wordRamp[phaseData?phaseData[phaseOffset+sx-x*2]:phase()];
      }else if(p.phaseTransfer){
        const phase=phaseData?null:p.axis.row(start,sy),{stride,table}=p.phaseTransfer;
        if(stride===2){
          for(let sx=start;sx<end;sx++,offset+=4){
            const t=(phaseData?phaseData[phaseOffset+sx-x*2]:phase())*8;
            for(let c=0;c<4;c++){
              const i=t+c*2;
              scratch[offset+c]=table[i]+(scratch[offset+c]>=table[i+1]?1:0);
            }
          }
        }else for(let sx=start;sx<end;sx++,offset+=4){
          let i=(phaseData?phaseData[phaseOffset+sx-x*2]:phase())*4*stride;
          for(let c=0;c<4;c++,i+=stride){
            const d=scratch[offset+c];
            let k=1;
            while(k<stride&&d>=table[i+k])k++;
            scratch[offset+c]=table[i]+k-1;
          }
        }
      }else if(operator){
        const phase=phaseData?null:p.axis.row(start,sy),wordOffset=offset/4;
        if(operator.a===255){
          const words=operator.words;
          if(phaseData)for(let i=0;i<end-start;i++)scratchWords[wordOffset+i]=words[phaseData[phaseOffset+start-x*2+i]];
          else for(let i=0;i<end-start;i++)scratchWords[wordOffset+i]=words[phase()];
        }else if(phaseData){
          for(let i=0;i<end-start;i++)scratchWords[wordOffset+i]=
            applyNativePackedGradient(operator,phaseData[phaseOffset+start-x*2+i],scratchWords[wordOffset+i]);
        }else for(let i=0;i<end-start;i++)scratchWords[wordOffset+i]=applyNativePackedGradient(operator,phase(),scratchWords[wordOffset+i]);
        stats.packedGradientSamples+=end-start;
      }else{
        const phase=phaseData?null:p.axis.row(start,sy);
        for(let sx=start;sx<end;sx++,offset+=4){
          const index=(phaseData?phaseData[phaseOffset+sx-x*2]:phase())*3;
          if(p.a===255){
            scratch[offset]=p.ramp[index];scratch[offset+1]=p.ramp[index+1];scratch[offset+2]=p.ramp[index+2];scratch[offset+3]=255;
          }else{
            for(let c=0;c<3;c++)scratch[offset+c]=Math.floor((p.ramp[index+c]*p.a+scratch[offset+c]*(255-p.a)+127)/255);
            scratch[offset+3]=Math.floor((255*p.a+scratch[offset+3]*(255-p.a)+127)/255);
          }
        }
      }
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
        const horizontal=p.axis?.horizontal?Uint8Array.from({length:sw},p.axis.row(x*2,y*2)):null,
          field=p.axis?phaseField(p.axis,g):undefined,
          support=p.axis&&p.rampKey?sampleSupport(g):undefined,
          operator=support&&Math.max(0,Math.min(x*2+sw,support[2])-Math.max(x*2,support[0]))*
            Math.max(0,Math.min(y*2+sh,support[3])-Math.max(y*2,support[1]))>=256?
            packedGradient(p):undefined,
          rowSpan=g.sampleRect?[[g.sampleRect[0],g.sampleRect[2]]]:undefined,
          minY=Math.max(y*2,g.sampleRect?.[1]??g.bounds.t*2),maxY=Math.min((y+h)*2,g.sampleRect?.[3]??g.bounds.b*2);
        if(partial){layers.push({g,p,horizontal,field,operator,rowSpan,minY,maxY,compositionLength,painted:false});continue;}
        for(let sy=minY;sy<maxY;sy++){
          const span=rowSpan??spanAt(g,sy,rowCache,stats);
          if(!span)continue;
          for(const [lo,hi] of span){
            const start=Math.max(x*2,lo),end=Math.min((x+w)*2,hi);
            if(start<end){
              if(compositionLength>1)stats.composedSampleElisions+=(compositionLength-1)*(end-start);
              paintSpan(p,horizontal,sy,start,end,field,operator);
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
          const spans=layer.rowSpan??spanAt(layer.g,sy,rowCache,stats);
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
          paintSpan(layer.p,layer.horizontal,sy,schedule[i+1],schedule[i+2],layer.field,layer.operator);
        }
      }
      stats.partialElidedLayers+=layers.reduce((n,layer)=>n+(layer.painted?0:layer.compositionLength),0);
    }
    if(save){paintRange(first,cutIndex);rememberPrefix();paintRange(cutIndex,items.length);}
    else paintRange(first,items.length);
    // Downsample in the existing workspace. The output word for pixel
    // (px,py) precedes its first 2x2 source sample, so no unread sample
    // is overwritten. This needs no second frame or output scratch.
    for(let py=0;py<h;py++)for(let px=0;px<w;px++){
      const a=(py*2*sw+px*2)*4,b=a+sw*4,o=(py*w+px)*4;
      const sum=c=>scratch[a+c]+scratch[a+4+c]+scratch[b+c]+scratch[b+4+c];
      const alpha=sum(3),outAlpha=divRound(alpha,4);
      scratch[o+3]=outAlpha;
      for(let c=0;c<3;c++)scratch[o+c]=outAlpha?Math.min(255,divRound(sum(c)*255,alpha)):0;
    }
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
      const run=()=>{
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
        gradientOperatorBuilds:0,gradientOperatorReuses:0,gradientOperatorDeferrals:0,
        gradientOperatorPeakBytes:0,packedGradientSamples:0},cache=new Map(),tiles=[],gradientOperators=new Map();
      let row=-1;
      for(const i of [...dirty].sort((a,b)=>a-b)){
        const nextRow=Math.floor(i/columns);
        if(nextRow!==row){cache.clear();row=nextRow;}
        const {tile,changed}=drawTile(i,cache,stats,gradientOperators);
        if(forceAll||changed)tiles.push(tile);else stats.unchangedTiles++;
      }
      dirty.clear();dirtyRanks.clear();forceAll=false;committed=true;return {tiles,...stats};
      };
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
      return {shapes:entries.size,geometryBuilds,dirtyTiles:dirty.size,totalTiles:count,paintEntries:paintCache.size,paletteEntries:paletteCache.size,frameBytes:width*height*4,scratchBytes:scratch.byteLength,
        framePayloadBytes,frameEstimatedBytes,residentFrameTiles,uniqueFrameFacts:unique.size,uniqueFramePayloadBytes,
        frameFactBuilds,sharedFrameAdoptions,contentFrameAdoptions,tileTextBuilds,tileTextHits,
        coverageEntries:rowCount,coverageEstimatedBytes:coverageBytes,coverageBudget,coveredUpdates,partialCoveredUpdates,reusedContourRows,
        prefixEntries:prefixes.size,prefixEstimatedBytes:prefixBytes,retainedEstimatedBytes:coverageBytes+prefixBytes,
        sharedGeometryHits,sharedPaintHits};
    }
  });
}

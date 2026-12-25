// Transitional geometry transport. The GS machine kernel performs all
// scanline crossing, winding and coverage-mask arithmetic. This module
// only packs immutable contour edges and converts the returned tile masks
// into the renderer's existing half-open span representation.
import {kernelHex,semanticHash} from "../scripts/legacy-archive/generated/native-raster-geometry.mjs";
export const rasterGeometryKernelHash=semanticHash;
export const rasterGeometryWorkspaceBytes=18434;
const capacity=5121,edgeCapacity=4096,outputOffset=0,edgeOffset=capacity*2;
let module,workspace;
const edgeFacts=new WeakMap();
function createWorkspace(){
  module??=new WebAssembly.Module(Uint8Array.from(kernelHex.match(/../g),s=>parseInt(s,16)));
  const memory=new WebAssembly.Memory({initial:1,maximum:1}),
    run=new WebAssembly.Instance(module,{env:{memory}}).exports,
    output=new Uint16Array(memory.buffer,outputOffset,capacity),
    edges=new Uint16Array(memory.buffer,edgeOffset,edgeCapacity);
  return {run,output,edges};
}
function exactCoordinate(value){
  const n=typeof value==="bigint"?value:BigInt(value);
  return n>=-8388608n&&n<=8388607n?Number(n):undefined;
}
function encodedCoordinate(value){
  const n=exactCoordinate(value);
  return n===undefined?undefined:n+8388608;
}
function packEdges(g){
  if(edgeFacts.has(g))return edgeFacts.get(g);
  const data=new Uint16Array(edgeCapacity),contours=g.contours??[{points:g.points}];
  let count=0,valid=true;
  const put=(at,value)=>{
    const n=encodedCoordinate(value);
    if(n===undefined){valid=false;return;}
    data[at]=n&65535;data[at+1]=n>>>16;
  };
  for(const contour of contours){
    const points=contour.points;
    if(!points||points.length<4||points.length%2){valid=false;break;}
    for(let i=0;i<points.length;i+=2){
      if(count===512){valid=false;break;}
      const j=(i+2)%points.length,at=count*8;
      put(at,points[i]);put(at+2,points[i+1]);
      put(at+4,points[j]);put(at+6,points[j+1]);
      if(!valid)break;
      count++;
    }
    if(!valid)break;
  }
  const fact=valid?{data,count}:undefined;
  edgeFacts.set(g,fact);
  return fact;
}
export function scanNativePolygonBand(g,bandX,tileY,segments,sh){
  if(!Number.isInteger(bandX)||bandX<0||bandX>64512||
     !Number.isInteger(tileY)||tileY<0||tileY>65535||
     !Number.isInteger(segments)||segments<1||segments>16||
     bandX+segments*64>65536||
     !Number.isInteger(sh)||sh<1||sh>64)return;
  const packed=packEdges(g);
  if(!packed)return;
  const clip=g.clip,enabled=clip?1:0;
  let left=0,right=0,top=0,bottom=0;
  if(clip){
    [left,right,top,bottom]=[clip[0],clip[2],clip[1],clip[3]].map(exactCoordinate);
    if([left,right,top,bottom].some(v=>v===undefined))return;
  }
  workspace??=createWorkspace();
  const {run,output,edges}=workspace;
  edges.set(packed.data);
  const accepted=run["rg_mask_band$word"](capacity,outputOffset,edgeCapacity,edgeOffset,
    packed.count,tileY,bandX,sh,segments,left,right,top,bottom,enabled,g.fill==="nonzero"?1:0);
  if(accepted!==1)throw new Error("GS geometry band kernel rejected a tile region");
  return {words:output.slice(0,sh*segments*4),edges:packed.count,segments};
}
export function decodeNativePolygonBandRow(band,rowIndex,bandX){
  if(!band||!Number.isInteger(rowIndex)||rowIndex<0||rowIndex>=64||
     !Number.isInteger(bandX)||bandX<0)return null;
  const spans=[];
  function append(start,end){
    const previous=spans.at(-1);
    if(previous&&previous[1]===start)previous[1]=end;
    else spans.push([start,end]);
  }
  for(let segment=0;segment<band.segments;segment++){
    const at=(rowIndex*band.segments+segment)*4,
      low=(band.words[at]|(band.words[at+1]<<16))>>>0,
      high=(band.words[at+2]|(band.words[at+3]<<16))>>>0;
    let start=-1;
    for(let x=0;x<64;x++){
      const inside=x<32?((low>>>x)&1):((high>>>(x-32))&1);
      if(inside&&start<0)start=x;
      else if(!inside&&start>=0){append(bandX+segment*64+start,bandX+segment*64+x);start=-1;}
    }
    if(start>=0)append(bandX+segment*64+start,bandX+segment*64+64);
  }
  return spans.length?spans:null;
}

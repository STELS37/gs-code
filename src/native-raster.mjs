// Retained CPU rasterizer. No DOM, Canvas, GPU or external imaging library.
// Coverage: 2x2 sample grid; geometry quantized to 1/256 device pixel.
// Color: RGBA8 premultiplied per sample, ordered source-over, straight RGBA output.
import {nativeFunctions as k,semanticHash} from "./generated/native-raster.mjs";
import {createNativeGradientRamp,createNativeGradientAxis,rgbColor} from "./native-material.mjs";
import {rasterFrameBytes,defaultRasterMemoryBudget} from "./native-raster-resolution.mjs";
import {projectNativeCurve} from "./native-curve.mjs";
export const rasterKernelHash=semanticHash;
const Q=256n,H=128n,C=64n,TILE=32;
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
  if(a===0||a===255)return {a,premul};
  // Compile the GS numerator into lookup tables once per distinct paint.
  const tables=channels.map(s=>Uint8Array.from({length:256},(_,d)=>
    Number((k.raster_over(BigInt(s),BigInt(d),BigInt(a))+127n)/255n)));
  return {a,premul,tables};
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
function makeGeometry(command,fit,width,height){
  const {kind,coords,visible}=command;
  if(!visible)return null;
  const q=(x,i)=>BigInt(Math.round((x*fit.scale+(i%2?fit.y:fit.x))*256));
  let points,type=kind,clip,curveMetrics;
  if(kind==="bezier"||kind==="ellipse"&&command.transform){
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
  return {type,points,bounds,clip,curveMetrics};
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
    const crossings=[];
    for(let i=0;i<p.length;i+=2){
      const j=(i+2)%p.length,x0=p[i],y0=p[i+1],x1=p[j],y1=p[j+1];
      if((y0<=y&&y<y1)||(y1<=y&&y<y0)){
        const den=y1-y0,n=k.raster_crossing(x0,y0,x1,y1,y);
        const s=ceilDiv(n-C*den,H*den);
        crossings.push(s);
      }
    }
    crossings.sort((a,b)=>a<b?-1:a>b?1:0);
    const spans=[];
    for(let i=0;i+1<crossings.length;i+=2){
      const a=Math.max(minX,Number(crossings[i])),b=Math.min(maxX,Number(crossings[i+1]));
      if(a<b)spans.push([a,b]);
    }
    return spans.length?spans:null;
  }
  lo=Math.max(minX,lo);hi=Math.min(maxX,hi);
  return lo<hi?[[lo,hi]]:null;
}
function validate(command){
  if(!command||!["rect","ellipse","line","polygon","bezier"].includes(command.kind)||typeof command.visible!=="boolean"||
    !Array.isArray(command.coords)||!command.coords.every(Number.isFinite)||
    (command.visible?(command.kind==="polygon"?(command.coords.length<6||command.coords.length%2):command.coords.length!==(command.kind==="bezier"?8:4)):
      command.coords.length!==0&&command.coords.length!==(command.kind==="bezier"?8:4)&&command.kind!=="polygon")||
    (command.transform!==undefined&&(!["ellipse","bezier"].includes(command.kind)||!Array.isArray(command.transform)||command.transform.length!==6||
      !command.transform.every(v=>typeof v==="string"&&/^(0|-?[1-9][0-9]*)$/.test(v))))||
    (command.kind==="bezier"||command.transform)&&!command.coords.every(v=>Number.isInteger(v*2048))||
    !integer(command.opacity??255,0)||(command.opacity??255)>255||
    (command.kind==="line"&&(!Number.isFinite(command.stroke??2)||(command.stroke??2)<=0)))throw new Error("Invalid raster command");
  const gradient=command.gradient;
  if(gradient!==undefined){
    if(command.color!==undefined||!gradient||!Array.isArray(gradient.coords)||gradient.coords.length!==4||
      !gradient.coords.every(Number.isFinite)||!rgbColor(gradient.from)||!rgbColor(gradient.to))throw new Error("Invalid raster gradient");
  }else color(command.color);
  return {kind:command.kind,visible:command.visible,coords:[...command.coords],...(command.transform?{transform:[...command.transform]}:{}),
    ...(gradient?{gradient:{coords:[...gradient.coords],from:gradient.from.toLowerCase(),to:gradient.to.toLowerCase()}}:{color:command.color.toLowerCase()}),
    opacity:command.opacity??255,...(command.kind==="line"?{stroke:command.stroke??2}:{})};
}
const sameGradient=(a,b)=>a===undefined?b===undefined:b!==undefined&&a.from===b.from&&a.to===b.to&&equal(a.coords,b.coords);
const sameGeometry=(a,b)=>a&&a.kind===b.kind&&a.visible===b.visible&&a.stroke===b.stroke&&equal(a.coords,b.coords)&&
  (a.transform===undefined?b.transform===undefined:b.transform!==undefined&&equal(a.transform,b.transform));
const sameCommand=(a,b)=>sameGeometry(a,b)&&a.color===b.color&&sameGradient(a.gradient,b.gradient)&&a.opacity===b.opacity;

export function createNativeRasterSurface({width,height,logicalWidth=width,logicalHeight=height,background="#00000000",memoryBudget=defaultRasterMemoryBudget}){
  if(!integer(width,1)||!integer(height,1)||!integer(logicalWidth,1)||!integer(logicalHeight,1)||
     !integer(memoryBudget,1)||rasterFrameBytes(width,height)>BigInt(memoryBudget))
    throw new Error("Raster dimensions exceed frame allocation budget");
  const fit={logicalWidth,logicalHeight,scale:Math.min(width/logicalWidth,height/logicalHeight)};
  fit.x=(width-logicalWidth*fit.scale)/2;fit.y=(height-logicalHeight*fit.scale)/2;
  const pixels=new Uint8Array(width*height*4),scratch=new Uint8Array(TILE*TILE*16);
  const columns=Math.ceil(width/TILE),rows=Math.ceil(height/TILE),count=columns*rows;
  const entries=new Map(),buckets=new Map(),dirty=new Set();
  const paintCache=new Map(),paletteCache=new Map();
  const bg=makePaint(color(background),255).premul;
  let sequence=0,geometryBuilds=0;
  for(let i=0;i<count;i++)dirty.add(i);
  function tileKeys(g){
    const out=[];
    if(g){
      const {l,t,r,b}=g.bounds;
      for(let y=Math.floor(t/TILE);y<=Math.floor((b-1)/TILE);y++)
        for(let x=Math.floor(l/TILE);x<=Math.floor((r-1)/TILE);x++)out.push(y*columns+x);
    }
    return out;
  }
  function remove(entry){
    for(const tile of entry.tiles){
      dirty.add(tile);
      const bucket=buckets.get(tile);bucket.delete(entry);
      if(!bucket.size)buckets.delete(tile);
    }
  }
  function add(entry){
    for(const tile of entry.tiles){
      dirty.add(tile);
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
        if(!palette){palette={key:paletteKey,refs:0,ramp:createNativeGradientRamp(g.from,g.to)};paletteCache.set(paletteKey,palette);}
        palette.refs++;
        entry={key,refs:0,palette,paint:{a:c.opacity,axis:createNativeGradientAxis(g.coords,fit),ramp:palette.ramp}};
      }else entry={key,paint:makePaint(color(c.color),c.opacity),refs:0};
      paintCache.set(key,entry);
    }
    entry.refs++;return entry;
  }
  function releasePaint(entry){
    if(--entry.refs)return;
    paintCache.delete(entry.key);
    if(entry.palette&&!--entry.palette.refs)paletteCache.delete(entry.palette.key);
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
        else{geometry=makeGeometry(next,fit,width,height);geometryBuilds++;}
      }else geometry=null;
    }
    catch(e){releasePaint(paint);throw e;}
    const tiles=tileKeys(geometry);
    if(old){remove(old);releasePaint(old.paint);}
    const entry={id,rank:old?.rank??sequence++,command:next,geometry,tiles,paint};
    entries.set(id,entry);add(entry);
    return true;
  }
  function region(index){
    const x=index%columns*TILE,y=Math.floor(index/columns)*TILE;
    return {x,y,width:Math.min(TILE,width-x),height:Math.min(TILE,height-y)};
  }
  function drawTile(index,rowCache,stats){
    const tile=region(index),{x,y,width:w,height:h}=tile,sw=w*2,sh=h*2;
    const samples=sw*sh;
    if(bg.every(v=>v===0))scratch.fill(0,0,samples*4);
    else for(let i=0;i<samples*4;i+=4)scratch.set(bg,i);
    const items=[...(buckets.get(index)??[])].sort((a,b)=>a.rank-b.rank);
    for(const item of items){
      stats.shapeVisits++;
      const g=item.geometry,p=item.paint.paint;
      // The horizontal phase field is identical for every sample row of this tile.
      const horizontal=p.axis?.horizontal?Uint8Array.from({length:sw},p.axis.row(x*2,y*2)):null;
      let cache=rowCache.get(item);
      if(!cache)rowCache.set(item,cache=new Map());
      const minY=Math.max(y*2,g.bounds.t*2),maxY=Math.min((y+h)*2,g.bounds.b*2);
      for(let sy=minY;sy<maxY;sy++){
        let span=cache.get(sy);
        if(span===undefined){span=scanSpan(g,sy,width);cache.set(sy,span);stats.scanlines++;}
        if(!span)continue;
        for(const [lo,hi] of span){
          const start=Math.max(x*2,lo),end=Math.min((x+w)*2,hi);
          if(start>=end)continue;
          let offset=((sy-y*2)*sw+start-x*2)*4;
          if(p.axis){
            const phase=horizontal?null:p.axis.row(start,sy);
            for(let sx=start;sx<end;sx++,offset+=4){
              const index=(horizontal?horizontal[sx-x*2]:phase())*3;
              if(p.a===255){
                scratch[offset]=p.ramp[index];scratch[offset+1]=p.ramp[index+1];scratch[offset+2]=p.ramp[index+2];scratch[offset+3]=255;
              }else{
                // Same bounded integer source-over numerator as the verified GS
                // kernel, without allocating a 256x256 table for each gradient.
                for(let c=0;c<3;c++)scratch[offset+c]=Math.floor((p.ramp[index+c]*p.a+scratch[offset+c]*(255-p.a)+127)/255);
                scratch[offset+3]=Math.floor((255*p.a+scratch[offset+3]*(255-p.a)+127)/255);
              }
            }
          }else for(let sx=start;sx<end;sx++,offset+=4){
            if(p.a===255){scratch[offset]=p.premul[0];scratch[offset+1]=p.premul[1];scratch[offset+2]=p.premul[2];scratch[offset+3]=255;}
            else for(let c=0;c<4;c++)scratch[offset+c]=p.tables[c][scratch[offset+c]];
          }
        }
      }
    }
    for(let py=0;py<h;py++)for(let px=0;px<w;px++){
      const a=(py*2*sw+px*2)*4,b=a+sw*4,o=((y+py)*width+x+px)*4;
      const sum=c=>scratch[a+c]+scratch[a+4+c]+scratch[b+c]+scratch[b+4+c];
      const alpha=sum(3);pixels[o+3]=divRound(alpha,4);
      for(let c=0;c<3;c++)pixels[o+c]=pixels[o+3]?Math.min(255,divRound(sum(c)*255,alpha)):0;
    }
    stats.pixels+=w*h;
    return tile;
  }
  return Object.freeze({
    width,height,
    set,
    delete(id){
      const old=entries.get(id);if(!old)return false;
      remove(old);releasePaint(old.paint);entries.delete(id);return true;
    },
    flush(){
      const stats={shapeVisits:0,scanlines:0,pixels:0},cache=new Map(),tiles=[];
      let row=-1;
      for(const i of [...dirty].sort((a,b)=>a-b)){
        const nextRow=Math.floor(i/columns);
        if(nextRow!==row){cache.clear();row=nextRow;}
        tiles.push(drawTile(i,cache,stats));
      }
      dirty.clear();return {tiles,...stats};
    },
    invalidateAll(){for(let i=0;i<count;i++)dirty.add(i);},
    pixels:()=>pixels.slice(),
    readTile({x,y,width:w,height:h}){
      if(!integer(x,0)||!integer(y,0)||!integer(w,1)||!integer(h,1)||x+w>width||y+h>height)throw new Error("Invalid raster tile");
      const bytes=new Uint8Array(w*h*4);
      for(let row=0;row<h;row++){const a=((y+row)*width+x)*4;bytes.set(pixels.subarray(a,a+w*4),row*w*4);}
      return bytes;
    },
    curveStats(id){
      const g=entries.get(id)?.geometry;
      return g?.curveMetrics?{vertices:g.points.length/2,...g.curveMetrics}:null;
    },
    stats:()=>({shapes:entries.size,geometryBuilds,dirtyTiles:dirty.size,totalTiles:count,paintEntries:paintCache.size,paletteEntries:paletteCache.size,frameBytes:pixels.byteLength,scratchBytes:scratch.byteLength})
  });
}

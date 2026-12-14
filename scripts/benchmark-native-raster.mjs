// Full-frame invalidation versus dirty tiles in the same CPU rasterizer.
// Compare complete RGBA frames after every operation, outside timed sections.
import assert from "node:assert/strict";
import {performance} from "node:perf_hooks";
import {createNativeRasterSurface} from "../src/native-raster.mjs";
const rounds=Number(process.argv[2]??100);
if(!Number.isSafeInteger(rounds)||rounds<1)throw new Error("Expected positive update count");
const width=512,height=512;
const make=()=>createNativeRasterSurface({width,height,background:"#f3f5f7"});
const full=make(),dirty=make();
const shape=(i,x,y)=>({kind:i%3===0?"ellipse":"rect",coords:[x,y,x+15.5,y+13.5],visible:true,color:i%2?"#176f6780":"#da823c"});
for(let i=0;i<256;i++){
  const command=shape(i,i%16*32+5,Math.floor(i/16)*32+7);
  full.set("s"+i,command);dirty.set("s"+i,command);
}
full.flush();dirty.flush();
const samples=[],timed=fn=>{const start=performance.now(),result=fn();return {result,ms:performance.now()-start};};
for(let i=0;i<rounds;i++){
  const id=i%256,offset=Math.floor(i/256)%4;
  const command=shape(id,id%16*32+7+offset,Math.floor(id/16)*32+8);
  const render=(surface,all)=>{surface.set("s"+id,command);if(all)surface.invalidateAll();return surface.flush();};
  let a,b;
  if(i%2){a=timed(()=>render(full,true));b=timed(()=>render(dirty,false));}
  else{b=timed(()=>render(dirty,false));a=timed(()=>render(full,true));}
  assert.deepEqual(full.pixels(),dirty.pixels());
  samples.push({full:a.ms,dirty:b.ms,fullPixels:a.result.pixels,dirtyPixels:b.result.pixels});
}
const median=values=>{const a=[...values].sort((x,y)=>x-y),i=Math.floor(a.length/2);return a.length%2?a[i]:(a[i-1]+a[i])/2;};
const f=median(samples.map(x=>x.full)),d=median(samples.map(x=>x.dirty));
console.log(JSON.stringify({width,height,shapes:256,rounds,medianMs:{full:f,dirty:d},ratio:f/d,
  pixelsProcessed:{full:samples.reduce((a,x)=>a+x.fullPixels,0),dirty:samples.reduce((a,x)=>a+x.dirtyPixels,0)},
  frameBytes:dirty.stats().frameBytes,scratchBytes:dirty.stats().scratchBytes,parity:"byte-identical full RGBA frames",
  scope:"Same software rasterizer, one local shape update per operation; excludes browser blit, state execution, frame copy for comparison and PNG encoding."},null,2));

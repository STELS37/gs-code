// Same material renderer; compare full-frame and local paint invalidation.
import assert from "node:assert/strict";
import {performance} from "node:perf_hooks";
import {createNativeRasterSurface} from "../src/native-raster.mjs";
const rounds=Number(process.argv[2]??40);
if(!Number.isSafeInteger(rounds)||rounds<1)throw new Error("Expected positive update count");
const width=320,height=192,make=()=>createNativeRasterSurface({width,height});
const full=make(),dirty=make();
const background={kind:"rect",coords:[0,0,width,height],visible:true,gradient:{coords:[0,0,width,0],from:"#15354a",to:"#176f67"}};
const swatch=(i,opacity)=>{const x=i%10*32+4,y=Math.floor(i/10)*32+4;return {kind:"rect",coords:[x,y,x+22,y+22],visible:true,opacity,gradient:{coords:[x,y,x+22,y+22],from:"#ffd083",to:"#e97a56"}};};
for(const s of [full,dirty]){
  s.set("base",background);
  for(let i=0;i<60;i++)s.set("s"+i,swatch(i,128));
  s.flush();assert.equal(s.stats().paletteEntries,2);
}
const times=[],timed=fn=>{const start=performance.now(),result=fn();return {result,ms:performance.now()-start};};
for(let i=0;i<rounds;i++){
  const id=i%60,opacity=(i*17+31)%127+129;
  const change=(s,all)=>{s.set("s"+id,swatch(id,opacity));if(all)s.invalidateAll();return s.flush();};
  let a,b;
  if(i%2){a=timed(()=>change(full,true));b=timed(()=>change(dirty,false));}
  else{b=timed(()=>change(dirty,false));a=timed(()=>change(full,true));}
  assert.deepEqual(full.pixels(),dirty.pixels());
  assert.equal(b.result.tiles.length,1);
  times.push({full:a.ms,dirty:b.ms,fullPixels:a.result.pixels,dirtyPixels:b.result.pixels});
}
const median=xs=>{const a=[...xs].sort((x,y)=>x-y),i=Math.floor(a.length/2);return a.length%2?a[i]:(a[i-1]+a[i])/2;};
const a=median(times.map(t=>t.full)),b=median(times.map(t=>t.dirty));
console.log(JSON.stringify({width,height,shapes:61,rounds,sharedPalettes:dirty.stats().paletteEntries,
  medianMs:{full:a,dirty:b},ratio:a/b,pixelsProcessed:{full:times.reduce((a,t)=>a+t.fullPixels,0),dirty:times.reduce((a,t)=>a+t.dirtyPixels,0)},
  parity:"byte-identical RGBA frames",scope:"Same CPU rasterizer with shared palettes and identical paint updates; excludes frame comparison copies, PNG compression, IPC and display blits."},null,2));

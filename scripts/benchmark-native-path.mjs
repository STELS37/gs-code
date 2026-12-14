// Same compound path and renderer, full invalidation versus contour-local
// updates. Unchanged segment and contour identities are retained in both.
import assert from "node:assert/strict";
import {performance} from "node:perf_hooks";
import {createNativeRasterSurface} from "../src/native-raster.mjs";
const rounds=Number(process.argv[2]??24);
if(!Number.isSafeInteger(rounds)||rounds<1)throw new Error("Expected positive update count");
const width=512,height=512,contourCount=64;
const segments=Array.from({length:contourCount},()=>["move","line","cubic","line","close"]).flat();
function command(changed=-1,control=20){
  const coords=[];
  for(let i=0;i<contourCount;i++){
    const x=i%8*64,y=Math.floor(i/8)*64,c=i===changed?control:20;
    coords.push(x+4,y+4,x+12,y+4,x+c,y+4,x+c,y+26,x+12,y+26,x+4,y+26);
  }
  return {kind:"path",coords,segments,fill:"nonzero",visible:true,color:"#e97a56",opacity:192};
}
const make=()=>createNativeRasterSurface({width,height,background:"#15354a"});
const full=make(),local=make();
for(const s of [full,local]){s.set("path",command());s.flush();}
const samples=[],timed=fn=>{const t=performance.now(),result=fn();return {ms:performance.now()-t,result};};
for(let i=0;i<rounds;i++){
  // Change just one segment each round, keeping all other coordinates.
  // The changed contour is fixed; alternating the bend avoids reverting
  // one contour and modifying another in the same iteration.
  const next=command(11,i%2?20:26);
  function render(s,all){s.set("path",next);if(all)s.invalidateAll();return s.flush();}
  let a,b;
  if(i%2){a=timed(()=>render(full,true));b=timed(()=>render(local,false));}
  else{b=timed(()=>render(local,false));a=timed(()=>render(full,true));}
  assert.deepEqual(full.pixels(),local.pixels());
  assert.equal(b.result.tiles.length,1);
  assert.equal(local.curveStats("path").builtSegments,1);
  assert.equal(local.curveStats("path").reusedSegments,255);
  samples.push({full:a.ms,local:b.ms,fullPixels:a.result.pixels,localPixels:b.result.pixels});
}
const median=xs=>{const a=[...xs].sort((a,b)=>a-b),i=Math.floor(a.length/2);return a.length%2?a[i]:(a[i-1]+a[i])/2;};
const a=median(samples.map(x=>x.full)),b=median(samples.map(x=>x.local));
console.log(JSON.stringify({width,height,contours:contourCount,rounds,segmentsRebuilt:1,segmentsReused:255,
  medianMs:{full:a,local:b},ratio:a/b,pixelsProcessed:{full:samples.reduce((a,x)=>a+x.fullPixels,0),local:samples.reduce((a,x)=>a+x.localPixels,0)},
  parity:"byte-identical RGBA frames",scope:"Same retained compound path and CPU renderer; includes path update and raster flush, excludes frame copies for comparison, IPC and display blits."},null,2));

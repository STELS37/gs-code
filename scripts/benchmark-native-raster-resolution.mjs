// Resize an actual GS material scene, then compare full and local updates.
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {performance} from "node:perf_hooks";
import {compileNativeApplicationModel} from "../src/native-projection.mjs";
import {createNativeRasterScene} from "../src/native-raster-scene.mjs";
import {planNativeRasterResolution,rasterFrameBytes,interactiveRasterMemoryBudget} from "../src/native-raster-resolution.mjs";
const rounds=Number(process.argv[2]??20);
if(!Number.isSafeInteger(rounds)||rounds<1)throw new Error("Expected positive update count");
const model=compileNativeApplicationModel(readFileSync(new URL("../examples/native-material-app.gs",import.meta.url),"utf8"));
const scene=model.presentation.children[0],read=b=>({"state.alpha":"128","state.endpoint":"180","state.reach":"112"})[b];
const full=createNativeRasterScene(scene,read,{width:480,height:224,reduceMotion:true});
const local=createNativeRasterScene(scene,read,{width:240,height:112,reduceMotion:true});
local.surface.flush();local.resize(480,224);local.surface.flush();full.surface.flush();
assert.deepEqual(local.surface.pixels(),full.surface.pixels());
const surface=local.surface;
for(let i=0;i<1000;i++)assert.equal(local.resize(480,224),false);
assert.equal(local.surface,surface);assert.equal(surface.flush().pixels,0);
const samples=[],timed=fn=>{const t=performance.now(),result=fn();return {result,ms:performance.now()-t};};
for(let i=0;i<rounds;i++){
  const updates=[{id:"fill",slot:"opacity",value:String(i%2===0?255:128)}];
  function render(r,all){r.update(updates,i);if(all)r.surface.invalidateAll();return r.surface.flush();}
  let a,b;
  if(i%2){a=timed(()=>render(full,true));b=timed(()=>render(local,false));}
  else{b=timed(()=>render(local,false));a=timed(()=>render(full,true));}
  assert.deepEqual(full.surface.pixels(),local.surface.pixels());
  samples.push({full:a.ms,local:b.ms,fullPixels:a.result.pixels,localPixels:b.result.pixels});
}
const median=xs=>{const a=[...xs].sort((a,b)=>a-b),i=Math.floor(a.length/2);return a.length%2?a[i]:(a[i-1]+a[i])/2;};
const a=median(samples.map(x=>x.full)),b=median(samples.map(x=>x.local));
const requested={width:3840,height:2160},planned=planNativeRasterResolution(requested);
console.log(JSON.stringify({logical:{width:240,height:112},physical:{width:480,height:224},rounds,
  noOpObservations:1000,noOpPixels:0,medianMs:{full:a,local:b},ratio:a/b,
  pixelsProcessed:{full:samples.reduce((a,x)=>a+x.fullPixels,0),local:samples.reduce((a,x)=>a+x.localPixels,0)},
  budgetExample:{requested,planned,budget:interactiveRasterMemoryBudget,requestedBytes:Number(rasterFrameBytes(requested.width,requested.height)),plannedBytes:Number(rasterFrameBytes(planned.width,planned.height))},
  parity:"identical RGBA frames after resize and every paint update",
  scope:"Same CPU rasterizer; timing excludes resize, frame comparisons, IPC and display blits. Budget covers one RGBA frame and sample scratch only."},null,2));

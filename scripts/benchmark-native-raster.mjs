// Full-frame invalidation versus dirty tiles in the same CPU rasterizer.
// Compare complete RGBA frames after every operation, outside timed sections.
import assert from "node:assert/strict";
import {performance} from "node:perf_hooks";
import * as current from "../src/native-raster.mjs";
import {pathToFileURL} from "node:url";
import {resolve} from "node:path";
const {createNativeRasterSurface}=current;

const median=values=>{const a=[...values].sort((x,y)=>x-y),i=Math.floor(a.length/2);return a.length%2?a[i]:(a[i-1]+a[i])/2;};

async function sharedEffects(){
  const count=Number(process.argv[3]??20),trials=Number(process.argv[4]??7),baselinePath=process.argv[5];
  if(!Number.isSafeInteger(count)||count<1||!Number.isSafeInteger(trials)||trials<1)
    throw new Error("Expected positive scene and paired trial counts");
  const baseline=baselinePath?await import(pathToFileURL(resolve(baselinePath)).href):current;
  const w=192,h=128,rect=(coords,color)=>({kind:"rect",coords,color,visible:true});
  function make(module,pool,mode,i){
    const s=module.createNativeRasterSurface({width:w,height:h,background:"#"+(mode==="opaque"?i+1:1).toString(16).padStart(6,"0"),sharedFacts:pool});
    if(mode==="opaque"){
      for(let j=0;j<16;j++)s.set("hidden"+j,rect([0,0,w,h],"#"+(i*16+j+1).toString(16).padStart(6,"0")));
      s.set("cover",{kind:i%2?"ellipse":"rect",coords:i%2?[-w,-h,2*w,2*h]:[0,0,w,h],visible:true,
        gradient:{coords:[0,0,w,h],from:"#165899",to:"#f1a04b"}});
    }else for(let j=0;j<12;j++)s.set("layer"+j,{kind:"ellipse",coords:[j*4-20,j*3-12,w-j*3,h-j*2],
      visible:true,color:mode==="translucent"?"#317f5a88":"#317f5a"});
    s.set("top",rect([5,7,w-5,h-7],"#40503088"));
    return s;
  }
  function measure(module,shared,mode,expected){
    const pool=shared?module.createNativeRasterFactPool({resources:false}):false;
    let setupMs=0,flushMs=0,shapeVisits=0,pixels=0,hits=0;
    try{
      const seed=make(module,pool,mode,0);seed.flush();assert.deepEqual(seed.pixels(),expected);
      for(let i=1;i<=count;i++){
        const start=performance.now(),s=make(module,pool,mode,i),ready=performance.now();
        const r=s.flush();flushMs+=performance.now()-ready;setupMs+=ready-start;
        shapeVisits+=r.shapeVisits;pixels+=r.pixels;hits+=r.sharedFrameHits;
        assert.deepEqual(s.pixels(),expected);
      }
      return {setupMs,flushMs,totalMs:setupMs+flushMs,shapeVisits,pixels,hits,sharedEstimatedBytes:pool?pool.stats().estimatedBytes:0};
    }finally{pool?.close?.();}
  }
  const results=[];
  for(const mode of ["opaque","translucent","partialOpaque"]){
    const bare=make(current,false,mode,0);bare.flush();const expected=bare.pixels(),a=[],b=[];
    for(let i=0;i<trials;i++){
      const before=()=>a.push(measure(baseline,Boolean(baselinePath),mode,expected));
      const after=()=>b.push(measure(current,true,mode,expected));
      if(i%2){after();before();}else{before();after();}
    }
    const report=rows=>({...rows[0],setupMs:median(rows.map(r=>r.setupMs)),flushMs:median(rows.map(r=>r.flushMs)),
      totalMs:median(rows.map(r=>r.totalMs))});
    const before=report(a),after=report(b);
    results.push({mode,before,after,flushRatio:before.flushMs/after.flushMs,totalRatio:before.totalMs/after.totalMs});
  }
  console.log(JSON.stringify({width:w,height:h,independentScenes:count,pairedTrials:trials,
    baseline:baselinePath?"previous shared raster implementation":"current raster without shared facts",results,
    parity:"byte-identical RGBA against uncached reference",
    scope:"Warm shared pool, distinct scene creation and flush timed separately; excludes initial seed, readback, parity comparison, display and PNG encoding."},null,2));
}

if(process.argv[2]==="--shared-effects")await sharedEffects();
else{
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

const f=median(samples.map(x=>x.full)),d=median(samples.map(x=>x.dirty));
console.log(JSON.stringify({width,height,shapes:256,rounds,medianMs:{full:f,dirty:d},ratio:f/d,
  pixelsProcessed:{full:samples.reduce((a,x)=>a+x.fullPixels,0),dirty:samples.reduce((a,x)=>a+x.dirtyPixels,0)},
  frameBytes:dirty.stats().frameBytes,scratchBytes:dirty.stats().scratchBytes,parity:"byte-identical full RGBA frames",
  scope:"Same software rasterizer, one local shape update per operation; excludes browser blit, state execution, frame copy for comparison and PNG encoding."},null,2));
}

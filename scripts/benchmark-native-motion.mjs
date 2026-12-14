// Same timeline implementation and logical samples, with and without a
// full scene scan each frame. Painting, application state and setup excluded.
import assert from "node:assert/strict";
import {performance} from "node:perf_hooks";
import {createNativeMotion,createNativeMotionIndex} from "../src/native-motion.mjs";
const count=Number(process.argv[2]??10000),frames=Number(process.argv[3]??200);
if(!Number.isSafeInteger(count)||count<1||!Number.isSafeInteger(frames)||frames<1||frames>1000000)throw new Error("Expected positive benchmark counts");
const nActive=Math.min(count,4),duration=frames*16+16;
const spec={kind:"rect",motion:{duration,easing:"smooth"}};
const initial={coords:[0,0,20,40],visible:true},target={coords:[0,0,300,40],visible:true};
function make(){
  const models=Array.from({length:count},()=>createNativeMotion(spec,initial));
  for(let i=0;i<nActive;i++)models[i].retarget(target,true,0);
  return models;
}
const scan=make(),indexed=make(),index=createNativeMotionIndex(),times=[];
for(let i=0;i<nActive;i++)index.track(i,indexed[i]);
const full=now=>{
  const changed=[];
  for(let id=0;id<scan.length;id++){
    const command=scan[id].sample(now);
    if(command)changed.push({id,command});
  }
  return changed;
};
const timed=fn=>{const start=performance.now(),result=fn();return {result,ms:performance.now()-start};};
for(let frame=1;frame<=frames;frame++){
  const now=frame*16;
  let a,b;
  if(frame%2){a=timed(()=>full(now));b=timed(()=>index.tick(now));}
  else{b=timed(()=>index.tick(now));a=timed(()=>full(now));}
  assert.deepEqual(a.result,b.result);
  assert.equal(index.size(),nActive);
  times.push({scan:a.ms,indexed:b.ms});
}
assert.deepEqual(full(duration),index.tick(duration));assert.equal(index.size(),0);
assert.deepEqual(index.tick(duration+16),[]);
const median=xs=>{const a=[...xs].sort((x,y)=>x-y),i=Math.floor(a.length/2);return a.length%2?a[i]:(a[i-1]+a[i])/2;};
const a=median(times.map(x=>x.scan)),b=median(times.map(x=>x.indexed));
console.log(JSON.stringify({timelines:count,frames,activePerFrame:nActive,visitedPerFrame:{scan:count,indexed:nActive},medianMs:{scan:a,indexed:b},
  ratio:a/b,idleActiveTimelines:index.size(),parity:"identical emitted commands, exact completion",
  scope:"Synthetic resident timelines, same exact motion implementation; excludes scene construction, state execution, transport, target painting, and actual frame scheduling."},null,2));

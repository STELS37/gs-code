// Compare identical resident vector models with a full resolve pass and
// dependency-indexed resolve. Painting and initial compilation are excluded.
import assert from "node:assert/strict";
import {performance} from "node:perf_hooks";
import {createNativeVectorShape} from "../src/native-vector.mjs";

const count=Number(process.argv[2]??10000),rounds=Number(process.argv[3]??200);
if(!Number.isSafeInteger(count)||count<1||!Number.isSafeInteger(rounds)||rounds<1)throw new Error("Expected positive benchmark counts");
const scene={width:1000,height:1000};
const make=()=>Array.from({length:count},(_,i)=>{
  const x=String(i%100);
  const shape=createNativeVectorShape(scene,{id:"n"+i,kind:i%2?"ellipse":"rect",coordinates:{
    x1:{literal:x},y1:{literal:"10"},x2:{literal:"200"},y2:{literal:"50"}
  }},()=>{throw new Error("Unexpected binding");});
  shape.resolve();return shape;
});
const full=make(),indexed=make(),samples=[];
const timed=fn=>{const start=performance.now(),result=fn();return {result,ms:performance.now()-start};};
function step(shapes,i,value,scan){
  shapes[i].set("x2",value);
  if(!scan)return [{id:i,command:shapes[i].resolve()}];
  const changed=[];
  for(let j=0;j<shapes.length;j++){
    const command=shapes[j].resolve();
    if(command)changed.push({id:j,command});
  }
  return changed;
}
for(let i=0;i<rounds;i++){
  const index=(i*7919)%count,value=String(300+i%500);
  let a,b;
  if(i%2){a=timed(()=>step(full,index,value,true));b=timed(()=>step(indexed,index,value,false));}
  else{b=timed(()=>step(indexed,index,value,false));a=timed(()=>step(full,index,value,true));}
  assert.deepEqual(a.result,b.result);
  assert.equal(b.result.length,1);
  samples.push({full:a.ms,indexed:b.ms});
}
for(let i=0;i<count;i++)assert.deepEqual(full[i].resolve(),indexed[i].resolve());
const median=values=>{const a=[...values].sort((x,y)=>x-y),i=Math.floor(a.length/2);return a.length%2?a[i]:(a[i-1]+a[i])/2;};
const a=median(samples.map(x=>x.full)),b=median(samples.map(x=>x.indexed));
console.log(JSON.stringify({shapes:count,rounds,resolvedPerUpdate:{full:count,indexed:1},medianMs:{full:a,indexed:b},ratio:a/b,
  parity:"identical changed logical commands",
  scope:"Synthetic single-coordinate update; same vector model and geometry functions; excludes dependency index lookup, state execution, transport and painting."},null,2));

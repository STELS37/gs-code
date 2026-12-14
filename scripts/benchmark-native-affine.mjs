// Same exact affine path algorithm, resident local geometry versus fresh
// construction on each pose update. Includes allocation and parsing only
// in the fresh case; does not measure rasterization.
import assert from "node:assert/strict";
import {performance} from "node:perf_hooks";
import {createNativeAffineShape,affineSlots} from "../src/native-affine.mjs";
const rounds=Number(process.argv[2]??1000);
if(!Number.isSafeInteger(rounds)||rounds<1)throw new Error("Expected positive update count");
const scene={width:400,height:300},command={coords:[20,30,130,150],visible:true};
const make=tx=>({id:"e",kind:"ellipse",transform:Object.fromEntries(affineSlots.map((key,i)=>[key,{literal:String([1024,256,-128,1024,tx,30][i])}]))});
const resident=createNativeAffineShape(scene,make(0),()=>{});resident.resolve(command);
const samples=[];
const timed=fn=>{const t=performance.now(),result=fn();return {result,ms:performance.now()-t};};
let visible=0,hidden=0;
for(let i=0;i<rounds;i++){
  const tx=i%7===0?500+i:20+i%100;
  const fresh=()=>createNativeAffineShape(scene,make(tx),()=>{}).resolve(command);
  const reuse=()=>{resident.set("tx",String(tx));resident.resolve(command);return resident.current();};
  let a,b;
  if(i%2){a=timed(fresh);b=timed(reuse);}else{b=timed(reuse);a=timed(fresh);}
  assert.deepEqual(a.result,b.result);
  if(a.result.visible)visible++;else hidden++;
  samples.push({fresh:a.ms,resident:b.ms});
}
const median=xs=>{const a=[...xs].sort((x,y)=>x-y),i=Math.floor(a.length/2);return a.length%2?a[i]:(a[i-1]+a[i])/2;};
const a=median(samples.map(x=>x.fresh)),b=median(samples.map(x=>x.resident));
console.log(JSON.stringify({rounds,visible,hidden,medianMs:{fresh:a,resident:b},ratio:a/b,parity:"identical logical commands",
  scope:"Same ellipse projection; fresh model creation and local tessellation versus resident pose changes. Both use broad-phase culling. Excludes state, transport and painting."},null,2));

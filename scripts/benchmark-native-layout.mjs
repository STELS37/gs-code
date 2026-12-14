// Compare the same geometry planner with and without resident unchanged-band
// reuse. Both calculate identical layouts; no platform rendering is timed.
import assert from "node:assert/strict";
import {performance} from "node:perf_hooks";
import {createNativeGridLayout} from "../src/native-layout.mjs";
const count=Number(process.argv[2]??10000),rounds=Number(process.argv[3]??300);
if(!Number.isSafeInteger(count)||count<1||!Number.isSafeInteger(rounds)||rounds<1)throw new Error("Expected positive counts");
const children=Array.from({length:count},(_,i)=>({id:"n"+i,span:i%7===0?2:1})),policy={columns:6,minWidth:180,gap:16};
const resident=createNativeGridLayout(policy,children),full=createNativeGridLayout(policy,children);
resident.reflow(1000);full.reflow(1000);
const samples=[];
const timed=fn=>{const start=performance.now(),result=fn();return {result,ms:performance.now()-start};};
for(let i=0;i<rounds;i++){
  // All widths are within the same five-track band: [964,1160).
  const width=970+i%180;
  // Force invalidation while keeping exactly the same visible input.
  full.setVisible("n0",false);full.setVisible("n0",true);
  let a,b;
  if(i%2){a=timed(()=>resident.reflow(width));b=timed(()=>full.reflow(width));}
  else{b=timed(()=>full.reflow(width));a=timed(()=>resident.reflow(width));}
  assert.equal(a.result.columns,b.result.columns);assert.equal(a.result.visited,0);assert.equal(b.result.visited,count);
  assert.deepEqual(a.result.placements,b.result.placements);assert.deepEqual(a.result.removed,b.result.removed);
  samples.push({resident:a.ms,full:b.ms});
}
assert.deepEqual(resident.snapshot(),full.snapshot());
const median=values=>{const a=[...values].sort((x,y)=>x-y),i=Math.floor(a.length/2);return a.length%2?a[i]:(a[i-1]+a[i])/2;};
const a=median(samples.map(x=>x.resident)),b=median(samples.map(x=>x.full));
console.log(JSON.stringify({children:count,rounds,visitedPerResize:{full:count,resident:0},medianMs:{full:b,resident:a},
  ratio:b/a,parity:"identical placements and final geometry",
  scope:"Synthetic same-track-band resize, identical planner; excludes initial compilation, UI rendering, toolkit sizing, forced-invalidation setup and validation outside timed calls."},null,2));

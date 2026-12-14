import assert from "node:assert/strict";
import {performance} from "node:perf_hooks";
import {compileNative} from "../src/native-language.mjs";
import {compileNativeModule} from "../src/native-codegen.mjs";
const count=Number(process.argv[2]??100000),rounds=Number(process.argv[3]??7),repeats=Number(process.argv[4]??5);
if(!Number.isSafeInteger(count)||count<2||!Number.isSafeInteger(rounds)||rounds<1||!Number.isSafeInteger(repeats)||repeats<1)
  throw new Error("Expected count >= 2, positive rounds and repeats");
const source=`
fn map_step(v:int,i:int,k:int)->int=v*k+i;
fn sum(a:int,v:int,i:int)->int=a+v+i;
fn progression(a:int,v:int,i:int,k:int)->int=a+k*k+i*k;
fn stream(x:ints,y:ints,k:int)->int=fold(sum,map_ints(map_step,ints_concat(map_ints(map_step,x,2),map_ints(map_step,y,3)),k),0);
fn length(x:ints,y:ints,k:int)->int=ints_len(map_ints(map_step,ints_concat(map_ints(map_step,x,2),map_ints(map_step,y,3)),k));
fn element(x:ints,y:ints,i:int,k:int)->int=ints_get(map_ints(map_step,ints_concat(map_ints(map_step,x,2),map_ints(map_step,y,3)),k),i,-1);
fn recurrence(x:ints,y:ints,k:int)->int=fold(progression,map_ints(map_step,ints_concat(x,y),3),0,k);
`;
const program=compileNative(source);
let t=performance.now();const baseline=compileNativeModule(program,{collections:false}),baselineCompileMs=performance.now()-t;
t=performance.now();const optimized=compileNativeModule(program),optimizedCompileMs=performance.now()-t;
const load=async c=>(await import("data:text/javascript,"+encodeURIComponent(c.source))).nativeFunctions;
const a=await load(baseline),b=await load(optimized);
const x=Object.freeze(Array.from({length:Math.floor(count/2)},(_,i)=>BigInt(i%233-116)));
const y=Object.freeze(Array.from({length:count-x.length},(_,i)=>BigInt(i%373-186)));
const index=Array.from({length:128},(_,i)=>BigInt(Math.floor(i*(count-1)/127)));
const samples=[];
function run(fn,name,n){
  let checksum=0n;
  for(let i=0;i<n;i++){
    const k=BigInt(i%11-5);
    checksum+=name==="element"?fn(x,y,index[i%index.length],k):fn(x,y,k);
  }
  return checksum;
}
const median=xs=>xs.sort((a,b)=>a-b)[Math.floor(xs.length/2)];
for(const name of ["stream","length","element","recurrence"]){
  assert.equal(run(a[name],name,3),run(b[name],name,3));
  const times=[[],[]],iterations=[repeats,name==="stream"?repeats:Math.max(repeats,10000)];
  let checksum=[];
  for(let round=0;round<rounds;round++){
    for(const i of round%2?[1,0]:[0,1]){
      t=performance.now();
      const value=run([a[name],b[name]][i],name,iterations[i]);
      times[i].push((performance.now()-t)/iterations[i]);
      if(checksum[i]!==undefined)assert.equal(checksum[i],value);else checksum[i]=value;
    }
  }
  const [baselineMs,optimizedMs]=times.map(median);
  const report=optimized.optimization.changes.find(r=>r.function===name&&(r.method==="collection-demand"||r.method==="collection-recurrence"));
  samples.push({name,baselineMsPerCall:baselineMs,optimizedMsPerCall:optimizedMs,speedup:baselineMs/optimizedMs,
    baselineCallsPerSample:iterations[0],optimizedCallsPerSample:iterations[1],
    eliminatedIntermediateArrays:report.removedMaterializations,eliminatedFullPasses:report.removedFullPasses,
    eliminatedIntermediateSlots:name==="recurrence"?2*count:3*count});
}
console.log(JSON.stringify({elements:count,rounds,baselineCompileMs,optimizedCompileMs,samples,
 scope:"Generated JS modules in one process, identical other optimizers. Inputs are allocated before timing. Medians per call, different batch sizes for constant-time cases to limit timing noise. Logical intermediate array slots refer to the baseline execution, not measured heap bytes. Compilation and module loading excluded from execution timings."},null,2));

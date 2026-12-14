// Compare the current shared allocator with the same API before indexing.
// No materialized physical memory, external benchmark data or build tree.
import assert from "node:assert/strict";
import {execFileSync} from "node:child_process";
import {performance} from "node:perf_hooks";
import {createStorageArena as current} from "../src/native-storage-lifetime.mjs";
const base=process.argv[2]??"2e22137";
const source=execFileSync("git",["show",base+":src/native-storage-lifetime.mjs"],{encoding:"utf8"});
const {createStorageArena:previous}=await import("data:text/javascript,"+encodeURIComponent(
  source.replace(/from "(\.\/[^"]+)"/g,(_,p)=>'from "'+new URL(p,new URL("../src/",import.meta.url)).href+'"')));
function workload(n,strategy){
  let s=0x28f8ab3f;
  const rnd=n=>{s=(Math.imul(s,1664525)+1013904223)>>>0;return (s>>>8)%n;};
  const sizes=Array.from({length:n},()=>16*(1+rnd(16)));
  const order=Array.from({length:n},(_,i)=>i);
  for(let i=n-1;i>0;i--){const j=rnd(i+1);[order[i],order[j]]=[order[j],order[i]];}
  const requests=Array.from({length:n},()=>16*(1+rnd(16)));
  return (create,record=false)=>{
    const arena=create({alignment:16,capacity:n*1024,strategy}),holes=[],guards=[],result=[],trace=record?[]:null;
    for(let i=0;i<n;i++){holes.push(arena.allocate(sizes[i]));guards.push(arena.allocate(16));}
    for(const i of order)arena.release(holes[i],sizes[i]);
    for(let i=0;i<n;i++){const offset=arena.allocate(requests[i]);result.push(offset);if(trace)trace.push(offset);}
    for(let i=0;i<n;i++)arena.release(result[i],requests[i]);
    for(const i of order)arena.release(guards[i],16);
    const high=arena.byteLength,entire=arena.allocate(high);
    if(trace)return {trace,high,entire};
    return entire;
  };
}
function measure(f,g,repeats){
  f();g();const a=[],b=[];
  const run=fn=>{const t=performance.now();for(let i=0;i<repeats;i++)fn();return (performance.now()-t)/repeats;};
  for(let i=0;i<5;i++){if(i%2){b.push(run(g));a.push(run(f));}else{a.push(run(f));b.push(run(g));}}
  const med=xs=>xs.sort((a,b)=>a-b)[2],beforeMs=med(a),afterMs=med(b);
  return {beforeMs,afterMs,speedup:beforeMs/afterMs};
}
for(const strategy of ["first-fit","best-fit"])for(const n of [16,256,2000,10000,20000]){
  const run=workload(n,strategy);
  assert.deepEqual(run(current,true),run(previous,true));
  console.log(JSON.stringify({baseline:base,strategy,holes:n,...measure(()=>run(previous),()=>run(current),n<=256?25:n<=2000?5:1)}));
}

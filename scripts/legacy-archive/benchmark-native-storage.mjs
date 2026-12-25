// Compare the current shared allocator with the same API before indexing.
// No materialized physical memory, external benchmark data or build tree.
import assert from "node:assert/strict";
import {execFileSync} from "node:child_process";
import {performance} from "node:perf_hooks";
import {createStorageArena as current} from "../src/native-storage-lifetime.mjs";
const base=process.argv[2]??"2e22137";

const prefix=process.argv.includes("--wide")?2**45:0;
const source=execFileSync("git",["show",base+":src/native-storage-lifetime.mjs"],{encoding:"utf8"});
// Historical allocators must use their own generated kernels. Loading a
// current seed from an old host source would compare the same executable.
const historicalSeed=path=>"data:text/javascript,"+encodeURIComponent(
  execFileSync("git",["show",base+":src/"+path.slice(2)],{encoding:"utf8"}));
const {createStorageArena:previous}=await import("data:text/javascript,"+encodeURIComponent(
  source.replace(/from "(\.\/[^"]+)"/g,(_,p)=>'from "'+
    (p.startsWith("./generated/")?historicalSeed(p):new URL(p,new URL("../src/",import.meta.url)).href)+'"')));
function workload(n,strategy){
  let s=0x28f8ab3f;
  const rnd=n=>{s=(Math.imul(s,1664525)+1013904223)>>>0;return (s>>>8)%n;};
  const sizes=Array.from({length:n},()=>16*(1+rnd(16)));
  const order=Array.from({length:n},(_,i)=>i);
  for(let i=n-1;i>0;i--){const j=rnd(i+1);[order[i],order[j]]=[order[j],order[i]];}
  const requests=Array.from({length:n},()=>16*(1+rnd(16)));
  return (create,record=false)=>{
    const arena=create({alignment:16,capacity:prefix+n*1024,strategy}),holes=[],guards=[],result=[],trace=record?[]:null;
    if(prefix)assert.equal(arena.allocate(prefix),0);
    for(let i=0;i<n;i++){holes.push(arena.allocate(sizes[i]));guards.push(arena.allocate(16));}
    for(const i of order)arena.release(holes[i],sizes[i]);
    for(let i=0;i<n;i++){const offset=arena.allocate(requests[i]);result.push(offset);if(trace)trace.push(offset);}
    for(let i=0;i<n;i++)arena.release(result[i],requests[i]);
    for(const i of order)arena.release(guards[i],16);

    if(prefix)arena.release(0,prefix);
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
  console.log(JSON.stringify({baseline:base,coordinateBytes:prefix?8:4,strategy,holes:n,...measure(()=>run(previous),()=>run(current),n<=256?25:n<=2000?5:1)}));
}


// Optional retained-memory experiment. Report the host heap separately
// from the explicit packed region; WASM pages are not consistently
// attributed to process.memoryUsage().arrayBuffers on every Node build.
if(global.gc){
  function heap(){global.gc();return process.memoryUsage().heapUsed;}
  function retained(create,strategy,n){
    const samples=[];
    for(let i=0;i<3;i++){
      const before=heap();
      let arena=create({alignment:16,capacity:2**32,strategy});
      const build=()=>{
        const holes=Array(n);
        for(let j=0;j<n;j++){holes[j]=arena.allocate(16*(1+j%7));arena.allocate(16);}
        for(let j=0;j<n;j++)arena.release(holes[j],16*(1+j%7));
      };
      build();
      const after=heap(),metadata=arena.metadata;
      samples.push({heapBytes:after-before,packedReservedBytes:metadata?.reservedBytes??0,metadata});
      arena=null;
    }
    const median=xs=>xs.sort((a,b)=>a-b)[1];
    return {heapBytes:median(samples.map(s=>s.heapBytes)),
      packedReservedBytes:median(samples.map(s=>s.packedReservedBytes)),samples};
  }
  for(const strategy of ["first-fit","best-fit"]){
    const n=50000,before=retained(previous,strategy,n),after=retained(current,strategy,n);
    console.log(JSON.stringify({workload:"retained-metadata",baseline:base,strategy,holes:n,before,after}));
  }
}

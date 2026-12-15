// Compare complete mathematical execution and automatic physical regions,
// including argument admission, compilation, packing and final materialization.
import assert from "node:assert/strict";
import {performance} from "node:perf_hooks";
import {compileNative,runNativeProgram,nativeArguments} from "../src/native-language.mjs";
import {tryNativeOwnedRegion} from "../src/native-owned-sequence.mjs";

const pair=[
  "fn pair(s:ints,i:int,k:int)->ints=ints_set(ints_set(s,i,ints_get(s,i,0)+k),i+1,ints_get(s,i,0)-k);",
  "fn step(s:ints,i:int,k:int)->ints=i<0?s:pair(s,i,k);",
  "fn run(s:ints,n:int,k:int)->ints=iterate(step,n,s,k);"
].join("\n");
const single="fn step(s:ints,i:int,k:int)->ints=ints_set(s,0,ints_get(s,0,0)+k); fn run(s:ints,n:int,k:int)->ints=iterate(step,n,s,k);";
const median=xs=>xs.slice().sort((a,b)=>a-b)[Math.floor(xs.length/2)];
function time(fn){
  const start=performance.now(),value=fn();
  return {ms:performance.now()-start,value};
}
for(const [name,source,n,length,base] of [
  ["dependent",pair,512,513,0n],["dependent",pair,2048,2049,0n],
  ["wide-dependent",pair,2048,2049,2n**45n],
  ["single",single,2048,4,0n],["single",single,20000,4,0n]
]){
  const args={s:Array.from({length},(_,i)=>base+BigInt(i%17-8)),n,k:-3},
    expected=runNativeProgram(compileNative(source),"run",args,{physicalRegions:false}),cold=[];
  for(let i=0;i<5;i++){
    const p=compileNative(source),r=time(()=>runNativeProgram(p,"run",args));
    assert.deepEqual(r.value,expected);cold.push(r.ms);
  }
  const p=compileNative(source),functions=new Map(p.functions.map(f=>[f.name,f])),fn=functions.get("run");
  const prepared=tryNativeOwnedRegion(p,fn,nativeArguments(fn,args),functions);
  if(prepared)assert.deepEqual(prepared.value,expected);
  const routes=[["reference",{physicalRegions:false}],["auto",undefined]],times={reference:[],auto:[]};
  for(let i=-1;i<5;i++)for(const [route,options] of i%2?routes.slice().reverse():routes){
    const r=time(()=>runNativeProgram(p,"run",args,options));assert.deepEqual(r.value,expected);
    if(i>=0)times[route].push(r.ms);
  }
  const referenceMs=median(times.reference),warmMs=median(times.auto),coldMs=median(cold);
  console.log(JSON.stringify({workload:name,iterations:n,length,format:prepared?.execution.format??"mathematical",
    referenceMs,coldMs,warmMs,coldSpeedup:referenceMs/coldMs,warmSpeedup:referenceMs/warmMs,
    regionBytes:prepared?.execution.bytes,compiledBytes:prepared?.execution.compiledBytes,checked:true}));
}

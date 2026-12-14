// Compare exact coupled recurrences to generated and independent serial code.
import {readFileSync} from "node:fs";
import {createHash} from "node:crypto";
import {compileNative} from "../src/native-language.mjs";
import {compileNativeModule} from "../src/native-codegen.mjs";
import {runNativeAffineFold} from "../src/native-fold-parallel.mjs";
import {synthesizeVectorFold,executeVectorFold} from "../src/native-vector-fold.mjs";
const source=readFileSync(new URL("../examples/native-vector-fold.gs",import.meta.url),"utf8"),program=compileNative(source),
  load=async r=>(await import("data:text/javascript,"+encodeURIComponent(r.source))).nativeFunctions,
  plain=await load(compileNativeModule(program,{collections:false})),fast=await load(compileNativeModule(program));
const n=Number(process.argv[2]??8192),rounds=Number(process.argv[3]??3);
if(!Number.isSafeInteger(n)||n<256||!Number.isSafeInteger(rounds)||rounds<1)throw Error("Invalid benchmark size");
let seed=0x568d12b3;
const x=Array.from({length:n},()=>BigInt(seed=(Math.imul(seed,1664525)+1013904223)>>>0)),s=[3n,5n],k=4294967296n;
function serial(values){let [a,b]=s;for(let i=0;i<values.length;i++){const prev=a;a=(a<<32n)+values[i];b=(b<<32n)+prev+BigInt(i);}return [a,b];}
const equal=(a,b)=>a.length===b.length&&a.every((v,i)=>v===b[i]),median=x=>x.slice().sort((a,b)=>a-b)[Math.floor(x.length/2)];
const warm=x.slice(0,512);
for(let i=0;i<3;i++){plain.packed(warm,s,k);fast.packed(warm,s,k);serial(warm);}
const methods={generatedSerial:()=>plain.packed(x,s,k),manualShiftSerial:()=>serial(x),synthesized:()=>fast.packed(x,s,k)},names=Object.keys(methods),times=Object.fromEntries(names.map(k=>[k,[]]));
let expected;
for(let r=0;r<rounds;r++)for(let j=0;j<names.length;j++){
  const name=names[(r+j)%names.length],t=performance.now(),v=methods[name]();
  times[name].push(performance.now()-t);
  if(expected===undefined)expected=v;else if(!equal(v,expected))throw Error("Exact outputs differ");
}
const metrics={},plan=synthesizeVectorFold(program.functions.find(f=>f.name==="coupled"));
if(!equal(executeVectorFold(plain.coupled,x,s,[k],plan,metrics),expected))throw Error("Instrumented output differs");
let t=performance.now();const local=await runNativeAffineFold(program,"packed",{x,s,k},{workers:1}),localMs=performance.now()-t;
t=performance.now();const parallel=await runNativeAffineFold(program,"packed",{x,s,k},{workers:4}),parallelMs=performance.now()-t;
if(!equal(local.result,expected)||!equal(parallel.result,expected))throw Error("Hosted outputs differ");
const count=131072,values=Array(count).fill(0n),drift=synthesizeVectorFold(program.functions.find(f=>f.name==="drift")),driftMetrics={};
let before,after,driftResult;
t=performance.now();const direct=plain.accumulated(values,s);before=performance.now()-t;
t=performance.now();driftResult=fast.accumulated(values,s);after=performance.now()-t;
if(!equal(direct,driftResult)||!equal(executeVectorFold(plain.drift,values,s,[],drift,driftMetrics),direct))throw Error("Constant transfer differs");
console.log(JSON.stringify({n,rounds,seed:"0x568d12b3",width:2,outputBits:expected.map(v=>v.toString(2).length),
  outputHash:createHash("sha256").update(expected.map(v=>v.toString(16)).join(":")).digest("hex"),
  medianMs:Object.fromEntries(names.map(k=>[k,median(times[k])])),samplesMs:times,metrics,localMs,parallelMs,parallel:parallel.execution,
  constant:{count,beforeMs:before,afterMs:after,metrics:driftMetrics,result:driftResult.map(String)},node:process.version},null,2));

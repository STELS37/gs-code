// Reproducible exact-integer benchmark. No result is converted to Number.
import {readFileSync} from "node:fs";
import {createHash} from "node:crypto";
import {compileNative} from "../src/native-language.mjs";
import {compileNativeModule} from "../src/native-codegen.mjs";
import {runNativeAffineFold} from "../src/native-fold-parallel.mjs";
import {affineFoldFactor,summarizeAffineFold,applyAffineTransfer} from "../src/native-fold-synthesis.mjs";
const source=readFileSync(new URL("../examples/native-affine-fold.gs",import.meta.url),"utf8"),program=compileNative(source),
  load=async report=>(await import("data:text/javascript,"+encodeURIComponent(report.source))).nativeFunctions,
  plain=await load(compileNativeModule(program,{collections:false})),fast=await load(compileNativeModule(program)),
  factor=4294967296n;
const count=Number(process.argv[2]??16384),rounds=Number(process.argv[3]??3);
if(!Number.isSafeInteger(count)||count<256||!Number.isSafeInteger(rounds)||rounds<1)throw new Error("Invalid benchmark size");
let seed=0x3817ef29;const next=()=>BigInt(seed=(Math.imul(seed,1664525)+1013904223)>>>0),
  x=Array.from({length:count},next);
function shiftSerial(x){
  let result=3n;
  for(let i=0;i<x.length;i++)result=(result<<32n)+x[i]+BigInt(i);
  return result;
}
const methods={generatedSerial:()=>plain.pack(x,factor),manualShiftSerial:()=>shiftSerial(x),synthesized:()=>fast.pack(x,factor)};
const warm=x.slice(0,512);
for(let i=0;i<3;i++){plain.pack(warm,factor);fast.pack(warm,factor);shiftSerial(warm);}
const times=Object.fromEntries(Object.keys(methods).map(k=>[k,[]]));let expected;
const names=Object.keys(methods);
for(let round=0;round<rounds;round++)for(let i=0;i<names.length;i++){
  const name=names[(i+round)%names.length],start=performance.now(),value=methods[name]();
  times[name].push(performance.now()-start);
  if(expected===undefined)expected=value;
  else if(expected!==value)throw new Error("Exact benchmark outputs differ");
}
const median=xs=>xs.slice().sort((a,b)=>a-b)[Math.floor(xs.length/2)],metrics={},
  summary=summarizeAffineFold(plain.digit,x,[factor],affineFoldFactor(plain.digit,[factor],1),1,0,metrics);
if(applyAffineTransfer(summary,3n)!==expected)throw new Error("Independent block instrumentation differs");
let start=performance.now();const local=await runNativeAffineFold(program,"pack",{x,k:factor},{workers:1}),localWallMs=performance.now()-start;
start=performance.now();const parallel=await runNativeAffineFold(program,"pack",{x,k:factor},{workers:4}),parallelWallMs=performance.now()-start;
if(local.result!==expected||parallel.result!==expected)throw new Error("Hosted output differs");
console.log(JSON.stringify({count,rounds,seed:"0x3817ef29",outputBits:expected.toString(2).length,
  outputHash:createHash("sha256").update(expected.toString(16)).digest("hex"),
  medianMs:Object.fromEntries(Object.entries(times).map(([k,x])=>[k,median(x)])),samplesMs:times,
  metrics,localWallMs,parallelWallMs,parallel:parallel.execution,node:process.version},null,2));

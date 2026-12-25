import assert from "node:assert/strict";
import {performance} from "node:perf_hooks";
import {compileNative} from "../src/native-language.mjs";
import {compileNativeModule} from "../src/native-codegen.mjs";
const count=Number(process.argv[2]??20000),rounds=Number(process.argv[3]??9),bits=Number(process.argv[4]??1024);
if(!Number.isSafeInteger(count)||count<1||!Number.isSafeInteger(rounds)||rounds<1||!Number.isSafeInteger(bits)||bits<16)throw new Error("Expected positive count, rounds and operand bits >= 16");
const limit=1n<<BigInt(bits),bound=String(limit*limit);
const source="fn checked(x:int) -> int requires x*x <= "+bound+" = x+1; "+
  "fn pipeline(x:int) -> int requires x*x <= "+bound+" = x*x <= "+bound+" ? checked(x) : 0;";
const p=compileNative(source);
let t=performance.now();const baseline=compileNativeModule(p,{conditions:false}),baselineCompileMs=performance.now()-t;
t=performance.now();const optimized=compileNativeModule(p),optimizedCompileMs=performance.now()-t;
const load=async c=>(await import("data:text/javascript,"+encodeURIComponent(c.source))).nativeFunctions;
const a=await load(baseline),b=await load(optimized);
assert.equal(optimized.optimization.admittedCalls,1);
assert.ok(optimized.optimization.changes.some(r=>r.operation==="if"));
const inputs=Array.from({length:128},(_,i)=>(i%2?1n:-1n)*(limit-1n-BigInt(i*137)));
function run(fn,n){let checksum=0n;for(let i=0;i<n;i++)checksum^=fn(inputs[i%inputs.length]);return checksum;}
const samples=[[],[]];let checksum;
for(const fn of [a.pipeline,b.pipeline])run(fn,2000);
for(let round=0;round<rounds;round++){
  for(const i of round%2?[1,0]:[0,1]){
    t=performance.now();const value=run([a.pipeline,b.pipeline][i],count);samples[i].push(performance.now()-t);
    if(checksum===undefined)checksum=value;else assert.equal(checksum,value);
  }
}
for(const fn of [a.pipeline,b.pipeline,a.checked,b.checked])assert.throws(()=>fn(limit+1n),e=>!!e.callee);
const median=xs=>xs.sort((a,b)=>a-b)[Math.floor(xs.length/2)];
const [baselineMs,optimizedMs]=samples.map(median);
console.log(JSON.stringify({count,rounds,operandBits:bits,baselineCompileMs,optimizedCompileMs,baselineMs,optimizedMs,
  speedup:baselineMs/optimizedMs,optimization:optimized.optimization,
  scope:"Generated JS modules with identical arithmetic and interprocedural options, differing only in path specialization. Warmed execution loop and checksum included; compilation and module loading excluded from runtime timing."},null,2));

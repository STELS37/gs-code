import assert from "node:assert/strict";
import {performance} from "node:perf_hooks";
import {compileNative} from "../src/native-language.mjs";
import {compileNativeModule} from "../src/native-codegen.mjs";
const count=Number(process.argv[2]??50000),rounds=Number(process.argv[3]??9),bits=Number(process.argv[4]??1024);
if(!Number.isSafeInteger(count)||count<1||!Number.isSafeInteger(rounds)||rounds<1||!Number.isSafeInteger(bits)||bits<1)
  throw new Error("Expected positive count, rounds and operand bits");
const global=process.argv.includes("--global"),depth=42;
const source=global?["fn product(x:int,y:int) -> int = x*y;","fn cancel(x:int,y:int) -> int = product(x,y)+y-product(x,y);","fn leaf(x:int) -> int = x;",...Array.from({length:depth},(_,i)=>"fn level"+i+"(x:int) -> int = "+(i?"level"+(i-1):"leaf")+"(x) + "+(i?"level"+(i-1):"leaf")+"(x);")].join("\n"):"fn square(x:int,y:int) -> int = x*x+2*x*y+y*y; fn cancel(x:int,y:int) -> int = x*y+y-x*y; fn shared(x:int,y:int) -> int = (x*y)*(x*y)+(x*y);";
const program=compileNative(source);
let t=performance.now();const original=compileNativeModule(program,global?{interprocedural:false}:{optimize:false});const rawCompileMs=performance.now()-t;
t=performance.now();const optimized=compileNativeModule(program);const optimizedCompileMs=performance.now()-t;
const load=async compiled=>(await import("data:text/javascript,"+encodeURIComponent(compiled.source))).nativeFunctions;
const a=await load(original),b=await load(optimized),seed=1n<<BigInt(bits-1);
const inputs=Array.from({length:128},(_,i)=>[seed+BigInt(i*137+3),-seed+BigInt(i*103+5)]);
// Use both signs and varied values, including inputs with a large sum.
for(let i=0;i<inputs.length;i+=2)inputs[i][1]=-inputs[i][1];
function run(fn,n){
  let checksum=0n;
  for(let i=0;i<n;i++){
    const [x,y]=inputs[i%inputs.length];checksum^=fn(x,y);
  }
  return checksum;
}
const median=xs=>xs.sort((a,b)=>a-b)[Math.floor(xs.length/2)];
const results=[];
for(const name of global?["cancel","level"+(depth-1)]:Object.keys(a)){
  assert.equal(run(a[name],1000),run(b[name],1000));
  const raw=[],fast=[];
  let checksum;
  for(let round=0;round<rounds;round++){
    for(const [fn,times] of round%2?[[b[name],fast],[a[name],raw]]:[[a[name],raw],[b[name],fast]]){
      t=performance.now();const value=run(fn,count);times.push(performance.now()-t);
      if(checksum!==undefined)assert.equal(checksum,value);else checksum=value;
    }
  }
  const rawMs=median(raw),optimizedMs=median(fast);
  results.push({function:name,rawMs,optimizedMs,speedup:rawMs/optimizedMs});
}
const selected=global?optimized.optimization.changes.filter(r=>results.some(x=>x.function===r.function)):optimized.optimization.changes;
console.log(JSON.stringify({mode:global?"interprocedural-vs-local":"optimized-vs-unoptimized",functions:program.functions.length,count,rounds,operandBits:bits,rawCompileMs,optimizedCompileMs,
  optimization:{...optimized.optimization,changes:selected},execution:results,
  scope:"Generated JavaScript modules in one Node process, exact BigInt operands; both execute the same loop and checksum. Compilation and module loading excluded from execution timings. Static arithmetic cost is a heuristic, not a universal speed guarantee."},null,2));

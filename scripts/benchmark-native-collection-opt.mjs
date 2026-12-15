import assert from "node:assert/strict";
import {performance} from "node:perf_hooks";
import {compileNative} from "../src/native-language.mjs";
import {compileNativeModule} from "../src/native-codegen.mjs";
const count=Number(process.argv[2]??100000),rounds=Number(process.argv[3]??7),repeats=Number(process.argv[4]??5),
  modules=process.argv.includes("--modules"),products=modules||process.argv.includes("--products");
if(!Number.isSafeInteger(count)||count<2||!Number.isSafeInteger(rounds)||rounds<1||!Number.isSafeInteger(repeats)||repeats<1)
  throw new Error("Expected count >= 2, positive rounds and repeats");
const source=`
fn map_step(v:int,i:int,k:int)->int=v*k+i;
fn sum_step(a:int,v:int,i:int)->int=a+v+i;
fn progression(a:int,v:int,i:int,k:int)->int=a+k*k+i*k;
fn stream(x:ints,y:ints,k:int)->int=fold(sum_step,map_ints(map_step,ints_concat(map_ints(map_step,x,2),map_ints(map_step,y,3)),k),0);
fn length(x:ints,y:ints,k:int)->int=ints_len(map_ints(map_step,ints_concat(map_ints(map_step,x,2),map_ints(map_step,y,3)),k));
fn element(x:ints,y:ints,i:int,k:int)->int=ints_get(map_ints(map_step,ints_concat(map_ints(map_step,x,2),map_ints(map_step,y,3)),k),i,-1);
fn recurrence(x:ints,y:ints,k:int)->int=fold(progression,map_ints(map_step,ints_concat(x,y),3),0,k);
fn branch(x:ints,y:ints,k:int)=let mapped=map(x,fn(v,i)=>v*k+i+ints_get(y,i,0)), selected=filter(mapped,fn(v,i)=>v>=i) in record(total:sum(selected,fn(v,i)=>v+i),n:ints_len(selected),first:ints_get(selected,0,-1),other:sum(filter(mapped,fn(v)=>v<0),fn(v,i)=>v-i),found:find_index(mapped,fn(v)=>v>=0));
fn first(x:ints,y:ints,k:int)->int=find_index(x,fn(v)=>v== -116);
fn pair(x:ints,y:ints,k:int)->ints=let selected=filter(x,fn(v)=>v>= -116) in ints(ints_get(selected,0,-1),ints_get(selected,2,-2));
fn module_map(x:ints,y:ints,k:int)->ints=map(x,fn(v,i)=>v*k+i+ints_get(y,i,0));
fn module_filter(x:ints,y:ints,k:int)->ints=filter(module_map(x,y,k),fn(v,i)=>v>=i);
fn module_total(x:ints,y:ints,k:int)->int=sum(module_filter(x,y,k),fn(v,i)=>v+i);
fn module_count(x:ints,y:ints,k:int)->int=ints_len(module_filter(x,y,k));
fn module_first(x:ints,y:ints,k:int)->int=ints_get(module_filter(x,y,k),0,-1);
fn module_other(x:ints,y:ints,k:int)->int=sum(filter(module_map(x,y,k),fn(v)=>v<0),fn(v,i)=>v-i);
fn module_found(x:ints,y:ints,k:int)->int=find_index(module_map(x,y,k),fn(v)=>v>=0);
fn modular(x:ints,y:ints,k:int)=record(total:module_total(x,y,k),n:module_count(x,y,k),first:module_first(x,y,k),other:module_other(x,y,k),found:module_found(x,y,k));
`;
const program=compileNative(source);
let t=performance.now();const baseline=compileNativeModule(program,modules?{collectionComposition:false}:{collections:false}),baselineCompileMs=performance.now()-t;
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
    const value=name==="element"?fn(x,y,index[i%index.length],k):fn(x,y,k);
    checksum+=["branch","modular"].includes(name)?Object.values(value).reduce((a,b)=>a+b,0n):
      name==="pair"?value[0]+value[1]:value;
  }
  return checksum;
}
const median=xs=>xs.sort((a,b)=>a-b)[Math.floor(xs.length/2)];
function observed(values){
  let reads=0;
  const array=new Proxy(values,{get(t,k,r){if(typeof k==="string"&&/^[0-9]+$/.test(k))reads++;return Reflect.get(t,k,r);}});
  return {array,reads:()=>reads};
}
for(const name of modules?["modular"]:products?["branch","first","pair"]:["stream","length","element","recurrence"]){
  assert.equal(run(a[name],name,3),run(b[name],name,3));
  if(products)assert.deepEqual(a[name](x,y,3n),b[name](x,y,3n));
  const times=[[],[]],iterations=[repeats,["stream","branch","modular"].includes(name)?repeats:Math.max(repeats,10000)];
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
    ...(!products?{eliminatedIntermediateSlots:name==="recurrence"?2*count:3*count}:{
      sourceReads:[a,b].map(m=>{
        const source=observed(x),capture=observed(y);
        m[name](source.array,capture.array,3n);
        return {input:source.reads(),capture:capture.reads()};
      }),uniqueProducerStages:report.producerStages,sharedProducerStages:report.sharedProducerStages,
      finiteDemands:report.finiteDemands,absorbingState:report.absorbingState,callComposition:report.callComposition})});
}
console.log(JSON.stringify({elements:count,rounds,baselineCompileMs,optimizedCompileMs,samples,
 scope:(modules?"Generated JS: identical other optimizers and local collection plans, interprocedural collection composition disabled in the baseline. ":"Generated JS modules in one process, identical other optimizers. ")+"Inputs are allocated before timing. Medians per call, different batch sizes for constant-time cases to limit timing noise. Logical intermediate array slots refer to the baseline execution, not measured heap bytes. Compilation and module loading excluded from execution timings."},null,2));

// Reproducible comparison of the same GS source with and without the
// append optimization, and the same canonical graph with and without
// its disposable packed execution view.
import assert from "node:assert/strict";
import {performance} from "node:perf_hooks";
import {readFileSync} from "node:fs";
import {compileNative} from "../src/native-language.mjs";
import {emitNativeModule} from "../src/native-codegen.mjs";
import {nativeFunctions as graph} from "../src/generated/native-graph.mjs";
import {evaluateNativeGraph,prepareNativeExpressionGraph,shareNativeExpressionRoots} from "../src/native-expression-graph.mjs";
import {nativeResources} from "../src/native-resources.mjs";

const median=xs=>xs.sort((a,b)=>a-b)[Math.floor(xs.length/2)];
const time=(fn,rounds)=>{
  const start=performance.now();
  for(let i=0;i<rounds;i++)fn();
  return (performance.now()-start)/rounds;
};
function samples(before,after,aRounds,bRounds){
  before();after();
  const a=[],b=[];
  for(let i=0;i<5;i++){
    if(i%2){b.push(time(after,bRounds));a.push(time(before,aRounds));}
    else{a.push(time(before,aRounds));b.push(time(after,bRounds));}
  }
  return {beforeMs:median(a),afterMs:median(b)};
}
const program=compileNative(readFileSync(new URL("../src/selfhost/graph.gs",import.meta.url),"utf8"));
const baseline=(await import("data:text/javascript,"+encodeURIComponent(emitNativeModule(program,{optimize:false})))).nativeFunctions;
for(const n of [1000,5000,20000]){
  const degrees=Object.freeze(Array.from({length:n},(_,i)=>BigInt(i%5)));
  assert.deepEqual(graph.graph_offsets(degrees),baseline.graph_offsets(degrees));
  const m=samples(()=>baseline.graph_offsets(degrees),()=>graph.graph_offsets(degrees),n===20000?1:3,50);
  console.log(JSON.stringify({workload:"offsets",elements:n,...m,speedup:m.beforeMs/m.afterMs}));
}
for(const size of [32,128,512,2048]){
  const x={op:"var",type:"int",name:"x"};
  let root=x;
  for(let i=0;i<size;i++)root={op:"add",type:"int",args:[root,{op:"mul",type:"int",args:[x,{op:"literal",type:"int",value:String(i+1)}]}]};
  const roots=shareNativeExpressionRoots([root]),env=new Map([["x",3n]]);
  const start=performance.now(),plan=prepareNativeExpressionGraph(roots),buildMs=performance.now()-start;
  const reference=()=>evaluateNativeGraph(roots,env),packed=()=>plan.evaluate(env);
  assert.deepEqual(packed(),reference());
  const rounds=Math.max(32,Math.floor(100000/size));
  const m=nativeResources.withBudget(0,()=>samples(reference,packed,rounds,rounds));
  for(let i=0;i<128;i++)reference();
  const automaticMs=median(Array.from({length:5},()=>time(reference,rounds)));
  console.log(JSON.stringify({workload:"evaluation",size,...plan.stats,buildMs,...m,
    speedup:m.beforeMs/m.afterMs,automaticMs,automaticSpeedup:m.beforeMs/automaticMs,
    accountedPlanBytes:nativeResources.stats().kinds["expression-execution-plan"]?.estimatedBytes??0}));
}

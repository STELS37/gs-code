// Measure equivalent context access against the ordinary full graph export.
// A sparse projection is NOT a whole program replacement or a fresh proof.
import assert from "node:assert/strict";
import {performance} from "node:perf_hooks";
import {mkdtempSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import path from "node:path";
import {compileNative} from "../src/native-language.mjs";
import {nativeGraphSchema,exportNativeProgramGraph} from "../src/native-program-codec.mjs";
import {openNativeStore} from "../src/native-store.mjs";
import {unpackNativeExpressionGraph,nativeExpressionObjectHash} from "../src/native-expression-graph.mjs";
const count=Number(process.argv[2]??512),depth=Number(process.argv[3]??24),repeats=Number(process.argv[4]??5);
if(!Number.isSafeInteger(count)||count<4||!Number.isSafeInteger(depth)||depth<1||depth>96||
  !Number.isSafeInteger(repeats)||repeats<1)throw new Error("Expected positive count/depth/repetitions");
const dir=mkdtempSync(path.join(tmpdir(),"gs-context-benchmark-")),project=path.join(dir,"project");
const source=Array.from({length:count},(_,i)=>{
  let body="x+"+(10000+i*128);
  for(let j=1;j<depth;j++)body="("+body+"+"+(10000+i*128+j)+")";
  return "fn f"+i+"(x:int)->int ensures result>=x = "+body+";";
}).join("\n");
const program=compileNative(source,{schema:nativeGraphSchema}),i=Math.floor(count/2),name="f"+i;
let store;
const bytes=value=>Buffer.byteLength(JSON.stringify(value));
const median=values=>{const a=values.slice().sort((x,y)=>x-y),m=a.length>>1;return a.length%2?a[m]:(a[m-1]+a[m])/2;};
const samples={full:[],named:[],ordinal:[],objects:[],delta:[]};
try{
  store=openNativeStore(project,{indexCheckpoints:false});store.initialize(program);store.close();store=undefined;
  function run(mode){
    const startOpen=performance.now();store=openNativeStore(project,{indexCheckpoints:false});
    const openMs=performance.now()-startOpen;
    try{
      let result,knownObjects,begin;
      if(mode==="delta"){
        knownObjects=store.context({names:[name],transport:"objects"}).objects.map(([key])=>key);
      }
      begin=performance.now();
      if(mode==="full"){
        const head=store.head();result=exportNativeProgramGraph(head.program);
      }else result=store.context(mode==="ordinal"?{indices:[i]}:
        mode==="objects"?{names:[name],transport:"objects"}:mode==="delta"?{names:[name],knownObjects}:{names:[name]});
      const elapsedMs=performance.now()-begin;
      if(mode==="full")assert.equal(result.semanticHash,program.semanticHash);
      else{
        assert.equal(result.semanticHash,program.semanticHash);
        assert.equal(result.functions[0].body,nativeExpressionObjectHash(program.functions[i].body));
        if(result.graph)assert.deepEqual(unpackNativeExpressionGraph(result.graph).map(nativeExpressionObjectHash),result.rootHashes);
        if(mode==="delta")assert.equal(result.objects.length,0);
      }
      return {openMs,elapsedMs,responseBytes:bytes(result),requestBytes:mode==="delta"?bytes({names:[name],knownObjects}):undefined,
        objects:result.objects?.length??result.graph?.nodes.length??0,storageRead:result.storageRead};
    }finally{store.close();store=undefined;}
  }
  for(let n=0;n<repeats;n++){
    const modes=Object.keys(samples);if(n%2)modes.reverse();
    for(const mode of modes)samples[mode].push(run(mode));
  }
  console.log(JSON.stringify({functions:count,depth,repeats,semanticHash:program.semanticHash,
    sample:Object.fromEntries(Object.entries(samples).map(([k,v])=>[k,v[0]])),
    medians:Object.fromEntries(Object.entries(samples).map(([k,v])=>[k,{openMs:median(v.map(x=>x.openMs)),queryMs:median(v.map(x=>x.elapsedMs))}])),
    scope:"Same local native graph store and exact function identities; each query starts from a separately reopened store. Full mode materializes and exports every function, sparse modes only project the selected function. Store open includes ordinary catalog validation and is timed separately. JSON bytes are not model tokens; no model inference or proof work measured. Delta includes request size; prior context preparation excluded from its query timer."},null,2));
}finally{store?.close();rmSync(dir,{recursive:true,force:true});}

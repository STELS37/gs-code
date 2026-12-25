// Measure equivalent context access against the ordinary full graph export.
// A sparse projection is NOT a whole program replacement or a fresh proof.
import assert from "node:assert/strict";
import {performance} from "node:perf_hooks";
import {mkdtempSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import path from "node:path";
import {compileNative} from "../src/native-language.mjs";
import {nativeGraphSchema,exportNativeProgramGraph,createNativeObjectReader} from "../src/native-program-codec.mjs";
import {openNativeStore} from "../src/native-store.mjs";
import {unpackNativeExpressionGraph,nativeExpressionObjectHash,encodeNativeExpressionGraph} from "../src/native-expression-graph.mjs";
const count=Number(process.argv[2]??512),depth=Number(process.argv[3]??24),repeats=Number(process.argv[4]??5);
if(!Number.isSafeInteger(count)||count<4||!Number.isSafeInteger(depth)||depth<1||depth>96||
  !Number.isSafeInteger(repeats)||repeats<1)throw new Error("Expected positive count/depth/repetitions");
const source=Array.from({length:count},(_,i)=>{
  let body="x+"+(10000+i*128);
  for(let j=1;j<depth;j++)body="("+body+"+"+(10000+i*128+j)+")";
  return "fn f"+i+"(x:int)->int ensures result>=x = "+body+";";
}).join("\n");
const program=compileNative(source,{schema:nativeGraphSchema}),i=Math.floor(count/2),name="f"+i;
let store;
const bytes=value=>Buffer.byteLength(JSON.stringify(value));
const median=values=>{const a=values.slice().sort((x,y)=>x-y),m=a.length>>1;return a.length%2?a[m]:(a[m-1]+a[m])/2;};
if(process.argv.includes("--wire")){
  // Compare equal wire projections, with fresh hash-checking readers.
  // No persistent store, model inference or proof work is involved.
  const results=[];
  for(const kind of ["shared","partial","unique"]){
    let common="x";
    for(let j=1;j<=depth;j++)common="("+common+"+"+j+")";
    const p=kind==="unique"?program:compileNative(Array.from({length:count},(_,i)=>
      "fn f"+i+"(x:int)->int ensures result>=x = "+
      (kind==="shared"?common:"("+common+"+"+(10000+i)+")")+";").join("\n"),{schema:nativeGraphSchema});
    const exported=exportNativeProgramGraph(p),objects=new Map(exported.objects);
    const roots=[...new Set(p.functions.flatMap(f=>[...f.requires,...f.ensures,f.body]).map(nativeExpressionObjectHash))];
    const run=direct=>{
      const reader=createNativeObjectReader(h=>objects.get(h));
      const start=performance.now(),graph=direct?reader.expressionGraph(roots):
        encodeNativeExpressionGraph(roots.map(h=>reader.expression(h).value));
      return {graph,ms:performance.now()-start};
    };
    const reference=run(false).graph;
    assert.deepEqual(run(true).graph,reference);
    const old=[],next=[];
    for(let i=0;i<repeats;i++)for(const direct of i%2?[true,false]:[false,true]){
      const sample=run(direct);
      assert.deepEqual(sample.graph,reference);
      (direct?next:old).push(sample.ms);
    }
    results.push({kind,roots:roots.length,nodes:reference.nodes.length,bytes:bytes(reference),
      decodedMedianMs:median(old),directMedianMs:median(next),exactParity:true});
  }
  console.log(JSON.stringify({functions:count,depth,repeats,results,
    scope:"Equal canonical DAG bytes and node order; fresh object readers including hash validation; in-memory object map, no storage I/O or model inference."},null,2));
  process.exit(0);
}
if(process.argv.includes("--membership")){
  const {verifyNativeContextMembership}=await import("../src/native-context-membership.mjs");
  const {encodeNativeContextMembershipInput,createNativeContextMembershipRunner}=await import("../src/native-context-membership-machine.mjs");
  const {compileContextMembershipWasm}=await import("./build-native-context-membership.mjs");
  const directory=mkdtempSync(path.join(tmpdir(),"gs-context-membership-benchmark-")),project=path.join(directory,"project"),
    samples={full:[],sparse:[],witnessed:[],delta:[]};
  let last,reference;
  try{
    store=openNativeStore(project,{indexCheckpoints:false});store.initialize(program);store.close();store=undefined;
    for(let repeat=0;repeat<repeats;repeat++){
      const modes=Object.keys(samples);if(repeat%2)modes.reverse();
      for(const mode of modes){
        const opened=performance.now();store=openNativeStore(project,{indexCheckpoints:false});const openMs=performance.now()-opened;
        try{
          let cache,cachePreparationMs;
          const request={indices:[i],includeMembership:mode!=="sparse"};
          if(mode==="delta"){
            const before=performance.now(),previous=store.context({indices:[i],includeMembership:true}),
              checked=verifyNativeContextMembership(previous,{expectedRoot:program.semanticHash,minimumMode:"implementation"});
            cache=new Map([...checked.directoryObjects,...checked.content.objects]);request.knownObjects=[...cache.keys()];
            cachePreparationMs=performance.now()-before;
          }
          const started=performance.now(),cpu=process.cpuUsage();
          const result=mode==="full"?exportNativeProgramGraph(store.head().program):store.context(request);
          const queryMs=performance.now()-started,used=process.cpuUsage(cpu);
          assert.equal(result.semanticHash,program.semanticHash);
          if(mode==="full")reference=new Map(result.objects);
          else assert.equal(result.functions[0].body,nativeExpressionObjectHash(program.functions[i].body));
          let verifyMs,verified;
          if(mode==="witnessed"||mode==="delta"){
            const start=performance.now();
            verified=verifyNativeContextMembership(result,{expectedRoot:program.semanticHash,requiredIndices:[i],minimumMode:"implementation",loadKnownObject:cache?key=>cache.get(key):undefined});
            verifyMs=performance.now()-start;if(mode==="witnessed")last=result;
          }
          samples[mode].push({openMs,queryMs,queryCpuMs:(used.user+used.system)/1000,responseBytes:bytes(result),
            requestBytes:mode==="full"?0:bytes(request),roundTripBytes:bytes(result)+(mode==="full"?0:bytes(request)),cachePreparationMs,
            ...(verifyMs===undefined?{}:{verifyMs,proofBytes:bytes(result.membership),indexObjects:verified.checked.indexObjects,transmittedIndexObjects:result.membership.index.length,
              expressionObjects:verified.checked.expressionObjects}),storageRead:result.storageRead});
        }finally{store.close();store=undefined;}
      }
    }
    const verified=verifyNativeContextMembership(last,{expectedRoot:program.semanticHash,minimumMode:"implementation"});
    for(const fn of verified.functions)assert.deepEqual(fn.descriptor,reference.get(fn.functionHash));
    for(const [hash,obj] of verified.content.objects)assert.deepEqual(obj,reference.get(hash));
    const built=performance.now(),artifact=compileContextMembershipWasm(),buildMs=performance.now()-built,
      runner=createNativeContextMembershipRunner(artifact.bytes),input=encodeNativeContextMembershipInput(last,{expectedRoot:program.semanticHash,ordinal:i}),
      loops=100,measurements=[];
    assert.equal(runner.verify(input),true);
    for(let repeat=0;repeat<repeats;repeat++){
      const started=performance.now(),cpu=process.cpuUsage();
      for(let j=0;j<loops;j++)assert.equal(runner.verify(input),true);
      const used=process.cpuUsage(cpu);
      measurements.push({perCheckMs:(performance.now()-started)/loops,perCheckCpuMs:(used.user+used.system)/1000/loops});
    }
    const medians=Object.fromEntries(Object.entries(samples).map(([mode,values])=>[mode,
      Object.fromEntries(["openMs","queryMs","queryCpuMs","responseBytes","requestBytes","roundTripBytes",...(mode==="witnessed"||mode==="delta"?["verifyMs","proofBytes","indexObjects","transmittedIndexObjects","expressionObjects"]:[])].map(key=>[key,median(values.map(s=>s[key]))]))]));
    const {readFileSync}=await import("node:fs"),{createHash}=await import("node:crypto"),{execFileSync}=await import("node:child_process");
    const sourceHashes=Object.fromEntries(["src/native-context.mjs","src/native-context-membership.mjs","src/native-context-membership-machine.mjs",
      "src/native-program-codec.mjs","src/selfhost/context-membership.gs","src/selfhost/sha256.gs","scripts/benchmark-native-context.mjs"].map(file=>
      [file,createHash("sha256").update(readFileSync(new URL("../"+file,import.meta.url))).digest("hex")]));
    console.log(JSON.stringify({schema:"gs-code/native-context-membership-benchmark-v1",functions:count,depth,repeats,
      provenance:{gitHead:execFileSync("git",["rev-parse","HEAD"],{encoding:"utf8"}).trim(),node:process.version,platform:process.platform,arch:process.arch,sourceHashes},
      semanticHash:program.semanticHash,selectedOrdinal:i,samples,medians,
      overhead:{additionalResponseBytes:medians.witnessed.responseBytes-medians.sparse.responseBytes,
        additionalResponsePercent:100*(medians.witnessed.responseBytes/medians.sparse.responseBytes-1)},
      reuse:{responseSavedBytes:medians.witnessed.responseBytes-medians.delta.responseBytes,
        totalWireSavedBytes:medians.witnessed.roundTripBytes-medians.delta.roundTripBytes,
        totalWireSavedPercent:100*(1-medians.delta.roundTripBytes/medians.witnessed.roundTripBytes),
        note:"Actual known-object hash request included; prior authenticated cache preparation is separate and reported in delta samples. Cached bytes are rehashed, not trusted."},
      wholeGraphReference:{bytes:medians.full.responseBytes,ratioToWitnessed:medians.full.responseBytes/medians.witnessed.responseBytes,
        note:"Sparse context already existed. This ratio is not an improvement newly caused by membership authentication."},
      gsKernel:{wasmBytes:artifact.bytes.length,buildMs,inputBytes:input.length,loopsPerSample:loops,
        perCheckMs:median(measurements.map(m=>m.perCheckMs)),perCheckCpuMs:median(measurements.map(m=>m.perCheckCpuMs)),
        scope:"Single function descriptor membership only; the hosted verifier additionally checks selected expression content. Compilation excluded from check timings."},
      exactCanonicalParity:true,scope:"Alternated separately reopened same native store; opening timed separately. New feature is portable authentication at existing sparse granularity, not discovery of sparse context. JSON bytes are not tokens. No model inference, GPU, energy or whole-program behavioral proof measured."},null,2));
  }finally{store?.close();rmSync(directory,{recursive:true,force:true});}
  process.exit(0);
}
const dir=mkdtempSync(path.join(tmpdir(),"gs-context-benchmark-")),project=path.join(dir,"project");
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

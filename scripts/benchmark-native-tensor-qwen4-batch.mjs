// Compare independent full-model requests with one layer-major batch.
// All persistent weights are original GGUF bytes, and both schedules
// use the same bounded compact cache and native resource pool.
import assert from "node:assert/strict";
import {performance} from "node:perf_hooks";
import {nativeResources} from "../src/native-resources.mjs";
import {openNativeGGUFQwen4} from "../src/native-tensor-qwen4.mjs";
import {greedyNativeLanguageToken} from "../src/native-language-model.mjs";
const [path,backend="auto",capacityText=String(256*1024*1024),modeFlag]=process.argv.slice(2),capacityBytes=Number(capacityText);
if(!path||!Number.isSafeInteger(capacityBytes)||capacityBytes<0||modeFlag!==undefined&&!["--dispatch","--prefix","--shared-prefix","--state-graph","--transition-graph"].includes(modeFlag))throw Error("Usage: <qwen4.gguf> [backend] [capacityBytes] [--dispatch|--prefix|--shared-prefix|--state-graph|--transition-graph]");
nativeResources.setBudget(nativeResources.budget()+capacityBytes);
// Official pinned Qwen4 tokenizer IDs for two unrelated English prompts:
// "The capital of France is" and "Two plus two equals".
const prompts=[[760,6511,314,9338,369],[11280,5346,1330,16327]];
const bits=a=>Buffer.from(a.buffer,a.byteOffset,a.byteLength);
const routing=r=>r.metrics.perLayer.map(l=>({ids:[...l.routing.ids],weights:[...l.routing.weights]}));
const sum=(xs,key)=>xs.reduce((n,x)=>n+x[key],0);
if(modeFlag==="--transition-graph"){
  const model=openNativeGGUFQwen4(path,{capacityBytes,executionKnowledge:false}),prefix=prompts[0],opts={backend,logits:"all",reuseTransitions:true};
  function measure(fn){
    const before=model.describe().cache.readBytes,cpu=process.cpuUsage(),started=performance.now(),result=fn(),
      wallMs=performance.now()-started,c=process.cpuUsage(cpu);
    return {result,wallMs,cpuMs:(c.user+c.system)/1000,sourceReadBytes:model.describe().cache.readBytes-before};
  }
  try{
    const a=model.languageSession(),b=model.languageSession(),c=model.languageSession(),vocab=model.describe().wide.vocabSize,
      seed=measure(()=>model.stepBatch([{session:a,tokens:prefix}],opts)),
      cold=measure(()=>model.stepBatch([{session:b,tokens:prefix}],{...opts,reuseTransitions:false})),
      hit=measure(()=>model.stepBatch([{session:c,tokens:prefix}],opts));
    assert.equal(hit.result.metrics.transitionReuse.hits,1);
    assert.equal(hit.result.metrics.transitionReuse.evaluatedRows,0);
    assert.equal(hit.sourceReadBytes,0);
    for(const x of [cold,hit]){
      assert.ok(bits(x.result.results[0].data).equals(bits(seed.result.results[0].data)));
      assert.deepEqual(routing(x.result.results[0]),routing(seed.result.results[0]));
    }
    const union=model.describeLanguageSessions([a,b,c]),retained=a.fork(),
      next=greedyNativeLanguageToken(seed.result.results[0].data.subarray((prefix.length-1)*vocab)),
      continuation=measure(()=>model.stepBatch([{session:a,tokens:[next]}],opts)),
      mixed=measure(()=>model.stepBatch([{session:b,tokens:[next]},{session:c,tokens:[13]}],opts)),
      replay=model.languageSession();
    assert.equal(mixed.result.metrics.transitionReuse.hits,1);
    assert.equal(mixed.result.metrics.transitionReuse.evaluatedRows,1);
    assert.ok(bits(mixed.result.results[0].data).equals(bits(continuation.result.results[0].data)));
    const other=measure(()=>model.stepBatch([{session:replay,tokens:prefix}],opts));
    assert.equal(other.result.metrics.transitionReuse.hits,1);assert.equal(other.sourceReadBytes,0);
    assert.ok(bits(other.result.results[0].data).equals(bits(seed.result.results[0].data)));
    assert.deepEqual(routing(other.result.results[0]),routing(seed.result.results[0]));
    const last=measure(()=>model.stepBatch([{session:replay,tokens:[13]}],{...opts,logits:"last"}));
    assert.equal(last.result.metrics.transitionReuse.hits,1);assert.equal(last.sourceReadBytes,0);
    assert.ok(bits(last.result.results[0].data).equals(bits(mixed.result.results[1].data)));
    assert.equal(model.describeLanguageSessions([retained]).physicalStateBytes,union.physicalStateBytes);
    const report=r=>({wallMs:r.wallMs,cpuMs:r.cpuMs,sourceReadBytes:r.sourceReadBytes,
      ...r.result.metrics.transitionReuse}),
      stats=model.describeStateGraph().transitions;
    console.log(JSON.stringify({schema:"gs-code/native-qwen4-transition-graph-benchmark-v1",backend,capacityBytes,
      layerCount:model.describe().layerCount,prefix,next,checkedLogits:(3*prefix.length+2)*vocab,
      seed:report(seed),independent:report(cold),replay:report(hit),
      continuation:report(continuation),mixed:report(mixed),repeated:report(other),last:report(last),
      sharedStateBytes:union.physicalStateBytes,uniqueStateNodes:union.uniqueStateNodes,
      transitionReceipts:stats,scope:"One loaded model, exact source node and execution scope; sequential actual comparisons. Receipt retention excludes state payload; weak endpoint lifetime and pool pressure may cause a miss."},null,2));
  }finally{await model.close();}
}else if(modeFlag==="--state-graph"){
  const model=openNativeGGUFQwen4(path,{capacityBytes,executionKnowledge:false}),prefix=prompts[0],opts={backend,logits:"all"};
  function measure(fn){
    const before=model.describe().cache.readBytes,cpu=process.cpuUsage(),started=performance.now(),result=fn(),
      wallMs=performance.now()-started,c=process.cpuUsage(cpu);
    return {result,wallMs,cpuMs:(c.user+c.system)/1000,sourceReadBytes:model.describe().cache.readBytes-before};
  }
  try{
    const a=model.languageSession(),b=model.languageSession(),empty=model.describeLanguageSessions([a,b]),
      one=measure(()=>a.step(prefix,opts)),graphBefore=model.describeStateGraph(),
      first=measure(()=>b.step(prefix.slice(0,2),opts)),second=measure(()=>b.step(prefix.slice(2),opts)),
      vocab=model.describe().wide.vocabSize,after=model.describeStateGraph(),union=model.describeLanguageSessions([a,b]),
      single=model.describeLanguageSessions([a]);
    assert.ok(bits(one.result.data.subarray(0,2*vocab)).equals(bits(first.result.data)));
    assert.ok(bits(one.result.data.subarray(2*vocab)).equals(bits(second.result.data)));
    assert.equal(union.uniqueStateNodes,1);assert.equal(union.physicalLayerHandles,model.describe().layerCount);
    assert.equal(union.physicalStateBytes,single.physicalStateBytes);
    const started=performance.now(),cursors=Array.from({length:128},()=>a.fork()),cursorCreationMs=performance.now()-started,
      aliases=model.describeLanguageSessions([a,b,...cursors]);
    assert.equal(aliases.uniqueStateNodes,1);assert.equal(aliases.physicalLayerHandles,single.physicalLayerHandles);
    assert.equal(aliases.physicalStateBytes,single.physicalStateBytes);
    const next=greedyNativeLanguageToken(one.result.data.subarray(one.result.data.length-vocab)),
      wave=measure(()=>model.stepBatch([a,b].map(session=>({session,tokens:[next]})),{backend})),
      reference=measure(()=>cursors[0].step([next],{backend}));
    assert.equal(wave.result.metrics.prefixSharing.logicalRows,2);
    assert.equal(wave.result.metrics.prefixSharing.evaluatedRows,1);
    for(const r of wave.result.results)assert.ok(bits(r.data).equals(bits(reference.result.data)));
    assert.equal(model.describeLanguageSessions([a,b,cursors[0]]).uniqueStateNodes,1);
    const report=({wallMs,cpuMs,sourceReadBytes})=>({wallMs,cpuMs,sourceReadBytes}),
      summary=s=>({sessions:s.sessions,uniqueStateNodes:s.uniqueStateNodes,logicalLayerHandles:s.logicalLayerHandles,
        physicalLayerHandles:s.physicalLayerHandles,physicalStateBytes:s.physicalStateBytes});
    console.log(JSON.stringify({schema:"gs-code/native-qwen4-state-graph-benchmark-v1",backend,capacityBytes,prefix,next,
      layerCount:model.describe().layerCount,checkedLogits:(prefix.length+2)*vocab,
      empty:summary(empty),independentRequests:{whole:report(one),first:report(first),second:report(second),
        unifiedMaterializations:after.unifiedMaterializations-graphBefore.unifiedMaterializations,
        stateComparisonNs:after.comparisonNs-graphBefore.comparisonNs,historyTokenBytes:after.historyTokenBytes},
      union:summary(union),separatelyCountedStateBytes:single.physicalStateBytes*2,
      cursors:{...summary(aliases),newCursors:cursors.length,creationMs:cursorCreationMs},
      continuation:{shared:report(wave),reference:report(reference),sharing:wave.result.metrics.prefixSharing},
      stateGraph:model.describeStateGraph(),
      scope:"Independent whole and partitioned execution, exact visible state interning after evaluation, then a later shared wave. Physical state counts exclude temporary duplicate candidates, model weights, JS metadata and RSS."},null,2));
  }finally{await model.close();}
}else if(modeFlag==="--shared-prefix"){
  const prefix=prompts[0],requests=[prefix,[...prefix,11751],[...prefix,13],[...prefix,11751]],
    modes=["independent-rows","causal-forest"],runs=[],reference=[];let checkedLogits=0,checkedExpertChoices=0;
  for(let pair=0;pair<2;pair++)for(const mode of pair?modes.slice().reverse():modes){
    const model=openNativeGGUFQwen4(path,{capacityBytes,executionKnowledge:false});
    try{
      const geometry=model.describe(),sessions=requests.map(()=>model.languageSession()),
        cpu=process.cpuUsage(),started=performance.now(),
        result=model.stepBatch(sessions.map((session,i)=>({session,tokens:requests[i]})),
          {backend,logits:"all",sharePrefixes:mode==="causal-forest"}),
        wallMs=performance.now()-started,used=process.cpuUsage(cpu),
        state=model.describeLanguageSessions(sessions),outputs=result.results.map(r=>({data:r.data,routing:routing(r)}));
      if(!reference.length)reference.push(...outputs);
      else for(const [i,r] of outputs.entries()){
        assert.ok(bits(r.data).equals(bits(reference[i].data)),"FP32 output mismatch");
        assert.deepEqual(r.routing,reference[i].routing,"MoE routing mismatch");
        checkedLogits+=r.data.length;checkedExpertChoices+=r.routing.reduce((n,l)=>n+l.ids.length,0);
      }
      const m=result.metrics,logicalRows=requests.reduce((n,x)=>n+x.length,0),
        evaluatedRows=m.evaluatedTokens??logicalRows,selectedExpertEvaluations=sum(m.layers.map(l=>l.moe),"selectedExpertEvaluations");
      if(mode==="causal-forest"){
        assert.equal(evaluatedRows,prefix.length+2);
        assert.equal(m.prefixSharing.eliminatedLayerRows,(logicalRows-evaluatedRows)*geometry.layerCount);
        assert.equal(m.prefixSharing.evaluatedOutputRows,evaluatedRows);
        assert.equal(model.describeLanguageSessions([sessions[1],sessions[3]]).physicalStateBytes,
          model.describeLanguageSessions([sessions[1]]).physicalStateBytes);
      }
      runs.push({pair,mode,layerCount:geometry.layerCount,wallMs,cpuMs:(used.user+used.system)/1000,logicalRows,evaluatedRows,
        selectedExpertEvaluations,sourceReadBytes:m.placement.readBytes,stateBytes:state.physicalStateBytes,
        evaluatedOutputRows:m.prefixSharing?.evaluatedOutputRows??logicalRows,sharing:m.prefixSharing??null,
        greedy:result.results.map(r=>greedyNativeLanguageToken(r.data.subarray(r.data.length-geometry.wide.vocabSize)))});
    }finally{await model.close();}
  }
  const summarize=mode=>{
    const s=runs.filter(r=>r.mode===mode),avg=key=>sum(s,key)/s.length;
    return {meanWallMs:avg("wallMs"),meanCpuMs:avg("cpuMs"),meanSourceReadBytes:avg("sourceReadBytes"),
      logicalRows:s[0].logicalRows,evaluatedRows:s[0].evaluatedRows,selectedExpertEvaluations:s[0].selectedExpertEvaluations,
      stateBytes:s[0].stateBytes,evaluatedOutputRows:s[0].evaluatedOutputRows};
  };
  console.log(JSON.stringify({schema:"gs-code/native-qwen4-causal-forest-benchmark-v1",backend,capacityBytes,requests,
    checkedLogits,checkedExpertChoices,baseline:summarize(modes[0]),shared:summarize(modes[1]),runs,
    scope:"Two pairs of actual Qwen4 layer-major waves with alternating execution order and cold GS matrix cache; OS cache and host load are uncontrolled. All demanded FP32 outputs and expert routes compared."},null,2));
}else if(modeFlag==="--prefix"){
  const {createNativeLanguageCheckpointCache}=await import("../src/native-language-checkpoint.mjs");
  const model=openNativeGGUFQwen4(path,{capacityBytes,executionKnowledge:false}),geometry=model.describe(),
    prefix=prompts[0],opts={backend},vocabSize=geometry.wide.vocabSize,
    cache=createNativeLanguageCheckpointCache({config:{vocabSize},layerCount:geometry.layerCount,
      describeSessions:model.describeLanguageSessions,scope:()=>backend,capacityBytes:model.describePrefixCache().capacityBytes});
  function measure(fn){
    const before=model.describe().cache.readBytes,cpu=process.cpuUsage(),started=performance.now(),result=fn(),
      elapsedMs=performance.now()-started,used=process.cpuUsage(cpu);
    return {result,elapsedMs,cpuMs:(used.user+used.system)/1000,readBytes:model.describe().cache.readBytes-before};
  }
  try{
    const seed=model.languageSession(),cold=measure(()=>seed.step(prefix,opts));
    assert.ok(cache.retain(prefix,seed,cold.result,opts,{computeNs:cold.elapsedMs*1e6}));
    const fork=seed.fork(),shared=model.describeLanguageSessions([seed,fork]);
    assert.equal(shared.physicalStateBytes,model.describeLanguageSessions([seed]).physicalStateBytes);
    const restored=model.languageSession(),hit=measure(()=>cache.restore(restored,Uint32Array.from(prefix),opts));
    assert.equal(hit.result.exactHit,true);assert.equal(hit.readBytes,0);
    assert.ok(bits(hit.result.result.data).equals(bits(cold.result.data)));
    const next=greedyNativeLanguageToken(cold.result.data),continued=[...prefix,next],
      full=model.languageSession(),fullRun=measure(()=>full.step(continued,opts)),
      resume=model.languageSession(),reuse=measure(()=>{
        const match=cache.restore(resume,Uint32Array.from(continued),opts);
        assert.equal(match.reusedTokens,prefix.length);return resume.step([next],opts);
      });
    assert.ok(bits(fullRun.result.data).equals(bits(reuse.result.data)));
    assert.deepEqual(routing(fullRun.result).map(l=>({ids:l.ids.slice(-geometry.moe.config.activeExperts),weights:l.weights.slice(-geometry.moe.config.activeExperts)})),
      routing(reuse.result));
    const report=r=>({wallMs:r.elapsedMs,cpuMs:r.cpuMs,sourceReadBytes:r.readBytes});
    console.log(JSON.stringify({schema:"gs-code/native-qwen4-prefix-benchmark-v1",backend,capacityBytes,prefix,continued,layerCount:geometry.layerCount,
      checkedLogits:2*vocabSize,generatedTokens:[next,greedyNativeLanguageToken(reuse.result.data)],exact:true,
      sharedStateBytes:shared.physicalStateBytes,checkpoint:cache.describe(),cold:report(cold),exactHit:report(hit),
      fullContinuation:{...report(fullRun),evaluatedTokens:continued.length},
      reusedContinuation:{...report(reuse),evaluatedTokens:1},
      scope:"Same model and cache capacity; exact endpoint restoration and one-token continuation with raw FP32 parity. Sequential measurements include shared-host/cache variation."},null,2));
  }finally{cache.close();await model.close();}
}else if(modeFlag==="--dispatch"){
  const {mkdtempSync,rmSync}=await import("node:fs"),{tmpdir}=await import("node:os"),{join}=await import("node:path"),
    {fileURLToPath}=await import("node:url"),{Client}=await import("../src/zero-dep-mcp-client.mjs"),
    {StdioClientTransport}=await import("./stdio-fixture.mjs"),{openSharedGGUFLanguage}=await import("../src/native-language-model-mcp.mjs");
  const dir=mkdtempSync(join(tmpdir(),"gs-batch-")),runs=[],options={backend,maxNewTokens:3,stopTokens:[]};
  let reference;
  try{
    for(const mode of ["sequential","shared-mcp"]){
      const model=openNativeGGUFQwen4(path,{capacityBytes}),clients=[];let endpoint;
      try{
        if(mode==="shared-mcp"){
          endpoint=await openSharedGGUFLanguage(model,{socket:join(dir,"model.sock"),dispatchOptions:{maxBatchRequests:2,maxWaitMs:50}});
          for(let i=0;i<prompts.length;i++){
            const c=new Client({name:"gs-batch-benchmark-"+i,version:"1"});
            await c.connect(new StdioClientTransport({command:process.execPath,args:[
              fileURLToPath(new URL("../src/mcp-stdio.mjs",import.meta.url)),"--connect",endpoint.address]}));clients.push(c);
          }
        }
        const started=performance.now(),cpu=process.cpuUsage(),
          results=mode==="sequential"?prompts.map(p=>model.generate(p,options)):
            await Promise.all(clients.map(async(c,i)=>{
              const r=await c.callTool({name:"gs_language_generate",arguments:{promptTokens:prompts[i],...options}});
              assert.notEqual(r.isError,true,JSON.stringify(r));return r.structuredContent;
            })),
          wallMs=performance.now()-started,used=process.cpuUsage(cpu),cache=model.describe().cache,
          generated=results.map(r=>r.generatedTokens);
        if(reference)assert.deepEqual(generated,reference);else reference=generated;
        runs.push({mode,generated,wallMs,cpuMs:(used.user+used.system)/1000,readBytes:cache.readBytes,peakCompactBytes:cache.peakResidentBytes,
          dispatch:endpoint?.describe()??null,generation:results.map(r=>({reason:r.reason,metrics:r.metrics.dispatch??null}))});
      }finally{await Promise.allSettled(clients.map(c=>c.close()));await endpoint?.close();await model.close();}
    }
    console.log(JSON.stringify({scope:"Two independent MCP connections, concurrent real generation, compared with sequential generation; identical selected tokens",backend,capacityBytes,prompts,runs},null,2));
  }finally{rmSync(dir,{recursive:true,force:true});}
}else{
const reference=[],runs=[];let checkedLogits=0;
for(const mode of ["sequential","layer-major"]){
  const model=openNativeGGUFQwen4(path,{capacityBytes});
  try{
    const sessions=prompts.map(()=>model.languageSession()),steps=[],generated=prompts.map(()=>[]);
    let inputs=prompts;
    for(let wave=0;wave<3;wave++){
      const before=model.describe().cache,started=performance.now(),cpu=process.cpuUsage();
      let results,layers,tiles;
      if(mode==="sequential"){
        results=sessions.map((session,i)=>session.step(inputs[i],{backend}));
        layers=results.flatMap(r=>r.metrics.perLayer.map(l=>l.metrics));
        tiles=results.reduce((n,r)=>n+r.metrics.head.classifier.tiles,0);
      }else{
        const r=model.stepBatch(sessions.map((session,i)=>({session,tokens:inputs[i]})),{backend});
        results=r.results;layers=r.metrics.layers;tiles=r.metrics.head.classifier.tiles;
      }
      const wallMs=performance.now()-started,used=process.cpuUsage(cpu),after=model.describe().cache;
      const outputs=results.map((r,i)=>{
        if(mode==="sequential")reference.push({data:r.data,routing:routing(r)});
        else{
          const expected=reference[wave*sessions.length+i];
          assert.ok(bits(r.data).equals(bits(expected.data)),"FP32 output mismatch");
          assert.deepEqual(routing(r),expected.routing,"routing mismatch");
          checkedLogits+=r.data.length;
        }
        const token=greedyNativeLanguageToken(r.data);generated[i].push(token);return token;
      });
      steps.push({wave,requests:sessions.length,inputTokens:inputs.reduce((n,x)=>n+x.length,0),wallMs,cpuMs:(used.user+used.system)/1000,
        readBytes:after.readBytes-before.readBytes,cacheHits:after.hits-before.hits,
        classifierTiles:tiles,expertCalls:sum(layers.map(l=>l.moe),"expertCalls"),
        distinctExpertLoads:sum(layers.map(l=>l.moe),"distinctExperts"),tokens:outputs});
      inputs=outputs.map(id=>[id]);
    }
    runs.push({mode,generated,steps,decodeTokensPerSecond:4000/sum(steps.slice(1),"wallMs"),totalReadBytes:sum(steps,"readBytes"),
      peakCompactBytes:model.describe().cache.peakResidentBytes,resourceStats:nativeResources.stats()});
  }finally{await model.close();}
}
console.log(JSON.stringify({scope:"Two independent real prompts, three waves; exact FP32 logits and MoE routing; cold matrix cache for each schedule, not OS file cache",backend,capacityBytes,prompts,checkedLogits,exact:true,runs},null,2));
}

// Reproducible full-model and selected-attention qualification without weight conversion.
import assert from "node:assert/strict";
import {performance} from "node:perf_hooks";
import {createHash} from "node:crypto";
import {nativeResources,createNativeResourcePool} from "../src/native-resources.mjs";
import {createRequire} from "node:module";
import {fileURLToPath} from "node:url";
import {tensorCpuArtifact,tensorBackendCapabilities,withNativeTensorThreadBudget} from "../src/native-tensor-backend.mjs";
import {exportNativeTensorWeights,packedNativeTensorMatmul} from "../src/native-tensor-packed.mjs";
import {greedyNativeLanguageToken} from "../src/native-language-model.mjs";
import {openNativeGGUFQwen4} from "../src/native-tensor-qwen4.mjs";
import {openNativeGGUF,createNativeGGUFMatrixCache} from "../src/native-tensor-gguf.mjs";
import {compileNativeTensorQSA,createNativeTensorQSASession} from "../src/native-tensor-qsa.mjs";
import {createNativeWorkCoordinator} from "../src/native-work.mjs";
const [path,backend="auto",...flags]=process.argv.slice(2);
const numberFlag=(key,fallback)=>{const flag=flags.find(f=>f.startsWith(key+"="));return flag?Number(flag.slice(key.length+1)):fallback;};
const pipelineObjective=flags.find(f=>f.startsWith("--pipeline-objective="))?.split("=")[1]??"latency";
const learnPrompt=JSON.parse(flags.find(f=>f.startsWith("--prompt-tokens="))?.slice(16)??"[760,6511,314,9338,369]");
if(!Array.isArray(learnPrompt)||!learnPrompt.length||learnPrompt.some(n=>!Number.isSafeInteger(n)||n<0))throw Error("invalid learning prompt tokens");
const capacityBytes=numberFlag("--capacity-bytes",256*1024*1024),prefetchBytes=numberFlag("--prefetch-bytes",32*1024*1024),
  prefetchRounds=numberFlag("--prefetch-rounds",3),prefixLayers=numberFlag("--prefix-layers",0);
if(!path||![capacityBytes,prefetchBytes,prefetchRounds,prefixLayers].every(n=>Number.isSafeInteger(n)&&n>=0)||prefetchRounds<1||!["latency","cpu-time"].includes(pipelineObjective)||
  flags.some(f=>!["--verify-qsa","--qsa-only","--compare-cache","--compare-kernels","--compare-residency","--compare-prefetch","--learn-pipeline","--compare-admission","--prefix-only"].includes(f)&&
    !["--capacity-bytes=","--prefetch-bytes=","--prefetch-rounds=","--prefix-layers=","--pipeline-objective=","--prompt-tokens="].some(k=>f.startsWith(k))))
  throw Error("Usage: <qwen4.gguf> [backend] [--compare-admission|--learn-pipeline|--compare-prefetch|--verify-qsa|--qsa-only|--compare-cache|--compare-kernels|--compare-residency] [--capacity-bytes=N] [--prefetch-bytes=N] [--prefetch-rounds=N] [--prefix-layers=N] [--pipeline-objective=latency|cpu-time]");
const arenaAllowance=nativeResources.budget();
const setCapacity=bytes=>nativeResources.setBudget(bytes+arenaAllowance);
setCapacity(capacityBytes);
const exact=(a,b,label)=>{
  assert.equal(a.length,b.length,label);
  for(let i=0;i<a.length;i++)if(!Object.is(a[i],b[i]))throw Error(label+" mismatch at "+i);
};
const synthetic=(rows,width)=>Float32Array.from({length:rows*width},(_,i)=>Math.fround(Math.sin(i%width*.03+Math.floor(i/width)*.11)*.3));
if(flags.includes("--compare-admission")){
  const coordination={maxConcurrent:4,maxConcurrentIO:4},work=createNativeWorkCoordinator(undefined,coordination),
    prompt=[760,6511,314,9338,369],models=new Map(),modes=["uncoordinated","idle","contended"],
    median=xs=>xs.slice().sort((a,b)=>a-b)[Math.floor(xs.length/2)],samples=Object.fromEntries(modes.map(m=>[m,[]]));
  let reference,routing,checkedValues=0;
  try{
    for(const mode of modes){
      const resources=createNativeResourcePool({maxBytes:capacityBytes+prefetchBytes});
      models.set(mode,{resources,model:openNativeGGUFQwen4(path,{capacityBytes,resources,
        coordination:mode==="uncoordinated"?false:coordination})});
    }
    async function run(mode){
      const {resources,model}=models.get(mode);model.clear();
      const session=prefixLayers?model.recurrentPrefixSession({layerCount:prefixLayers}):model.languageSession();
      const evaluate=async()=>{
        const start=performance.now(),cpu=process.cpuUsage(),
          r=await session.stepAsync(prompt,{backend,prefetchBytes,prefetchDepth:2,prefetchRequests:64}),
          wallMs=performance.now()-start,usage=process.cpuUsage(cpu),p=r.metrics.prefetch;
        const bits=Buffer.from(r.data.buffer,r.data.byteOffset,r.data.byteLength);
        if(reference){
          assert.ok(reference.equals(bits),"admission changed raw FP32 output");
          assert.deepEqual(r.metrics.perLayer.map(l=>l.routing),routing);
        }else{reference=Buffer.from(bits);routing=r.metrics.perLayer.map(l=>l.routing);}
        checkedValues+=r.data.length;
        assert.equal(resources.stats().pinnedBytes,0);
        const state=model.describe();
        assert.equal(state.pipelineFeedback.coordination.activePermits,0);
        assert.equal(state.pipelineFeedback.coordination.activeIOPermits,0);
        return {wallMs,cpuMs:(usage.user+usage.system)/1000,
          compute:r.metrics.computeAdmission,prefetch:p,readBytes:r.metrics.placement.readBytes,
          peakActiveReads:state.cache.prefetch?.peakActiveReads??0};
      };
      if(mode!=="contended")return evaluate();
      // Held permits represent competing cooperative work, not synthetic
      // CPU or disk utilization. Measure routing and bit parity under
      // a known capacity change, not a claimed speedup against real load.
      const held=await work.computeGroup(3,async cpu=>{
        assert.equal(cpu,3,"benchmark requires three free competing CPU slots");
        const io=await work.tryIOGroup(4,async count=>{
          assert.equal(count,4,"benchmark requires four free competing I/O slots");
          return evaluate();
        },{kind:"benchmark-contention"});
        assert.equal(io.ran,true);return io.value;
      },{kind:"benchmark-contention"});
      return held.value;
    }
    for(const mode of modes)await run(mode);
    for(let i=0;i<prefetchRounds;i++)for(let j=0;j<modes.length;j++){
      const mode=modes[(i+j)%modes.length];samples[mode].push(await run(mode));
    }
    const summary=Object.fromEntries(modes.map(mode=>{
      const rows=samples[mode];
      return [mode,{wallMedianMs:median(rows.map(r=>r.wallMs)),cpuMedianMs:median(rows.map(r=>r.cpuMs)),
        admissionMedianMs:median(rows.map(r=>r.compute.admissionMs)),ioAdmissionMedianMs:median(rows.map(r=>r.prefetch.admissionMs)),
        readBytesMedian:median(rows.map(r=>r.readBytes)),threads:[...new Set(rows.map(r=>r.compute.threads))],
        consumedBytes:rows.reduce((n,r)=>n+r.prefetch.consumedBytes,0),
        deferredReads:rows.reduce((n,r)=>n+r.prefetch.deferredReads,0),peakActiveReads:Math.max(...rows.map(r=>r.peakActiveReads))}];
    }));
    console.log(JSON.stringify({scope:"Original model weights, independent contexts, retention cleared; competing permits held without artificial load. OS page cache not flushed. Raw FP32 and expert routing parity checked.",
      backend,layerCount:prefixLayers||models.get("idle").model.describe().layerCount,capacityBytes,prefetchBytes,
      rounds:prefetchRounds,checkedValues,referenceHash:createHash("sha256").update(reference).digest("hex"),summary,samples},null,2));
  }finally{await Promise.allSettled([...models.values()].map(({model})=>model.close()));}
}else if(flags.includes("--learn-pipeline")){
  // Fixed source, shape and independent causal context. Cache residency is
  // cleared before each request; OS page cache and hardware are not reset.
  const resources=createNativeResourcePool({maxBytes:capacityBytes+prefetchBytes}),
    model=openNativeGGUFQwen4(path,{capacityBytes,resources}),prompt=learnPrompt,
    policy={maxBytes:prefetchBytes,maxDepth:2,maxThreads:4,maxRequests:64,objective:pipelineObjective},
    samples=[],byRoute=new Map(),bits=a=>Buffer.from(a.buffer,a.byteOffset,a.byteLength);
  let reference,referenceRouting,referenceHash,checkedValues=0;
  const median=a=>a.slice().sort((x,y)=>x-y)[Math.floor(a.length/2)];
  try{
    const open=()=>prefixLayers?model.recurrentPrefixSession({layerCount:prefixLayers}):model.languageSession();
    reference=open().step(prompt,{backend});referenceRouting=reference.metrics.perLayer.map(l=>l.routing);
    referenceHash=createHash("sha256").update(bits(reference.data)).digest("hex");
    // Drive the actual live selector with successful requests, not
    // artificial timing observations. Stop after a decision and one
    // steady request. Bound experiment length independently of training.
    let steady=false;
    for(let i=0;i<48&&!steady;i++){
      model.clear();
      const r=await open().stepAsync(prompt,{backend,pipeline:policy}),p=r.metrics.pipeline;
      assert.ok(bits(reference.data).equals(bits(r.data)),"learned route changed output bits");
      assert.deepEqual(referenceRouting,r.metrics.perLayer.map(l=>l.routing));
      checkedValues+=r.data.length;
      assert.equal(resources.stats().pinnedBytes,0);
      const row={phase:p.phase,route:p.configuration,wallMs:p.wallNs/1e6,cpuMs:p.cpuNs/1e6,
        consumedBytes:r.metrics.prefetch?.consumedBytes??0,peakLookahead:r.metrics.prefetch?.peakLookahead??0,
        ...(p.guidance?{guidance:p.guidance}:{}),...(p.discarded?{discarded:p.discarded}:{}),...(p.decision?{decision:p.decision}:{})};
      samples.push(row);
      const k=JSON.stringify(p.configuration),a=byRoute.get(k)??[];a.push(row);byRoute.set(k,a);
      steady=p.phase==="steady";
    }
    const feedback=model.describe().pipelineFeedback,summary=[...byRoute].map(([route,rows])=>{
      const measured=rows.filter(r=>r.phase==="measure");
      return {route:JSON.parse(route),measurements:measured.length,
        ...(measured.length?{medianMs:median(measured.map(r=>r.wallMs)),cpuMedianMs:median(measured.map(r=>r.cpuMs))}:{}),
        usefulPrefetchBytes:Math.max(...rows.map(r=>r.consumedBytes)),lookahead:Math.max(...rows.map(r=>r.peakLookahead))};
    });
    const selected=steady?samples.at(-1).route:null,
      nominated=feedback.cases.find(c=>c.decision?.nominated)?.decision.nominated,
      candidate=nominated?summary.find(s=>JSON.stringify([s.route.prefetchBytes,s.route.prefetchDepth,s.route.prefetchRequests,s.route.threads])===nominated)?.route:selected;
    // A prefix experiment is not authority for full-model latency. The
    // selected route can nevertheless be checked on all original layers.
    let full=null;
    if(prefixLayers&&candidate&&!flags.includes("--prefix-only")){
      const results=[];let expected;
      for(const route of [{prefetchBytes:0,prefetchDepth:0,prefetchRequests:0,threads:4},candidate]){
        model.clear();const session=model.languageSession(),started=performance.now(),cpu=process.cpuUsage();
        const result=await withNativeTensorThreadBudget(route.threads??undefined,()=>route.prefetchBytes?
          session.stepAsync(prompt,{backend,...route}):session.step(prompt,{backend}));
        const wallMs=performance.now()-started,used=process.cpuUsage(cpu);
        if(expected){assert.ok(bits(expected.data).equals(bits(result.data)));assert.deepEqual(expected.metrics.perLayer.map(l=>l.routing),result.metrics.perLayer.map(l=>l.routing));}
        else expected=result;
        results.push({route,wallMs,cpuMs:(used.user+used.system)/1000,values:result.data.length,
          hash:createHash("sha256").update(bits(result.data)).digest("hex"),nextToken:greedyNativeLanguageToken(result.data),
          consumedBytes:result.metrics.prefetch?.consumedBytes??0});
      }
      full={scope:"One measured pair, nominated prefix route tested for parity only",results};
    }
    console.log(JSON.stringify({scope:"Live selector; original weights, same prompt, independent contexts, retention cleared per step; host contention and OS page cache not controlled.",
      backend,policy,prompt,layerCount:prefixLayers||model.describe().layerCount,capacityBytes,requests:samples.length,steady,checkedValues,referenceHash,
      summary,selected,feedback,full,samples},null,2));
  }finally{await model.close();}
}else if(flags.includes("--compare-prefetch")){
  const model=openNativeGGUFQwen4(path,{capacityBytes}),prompt=[760,6511,314,9338,369],
    median=xs=>xs.slice().sort((a,b)=>a-b)[Math.floor(xs.length/2)],samples={sync:[],async:[]};
  const bits=a=>Buffer.from(a.buffer,a.byteOffset,a.byteLength);
  let reference,referenceRouting;
  async function run(mode){
    model.clear();
    const session=prefixLayers?model.recurrentPrefixSession({layerCount:prefixLayers}):model.languageSession(),started=performance.now(),cpu=process.cpuUsage();
    const r=mode==="sync"?session.step(prompt,{backend}):await session.stepAsync(prompt,{backend,prefetchBytes});
    const wallMs=performance.now()-started,c=process.cpuUsage(cpu),cache=model.describe().cache;
    const routing=r.metrics.perLayer.map(l=>({ids:[...l.routing.ids],weights:[...l.routing.weights]}));
    if(reference){assert.ok(bits(reference).equals(bits(r.data)),"raw FP32 output mismatch");assert.deepEqual(routing,referenceRouting);}
    else{reference=r.data;referenceRouting=routing;}
    return {wallMs,cpuMs:(c.user+c.system)/1000,values:r.data.length,readBytes:r.metrics.placement.readBytes,
      cacheHits:r.metrics.placement.hits,hash:createHash("sha256").update(bits(r.data)).digest("hex"),
      ...(prefixLayers?{}:{nextToken:greedyNativeLanguageToken(r.data)}),prefetch:r.metrics.prefetch??null,peakStagedBytes:cache.prefetch?.peakStagedBytes??0};
  }
  try{
    await run("sync");await run("async");
    for(let i=0;i<prefetchRounds;i++)for(const mode of i%2?["async","sync"]:["sync","async"])samples[mode].push(await run(mode));
    const aggregate=Object.fromEntries(Object.entries(samples).map(([k,rows])=>[k,{wallMedianMs:median(rows.map(r=>r.wallMs)),cpuMedianMs:median(rows.map(r=>r.cpuMs)),readBytesMedian:median(rows.map(r=>r.readBytes)),samples:rows}]));
    console.log(JSON.stringify({scope:"Original weights, independent contexts; cold matrix retention per trial, OS page cache not flushed; rotated real model prefill, raw FP32 outputs and routing compared.",
      layerCount:prefixLayers||model.describe().layerCount,prompt,backend,capacityBytes,prefetchBytes,rounds:prefetchRounds,exact:true,aggregate},null,2));
  }finally{await model.close();}
}else if(flags.includes("--compare-kernels")){
  const caps=tensorBackendCapabilities();
  const target=backend==="auto"?(caps.supported.includes("cpu-avx512")?"cpu-avx512":"cpu-avx2"):backend;
  if(!["cpu-avx2","cpu-avx512"].includes(target)||!caps.supported.includes(target))throw Error("Native vector kernel unavailable");
  const mode=target==="cpu-avx512"?2:1,cpu=createRequire(import.meta.url)(fileURLToPath(tensorCpuArtifact)),source=openNativeGGUF(path),
    formats=["fp16","bf16","int8","int4","ggml-f32","ggml-f16","ggml-q8_0","ggml-q4_k","ggml-iq4_nl","ggml-bf16"],
    cases=[["blk.0.attn_qkv_gate.weight",{}],["blk.0.ssm_out.weight",{}],["blk.0.hc_attn_down_inject.weight",{}],
      ["blk.0.hc_ffn_down_inject.weight",{}],["blk.0.hc_ffn_up.weight",{}],["blk.0.ffn_gate_inp.weight",{}],
      ["blk.0.ffn_gate_exps.weight",{slice:[0]}],["blk.0.ffn_down_exps.weight",{slice:[0]}],
      ["output.weight",{columns:[0,8192]}],["per_layer_token_embd.weight",{columns:[0,8192]}]],
    median=a=>a.slice().sort((x,y)=>x-y)[Math.floor(a.length/2)],bits=a=>Buffer.from(a.buffer,a.byteOffset,a.byteLength),
    results=[];
  try{
    for(const [name,options] of cases){
      const w=source.matrix(name,options),[k,n]=w.shape,raw=Buffer.from(exportNativeTensorWeights(w).data,"base64"),format=formats.indexOf(w.format),scales=new Float32Array(0);
      for(const m of [1,3,17]){
        const a=synthetic(m,k),reference=new Float32Array(m*n),out=new Float32Array(m*n);
        packedNativeTensorMatmul(w,a,reference,m,k,n);
        for(const threads of [1,2]){
          const alternatives=[1,2].map(variant=>({variant,wall:[],cpu:[],actual:null}));
          const run=v=>{
            const c=process.cpuUsage(),start=performance.now(),r=cpu.packedMatmul(a,raw,scales,out,m,k,n,format,0,mode,threads,v.variant),
              ms=performance.now()-start,used=process.cpuUsage(c);
            assert.ok(bits(reference).equals(bits(out)),name+" "+m+" "+threads+" "+v.variant);
            v.actual=r.tileVariant;return {ms,cpuMs:(used.user+used.system)/1000,threads:r.threads};
          };
          for(const v of alternatives)run(v);
          for(let i=0;i<7;i++)for(const v of i%2?alternatives.slice().reverse():alternatives){
            const r=run(v);v.wall.push(r.ms);v.cpu.push(r.cpuMs);v.threads=r.threads;
          }
          const measured=alternatives.map(v=>({requested:v.variant,actual:v.actual,threads:v.threads,medianMs:median(v.wall),medianCpuMs:median(v.cpu)}));
          results.push({name,format:w.format,m,k,n,threads,values:m*n,measurements:measured,speedup:measured[0].medianMs/measured[1].medianMs});
        }
      }
    }
    source.assertUnchanged();
    console.log(JSON.stringify({scope:"Original-weight resident projections, alternating native variants; JS ordered FP32 oracle",backend:target,rounds:7,exact:true,results},null,2));
  }finally{source.close();}
}else if(flags.includes("--compare-cache")||flags.includes("--compare-residency")){
  const residency=flags.includes("--compare-residency"),baselineBytes=256*1024*1024;
  if(residency&&capacityBytes<=baselineBytes)throw Error("Residency comparison requires a capacity larger than 256 MiB");
  let reference=[],checked=0;const runs=[];
  const configurations=residency?[{capacity:baselineBytes,policy:"reuse"},{capacity:capacityBytes,policy:"reuse"}]:
    [{capacity:capacityBytes,policy:"lru"},{capacity:capacityBytes,policy:"reuse"}];
  for(let runIndex=0;runIndex<configurations.length;runIndex++){
    const {capacity,policy}=configurations[runIndex];
    setCapacity(capacity);
    const model=openNativeGGUFQwen4(path,{capacityBytes:capacity,policy});
    try{
      const session=model.languageSession(),generated=[],steps=[];let input=[760,6511,314,9338,369];
      for(let i=0;i<4;i++){
        const cpu=process.cpuUsage(),start=performance.now(),result=session.step(input,{backend}),ms=performance.now()-start,used=process.cpuUsage(cpu);
        if(runIndex===0)reference.push(result.data);
        else{exact(result.data,reference[i],"cache policy step "+i);checked+=result.data.length;}
        const token=greedyNativeLanguageToken(result.data);generated.push(token);steps.push({ms,cpuMs:(used.user+used.system)/1000,readBytes:result.metrics.placement.readBytes,cacheHits:result.metrics.placement.hits});input=[token];
      }
      runs.push({policy,capacityBytes:capacity,generated,steps,decodeTokensPerSecond:3000/steps.slice(1).reduce((sum,s)=>sum+s.ms,0),cache:model.describe().cache,resources:nativeResources.stats()});
    }finally{model.close();}
  }
  console.log(JSON.stringify({comparison:residency?"residency":"admission",capacityBytes,backend,checkedLogits:checked,exact:true,runs},null,2));
}else{
const model=openNativeGGUFQwen4(path,{capacityBytes});
try{
  const d=model.describe(),report={architecture:d.architecture,layerCount:d.layerCount,recurrentLayers:d.recurrent.layers.length,
    attentionLayers:d.qsa.layers.length,backend};
  if(!flags.includes("--qsa-only")){
    // Prompt token IDs obtained with the official tokenizer for the pinned Qwen4-35B-A3B.
    report.generation=model.generate([760,6511,314,9338,369],{maxNewTokens:4,stopTokens:[],backend});
  }
  if(flags.includes("--verify-qsa")||flags.includes("--qsa-only")){
    const x=synthetic(3,d.hiddenSize);let values=0,kvValues=0,begin=performance.now();
    for(const layer of d.qsa.layers){
      const a=model.attentionSession(layer),b=model.attentionSession(layer),r=a.step(x,{backend}),s=b.step(x,{backend:"js"});
      exact(r.data,s.data,"QSA "+layer);values+=r.data.length;
      const state=a.exportState(),ref=b.exportState();
      for(const field of ["keys","values"]){exact(state.kv[field],ref.kv[field],field+" "+layer);kvValues+=state.kv[field].length;}
      const split=model.attentionSession(layer),pieces=[];
      for(let i=0;i<3;i++)pieces.push(...split.step(x.subarray(i*d.hiddenSize,(i+1)*d.hiddenSize),{backend}).data);
      exact(r.data,pieces,"split "+layer);
    }
    report.qsa={layers:d.qsa.layers,values,kvValues,allExact:true,ms:performance.now()-begin};
    // Exercise actual projections and selection with a deliberately smaller budget.
    // This is a distinct test graph, not the production model's configuration.
    const source=openNativeGGUF(path);
    try{
      const cache=createNativeGGUFMatrixCache(source,{capacityBytes:256*1024*1024}),
        layer=d.qsa.layers[0],c=d.qsa.configs[0],r=c.compressionRatio,
        component=compileNativeTensorQSA({...c,topK:r}),
        names={qGate:"attn_q.weight",k:"attn_k.weight",v:"attn_v.weight",qNorm:"attn_q_norm.weight",kNorm:"attn_k_norm.weight",
          indexQ:"indexer.q_proj.weight",indexK:"indexer.k_proj.weight",indexQNorm:"indexer.q_norm.weight",indexKNorm:"indexer.k_norm.weight",out:"attn_output.weight"},
        bindings=Object.fromEntries(Object.entries(names).map(([k,n])=>[k,cache.get("blk."+layer+"."+n)])),
        input=synthetic(3*r+1,d.hiddenSize),a=createNativeTensorQSASession(component),b=createNativeTensorQSASession(component),
        got=a.step(input,bindings,{backend}),expected=b.step(input,bindings,{backend:"js"});
      exact(got.data,expected.data,"real-weight reduced budget");assert.deepEqual(got.selection,expected.selection);
      assert.ok(got.metrics.skippedTokens>0);
      const state=a.exportState(),ref=b.exportState();
      exact(state.index.pooled,ref.index.pooled,"pooled keys");
      report.reducedBudget={layer,originalTopK:c.topK,testTopK:r,outputValues:got.data.length,
        denseTokens:got.metrics.denseTokens,attendedTokens:got.metrics.attendedTokens,skippedTokens:got.metrics.skippedTokens,
        index:got.metrics.index,allExact:true};
      cache.clear();
    }finally{source.close();}
  }
  console.log(JSON.stringify(report,null,2));
}finally{model.close();}
}

import { compileNativeTensor, createNativeTensorParameter, runNativeTensor, prepareNativeTensorExecution, planNativeTensorPreparedExecution, planNativeTensorWasmResidency, describeNativeTensorParameterStorage, configuredNativeExecutionKnowledge, nativeExecutionEnvironment, compileNativeTensorDecoder, createNativeTensorDecoderSession, describeNativeTensorDecoderSessions, acquireNativeTensorDecoderWasmResidency, nativeTensorDecoderNormalizationParameter, planNativeTensorDecoderExecution, describeNativeTensorMemo, summarizeNativeTensorMemo, createNativeTensorMemo } from "./native-tensor.mjs";
import { hashObject } from "./snapshot.mjs";
import { tensorBackendCapabilities, tensorBackendNames, isTensorLinearBackend, packNativeTensorWeights, packedTensorFormats } from "./native-tensor-qwen4.mjs";
import { createTensorExecutionFeedback, tensorDispatchHost, configuredTensorDispatchPolicy } from "./native-sequence-demand.mjs";
import { nativeResources } from "./native-resources.mjs";
import { readFileSync } from "node:fs";
import { z } from "./zero-dep-schema.mjs";
import { serveZeroDepCompatStdio as serveStdio, createGuidedMcpServer, registerEvolutionTools, openConfiguredEvolution } from "./mcp-stdio.mjs";
import { createHash } from "node:crypto";

// Token-level execution composes the existing tensor graph, immutable
// parameters and resident decoder. Tied embeddings remain one row table;
// output projection consumes it in its original layout.
const schema="gs-code/native-language-model-v1",models=new WeakMap(),sessions=new WeakMap();
export const nativeLanguageBackendNames=Object.freeze([...tensorBackendNames,"auto-measured"]);
const fail=m=>{throw new Error("GS language model: "+m);};
const positive=n=>Number.isSafeInteger(n)&&n>0;
export function compileNativeLanguageModel({config,layers,embedding,finalNorm,classifier,executionKnowledge=false,evolutionStore}={}){
  const decoder=compileNativeTensorDecoder({config,layers}),h=decoder.config.hiddenSize;
  const {vocabSize,maxSequenceLength,bosToken=1,eosToken=2}=config??{};
  if(!positive(vocabSize)||vocabSize>2**24||!positive(maxSequenceLength)||!Number.isSafeInteger(vocabSize*h*4)||
     ![bosToken,eosToken].every(t=>Number.isSafeInteger(t)&&t>=0&&t<vocabSize))fail("invalid vocabulary or sequence configuration");
  const pool=new Map(decoder.parameters.flatMap(p=>Object.values(p)).map(p=>[p.identity,p]));
  const param=(shape,data)=>{
    const p=createNativeTensorParameter(shape,data),prior=pool.get(p.identity);
    if(prior)return prior;
    pool.set(p.identity,p);return p;
  };
  const tableShape=data=>data?.schema==="gs-code/native-ggml-weights-v1"?[h,vocabSize]:[vocabSize,h];
  const table=param(tableShape(embedding),embedding),norm=param([h],finalNorm),head=classifier===undefined?table:param(tableShape(classifier),classifier);
  const unique=[...pool.values()],identity=hashObject({schema,decoder:decoder.identity,vocabSize,maxSequenceLength,bosToken,eosToken,
    embedding:table.identity,finalNorm:norm.identity,classifier:head.identity});
  const model=Object.freeze({schema,identity,config:Object.freeze({...decoder.config,vocabSize,maxSequenceLength,bosToken,eosToken}),
    layerCount:decoder.layerCount,tiedEmbeddings:head===table,uniqueParameters:unique.length,
    parameterBytes:unique.reduce((n,p)=>n+p.storageBytes,0),denseEquivalentBytes:unique.reduce((n,p)=>n+p.denseBytes,0)});
  const knowledge=executionKnowledge===true?configuredNativeExecutionKnowledge(evolutionStore):executionKnowledge||undefined;
  models.set(model,{decoder,table,norm,head,unique,identity,knowledge,epsilon:nativeTensorDecoderNormalizationParameter(decoder),embedGraphs:new Map(),headGraphs:new Map(),prepared:new WeakMap()});return model;
}
function state(model){const s=models.get(model);if(!s)fail("expected compiled model");return s;}
function measuredRoutes(p,caps,execution){
  const hasPacked=p.unique.some(w=>w.schema==="gs-code/native-ggml-weights-v1"||w.schema==="gs-code/native-packed-weights-v1"),
    native=caps.supported.filter(b=>b==="cpu-avx2"||b==="cpu-avx512"),
    linear=hasPacked&&caps.supported.includes("wasm-hybrid")?"wasm-hybrid":caps.supported.includes("wasm-simd")?"wasm-simd":null;
  if(execution==="prepared-resident")return linear?[linear]:[];
  return ["auto",...native,...(linear?[linear]:[])];
}
// Preserve binding roles and storage aliasing without using parameter
// contents as a cost-family identity. Exact decisions remain model-bound.
function languageCostGeometry(p){
  if(p.costGeometry)return p.costGeometry;
  const aliases=new Map(),physical=w=>{
    if(!aliases.has(w.identity))aliases.set(w.identity,aliases.size);
    return [aliases.get(w.identity),w.schema,w.shape,w.format??null,w.groupSize??null,w.storageBytes,w.denseBytes];
  };
  return p.costGeometry=hashObject(["gs-code/decoder-cost-geometry-v1",p.decoder.config,
    p.decoder.parameters.map(layer=>Object.keys(layer).sort().map(k=>[k,physical(layer[k])])),
    physical(p.table),physical(p.norm),physical(p.head)]);
}
function measuredExecution(p,caps,choices,scope,{execution,attentionBackend,memo,memoryBudgetBytes}={}){
  if(!choices.length)fail("no available measured execution route");
  const objective=process.env.GS_CODE_TENSOR_OBJECTIVE??"latency",
    memoInfo=memo===undefined?undefined:describeNativeTensorMemo(memo),
    regime={...scope,execution,attentionBackend:attentionBackend??null,
      host:tensorDispatchHost(caps).identity,supported:caps.supported,
      threads:process.env.GS_CODE_TENSOR_THREADS??null,profile:process.env.GS_CODE_TENSOR_DISPATCH_PROFILE??null,
      memo:memoInfo?{policy:memoInfo.policy??"memo",maxBytes:memoInfo.maxBytes,maxEntries:memoInfo.maxEntries,warm:memoInfo.entries>0}:null,
      cacheBudget:nativeResources.budget(),memoryBudgetBytes:memoryBudgetBytes??null,resident:Boolean(p.wasmResidency),
      ...(p.knowledge?{environment:nativeExecutionEnvironment(),geometry:languageCostGeometry(p),
        dispatchProfile:configuredTensorDispatchPolicy(caps)?.describe()??null}: {})},
    // The exact persistent key is opaque; even cache metadata does not
    // expose request-specific identities as local research data.
    key=p.knowledge?hashObject(["gs-code/decoder-cost-case-v1",p.identity,regime]):JSON.stringify(regime),
    affinity=p.knowledge?{family:hashObject(["gs-code/decoder-cost-family-v1",regime]),
      subject:p.identity}:undefined;
  const feedback=p.executionFeedback??=createTensorExecutionFeedback({knowledge:p.knowledge});
  return {feedback,ticket:feedback.acquire(key,choices,objective,affinity)};
}
function measuredReceipt(feedback,ticket,started,cpuStart,work){
  const wallNs=Math.max(1,(performance.now()-started)*1e6),cpu=process.cpuUsage(cpuStart);
  return feedback.observe(ticket,{wallNs,cpuNs:1000*(cpu.user+cpu.system),...(work===undefined?{}:{work})});
}
// The ordinary planner already verifies storage lifetimes and KV growth.
// Compose its receipts at the two extrema of an unchunked generation:
// the full prefill and the final possible single-token decode. For
// fixed host/standalone placement the latter bounds earlier decode
// steps because both live KV pages (including the staged tail) and
// attention scratch are nondecreasing with context length.
export function planNativeLanguageMeasuredGeneration(model,{tokens,prompt,maxNewTokens=32,execution="prepared",attentionBackend,memoryBudgetBytes,externalKVBytes=0,
    prefixCache,reusePrefix=true,retainedContexts=[],memo}={}){
  const c=model.config,p=state(model);
  if(!positive(tokens)||tokens>c.maxSequenceLength||!Number.isSafeInteger(maxNewTokens)||maxNewTokens<0||
    !Number.isSafeInteger(memoryBudgetBytes)||memoryBudgetBytes<0||!Number.isSafeInteger(externalKVBytes)||externalKVBytes<0)
    fail("invalid measured generation budget");
  if(!["prepared","prepared-host","prepared-resident","dynamic"].includes(execution))fail("invalid model execution strategy");
  const ids=prompt===undefined?undefined:tokensOf(model,prompt);
  if(ids&&ids.length!==tokens)fail("measured generation prompt extent mismatch");
  const storage=generationStorage(model,{prefixCache,externalKVBytes,retainedContexts}),
    retainedPayloadBytes=storage.total(),cache=prefixCaches.get(prefixCache),
    prefix=ids&&reusePrefix?cache?.inspect(ids,{backend:"auto-measured",execution,attentionBackend}):undefined,
    skip=prefix?.reusedTokens??0,budget=Math.min(maxNewTokens,c.maxSequenceLength-tokens),decodeSteps=Math.max(0,budget-1);
  const report={schema:"gs-code/native-language-generation-admission-v1",tokens,decodeSteps,execution,memoryBudgetBytes,externalKVBytes,
    retainedPayloadBytes,...(prefix?{prefix}:{})};
  // Resident placement can grow the authoritative region during prefill;
  // leave that path to the existing step-by-step admission. No migration
  // or physical allocation is performed to compare candidates.
  if(execution==="prepared-resident")return {...report,candidates:[],eligible:[],strategy:"incremental-admission"};
  const pageBytes=nativeDecoderKVWorkingSet(c,model.layerCount,0,1).bytesPerPageAcrossLayers;
  const plan=(rows,contextLength)=>{
    // Every skipped page is already included in the retained union.
    // Appending past a partial shared tail can create one new version.
    // No new snapshot is retained during this bounded execution.
    const addedPages=contextLength===skip?0:Math.ceil(contextLength/c.pageTokens)-Math.floor(skip/c.pageTokens);
    return planNativeLanguageModelStep(model,{tokens:rows,contextLength,backend:"auto-measured",execution,
      memoryBudgetBytes,existingKVBytes:retainedPayloadBytes+addedPages*pageBytes,memo});
  };
  const restored=prefix?.exactHit?endpointPlan(model,{tokens,existingKVBytes:retainedPayloadBytes,memoryBudgetBytes,memo}):undefined,
    prefill=restored?undefined:plan(tokens-skip,skip),decode=decodeSteps?plan(1,tokens+decodeSteps-1):undefined;
  const candidates=measuredRoutes(p,tensorBackendCapabilities(),execution).map(backend=>{
    const a=restored??prefill.candidates.find(x=>x.backend===backend),b=decode?.candidates.find(x=>x.backend===backend);
    const available=Boolean(a&&(!decode||b)),peakBytes=available?Math.max(a.peakBytes,b?.peakBytes??0):null;
    return {backend,execution,available,peakBytes,fits:available&&a.fits&&(!decode||b.fits),
      ...(a?{prefillPeakBytes:a.peakBytes}:{}),...(b?{lastDecodePeakBytes:b.peakBytes}:{}),
      ...(available?{}:{unavailable:[...(prefill?.unavailable??[]),...(decode?.unavailable??[])].filter(x=>x.backend===backend)})};
  });
  const eligible=candidates.filter(x=>x.fits).map(x=>x.backend);
  return {...report,candidates,eligible,strategy:eligible.length?"coherent":"incremental-admission"};
}
// One coherent route for the entire ordinary generation. The callback
// executes the real request once and returns its actual model-step count.
// Benchmarking can inspect the same execution path without extra probes.
export function executeNativeLanguageMeasuredRequest(model,prompt,{maxNewTokens=32,stopTokens=[],execution="prepared",attentionBackend,prefixCache,reusePrefix=true,retainedContexts=[],memo,memoryBudgetBytes,externalKVBytes}={},execute){
  const ids=tokensOf(model,prompt),p=state(model),c=model.config;
  if(typeof execute!=="function"||!Number.isSafeInteger(maxNewTokens)||maxNewTokens<0||ids.length>c.maxSequenceLength||
    !Array.isArray(stopTokens)||stopTokens.some(t=>!Number.isSafeInteger(t)||t<0||t>=c.vocabSize))fail("invalid measured generation");
  if(!["prepared","prepared-host","prepared-resident","dynamic"].includes(execution))fail("invalid model execution strategy");
  const cache=prefixCache===undefined?undefined:prefixCaches.get(prefixCache);
  if(prefixCache!==undefined&&cache?.model!==model)fail("incompatible prefix cache model");
  const started=performance.now(),cpuStart=process.cpuUsage();
  const admission=memoryBudgetBytes===undefined?undefined:planNativeLanguageMeasuredGeneration(model,{tokens:ids.length,prompt:ids,maxNewTokens,execution,
    attentionBackend,memoryBudgetBytes,externalKVBytes,prefixCache,reusePrefix,retainedContexts,memo});
  if(admission&&!admission.eligible.length)return {result:execute("auto-measured",ids),admission};
  const caps=tensorBackendCapabilities(),choices=admission?.eligible??measuredRoutes(p,caps,execution);
  if(!choices.length)fail("no available measured execution route");
  const budget=Math.min(maxNewTokens,c.maxSequenceLength-ids.length),
    prefix=reusePrefix?cache?.inspect(ids,{backend:"auto-measured",execution,attentionBackend}):undefined;
  // A complete cached endpoint with at most one sampled token has no
  // physical model work to compare. Do not advance the learning clock.
  if(prefix?.exactHit&&budget<=1){
    return {result:execute(choices[0],ids),admission,feedback:{route:choices[0],phase:"reuse",recorded:false}};
  }
  const {feedback,ticket}=measuredExecution(p,caps,choices,{scope:"generation",tokens:ids.length,maxNewTokens:budget,
    stopTokens:[...new Set(stopTokens)].sort((a,b)=>a-b),...(prefix?{prefix}:{}),...(admission?{retainedPayloadBytes:admission.retainedPayloadBytes}:{})},
    {execution,attentionBackend,memo,memoryBudgetBytes});
  const result=execute(ticket.route,ids);
  // Equal model-step counts can hide different prefill row counts. Use
  // actual evaluated token rows for prefix reuse cohorts, not cached hits.
  const work=result.metrics.computedPrefillTokens===undefined?result.metrics.logitRows:
    result.metrics.computedPrefillTokens+result.metrics.decodeSteps;
  if(work===0||result.reason==="memory-budget")
    return {result,admission,feedback:{...ticket,phase:work===0?"reuse":"incomplete",recorded:false}};
  return {result,admission,feedback:measuredReceipt(feedback,ticket,started,cpuStart,work)};
}
export function describeNativeLanguageExecutionFeedback(model){
  return state(model).executionFeedback?.describe()??{schema:"gs-code/native-execution-feedback-v1",requests:0,explorations:0,decisions:0,cases:[]};
}
function graph(cache,rows,build){
  if(cache.has(rows)){const g=cache.get(rows);cache.delete(rows);cache.set(rows,g);return g;}
  const g=compileNativeTensor(build());cache.set(rows,g);if(cache.size>4)cache.delete(cache.keys().next().value);return g;
}
function preparedGraph(state,graph,backend,parameters,compileWasm,wasmResidency){
  let choices=state.prepared.get(graph);if(!choices){choices=new Map();state.prepared.set(graph,choices);}
  const key=JSON.stringify([backend,compileWasm,Boolean(wasmResidency)]);
  if(!choices.has(key))choices.set(key,prepareNativeTensorExecution(graph,parameters,{backend,compileWasm,wasmResidency}));
  return choices.get(key);
}
function embeddingSource(p,n){
  const columns=p.table.schema==="gs-code/native-ggml-weights-v1";
  return `input table:f32(${p.table.shape.join(",")});input ids:f32(${n});output x=${columns?"gather_columns":"gather_rows"}(table,ids);`;
}
function headSource(model,p,rows){
  const columns=p.head.schema==="gs-code/native-ggml-weights-v1";
  return `input x:f32(${rows},${model.config.hiddenSize});input norm:f32(${model.config.hiddenSize});input eps:f32();input head:f32(${p.head.shape.join(",")});output y=${columns?"matmul":"matmul_rows"}(rmsnorm(x,norm,eps),head);`;
}
function tokensOf(model,tokens){
  if(!(Array.isArray(tokens)||tokens instanceof Int32Array||tokens instanceof Uint32Array)||!tokens.length)fail("expected nonempty token IDs");
  const result=new Uint32Array(tokens.length);
  for(let i=0;i<tokens.length;i++){const id=tokens[i];if(!Number.isSafeInteger(id)||id<0||id>=model.config.vocabSize)fail("token ID out of range");result[i]=id;}
  return result;
}
function describe(s){
  const d=s.decoder.describe();
  return {schema,modelIdentity:s.model.identity,length:d.length,revision:s.revision,parameterBytes:s.model.parameterBytes,
    evaluatedTokenRows:s.evaluatedTokenRows,cache:d.cache,...(state(s.model).wasmResidency?{wasmResidency:state(s.model).wasmResidency.describe()}: {})};
}
function check(s,revision){if(revision!==undefined&&revision!==s.revision)fail("stale revision");}
function makeSession(model,decoder=createNativeTensorDecoderSession(state(model).decoder)){
  const s={model,decoder,revision:0,evaluatedTokenRows:0};
  const api=Object.freeze({
    describe:()=>describe(s),
    fork({expectedRevision}={}){check(s,expectedRevision);return makeSession(model,s.decoder.fork());},
    truncate(length,{expectedRevision}={}){
      check(s,expectedRevision);const before=s.decoder.describe().length;
      s.decoder.truncate(length);if(length!==before)s.revision++;return describe(s);
    },
    plan(options){return planSession(s,options);},
    step(tokens,options){return step(s,tokens,options);}
  });
  sessions.set(api,s);return api;
}
export function createNativeLanguageModelSession(model){state(model);return makeSession(model);}
export function describeNativeLanguageModelParameterStorage(model){
  const s=state(model);
  const primary=describeNativeTensorParameterStorage([...s.unique,s.epsilon]);
  const residency=s.wasmResidency?.describe();
  return {...primary,replicaParameterBytes:residency?.replicaParameterBytes??0,
    physicalPayloadBytes:primary.canonicalPayloadBytes+(residency?.replicaParameterBytes??0),...(residency?{residency}:{})};
}
export function describeNativeLanguageModelSessions(handles){
  if(!Array.isArray(handles))fail("expected session handles");
  const parameters=new Set(),constants=new Set(),decoders=[],residencies=new Set();let logicalParameterBytes=0;
  for(const handle of handles){
    const s=sessions.get(handle);if(!s)fail("unknown session");
    decoders.push(s.decoder);logicalParameterBytes+=s.model.parameterBytes;
    const m=state(s.model);
    for(const p of m.unique)parameters.add(p);
    constants.add(m.epsilon);
    if(m.wasmResidency)residencies.add(m.wasmResidency);
  }
  const parameterBytes=[...parameters].reduce((n,p)=>n+p.storageBytes,0);
  return {sessions:handles.length,parameterBytes,logicalParameterBytes,sharedParameterSavingsBytes:logicalParameterBytes-parameterBytes,
    cache:describeNativeTensorDecoderSessions(decoders).cache,parameterStorage:describeNativeTensorParameterStorage([...parameters,...constants]),...(residencies.size?{wasmResidencies:[...residencies].map(r=>r.describe())}:{})};
}
// Plan a step without allocating tensors or changing a token context.
export function planNativeLanguageModelStep(model,{tokens,contextLength=0,backend="auto",execution,logits="last",memoryBudgetBytes,existingKVBytes,memo}={}){
  const p=state(model),c=model.config;
  if(!positive(tokens)||!Number.isSafeInteger(contextLength)||contextLength<0||!Number.isSafeInteger(contextLength+tokens)||contextLength+tokens>c.maxSequenceLength)fail("invalid planned token extent");
  if(!["last","all"].includes(logits))fail("invalid logits demand");
  if(memoryBudgetBytes!==undefined&&(!Number.isSafeInteger(memoryBudgetBytes)||memoryBudgetBytes<0))fail("invalid memory budget");
  if(existingKVBytes!==undefined&&(!Number.isSafeInteger(existingKVBytes)||existingKVBytes<0))fail("invalid existing KV bytes");
  const caps=tensorBackendCapabilities();
  if(backend!=="auto"&&backend!=="auto-measured"&&!caps.supported.includes(backend))fail("unavailable planned backend "+backend);
  if(execution!==undefined&&!["prepared","prepared-host","prepared-resident","dynamic"].includes(execution))fail("invalid planned execution strategy");
  const requests=backend==="auto-measured"?measuredRoutes(p,caps,execution??"prepared").map(backend=>({backend,execution:execution??"prepared"})):
    execution!==undefined?[{backend:execution==="prepared-resident"&&backend==="auto"?"wasm-simd":backend,execution}]:
    backend==="auto"?[{backend:caps.supported.some(b=>b.startsWith("cpu-"))?"auto":"js",execution:"prepared"},...(caps.portable.available?[{backend:"wasm-simd",execution:"prepared-resident"}]:[])]:
    isTensorLinearBackend(backend)?[{backend,execution:"prepared"},{backend,execution:"prepared-resident"}]:[{backend,execution:"prepared"}];
  const memoBytes=memo===undefined?0:describeNativeTensorMemo(memo).maxBytes,disposableResources=nativeResources.stats();
  const primary=describeNativeLanguageModelParameterStorage(model),existingResidency=p.wasmResidency?.describe(),candidates=[],unavailable=[];
  for(const request of requests){
    const resident=request.execution==="prepared-resident";
    try{
      if(resident&&!isTensorLinearBackend(request.backend))fail("prepared-resident requires wasm-simd");
      const placement=resident?(existingResidency?{decision:"existing",parameterRegionBytes:existingResidency.parameterRegionBytes,regionReservedBytes:existingResidency.reservedBytes,parameterUploadBytes:0,replicaParameterBytes:0}:planNativeTensorWasmResidency([...p.unique,p.epsilon])):undefined;
      const options={backend:request.backend,...(resident?{predictResidency:true}:{})};
      const rows=logits==="last"?1:tokens;
      const embedding=planNativeTensorPreparedExecution(embeddingSource(p,tokens),{table:p.table},{backend:resident?request.backend:"js",...(resident?{predictResidency:true}:{})});
      const head=planNativeTensorPreparedExecution(headSource(model,p,rows),{norm:p.norm,eps:p.epsilon,head:p.head},options);
      const layers=planNativeTensorDecoderExecution(p.decoder,tokens,options);
      candidates.push(planNativeLanguageWorkingSet({config:c,layerCount:model.layerCount,contextLength,tokens,existingKVBytes,primary,existingResidency,placement,embedding,head,layers,...request,logits,memoryBudgetBytes,memoBytes,disposableResources}));
    }catch(error){
      if(requests.length===1)throw error;
      unavailable.push({...request,reason:error.message});
    }
  }
  const compare=(a,b)=>a.peakBytes-b.peakBytes||a.parameterCopyBytesPerStep-b.parameterCopyBytesPerStep;
  candidates.sort(compare);
  const selected=candidates.find(c=>c.fits)??null;
  return {schema:"gs-code/native-language-step-plan-v1",modelIdentity:model.identity,contextLength,tokens,selected,candidates,unavailable,
    ...(memoryBudgetBytes===undefined?{}:{memoryBudgetBytes}),
    scope:"Selected step live tensor payloads, planned graph reservations, current parameter regions, supplied KV pages, optional memo reservation and other pinned disposable resources. Retained disposable caches share a scoped pressure target. Excludes external arrays, allocator/JS/native overhead, unrelated authoritative state and other process allocations. Not a hard process RSS limit."};
}
function planSession(s,options={}){
  const current=s.decoder.describe();
  return planNativeLanguageModelStep(s.model,{...options,contextLength:current.length,existingKVBytes:options.existingKVBytes??current.cache.reservedBytes});
}
function step(s,tokens,{expectedRevision,backend="auto",attentionBackend,logits="last",execution,memoryBudgetBytes,existingKVBytes,memo}={}){
  check(s,expectedRevision);
  const model=s.model,c=model.config,p=state(model),ids=tokensOf(model,tokens),n=ids.length,h=c.hiddenSize,v=c.vocabSize;
  let memoryPlan,measuredTicket,feedback;
  const adapt=backend==="auto-measured",caps=adapt?tensorBackendCapabilities():undefined;
  let feasiblePlans;
  if(memoryBudgetBytes!==undefined){
    const planned=planSession(s,{tokens:n,backend,execution,logits,memoryBudgetBytes,existingKVBytes,memo});
    if(!planned.selected){const error=Error("GS language model: no execution plan fits memory budget");error.code="GS_MODEL_MEMORY_BUDGET";error.plan=planned;throw error;}
    memoryPlan=planned.selected;
    if(adapt)feasiblePlans=planned.candidates.filter(c=>c.fits);
    else ({backend,execution}=memoryPlan);
  }
  execution??="prepared";
  if(!["last","all"].includes(logits))fail("invalid logits demand");
  if(!["prepared","prepared-host","prepared-resident","dynamic"].includes(execution))fail("invalid model execution strategy");
  const contextLength=s.decoder.describe().length;
  if(contextLength+n>c.maxSequenceLength)fail("sequence capacity exceeded");
  if(adapt){
    const choices=measuredRoutes(p,caps,execution).filter(b=>!feasiblePlans||feasiblePlans.some(plan=>plan.backend===b));
    // Group similar KV lengths by physical page count and exact incoming
    // shape, preserving the separate resource and numerical regimes.
    ({feedback,ticket:measuredTicket}=measuredExecution(p,caps,choices,
      {scope:"step",tokens:n,contextPages:Math.ceil(contextLength/c.pageTokens),logits},
      {execution,attentionBackend,memo,memoryBudgetBytes}));
    backend=measuredTicket.route;
    if(feasiblePlans)memoryPlan=feasiblePlans.find(plan=>plan.backend===backend);
  }
  attentionBackend??=isTensorLinearBackend(backend)?"auto":backend;
  const perform=()=>{
  let wasmResidency,parameterUploadBytes=0,parameterPlacement;
  if(execution==="prepared-resident"){
    if(backend==="auto")backend="wasm-simd";
    if(!isTensorLinearBackend(backend))fail("prepared-resident requires wasm-simd");
    if(!p.wasmResidency){
      const acquired=acquireNativeTensorDecoderWasmResidency(p.decoder,[p.table,p.norm,p.head]);
      p.wasmResidency=acquired.residency;parameterPlacement=acquired.placement;
      parameterUploadBytes=parameterPlacement.parameterUploadBytes;
    }
    wasmResidency=p.wasmResidency;
  }
  const embed=graph(p.embedGraphs,n,()=>embeddingSource(p,n));
  // A CPU gather reads only the requested rows from the resident table.
  const inputIds=Float32Array.from(ids);
  const embedding=execution!=="dynamic"?preparedGraph(p,embed,wasmResidency?backend:"js",{table:p.table},execution!=="prepared-host",wasmResidency).run({ids:inputIds},{memo}):runNativeTensor(embed,{table:p.table,ids:inputIds},{backend:"js",outputFormat:"f32",memo});
  const staged=s.decoder.fork(),hidden=staged.step(embedding.outputs.x.data,{backend,attentionBackend,execution,wasmResidency,memo});
  const rows=logits==="last"?1:n,values=rows===n?hidden.data:hidden.data.subarray((n-1)*h);
  const outGraph=graph(p.headGraphs,rows,()=>headSource(model,p,rows));
  const output=execution!=="dynamic"?preparedGraph(p,outGraph,backend,{norm:p.norm,eps:p.epsilon,head:p.head},execution!=="prepared-host",wasmResidency).run({x:values},{memo}):runNativeTensor(outGraph,{x:values,norm:p.norm,eps:p.epsilon,head:p.head},{backend,outputFormat:"f32",memo});
  s.decoder=staged;s.revision++;s.evaluatedTokenRows+=hidden.metrics.evaluatedLayerRows;
  return {schema:"gs-code/native-language-model-step-v1",modelIdentity:model.identity,revision:s.revision,
    length:staged.describe().length,shape:[rows,v],data:output.outputs.y.data,metrics:{execution,...(memoryPlan?{memoryPlan}:{}),...(wasmResidency?{residency:wasmResidency.describe(),parameterUploadBytes,...(parameterPlacement?{parameterPlacement}:{})}:{}),newTokens:n,logitRows:rows,
      parameterCopyBytes:hidden.metrics.parameterCopyBytes+(embedding.metrics.residentParameters?.parameterCopyBytes??0)+(output.metrics.residentParameters?.parameterCopyBytes??0),
      embedding:embedding.metrics,decoder:hidden.metrics,head:output.metrics,parameterBytes:model.parameterBytes,
      ...(memo===undefined?{}:{memo:summarizeNativeTensorMemo(memo,[embedding.metrics.memo,hidden.metrics.memo,output.metrics.memo])})}};
  };
  // A trial is the caller's actual step, including ordinary allocation,
  // projection, attention and publication. Never run the same step twice.
  const started=measuredTicket?performance.now():0,cpuStart=measuredTicket?process.cpuUsage():undefined;
  let result;
  if(!memoryPlan)result=perform();
  else{
    const before=nativeResources.stats();
    result=nativeResources.withBudget(memoryPlan.resources.cacheBudgetBytes,perform);
    const after=nativeResources.stats();
    result.metrics.resourcePressure={cacheBudgetBytes:memoryPlan.resources.cacheBudgetBytes,beforeBytes:before.estimatedBytes,
      afterBytes:after.estimatedBytes,reclaimedBytes:after.reclaimedBytes-before.reclaimedBytes,
      reclaims:after.reclaims-before.reclaims,pinnedBytes:after.pinnedBytes,
      remainingPressureBytes:Math.max(0,after.estimatedBytes-memoryPlan.resources.cacheBudgetBytes)};
  }
  if(measuredTicket){
    result.metrics.executionFeedback=measuredReceipt(feedback,measuredTicket,started,cpuStart);
  }
  return result;
}
export function serializeNativeLanguageModelStep(result){return {...result,data:Array.from(result.data,encodeTensorNumber)};}
export function greedyNativeLanguageToken(logits){
  if(!(logits instanceof Float32Array||Array.isArray(logits))||!logits.length)fail("expected logits");
  let best=0;
  for(let i=0;i<logits.length;i++){
    if(typeof logits[i]!=="number"||Number.isNaN(logits[i]))fail("invalid sampling logit");
    if(logits[i]>logits[best])best=i;
  }
  return best;
}

// An explicitly owned prefix cache, scoped to one immutable model and
// numerical execution configuration. Snapshots are never exposed directly.
// Reuse arbitrary common prefixes by truncating a private COW fork;
// an exact endpoint also carries its last-token logits.
const prefixCaches=new WeakMap(),measuredPrefixScope=Symbol("measured-prefix-scope"),generationStorageScope=Symbol("generation-storage-scope");
function prefixExecution(options={}){
  let {backend="auto",attentionBackend,execution="prepared"}=options;
  const supported=tensorBackendCapabilities().supported;
  if(!["prepared","prepared-host","prepared-resident","dynamic"].includes(execution))fail("invalid model execution strategy");
  if(execution==="prepared-resident"&&backend==="auto")backend="wasm-simd";
  if(execution==="prepared-resident"&&backend!=="auto-measured"&&!isTensorLinearBackend(backend))fail("prepared-resident requires wasm-simd");
  if(backend!=="auto-measured")attentionBackend??=isTensorLinearBackend(backend)?"auto":backend;
  if(backend!=="auto"&&backend!=="auto-measured"&&!supported.includes(backend))fail("unavailable prefix backend "+backend);
  if(attentionBackend!==undefined&&(isTensorLinearBackend(attentionBackend)||attentionBackend!=="auto"&&!supported.includes(attentionBackend)))fail("unavailable prefix attention backend "+attentionBackend);
  return {backend,attentionBackend,execution};
}
function commonTokenPrefix(a,b){
  let i=0,n=Math.min(a.length,b.length);
  while(i<n&&a[i]===b[i])i++;
  return i;
}
function prefixStorage(entries,extra=[]){
  const list=[...entries];
  const cache=describeNativeTensorDecoderSessions([...list.map(e=>sessions.get(e.session).decoder),...extra.map(c=>sessions.get(c).decoder)]).cache;
  const retainedBytes=list.reduce((n,e)=>n+e.tokens.byteLength+e.logits.byteLength,0);
  return {entries:list.length,kvReservedBytes:cache.reservedBytes,kvLogicalBytes:cache.logicalBytes,
    metadataPayloadBytes:retainedBytes,payloadBytes:cache.reservedBytes+retainedBytes};
}
// Opaque caller reservations are disjoint. For known model contexts and
// prefix checkpoints, account their actual shared page identities instead
// of summing their logical lengths. Re-evaluate after each COW append.
function generationStorage(model,{prefixCache,retainedContexts=[],externalKVBytes=0}={}){
  const cache=prefixCaches.get(prefixCache);
  if(prefixCache!==undefined&&cache?.model!==model)fail("incompatible prefix cache model");
  if(!Array.isArray(retainedContexts)||retainedContexts.some(h=>sessions.get(h)?.model!==model))fail("incompatible generation storage contexts");
  if(!Number.isSafeInteger(externalKVBytes)||externalKVBytes<0)fail("invalid external KV bytes");
  const retained=[...new Set(retainedContexts)];
  return {total(session){
    const handles=session?[...new Set([...retained,session])]:retained;
    const accounted=cache?cache.storage(handles).payloadBytes:
      describeNativeTensorDecoderSessions(handles.map(h=>sessions.get(h).decoder)).cache.reservedBytes;
    const total=externalKVBytes+accounted;
    if(!Number.isSafeInteger(total))fail("generation storage byte extent overflow");
    return total;
  }};
}
function endpointPlan(model,{tokens,existingKVBytes,memoryBudgetBytes,memo,retain=false}){
  const p=state(model),payloadBytes=tokens*(retain?4:12)+model.config.vocabSize*(retain?8:4);
  return planNativeLanguageEndpointWorkingSet({primary:describeNativeLanguageModelParameterStorage(model),
    existingResidency:p.wasmResidency?.describe(),existingKVBytes,payloadBytes,memoryBudgetBytes,
    memoBytes:memo===undefined?0:describeNativeTensorMemo(memo).maxBytes,disposableResources:nativeResources.stats()});
}
function requireEndpoint(plan){
  if(!plan.fits){const error=Error("GS language model: no cached endpoint fits memory budget");
    error.code="GS_MODEL_MEMORY_BUDGET";error.plan=plan;throw error;}
}
export function createNativeLanguagePrefixCache(model,{capacityBytes=64*1024*1024,maxEntries=32}={}){
  state(model);
  if(!Number.isSafeInteger(capacityBytes)||capacityBytes<0||!Number.isSafeInteger(maxEntries)||maxEntries<1)fail("invalid prefix cache capacity");
  const entries=new Set();
  let requests=0,hits=0,exactHits=0,reusedTokens=0,evictions=0,insertions=0;
  const touch=e=>{entries.delete(e);entries.add(e);};
  const describe=()=>({schema:"gs-code/native-language-prefix-cache-v1",modelIdentity:model.identity,capacityBytes,maxEntries,
    ...prefixStorage(entries),requests,hits,exactHits,reusedTokens,evictions,insertions,
    scope:"Retained unique KV pages, token IDs and last logits only; excludes JS metadata, live external contexts and model parameters."});
  function retain(ids,session,result,key){
    if(!capacityBytes)return false;
    for(const e of entries)if(e.key===key&&e.tokens.length===ids.length&&commonTokenPrefix(ids,e.tokens)===ids.length){
      touch(e);return true;
    }
    if(sessions.get(session)?.model!==model||session.describe().length!==ids.length||result.data.length!==model.config.vocabSize)
      fail("inconsistent prefix endpoint");
    // Check the payload cost before copying the logits or evicting peers.
    const bytes=session.describe().cache.reservedBytes+ids.byteLength+result.data.byteLength;
    if(bytes>capacityBytes)return false;
    const entry={key,tokens:ids,session:session.fork(),logits:result.data.slice()};
    entries.add(entry);insertions++;
    while(entries.size>maxEntries||prefixStorage(entries).payloadBytes>capacityBytes){
      entries.delete(entries.values().next().value);evictions++;
    }
    return entries.has(entry);
  }
  function lookup(ids,policy){
    const key=JSON.stringify(policy);
    let best,matched=0,skip=0,exact=false;
    for(const entry of entries){
      if(entry.key!==key)continue;
      const common=commonTokenPrefix(ids,entry.tokens),endpoint=common===ids.length&&common===entry.tokens.length;
      // A truncated endpoint has no cached logits there. Re-evaluate its
      // last token rather than reusing the logits from a different position.
      const usable=endpoint?common:Math.min(common,ids.length-1);
      // Prefer the most recently used checkpoint among equally useful
      // candidates; an exact endpoint always outranks a truncated one.
      if(usable>skip||usable===skip&&(endpoint||!exact&&usable>0)){
        best=entry;matched=common;skip=usable;exact=endpoint;
      }
    }
    return {key,best,matched,skip,exact};
  }
  function inspect(ids,options){
    const {skip,exact}=lookup(ids,prefixExecution(options));
    return {reusedTokens:skip,exactHit:exact,capacityBytes,maxEntries};
  }
  function restore(ids,logicalOptions){
    const match=lookup(ids,prefixExecution(logicalOptions));
    const session=match.skip?match.best.session.fork():createNativeLanguageModelSession(model);
    if(match.skip&&!match.exact)session.truncate(match.skip);
    return {...match,session};
  }
  function copyEndpoint(ids,match,options){
    if(!match.exact)fail("no exact cached endpoint");
    return {schema:"gs-code/native-language-model-step-v1",modelIdentity:model.identity,revision:match.session.describe().revision,
      length:ids.length,shape:[1,model.config.vocabSize],data:match.best.logits.slice(),
      metrics:{execution:options.execution??"prepared",newTokens:0,logitRows:0,parameterCopyBytes:0,parameterBytes:model.parameterBytes}};
  }
  function commitPrefill(ids,match,result,retainNew=true){
    const {key,best,matched,skip,exact,session}=match;
    requests++;
    if(skip){hits++;reusedTokens+=skip;touch(best);}
    if(exact)exactHits++;
    else if(retainNew)retain(ids,session,result,key);
    return {matchedTokens:matched,reusedTokens:skip,computedTokens:ids.length-skip,exactHit:exact,
      eliminatedLayerRows:skip*model.layerCount,retained:describe()};
  }
  function prefill(tokens,options={},logicalOptions=options){
    const ids=tokensOf(model,tokens);
    if(ids.length>model.config.maxSequenceLength)fail("sequence capacity exceeded");
    const policy=prefixExecution(options),match=restore(ids,logicalOptions);
    const result=match.exact?copyEndpoint(ids,match,policy):match.session.step(ids.subarray(match.skip),{...policy,memo:options.memo});
    return {session:match.session,result,cache:commitPrefill(ids,match,result)};
  }
  function retainBounded(ids,generated,decodeSteps,session,result,options,storage){
    const key=JSON.stringify(prefixExecution(options)),length=ids.length+decodeSteps;
    // An existing endpoint requires no new payload or displacement.
    for(const e of entries)if(e.key===key&&e.tokens.length===length&&commonTokenPrefix(ids,e.tokens)===ids.length){
      let same=true;for(let i=0;i<decodeSteps;i++)if(e.tokens[ids.length+i]!==generated[i]){same=false;break;}
      if(same){touch(e);return {saved:true,length};}
    }
    if(!capacityBytes||session.describe().cache.reservedBytes+length*4+result.data.byteLength>capacityBytes)return {saved:false,length};
    const plan=endpointPlan(model,{tokens:length,existingKVBytes:storage.total(session),
      memoryBudgetBytes:options.memoryBudgetBytes,memo:options.memo,retain:true});
    // Retention is optional and occurs after inference; it must not
    // sacrifice existing disposable work or shorten the request.
    if(!plan.fits||plan.resources.reclaimTargetBytes>0)return {saved:false,length};
    const endpoint=decodeSteps?new Uint32Array(length):ids;
    if(decodeSteps){endpoint.set(ids);for(let i=0;i<decodeSteps;i++)endpoint[ids.length+i]=generated[i];}
    return {saved:retain(endpoint,session,result,key),plan,length};
  }
  // Only the private generation driver can use a different physical
  // route within the existing auto-measured numerical cache scope.
  const api=Object.freeze({describe,prefill:(tokens,options)=>prefill(tokens,options),clear(){entries.clear();return describe();}});
  prefixCaches.set(api,{model,inspect,prefill,restore,copyEndpoint,commitPrefill,retainBounded,storage:extra=>prefixStorage(entries,extra),
    retainGenerated:(ids,session,result,options)=>retain(ids,session,result,JSON.stringify(prefixExecution(options)))});return api;
}
// The same physical-page identity accounting also covers live manual
// contexts. Logit/token cache payload is charged alongside existing KV.
export function describeNativeLanguagePrefixStorage(cache,contexts=[]){
  const s=prefixCaches.get(cache);if(!s)fail("unknown prefix cache");
  if(!Array.isArray(contexts)||contexts.some(c=>sessions.get(c)?.model!==s.model))fail("incompatible prefix storage contexts");
  return s.storage(contexts);
}

// Generation is independent of the architecture that implements step().
function* languageGeneration(session,c,prompt,{maxNewTokens=32,stopTokens=[],stepOptions={},prefillCache,checkpointCache,
    [measuredPrefixScope]:prefixScope,[generationStorageScope]:storage}={}){
  const ids=tokensOf({config:c},prompt);
  if(!Number.isSafeInteger(maxNewTokens)||maxNewTokens<0||ids.length>c.maxSequenceLength||
    !Array.isArray(stopTokens)||stopTokens.some(t=>!Number.isSafeInteger(t)||t<0||t>=c.vocabSize))fail("invalid generation configuration");
  const started=performance.now(),bounded=stepOptions.memoryBudgetBytes!==undefined;
  if(bounded&&(!Number.isSafeInteger(stepOptions.memoryBudgetBytes)||stepOptions.memoryBudgetBytes<0))fail("invalid memory budget");
  if(bounded&&prefillCache&&!storage&&sessions.has(session))
    storage=generationStorage(sessions.get(session).model,{prefixCache:prefillCache,externalKVBytes:stepOptions.externalKVBytes});
  let memoReport,prefetchReport;
  function trackPrefetch(r){
    const p=r.metrics.prefetch;if(!p)return;
    prefetchReport??={requests:0,scheduledReads:0,scheduledBytes:0,completedReads:0,completedBytes:0,consumedReads:0,consumedBytes:0,
      discardedBytes:0,failedReads:0,skippedReads:0,skippedBytes:0,pendingDemandReads:0,waitMs:0};
    prefetchReport.requests++;
    for(const k of Object.keys(prefetchReport))if(k!=="requests")prefetchReport[k]+=p[k]??0;
  }
  const feedbackReports={requests:0,explorations:0,routes:{}};
  const trackFeedback=r=>{const f=r.metrics.executionFeedback;if(f){feedbackReports.requests++;if(f.phase!=="steady")feedbackReports.explorations++;feedbackReports.routes[f.route]=(feedbackReports.routes[f.route]??0)+1;feedbackReports.last=f;}};
  let prefill,prefillChunks=0,prefillParameterCopyBytes=0,prefillReadBytes=0,parameterUploadBytes=0,maxPlannedBytes=0,offset=0,
    prefillTransitionTokens=0,decodeTransitionTokens=0,transitionHits=0;
  const existingKV=()=>storage?storage.total(session):
    stepOptions.externalKVBytes===undefined?undefined:stepOptions.externalKVBytes+session.describe().cache.reservedBytes;
  function* stepWithBudget(tokens,selected){
    const options={...stepOptions};
    if(bounded){
      const existing=existingKV();
      if(existing!==undefined)options.existingKVBytes=existing;
      delete options.externalKVBytes;
      if(selected&&stepOptions.backend!=="auto-measured"){options.backend=selected.backend;options.execution=selected.execution;}
    }
    const r=yield {session,tokens,options};trackFeedback(r);trackPrefetch(r);
    if(r.metrics.memo)memoReport=summarizeNativeTensorMemo(stepOptions.memo,[memoReport,r.metrics.memo]);
    if(bounded)maxPlannedBytes=Math.max(maxPlannedBytes,r.metrics.memoryPlan.peakBytes);
    return r;
  };
  let prefixReuse,boundedMatch,cacheState,checkpointMatch;
  if(checkpointCache){
    if(prefillCache||bounded)fail("incompatible checkpoint generation options");
    const {result,...match}=checkpointCache.restore(session,ids,stepOptions);
    checkpointMatch=match;offset=match.reusedTokens;prefill=result;
    if(result)prefillReadBytes=result.metrics.placement?.readBytes??0;
  }else if(prefillCache&&bounded&&storage){
    cacheState=prefixCaches.get(prefillCache);
    boundedMatch=cacheState.restore(ids,prefixScope??stepOptions);
    session=boundedMatch.session;offset=boundedMatch.skip;
    if(boundedMatch.exact){
      const plan=endpointPlan(cacheState.model,{tokens:ids.length,existingKVBytes:existingKV(),
        memoryBudgetBytes:stepOptions.memoryBudgetBytes,memo:stepOptions.memo});
      requireEndpoint(plan);
      prefill=nativeResources.withBudget(plan.resources.cacheBudgetBytes,()=>cacheState.copyEndpoint(ids,boundedMatch,stepOptions));
      maxPlannedBytes=plan.peakBytes;
    }
  }else if(prefillCache&&!bounded){
    const prepared=prefixScope?prefixCaches.get(prefillCache).prefill(ids,stepOptions,prefixScope):prefillCache.prefill(ids,stepOptions);
    session=prepared.session;prefill=prepared.result;prefixReuse=prepared.cache;trackFeedback(prefill);
    if(prefill.metrics.memo)memoReport=summarizeNativeTensorMemo(stepOptions.memo,[memoReport,prefill.metrics.memo]);
    offset=ids.length;prefillChunks=prefixReuse.computedTokens?1:0;
    prefillParameterCopyBytes=prefill.metrics.parameterCopyBytes??0;
    prefillReadBytes=prefill.metrics.placement?.readBytes??0;
    parameterUploadBytes=prefill.metrics.parameterUploadBytes??0;
  }
  // Bounded prefill tries the full remainder, then smaller chunks.
  while(offset<ids.length){
    let n=ids.length-offset,selected;
    if(bounded){
      for(;;){
        const existingKVBytes=existingKV();
        const plan=session.plan({tokens:n,backend:stepOptions.backend,execution:stepOptions.execution,memoryBudgetBytes:stepOptions.memoryBudgetBytes,existingKVBytes,memo:stepOptions.memo});
        if(plan.selected){selected=plan.selected;break;}
        if(n===1){const error=Error("GS language model: no prefill plan fits memory budget");error.code="GS_MODEL_MEMORY_BUDGET";error.plan=plan;throw error;}
        n=Math.max(1,Math.floor(n/2));
      }
    }
    prefill=yield* stepWithBudget(ids.subarray(offset,offset+n),selected);
    if(prefill.metrics.transitionReuse){
      prefillTransitionTokens+=prefill.metrics.transitionReuse.reusedTokens;transitionHits++;
    }else prefillChunks++;
    offset+=n;
    prefillParameterCopyBytes+=prefill.metrics.parameterCopyBytes??0;
    prefillReadBytes+=prefill.metrics.placement?.readBytes??0;
    parameterUploadBytes+=prefill.metrics.parameterUploadBytes??0;
  }
  if(boundedMatch)prefixReuse=cacheState.commitPrefill(ids,boundedMatch,prefill,false);
  if(checkpointMatch){
    if(!checkpointMatch.exactHit)checkpointCache.retain(ids,session,prefill,stepOptions,{computeNs:(performance.now()-started)*1e6});
    prefixReuse={...checkpointMatch,retained:checkpointCache.describe()};
  }
  const prefillMs=performance.now()-started;
  let result=prefill,reason="limit",decodeSteps=0,projected=prefillChunks,decodeParameterCopyBytes=0,decodeReadBytes=0;const generated=[],stops=new Set(stopTokens),begin=performance.now();
  const budget=Math.min(maxNewTokens,c.maxSequenceLength-ids.length);
  for(let i=0;i<budget;i++){
    const next=greedyNativeLanguageToken(result.data);if(stops.has(next)){reason="stop-token";break;}
    generated.push(next);
    if(i+1<budget){
      try{result=yield* stepWithBudget([next]);}
      catch(error){if(!bounded||error.code!=="GS_MODEL_MEMORY_BUDGET")throw error;reason="memory-budget";break;}
      parameterUploadBytes+=result.metrics.parameterUploadBytes??0;
      decodeParameterCopyBytes+=result.metrics.parameterCopyBytes??0;
      decodeReadBytes+=result.metrics.placement?.readBytes??0;decodeSteps++;
      if(result.metrics.transitionReuse){
        decodeTransitionTokens+=result.metrics.transitionReuse.reusedTokens;transitionHits++;
      }else projected++;
    }
  }
  if(reason==="limit"&&budget<maxNewTokens)reason="sequence-capacity";
  if(checkpointMatch&&decodeSteps){
    const endpoint=new Uint32Array(ids.length+decodeSteps);endpoint.set(ids);
    for(let i=0;i<decodeSteps;i++)endpoint[ids.length+i]=generated[i];
    const saved=checkpointCache.retain(endpoint,session,result,stepOptions,{computeNs:(performance.now()-started)*1e6});
    prefixReuse={...prefixReuse,generatedCheckpointTokens:saved?endpoint.length:0,retained:checkpointCache.describe()};
  }else if(boundedMatch){
    const saved=cacheState.retainBounded(ids,generated,decodeSteps,session,result,{...stepOptions,...prefixScope},storage);
    if(saved.plan)maxPlannedBytes=Math.max(maxPlannedBytes,saved.plan.peakBytes);
    prefixReuse={...prefixReuse,generatedCheckpointTokens:saved.saved?saved.length:0,
      retained:prefillCache.describe(),retention:saved.saved?"retained":"not-admitted"};
  }else if(prefixReuse&&decodeSteps){
    // Retain only tokens actually evaluated. The final sampled token
    // normally has no KV state yet; never invent its checkpoint.
    const endpoint=new Uint32Array(ids.length+decodeSteps);
    endpoint.set(ids);endpoint.set(generated.slice(0,decodeSteps),ids.length);
    const saved=prefixCaches.get(prefillCache)?.retainGenerated(endpoint,session,result,prefixScope??stepOptions);
    prefixReuse={...prefixReuse,generatedCheckpointTokens:saved?endpoint.length:0,retained:prefillCache.describe()};
  }
  return {promptTokens:[...ids],generatedTokens:generated,reason,
    metrics:{prefillMs,decodeMs:performance.now()-begin,prefillTokens:ids.length,decodeSteps,logitRows:projected,
      ...(prefixReuse?{prefixReuse}:{}),
      ...(prefixReuse||prefillTransitionTokens?{computedPrefillTokens:(prefixReuse?.computedTokens??ids.length)-prefillTransitionTokens}:{}),
      ...(transitionHits?{transitionReuse:{hits:transitionHits,prefillTokens:prefillTransitionTokens,decodeTokens:decodeTransitionTokens}}:{}),
      ...(prefill.metrics.parameterCopyBytes===undefined?{}:{prefillParameterCopyBytes,decodeParameterCopyBytes}),
      ...(prefill.metrics.placement?{prefillReadBytes,decodeReadBytes}:{}),
      parameterUploadBytes,...(prefetchReport?{prefetch:prefetchReport}:{}),...(feedbackReports.requests?{executionFeedback:feedbackReports}:{}),...(stepOptions.memo===undefined?{}:{memo:summarizeNativeTensorMemo(stepOptions.memo,[memoReport])}),...(bounded?{prefillChunks,maxPlannedBytes,memoryBudgetBytes:stepOptions.memoryBudgetBytes}:{}),...(result.metrics.residency?{residency:result.metrics.residency}:{})}};
}
// The generation state machine has one implementation. Synchronous and
// asynchronous execution differ only in how a yielded model step completes.
export function generateNativeLanguageSessionTokens(session,c,prompt,options){
  const runner=languageGeneration(session,c,prompt,options);let next=runner.next();
  while(!next.done){
    const call=next.value;let result;
    try{result=call.session.step(call.tokens,call.options);}
    catch(error){next=runner.throw(error);continue;}
    next=runner.next(result);
  }
  return next.value;
}
export async function generateNativeLanguageSessionTokensAsync(session,c,prompt,options){
  const runner=languageGeneration(session,c,prompt,options);let next=runner.next();
  while(!next.done){
    const call=next.value;let result;
    try{result=await call.session.stepAsync(call.tokens,call.options);}
    catch(error){next=runner.throw(error);continue;}
    next=runner.next(result);
  }
  return next.value;
}
export function generateNativeLanguageTokens(model,prompt,{maxNewTokens=32,backend="auto",attentionBackend,execution,memoryBudgetBytes,externalKVBytes,
    prefixCache,reusePrefix=true,retainedContexts=[],memo,stopTokens=[model.config.eosToken,model.config.bosToken]}={}){
  if(prefixCache!==undefined&&prefixCaches.get(prefixCache)?.model!==model)fail("incompatible prefix cache model");
  const coherent=backend==="auto-measured",bounded=memoryBudgetBytes!==undefined,
    storage=bounded?generationStorage(model,{prefixCache,retainedContexts,externalKVBytes}):undefined,
    prefillCache=reusePrefix?prefixCache:undefined;
  const run=(route,ids=prompt)=>generateNativeLanguageSessionTokens(createNativeLanguageModelSession(model),model.config,ids,
    {maxNewTokens,stopTokens,prefillCache,...(storage?{[generationStorageScope]:storage}:{}),
      ...(coherent&&prefillCache?{[measuredPrefixScope]:{backend,attentionBackend,execution}}:{}),
      stepOptions:{backend:route,attentionBackend,execution:coherent&&route!=="auto-measured"?(execution??"prepared"):execution,memoryBudgetBytes,externalKVBytes,memo}});
  let generated;
  if(coherent){
    const measured=executeNativeLanguageMeasuredRequest(model,prompt,{maxNewTokens,stopTokens,execution,attentionBackend,
      prefixCache,reusePrefix,retainedContexts,memo,memoryBudgetBytes,externalKVBytes},run);
    generated=measured.result;
    if(measured.admission)generated.metrics.generationAdmission=measured.admission;
    if(measured.feedback){
      const f=measured.feedback,recorded=f.recorded!==false,steps=generated.metrics.logitRows;
      generated.metrics.executionFeedback={scope:"generation",requests:recorded?1:0,explorations:recorded&&f.phase!=="steady"?1:0,
        executedSteps:steps,routes:steps?{[f.route]:steps}:{},last:f};
    }
  }else generated=run(backend);
  return {schema:"gs-code/native-language-generation-v1",modelIdentity:model.identity,...generated,
    metrics:{execution:execution??(memoryBudgetBytes===undefined?"prepared":"budgeted"),...generated.metrics,parameterBytes:model.parameterBytes}};
}

// --- merged from src/native-tensor-numeric.mjs (R10) ---
// Shared numerical primitives for materialized, streaming and resident KV
// attention. All arithmetic follows the original ordered f32 contract.
const f=Math.fround;
const special=Object.freeze({"NaN":NaN,"Infinity":Infinity,"+Infinity":Infinity,"-Infinity":-Infinity,"-0":-0});
// Compare visible typed-array elements by their representation, not by
// JS numeric equality (which conflates signed zero and NaN payloads).
// Buffer views borrow the existing storage; no tensor payload is copied.
export function equalNativeTensorBits(a,b,aStart=0,bStart=0,count){
  if(!ArrayBuffer.isView(a)||!ArrayBuffer.isView(b)||!a.BYTES_PER_ELEMENT||
    a.BYTES_PER_ELEMENT!==b.BYTES_PER_ELEMENT)return false;
  if(count===undefined){if(a.length-aStart!==b.length-bStart)return false;count=a.length-aStart;}
  if(![aStart,bStart,count].every(Number.isSafeInteger)||aStart<0||bStart<0||count<0||
    aStart+count>a.length||bStart+count>b.length)return false;
  if(a===b&&aStart===bStart)return true;
  const width=a.BYTES_PER_ELEMENT,bytes=count*width;
  return Buffer.from(a.buffer,a.byteOffset+aStart*width,bytes).equals(
    Buffer.from(b.buffer,b.byteOffset+bStart*width,bytes));
}
export function decodeTensorNumber(x){
  if(typeof x==="number")return x;
  if(typeof x==="string"&&Object.hasOwn(special,x))return special[x];
  throw new Error("GS tensor: tensor elements must be numbers or explicit non-finite/signed-zero tags");
}
export function encodeTensorNumber(x){
  return Object.is(x,-0)?"-0":Number.isNaN(x)?"NaN":x===Infinity?"Infinity":x===-Infinity?"-Infinity":x;
}
export function softmaxTensorRow(a,start,out,dest,width){
  let max=-Infinity,total=0;
  for(let j=0;j<width;j++)max=Math.max(max,a[start+j]);
  for(let j=0;j<width;j++){
    const value=f(Math.exp(f(a[start+j]-max)));
    out[dest+j]=value;total=f(total+value);
  }
  for(let j=0;j<width;j++)out[dest+j]=f(out[dest+j]/total);
}
export function orderedTensorScores(q,k,row,d,n,count,scale){
  for(let j=0;j<n;j++){
    if(j>=count){row[j]=-Infinity;continue;}
    let sum=0;
    for(let t=0;t<d;t++)sum=f(sum+f(q[t]*k[j*d+t]));
    row[j]=f(sum*scale);
  }
}
// Accumulate into an existing output row, not a rounded sum of page sums.
// Thus splitting a sequence into pages never changes reduction order.
export function accumulateTensorWeightedRows(weights,v,out){
  const width=out.length;
  for(let t=0;t<weights.length;t++){
    const x=weights[t];
    for(let j=0;j<width;j++)out[j]=f(out[j]+f(x*v[t*width+j]));
  }
}

// Join physical row batches without copying adjacent views of the same
// allocation. The caller still owns each sequence boundary.
export function joinNativeTensorRows(parts){
  if(parts.length===1)return parts[0];
  const first=parts[0],length=parts.reduce((n,p)=>n+p.length,0);
  if(first instanceof Float32Array){
    let offset=first.byteOffset;
    if(parts.every(p=>{
      const adjacent=p instanceof Float32Array&&p.buffer===first.buffer&&p.byteOffset===offset;
      offset+=p.byteLength??0;return adjacent;
    }))return new Float32Array(first.buffer,first.byteOffset,length);
  }
  const out=new Float32Array(length);let at=0;
  for(const p of parts){out.set(p,at);at+=p.length;}return out;
}

// --- merged from src/native-language-budget.mjs (R10) ---
// A deterministic, allocation-free (tensor payloads) resource envelope for
// one selected model step. The real tensor lifetime planner supplies arenas;
// this module composes them with immutable placement and staged KV pages.
const _lbFail=m=>{throw Error("GS model budget: "+m);};
const _lbBytes=n=>{if(!Number.isSafeInteger(n)||n<0)_lbFail("byte extent overflow");return n;};
const _lbSum=xs=>xs.reduce((n,x)=>_lbBytes(n+_lbBytes(x)),0);
const _lbPageRound=n=>_lbBytes(Math.ceil(n/65536)*65536);
export function nativeDecoderKVWorkingSet(config,layerCount,contextLength,tokens){
  const pageBytes=_lbBytes(8*config.kvHeads*config.headWidth*config.pageTokens*layerCount);
  const before=Math.ceil(contextLength/config.pageTokens),after=Math.ceil((contextLength+tokens)/config.pageTokens);
  // Staging can fork one previously populated partial tail per layer.
  // This conservative bound works for live, forked and truncated contexts.
  const addedPages=after-before+(contextLength%config.pageTokens?1:0);
  return {bytesPerPageAcrossLayers:pageBytes,contextPages:before,resultPages:after,
    currentReservedBytes:_lbBytes(before*pageBytes),resultReservedBytes:_lbBytes(after*pageBytes),
    maxAdditionalBytes:_lbBytes(addedPages*pageBytes),tailCopyBytes:contextLength%config.pageTokens?pageBytes:0};
}
// Shared physical parameter accounting for execution and zero-compute
// endpoint restoration. An existing replica is separate from primary storage.
function primaryWorkingBytes(primary,existingResidency){
  return _lbSum([primary.hostDenseBytes,primary.packedBytes,primary.primaryRegionReservedBytes,
    existingResidency?.storageMode==="replicated"?existingResidency.reservedBytes:0]);
}
export function planNativeLanguageEndpointWorkingSet({primary,existingResidency,existingKVBytes,payloadBytes,
    memoryBudgetBytes,memoBytes=0,disposableResources}){
  const currentPrimaryBytes=primaryWorkingBytes(primary,existingResidency),
    fixedPeakBytes=_lbSum([currentPrimaryBytes,existingKVBytes,payloadBytes]),
    pinnedBytes=_lbBytes(disposableResources?.pinnedBytes??0),
    peakBytes=_lbSum([fixedPeakBytes,memoBytes,pinnedBytes]),
    cacheBudgetBytes=Math.min(disposableResources?.maxBytes??memoryBudgetBytes,Math.max(0,memoryBudgetBytes-fixedPeakBytes));
  return {schema:"gs-code/native-language-endpoint-plan-v1",peakBytes,fits:peakBytes<=memoryBudgetBytes,
    memoryBudgetBytes,headroomBytes:memoryBudgetBytes-peakBytes,
    bytes:{currentPrimaryBytes,existingKVBytes,transientBytes:payloadBytes,memoReservationBytes:memoBytes},
    resources:{cacheBudgetBytes,fixedPeakBytes,pinnedBytes,retainedBytes:disposableResources?.estimatedBytes??0,
      reclaimTargetBytes:Math.max(0,(disposableResources?.estimatedBytes??0)-cacheBudgetBytes)}};
}
export function planNativeLanguageWorkingSet({config,layerCount,contextLength,tokens,existingKVBytes,primary,existingResidency,placement,
    embedding,head,layers,backend,execution,logits,memoryBudgetBytes,memoBytes=0,disposableResources}){
  const plans=[embedding,head,...layers.flatMap(l=>[l.projection,l.feedForward])];
  const unique=new Map(plans.map(p=>[p.layoutKey,p]));
  const separateArenaBytes=_lbSum([...unique.values()].filter(p=>!p.residentWasm).map(p=>p.reservedArenaBytes));
  const residentScratchBytes=Math.max(0,...plans.filter(p=>p.residentWasm).map(p=>p.arenaBytes));
  const currentPrimaryBytes=primaryWorkingBytes(primary,existingResidency);
  let parameterAndRegionBytes=currentPrimaryBytes,coldPlacementPeakBytes=currentPrimaryBytes,regionGrowthBytes=0;
  if(placement){
    const regionRequired=_lbPageRound(_lbBytes(placement.parameterRegionBytes+residentScratchBytes));
    const regionReserved=Math.max(regionRequired,placement.regionReservedBytes);
    if(regionRequired>2**32)_lbFail("WASM address space cannot contain planned workspace");
    regionGrowthBytes=regionReserved-placement.regionReservedBytes;
    if(placement.decision==="shared"){
      // Before migration completes, both the old host payload and newly
      // allocated linear memory are live. Steady state has only the latter.
      coldPlacementPeakBytes=_lbBytes(currentPrimaryBytes+placement.regionReservedBytes);
      parameterAndRegionBytes=_lbBytes(currentPrimaryBytes-primary.hostDenseBytes+regionReserved);
    }else if(placement.decision==="replicated"){
      coldPlacementPeakBytes=_lbBytes(currentPrimaryBytes+placement.regionReservedBytes);
      parameterAndRegionBytes=_lbBytes(currentPrimaryBytes+regionReserved);
    }else if(placement.decision==="reuse"||placement.decision==="existing"){
      parameterAndRegionBytes=_lbBytes(currentPrimaryBytes+regionGrowthBytes);
    }else _lbFail("unknown placement decision");
  }
  const kv=nativeDecoderKVWorkingSet(config,layerCount,contextLength,tokens);
  const existing=existingKVBytes??kv.currentReservedBytes;
  if(existing<kv.currentReservedBytes)_lbFail("existing KV accounting omits selected context");
  const peakKVBytes=_lbSum([existing,kv.maxAdditionalBytes]);
  const h=config.hiddenSize,d=config.headWidth,q=config.queryHeads*d;
  // Positional tables, token conversion, embedded rows kept by the caller,
  // previous hidden rows, Q/K/V exports, attention output, next hidden rows,
  // score row and final logits. This counts a conservative simultaneous
  // live payload, not allocations awaiting GC.
  const positionBytes=_lbBytes(tokens*d*4),tokenBytes=_lbBytes(tokens*8);
  const attentionOutputBytes=_lbBytes(tokens*q*4),attentionScratchBytes=_lbBytes((contextLength+tokens)*4);
  const layerBytes=Math.max(...layers.map(l=>_lbSum([l.projection.outputBytes,l.feedForward.outputBytes,attentionOutputBytes,attentionScratchBytes])));
  const hiddenBytes=_lbBytes(tokens*h*4);
  const transientBytes=_lbSum([positionBytes,tokenBytes,embedding.outputBytes,hiddenBytes,Math.max(layerBytes,head.outputBytes),_lbBytes(tokens*4)]);
  const executionPeakBytes=_lbSum([parameterAndRegionBytes,separateArenaBytes,peakKVBytes,transientBytes,memoBytes]);
  const placementPeakBytes=_lbSum([coldPlacementPeakBytes,existing,memoBytes]);
  const pinnedBytes=_lbBytes(disposableResources?.pinnedBytes??0);
  const peakBytes=_lbSum([Math.max(executionPeakBytes,placementPeakBytes),pinnedBytes]);
  const fixedPeakBytes=Math.max(executionPeakBytes-separateArenaBytes-memoBytes,placementPeakBytes-memoBytes);
  const cacheBudgetBytes=memoryBudgetBytes===undefined?disposableResources?.maxBytes:
    Math.min(disposableResources?.maxBytes??memoryBudgetBytes,Math.max(0,memoryBudgetBytes-fixedPeakBytes));
  const resourcePressure=disposableResources?{retainedBytes:disposableResources.estimatedBytes,pinnedBytes,
    configuredCacheBudgetBytes:disposableResources.configuredMaxBytes??disposableResources.maxBytes,
    cacheBudgetBytes,reclaimTargetBytes:Math.max(0,disposableResources.estimatedBytes-cacheBudgetBytes),
    fixedPeakBytes}:undefined;
  return {backend,execution,logits,tokens,contextLength,resultLength:contextLength+tokens,peakBytes,
    fits:memoryBudgetBytes===undefined||peakBytes<=memoryBudgetBytes,
    ...(memoryBudgetBytes===undefined?{}:{memoryBudgetBytes,headroomBytes:memoryBudgetBytes-peakBytes}),
    placement,...(resourcePressure?{resources:resourcePressure}:{}),bytes:{currentPrimaryBytes,parameterAndRegionBytes,coldPlacementPeakBytes,separateArenaBytes,residentScratchBytes,regionGrowthBytes,
      existingKVBytes:existing,additionalKVBytes:kv.maxAdditionalBytes,peakKVBytes,transientBytes,executionPeakBytes,placementPeakBytes,...(memoBytes?{memoReservationBytes:memoBytes}:{})},
    kv,layouts:[...unique.values()],parameterCopyBytesPerStep:_lbSum(plans.map(p=>p.parameterCopyBytes))};
}

// --- Merged from src/native-language-model.mjs (GS-CODE-RETIRE-ROOT-MJS-MASS-CLUSTER-R12) ---
// A preloaded language model is shared by all contexts in this MCP process.
// Adapters resolve local files at server startup; tools operate on token IDs
// and model handles rather than retransmitting weight arrays.
const version=JSON.parse(readFileSync(new URL("../package.json",import.meta.url),"utf8")).version;
const token=z.number().int().nonnegative(),revision=z.number().int().nonnegative().optional(),backend=z.enum(nativeLanguageBackendNames).optional();
const attentionBackend=z.enum(tensorBackendNames.filter(b=>!isTensorLinearBackend(b))).optional(),execution={backend,attentionBackend,execution:z.enum(["prepared","prepared-host","prepared-resident","dynamic"]).optional()};
export function createNativeLanguageModelMcpServer({model,tokenizer,source},{research}={}){
  if(tokenizer.vocabSize!==model.config.vocabSize)throw Error("GS tokenizer/model vocabulary mismatch");
  const {register,finish}=createGuidedMcpServer({name:"gs-code-native-language-model",version,mode:"language",
    instructions:"A resident language model has been loaded from explicit startup files. Discover its configuration, tokenize text, open and fork contexts, step only new token IDs or generate greedy text. Weights and prefix pages are shared in this process."});
  const contexts=new Map(),prefixCache=createNativeLanguagePrefixCache(model),memo=createNativeTensorMemo(),adaptiveMemo=createNativeTensorMemo({policy:"adaptive"});let serial=0;
  const selectMemo=value=>value==="auto"?adaptiveMemo:value?memo:undefined;
  const lookup=id=>{const c=contexts.get(id);if(!c)throw Error("GS language model: unknown context "+id);return c;};
  const save=c=>{const context="language-context:"+(++serial);contexts.set(context,c);return {context,state:c.describe()};};
  const handle={context:z.string(),expectedRevision:revision},memoryBudgetBytes=z.number().int().nonnegative().optional();
  const liveKV=()=>describeNativeLanguagePrefixStorage(prefixCache,[...contexts.values()]).payloadBytes;
  register("gs_language_model","Inspect the pretrained model, tokenize, and manage incremental token contexts.",{request:z.discriminatedUnion("op",[
    z.strictObject({op:z.literal("describe"),context:z.string().optional()}),
    z.strictObject({op:z.literal("tokenize"),text:z.string(),bos:z.boolean().optional(),eos:z.boolean().optional()}),
    z.strictObject({op:z.literal("detokenize"),tokens:z.array(token),previousToken:token.optional(),skipSpecial:z.boolean().optional()}),
    z.strictObject({op:z.literal("open")}),
    z.strictObject({op:z.literal("prefix-cache"),clear:z.boolean().optional()}),
    z.strictObject({op:z.literal("computation-cache"),clear:z.boolean().optional(),policy:z.enum(["eager","adaptive"]).optional()}),
    z.strictObject({op:z.literal("plan"),context:z.string().optional(),tokens:z.number().int().positive(),backend,execution:execution.execution,logits:z.enum(["last","all"]).optional(),memoryBudgetBytes,reuseComputations:z.union([z.boolean(),z.literal("auto")]).optional()}),
    z.strictObject({op:z.literal("step"),...handle,tokens:z.array(token),...execution,logits:z.enum(["last","all"]).optional(),includeLogits:z.boolean().optional(),memoryBudgetBytes,reuseComputations:z.union([z.boolean(),z.literal("auto")]).optional()}),
    z.strictObject({op:z.literal("fork"),...handle}),
    z.strictObject({op:z.literal("truncate"),...handle,length:z.number().int().nonnegative()}),
    z.strictObject({op:z.literal("release"),context:z.string()})
  ])},({request})=>{
    const {op,context,...args}=request;
    if(op==="describe"){
      if(context!==undefined)return {context,state:lookup(context).describe()};
      return {model,source,tokenizer:{schema:tokenizer.schema,identity:tokenizer.identity,vocabSize:tokenizer.vocabSize},
        contexts:[...contexts.keys()],parameterStorage:describeNativeLanguageModelParameterStorage(model),sharing:describeNativeLanguageModelSessions([...contexts.values()]),prefixCache:prefixCache.describe(),computationCache:memo.describe(),adaptiveComputationCache:adaptiveMemo.describe(),executionFeedback:describeNativeLanguageExecutionFeedback(model),resources:nativeResources.stats()};
    }
    if(op==="tokenize"){const {text,...options}=args;return {tokens:tokenizer.encode(text,options)};}
    if(op==="detokenize"){const {tokens,...options}=args;return {text:tokenizer.decode(tokens,options)};}
    if(op==="open")return save(createNativeLanguageModelSession(model));
    if(op==="prefix-cache")return args.clear?prefixCache.clear():prefixCache.describe();
    if(op==="computation-cache"){const cache=args.policy==="adaptive"?adaptiveMemo:memo;return args.clear?cache.clear():cache.describe();}
    if(op==="plan"){const {reuseComputations,...options}=args,request={...options,existingKVBytes:liveKV(),memo:selectMemo(reuseComputations)};return context===undefined?planNativeLanguageModelStep(model,request):lookup(context).plan(request);}
    const c=lookup(context);
    if(op==="step"){
      const {tokens,includeLogits,reuseComputations,...options}=args,result=c.step(tokens,{...options,memo:selectMemo(reuseComputations),...(options.memoryBudgetBytes===undefined?{}:{existingKVBytes:liveKV()})});
      const {data,...report}=result,last=data.subarray(data.length-model.config.vocabSize);
      return {context,...report,nextToken:last.some(Number.isNaN)?null:greedyNativeLanguageToken(last),
        ...(includeLogits?{logits:serializeNativeLanguageModelStep(result).data}:{})};
    }
    if(op==="fork")return save(c.fork(args));
    if(op==="truncate"){const {length,...options}=args;return {context,state:c.truncate(length,options)};}
    contexts.delete(context);return {context,released:true};
  },{stateful:true});
  register("gs_language_generate","Greedy text generation with exact common token prefix reuse in this resident model server.",
    {prompt:z.string(),maxNewTokens:z.number().int().nonnegative().optional(),stopTokens:z.array(token).optional(),...execution,memoryBudgetBytes,reusePrefix:z.boolean().optional(),reuseComputations:z.union([z.boolean(),z.literal("auto")]).optional()},
    ({prompt,reusePrefix=true,reuseComputations,...options})=>generateLlama2cText(model,tokenizer,prompt,{...options,memo:selectMemo(reuseComputations),
      ...(options.memoryBudgetBytes===undefined?(reusePrefix?{prefixCache}:{}):{prefixCache,reusePrefix,retainedContexts:[...contexts.values()]})}),{stateful:true});
  if(research)registerEvolutionTools(register,research);
  return finish({research});
}
export async function serveNativeLlama2c({checkpoint,tokenizerPath,weightFormat="fp32",groupSize,evolutionStore,catalog}){
  if(!tokenizerPath)throw Error("GS language model requires --tokenizer");
  const imported=importLlama2cCheckpoint(checkpoint,{weightFormat,...(groupSize===undefined?{}:{groupSize:Number(groupSize)})});
  const tokenizer=loadLlama2cTokenizer(tokenizerPath,imported.model.config.vocabSize),research=await openConfiguredEvolution({evolutionStore,catalog});
  return serveStdio(()=>createNativeLanguageModelMcpServer({...imported,tokenizer},{research}));
}

// GGUF hybrid models use the same language tools and transport. Token
// IDs are explicit until a native tokenizer for this architecture is bound.
export function createNativeGGUFLanguageMcpServer(model,{dispatchOptions,research,dispatcher:shared}={}){
  const dispatcher=shared??model.createDispatcher(dispatchOptions),geometry=model.describe(),vocabSize=geometry.wide.vocabSize,
    {register,finish}=createGuidedMcpServer({name:"gs-code-native-gguf-language-model",version,mode:"language-gguf",
      instructions:"One resident GGUF model executes independent token contexts through a shared dynamic batch queue. Use tokenizer IDs for this model. Concurrent compatible requests share causal computation and canonical state nodes; independent logical contexts retain their own revisions."});
  const contexts=new Map(),connection=new AbortController();let serial=0;
  const lookup=id=>{const s=contexts.get(id);if(!s)throw Error("GS language model: unknown context "+id);return s;};
  const save=s=>{const context="language-context:"+(++serial);contexts.set(context,s);return {context,state:s.describe()};};
  const route={backend:z.enum(tensorBackendNames).optional(),groupTokens:z.boolean().optional(),tileColumns:z.number().int().positive().optional(),
    reuseTransitions:z.boolean().optional()},
    handle={context:z.string(),expectedRevision:revision};
  register("gs_language_model","Inspect the shared GGUF dispatcher and manage independent incremental token contexts.",{request:z.discriminatedUnion("op",[
    z.strictObject({op:z.literal("describe"),context:z.string().optional()}),
    z.strictObject({op:z.literal("dispatch")}),
    z.strictObject({op:z.literal("prefix-cache"),clear:z.boolean().optional()}),
    z.strictObject({op:z.literal("open")}),
    z.strictObject({op:z.literal("step"),...handle,tokens:z.array(token).min(1),...route,logits:z.enum(["last","all"]).optional(),includeLogits:z.boolean().optional()}),
    z.strictObject({op:z.literal("fork"),...handle}),
    z.strictObject({op:z.literal("release"),context:z.string()})
  ])},async({request})=>{
    const {op,context,...args}=request;
    if(op==="dispatch")return dispatcher.describe();
    if(op==="prefix-cache")return args.clear?model.clearPrefixCache():model.describePrefixCache();
    if(op==="describe")return context===undefined?{model:model.describe(),contexts:[...contexts.keys()],
      dispatch:dispatcher.describe(),resources:nativeResources.stats(),tokenizer:{mode:"explicit-token-ids",vocabSize}}:{context,state:lookup(context).describe()};
    if(op==="open")return save(dispatcher.open());
    const session=lookup(context);
    if(op==="step"){
      const {tokens,includeLogits,...options}=args,r=await dispatcher.step(session,tokens,{...options,signal:connection.signal}),{data,...report}=r;
      return {context,...report,nextToken:greedyNativeLanguageToken(data.subarray(data.length-vocabSize)),
        ...(includeLogits?{logits:[...data]}:{})};
    }
    if(op==="fork")return save(dispatcher.fork(session,args));
    dispatcher.release(session);contexts.delete(context);return {context,released:true};
  },{stateful:true});
  register("gs_language_generate","Generate from model token IDs. Simultaneous compatible requests share the model's dynamic execution waves.",
    {promptTokens:z.array(token).min(1),maxNewTokens:z.number().int().nonnegative().optional(),stopTokens:z.array(token).optional(),reusePrefix:z.boolean().optional(),...route},
    ({promptTokens,...options})=>dispatcher.generate(promptTokens,{...options,signal:connection.signal}),{stateful:true});
  if(research)registerEvolutionTools(register,research);
  const server=finish({research}),previous=server.server.onclose;
  server.server.onclose=()=>{
    connection.abort();
    if(!dispatcher.describe().closed)for(const s of contexts.values())dispatcher.release(s);
    contexts.clear();if(!shared)dispatcher.close();previous?.();
  };
  return server;
}
export async function openSharedGGUFLanguage(model,{socket,dispatchOptions,research}={}){
  const {listenSharedMcpEndpoint}=await import("./mcp-stdio.mjs"),dispatcher=model.createDispatcher(dispatchOptions);
  try{
    const endpoint=await listenSharedMcpEndpoint({socket,factory:()=>createNativeGGUFLanguageMcpServer(model,{dispatcher,research})});
    let closed;
    return Object.freeze({address:endpoint.address,connections:endpoint.connections,describe:dispatcher.describe,
      close:()=>closed??=(async()=>{dispatcher.close();await endpoint.close();})()});
  }catch(error){dispatcher.close();throw error;}
}
export async function serveNativeGGUFLanguage({checkpoint,capacityBytes,resourceBudgetBytes,evolutionStore,catalog,socket,...dispatchOptions}){
  const {openNativeGGUFQwen4}=await import("./native-tensor-qwen4.mjs");
  const previous=nativeResources.budget(),local=capacityBytes===undefined?(resourceBudgetBytes===undefined?undefined:Number(resourceBudgetBytes)):Number(capacityBytes),
    budget=resourceBudgetBytes===undefined?(local===undefined?previous:previous+local):Number(resourceBudgetBytes);
  let model;
  try{
    nativeResources.setBudget(budget);
    model=openNativeGGUFQwen4(checkpoint,{capacityBytes:local,evolutionStore});
    const research=await openConfiguredEvolution({evolutionStore,catalog}),
      options=Object.fromEntries(Object.entries(dispatchOptions).map(([k,v])=>[k,Number(v)]));
    if(socket!==undefined){
      const {serveSharedMcpOwner}=await import("./mcp-stdio.mjs"),endpoint=await openSharedGGUFLanguage(model,{socket,dispatchOptions:options,research});
      const owner={close:async()=>{try{await endpoint.close();}finally{await model.close();nativeResources.setBudget(previous);}}};
      serveSharedMcpOwner(owner,"GS Code shared GGUF ready: "+endpoint.address);return owner;
    }
    const dispatcher=model.createDispatcher(options);
    const transport=serveStdio(()=>createNativeGGUFLanguageMcpServer(model,{dispatcher,research}));
    process.stdin.once("end",()=>{dispatcher.close();void model.close();nativeResources.setBudget(previous);});
    return transport;
  }catch(error){await model?.close();nativeResources.setBudget(previous);throw error;}
}

// --- Merged from src/native-llama2c.mjs (GS-CODE-RETIRE-ROOT-MJS-MASS-CLUSTER-R14) ---
// Import the published llama2.c legacy v0 binary checkpoint and tokenizer.
// The checkpoint is raw little-endian data, never a pickle or executable.
// All architecture/shape validation occurs before tensor allocation.
const _r14_0_fail=m=>{throw Error("GS llama2.c: "+m);},_r14_0_positive=x=>Number.isSafeInteger(x)&&x>0;
function sourceBuffer(source){return typeof source==="string"||source instanceof URL?readFileSync(source):Buffer.isBuffer(source)?source:_r14_0_fail("expected local binary path or Buffer");}
const digest=b=>createHash("sha256").update(b).digest("hex");
export function importLlama2cCheckpoint(source,{pageTokens=64,weightFormat="fp32",groupSize}={}){
  const bytes=sourceBuffer(source);
  if(bytes.length<28)_r14_0_fail("truncated legacy header");
  const [h,i,L,Q,K,signedV,T]=Array.from({length:7},(_,j)=>bytes.readInt32LE(j*4)),V=Math.abs(signedV),d=h/Q,kv=K*d,tied=signedV>0;
  if(![h,i,L,Q,K,V,T,d,kv,pageTokens].every(_r14_0_positive)||Q%K||d%2||V>2**24)_r14_0_fail("invalid legacy v0 dimensions");
  if(!["fp32",...packedTensorFormats].includes(weightFormat))_r14_0_fail("unsupported weight conversion");
  if(groupSize!==undefined&&(!["int8","int4"].includes(weightFormat)||!_r14_0_positive(groupSize)))_r14_0_fail("group size requires integer conversion");
  const B=BigInt,H=B(h),I=B(i),N=B(L),F=B(kv),W=B(V),context=B(T),head=B(d);
  const count=W*H+N*(2n*H+2n*H*H+2n*H*F+3n*H*I)+H+context*head+(tied?0n:W*H);
  if(28n+4n*count!==B(bytes.length))_r14_0_fail("checkpoint byte length does not match header");
  let pos=28;
  function read(n){
    const data=new Float32Array(n);
    for(let j=0;j<n;j++,pos+=4){const x=bytes.readFloatLE(pos);if(!Number.isFinite(x))_r14_0_fail("non-finite checkpoint parameter");data[j]=x;}
    return data;
  }
  function matrix(rows,cols,name){
    // Source linear layer is [out,in]; canonical GS matmul takes [in,out].
    const data=new Float32Array(rows*cols);
    for(let r=0;r<rows;r++)for(let c=0;c<cols;c++,pos+=4){
      const x=bytes.readFloatLE(pos);if(!Number.isFinite(x))_r14_0_fail("non-finite checkpoint parameter "+name);data[c*rows+r]=x;
    }
    return weightFormat==="fp32"?createNativeTensorParameter([cols,rows],data):packNativeTensorWeights(data,{shape:[cols,rows],format:weightFormat,...(groupSize===undefined?{}:{groupSize})});
  }
  const embedding=createNativeTensorParameter([V,h],read(V*h)),layers=Array.from({length:L},()=>({}));
  for(const p of layers)p.attentionNorm=read(h);
  for(const p of layers)p.wq=matrix(h,h,"wq");
  for(const p of layers)p.wk=matrix(kv,h,"wk");
  for(const p of layers)p.wv=matrix(kv,h,"wv");
  for(const p of layers)p.wo=matrix(h,h,"wo");
  for(const p of layers)p.ffnNorm=read(h);
  for(const p of layers)p.gate=matrix(i,h,"gate");
  for(const p of layers)p.down=matrix(h,i,"down");
  for(const p of layers)p.up=matrix(i,h,"up");
  const finalNorm=read(h);
  // Legacy exporters include two unused RoPE lookup tables. The shared
  // decoder computes rotary tables from the architecture's base at runtime.
  pos+=4*T*d;
  const classifier=tied?undefined:createNativeTensorParameter([V,h],read(V*h));
  if(pos!==bytes.length)_r14_0_fail("unexpected checkpoint trailing data");
  const config={hiddenSize:h,intermediateSize:i,queryHeads:Q,kvHeads:K,headWidth:d,
    vocabSize:V,maxSequenceLength:T,epsilon:1e-5,ropeTheta:10000,ropeLayout:"interleaved",pageTokens,bosToken:1,eosToken:2};
  const model=compileNativeLanguageModel({config,layers,embedding,finalNorm,classifier});
  return {model,source:{format:"llama2.c-v0-f32-le",sha256:digest(bytes),bytes:bytes.length,weightFormat,sourceTiedEmbeddings:tied},
    calibration:weightFormat==="fp32"?undefined:layers.map(p=>Object.fromEntries(Object.entries(p).filter(([,w])=>w.calibration).map(([name,w])=>[name,w.calibration])))};
}
export function loadLlama2cTokenizer(source,vocabSize){
  const bytes=sourceBuffer(source);
  if(!_r14_0_positive(vocabSize)||vocabSize<259||vocabSize>2**24||bytes.length<4+8*vocabSize)_r14_0_fail("invalid tokenizer dimensions");
  const max=bytes.readUInt32LE(0),pieces=[],scores=[],index=new Map();let pos=4;
  if(!_r14_0_positive(max)||max>bytes.length)_r14_0_fail("invalid tokenizer maximum piece size");
  for(let id=0;id<vocabSize;id++){
    if(pos+8>bytes.length)_r14_0_fail("truncated tokenizer entry");
    const score=bytes.readFloatLE(pos),length=bytes.readUInt32LE(pos+4);pos+=8;
    if(!Number.isFinite(score)||length>max||pos+length>bytes.length)_r14_0_fail("invalid tokenizer entry");
    const piece=Buffer.from(bytes.subarray(pos,pos+length));pos+=length;
    if(!piece.length||piece.includes(0))_r14_0_fail("invalid tokenizer piece");
    const key=piece.toString("latin1");
    if(index.has(key))_r14_0_fail("duplicate tokenizer piece");
    pieces.push(piece);scores.push(score);index.set(key,id);
  }
  if(pos!==bytes.length||!index.has(" "))_r14_0_fail("unexpected tokenizer bytes or missing dummy prefix");
  for(let b=0;b<256;b++){
    const hex=b.toString(16).toUpperCase().padStart(2,"0");
    if(pieces[b+3].toString()!=="<0x"+hex+">")_r14_0_fail("unsupported byte fallback vocabulary");
  }
  const ids=tokens=>{
    if(!Array.isArray(tokens)&&!(tokens instanceof Uint32Array)&&!(tokens instanceof Int32Array))_r14_0_fail("expected token IDs");
    for(const id of tokens)if(!Number.isSafeInteger(id)||id<0||id>=vocabSize)_r14_0_fail("token ID out of range");
    return tokens;
  };
  function encode(text,{bos=true,eos=false}={}){
    if(typeof text!=="string"||text.includes("\0")||typeof bos!=="boolean"||typeof eos!=="boolean")_r14_0_fail("invalid tokenizer input");
    const tokens=bos?[1]:[];
    if(text.length)tokens.push(index.get(" "));
    for(const char of text){
      const raw=Buffer.from(char,"utf8"),id=index.get(raw.toString("latin1"));
      if(id!==undefined)tokens.push(id);else for(const b of raw)tokens.push(b+3);
    }
    // A global score-ranked pair merge with deterministic leftmost ties,
    // matching the published tokenizer binary's BPE contract.
    for(;;){
      let best=-1,at=-1,score=-1e10;
      for(let i=0;i<tokens.length-1;i++){
        const key=pieces[tokens[i]].toString("latin1")+pieces[tokens[i+1]].toString("latin1"),candidate=index.get(key);
        if(candidate!==undefined&&scores[candidate]>score){best=candidate;at=i;score=scores[candidate];}
      }
      if(at<0)break;
      tokens.splice(at,2,best);
    }
    if(eos)tokens.push(2);return tokens;
  }
  function decode(tokens,{previousToken,skipSpecial=true}={}){
    const parts=[];let previous=previousToken;
    for(const id of ids(tokens)){
      if(skipSpecial&&(id===1||id===2)){previous=id;continue;}
      let piece=pieces[id];
      if(previous===1&&piece[0]===32)piece=piece.subarray(1);
      if(id>=3&&id<259)piece=Buffer.from([id-3]);
      parts.push(piece);previous=id;
    }
    // Join bytes before UTF-8 decoding; multi-byte characters can span tokens.
    return Buffer.concat(parts).toString("utf8");
  }
  return Object.freeze({schema:"gs-code/llama2c-tokenizer-v1",identity:digest(bytes),vocabSize,maxTokenBytes:max,bosToken:1,eosToken:2,encode,decode});
}
export function generateLlama2cText(model,tokenizer,prompt,options={}){
  if(tokenizer.vocabSize!==model.config.vocabSize)_r14_0_fail("tokenizer/model vocabulary mismatch");
  const result=generateNativeLanguageTokens(model,tokenizer.encode(prompt),options);
  return {...result,tokenizerIdentity:tokenizer.identity,prompt,
    text:tokenizer.decode([...result.promptTokens,...result.generatedTokens]),completion:tokenizer.decode(result.generatedTokens,{previousToken:result.promptTokens.at(-1)})};
}

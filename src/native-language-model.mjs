// Token-level execution composes the existing tensor graph, immutable
// parameters and resident decoder. Tied embeddings remain one row table;
// output projection consumes it in its original layout.
import {compileNativeTensor,createNativeTensorParameter,runNativeTensor,prepareNativeTensorExecution,planNativeTensorPreparedExecution,planNativeTensorWasmResidency,describeNativeTensorParameterStorage} from "./native-tensor.mjs";
import {compileNativeTensorDecoder,createNativeTensorDecoderSession,describeNativeTensorDecoderSessions,acquireNativeTensorDecoderWasmResidency,nativeTensorDecoderNormalizationParameter,planNativeTensorDecoderExecution} from "./native-tensor-decoder.mjs";
import {encodeTensorNumber} from "./native-tensor-numeric.mjs";
import {hashObject} from "./snapshot.mjs";
import {tensorBackendCapabilities,tensorBackendNames,isTensorLinearBackend} from "./native-tensor-backend.mjs";
import {createTensorExecutionFeedback,tensorDispatchHost} from "./native-tensor-dispatch.mjs";
import {planNativeLanguageWorkingSet,nativeDecoderKVWorkingSet} from "./native-language-budget.mjs";
import {nativeResources} from "./native-resources.mjs";
import {describeNativeTensorMemo,summarizeNativeTensorMemo} from "./native-tensor-memo.mjs";
const schema="gs-code/native-language-model-v1",models=new WeakMap(),sessions=new WeakMap();
export const nativeLanguageBackendNames=Object.freeze([...tensorBackendNames,"auto-measured"]);
const fail=m=>{throw new Error("GS language model: "+m);};
const positive=n=>Number.isSafeInteger(n)&&n>0;
export function compileNativeLanguageModel({config,layers,embedding,finalNorm,classifier}={}){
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
  models.set(model,{decoder,table,norm,head,unique,epsilon:nativeTensorDecoderNormalizationParameter(decoder),embedGraphs:new Map(),headGraphs:new Map(),prepared:new WeakMap()});return model;
}
function state(model){const s=models.get(model);if(!s)fail("expected compiled model");return s;}
function measuredRoutes(p,caps,execution){
  const hasPacked=p.unique.some(w=>w.schema==="gs-code/native-ggml-weights-v1"||w.schema==="gs-code/native-packed-weights-v1"),
    native=caps.supported.filter(b=>b==="cpu-avx2"||b==="cpu-avx512"),
    linear=hasPacked&&caps.supported.includes("wasm-hybrid")?"wasm-hybrid":caps.supported.includes("wasm-simd")?"wasm-simd":null;
  if(execution==="prepared-resident")return linear?[linear]:[];
  return ["auto",...native,...(linear?[linear]:[])];
}
function measuredExecution(p,caps,choices,scope,{execution,attentionBackend,memo,memoryBudgetBytes}={}){
  if(!choices.length)fail("no available measured execution route");
  const objective=process.env.GS_CODE_TENSOR_OBJECTIVE??"latency",
    memoInfo=memo===undefined?undefined:describeNativeTensorMemo(memo),
    key=JSON.stringify({...scope,execution,attentionBackend:attentionBackend??null,
      host:tensorDispatchHost(caps).identity,supported:caps.supported,
      threads:process.env.GS_CODE_TENSOR_THREADS??null,profile:process.env.GS_CODE_TENSOR_DISPATCH_PROFILE??null,
      memo:memoInfo?{policy:memoInfo.policy??"memo",maxBytes:memoInfo.maxBytes,maxEntries:memoInfo.maxEntries,warm:memoInfo.entries>0}:null,
      cacheBudget:nativeResources.budget(),memoryBudgetBytes:memoryBudgetBytes??null,resident:Boolean(p.wasmResidency)});
  const feedback=p.executionFeedback??=createTensorExecutionFeedback();
  return {feedback,ticket:feedback.acquire(key,choices,objective)};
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
export function planNativeLanguageMeasuredGeneration(model,{tokens,maxNewTokens=32,execution="prepared",memoryBudgetBytes,externalKVBytes=0,memo}={}){
  const c=model.config,p=state(model);
  if(!positive(tokens)||tokens>c.maxSequenceLength||!Number.isSafeInteger(maxNewTokens)||maxNewTokens<0||
    !Number.isSafeInteger(memoryBudgetBytes)||memoryBudgetBytes<0||!Number.isSafeInteger(externalKVBytes)||externalKVBytes<0)
    fail("invalid measured generation budget");
  const budget=Math.min(maxNewTokens,c.maxSequenceLength-tokens),decodeSteps=Math.max(0,budget-1);
  // Resident placement can grow the authoritative region during prefill;
  // leave that path to the existing step-by-step admission. No migration
  // or physical allocation is performed to compare candidates.
  if(execution==="prepared-resident")return {schema:"gs-code/native-language-generation-admission-v1",
    tokens,decodeSteps,execution,memoryBudgetBytes,externalKVBytes,candidates:[],eligible:[],strategy:"incremental-admission"};
  const plan=(rows,contextLength)=>{
    const current=nativeDecoderKVWorkingSet(c,model.layerCount,contextLength,rows).currentReservedBytes;
    return planNativeLanguageModelStep(model,{tokens:rows,contextLength,backend:"auto-measured",execution,
      memoryBudgetBytes,existingKVBytes:externalKVBytes+current,memo});
  };
  const prefill=plan(tokens,0),decode=decodeSteps?plan(1,tokens+decodeSteps-1):undefined;
  const candidates=measuredRoutes(p,tensorBackendCapabilities(),execution).map(backend=>{
    const a=prefill.candidates.find(x=>x.backend===backend),b=decode?.candidates.find(x=>x.backend===backend);
    const available=Boolean(a&&(!decode||b)),peakBytes=available?Math.max(a.peakBytes,b?.peakBytes??0):null;
    return {backend,execution,available,peakBytes,fits:available&&a.fits&&(!decode||b.fits),
      ...(a?{prefillPeakBytes:a.peakBytes}:{}),...(b?{lastDecodePeakBytes:b.peakBytes}:{}),
      ...(available?{}:{unavailable:[...prefill.unavailable,...(decode?.unavailable??[])].filter(x=>x.backend===backend)})};
  });
  const eligible=candidates.filter(x=>x.fits).map(x=>x.backend);
  return {schema:"gs-code/native-language-generation-admission-v1",tokens,decodeSteps,execution,memoryBudgetBytes,externalKVBytes,
    candidates,eligible,strategy:eligible.length?"coherent":"incremental-admission"};
}
// One coherent route for the entire ordinary generation. The callback
// executes the real request once and returns its actual model-step count.
// Benchmarking can inspect the same execution path without extra probes.
export function executeNativeLanguageMeasuredRequest(model,prompt,{maxNewTokens=32,stopTokens=[],execution="prepared",attentionBackend,prefixCache,memo,memoryBudgetBytes,externalKVBytes}={},execute){
  const ids=tokensOf(model,prompt),p=state(model),c=model.config;
  if(typeof execute!=="function"||!Number.isSafeInteger(maxNewTokens)||maxNewTokens<0||ids.length>c.maxSequenceLength||
    !Array.isArray(stopTokens)||stopTokens.some(t=>!Number.isSafeInteger(t)||t<0||t>=c.vocabSize))fail("invalid measured generation");
  if(!["prepared","prepared-host","prepared-resident","dynamic"].includes(execution))fail("invalid model execution strategy");
  const cache=prefixCache===undefined?undefined:prefixCaches.get(prefixCache);
  if(prefixCache!==undefined&&cache?.model!==model)fail("incompatible prefix cache model");
  const started=performance.now(),cpuStart=process.cpuUsage();
  const admission=memoryBudgetBytes===undefined?undefined:planNativeLanguageMeasuredGeneration(model,{tokens:ids.length,maxNewTokens,execution,memoryBudgetBytes,externalKVBytes,memo});
  if(admission&&!admission.eligible.length)return {result:execute("auto-measured",ids),admission};
  const caps=tensorBackendCapabilities(),choices=admission?.eligible??measuredRoutes(p,caps,execution);
  if(!choices.length)fail("no available measured execution route");
  const budget=Math.min(maxNewTokens,c.maxSequenceLength-ids.length),
    prefix=cache?.inspect(ids,{backend:"auto-measured",execution,attentionBackend});
  // A complete cached endpoint with at most one sampled token has no
  // physical model work to compare. Do not advance the learning clock.
  if(prefix?.exactHit&&budget<=1){
    return {result:execute(choices[0],ids),feedback:{route:choices[0],phase:"reuse",recorded:false}};
  }
  const {feedback,ticket}=measuredExecution(p,caps,choices,{scope:"generation",tokens:ids.length,maxNewTokens:budget,
    stopTokens:[...new Set(stopTokens)].sort((a,b)=>a-b),...(prefix?{prefix}:{}),...(admission?{externalKVBytes:admission.externalKVBytes}:{})},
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
const prefixCaches=new WeakMap(),measuredPrefixScope=Symbol("measured-prefix-scope");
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
  function prefill(tokens,options={},logicalOptions=options){
    const ids=tokensOf(model,tokens);
    if(ids.length>model.config.maxSequenceLength)fail("sequence capacity exceeded");
    const policy=prefixExecution(options),logical=logicalOptions===options?policy:prefixExecution(logicalOptions),
      {key,best,matched,skip,exact}=lookup(ids,logical);
    let session=skip?best.session.fork():createNativeLanguageModelSession(model),result;
    if(skip&&!exact)session.truncate(skip);
    if(exact){
      result={schema:"gs-code/native-language-model-step-v1",modelIdentity:model.identity,revision:session.describe().revision,
        length:ids.length,shape:[1,model.config.vocabSize],data:best.logits.slice(),
        metrics:{execution:policy.execution,newTokens:0,logitRows:0,parameterCopyBytes:0,parameterBytes:model.parameterBytes}};
    }else result=session.step(ids.subarray(skip),{...policy,memo:options.memo});
    requests++;
    if(skip){hits++;reusedTokens+=skip;touch(best);}
    if(exact)exactHits++;
    else retain(ids,session,result,key);
    return {session,result,cache:{matchedTokens:matched,reusedTokens:skip,computedTokens:ids.length-skip,exactHit:exact,
      eliminatedLayerRows:skip*model.layerCount,retained:describe()}};
  }
  // Only the private generation driver can use a different physical
  // route within the existing auto-measured numerical cache scope.
  const api=Object.freeze({describe,prefill:(tokens,options)=>prefill(tokens,options),clear(){entries.clear();return describe();}});
  prefixCaches.set(api,{model,inspect,prefill,storage:extra=>prefixStorage(entries,extra),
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
function* languageGeneration(session,c,prompt,{maxNewTokens=32,stopTokens=[],stepOptions={},prefillCache,[measuredPrefixScope]:prefixScope}={}){
  const ids=tokensOf({config:c},prompt);
  if(!Number.isSafeInteger(maxNewTokens)||maxNewTokens<0||ids.length>c.maxSequenceLength||
    !Array.isArray(stopTokens)||stopTokens.some(t=>!Number.isSafeInteger(t)||t<0||t>=c.vocabSize))fail("invalid generation configuration");
  const started=performance.now(),bounded=stepOptions.memoryBudgetBytes!==undefined;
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
  let prefill,prefillChunks=0,prefillParameterCopyBytes=0,prefillReadBytes=0,parameterUploadBytes=0,maxPlannedBytes=0,offset=0;
  function* stepWithBudget(tokens,selected){
    const options={...stepOptions};
    if(bounded){
      if(stepOptions.externalKVBytes!==undefined)options.existingKVBytes=stepOptions.externalKVBytes+session.describe().cache.reservedBytes;
      delete options.externalKVBytes;
      if(selected&&stepOptions.backend!=="auto-measured"){options.backend=selected.backend;options.execution=selected.execution;}
    }
    const r=yield {session,tokens,options};trackFeedback(r);trackPrefetch(r);
    if(r.metrics.memo)memoReport=summarizeNativeTensorMemo(stepOptions.memo,[memoReport,r.metrics.memo]);
    if(bounded)maxPlannedBytes=Math.max(maxPlannedBytes,r.metrics.memoryPlan.peakBytes);
    return r;
  };
  let prefixReuse;
  if(prefillCache&&!bounded){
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
        const existingKVBytes=stepOptions.externalKVBytes===undefined?undefined:stepOptions.externalKVBytes+session.describe().cache.reservedBytes;
        const plan=session.plan({tokens:n,backend:stepOptions.backend,execution:stepOptions.execution,memoryBudgetBytes:stepOptions.memoryBudgetBytes,existingKVBytes,memo:stepOptions.memo});
        if(plan.selected){selected=plan.selected;break;}
        if(n===1){const error=Error("GS language model: no prefill plan fits memory budget");error.code="GS_MODEL_MEMORY_BUDGET";error.plan=plan;throw error;}
        n=Math.max(1,Math.floor(n/2));
      }
    }
    prefill=yield* stepWithBudget(ids.subarray(offset,offset+n),selected);
    prefillChunks++;offset+=n;
    prefillParameterCopyBytes+=prefill.metrics.parameterCopyBytes??0;
    prefillReadBytes+=prefill.metrics.placement?.readBytes??0;
    parameterUploadBytes+=prefill.metrics.parameterUploadBytes??0;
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
      decodeReadBytes+=result.metrics.placement?.readBytes??0;decodeSteps++;projected++;
    }
  }
  if(reason==="limit"&&budget<maxNewTokens)reason="sequence-capacity";
  if(prefixReuse&&decodeSteps){
    // Retain only tokens actually evaluated. The final sampled token
    // normally has no KV state yet; never invent its checkpoint.
    const endpoint=new Uint32Array(ids.length+decodeSteps);
    endpoint.set(ids);endpoint.set(generated.slice(0,decodeSteps),ids.length);
    const saved=prefixCaches.get(prefillCache)?.retainGenerated(endpoint,session,result,prefixScope??stepOptions);
    prefixReuse={...prefixReuse,generatedCheckpointTokens:saved?endpoint.length:0,retained:prefillCache.describe()};
  }
  return {promptTokens:[...ids],generatedTokens:generated,reason,
    metrics:{prefillMs,decodeMs:performance.now()-begin,prefillTokens:ids.length,decodeSteps,logitRows:projected,
      ...(prefixReuse?{prefixReuse,computedPrefillTokens:prefixReuse.computedTokens}:{}),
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
export function generateNativeLanguageTokens(model,prompt,{maxNewTokens=32,backend="auto",attentionBackend,execution,memoryBudgetBytes,externalKVBytes,prefixCache,memo,stopTokens=[model.config.eosToken,model.config.bosToken]}={}){
  if(prefixCache!==undefined&&prefixCaches.get(prefixCache)?.model!==model)fail("incompatible prefix cache model");
  // Budgeted generation retains its existing adaptive chunk planner.
  // Account for cache payload conservatively but do not introduce a
  // different prefill path while the caller has an explicit working-set budget.
  if(prefixCache&&memoryBudgetBytes!==undefined)externalKVBytes=(externalKVBytes??0)+prefixCache.describe().payloadBytes;
  const coherent=backend==="auto-measured",bounded=memoryBudgetBytes!==undefined;
  const run=(route,ids=prompt)=>generateNativeLanguageSessionTokens(createNativeLanguageModelSession(model),model.config,ids,
    {maxNewTokens,stopTokens,prefillCache:prefixCache,...(coherent&&!bounded&&prefixCache?{[measuredPrefixScope]:{backend,attentionBackend,execution}}:{}),
      stepOptions:{backend:route,attentionBackend,execution:coherent&&route!=="auto-measured"?(execution??"prepared"):execution,memoryBudgetBytes,externalKVBytes,memo}});
  let generated;
  if(coherent){
    const measured=executeNativeLanguageMeasuredRequest(model,prompt,{maxNewTokens,stopTokens,execution,attentionBackend,
      prefixCache:bounded?undefined:prefixCache,memo,memoryBudgetBytes,externalKVBytes},run);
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

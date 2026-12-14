// Token-level execution composes the existing tensor graph, immutable
// parameters and resident decoder. Tied embeddings remain one row table;
// output projection consumes it in its original layout.
import {compileNativeTensor,createNativeTensorParameter,runNativeTensor,prepareNativeTensorExecution,describeNativeTensorParameterStorage} from "./native-tensor.mjs";
import {compileNativeTensorDecoder,createNativeTensorDecoderSession,describeNativeTensorDecoderSessions,acquireNativeTensorDecoderWasmResidency,nativeTensorDecoderNormalizationParameter} from "./native-tensor-decoder.mjs";
import {encodeTensorNumber} from "./native-tensor-numeric.mjs";
import {hashObject} from "./snapshot.mjs";
const schema="gs-code/native-language-model-v1",models=new WeakMap(),sessions=new WeakMap();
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
function step(s,tokens,{expectedRevision,backend="auto",attentionBackend=backend==="wasm-simd"?"auto":backend,logits="last",execution="prepared"}={}){
  check(s,expectedRevision);
  const model=s.model,c=model.config,p=state(model),ids=tokensOf(model,tokens),n=ids.length,h=c.hiddenSize,v=c.vocabSize;
  if(!["last","all"].includes(logits))fail("invalid logits demand");
  if(!["prepared","prepared-host","prepared-resident","dynamic"].includes(execution))fail("invalid model execution strategy");
  if(s.decoder.describe().length+n>c.maxSequenceLength)fail("sequence capacity exceeded");
  let wasmResidency,parameterUploadBytes=0,parameterPlacement;
  if(execution==="prepared-resident"){
    if(backend==="auto")backend="wasm-simd";
    if(backend!=="wasm-simd")fail("prepared-resident requires wasm-simd");
    if(!p.wasmResidency){
      const acquired=acquireNativeTensorDecoderWasmResidency(p.decoder,[p.table,p.norm,p.head]);
      p.wasmResidency=acquired.residency;parameterPlacement=acquired.placement;
      parameterUploadBytes=parameterPlacement.parameterUploadBytes;
    }
    wasmResidency=p.wasmResidency;
  }
  const tableColumns=p.table.schema==="gs-code/native-ggml-weights-v1",headColumns=p.head.schema==="gs-code/native-ggml-weights-v1";
  const embed=graph(p.embedGraphs,n,()=>`input table:f32(${p.table.shape.join(",")});input ids:f32(${n});output x=${tableColumns?"gather_columns":"gather_rows"}(table,ids);`);
  // A CPU gather reads only the requested rows from the resident table.
  const inputIds=Float32Array.from(ids);
  const embedding=execution!=="dynamic"?preparedGraph(p,embed,wasmResidency?"wasm-simd":"js",{table:p.table},execution!=="prepared-host",wasmResidency).run({ids:inputIds}):runNativeTensor(embed,{table:p.table,ids:inputIds},{backend:"js",outputFormat:"f32"});
  const staged=s.decoder.fork(),hidden=staged.step(embedding.outputs.x.data,{backend,attentionBackend,execution,wasmResidency});
  const rows=logits==="last"?1:n,values=rows===n?hidden.data:hidden.data.subarray((n-1)*h);
  const outGraph=graph(p.headGraphs,rows,()=>`input x:f32(${rows},${h});input norm:f32(${h});input eps:f32();input head:f32(${p.head.shape.join(",")});output y=${headColumns?"matmul":"matmul_rows"}(rmsnorm(x,norm,eps),head);`);
  const output=execution!=="dynamic"?preparedGraph(p,outGraph,backend,{norm:p.norm,eps:p.epsilon,head:p.head},execution!=="prepared-host",wasmResidency).run({x:values}):runNativeTensor(outGraph,{x:values,norm:p.norm,eps:p.epsilon,head:p.head},{backend,outputFormat:"f32"});
  s.decoder=staged;s.revision++;s.evaluatedTokenRows+=hidden.metrics.evaluatedLayerRows;
  return {schema:"gs-code/native-language-model-step-v1",modelIdentity:model.identity,revision:s.revision,
    length:staged.describe().length,shape:[rows,v],data:output.outputs.y.data,metrics:{execution,...(wasmResidency?{residency:wasmResidency.describe(),parameterUploadBytes,...(parameterPlacement?{parameterPlacement}:{})}:{}),newTokens:n,logitRows:rows,
      parameterCopyBytes:hidden.metrics.parameterCopyBytes+(embedding.metrics.residentParameters?.parameterCopyBytes??0)+(output.metrics.residentParameters?.parameterCopyBytes??0),
      embedding:embedding.metrics,decoder:hidden.metrics,head:output.metrics,parameterBytes:model.parameterBytes}};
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
// Generation is independent of the architecture that implements step().
export function generateNativeLanguageSessionTokens(session,c,prompt,{maxNewTokens=32,stopTokens=[],stepOptions={}}={}){
  const ids=tokensOf({config:c},prompt);
  if(!Number.isSafeInteger(maxNewTokens)||maxNewTokens<0||ids.length>c.maxSequenceLength||
    !Array.isArray(stopTokens)||stopTokens.some(t=>!Number.isSafeInteger(t)||t<0||t>=c.vocabSize))fail("invalid generation configuration");
  const started=performance.now(),prefill=session.step(ids,stepOptions),prefillMs=performance.now()-started;
  let result=prefill,reason="limit",decodeSteps=0,projected=1,decodeParameterCopyBytes=0,decodeReadBytes=0;const generated=[],stops=new Set(stopTokens),begin=performance.now();
  const budget=Math.min(maxNewTokens,c.maxSequenceLength-ids.length);
  for(let i=0;i<budget;i++){
    const next=greedyNativeLanguageToken(result.data);if(stops.has(next)){reason="stop-token";break;}
    generated.push(next);
    if(i+1<budget){result=session.step([next],stepOptions);decodeParameterCopyBytes+=result.metrics.parameterCopyBytes??0;decodeReadBytes+=result.metrics.placement?.readBytes??0;decodeSteps++;projected++;}
  }
  if(reason==="limit"&&budget<maxNewTokens)reason="sequence-capacity";
  return {promptTokens:[...ids],generatedTokens:generated,reason,
    metrics:{prefillMs,decodeMs:performance.now()-begin,prefillTokens:ids.length,decodeSteps,logitRows:projected,
      ...(prefill.metrics.parameterCopyBytes===undefined?{}:{prefillParameterCopyBytes:prefill.metrics.parameterCopyBytes,decodeParameterCopyBytes}),
      ...(prefill.metrics.placement?{prefillReadBytes:prefill.metrics.placement.readBytes,decodeReadBytes}:{}),
      parameterUploadBytes:prefill.metrics.parameterUploadBytes??0,...(result.metrics.residency?{residency:result.metrics.residency}:{})}};
}
export function generateNativeLanguageTokens(model,prompt,{maxNewTokens=32,backend="auto",attentionBackend,execution="prepared",stopTokens=[model.config.eosToken,model.config.bosToken]}={}){
  const generated=generateNativeLanguageSessionTokens(createNativeLanguageModelSession(model),model.config,prompt,{maxNewTokens,stopTokens,stepOptions:{backend,attentionBackend,execution}});
  return {schema:"gs-code/native-language-generation-v1",modelIdentity:model.identity,...generated,
    metrics:{execution,...generated.metrics,parameterBytes:model.parameterBytes}};
}

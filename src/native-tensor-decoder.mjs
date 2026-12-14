// Stateful Transformer decoder composition on the native tensor DAG and the
// shared resident KV cache. Parameter ownership belongs to the model, not to
// a context or a token. Each step evaluates only the newly supplied rows.
import {compileNativeTensor,createNativeTensorParameter,runNativeTensor,prepareNativeTensorExecution,planNativeTensorPreparedExecution,describeNativeTensorPreparedExecutions,acquireNativeTensorWasmResidency} from "./native-tensor.mjs";
import {createNativeTensorKVCache,describeNativeTensorKVCaches} from "./native-tensor-kv.mjs";
import {decodeTensorNumber,encodeTensorNumber} from "./native-tensor-numeric.mjs";
import {hashObject} from "./snapshot.mjs";
import {summarizeNativeTensorMemo} from "./native-tensor-memo.mjs";
const schema="gs-code/native-tensor-decoder-v1",f=Math.fround,models=new WeakMap(),sessions=new WeakMap();
const fail=m=>{throw new Error("GS decoder: "+m);};
const positive=n=>Number.isSafeInteger(n)&&n>0;
function configuration({hiddenSize,queryHeads,kvHeads=queryHeads,headWidth=hiddenSize/queryHeads,intermediateSize,
  epsilon=1e-5,ropeTheta=10000,ropeLayout="split-half",pageTokens=64,qkNorm=false}={}){
  if(typeof qkNorm!=="boolean"||![hiddenSize,queryHeads,kvHeads,headWidth,intermediateSize,pageTokens].every(positive)||
    queryHeads%kvHeads||headWidth%2||![queryHeads*headWidth,kvHeads*headWidth,hiddenSize*intermediateSize,
      hiddenSize*queryHeads*headWidth,hiddenSize*kvHeads*headWidth].every(n=>Number.isSafeInteger(n*4)))
    fail("invalid decoder dimensions");
  if(typeof epsilon!=="number"||!(f(epsilon)>0&&Number.isFinite(f(epsilon)))||
    typeof ropeTheta!=="number"||!(ropeTheta>0&&Number.isFinite(ropeTheta))||!["split-half","interleaved"].includes(ropeLayout))fail("invalid normalization or rotary parameters");
  return Object.freeze({hiddenSize,queryHeads,kvHeads,headWidth,intermediateSize,epsilon:f(epsilon),ropeTheta,ropeLayout,pageTokens,...(qkNorm?{qkNorm:true}:{})});
}
export function nativeTensorDecoderParameterShapes(config){
  const c=configuration(config),h=c.hiddenSize,q=c.queryHeads*c.headWidth,k=c.kvHeads*c.headWidth,i=c.intermediateSize;
  return Object.freeze(Object.fromEntries(Object.entries({
    attentionNorm:[h],wq:[h,q],wk:[h,k],wv:[h,k],wo:[q,h],
    ...(c.qkNorm?{qNorm:[c.headWidth],kNorm:[c.headWidth]}:{}),
    ffnNorm:[h],gate:[h,i],up:[h,i],down:[i,h]
  }).map(([name,shape])=>[name,Object.freeze(shape)])));
}
function getModel(model){const s=models.get(model);if(!s)fail("expected compiled decoder model");return s;}
export function compileNativeTensorDecoder({config,layers}={}){
  const c=configuration(config),shapes=nativeTensorDecoderParameterShapes(c),pool=new Map();
  if(!Array.isArray(layers)||!layers.length)fail("expected one or more decoder layers");
  const bindings=layers.map((layer,index)=>{
    if(!layer||typeof layer!=="object"||Array.isArray(layer)||Object.keys(layer).length!==Object.keys(shapes).length||
      Object.keys(shapes).some(name=>!Object.hasOwn(layer,name)))fail("invalid parameter bindings for layer "+index);
    return Object.freeze(Object.fromEntries(Object.entries(shapes).map(([name,shape])=>{
      const parameter=createNativeTensorParameter(shape,layer[name]),prior=pool.get(parameter.identity);
      if(prior)return [name,prior];
      pool.set(parameter.identity,parameter);return [name,parameter];
    })));
  });
  const parameters=Object.freeze(bindings.map(layer=>Object.freeze(Object.fromEntries(Object.entries(layer).map(([name,p])=>[name,p])))));
  // The identity includes the explicit physical conversion of every weight.
  // Page capacity is an execution layout and is not part of the mathematical
  // parameter identity; it is retained in the compiled model's configuration.
  const {pageTokens,ropeLayout,...semanticConfig}=c;
  // Retain existing split-half model identities; imported layouts are explicit.
  const identity=hashObject({schema,numericPolicy:ropeLayout==="split-half"?"ordered-f32-split-half-rope-swiglu-v1":"ordered-f32-interleaved-rope-swiglu-v1",config:semanticConfig,
    layers:parameters.map(layer=>Object.fromEntries(Object.entries(layer).map(([name,p])=>[name,p.identity])))});
  const unique=[...pool.values()],model=Object.freeze({schema,identity,config:c,layerCount:parameters.length,
    parameterBytes:unique.reduce((n,p)=>n+p.storageBytes,0),denseEquivalentBytes:unique.reduce((n,p)=>n+p.denseBytes,0),
    uniqueParameters:unique.length,parameters});
  models.set(model,{parameters,shapes,unique,epsilon:createNativeTensorParameter([],[c.epsilon]),frequency:Float64Array.from({length:c.headWidth/2},(_,i)=>c.ropeTheta**(-2*i/c.headWidth)),single:undefined,recent:undefined});
  return model;
}
const decl=(name,shape)=>"input "+name+":f32("+shape.join(",")+");";
function graphs(model,tokens,{cache=true}={}){
  const s=getModel(model),cached=tokens===1?s.single:s.recent;
  if(cached?.tokens===tokens)return cached;
  const c=model.config,h=c.hiddenSize,d=c.headWidth,q=c.queryHeads*d,shapes=s.shapes;
  const params=names=>names.map(n=>decl(n,shapes[n])).join(""),rope=c.ropeLayout==="interleaved"?"rotary_interleaved":"rotary";
  const qProjection=c.qkNorm?"rmsnorm_heads(matmul(z,wq),qNorm,eps)":"matmul(z,wq)";
  const kProjection=c.qkNorm?"rmsnorm_heads(matmul(z,wk),kNorm,eps)":"matmul(z,wk)";
  const pre=compileNativeTensor(decl("x",[tokens,h])+params(["attentionNorm","wq","wk","wv",...(c.qkNorm?["qNorm","kNorm"]:[])])+
    decl("cos",[tokens,d/2])+decl("sin",[tokens,d/2])+decl("eps",[])+
    "let z=rmsnorm(x,attentionNorm,eps);output q="+rope+"("+qProjection+",cos,sin);"+
    "output k="+rope+"("+kProjection+",cos,sin);output v=matmul(z,wv);");
  const post=compileNativeTensor(decl("x",[tokens,h])+decl("context",[tokens,q])+params(["wo","ffnNorm","gate","up","down"])+decl("eps",[])+
    "let residual=add(x,matmul(context,wo));let z=rmsnorm(residual,ffnNorm,eps);"+
    "output y=add(residual,matmul(mul(silu(matmul(z,gate)),matmul(z,up)),down));");
  const result=Object.freeze({tokens,pre,post,prepared:new Map(),residentPrepared:new WeakMap()});
  if(cache){if(tokens===1)s.single=result;else s.recent=result;}
  return result;
}
function layerBindings(model,p){
  const eps=getModel(model).epsilon;
  const pre=Object.fromEntries(["attentionNorm","wq","wk","wv",...(model.config.qkNorm?["qNorm","kNorm"]:[])].map(k=>[k,p[k]]));
  const post=Object.fromEntries(["wo","ffnNorm","gate","up","down"].map(k=>[k,p[k]]));
  return {pre:{...pre,eps},post:{...post,eps}};
}
export function planNativeTensorDecoderExecution(model,tokens,options={}){
  if(!positive(tokens))fail("invalid planned hidden rows");
  const {pre,post}=graphs(model,tokens,{cache:false}),layers=getModel(model).parameters;
  const plans=layers.map(p=>{
    const b=layerBindings(model,p);
    return {projection:planNativeTensorPreparedExecution(pre,b.pre,options),
      feedForward:planNativeTensorPreparedExecution(post,b.post,options)};
  });
  return plans;
}
function preparedLayers(model,graphs,backend,compileWasm,wasmResidency){
  let cache=graphs.prepared;
  if(wasmResidency){
    cache=graphs.residentPrepared.get(wasmResidency);
    if(!cache){cache=new Map();graphs.residentPrepared.set(wasmResidency,cache);}
  }
  const key=JSON.stringify([backend,compileWasm]);
  if(cache.has(key))return cache.get(key);
  const layers=getModel(model).parameters.map(p=>{
    const b=layerBindings(model,p);
    return {pre:prepareNativeTensorExecution(graphs.pre,b.pre,{backend,compileWasm,wasmResidency}),post:prepareNativeTensorExecution(graphs.post,b.post,{backend,compileWasm,wasmResidency})};
  });
  const executions=layers.flatMap(l=>[l.pre,l.post]);
  const result=wasmResidency?{layers,get storage(){return describeNativeTensorPreparedExecutions(executions);}}:
    {layers,storage:describeNativeTensorPreparedExecutions(executions)};
  cache.set(key,result);return result;
}
export function nativeTensorDecoderNormalizationParameter(model){return getModel(model).epsilon;}
export function acquireNativeTensorDecoderWasmResidency(model,extra=[],options){
  const s=getModel(model);
  return acquireNativeTensorWasmResidency([...s.unique,s.epsilon,...extra],options);
}
export function createNativeTensorDecoderWasmResidency(model,extra,options){return acquireNativeTensorDecoderWasmResidency(model,extra,options).residency;}
function positionalTables(model,start,tokens){
  const frequency=getModel(model).frequency,cos=new Float32Array(tokens*frequency.length),sin=new Float32Array(cos.length);
  for(let i=0;i<tokens;i++)for(let j=0;j<frequency.length;j++){
    const angle=(start+i)*frequency[j],index=i*frequency.length+j;
    cos[index]=f(Math.cos(angle));sin[index]=f(Math.sin(angle));
  }
  return {cos,sin};
}
function newCaches(model){
  const c=model.config;
  return Array.from({length:model.layerCount},(_,i)=>createNativeTensorKVCache({kvHeads:c.kvHeads,keyWidth:c.headWidth,
    pageTokens:c.pageTokens,scope:model.identity+":"+i}));
}
function check(s,expected){if(expected!==undefined&&s.revision!==expected)fail("stale revision");}
function describe(s){
  return {schema,modelIdentity:s.model.identity,length:s.length,revision:s.revision,layerCount:s.model.layerCount,
    parameterBytes:s.model.parameterBytes,denseEquivalentBytes:s.model.denseEquivalentBytes,
    cache:describeNativeTensorKVCaches(s.caches),layers:s.caches.map(c=>c.describe()),evaluatedTokenRows:s.evaluatedTokenRows};
}
function makeSession(model,caches=newCaches(model),length=0){
  const s={model,caches,length,revision:0,evaluatedTokenRows:0};
  const api=Object.freeze({
    describe:()=>describe(s),
    fork({expectedRevision}={}){
      check(s,expectedRevision);return makeSession(model,s.caches.map(cache=>cache.fork()),s.length);
    },
    truncate(length,{expectedRevision}={}){
      check(s,expectedRevision);
      if(!Number.isSafeInteger(length)||length<0||length>s.length)fail("invalid truncation length");
      if(length===s.length)return describe(s);
      const next=s.caches.map(cache=>{const fork=cache.fork();fork.truncate(length);return fork;});
      s.caches=next;s.length=length;s.revision++;return describe(s);
    },
    step(hidden,options){return step(s,hidden,options);}
  });
  sessions.set(api,s);return api;
}
export function createNativeTensorDecoderSession(model){getModel(model);return makeSession(model);}
export function describeNativeTensorDecoderSessions(handles){
  if(!Array.isArray(handles))fail("expected decoder sessions");
  const caches=[],parameters=new Set();let logicalParameterBytes=0;
  for(const handle of handles){
    const s=sessions.get(handle);if(!s)fail("unknown decoder session");
    caches.push(...s.caches);logicalParameterBytes+=s.model.parameterBytes;
    for(const p of getModel(s.model).unique)parameters.add(p);
  }
  const parameterBytes=[...parameters].reduce((n,p)=>n+p.storageBytes,0);
  return {sessions:handles.length,parameterBytes,logicalParameterBytes,sharedParameterSavingsBytes:logicalParameterBytes-parameterBytes,
    cache:describeNativeTensorKVCaches(caches)};
}
function step(s,hidden,{expectedRevision,backend="auto",attentionBackend=backend==="wasm-simd"?"auto":backend,execution="prepared",wasmResidency,memo}={}){
  check(s,expectedRevision);
  if(!["prepared","prepared-host","prepared-resident","dynamic"].includes(execution))fail("invalid decoder execution strategy");
  let parameterUploadBytes=0,parameterPlacement;
  if(execution==="prepared-resident"){
    if(backend==="auto")backend="wasm-simd";
    if(backend!=="wasm-simd")fail("prepared-resident requires wasm-simd");
    const modelState=getModel(s.model);
    if(!wasmResidency){
      if(!modelState.wasmResidency){
        const acquired=acquireNativeTensorDecoderWasmResidency(s.model);
        modelState.wasmResidency=acquired.residency;parameterPlacement=acquired.placement;
        parameterUploadBytes=parameterPlacement.parameterUploadBytes;
      }
      wasmResidency=modelState.wasmResidency;
    }
  }else if(wasmResidency!==undefined)fail("resident pool requires prepared-resident execution");
  const model=s.model,c=model.config,n=hidden?.length/c.hiddenSize;
  if(!(Array.isArray(hidden)||hidden instanceof Float32Array)||!positive(n)||
    !Number.isSafeInteger(s.length+n)||!Number.isSafeInteger(n*c.hiddenSize*4))fail("invalid hidden rows");
  let x=hidden instanceof Float32Array?hidden:Float32Array.from(hidden,decodeTensorNumber);
  const graphSet=graphs(model,n),{pre,post}=graphSet,tables=positionalTables(model,s.length,n),eps=[c.epsilon],staged=s.caches.map(cache=>cache.fork());
  const prepared=execution!=="dynamic"?preparedLayers(model,graphSet,backend,execution!=="prepared-host",wasmResidency):undefined;
  const perLayer=[];let qkvScalarProducts=0,postScalarProducts=0,parameterCopyBytes=0,packedMatmulCalls=0,scoreProducts=0,valueProducts=0;
  for(let l=0;l<model.layerCount;l++){
    const p=getModel(model).parameters[l];
    const projection=prepared?prepared.layers[l].pre.run({x,...tables},{memo}):runNativeTensor(pre,{x,attentionNorm:p.attentionNorm,wq:p.wq,wk:p.wk,wv:p.wv,...(c.qkNorm?{qNorm:p.qNorm,kNorm:p.kNorm}:{}),...tables,eps},{backend,outputFormat:"f32",memo});
    const {q,k,v}=projection.outputs;
    // Staged pages and results are committed only after all layers succeed.
    const att=staged[l].step(k.data,v.data,q.data,{queryHeads:c.queryHeads,backend:attentionBackend,maskMode:"prefix"});
    const feed=prepared?prepared.layers[l].post.run({x,context:att.attention.data},{memo}):runNativeTensor(post,{x,context:att.attention.data,wo:p.wo,ffnNorm:p.ffnNorm,gate:p.gate,up:p.up,down:p.down,eps},{backend,outputFormat:"f32",memo});
    x=feed.outputs.y.data;
    const a=projection.metrics,b=feed.metrics,t=att.attention.metrics;
    qkvScalarProducts+=a.matmulScalarProducts;postScalarProducts+=b.matmulScalarProducts;
    parameterCopyBytes+=(a.residentParameters?.parameterCopyBytes??0)+(b.residentParameters?.parameterCopyBytes??0);
    packedMatmulCalls+=(a.packedWeights?.matmulCalls??0)+(b.packedWeights?.matmulCalls??0);
    scoreProducts+=t.scoreProducts;valueProducts+=t.valueProducts;
    perLayer.push({projection:a,attention:t,feedForward:b});
  }
  s.caches=staged;s.length+=n;s.revision++;s.evaluatedTokenRows+=n*model.layerCount;
  return {schema:"gs-code/native-tensor-decoder-step-v1",modelIdentity:model.identity,revision:s.revision,
    length:s.length,shape:[n,c.hiddenSize],data:x,metrics:{execution,...(prepared?{preparedStorage:prepared.storage}:{}),...(wasmResidency?{residency:wasmResidency.describe(),parameterUploadBytes,...(parameterPlacement?{parameterPlacement}:{})}:{}),newTokens:n,evaluatedLayerRows:n*model.layerCount,
      qkvScalarProducts,postScalarProducts,scoreProducts,valueProducts,parameterCopyBytes,packedMatmulCalls,
      ...(memo===undefined?{}:{memo:summarizeNativeTensorMemo(memo,perLayer.flatMap(l=>[l.projection.memo,l.feedForward.memo]))}),
      parameterBytes:model.parameterBytes,cache:describeNativeTensorKVCaches(s.caches),perLayer,
      scope:"New hidden rows only; logical weight/cache storage, not process RSS."}};
}
export function serializeNativeTensorDecoderStep(result){return {...result,data:Array.from(result.data,encodeTensorNumber)};}

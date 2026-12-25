import {compileNativeTensorPLE,createNativeTensorPLESession,describeNativeTensorPLESessions,equalNativeTensorPLEStates} from "./native-tensor-ple.mjs";
import {readNativeTensorGGMLColumn} from "./native-tensor-packed.mjs";
import {hashObject} from "./snapshot.mjs";
import {compileNativeTensor,prepareNativeTensorExecution} from "./native-tensor.mjs";
import {createNativeTensorParameter} from "./native-tensor.mjs";
import {resolveNativeTensorWeight, decodeNativeTensorWeights} from "./native-tensor-packed.mjs";
import {decodeTensorNumber} from "./native-language-model.mjs";
// Architecture bindings for Qwen4's wide residual and PLE. All compact
// parameters and demanded embedding columns use the caller's GGUF cache.
const fail=m=>{throw new Error("GS Qwen4 wide: "+m);};
const positive=n=>Number.isSafeInteger(n)&&n>0;
const same=(a,b)=>a.length===b.length&&a.every((v,i)=>v===b[i]);
export function bindNativeGGUFQwen4Wide(source,cache){
  const meta=source.metadata,get=k=>meta["qwen4exp."+k],h=get("embedding_length"),streams=get("hyper_connection.count"),
    rank=get("hyper_connection.low_rank"),layerCount=get("block_count"),epsilon=get("attention.layer_norm_rms_epsilon"),maxLength=get("context_length");
  if(![h,streams,rank,layerCount,maxLength].every(positive))fail("invalid hyperconnection configuration");
  const mixer=compileNativeTensorHyperconnection({hiddenSize:h,streams,rank,epsilon}),
    head=compileNativeTensorHyperconnection({hiddenSize:h,streams,rank,epsilon,inject:false}),width=h*streams,
    descriptors=new Map(source.tensors.map(t=>[t.name,t]));
  const check=(name,shape)=>{
    const t=descriptors.get(name);
    if(!t||t.bytes===null||!same(t.dimensions,shape))fail("missing or incompatible parameter "+name);
    return t;
  };
  function mixerNames(layer,kind){
    if(kind==="head")return {norm:"output_hc_norm.weight",down:"output_hc_down.weight",up:"output_hc_up.weight"};
    if(!Number.isSafeInteger(layer)||layer<0||layer>=layerCount||!["attn","ffn"].includes(kind))fail("invalid mixer stage");
    const prefix="blk."+layer+".hc_"+kind;
    return {norm:prefix+"_norm.weight",down:prefix+"_down_inject.weight",up:prefix+"_up.weight"};
  }
  let mixerParameterBytes=0;
  function validateMixer(layer,kind){
    const names=mixerNames(layer,kind),model=kind==="head"?head:mixer;
    for(const [key,shape] of Object.entries(model.parameterShapes))mixerParameterBytes+=check(names[key],shape).bytes;
  }
  for(let l=0;l<layerCount;l++){validateMixer(l,"attn");validateMixer(l,"ffn");}
  validateMixer(null,"head");
  const tokenTable=descriptors.get("token_embd.weight"),vocabSize=tokenTable?.dimensions[1];
  if(!positive(vocabSize))fail("invalid vocabulary");
  check("token_embd.weight",[h,vocabSize]);
  const classifier=check(descriptors.has("output.weight")?"output.weight":"token_embd.weight",[h,vocabSize]),headGraphs=new Map();
  // Output vocabulary columns are independently computable. Select a
  // bounded tile from the shared cache rather than materializing a second
  // dense classifier. The original column order and dot contract remain.
  function projectLogits(hidden,{backend="auto",tileColumns=8192}={}){
    source.assertUnchanged();
    if(!classifier)fail("missing output classifier");
    if(!(hidden instanceof Float32Array)||!positive(hidden.length/h)||!positive(tileColumns))fail("invalid classifier input");
    const m=hidden.length/h,logits=new Float32Array(m*vocabSize),before=cache.describe();
    let tiles=0,packedCalls=0,parameterCopyBytes=0,materialized=0;
    for(let j=0;j<vocabSize;){
      const count=Math.min(tileColumns,vocabSize-j),key=m+":"+count;
      let graph=headGraphs.get(key);
      if(!graph){
        graph=compileNativeTensor("input x:f32("+m+","+h+");input w:f32("+h+","+count+");output logits=matmul(x,w);");
        headGraphs.set(key,graph);if(headGraphs.size>6)headGraphs.delete(headGraphs.keys().next().value);
      }
      const w=cache.get(classifier.name,{columns:[j,count]}),
        result=prepareNativeTensorExecution(graph,{w},{backend}).run({x:hidden}),data=result.outputs.logits.data;
      for(let i=0;i<m;i++)logits.set(data.subarray(i*count,(i+1)*count),i*vocabSize+j);
      packedCalls+=result.metrics.packedWeights?.matmulCalls??0;parameterCopyBytes+=result.metrics.residentParameters?.parameterCopyBytes??0;
      materialized+=result.metrics.packedWeights?.materializedInputs??0;tiles++;j+=count;
    }
    source.assertUnchanged();
    if(!logits.every(Number.isFinite))fail("nonfinite logits");
    return {data:logits,shape:[m,vocabSize],metrics:{tiles,tileColumns,classifierBytes:classifier.bytes,
      packedMatmulCalls:packedCalls,parameterCopyBytes,materializedPackedInputs:materialized,readBytes:cache.describe().readBytes-before.readBytes}};
  }
  const pleLayers=get("ple.layers")??[];
  if(!Array.isArray(pleLayers)||new Set(pleLayers).size!==pleLayers.length||
    pleLayers.some(l=>!Number.isSafeInteger(l)||l<0||l>=layerCount))fail("invalid PLE layers");
  const pleSet=new Set(pleLayers),pleSessions=new WeakMap();
  let ple=null,table=null,pleParameterBytes=0;
  const pleNames=l=>Object.fromEntries(Object.entries({key:"ple_key",value:"ple_value",normKey:"ple_norm_key",
    normQuery:"ple_norm_query",normConv:"ple_norm_conv",conv:"ple_conv1d"}).map(([key,name])=>[key,"blk."+l+"."+name+".weight"]));
  if(pleLayers.length){
    table=descriptors.get("per_layer_token_embd.weight");const headWidth=get("embedding_length_per_layer_input"),tableRows=table?.dimensions[1];
    check("per_layer_token_embd.weight",[headWidth,tableRows]);
    ple=compileNativeTensorPLE({hiddenSize:h,streams,ngramSize:get("ple.ngram_size"),headsPerNgram:get("ple.heads_per_ngram"),
      headWidth,convKernel:get("ple.conv_kernel"),epsilon,eosToken:get("ple.eos_token_id"),vocabSize,tableRows,
      multipliers:get("ple.layer_multipliers"),headOffsets:get("ple.head_offsets"),headVocabSizes:get("ple.head_vocab_sizes")});
    for(const layer of pleLayers){
      const names=pleNames(layer);
      for(const [key,shape] of Object.entries(ple.parameterShapes))pleParameterBytes+=check(names[key],shape).bytes;
    }
  }
  // The session is source-bound, and the source snapshot is rechecked on
  // every operation. This identity describes its table binding, not a
  // claimed whole-file cryptographic digest of the multi-GB table.
  const embeddingIdentity=table?hashObject({source:source.describe().shards,table}):null;
  const bindings=names=>Object.fromEntries(Object.entries(names).map(([key,name])=>[key,cache.get(name)]));
  function column(name,id){return readNativeTensorGGMLColumn(cache.get(name,{columns:[id,1]}),0);}
  function tokenIds(tokens){
    if(!(Array.isArray(tokens)||tokens instanceof Uint32Array)||!tokens.length||
      !tokens.every(t=>Number.isSafeInteger(t)&&t>=0&&t<vocabSize))fail("invalid token IDs");
    return tokens;
  }
  function wrapPLE(layer,session){
    const describe=()=>({...session.describe(),layer});
    const api=Object.freeze({
      describe,exportState(){source.assertUnchanged();return {...session.exportState(),layer};},
      fork(options){source.assertUnchanged();return wrapPLE(layer,session.fork(options));},
      restore(other,options){
        source.assertUnchanged();const saved=pleSessions.get(other);if(!saved||saved.layer!==layer)fail("incompatible PLE checkpoint");
        session.restore(saved.session,options);return describe();
      },
      step(residual,tokens,{backend="auto",expectedRevision}={}){
        source.assertUnchanged();tokenIds(tokens);
        const prior=session.describe();
        if(prior.length+tokens.length>maxLength)fail("context length exceeded");
        if(expectedRevision!==undefined&&expectedRevision!==prior.revision)fail("stale revision");
        const before=cache.describe(),staged=session.fork(),params=bindings(pleNames(layer));
        const rowBefore=cache.describe(),result=staged.step(residual,tokens,params,{backend,embeddingIdentity,
          loadRow:id=>column(table.name,id)});
        source.assertUnchanged();const after=cache.describe(),now=session.restore(staged,{expectedRevision:prior.revision});
        return {...result,layer,length:now.length,revision:now.revision,metrics:{...result.metrics,
          embeddingTableBytes:table.bytes,embeddingReadBytes:after.readBytes-rowBefore.readBytes,
          placement:Object.fromEntries(["hits","misses","readBytes","evictions","bypasses"].map(k=>[k,after[k]-before[k]])),
          residentParameterBytes:after.residentBytes,capacityBytes:after.capacityBytes}};
      }
    });pleSessions.set(api,{layer,session});return api;
  }
  return Object.freeze({
    describe:()=>({hiddenSize:h,streams,rank,width,vocabSize,mixerCount:2*layerCount+1,mixerParameterBytes,classifierBytes:classifier?.bytes??null,
      ple:ple?{layers:[...pleLayers],config:ple.config,tableBytes:table.bytes,parameterBytes:pleParameterBytes,
        stateBytes:ple.stateBytes*pleLayers.length}:null}),
    projectLogits,
    staticMatrices(layer){
      return [...Object.values(mixerNames(layer,"attn")),...Object.values(mixerNames(layer,"ffn")),
        ...(pleSet.has(layer)?Object.values(pleNames(layer)):[])];
    },
    embed(tokens){
      source.assertUnchanged();tokenIds(tokens);
      const data=new Float32Array(tokens.length*width),memo=new Map();
      for(let i=0;i<tokens.length;i++){
        const id=tokens[i];let row=memo.get(id);
        if(!row){row=column("token_embd.weight",id);memo.set(id,row);}
        for(let s=0;s<streams;s++)data.set(row,i*width+s*h);
      }
      source.assertUnchanged();return {shape:[tokens.length,width],data};
    },
    mix(layer,kind,residual,options){
      source.assertUnchanged();const result=runNativeTensorHyperconnection(kind==="head"?head:mixer,residual,bindings(mixerNames(layer,kind)),options);
      source.assertUnchanged();return result;
    },
    combine(residual,block,injection){return combineNativeTensorHyperconnection(mixer,residual,block,injection);},
    hasPLE(layer){return pleSet.has(layer);},
    pleSession(layer){source.assertUnchanged();if(!pleSet.has(layer))fail("not a PLE layer");return wrapPLE(layer,createNativeTensorPLESession(ple));},
    equalPLEStates(a,b){
      source.assertUnchanged();const x=pleSessions.get(a),y=pleSessions.get(b);
      if(!x||!y)fail("unknown PLE session");
      return x.layer===y.layer&&equalNativeTensorPLEStates(x.session,y.session);
    },
    describePLESessions(list){
      source.assertUnchanged();if(!Array.isArray(list))fail("expected PLE sessions");
      return describeNativeTensorPLESessions(list.map(h=>{const s=pleSessions.get(h);if(!s)fail("unknown PLE session");return s.session;}));
    }
  });
}

// --- merged from src/native-tensor-hyperconnection.mjs (R10) ---
// Low-rank gated stream composition. Projection arithmetic remains in
// the common tensor graph and original-layout compact parameter executor.
const _hcF=Math.fround,_hcOwned=new WeakMap();
const _hcFail=m=>{throw new Error("GS hyperconnection: "+m);};
const _hcPos=n=>Number.isSafeInteger(n)&&n>0;
const _hcChecked=n=>{if(!Number.isSafeInteger(n*4)||n<0)_hcFail("shape overflow");return n;};
const _hcDecl=(name,shape)=>"input "+name+":f32("+shape.join(",")+");";
const _hcSigmoid=x=>_hcF(1/_hcF(1+_hcF(Math.exp(-x))));
export function compileNativeTensorHyperconnection({hiddenSize,streams,rank,inject=true,epsilon=1e-6}={}){
  if(![hiddenSize,streams,rank].every(_hcPos)||typeof inject!=="boolean"||typeof epsilon!=="number"||
    !(_hcF(epsilon)>0&&Number.isFinite(_hcF(epsilon))))_hcFail("invalid configuration");
  const width=_hcChecked(hiddenSize*streams),projectionWidth=_hcChecked(rank+(inject?streams:0));
  _hcChecked(width*projectionWidth);_hcChecked(rank*width);
  const config=Object.freeze({hiddenSize,streams,rank,inject,epsilon:_hcF(epsilon),width,projectionWidth,inverseStreams:_hcF(1/streams)});
  const parameterShapes=Object.freeze({norm:Object.freeze([width]),down:Object.freeze([width,projectionWidth]),up:Object.freeze([rank,width])});
  const schema="gs-code/native-tensor-hyperconnection-v1",numericPolicy="ordered-f32-grouped-rms-low-rank-sigmoid-injection-v1";
  const model=Object.freeze({schema,config,parameterShapes,numericPolicy,semanticHash:hashObject({schema,config,numericPolicy})});
  _hcOwned.set(model,{graphs:new Map(),ones:createNativeTensorParameter([hiddenSize],new Float32Array(hiddenSize).fill(1))});return model;
}
function state(model){const s=_hcOwned.get(model);if(!s)_hcFail("expected compiled mixer");return s;}
function graphs(model,m){
  const cache=state(model).graphs,c=model.config;
  if(cache.has(m)){const pair=cache.get(m);cache.delete(m);cache.set(m,pair);return pair;}
  const pre=compileNativeTensor(_hcDecl("x",[m,c.width])+_hcDecl("ones",[c.hiddenSize])+_hcDecl("norm",[c.width])+_hcDecl("eps",[])+
    _hcDecl("down",[c.width,c.projectionWidth])+"let xn=mul(rmsnorm_heads(x,ones,eps),norm);output normalized=xn;output projected=matmul(xn,down);");
  const post=compileNativeTensor(_hcDecl("xn",[m,c.width])+_hcDecl("lo",[m,c.rank])+_hcDecl("up",[c.rank,c.width])+_hcDecl("inv",[])+
    "output gated=mul(xn,sigmoid(matmul(silu(mul(lo,inv)),up)));");
  const pair={pre,post};cache.set(m,pair);if(cache.size>4)cache.delete(cache.keys().next().value);return pair;
}
function rows(value,width){
  if(!(value instanceof Float32Array||Array.isArray(value))||!_hcPos(value.length/width))_hcFail("invalid hidden rows");
  const x=value instanceof Float32Array?value:Float32Array.from(value,decodeTensorNumber);
  if(!x.every(Number.isFinite))_hcFail("nonfinite hidden rows");return x;
}
function split(c,projected,m){
  if(!c.inject)return {lo:projected,injection:null,copyBytes:0};
  if(m===1)return {lo:projected.subarray(0,c.rank),injection:projected.subarray(c.rank),copyBytes:0};
  const lo=new Float32Array(m*c.rank),injection=new Float32Array(m*c.streams);
  for(let i=0;i<m;i++){
    const p=i*c.projectionWidth;
    lo.set(projected.subarray(p,p+c.rank),i*c.rank);
    injection.set(projected.subarray(p+c.rank,p+c.projectionWidth),i*c.streams);
  }
  return {lo,injection,copyBytes:lo.byteLength+injection.byteLength};
}
export function runNativeTensorHyperconnection(model,residual,bindings,{backend="auto"}={}){
  const s=state(model),c=model.config,shape=model.parameterShapes,x=rows(residual,c.width),m=x.length/c.width;
  if(!bindings||Object.keys(bindings).length!==3||["norm","down","up"].some(k=>!Object.hasOwn(bindings,k)))_hcFail("invalid parameter bindings");
  let norm=bindings.norm;
  const packedNorm=resolveNativeTensorWeight(norm);
  if(packedNorm){if(packedNorm.shape[0]!==c.width||packedNorm.shape[1]!==1)_hcFail("invalid norm shape");norm=decodeNativeTensorWeights(packedNorm);}
  const p={norm:createNativeTensorParameter(shape.norm,norm),down:createNativeTensorParameter(shape.down,bindings.down),up:createNativeTensorParameter(shape.up,bindings.up)};
  const {pre,post}=graphs(model,m);
  const a=prepareNativeTensorExecution(pre,{ones:s.ones,norm:p.norm,eps:[c.epsilon],down:p.down},{backend}).run({x});
  const parts=split(c,a.outputs.projected.data,m);
  const b=prepareNativeTensorExecution(post,{up:p.up,inv:[c.inverseStreams]},{backend}).run({xn:a.outputs.normalized.data,lo:parts.lo});
  const gated=b.outputs.gated.data,mixed=new Float32Array(m*c.hiddenSize);
  for(let i=0;i<m;i++)for(let j=0;j<c.hiddenSize;j++){
    let sum=0;for(let t=0;t<c.streams;t++)sum=_hcF(sum+gated[i*c.width+t*c.hiddenSize+j]);
    mixed[i*c.hiddenSize+j]=_hcF(sum*c.inverseStreams);
  }
  if(!mixed.every(Number.isFinite)||parts.injection&&!parts.injection.every(Number.isFinite))_hcFail("nonfinite mixer result");
  return {schema:"gs-code/native-tensor-hyperconnection-result-v1",semanticHash:model.semanticHash,shape:[m,c.hiddenSize],
    data:mixed,injection:parts.injection,injectionShape:c.inject?[m,c.streams]:null,
    metrics:{rows:m,streams:c.streams,rank:c.rank,mergedProjection:c.inject,projectionSplitCopyBytes:parts.copyBytes,
      packedMatmulCalls:(a.metrics.packedWeights?.matmulCalls??0)+(b.metrics.packedWeights?.matmulCalls??0),
      materializedPackedInputs:(a.metrics.packedWeights?.materializedInputs??0)+(b.metrics.packedWeights?.materializedInputs??0),
      parameterCopyBytes:(a.metrics.residentParameters?.parameterCopyBytes??0)+(b.metrics.residentParameters?.parameterCopyBytes??0),
      projection:a.metrics,gating:b.metrics}};
}
export function combineNativeTensorHyperconnection(model,residual,block,injection){
  state(model);const c=model.config;
  if(!c.inject)_hcFail("output mixer has no injection");
  const x=rows(residual,c.width),b=rows(block,c.hiddenSize),p=rows(injection,c.streams),m=x.length/c.width;
  if(b.length!==m*c.hiddenSize||p.length!==m*c.streams)_hcFail("row count mismatch");
  const out=new Float32Array(x.length);
  for(let i=0;i<m;i++)for(let s=0;s<c.streams;s++){
    const w=_hcF(2*_hcSigmoid(_hcF(p[i*c.streams+s]*c.inverseStreams))),offset=i*c.width+s*c.hiddenSize;
    for(let j=0;j<c.hiddenSize;j++)out[offset+j]=_hcF(x[offset+j]+_hcF(b[i*c.hiddenSize+j]*w));
  }
  if(!out.every(Number.isFinite))_hcFail("nonfinite residual output");return out;
}

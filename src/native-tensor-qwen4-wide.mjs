import { readNativeTensorGGMLColumn, resolveNativeTensorWeight, decodeNativeTensorWeights } from './native-tensor-packed.mjs';
import { hashObject } from './snapshot.mjs';
import { compileNativeTensor, prepareNativeTensorExecution, createNativeTensorParameter } from './native-tensor.mjs';
import { decodeTensorNumber, equalNativeTensorBits } from './native-language-model.mjs';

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

// --- Merged from src/native-tensor-qwen4-wide.mjs (GS-CODE-RETIRE-ROOT-MJS-MASS-CLUSTER-R13) ---
// Hashed per-layer embeddings (PLE): exact uint64 n-gram lookup, compact
// row demand, gated grouped projections and fixed-size dilated history.
const f=Math.fround,models=new WeakMap(),sessions=new WeakMap();
const _r13g1_fail=m=>{throw new Error("GS PLE: "+m);};
const _r13g1_positive=n=>Number.isSafeInteger(n)&&n>0;
const checked=n=>{if(!Number.isSafeInteger(n*4)||n<0)_r13g1_fail("shape overflow");return n;};
const size=a=>a.reduce((x,y)=>x*y,1);
const decl=(name,shape)=>"input "+name+":f32("+shape.join(",")+");";
const _r13g1_same=(a,b)=>a.length===b.length&&a.every((v,i)=>v===b[i]);
const sigmoid=x=>f(1/f(1+f(Math.exp(-x))));
const silu=x=>f(x/f(1+f(Math.exp(-x))));
function uint64(x){
  if(!(typeof x==="bigint"||typeof x==="number"&&Number.isSafeInteger(x)||typeof x==="string"&&/^\d+$/.test(x)))_r13g1_fail("invalid uint64 multiplier");
  const n=BigInt(x);if(n<0n||n>0xffffffffffffffffn)_r13g1_fail("invalid uint64 multiplier");return n;
}
export function compileNativeTensorPLE({hiddenSize,streams,ngramSize,headsPerNgram,headWidth,convKernel,epsilon=1e-6,
  eosToken,vocabSize,tableRows,multipliers,headOffsets,headVocabSizes}={}){
  if(![hiddenSize,streams,ngramSize,headsPerNgram,headWidth,convKernel,vocabSize,tableRows].every(_r13g1_positive)||
    ngramSize<2||vocabSize>2**32||tableRows>2**32||!Number.isSafeInteger(eosToken)||eosToken<0||eosToken>=vocabSize||
    typeof epsilon!=="number"||!(f(epsilon)>0&&Number.isFinite(f(epsilon))))_r13g1_fail("invalid configuration");
  const heads=checked((ngramSize-1)*headsPerNgram),embeddingWidth=checked(heads*headWidth),width=checked(hiddenSize*streams),
    historyRows=checked((convKernel-1)*ngramSize);
  checked(embeddingWidth*width);checked(embeddingWidth*hiddenSize);checked(width*historyRows);checked(width*convKernel);
  if(!Array.isArray(multipliers)||multipliers.length!==ngramSize||!Array.isArray(headOffsets)||!Array.isArray(headVocabSizes)||
    headOffsets.length!==heads||headVocabSizes.length!==heads||
    headOffsets.some((x,i)=>!Number.isSafeInteger(x)||x<0||!_r13g1_positive(headVocabSizes[i])||x>tableRows-headVocabSizes[i]))_r13g1_fail("invalid hash geometry");
  const mult=multipliers.map(uint64),config=Object.freeze({hiddenSize,streams,ngramSize,headsPerNgram,headWidth,convKernel,epsilon:f(epsilon),
    eosToken,vocabSize,tableRows,heads,embeddingWidth,width,historyRows,multipliers:Object.freeze(mult.map(String)),
    headOffsets:Object.freeze([...headOffsets]),headVocabSizes:Object.freeze([...headVocabSizes])});
  const parameterShapes=Object.freeze(Object.fromEntries(Object.entries({key:[embeddingWidth,width],value:[embeddingWidth,hiddenSize],
    normKey:[width],normQuery:[width],normConv:[width],conv:[convKernel,width]}).map(([n,s])=>[n,Object.freeze(s)])));
  const schema="gs-code/native-tensor-ple-v1",numericPolicy="uint64-xor-ngram-ordered-f32-gated-dilated-v1";
  const model=Object.freeze({schema,config,parameterShapes,numericPolicy,semanticHash:hashObject({schema,config,numericPolicy}),
    stateBytes:historyRows*width*4+(ngramSize-1)*4});
  models.set(model,{mult,graphs:new Map(),convModels:new Map(),ones:createNativeTensorParameter([hiddenSize],new Float32Array(hiddenSize).fill(1))});
  return model;
}
function modelState(model){const s=models.get(model);if(!s)_r13g1_fail("expected compiled PLE");return s;}
function validTokens(tokens,c){
  if(!(Array.isArray(tokens)||tokens instanceof Uint32Array)||!tokens.length||
    !tokens.every(t=>Number.isSafeInteger(t)&&t>=0&&t<c.vocabSize))_r13g1_fail("invalid token IDs");
  return tokens;
}
export function hashNativeTensorPLE(model,tokens,prior=[]){
  const {mult}=modelState(model),c=model.config;
  validTokens(tokens,c);
  if(!(Array.isArray(prior)||prior instanceof Uint32Array)||prior.length>=c.ngramSize||
    !prior.every(t=>Number.isSafeInteger(t)&&t>=0&&t<c.vocabSize))_r13g1_fail("invalid token history");
  checked(tokens.length*c.heads);
  const ids=new Uint32Array(tokens.length*c.heads),tail=Array.from(prior);
  for(let i=0;i<tokens.length;i++){
    let mixed=BigInt.asUintN(64,BigInt(tokens[i])*mult[0]),cut=false;
    for(let j=1;j<c.ngramSize;j++){
      const token=cut||j>tail.length?c.eosToken:tail[tail.length-j];
      if(token===c.eosToken)cut=true;
      mixed^=BigInt.asUintN(64,BigInt(token)*mult[j]);
      const base=(j-1)*c.headsPerNgram;
      for(let g=0;g<c.headsPerNgram;g++){
        const h=base+g;ids[i*c.heads+h]=c.headOffsets[h]+Number(mixed%BigInt(c.headVocabSizes[h]));
      }
    }
    tail.push(tokens[i]);if(tail.length>=c.ngramSize)tail.shift();
  }
  return {ids,tail:Uint32Array.from(tail),shape:[tokens.length,c.heads]};
}
function _r13g1_graphs(model,m){
  const s=modelState(model),c=model.config,cache=s.graphs;
  if(cache.has(m)){const pair=cache.get(m);cache.delete(m);cache.set(m,pair);return pair;}
  const dims=[m,c.width],normal=decl("ones",[c.hiddenSize])+decl("eps",[]),
    pre=compileNativeTensor(decl("x",dims)+decl("emb",[m,c.embeddingWidth])+normal+
      decl("key",model.parameterShapes.key)+decl("value",model.parameterShapes.value)+decl("nk",[c.width])+decl("nq",[c.width])+
      "output keyNorm=mul(rmsnorm_heads(matmul(emb,key),ones,eps),nk);output queryNorm=mul(rmsnorm_heads(x,ones,eps),nq);output valueOut=matmul(emb,value);"),
    conv=compileNativeTensor(decl("gated",dims)+normal+decl("norm",[c.width])+"output convInput=mul(rmsnorm_heads(gated,ones,eps),norm);");
  const pair={pre,conv};cache.set(m,pair);if(cache.size>4)cache.delete(cache.keys().next().value);return pair;
}
function bind(model,bindings,embeddingIdentity){
  if(typeof embeddingIdentity!=="string"||!embeddingIdentity||
    !bindings||Object.keys(bindings).length!==Object.keys(model.parameterShapes).length||
    Object.keys(model.parameterShapes).some(n=>!Object.hasOwn(bindings,n)))_r13g1_fail("invalid parameter bindings");
  const p={},ids={};
  for(const [name,shape] of Object.entries(model.parameterShapes)){
    let v=bindings[name],packed=resolveNativeTensorWeight(v);
    if(packed&&shape.length===1){
      if(!_r13g1_same(packed.shape,[shape[0],1]))_r13g1_fail("invalid "+name+" shape");v=decodeNativeTensorWeights(packed);
    }
    p[name]=createNativeTensorParameter(shape,v);ids[name]=packed?.identity??p[name].identity;
  }
  return {p,identity:hashObject({model:model.semanticHash,embeddingIdentity,parameters:ids}),convIdentity:ids.conv};
}
function convModel(model,bindings,identity){
  const s=modelState(model),c=model.config,cache=s.convModels;
  if(cache.has(identity)){const found=cache.get(identity).deref();if(found)return found;cache.delete(identity);}
  let v=bindings.conv,packed=resolveNativeTensorWeight(v);
  if(packed)v=decodeNativeTensorWeights(packed);
  if(!(Array.isArray(v)||v instanceof Float32Array)||v.length!==size(model.parameterShapes.conv))_r13g1_fail("invalid convolution weights");
  const compiled=compileNativeTensorCausalConv({channels:c.width,taps:c.convKernel,dilation:c.ngramSize,weights:v});
  cache.set(identity,new WeakRef(compiled));if(cache.size>8)cache.delete(cache.keys().next().value);return compiled;
}
function makeSession(model,current,length=0){
  const s={model,current,length,revision:0},c=model.config;
  const check=expected=>{if(expected!==undefined&&expected!==s.revision)_r13g1_fail("stale revision");};
  const api=Object.freeze({
    describe:()=>({schema:model.schema,semanticHash:model.semanticHash,length:s.length,revision:s.revision,parameterIdentity:s.current.identity,
      stateBytes:model.stateBytes,tokenHistory:s.current.tail.length,convolutionHistoryRows:c.historyRows}),
    fork({expectedRevision}={}){check(expectedRevision);return makeSession(model,s.current,s.length);},
    restore(other,{expectedRevision}={}){
      check(expectedRevision);const saved=sessions.get(other);if(!saved||saved.model!==model)_r13g1_fail("incompatible checkpoint");
      if(s.current.identity!==null&&saved.current.identity!==null&&s.current.identity!==saved.current.identity)_r13g1_fail("checkpoint parameter mismatch");
      s.current=saved.current;s.length=saved.length;s.revision++;return api.describe();
    },
    exportState(){return {...api.describe(),tail:s.current.tail.slice(),history:s.current.conv?s.current.conv.exportState().history:new Float32Array(c.historyRows*c.width)};},
    step(residual,tokens,bindings,{loadRow,embeddingIdentity,backend="auto",expectedRevision}={}){
      check(expectedRevision);validTokens(tokens,c);const m=tokens.length;
      if(!(residual instanceof Float32Array||Array.isArray(residual))||residual.length!==m*c.width||
        typeof loadRow!=="function"||!Number.isSafeInteger(s.length+m))_r13g1_fail("invalid hidden rows");
      const x=residual instanceof Float32Array?residual:Float32Array.from(residual);
      if(!x.every(Number.isFinite))_r13g1_fail("nonfinite residual");
      const {p,identity,convIdentity}=bind(model,bindings,embeddingIdentity);
      if(s.current.identity!==null&&s.current.identity!==identity)_r13g1_fail("state belongs to different parameters");
      const hash=hashNativeTensorPLE(model,tokens,s.current.tail),emb=new Float32Array(m*c.embeddingWidth),loaded=new Map();
      for(let i=0;i<hash.ids.length;i++){
        const id=hash.ids[i];let row=loaded.get(id);
        if(!row){row=loadRow(id);if(!(row instanceof Float32Array)||row.length!==c.headWidth||!row.every(Number.isFinite))_r13g1_fail("invalid embedding row");loaded.set(id,row);}
        emb.set(row,i*c.headWidth);
      }
      const g=_r13g1_graphs(model,m),ones=modelState(model).ones,eps=[c.epsilon],
        pre=prepareNativeTensorExecution(g.pre,{ones,eps,key:p.key,value:p.value,nk:p.normKey,nq:p.normQuery},{backend}).run({x,emb}),
        k=pre.outputs.keyNorm.data,q=pre.outputs.queryNorm.data,v=pre.outputs.valueOut.data,gated=new Float32Array(x.length),gates=new Float32Array(m*c.streams),
        scale=f(1/f(Math.sqrt(c.hiddenSize)));
      for(let i=0;i<m;i++)for(let h=0;h<c.streams;h++){
        const start=i*c.width+h*c.hiddenSize;let dot=0;
        for(let j=0;j<c.hiddenSize;j++)dot=f(dot+f(k[start+j]*q[start+j]));
        const score=f(dot*scale),gate=sigmoid(f(Math.sign(score)*f(Math.sqrt(Math.max(f(Math.abs(score)),f(1e-6))))));
        gates[i*c.streams+h]=gate;
        for(let j=0;j<c.hiddenSize;j++)gated[start+j]=f(v[i*c.hiddenSize+j]*gate);
      }
      const norm=prepareNativeTensorExecution(g.conv,{ones,eps,norm:p.normConv},{backend}).run({gated}),
        staged=s.current.conv?s.current.conv.fork():createNativeTensorCausalConvSession(convModel(model,bindings,convIdentity)),
        conv=staged.step(norm.outputs.convInput.data),data=new Float32Array(x.length);
      for(let i=0;i<data.length;i++)data[i]=f(x[i]+f(gated[i]+silu(conv.data[i])));
      if(!data.every(Number.isFinite)||!gates.every(Number.isFinite))_r13g1_fail("nonfinite PLE output");
      s.current={conv:staged,tail:hash.tail,identity};s.length+=m;s.revision++;
      return {schema:"gs-code/native-tensor-ple-step-v1",semanticHash:model.semanticHash,shape:[m,c.width],length:s.length,revision:s.revision,data,
        rows:hash.ids,gates,metrics:{tokens:m,embeddingLookups:hash.ids.length,distinctEmbeddingRows:loaded.size,embeddingOutputBytes:emb.byteLength,
          tableRows:c.tableRows,stateBytes:model.stateBytes,convolution:conv.metrics,
          packedMatmulCalls:pre.metrics.packedWeights?.matmulCalls??0,materializedPackedInputs:pre.metrics.packedWeights?.materializedInputs??0,
          parameterCopyBytes:(pre.metrics.residentParameters?.parameterCopyBytes??0)+(norm.metrics.residentParameters?.parameterCopyBytes??0)}};
    }
  });sessions.set(api,s);return api;
}
export function createNativeTensorPLESession(model){modelState(model);return makeSession(model,{conv:null,tail:new Uint32Array(0),identity:null});}
export function equalNativeTensorPLEStates(a,b){
  const x=sessions.get(a),y=sessions.get(b);
  if(!x||!y)_r13g1_fail("unknown PLE session");
  if(x===y)return true;
  if(x.model!==y.model||x.length!==y.length||x.current.identity!==y.current.identity)return false;
  const p=x.current,q=y.current;
  return p===q||p.tail.length===q.tail.length&&equalNativeTensorBits(p.tail,q.tail)&&
    (p.conv===q.conv||Boolean(p.conv&&q.conv&&equalNativeTensorCausalConvStates(p.conv,q.conv)));
}
export function describeNativeTensorPLESessions(handles){
  if(!Array.isArray(handles))_r13g1_fail("expected sessions");
  const all=handles.map(h=>{const s=sessions.get(h);if(!s)_r13g1_fail("unknown session");return s;});
  const conv=describeNativeTensorCausalConvSessions(all.filter(s=>s.current.conv).map(s=>s.current.conv)),
    tails=new Set(all.map(s=>s.current.tail)),tokenHistoryBytes=[...tails].reduce((n,t)=>n+t.byteLength,0),
    logicalStateBytes=all.reduce((n,s)=>n+s.model.stateBytes,0),stateBytes=conv.stateBytes+tokenHistoryBytes;
  return {sessions:all.length,logicalStateBytes,stateBytes,sharedStateSavingsBytes:logicalStateBytes-stateBytes,convolution:conv,tokenHistoryBytes};
}

// --- merged from src/native-tensor-causal-conv.mjs (R10) ---
// Fixed-size immutable chronological rows. A fork shares history payloads;
// a step allocates only the newly surviving rows, not an old-state copy.
const _ccF=Math.fround,_ccModels=new WeakMap(),_ccSessions=new WeakMap();
const _ccFail=m=>{throw new Error("GS causal convolution: "+m);};
const _ccPos=n=>Number.isSafeInteger(n)&&n>0;
function finiteArray(x,n,name,{own=false}={}){
  if(!(Array.isArray(x)||x instanceof Float32Array)||x.length!==n)_ccFail("invalid "+name);
  const borrow=x instanceof Float32Array&&!own&&!(x.buffer instanceof SharedArrayBuffer);
  const out=borrow?x:Float32Array.from(x,v=>typeof v==="number"?v:NaN);
  if(!out.every(Number.isFinite))_ccFail("nonfinite "+name);return {out,copyBytes:borrow?0:out.byteLength};
}
export function compileNativeTensorCausalConv({channels,taps,dilation=1,weights}={}){
  if(![channels,taps,dilation].every(_ccPos))_ccFail("invalid dimensions");
  const historyRows=(taps-1)*dilation,weightCount=taps*channels,historyCount=historyRows*channels;
  if(!Number.isSafeInteger(weightCount*4)||!Number.isSafeInteger(historyCount*4))_ccFail("shape overflow");
  const w=finiteArray(weights,weightCount,"weights",{own:true}).out;
  const model=Object.freeze({schema:"gs-code/native-tensor-causal-conv-v1",channels,taps,dilation,historyRows,stateBytes:historyCount*4});
  _ccModels.set(model,{weights:w,zero:historyRows?new Array(historyRows).fill(new Float32Array(channels)):[]});return model;
}
function _ccMakeSession(model,current,length=0){
  const parameters=_ccModels.get(model);if(!parameters)_ccFail("expected compiled convolution");
  const s={model,current,length,revision:0};
  const check=expected=>{if(expected!==undefined&&expected!==s.revision)_ccFail("stale revision");};
  const api=Object.freeze({
    describe:()=>({length:s.length,revision:s.revision,stateBytes:model.stateBytes,historyRows:model.historyRows}),
    fork({expectedRevision}={}){check(expectedRevision);return _ccMakeSession(model,s.current,s.length);},
    restore(other,{expectedRevision}={}){
      check(expectedRevision);const saved=_ccSessions.get(other);if(!saved||saved.model!==model)_ccFail("incompatible checkpoint");
      s.current=saved.current;s.length=saved.length;s.revision++;return api.describe();
    },
    exportState(){
      const {channels,historyRows}=model,history=new Float32Array(historyRows*channels);
      for(let i=0;i<historyRows;i++)history.set(s.current[i],i*channels);
      return {...api.describe(),history};
    },
    step(input,{expectedRevision}={}){
      check(expectedRevision);
      const {channels,taps,dilation,historyRows}=model,m=input?.length/channels;
      if(!_ccPos(m)||!Number.isSafeInteger(s.length+m)||!Number.isSafeInteger(m*channels*4))_ccFail("invalid row count");
      const {out:x,copyBytes:inputCopyBytes}=finiteArray(input,m*channels,"input"),out=new Float32Array(x.length),w=parameters.weights,prior=s.current;
      for(let i=0;i<m;i++){
        const dest=out.subarray(i*channels,(i+1)*channels);
        for(let t=0;t<taps;t++){
          const at=i-(taps-1-t)*dilation,row=at<0?prior[historyRows+at]:x.subarray(at*channels,(at+1)*channels);
          // PLE starts with the first product, then adds subsequent taps.
          // This also preserves the first product's signed zero.
          for(let c=0;c<channels;c++){const product=_ccF(row[c]*w[t*channels+c]);dest[c]=t===0?product:_ccF(dest[c]+product);}
        }
      }
      if(!out.every(Number.isFinite))_ccFail("nonfinite output");
      const retained=Math.min(m,historyRows),history=retained?prior.slice(retained):prior;
      for(let i=m-retained;i<m;i++)history.push(x.slice(i*channels,(i+1)*channels));
      s.current=history;s.length+=m;s.revision++;
      return {data:out,shape:[m,channels],length:s.length,revision:s.revision,metrics:{stateBytes:model.stateBytes,
        oldHistoryCopyBytes:0,newHistoryBytes:retained*channels*4,inputCopyBytes,products:m*taps*channels,historyGrowthBytes:0}};
    }
  });_ccSessions.set(api,s);return api;
}
export function createNativeTensorCausalConvSession(model){
  const p=_ccModels.get(model);if(!p)_ccFail("expected compiled convolution");return _ccMakeSession(model,p.zero);
}
export function equalNativeTensorCausalConvStates(a,b){
  const x=_ccSessions.get(a),y=_ccSessions.get(b);
  if(!x||!y)_ccFail("unknown convolution session");
  if(x===y)return true;
  if(x.length!==y.length)return false;
  const m=x.model,n=y.model;
  if(m!==n&&(["channels","taps","dilation","historyRows"].some(k=>m[k]!==n[k])||
    !equalNativeTensorBits(_ccModels.get(m).weights,_ccModels.get(n).weights)))return false;
  return x.current===y.current||x.current.every((row,i)=>equalNativeTensorBits(row,y.current[i]));
}
export function describeNativeTensorCausalConvSessions(handles){
  if(!Array.isArray(handles))_ccFail("expected sessions");
  const states=new Set();let logicalBytes=0;
  for(const h of handles){const item=_ccSessions.get(h);if(!item)_ccFail("unknown session");for(const row of item.current)states.add(row);logicalBytes+=item.model.stateBytes;}
  const stateBytes=[...states].reduce((n,v)=>n+v.byteLength,0);
  return {sessions:handles.length,logicalStateBytes:logicalBytes,stateBytes,sharedStateSavingsBytes:logicalBytes-stateBytes};
}

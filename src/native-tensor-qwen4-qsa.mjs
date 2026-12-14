// Original Qwen4 parameter bindings for the shared compressed-attention
// component. One source and one compact cache serve every hybrid layer.
import {compileNativeTensorQSA,createNativeTensorQSASession,describeNativeTensorQSASessions,stepNativeTensorQSABatch,equalNativeTensorQSAStates} from "./native-tensor-qsa.mjs";
const fail=m=>{throw new Error("GS Qwen4 QSA: "+m);};
const positive=n=>Number.isSafeInteger(n)&&n>0;
const same=(a,b)=>a.length===b.length&&a.every((v,i)=>v===b[i]);
export function bindNativeGGUFQwen4QSA(source,cache,{pageTokens=64}={}){
  const get=k=>source.metadata["qwen4exp."+k],
    layerCount=get("block_count"),hiddenSize=get("embedding_length"),maxLength=get("context_length"),
    recurrent=get("attention.recurrent_layers"),ratios=get("attention.compress_ratios"),
    queryHeads=get("attention.head_count"),kvHeads=get("attention.head_count_kv"),headWidth=get("attention.key_length"),
    valueWidth=get("attention.value_length"),indexHeads=get("attention.indexer.head_count"),indexWidth=get("attention.indexer.key_length"),
    topK=get("attention.indexer.top_k"),rotaryWidth=get("rope.dimension_count"),ropeTheta=get("rope.freq_base"),
    epsilon=get("attention.layer_norm_rms_epsilon"),sections=get("rope.dimension_sections");
  if(!positive(layerCount)||!positive(maxLength)||!Array.isArray(recurrent)||recurrent.length!==layerCount||
    !Array.isArray(ratios)||ratios.length!==layerCount||ratios.some((r,i)=>recurrent[i]?r!==0:!positive(r))||
    !Array.isArray(sections)||sections.length!==4||sections.some(n=>!Number.isSafeInteger(n)||n<0)||
    sections.reduce((n,v)=>n+v,0)!==rotaryWidth/2)fail("incompatible QSA layer or rotary geometry");
  const scale=get("attention.scale"),common={hiddenSize,queryHeads,kvHeads,headWidth,valueWidth,indexHeads,indexWidth,
    topK,rotaryWidth,ropeTheta,epsilon,pageTokens,...(scale?{scale}:{})};
  const descriptors=new Map(source.tensors.map(t=>[t.name,t])),models=new Map(),layers=new Map(),handles=new WeakMap();
  const suffixes={qGate:"attn_q.weight",k:"attn_k.weight",v:"attn_v.weight",qNorm:"attn_q_norm.weight",kNorm:"attn_k_norm.weight",
    indexQ:"indexer.q_proj.weight",indexK:"indexer.k_proj.weight",indexQNorm:"indexer.q_norm.weight",indexKNorm:"indexer.k_norm.weight",
    out:"attn_output.weight"};
  const name=(l,k)=>"blk."+l+"."+suffixes[k];
  for(let layer=0;layer<layerCount;layer++){
    if(recurrent[layer])continue;
    const ratio=ratios[layer];
    if(!models.has(ratio))models.set(ratio,compileNativeTensorQSA({...common,compressionRatio:ratio}));
    const model=models.get(ratio);let parameterBytes=0;
    for(const [key,shape] of Object.entries(model.parameterShapes)){
      const t=descriptors.get(name(layer,key));
      if(!t||t.bytes===null||!same(t.dimensions,shape))fail("missing or incompatible parameter "+name(layer,key));
      parameterBytes+=t.bytes;
    }
    layers.set(layer,{model,parameterBytes});
  }
  function wrap(layer,session){
    const describe=()=>({...session.describe(),layer});
    const api=Object.freeze({
      describe,
      exportState(){source.assertUnchanged();return {...session.exportState(),layer};},
      fork(options){source.assertUnchanged();return wrap(layer,session.fork(options));},
      restore(other,options){
        source.assertUnchanged();const saved=handles.get(other);
        if(!saved||saved.layer!==layer)fail("incompatible QSA checkpoint");
        session.restore(saved.session,options);return describe();
      },
      step(hidden,{backend="auto",expectedRevision}={}){
        source.assertUnchanged();const prior=session.describe(),m=hidden?.length/hiddenSize;
        if(!positive(m)||prior.length+m>maxLength)fail("invalid input or context length");
        if(expectedRevision!==undefined&&expectedRevision!==prior.revision)fail("stale revision");
        const before=cache.describe(),staged=session.fork(),
          bindings=Object.fromEntries(Object.keys(suffixes).map(k=>[k,cache.get(name(layer,k))])),
          result=staged.step(hidden,bindings,{backend});
        source.assertUnchanged();const after=cache.describe(),now=session.restore(staged,{expectedRevision:prior.revision});
        return {...result,layer,length:now.length,revision:now.revision,metrics:{...result.metrics,
          placement:Object.fromEntries(["hits","misses","readBytes","evictions","bypasses"].map(k=>[k,after[k]-before[k]])),
          residentParameterBytes:after.residentBytes,capacityBytes:after.capacityBytes}};
      }
    });handles.set(api,{layer,session});return api;
  }
  function stepBatch(layer,requests,{backend="auto"}={}){
    source.assertUnchanged();if(!layers.has(layer)||!Array.isArray(requests)||!requests.length)fail("invalid QSA batch");
    const seen=new Set(),staged=[];
    for(const request of requests){
      const handle=request?.session,saved=handles.get(handle);
      if(!saved||saved.layer!==layer||seen.has(handle))fail("incompatible or duplicate QSA session");
      seen.add(handle);const prior=saved.session.describe(),m=request.hidden?.length/hiddenSize,parent=request.parent??null;
      if(parent!==null&&(!Number.isSafeInteger(parent)||parent<0||parent>=staged.length))fail("invalid QSA parent");
      const endLength=(parent===null?prior.length:staged[parent].endLength)+m;
      if(!positive(m)||endLength>maxLength)fail("invalid input or context length");
      if(request.expectedRevision!==undefined&&request.expectedRevision!==prior.revision)fail("stale revision");
      staged.push({session:saved.session,fork:saved.session.fork(),hidden:request.hidden,revision:prior.revision,parent,endLength});
    }
    const before=cache.describe(),bindings=Object.fromEntries(Object.keys(suffixes).map(k=>[k,cache.get(name(layer,k))])),
      batch=stepNativeTensorQSABatch(staged.map(s=>({session:s.fork,hidden:s.hidden,parent:s.parent})),bindings,{backend});
    source.assertUnchanged();const after=cache.describe();
    for(const s of staged)if(s.session.describe().revision!==s.revision)fail("stale revision");
    for(const [i,s] of staged.entries()){
      const now=s.session.restore(s.fork,{expectedRevision:s.revision});
      batch.results[i]={...batch.results[i],layer,length:now.length,revision:now.revision};
    }
    return {...batch,metrics:{...batch.metrics,placement:Object.fromEntries(["hits","misses","readBytes","evictions","bypasses"].map(k=>[k,after[k]-before[k]]))}};
  }
  return Object.freeze({
    stepBatch,
    describe:()=>({layers:[...layers.keys()],configs:[...models.values()].map(m=>m.config),
      layerInfo:[...layers].map(([layer,{model,parameterBytes}])=>({layer,compressionRatio:model.config.compressionRatio,parameterBytes})),
      totalParameterBytes:[...layers.values()].reduce((n,l)=>n+l.parameterBytes,0),
      kvBytesPerToken:layers.size*kvHeads*(headWidth+valueWidth)*4,
      pooledIndexBytesPerBlock:layers.size*indexWidth*4,
      scope:"Causal single-sequence text positions, original projected K/V with a pooled block index"}),
    staticMatrices(layer){if(!layers.has(layer))fail("not a QSA layer");return Object.keys(suffixes).map(k=>name(layer,k));},
    session(layer){source.assertUnchanged();const found=layers.get(layer);if(!found)fail("not a QSA layer");return wrap(layer,createNativeTensorQSASession(found.model));},
    equalStates(a,b){
      source.assertUnchanged();const x=handles.get(a),y=handles.get(b);
      if(!x||!y)fail("unknown QSA session");
      return x.layer===y.layer&&equalNativeTensorQSAStates(x.session,y.session);
    },
    describeSessions(list){
      source.assertUnchanged();if(!Array.isArray(list))fail("expected QSA session list");
      return describeNativeTensorQSASessions(list.map(h=>{const s=handles.get(h);if(!s)fail("unknown QSA session");return s.session;}));
    }
  });
}

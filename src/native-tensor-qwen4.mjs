// One file set and one content-addressed matrix cache for the Qwen4
// components. Recurrent sessions own state, never resident model weights.
import {openNativeGGUF,createNativeGGUFMatrixCache} from "./native-tensor-gguf.mjs";
import {bindNativeGGUFMoE} from "./native-tensor-moe-gguf.mjs";
import {compileNativeTensorRecurrent,createNativeTensorRecurrentSession,describeNativeTensorRecurrentSessions} from "./native-tensor-recurrent.mjs";
const fail=m=>{throw new Error("GS Qwen4: "+m);};
const positive=n=>Number.isSafeInteger(n)&&n>0;
const same=(a,b)=>a.length===b.length&&a.every((x,i)=>x===b[i]);
export function openNativeGGUFQwen4(path,options={}){
  const source=openNativeGGUF(path);
  try{
    const meta=source.metadata,get=k=>meta["qwen4exp."+k];
    if(meta["general.architecture"]!=="qwen4exp")fail("expected qwen4exp architecture");
    const hiddenSize=get("embedding_length"),keyHeads=get("ssm.group_count"),valueHeads=get("ssm.time_step_rank"),
      headWidth=get("ssm.state_size"),convKernel=get("ssm.conv_kernel"),layerCount=get("block_count"),
      recurrentLayers=get("attention.recurrent_layers"),maxSequenceLength=get("context_length");
    if(![hiddenSize,keyHeads,valueHeads,headWidth,convKernel,layerCount,maxSequenceLength].every(positive)||
      get("ssm.inner_size")!==headWidth*valueHeads||!Array.isArray(recurrentLayers)||recurrentLayers.length!==layerCount||
      recurrentLayers.some(x=>typeof x!=="boolean"))fail("incompatible hybrid configuration");
    const recurrent=compileNativeTensorRecurrent({hiddenSize,keyHeads,valueHeads,headWidth,convKernel,epsilon:get("attention.layer_norm_rms_epsilon")});
    const byName=new Map(source.tensors.map(t=>[t.name,t])),cache=createNativeGGUFMatrixCache(source,options),
      moe=bindNativeGGUFMoE(source,cache),handles=new WeakMap();
    const names={qkvz:"attn_qkv_gate.weight",betaAlpha:"ssm_beta_alpha.weight",conv:"ssm_conv1d.weight",dt:"ssm_dt.bias",
      a:"ssm_a",norm:"ssm_norm.weight",out:"ssm_out.weight"};
    const name=(l,k)=>"blk."+l+"."+names[k],layers=[];
    for(let layer=0;layer<layerCount;layer++){
      if(!recurrentLayers[layer])continue;
      let parameterBytes=0;
      for(const [key,shape] of Object.entries(recurrent.parameterShapes)){
        const t=byName.get(name(layer,key));
        if(!t||t.bytes===null||!same(t.dimensions,shape))fail("missing or incompatible recurrent tensor "+name(layer,key));
        parameterBytes+=t.bytes;
      }
      layers.push(Object.freeze({layer,parameterBytes,stateBytes:recurrent.stateBytes}));
    }
    const layerIds=Object.freeze(layers.map(l=>l.layer)),layerSet=new Set(layerIds);
    let closed=false;
    function check(){if(closed)fail("model is closed");source.assertUnchanged();}
    function bindings(layer){
      return Object.fromEntries(Object.keys(names).map(k=>[k,cache.get(name(layer,k))]));
    }
    function wrap(layer,session){
      const describe=()=>({...session.describe(),layer});
      const api=Object.freeze({
        describe,
        exportState(){check();return {...session.exportState(),layer};},
        fork(options){check();return wrap(layer,session.fork(options));},
        reset(options){check();session.reset(options);return describe();},
        restore(other,options){
          check();const saved=handles.get(other);if(!saved||saved.layer!==layer)fail("incompatible layer checkpoint");
          session.restore(saved.session,options);return describe();
        },
        step(hidden,{expectedRevision,backend="auto"}={}){
          check();const prior=session.describe(),rows=hidden?.length/hiddenSize;
          if(!positive(rows)||prior.length+rows>maxSequenceLength)fail("invalid recurrent input or context length");
          if(expectedRevision!==undefined&&expectedRevision!==prior.revision)fail("stale revision");
          const before=cache.describe();
          // Stage the component on an immutable-state fork. A source change
          // detected after execution cannot publish a mixed-revision state.
          const staged=session.fork();
          const result=staged.step(hidden,bindings(layer),{backend});
          check();const after=cache.describe();
          const now=session.restore(staged,{expectedRevision:prior.revision});
          return {...result,layer,length:now.length,revision:now.revision,metrics:{...result.metrics,
            placement:Object.fromEntries(["hits","misses","readBytes","evictions","bypasses"].map(k=>[k,after[k]-before[k]])),
            residentParameterBytes:after.residentBytes,capacityBytes:after.capacityBytes}};
        }
      });
      handles.set(api,{layer,session});return api;
    }
    return Object.freeze({
      describe(){return {schema:"gs-code/native-gguf-qwen4-v1",architecture:"qwen4exp",name:meta["general.name"],
        layerCount,hiddenSize,maxSequenceLength,recurrent:{config:recurrent.config,layers:layerIds,layerInfo:layers,
          totalStateBytes:layerIds.length*recurrent.stateBytes,totalParameterBytes:layers.reduce((n,l)=>n+l.parameterBytes,0)},
        moe:moe.describe(),cache:cache.describe(),scope:"Recurrent and sparse FFN components; not end-to-end hybrid generation"};},
      recurrentSession(layer){check();if(!layerSet.has(layer))fail("not a recurrent layer");return wrap(layer,createNativeTensorRecurrentSession(recurrent));},
      describeRecurrentSessions(list){
        check();if(!Array.isArray(list))fail("expected recurrent session list");
        return describeNativeTensorRecurrentSessions(list.map(handle=>{const s=handles.get(handle);if(!s)fail("unknown layer session");return s.session;}));
      },
      routeExperts(layer,hidden,options){check();return moe.route(layer,hidden,options);},
      runMoE(layer,hidden,options){check();return moe.run(layer,hidden,options);},
      clear(){check();return cache.clear();},
      close(){if(!closed){closed=true;moe.close();cache.clear();source.close();}}
    });
  }catch(e){source.close();throw e;}
}

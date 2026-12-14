// Architecture binding for sparse FFN execution on the shared GGUF source
// and compact matrix cache. No model-specific arithmetic is duplicated.
import {openNativeGGUF,createNativeGGUFMatrixCache} from "./native-tensor-gguf.mjs";
import {compileNativeTensorMoE,runNativeTensorMoE,evaluateNativeTensorMoERouter} from "./native-tensor-moe.mjs";
const fail=m=>{throw new Error("GS GGUF MoE: "+m);};
const positive=n=>Number.isSafeInteger(n)&&n>0;
const same=(a,b)=>a.length===b.length&&a.every((x,i)=>x===b[i]);
// The dense/hybrid model adapter is deliberately separate from the MoE
// component. This binds the real Qwen4 FFN tensors, not its attention,
// recurrent state, PLE or hyper-connection computation.
export function bindNativeGGUFMoE(source,cache){
  {
    const meta=source.metadata,architecture=meta["general.architecture"],get=k=>meta[architecture+"."+k];
    if(architecture!=="qwen4exp")fail("no sparse FFN adapter for architecture "+architecture);
    const h=get("embedding_length"),d=get("expert_feed_forward_length"),E=get("expert_count"),K=get("expert_used_count"),
      shared=get("expert_shared_feed_forward_length"),layers=get("block_count");
    if(![h,d,E,K,shared,layers].every(positive))fail("invalid model sparse FFN dimensions");
    const model=compileNativeTensorMoE({hiddenSize:h,intermediateSize:d,expertCount:E,activeExperts:K,sharedIntermediateSize:shared}),
      byName=new Map(source.tensors.map(t=>[t.name,t]));
    const spec={router:["ffn_gate_inp",[h,E]],gate:["ffn_gate_exps",[h,d,E]],up:["ffn_up_exps",[h,d,E]],down:["ffn_down_exps",[d,h,E]],
      sharedGate:["ffn_gate_shexp",[h,shared]],sharedUp:["ffn_up_shexp",[h,shared]],sharedDown:["ffn_down_shexp",[shared,h]],sharedMix:["ffn_gate_inp_shexp",[h]]};
    const name=(layer,key)=>"blk."+layer+"."+spec[key][0]+".weight";
    let routedBytes=0,sharedAndRouterBytes=0;
    const layerInfo=[];
    for(let l=0;l<layers;l++){
      let routed=0,always=0;
      for(const [key,[,shape]] of Object.entries(spec)){
        const t=byName.get(name(l,key));
        if(!t||t.bytes===null||!same(t.dimensions,shape))fail("missing or incompatible sparse parameter "+name(l,key));
        if(["gate","up","down"].includes(key))routed+=t.bytes;else always+=t.bytes;
      }
      layerInfo.push(Object.freeze({layer:l,routedBytes:routed,sharedAndRouterBytes:always,oneExpertBytes:routed/E,
        maximumSingleTokenBytes:always+routed/E*K}));
      routedBytes+=routed;sharedAndRouterBytes+=always;
    }
    let closed=false;
    function check(layer){
      if(closed)fail("source is closed");
      if(!Number.isSafeInteger(layer)||layer<0||layer>=layers)fail("invalid sparse layer");
      source.assertUnchanged();
    }
    function parameters(layer){
      const get=(key,slice=[])=>cache.get(name(layer,key),{slice});
      return {router:get("router"),
        loadExpert(id){if(!Number.isSafeInteger(id)||id<0||id>=E)fail("invalid expert");return {gate:get("gate",[id]),up:get("up",[id]),down:get("down",[id])};},
        loadShared(){return {gate:get("sharedGate"),up:get("sharedUp"),down:get("sharedDown"),mix:get("sharedMix")};}};
    }
    const describe=()=>({schema:"gs-code/native-gguf-moe-v1",architecture,name:meta["general.name"],layerCount:layers,
      config:model.config,semanticHash:model.semanticHash,routedBytes,sharedAndRouterBytes,allFFNBytes:routedBytes+sharedAndRouterBytes,
      layers:layerInfo,cache:cache.describe(),scope:"Sparse FFN component, not end-to-end hybrid model generation"});
    return Object.freeze({
      describe,
      staticMatrices(layer){check(layer);return ["router","sharedGate","sharedUp","sharedDown","sharedMix"].map(k=>name(layer,k));},
      route(layer,hidden,options){check(layer);const result=evaluateNativeTensorMoERouter(model,hidden,parameters(layer).router,options);source.assertUnchanged();return result;},
      run(layer,hidden,options){
        check(layer);const before=cache.describe(),result=runNativeTensorMoE(model,hidden,parameters(layer),options);
        source.assertUnchanged();const after=cache.describe();
        const placement=Object.fromEntries(["hits","misses","evictions","bypasses","readBytes","contentDeduplicatedBytes"].map(k=>[k,after[k]-before[k]]));
        const l=layerInfo[layer],selectedBytes=l.oneExpertBytes*result.metrics.distinctExperts+l.sharedAndRouterBytes;
        return {...result,layer,metrics:{...result.metrics,selectedParameterBytes:selectedBytes,allLayerParameterBytes:l.routedBytes+l.sharedAndRouterBytes,
          avoidedParameterDemandBytes:l.routedBytes+l.sharedAndRouterBytes-selectedBytes,placement:{...placement,residentBytes:after.residentBytes,capacityBytes:after.capacityBytes}}};
      },
      clear(){return cache.clear();},
      close(){closed=true;}
    });
  }
}
export function openNativeGGUFMoE(path,options={}){
  const source=openNativeGGUF(path);let cache;
  try{
    cache=createNativeGGUFMatrixCache(source,options);
    const adapter=bindNativeGGUFMoE(source,cache);
    return Object.freeze({...adapter,close(){adapter.close();cache.close();source.close();}});
  }catch(e){cache?.close();source.close();throw e;}
}

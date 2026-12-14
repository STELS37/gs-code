// One file set and one content-addressed matrix cache for the Qwen4
// components. Recurrent sessions own state, never resident model weights.
import {openNativeGGUF,createNativeGGUFMatrixCache} from "./native-tensor-gguf.mjs";
import {bindNativeGGUFMoE} from "./native-tensor-moe-gguf.mjs";
import {bindNativeGGUFQwen4Wide} from "./native-tensor-qwen4-wide.mjs";
import {bindNativeGGUFQwen4QSA} from "./native-tensor-qwen4-qsa.mjs";
import {generateNativeLanguageSessionTokens,generateNativeLanguageSessionTokensAsync} from "./native-language-model.mjs";
import {compileNativeTensorRecurrent,createNativeTensorRecurrentSession,describeNativeTensorRecurrentSessions} from "./native-tensor-recurrent.mjs";
const fail=m=>{throw new Error("GS Qwen4: "+m);};
const positive=n=>Number.isSafeInteger(n)&&n>0;
const same=(a,b)=>a.length===b.length&&a.every((x,i)=>x===b[i]);
export function openNativeGGUFQwen4(path,options={}){
  const source=openNativeGGUF(path);let cache;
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
    cache=createNativeGGUFMatrixCache(source,options);
    const byName=new Map(source.tensors.map(t=>[t.name,t])),
      moe=bindNativeGGUFMoE(source,cache),handles=new WeakMap(),blocks=new WeakMap(),
      wide=get("hyper_connection.count")===undefined?null:bindNativeGGUFQwen4Wide(source,cache),
      qsa=get("attention.compress_ratios")===undefined?null:bindNativeGGUFQwen4QSA(source,cache,{pageTokens:options.pageTokens});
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
    function requireWide(){check();if(!wide)fail("missing wide residual geometry");return wide;}
    function recurrentSession(layer){check();if(!layerSet.has(layer))fail("not a recurrent layer");return wrap(layer,createNativeTensorRecurrentSession(recurrent));}
    function attentionSession(layer){check();if(!qsa)fail("missing QSA geometry");return qsa.session(layer);}
    function makeBlock(layer,rec=layerSet.has(layer)?recurrentSession(layer):attentionSession(layer),ple=wide.hasPLE(layer)?wide.pleSession(layer):null,length=0){
      let revision=0;
      const checkRevision=expected=>{check();if(expected!==undefined&&expected!==revision)fail("stale revision");};
      const recurrentLayer=layerSet.has(layer),component=recurrentLayer?"recurrent":"attention";
      const describe=()=>({schema:recurrentLayer?"gs-code/native-qwen4-recurrent-block-v1":"gs-code/native-qwen4-attention-block-v1",layer,length,revision,
        [component]:rec.describe(),ple:ple?.describe()??null});
      const api=Object.freeze({
        describe,
        fork({expectedRevision}={}){checkRevision(expectedRevision);return makeBlock(layer,rec.fork(),ple?.fork()??null,length);},
        restore(other,{expectedRevision}={}){
          checkRevision(expectedRevision);const saved=blocks.get(other);
          if(!saved||saved.layer!==layer)fail("incompatible block checkpoint");
          const snapshot=saved.snapshot();rec=snapshot.rec.fork();ple=snapshot.ple?.fork()??null;length=snapshot.length;revision++;return describe();
        },
        exportState(){check();return {...describe(),[component]:rec.exportState(),ple:ple?.exportState()??null};},
        step(residual,tokens,{backend="auto",groupTokens=true,expectedRevision}={}){
          checkRevision(expectedRevision);
          const geometry=wide.describe(),m=residual?.length/geometry.width;
          if(!(Array.isArray(residual)||residual instanceof Float32Array)||!positive(m)||length+m>maxSequenceLength||
            !(Array.isArray(tokens)||tokens instanceof Uint32Array)||tokens.length!==m||
            !tokens.every(t=>Number.isSafeInteger(t)&&t>=0&&t<geometry.vocabSize))fail("invalid block input");
          const before=cache.describe(),stagedRec=rec.fork(),stagedPLE=ple?.fork()??null;
          const p=stagedPLE?.step(residual,tokens,{backend}),x=p?.data??residual,
            mix=wide.mix(layer,"attn",x,{backend}),a=stagedRec.step(mix.data,{backend}),
            afterAttention=wide.combine(x,a.data,mix.injection),mixFFN=wide.mix(layer,"ffn",afterAttention,{backend}),
            f=moe.run(layer,mixFFN.data,{backend,groupTokens}),data=wide.combine(afterAttention,f.data,mixFFN.injection);
          // Component sessions are staged together. No state becomes
          // visible if either projection, FFN or final source check fails.
          check();rec=stagedRec;ple=stagedPLE;length+=m;revision++;
          const after=cache.describe();
          return {schema:recurrentLayer?"gs-code/native-qwen4-recurrent-block-step-v1":"gs-code/native-qwen4-attention-block-step-v1",layer,length,revision,shape:[m,geometry.width],data,
            routing:f.routing,metrics:{tokens:m,ple:p?.metrics??null,attentionMixer:mix.metrics,[component]:a.metrics,ffnMixer:mixFFN.metrics,
              moe:f.metrics,placement:Object.fromEntries(["hits","misses","readBytes","evictions","bypasses"].map(k=>[k,after[k]-before[k]])),
              residentParameterBytes:after.residentBytes,capacityBytes:after.capacityBytes}};
        }
      });blocks.set(api,{layer,snapshot:()=>({rec,ple,length})});return api;
    }
    // Only unconditional model bindings are eligible. Routed experts and
    // token-dependent embedding rows remain demand-driven.
    const layerMatrices=new Map();
    function staticMatrices(layer){
      if(!layerMatrices.has(layer)){
        const namesForLayer=[...wide.staticMatrices(layer),
          ...(layerSet.has(layer)?Object.keys(names).map(k=>name(layer,k)):qsa.staticMatrices(layer)),
          ...moe.staticMatrices(layer)];
        layerMatrices.set(layer,[...new Set(namesForLayer)].sort((a,b)=>byName.get(b).bytes-byName.get(a).bytes));
      }
      return layerMatrices.get(layer);
    }
    const prefixes=new WeakMap();
    const recurrentPrefixLength=recurrentLayers.findIndex(v=>!v)<0?layerCount:recurrentLayers.findIndex(v=>!v);
    function makePrefix(count,states=Array.from({length:count},(_,l)=>makeBlock(l)),length=0,language=false){
      let revision=0;
      const checkRevision=expected=>{check();if(expected!==undefined&&expected!==revision)fail("stale revision");};
      const describe=()=>({schema:language?"gs-code/native-qwen4-language-session-v1":"gs-code/native-qwen4-recurrent-prefix-v1",layerCount:count,length,revision,
        layers:states.map(s=>s.describe())});
      function* evaluate(tokens,{backend="auto",groupTokens=true,expectedRevision,logits="last",tileColumns=8192}={}){
          checkRevision(expectedRevision);
          if(!(Array.isArray(tokens)||tokens instanceof Uint32Array)||!tokens.length||length+tokens.length>maxSequenceLength)fail("invalid token batch");
          if(language&&!["last","all"].includes(logits))fail("invalid logits selection");
          const priorRevision=revision;tokens=Array.from(tokens);
          const before=cache.describe(),staged=states.map(s=>s.fork()),embedding=wide.embed(tokens);
          let data=embedding.data;const perLayer=[];
          for(let i=0;i<staged.length;i++){
            yield i;checkRevision(priorRevision);
            const r=staged[i].step(data,tokens,{backend,groupTokens});data=r.data;perLayer.push({layer:r.layer,routing:r.routing,metrics:r.metrics});
          }
          let shape=embedding.shape,headMetrics=null;
          if(language){
            const width=embedding.shape[1],selected=logits==="last"?data.subarray(data.length-width):data,
              mixed=wide.mix(null,"head",selected,{backend}),projection=wide.projectLogits(mixed.data,{backend,tileColumns});
            shape=projection.shape;data=projection.data;headMetrics={mixer:mixed.metrics,classifier:projection.metrics};
          }
          checkRevision(priorRevision);states=staged;length+=tokens.length;revision++;
          const after=cache.describe();
          return {schema:language?"gs-code/native-qwen4-language-step-v1":"gs-code/native-qwen4-recurrent-prefix-step-v1",length,revision,layerCount:count,shape,data,
            metrics:{tokens:tokens.length,perLayer,...(headMetrics?{head:headMetrics}:{}),placement:Object.fromEntries(["hits","misses","readBytes","evictions","bypasses"].map(k=>[k,after[k]-before[k]])),
              residentParameterBytes:after.residentBytes,capacityBytes:after.capacityBytes}};
        }
      const api=Object.freeze({
        describe,
        fork({expectedRevision}={}){checkRevision(expectedRevision);return makePrefix(count,states.map(s=>s.fork()),length,language);},
        restore(other,{expectedRevision}={}){
          checkRevision(expectedRevision);const saved=prefixes.get(other);
          if(!saved||saved.count!==count||saved.language!==language)fail("incompatible prefix checkpoint");
          const s=saved.snapshot();states=s.states.map(x=>x.fork());length=s.length;revision++;return describe();
        },
        exportState(){check();return {...describe(),layers:states.map(s=>s.exportState())};},
        step(tokens,options){
          const runner=evaluate(tokens,options);let next=runner.next();
          while(!next.done)next=runner.next();
          return next.value;
        },
        async stepAsync(tokens,{prefetchBytes=32*1024*1024,prefetchRequests=32,...options}={}){
          if(![prefetchBytes,prefetchRequests].every(n=>Number.isSafeInteger(n)&&n>=0))fail("invalid prefetch budget");
          const initialRevision=revision,before=cache.describe().prefetch??{},runner=evaluate(tokens,options);
          let current,ahead,waitMs=0;
          try{
            let next=runner.next();
            while(!next.done){
              if(current){const t=performance.now();await current.wait();waitMs+=performance.now()-t;}
              checkRevision(initialRevision);
              if(next.value+1<count)ahead=cache.prefetch(staticMatrices(next.value+1),{maxBytes:prefetchBytes,maxRequests:prefetchRequests});
              next=runner.next();
              if(current)await current.close();
              current=ahead;ahead=undefined;
            }
            const after=cache.describe().prefetch??{},prefetch=Object.fromEntries(
              ["scheduledReads","scheduledBytes","completedReads","completedBytes","consumedReads","consumedBytes","discardedBytes","failedReads","skippedReads","skippedBytes","pendingDemandReads"].map(k=>[k,(after[k]??0)-(before[k]??0)]));
            return {...next.value,metrics:{...next.value.metrics,prefetch:{...prefetch,waitMs,maxBytes:prefetchBytes,stagedBytes:after.stagedBytes??0}}};
          }finally{
            runner.return();await Promise.all([current?.close(),ahead?.close()]);
          }
        }
      });prefixes.set(api,{count,language,snapshot:()=>({states,length})});return api;
    }
    function languageSession(){
      const geometry=requireWide().describe();
      if(!geometry.classifierBytes||(!qsa&&recurrentPrefixLength!==layerCount))fail("incomplete language geometry");
      return makePrefix(layerCount,undefined,0,true);
    }
    function generate(prompt,{maxNewTokens=32,backend="auto",groupTokens=true,tileColumns=8192,stopTokens,prefetchBytes,prefetchRequests}={},async=false){
      const geometry=requireWide().describe(),vocabSize=geometry.vocabSize,
        stops=stopTokens??[meta["tokenizer.ggml.eos_token_id"],meta["tokenizer.ggml.bos_token_id"]].filter(id=>Number.isSafeInteger(id)&&id>=0&&id<vocabSize),
        options={maxNewTokens,stopTokens:stops,stepOptions:{backend,groupTokens,tileColumns,prefetchBytes,prefetchRequests}},
        session=languageSession(),config={vocabSize,maxSequenceLength},
        wrap=generated=>({schema:"gs-code/native-language-generation-v1",architecture:"qwen4exp",...generated,cache:cache.describe()});
      return async?generateNativeLanguageSessionTokensAsync(session,config,prompt,options).then(wrap):
        wrap(generateNativeLanguageSessionTokens(session,config,prompt,options));
    }
    return Object.freeze({
      describe(){return {schema:"gs-code/native-gguf-qwen4-v1",architecture:"qwen4exp",name:meta["general.name"],
        layerCount,hiddenSize,maxSequenceLength,recurrent:{config:recurrent.config,layers:layerIds,layerInfo:layers,
          totalStateBytes:layerIds.length*recurrent.stateBytes,totalParameterBytes:layers.reduce((n,l)=>n+l.parameterBytes,0)},
        moe:moe.describe(),wide:wide?.describe()??null,qsa:qsa?.describe()??null,cache:cache.describe(),
        scope:"Original-weight causal text hybrid execution; ordered GS FP32 policy"};},
      recurrentSession,
      attentionSession,
      describeAttentionSessions(list){check();if(!qsa)fail("missing QSA geometry");return qsa.describeSessions(list);},
      languageSession,
      generate(prompt,options){return generate(prompt,options,false);},
      generateAsync(prompt,options){return generate(prompt,options,true);},
      embedTokens(tokens){return requireWide().embed(tokens);},
      mix(layer,kind,residual,options){return requireWide().mix(layer,kind,residual,options);},
      combine(residual,block,injection){return requireWide().combine(residual,block,injection);},
      pleSession(layer){return requireWide().pleSession(layer);},
      describePLESessions(list){return requireWide().describePLESessions(list);},
      recurrentBlockSession(layer){requireWide();if(!layerSet.has(layer))fail("not a recurrent block");return makeBlock(layer);},
      blockSession(layer){
        requireWide();if(!Number.isSafeInteger(layer)||layer<0||layer>=layerCount)fail("invalid block layer");
        return makeBlock(layer);
      },
      recurrentPrefixSession({layerCount:count=recurrentPrefixLength}={}){
        requireWide();if(!positive(count)||count>recurrentPrefixLength)fail("prefix includes a non-recurrent block");
        return makePrefix(count);
      },
      describeRecurrentSessions(list){
        check();if(!Array.isArray(list))fail("expected recurrent session list");
        return describeNativeTensorRecurrentSessions(list.map(handle=>{const s=handles.get(handle);if(!s)fail("unknown layer session");return s.session;}));
      },
      routeExperts(layer,hidden,options){check();return moe.route(layer,hidden,options);},
      runMoE(layer,hidden,options){check();return moe.run(layer,hidden,options);},
      clear(){check();return cache.clear();},
      close(){if(!closed){closed=true;moe.close();}return source.close();}
    });
  }catch(e){cache?.close();source.close();throw e;}
}

import { openNativeGGUF, createNativeGGUFMatrixCache } from "./native-tensor-gguf.mjs";
import { bindNativeGGUFQwen4Wide } from "./native-tensor-qwen4-wide.mjs";
import { bindNativeGGUFQwen4QSA } from "./native-tensor-qwen4-qsa.mjs";
import { joinNativeTensorRows as joinRows } from "./native-language-model.mjs";
import { createNativeLanguageDispatcher, planNativeLanguageSharedPrefixes } from "./native-language-dispatch.mjs";
import { createNativeLanguageStateGraph } from "./native-language-state.mjs";
import { tensorBackendCapabilities, nativeTensorThreadBudget } from "./native-tensor-backend.mjs";
import { configuredTensorDispatchPolicy } from "./native-tensor-dispatch.mjs";
import { generateNativeLanguageSessionTokens, generateNativeLanguageSessionTokensAsync } from "./native-language-model.mjs";
import { createNativePipelineFeedback } from "./native-pipeline-feedback.mjs";
import { configuredNativeExecutionKnowledge } from "./native-execution-knowledge.mjs";
import { hashObject } from "./snapshot.mjs";
import { createNativeWorkCoordinator } from "./native-work.mjs";
import { compileNativeTensorRecurrent, createNativeTensorRecurrentSession, describeNativeTensorRecurrentSessions, stepNativeTensorRecurrentBatch, equalNativeTensorRecurrentStates } from "./native-tensor-recurrent.mjs";
import { nativeResourceClient, nativeResources } from "./native-resources.mjs";
import {compileNativeTensorMoE, runNativeTensorMoE, evaluateNativeTensorMoERouter} from "./native-tensor-moe.mjs";

// One file set and one content-addressed matrix cache for the Qwen4
// components. Recurrent sessions own state, never resident model weights.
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
    const work=createNativeWorkCoordinator(undefined,options.coordination);
    cache=createNativeGGUFMatrixCache(source,{...options,prefetchWork:work});
    const knowledge=options.executionKnowledge===false?undefined:options.executionKnowledge??configuredNativeExecutionKnowledge(options.evolutionStore);
    const pipelineFeedback=createNativePipelineFeedback({resources:options.resources,work,knowledge,modelRevision:source.fileRevision,layout:{pageTokens:options.pageTokens??null}});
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
    let closed=false,checkpointCache;const dispatchers=new Set();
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
    const placement=(before,after)=>Object.fromEntries(["hits","misses","readBytes","evictions","bypasses"].map(k=>[k,after[k]-before[k]]));
    // Concatenation here changes only the physical row schedule. Stateful
    // components are always given a separate, ordered sequence.
    function executeBlocks(layer,requests,{backend="auto",groupTokens=true}={}){
      const geometry=wide.describe(),h=geometry.hiddenSize,width=geometry.width,
        component=layerSet.has(layer)?"recurrent":"attention",before=cache.describe();
      // All component checkpoints are private until every result succeeds.
      let offset=0;
      const staged=[];
      for(const {block,residual,tokens,expectedRevision,parent=null} of requests){
        const handle=blocks.get(block);
        if(!handle||handle.layer!==layer)fail("incompatible block batch");
        if(parent!==null&&(!Number.isSafeInteger(parent)||parent<0||parent>=staged.length))fail("invalid block parent");
        const stage=handle.stage(residual,tokens,expectedRevision),start=offset;offset+=stage.rows;
        if(parent!==null){
          stage.length=staged[parent].length+staged[parent].rows;
          if(stage.length+stage.rows>maxSequenceLength)fail("block parent context length exceeded");
        }
        staged.push(Object.assign(stage,{start,residual,tokens,parent}));
      }
      // The PLE history is causal; fork the already completed parent
      // before applying a child segment. The expensive layer-wide
      // hyperconnection and expert projections still see all unique rows.
      const p=staged.map(s=>{
        if(s.parent!==null&&s.ple)s.ple=staged[s.parent].ple.fork();
        return s.ple?.step(s.residual,s.tokens,{backend});
      }),
        x=joinRows(staged.map((s,i)=>p[i]?.data??s.residual)),
        mix=wide.mix(layer,"attn",x,{backend}),
        attentionInputs=staged.map(s=>({rec:s.rec,parent:s.parent,hidden:mix.data.subarray(s.start*h,(s.start+s.rows)*h)})),
        recurrentBatch=component==="recurrent"&&staged.length>1?
          stepNativeTensorRecurrentBatch(attentionInputs.map(({rec,hidden,parent})=>({session:handles.get(rec).session,hidden,parent})),bindings(layer),{backend}):null,
        attentionBatch=component==="attention"&&staged.length>1?
          qsa.stepBatch(layer,attentionInputs.map(({rec,hidden,parent})=>({session:rec,hidden,parent})),{backend}):null,
        a=recurrentBatch?.results??attentionBatch?.results??attentionInputs.map(({rec,hidden})=>rec.step(hidden,{backend})),
        afterAttention=wide.combine(x,recurrentBatch?.data??attentionBatch?.data??joinRows(a.map(r=>r.data)),mix.injection),
        mixFFN=wide.mix(layer,"ffn",afterAttention,{backend}),
        f=moe.run(layer,mixFFN.data,{backend,groupTokens}),
        data=wide.combine(afterAttention,f.data,mixFFN.injection),k=f.routing.shape[1];
      check();for(const stage of staged)stage.ensure();
      const after=cache.describe(),
        metrics={tokens:offset,requests:staged.length,attentionMixer:mix.metrics,ffnMixer:mixFFN.metrics,moe:f.metrics,
          ...(recurrentBatch?{recurrentBatch:recurrentBatch.metrics}:{}),...(attentionBatch?{attentionBatch:attentionBatch.metrics}:{}),
          placement:placement(before,after),residentParameterBytes:after.residentBytes,capacityBytes:after.capacityBytes},
        results=staged.map((s,i)=>{
          const end=s.start+s.rows,
            routing={ids:f.routing.ids.subarray(s.start*k,end*k),weights:f.routing.weights.subarray(s.start*k,end*k),shape:[s.rows,k]};
          return {schema:component==="recurrent"?"gs-code/native-qwen4-recurrent-block-step-v1":"gs-code/native-qwen4-attention-block-step-v1",
            layer,length:s.length+s.rows,revision:s.revision+1,shape:[s.rows,width],
            data:data.subarray(s.start*width,end*width),routing,
            metrics:{tokens:s.rows,ple:p[i]?.metrics??null,[component]:a[i].metrics}};
        });
      // No user callback, source read or allocation is performed in commit.
      for(const stage of staged)stage.commit();
      return {results,metrics};
    }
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
          const {results:[result],metrics}=executeBlocks(layer,[{block:api,residual,tokens,expectedRevision}],{backend,groupTokens});
          return {...result,metrics:{...metrics,...result.metrics}};
        }
      });
      function stage(residual,tokens,expectedRevision){
        checkRevision(expectedRevision);
        const geometry=wide.describe(),m=residual?.length/geometry.width;
        if(!(Array.isArray(residual)||residual instanceof Float32Array)||!positive(m)||length+m>maxSequenceLength||
          !(Array.isArray(tokens)||tokens instanceof Uint32Array)||tokens.length!==m||
          !tokens.every(t=>Number.isSafeInteger(t)&&t>=0&&t<geometry.vocabSize))fail("invalid block input");
        const stagedRec=rec.fork(),stagedPLE=ple?.fork()??null,prior=revision;
        const stage={rec:stagedRec,ple:stagedPLE,rows:m,length,revision:prior,ensure:()=>checkRevision(prior),
          commit(){rec=stage.rec;ple=stage.ple;length=stage.length+m;revision++;}};
        return stage;
      }
      blocks.set(api,{layer,snapshot:()=>({rec,ple,length}),stage});return api;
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
    // Weight values and file names are not physical cost geometry.
    // Include operator roles, representation and adapter configuration.
    const costGeometries=new Map();
    function costGeometry(count,language){
      const key=JSON.stringify([count,language]);
      if(!costGeometries.has(key)){
        const geometry=source.tensors.filter(t=>{
          const match=/^blk\.(\d+)\./.exec(t.name);
          return !match||Number(match[1])<count;
        }).map(t=>[t.name,t.dimensions,t.format,t.bytes]).sort((a,b)=>a[0].localeCompare(b[0]));
        const configuration=Object.fromEntries(Object.entries(meta).filter(([k])=>k.startsWith("qwen4exp.")));
        costGeometries.set(key,hashObject(["gs-code/qwen4-cost-geometry-v1",count,language,configuration,geometry]));
      }
      return costGeometries.get(key);
    }
    const prefixes=new WeakMap();
    let stateGraph;
    function equalBlockStates(a,b){
      if(a===b)return true;
      const x=blocks.get(a),y=blocks.get(b);
      if(!x||!y||x.layer!==y.layer)return false;
      const p=x.snapshot(),q=y.snapshot(),r=handles.get(p.rec),s=handles.get(q.rec);
      if(Boolean(r)!==Boolean(s)||Boolean(p.ple)!==Boolean(q.ple))return false;
      if(r?!equalNativeTensorRecurrentStates(r.session,s.session):!qsa.equalStates(p.rec,q.rec))return false;
      return !p.ple||wide.equalPLEStates(p.ple,q.ple);
    }
    function getStateGraph(){
      return stateGraph??=createNativeLanguageStateGraph({
        empty:Array.from({length:layerCount},(_,l)=>makeBlock(l)),
        resources:options.resources,transitionCapacityBytes:options.transitionCapacityBytes,
        equivalent:(a,b)=>a.every((block,i)=>equalBlockStates(block,b[i]))});
    }
    const recurrentPrefixLength=recurrentLayers.findIndex(v=>!v)<0?layerCount:recurrentLayers.findIndex(v=>!v);
    function makePrefix(count,states,length=0,language=false,root){
      if(language){
        root??=getStateGraph().root;
        states=root.states;length=root.length;
      }else{
        states??=Array.from({length:count},(_,l)=>makeBlock(l));root??=Object.freeze({});
      }
      let revision=0;
      const checkRevision=expected=>{check();if(expected!==undefined&&expected!==revision)fail("stale revision");};
      const describe=()=>({schema:language?"gs-code/native-qwen4-language-session-v1":"gs-code/native-qwen4-recurrent-prefix-v1",layerCount:count,length,revision,
        layers:states.map(s=>s.describe())});
      function prepareBatch(tokens,expectedRevision){
        checkRevision(expectedRevision);
        if(!(Array.isArray(tokens)||tokens instanceof Uint32Array)||!tokens.length||length+tokens.length>maxSequenceLength)fail("invalid token batch");
        const prior=revision,ids=Array.from(tokens),vocab=wide.describe().vocabSize;
        if(!ids.every(t=>Number.isSafeInteger(t)&&t>=0&&t<vocab))fail("invalid token IDs");
        const endLength=length+ids.length,graph=language?getStateGraph():undefined,path=graph?.advance(root,ids);
        return {base:states,root,path,tokens:ids,length:endLength,revision:prior+1,
          ensure:()=>checkRevision(prior),
          materialize(staged){return graph?graph.intern(path,staged):{states:staged};},
          commit(next){
            states=next.states;length=endLength;root=next;revision++;
          }};
      }
      function stageBatch(tokens,expectedRevision){
        const request=prepareBatch(tokens,expectedRevision),embedding=wide.embed(request.tokens),staged=request.base.map(s=>s.fork());
        return {...request,staged,embedding,commit(){
          const next=request.materialize(staged);request.ensure();request.commit(next);
        }};
      }
      function* evaluate(tokens,{backend="auto",groupTokens=true,expectedRevision,logits="last",tileColumns=8192}={}){
          if(language&&!["last","all"].includes(logits))fail("invalid logits selection");
          const before=cache.describe(),stage=stageBatch(tokens,expectedRevision),{staged,embedding}=stage;
          tokens=stage.tokens;
          let data=embedding.data;const perLayer=[];
          for(let i=0;i<staged.length;i++){
            yield i;stage.ensure();
            const r=staged[i].step(data,tokens,{backend,groupTokens});data=r.data;perLayer.push({layer:r.layer,routing:r.routing,metrics:r.metrics});
          }
          let shape=embedding.shape,headMetrics=null;
          if(language){
            const width=embedding.shape[1],selected=logits==="last"?data.subarray(data.length-width):data,
              mixed=wide.mix(null,"head",selected,{backend}),projection=wide.projectLogits(mixed.data,{backend,tileColumns});
            shape=projection.shape;data=projection.data;headMetrics={mixer:mixed.metrics,classifier:projection.metrics};
          }
          stage.ensure();const after=cache.describe();
          const result={schema:language?"gs-code/native-qwen4-language-step-v1":"gs-code/native-qwen4-recurrent-prefix-step-v1",
            length:stage.length,revision:stage.revision,layerCount:count,shape,data,
            metrics:{tokens:tokens.length,perLayer,...(headMetrics?{head:headMetrics}:{}),placement:placement(before,after),
              residentParameterBytes:after.residentBytes,capacityBytes:after.capacityBytes}};
          stage.commit();return result;
        }
      async function stream(tokens,{prefetchBytes,prefetchDepth,prefetchRequests,...options}){
        validateNativeLayerPipeline({prefetchBytes,prefetchDepth,prefetchRequests});
        const initialRevision=revision,before=cache.describe().prefetch??{},runner=evaluate(tokens,options);
        const {result,waitMs,admissionMs,peakLookahead}=await runNativeLayerPipeline(runner,{layerCount:count,prefetchBytes,prefetchDepth,prefetchRequests,
          prefetch:(layer,budget)=>cache.prefetch(staticMatrices(layer),budget),check:()=>checkRevision(initialRevision)});
        const after=cache.describe().prefetch??{},prefetch=Object.fromEntries(
          ["scheduledReads","scheduledBytes","completedReads","completedBytes","consumedReads","consumedBytes","discardedBytes","failedReads","skippedReads","skippedBytes","pendingDemandReads","deferredReads","deferredBytes","cancelledReads","cancelledBytes"].map(k=>[k,(after[k]??0)-(before[k]??0)]));
        return {...result,metrics:{...result.metrics,prefetch:{...prefetch,waitMs,admissionMs,maxBytes:prefetchBytes,depth:prefetchDepth,peakLookahead,stagedBytes:after.stagedBytes??0}}};
      }
      const api=Object.freeze({
        describe,
        fork({expectedRevision}={}){
          checkRevision(expectedRevision);
          // A language handle is a revisioned cursor, not a layer clone.
          // Evaluation always stages private transitions from this node.
          return makePrefix(count,language?states:states.map(s=>s.fork()),length,language,root);
        },
        restore(other,{expectedRevision}={}){
          checkRevision(expectedRevision);const saved=prefixes.get(other);
          if(!saved||saved.count!==count||saved.language!==language)fail("incompatible prefix checkpoint");
          const s=saved.snapshot();states=language?s.root.states:s.states.map(x=>x.fork());
          length=s.length;root=s.root;revision++;return describe();
        },
        exportState(){check();return {...describe(),layers:states.map(s=>s.exportState())};},
        step(tokens,options){
          pipelineFeedback.invalidate();return runNativeLayerSerial(evaluate(tokens,options));
        },
        async stepAsync(tokens,{pipeline,prefetchBytes=32*1024*1024,prefetchDepth=1,prefetchRequests=32,...options}={}){
          checkRevision(options.expectedRevision);
          if(!(Array.isArray(tokens)||tokens instanceof Uint32Array)||!tokens.length||length+tokens.length>maxSequenceLength)fail("invalid token batch");
          // Admission can suspend before evaluation. Preserve the exact
          // caller input and revision at the boundary, not a later state.
          const expectedRevision=revision,ids=Array.from(tokens),execution={...options,expectedRevision},
            scope={tokens:ids.length,backend:options.backend??"auto"};
          if(pipeline!==undefined){
            const c=cache.describe();
            return pipelineFeedback.run({...scope,layerCount:count,language,contextLength:length,
              ...(knowledge?{costGeometry:costGeometry(count,language)}:{}),
              logits:options.logits??"last",tileColumns:options.tileColumns??8192,groupTokens:options.groupTokens??true,
              cacheCapacity:c.capacityBytes,cachePolicy:c.policy,residentBytes:c.residentBytes},pipeline,route=>{
              checkRevision(expectedRevision);
              return route.prefetchBytes&&route.prefetchDepth?stream(ids,{...execution,...route}):runNativeLayerSerial(evaluate(ids,execution));
            });
          }
          return pipelineFeedback.runExact(scope,()=>{
            checkRevision(expectedRevision);
            return stream(ids,{...execution,prefetchBytes,prefetchDepth,prefetchRequests});
          });
        }
      });prefixes.set(api,{count,language,snapshot:()=>({states,length,root}),stageBatch,prepareBatch});return api;
    }
    // Layer-major execution for independent causal sequences. The mixed
    // and expert projections see all rows together; no recurrent, PLE or
    // attention history crosses a request boundary. Commit the entire
    // wave only after the final classifier and all revision checks succeed.
    function transitionScope({backend,groupTokens,tileColumns}){
      const caps=tensorBackendCapabilities(),profile=backend==="auto"||backend==="wasm-hybrid"?configuredTensorDispatchPolicy(caps)?.describe():undefined;
      if(backend!=="auto"&&!caps.supported.includes(backend))fail("unavailable tensor backend");
      return JSON.stringify(["ordered-f32-hybrid-batch-v1",source.fileRevision,backend,groupTokens,tileColumns,
        caps.buildId??null,caps.supported,nativeTensorThreadBudget()??null,process.env.GS_CODE_TENSOR_THREADS??null,profile??null]);
    }
    function stepBatch(requests,{backend="auto",groupTokens=true,logits="last",tileColumns=8192,sharePrefixes=true,reuseTransitions=false}={}){
      pipelineFeedback.invalidate();
      requireWide();
      if(!Array.isArray(requests)||!requests.length||!["last","all"].includes(logits))fail("invalid language batch");
      const seen=new Set(),before=cache.describe(),started=performance.now(),geometry=wide.describe();
      if(typeof sharePrefixes!=="boolean"||typeof reuseTransitions!=="boolean"||typeof groupTokens!=="boolean")fail("invalid shared prefix selection");
      // Validate even when every requested transition can be replayed.
      if(!positive(tileColumns))fail("invalid classifier input");
      const opts={backend,groupTokens,logits,tileColumns,sharePrefixes},
        scope=reuseTransitions?transitionScope(opts):undefined,graph=getStateGraph();
      const prepared=Array.from(requests,request=>{
        const session=request?.session,handle=prefixes.get(session);
        if(!handle||!handle.language||seen.has(session))fail("invalid or duplicate batch session");
        seen.add(session);return handle.prepareBatch(request.tokens,request.expectedRevision);
      });
      const hits=[],misses=[],missingIndices=[],results=new Array(prepared.length),materialized=new Array(prepared.length);
      for(const [i,s] of prepared.entries()){
        const hit=reuseTransitions?graph.findTransition(s.root,s.path,scope,logits==="last"?1:s.tokens.length):undefined;
        if(!hit){misses.push(s);missingIndices.push(i);continue;}
        hits.push(i);materialized[i]=hit.node;
        results[i]={schema:"gs-code/native-qwen4-language-step-v1",length:s.length,revision:s.revision,layerCount,
          shape:hit.shape,data:hit.data,metrics:{tokens:s.tokens.length,evaluatedTokens:0,logitRows:0,perLayer:hit.perLayer,
            transitionReuse:{reusedTokens:s.tokens.length,eliminatedLayerRows:s.tokens.length*layerCount}}};
      }
      const physical=misses.length?executePreparedBatch(misses,opts,before,started,geometry):undefined;
      for(const [j,i] of missingIndices.entries()){results[i]=physical.results[j];materialized[i]=physical.materialized[j];}
      const logicalRows=prepared.reduce((n,s)=>n+s.tokens.length,0),missRows=misses.reduce((n,s)=>n+s.tokens.length,0),
        evaluatedRows=physical?.metrics.prefixSharing?.evaluatedRows??missRows,
        evaluatedOutputRows=physical?.metrics.prefixSharing?.evaluatedOutputRows??(logits==="last"?misses.length:missRows);
      // Retention is optional, and all original revisions must still agree
      // before any cursor moves, even when the other requests were hits.
      check();for(const s of prepared)s.ensure();
      if(reuseTransitions&&physical){
        const costNs=Math.max(0,physical.metrics.wallMs*1e6)/Math.max(1,evaluatedRows);
        for(const [j,i] of missingIndices.entries()){
          const s=prepared[i];
          graph.rememberTransition(s.root,s.path,scope,materialized[i],results[i],{computeNs:costNs*s.tokens.length});
        }
      }
      const after=cache.describe(),metrics=physical?.metrics??{layers:[],head:null};
      Object.assign(metrics,{requests:prepared.length,tokens:logicalRows,placement:placement(before,after),
        residentParameterBytes:after.residentBytes,capacityBytes:after.capacityBytes,wallMs:performance.now()-started});
      if(hits.length){
        metrics.evaluatedTokens=evaluatedRows;
        metrics.prefixSharing={schema:"gs-code/native-language-prefix-wave-v1",logicalRows,evaluatedRows,
          eliminatedRows:logicalRows-evaluatedRows,eliminatedLayerRows:(logicalRows-evaluatedRows)*layerCount,
          rootGroups:new Set(prepared.map(s=>s.root)).size,segments:physical?.metrics.prefixSharing?.segments??misses.length,
          uniqueEndpoints:new Set(materialized).size,logicalOutputRows:logits==="last"?prepared.length:logicalRows,evaluatedOutputRows};
      }
      if(reuseTransitions)metrics.transitionReuse={hits:hits.length,misses:misses.length,reusedTokens:logicalRows-missRows,
        eliminatedLayerRows:(logicalRows-missRows)*layerCount,evaluatedRows};
      check();for(const s of prepared)s.ensure();
      for(const [i,s] of prepared.entries())s.commit(materialized[i]);
      return {schema:"gs-code/native-qwen4-language-batch-v1",results,metrics};
    }
    function executePreparedBatch(prepared,{backend,groupTokens,logits,tileColumns,sharePrefixes},before,started,geometry){
      const width=geometry.width,plan=sharePrefixes&&prepared.length>1?planNativeLanguageSharedPrefixes(prepared):undefined;
      if(plan?.eliminatedRows)return executeSharedBatch(prepared,plan,{backend,groupTokens,logits,tileColumns},before,started,geometry);
      const staged=prepared.map(s=>{
        const staged=s.base.map(b=>b.fork()),embedding=wide.embed(s.tokens);
        return {...s,staged,data:embedding.data,perLayer:[]};
      });
      const layers=[];
      for(let layer=0;layer<layerCount;layer++){
        const r=executeBlocks(layer,staged.map(s=>({block:s.staged[layer],residual:s.data,tokens:s.tokens})),{backend,groupTokens});
        for(let i=0;i<staged.length;i++){
          const s=staged[i],out=r.results[i];s.data=out.data;s.perLayer.push({layer,routing:out.routing,metrics:out.metrics});
        }
        layers.push({layer,...r.metrics});
      }
      const selected=joinRows(staged.map(s=>logits==="last"?s.data.subarray(s.data.length-width):s.data)),
        mixed=wide.mix(null,"head",selected,{backend}),projection=wide.projectLogits(mixed.data,{backend,tileColumns}),
        vocab=geometry.vocabSize;
      check();for(const s of staged)s.ensure();
      let offset=0;
      const results=staged.map(s=>{
        const rows=logits==="last"?1:s.tokens.length,data=projection.data.subarray(offset*vocab,(offset+rows)*vocab);
        offset+=rows;
        return {schema:"gs-code/native-qwen4-language-step-v1",length:s.length,revision:s.revision,layerCount,shape:[rows,vocab],data,
          metrics:{tokens:s.tokens.length,perLayer:s.perLayer}};
      });
      const after=cache.describe(),metrics={requests:staged.length,tokens:staged.reduce((n,s)=>n+s.tokens.length,0),
        layers,head:{mixer:mixed.metrics,classifier:projection.metrics},placement:placement(before,after),
        residentParameterBytes:after.residentBytes,capacityBytes:after.capacityBytes,wallMs:performance.now()-started};
      const materialized=staged.map(s=>s.materialize(s.staged));
      return {results,metrics,materialized};
    }
    // Layer-major causal forest: one physical row per distinct path,
    // one classifier projection per demanded row, one state publication
    // per logical request. No intermediate checkpoint is published.
    function executeSharedBatch(prepared,plan,{backend,groupTokens,logits,tileColumns},before,started,geometry){
      const {segments,paths,terminal,logicalRows,evaluatedRows,eliminatedRows}=plan,
        width=geometry.width,vocab=geometry.vocabSize,ids=new Uint32Array(evaluatedRows);
      for(const s of segments)ids.set(s.tokens,s.offset);
      const embedding=wide.embed(ids).data,
        work=segments.map(s=>({...s,data:embedding.subarray(s.offset*width,(s.offset+s.tokens.length)*width)})),
        endpoints=new Map([...terminal].map(i=>[i,{states:[]}])),
        perRequest=prepared.map(()=>[]),layers=[];
      for(let layer=0;layer<layerCount;layer++){
        const batch=work.map(s=>({block:prepared[s.rootIndex].base[layer].fork(),residual:s.data,tokens:s.tokens,parent:s.parent})),
          r=executeBlocks(layer,batch,{backend,groupTokens});
        for(const [i,s] of work.entries()){
          s.data=r.results[i].data;
          if(endpoints.has(i))endpoints.get(i).states.push(batch[i].block);
        }
        for(const [i,path] of paths.entries()){
          const parts=path.map(j=>r.results[j]),k=parts[0].routing.shape[1],rows=prepared[i].tokens.length,
            routeIds=new parts[0].routing.ids.constructor(rows*k),weights=new Float32Array(rows*k);
          let offset=0;
          for(const p of parts){routeIds.set(p.routing.ids,offset);weights.set(p.routing.weights,offset);offset+=p.routing.ids.length;}
          perRequest[i].push({layer,routing:{ids:routeIds,weights,shape:[rows,k]},
            metrics:{tokens:rows,sharedPrefix:true,segmentIndices:path.slice(),segments:parts.map(p=>structuredClone(p.metrics))}});
        }
        layers.push({layer,...r.metrics});
      }
      // A shorter request can end on an internal node; include its
      // last row in the classifier demand without duplicating ancestors.
      const selectedIndices=logits==="all"?work.map((_,i)=>i):[...terminal],
        outputOffsets=new Map();
      let headRows=0;
      const selected=joinRows(selectedIndices.map(i=>{
        const s=work[i],data=logits==="all"?s.data:s.data.subarray(s.data.length-width);
        outputOffsets.set(i,headRows);headRows+=data.length/width;return data;
      })),mixed=wide.mix(null,"head",selected,{backend}),projection=wide.projectLogits(mixed.data,{backend,tileColumns});
      const results=prepared.map((s,i)=>{
        const path=paths[i],rows=logits==="last"?1:s.tokens.length,data=new Float32Array(rows*vocab);
        let offset=0;
        for(const j of logits==="last"?path.slice(-1):path){
          const start=outputOffsets.get(j)*vocab,n=(logits==="last"?1:work[j].tokens.length)*vocab;
          data.set(projection.data.subarray(start,start+n),offset);offset+=n;
        }
        return {schema:"gs-code/native-qwen4-language-step-v1",length:s.length,revision:s.revision,layerCount,shape:[rows,vocab],data,
          metrics:{tokens:s.tokens.length,perLayer:perRequest[i],sharedPrefix:true}};
      });
      const after=cache.describe(),metrics={requests:prepared.length,tokens:logicalRows,evaluatedTokens:evaluatedRows,
        prefixSharing:{schema:"gs-code/native-language-prefix-wave-v1",logicalRows,evaluatedRows,eliminatedRows,
          eliminatedLayerRows:eliminatedRows*layerCount,rootGroups:plan.rootGroups,segments:segments.length,uniqueEndpoints:terminal.size,
          logicalOutputRows:logits==="all"?logicalRows:prepared.length,evaluatedOutputRows:headRows},
        layers,head:{mixer:mixed.metrics,classifier:projection.metrics},placement:placement(before,after),
        residentParameterBytes:after.residentBytes,capacityBytes:after.capacityBytes,wallMs:performance.now()-started};
      // Verify all original revisions before any publication. All
      // tensors, output copies and terminal state arrays already exist.
      const materialized=prepared.map((s,i)=>{
        const endpoint=endpoints.get(paths[i].at(-1));
        return endpoint.node??=s.materialize(endpoint.states);
      });
      return {results,metrics,materialized};
    }
    function languageSession(){
      const geometry=requireWide().describe();
      if(!geometry.classifierBytes||(!qsa&&recurrentPrefixLength!==layerCount))fail("incomplete language geometry");
      return makePrefix(layerCount,undefined,0,true);
    }
    // The full hybrid context is a union of component buffer identities,
    // not the sum of per-handle state descriptions.
    function describeLanguageSessions(list){
      check();if(!Array.isArray(list))fail("expected language session list");
      const rec=[],attention=[],ple=[],nodes=new Set(),layerHandles=new Set();
      let logicalLayerHandles=0;
      for(const session of list){
        const prefix=prefixes.get(session);if(!prefix?.language)fail("unknown language session");
        const snapshot=prefix.snapshot();nodes.add(snapshot.root);logicalLayerHandles+=snapshot.states.length;
        for(const block of snapshot.states){
          layerHandles.add(block);
          const s=blocks.get(block).snapshot(),r=handles.get(s.rec);
          if(r)rec.push(r.session);else attention.push(s.rec);
          if(s.ple)ple.push(s.ple);
        }
      }
      const recurrent=describeNativeTensorRecurrentSessions(rec),qsaState=qsa?.describeSessions(attention)??null,
        pleState=wide?.describePLESessions(ple)??null;
      return {sessions:list.length,uniqueStateNodes:nodes.size,logicalLayerHandles,physicalLayerHandles:layerHandles.size,
        recurrent,qsa:qsaState,ple:pleState,physicalStateBytes:
        recurrent.stateBytes+(qsaState?.kv.reservedBytes??0)+(qsaState?.reservedIndexBytes??0)+(pleState?.stateBytes??0)};
    }
    function getCheckpointCache(){
      const {vocabSize}=requireWide().describe();
      return checkpointCache??=createNativeLanguageCheckpointCache({
        config:{vocabSize},layerCount,describeSessions:describeLanguageSessions,check,resources:options.resources,
        // Size the optional local allowance for multiple fixed-state
        // boundaries; actual retained bytes still compete in the shared
        // resource pool. Larger attention histories are charged on demand.
        capacityBytes:options.prefixCapacityBytes??Math.max(64*1024*1024,
          Math.ceil((2*(layerIds.length*recurrent.stateBytes+(wide.describe().ple?.stateBytes??0)+vocabSize*4)+16*1024*1024)/(64*1024*1024))*64*1024*1024),
        maxEntries:options.prefixMaxEntries,
        scope:({backend="auto",groupTokens=true,tileColumns=8192}={})=>
          JSON.stringify([source.fileRevision,backend,groupTokens,tileColumns,process.env.GS_CODE_TENSOR_THREADS??null,
            process.env.GS_CODE_TENSOR_DISPATCH_PROFILE??null])});
    }
    function defaultStops(vocabSize){return [meta["tokenizer.ggml.eos_token_id"],meta["tokenizer.ggml.bos_token_id"]]
      .filter(id=>Number.isSafeInteger(id)&&id>=0&&id<vocabSize);}
    function createDispatcher(options){
      const {vocabSize}=requireWide().describe(),d=createNativeLanguageDispatcher({openSession:languageSession,stepBatch,
        config:{vocabSize,maxSequenceLength},stopTokens:defaultStops(vocabSize),checkpointCache:getCheckpointCache()},
        {reuseTransitions:true,...options});
      dispatchers.add(d);
      return Object.freeze({...d,close(){d.close();dispatchers.delete(d);}});
    }
    function generate(prompt,{maxNewTokens=32,backend="auto",groupTokens=true,tileColumns=8192,stopTokens,prefetchBytes,prefetchDepth,prefetchRequests,pipeline,reusePrefix=false}={},async=false){
      const geometry=requireWide().describe(),vocabSize=geometry.vocabSize,
        stops=stopTokens??defaultStops(vocabSize),
        options={maxNewTokens,stopTokens:stops,...(reusePrefix?{checkpointCache:getCheckpointCache()}:{}),
          stepOptions:{backend,groupTokens,tileColumns,prefetchBytes,prefetchDepth,prefetchRequests,pipeline}},
        session=languageSession(),config={vocabSize,maxSequenceLength},
        wrap=generated=>({schema:"gs-code/native-language-generation-v1",architecture:"qwen4exp",...generated,cache:cache.describe(),...(pipeline===undefined?{}:{pipelineFeedback:pipelineFeedback.describe()})});
      return async?generateNativeLanguageSessionTokensAsync(session,config,prompt,options).then(wrap):
        wrap(generateNativeLanguageSessionTokens(session,config,prompt,options));
    }
    return Object.freeze({
      describe(){return {schema:"gs-code/native-gguf-qwen4-v1",architecture:"qwen4exp",name:meta["general.name"],
        layerCount,hiddenSize,maxSequenceLength,recurrent:{config:recurrent.config,layers:layerIds,layerInfo:layers,
          totalStateBytes:layerIds.length*recurrent.stateBytes,totalParameterBytes:layers.reduce((n,l)=>n+l.parameterBytes,0)},
        moe:moe.describe(),wide:wide?.describe()??null,qsa:qsa?.describe()??null,cache:cache.describe(),pipelineFeedback:pipelineFeedback.describe(),
        ...(stateGraph?{stateGraph:stateGraph.describe()}:{}),
        scope:"Original-weight causal text hybrid execution; ordered GS FP32 policy"};},
      recurrentSession,
      attentionSession,
      describeAttentionSessions(list){check();if(!qsa)fail("missing QSA geometry");return qsa.describeSessions(list);},
      languageSession,stepBatch,createDispatcher,describeLanguageSessions,
      describeStateGraph(){check();return getStateGraph().describe();},
      describePrefixCache(){return getCheckpointCache().describe();},
      clearPrefixCache(){return getCheckpointCache().clear();},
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
      clear(){check();pipelineFeedback.invalidate();return cache.clear();},
      close(){if(!closed){checkpointCache?.close();stateGraph?.close();closed=true;for(const d of dispatchers)d.close();dispatchers.clear();moe.close();}return source.close();}
    });
  }catch(e){cache?.close();source.close();throw e;}
}

// --- merged from src/native-layer-pipeline.mjs (R9) ---
// Execute the same ordered semantic generator with a bounded asynchronous
// lookahead. The existing staging owner enforces live bytes and range count.
const _lpFail=m=>{throw Error("GS layer pipeline: "+m);};
const _lpSize=n=>Number.isSafeInteger(n)&&n>=0;
export function validateNativeLayerPipeline({prefetchBytes,prefetchDepth,prefetchRequests}){
  if(![prefetchBytes,prefetchDepth,prefetchRequests].every(_lpSize))_lpFail("invalid prefetch budget");
}
export function runNativeLayerSerial(runner){
  let next=runner.next();
  try{while(!next.done)next=runner.next();return next.value;}
  finally{runner.return();}
}
export async function runNativeLayerPipeline(runner,{layerCount,prefetch,check=()=>{},
  prefetchBytes=32*1024*1024,prefetchDepth=1,prefetchRequests=32}={}){
  validateNativeLayerPipeline({prefetchBytes,prefetchDepth,prefetchRequests});
  if(!_lpSize(layerCount)||typeof prefetch!=="function"||typeof check!=="function")_lpFail("invalid pipeline");
  const pending=new Map();
  let waitMs=0,admissionMs=0,peakLookahead=0;
  try{
    let next=runner.next(),index=0;
    while(!next.done){
      const i=next.value;
      if(i!==index++||i>=layerCount)_lpFail("invalid ordered stage");
      const current=pending.get(i);
      if(current){
        const t=performance.now();await current.wait();waitMs+=performance.now()-t;
      }
      check();
      if(prefetchBytes&&prefetchRequests){
        const admission=[];
        for(let j=i+1;j<Math.min(layerCount,i+1+prefetchDepth);j++){
          if(pending.has(j))continue;
          const batch=prefetch(j,{maxBytes:prefetchBytes,maxRequests:prefetchRequests});
          if(batch.requestedReads){
            pending.set(j,batch);peakLookahead=Math.max(peakLookahead,j-i);
            if(batch.admitted)admission.push(batch.admitted());
          }else batch.close();
        }
        // Await the start, not completion, of speculative I/O. The
        // synchronous runner can then overlap the actual reads.
        if(admission.length){const t=performance.now();await Promise.all(admission);admissionMs+=performance.now()-t;}
      }
      check();
      next=runner.next();
      if(current){await current.close();pending.delete(i);}
    }
    if(index!==layerCount)_lpFail("incomplete ordered stages");
    return {result:next.value,waitMs,admissionMs,peakLookahead};
  }finally{
    try{runner.return();}finally{await Promise.all([...pending.values()].map(b=>b.close()));}
  }
}

// --- merged from src/native-language-checkpoint.mjs (R9) ---
// Exact checkpoints for sequence engines whose state cannot be truncated
// algebraically (recurrent, hybrid, or other history-dependent execution).
// The engine supplies its physical state-union accounting and fork/restore
// operations; this cache never copies or interprets component tensors.
const _lcFail=m=>{throw Error("GS language checkpoint: "+m);};
const _lcSize=n=>Number.isSafeInteger(n)&&n>=0;
const samePrefix=(a,b)=>a.length<=b.length&&a.every((t,i)=>t===b[i]);
export function createNativeLanguageCheckpointCache({config,layerCount,describeSessions,scope,check=()=>{},
    resources=nativeResources,capacityBytes=64*1024*1024,maxEntries=32}={}){
  if(!_lcSize(config?.vocabSize)||!config.vocabSize||!_lcSize(layerCount)||!layerCount||
    typeof describeSessions!=="function"||typeof scope!=="function"||!_lcSize(capacityBytes)||!_lcSize(maxEntries)||!maxEntries)
    _lcFail("invalid configuration");
  const entries=new Set();
  let closed=false,requests=0,hits=0,exactHits=0,reusedTokens=0,insertions=0,evictions=0,reclaimedBytes=0;
  function ensure(){if(closed)_lcFail("closed cache");check();}
  function storage(extra=[]){
    const state=describeSessions([...entries].map(e=>e.session).concat(extra)),
      metadataPayloadBytes=[...entries].reduce((n,e)=>n+e.tokens.byteLength+e.logits.byteLength,0);
    return {state,metadataPayloadBytes,payloadBytes:state.physicalStateBytes+metadataPayloadBytes};
  }
  const describe=()=>({schema:"gs-code/native-language-checkpoint-cache-v1",capacityBytes,maxEntries,entries:entries.size,
    ...storage(),requests,hits,exactHits,reusedTokens,insertions,evictions,reclaimedBytes,
    accounting:"Unique retained recurrent buffers, PLE history, attention pages/indexes, token IDs and endpoint logits; live external contexts and model weights are separate."});
  const touch=e=>{entries.delete(e);entries.add(e);};
  function reclaim(target){
    let bytes=storage().payloadBytes,before=bytes;
    while(bytes>target&&entries.size){entries.delete(entries.values().next().value);evictions++;bytes=storage().payloadBytes;}
    reclaimedBytes+=before-bytes;return bytes;
  }
  const client=nativeResourceClient(resources,"language-checkpoints",reclaim);
  function lookup(ids,key){
    let best;
    for(const e of entries)if(e.key===key&&samePrefix(e.tokens,ids)&&(!best||best.tokens.length<=e.tokens.length))best=e;
    return best;
  }
  function restore(session,ids,options){
    ensure();
    const key=scope(options),best=lookup(ids,key),skip=best?.tokens.length??0,exactHit=skip===ids.length;
    // Do not truncate a recurrent state even when a longer checkpoint
    // shares all requested tokens. Only a stored boundary is a witness.
    if(best){
      const started=performance.now();
      session.restore(best.session);
      const result=exactHit?{schema:"gs-code/native-language-checkpoint-step-v1",length:skip,
        revision:session.describe().revision,shape:[1,config.vocabSize],data:best.logits.slice(),
        metrics:{tokens:0,logitRows:0,placement:{readBytes:0}}}:undefined;
      requests++;hits++;reusedTokens+=skip;if(exactHit)exactHits++;
      touch(best);client.observe(Math.max(0,best.computeNs-(performance.now()-started)*1e6));
      return {reusedTokens:skip,matchedTokens:skip,computedTokens:ids.length-skip,exactHit,eliminatedLayerRows:skip*layerCount,result};
    }
    requests++;
    return {reusedTokens:0,matchedTokens:0,computedTokens:ids.length,exactHit:false,eliminatedLayerRows:0};
  }
  function retain(ids,session,result,options,{computeNs=0}={}){
    ensure();
    if(!capacityBytes||!ids.length)return false;
    const key=scope(options),prior=lookup(ids,key);
    if(prior?.tokens.length===ids.length){touch(prior);return true;}
    if(session.describe().length!==ids.length||!(result?.data instanceof Float32Array)||
      result.data.length!==config.vocabSize)_lcFail("inconsistent endpoint");
    const budget=resources===false?capacityBytes:Math.min(capacityBytes,resources.budget());
    if(ids.length*4+result.data.byteLength>budget)return false;
    const snapshot=session.fork(),physical=describeSessions([snapshot]).physicalStateBytes;
    if(physical+ids.length*4+result.data.byteLength>budget)return false;
    const entry={key,tokens:Uint32Array.from(ids),session:snapshot,logits:result.data.slice(),computeNs:Math.max(0,computeNs)};
    return client.run(()=>{
      entries.add(entry);insertions++;
      while(entries.size>maxEntries||storage().payloadBytes>budget){entries.delete(entries.values().next().value);evictions++;}
      client.observe(entry.computeNs);client.update(storage().payloadBytes);
      return entries.has(entry);
    })&&entries.has(entry);
  }
  function clear(){ensure();entries.clear();client.update(0);return describe();}
  function close(){if(!closed){closed=true;entries.clear();client.close();}}
  return Object.freeze({restore,retain,describe,clear,close});
}

// --- merged from src/native-tensor-moe-gguf.mjs (R10) ---
// Architecture binding for sparse FFN execution on the shared GGUF source
// and compact matrix cache. No model-specific arithmetic is duplicated.
const _mgFail=m=>{throw new Error("GS GGUF MoE: "+m);};
const _mgPos=n=>Number.isSafeInteger(n)&&n>0;
const _mgSame=(a,b)=>a.length===b.length&&a.every((x,i)=>x===b[i]);
// The dense/hybrid model adapter is deliberately separate from the MoE
// component. This binds the real Qwen4 FFN tensors, not its attention,
// recurrent state, PLE or hyper-connection computation.
export function bindNativeGGUFMoE(source,cache){
  {
    const meta=source.metadata,architecture=meta["general.architecture"],get=k=>meta[architecture+"."+k];
    if(architecture!=="qwen4exp")_mgFail("no sparse FFN adapter for architecture "+architecture);
    const h=get("embedding_length"),d=get("expert_feed_forward_length"),E=get("expert_count"),K=get("expert_used_count"),
      shared=get("expert_shared_feed_forward_length"),layers=get("block_count");
    if(![h,d,E,K,shared,layers].every(_mgPos))_mgFail("invalid model sparse FFN dimensions");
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
        if(!t||t.bytes===null||!_mgSame(t.dimensions,shape))_mgFail("missing or incompatible sparse parameter "+name(l,key));
        if(["gate","up","down"].includes(key))routed+=t.bytes;else always+=t.bytes;
      }
      layerInfo.push(Object.freeze({layer:l,routedBytes:routed,sharedAndRouterBytes:always,oneExpertBytes:routed/E,
        maximumSingleTokenBytes:always+routed/E*K}));
      routedBytes+=routed;sharedAndRouterBytes+=always;
    }
    let closed=false;
    function check(layer){
      if(closed)_mgFail("source is closed");
      if(!Number.isSafeInteger(layer)||layer<0||layer>=layers)_mgFail("invalid sparse layer");
      source.assertUnchanged();
    }
    function parameters(layer){
      const get=(key,slice=[])=>cache.get(name(layer,key),{slice});
      return {router:get("router"),
        loadExpert(id){if(!Number.isSafeInteger(id)||id<0||id>=E)_mgFail("invalid expert");return {gate:get("gate",[id]),up:get("up",[id]),down:get("down",[id])};},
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

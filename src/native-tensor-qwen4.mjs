import { joinNativeTensorRows as joinRows, generateNativeLanguageSessionTokens, generateNativeLanguageSessionTokensAsync, equalNativeTensorBits, orderedTensorScores, decodeTensorNumber, joinNativeTensorRows, encodeTensorNumber, softmaxTensorRow, accumulateTensorWeightedRows } from "./native-language-model.mjs";
import { configuredTensorDispatchPolicy, createTensorExecutionFeedback, tensorDispatchHost, tensorDispatchKey } from "./native-sequence-demand.mjs";
import { configuredNativeExecutionKnowledge, nativeExecutionEnvironment, compileNativeTensor, createNativeTensorParameter, prepareNativeTensorExecution, executeTensorRowReuse, tensorRowReuseEligible } from "./native-tensor.mjs";
import { hashObject } from "./snapshot.mjs";
import { createNativeWorkCoordinator } from "./evolution.mjs";
import { nativeResourceClient, nativeResources } from "./native-resources.mjs";
import { availableParallelism } from "node:os";
import { createHash } from "node:crypto";
import { openSync, closeSync, readSync, readFileSync, existsSync, fstatSync, read as readFileRange } from "node:fs";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { AsyncLocalStorage } from "node:async_hooks";
import { createStorageArena } from "./native-storage-lifetime.mjs";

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

// --- Merged from src/native-tensor-qwen4.mjs (GS-CODE-RETIRE-ROOT-MJS-MASS-CLUSTER-R11) ---
// Original Qwen4 parameter bindings for the shared compressed-attention
// component. One source and one compact cache serve every hybrid layer.
const _r11g1_fail=m=>{throw new Error("GS Qwen4 QSA: "+m);};
const _r11g1_positive=n=>Number.isSafeInteger(n)&&n>0;
const _r11g1_same=(a,b)=>a.length===b.length&&a.every((v,i)=>v===b[i]);
export function bindNativeGGUFQwen4QSA(source,cache,{pageTokens=64}={}){
  const get=k=>source.metadata["qwen4exp."+k],
    layerCount=get("block_count"),hiddenSize=get("embedding_length"),maxLength=get("context_length"),
    recurrent=get("attention.recurrent_layers"),ratios=get("attention.compress_ratios"),
    queryHeads=get("attention.head_count"),kvHeads=get("attention.head_count_kv"),headWidth=get("attention.key_length"),
    valueWidth=get("attention.value_length"),indexHeads=get("attention.indexer.head_count"),indexWidth=get("attention.indexer.key_length"),
    topK=get("attention.indexer.top_k"),rotaryWidth=get("rope.dimension_count"),ropeTheta=get("rope.freq_base"),
    epsilon=get("attention.layer_norm_rms_epsilon"),sections=get("rope.dimension_sections");
  if(!_r11g1_positive(layerCount)||!_r11g1_positive(maxLength)||!Array.isArray(recurrent)||recurrent.length!==layerCount||
    !Array.isArray(ratios)||ratios.length!==layerCount||ratios.some((r,i)=>recurrent[i]?r!==0:!_r11g1_positive(r))||
    !Array.isArray(sections)||sections.length!==4||sections.some(n=>!Number.isSafeInteger(n)||n<0)||
    sections.reduce((n,v)=>n+v,0)!==rotaryWidth/2)_r11g1_fail("incompatible QSA layer or rotary geometry");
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
      if(!t||t.bytes===null||!_r11g1_same(t.dimensions,shape))_r11g1_fail("missing or incompatible parameter "+name(layer,key));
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
        if(!saved||saved.layer!==layer)_r11g1_fail("incompatible QSA checkpoint");
        session.restore(saved.session,options);return describe();
      },
      step(hidden,{backend="auto",expectedRevision}={}){
        source.assertUnchanged();const prior=session.describe(),m=hidden?.length/hiddenSize;
        if(!_r11g1_positive(m)||prior.length+m>maxLength)_r11g1_fail("invalid input or context length");
        if(expectedRevision!==undefined&&expectedRevision!==prior.revision)_r11g1_fail("stale revision");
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
    source.assertUnchanged();if(!layers.has(layer)||!Array.isArray(requests)||!requests.length)_r11g1_fail("invalid QSA batch");
    const seen=new Set(),staged=[];
    for(const request of requests){
      const handle=request?.session,saved=handles.get(handle);
      if(!saved||saved.layer!==layer||seen.has(handle))_r11g1_fail("incompatible or duplicate QSA session");
      seen.add(handle);const prior=saved.session.describe(),m=request.hidden?.length/hiddenSize,parent=request.parent??null;
      if(parent!==null&&(!Number.isSafeInteger(parent)||parent<0||parent>=staged.length))_r11g1_fail("invalid QSA parent");
      const endLength=(parent===null?prior.length:staged[parent].endLength)+m;
      if(!_r11g1_positive(m)||endLength>maxLength)_r11g1_fail("invalid input or context length");
      if(request.expectedRevision!==undefined&&request.expectedRevision!==prior.revision)_r11g1_fail("stale revision");
      staged.push({session:saved.session,fork:saved.session.fork(),hidden:request.hidden,revision:prior.revision,parent,endLength});
    }
    const before=cache.describe(),bindings=Object.fromEntries(Object.keys(suffixes).map(k=>[k,cache.get(name(layer,k))])),
      batch=stepNativeTensorQSABatch(staged.map(s=>({session:s.fork,hidden:s.hidden,parent:s.parent})),bindings,{backend});
    source.assertUnchanged();const after=cache.describe();
    for(const s of staged)if(s.session.describe().revision!==s.revision)_r11g1_fail("stale revision");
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
    staticMatrices(layer){if(!layers.has(layer))_r11g1_fail("not a QSA layer");return Object.keys(suffixes).map(k=>name(layer,k));},
    session(layer){source.assertUnchanged();const found=layers.get(layer);if(!found)_r11g1_fail("not a QSA layer");return wrap(layer,createNativeTensorQSASession(found.model));},
    equalStates(a,b){
      source.assertUnchanged();const x=handles.get(a),y=handles.get(b);
      if(!x||!y)_r11g1_fail("unknown QSA session");
      return x.layer===y.layer&&equalNativeTensorQSAStates(x.session,y.session);
    },
    describeSessions(list){
      source.assertUnchanged();if(!Array.isArray(list))_r11g1_fail("expected QSA session list");
      return describeNativeTensorQSASessions(list.map(h=>{const s=handles.get(h);if(!s)_r11g1_fail("unknown QSA session");return s.session;}));
    }
  });
}

// --- Merged from src/native-tensor-qwen4.mjs (GS-CODE-RETIRE-ROOT-MJS-MASS-CLUSTER-R11) ---
// One lifecycle cost selector for qualified exact routes. No replay of
// production requests, no process-wide thread mutation and no approximation.
const inferenceWork=createNativeWorkCoordinator();
const _r11g2_fail=m=>{throw Error("GS pipeline feedback: "+m);};
const size=n=>Number.isSafeInteger(n)&&n>=0;
const _r11g2_positive=n=>size(n)&&n>0;
const band=n=>n>0?Math.floor(Math.log2(n)):-1;
const routeId=r=>JSON.stringify([r.prefetchBytes,r.prefetchDepth,r.prefetchRequests,r.threads]);
function parallelBackend(backend,caps){
  return caps.supported.some(b=>b.startsWith("cpu-"))&&["auto","cpu-scalar","cpu-avx2","cpu-avx512","wasm-hybrid"].includes(backend);
}
function requestedThreads(scope,route,caps){
  if(!parallelBackend(scope.backend??"auto",caps))return 1;
  const configured=process.env.GS_CODE_TENSOR_THREADS,ordinary=configured===undefined?(scope.tokens===1?2:4):Number(configured);
  if(!_r11g2_positive(ordinary))_r11g2_fail("invalid tensor thread configuration");
  return Math.min(availableParallelism(),ordinary,nativeTensorThreadBudget()??Infinity,route.threads??Infinity);
}
export function nativePipelineRoutes({maxBytes=64*1024*1024,maxDepth=2,maxRequests=32,maxThreads,objective="latency"}={},
  {layerCount,tokens,backend="auto",caps=tensorBackendCapabilities(),resources=nativeResources}={}){
  if(![maxBytes,maxDepth,maxRequests,layerCount].every(size)||maxThreads!==undefined&&!_r11g2_positive(maxThreads)||!["latency","cpu-time"].includes(objective))
    _r11g2_fail("invalid route budget");
  const env=process.env.GS_CODE_TENSOR_THREADS,configured=env===undefined?undefined:Number(env),outer=nativeTensorThreadBudget();
  if(configured!==undefined&&!_r11g2_positive(configured))_r11g2_fail("invalid tensor thread configuration");
  const ceiling=Math.min(availableParallelism(),configured??Infinity,outer??Infinity,maxThreads??Infinity);
  // The baseline retains the ordinary shape-dependent kernel heuristic.
  // Additional caps may reduce, but never increase, its parallelism.
  const explicitCap=maxThreads===undefined?outer??null:ceiling,
    canThread=parallelBackend(backend,caps),
    economy=Math.max(1,Math.floor(Math.min(ceiling,configured??(tokens===1?2:4))/2)),
    depth=Math.min(maxDepth,Math.max(0,layerCount-1)),
    budget=resources===false?maxBytes:Math.min(maxBytes,Math.max(0,resources.budget()-resources.stats().estimatedBytes)),
    routes=new Map();
  function add(prefetchBytes,prefetchDepth,threads){
    const r=Object.freeze({prefetchBytes,prefetchDepth,prefetchRequests:prefetchBytes?maxRequests:0,threads});
    routes.set(routeId(r),r);
  }
  add(0,0,explicitCap);
  if(canThread&&Math.min(ceiling,configured??(tokens===1?2:4))>economy)add(0,0,economy);
  if(budget&&depth&&maxRequests){
    add(Math.max(1,Math.floor(budget/2)),1,explicitCap);
    add(budget,depth,explicitCap);
    if(canThread&&Math.min(ceiling,configured??(tokens===1?2:4))>economy)add(budget,depth,economy);
  }
  return {routes:[...routes.values()],objective,budget,ceiling};
}
export function createNativePipelineFeedback({resources=nativeResources,feedbackOptions,work=inferenceWork,knowledge,modelRevision,layout}={}){
  const feedback=createTensorExecutionFeedback({...feedbackOptions,...(knowledge&&modelRevision?{knowledge}:{})});
  let serial=0,active=0,discarded=0;
  // Mark other execution on this model while a measured request is suspended.
  // Background contention outside the model remains part of the host cost.
  function invalidate(){serial++;}
  function enter(){const overlap=active>0;active++;return {serial:++serial,overlap};}
  function leave(){active--;}
  async function run(scope,policy,execute){
    const caps=tensorBackendCapabilities(),{routes,objective}=nativePipelineRoutes(policy,{...scope,caps,resources}),
      host=tensorDispatchHost(caps),pool=resources===false?null:resources.stats(),coordination=work.stats(),
      regime={...(knowledge&&modelRevision?{environment:nativeExecutionEnvironment(),layout:layout??null}:{}),
        coordination:{enabled:coordination.enabled,mode:coordination.mode,slots:coordination.maxConcurrent,
          ioSlots:coordination.maxConcurrentIO,waitMs:coordination.waitBudgetMs},
        layers:scope.layerCount,language:scope.language,
        contextBand:band(scope.contextLength+1),backend:scope.backend,logits:scope.logits,
        tileColumns:scope.tileColumns,groupTokens:scope.groupTokens,
        host:host.identity,supported:caps.supported,profile:["auto","wasm-hybrid"].includes(scope.backend)?configuredTensorDispatchPolicy(caps)?.describe()??null:null,
        environmentThreads:process.env.GS_CODE_TENSOR_THREADS??null,outerThreads:nativeTensorThreadBudget()??null,
        resourceBudget:pool?.maxBytes??null,headroomBand:pool?band(Math.max(0,pool.maxBytes-pool.estimatedBytes)):null,
        cacheCapacity:scope.cacheCapacity,cachePolicy:scope.cachePolicy,residentBand:band(scope.residentBytes),
        resident:scope.residentBytes>0},
      key=JSON.stringify({...regime,tokens:scope.tokens,...(knowledge&&modelRevision?{modelRevision}:{}),costGeometry:scope.costGeometry??null}),
      affinity=knowledge&&modelRevision&&scope.costGeometry?{
        family:hashObject(["gs-code/streaming-language-cost-v1",scope.costGeometry,regime,band(scope.tokens)]),
        subject:modelRevision}:undefined;
    const choices=routes.map(routeId),ticket=feedback.acquire(key,choices,objective,affinity),route=routes[choices.indexOf(ticket.route)],
      requested=requestedThreads(scope,route,caps),activity=enter(),queued=performance.now();
    try{
      const attempt=await work.computeGroup(requested,async(granted,permit)=>{
        const started=performance.now(),cpuStart=process.cpuUsage();
        const headroom=resources===false?route.prefetchBytes:Math.max(0,resources.budget()-resources.stats().estimatedBytes);
        const prefetchBytes=Math.min(route.prefetchBytes,headroom);
        const actual=Object.freeze({...route,threads:Math.min(requested,granted),prefetchBytes,
          ...(prefetchBytes?{}:{prefetchDepth:0,prefetchRequests:0})});
        const result=await withNativeTensorThreadBudget(actual.threads,()=>execute(actual));
        const cpu=process.cpuUsage(cpuStart),receipt={wallNs:Math.max(1,(performance.now()-started)*1e6),cpuNs:(cpu.user+cpu.system)*1000,work:scope.tokens};
        const reason=activity.overlap||serial!==activity.serial?"overlapping-model-execution":
          granted<requested||actual.prefetchBytes!==route.prefetchBytes?"resource-constrained-route":
          !permit.coordinated&&work.stats().enabled?"cpu-admission-bypass":
          result.metrics?.prefetch?.deferredReads>0?"storage-admission-deferred":undefined;
        const measurement=reason?(discarded++,{...ticket,...receipt,discarded:reason}):feedback.observe(ticket,receipt);
        return {...result,metrics:{...result.metrics,pipeline:{...measurement,configuration:actual,requestedConfiguration:route,
          permit,admissionMs:started-queued,candidates:routes,
          scope:"live whole-step cost; context and residency bands, not identical-input timing"}}};
      },{kind:"tensor-inference"});
      return attempt.value;
    }finally{leave();}
  }
  // Explicit async read-ahead and adaptive execution share one CPU
  // admission path. Required requests retain exact execution on fallback.
  async function runExact(scope,execute){
    const requested=requestedThreads(scope,{},tensorBackendCapabilities()),queued=performance.now();enter();
    try{
      return (await work.computeGroup(requested,async(granted,permit)=>{
        const admissionMs=performance.now()-queued,threads=Math.min(requested,granted);
        const result=await withNativeTensorThreadBudget(threads,execute);
        return {...result,metrics:{...result.metrics,computeAdmission:{permit,threads,admissionMs}}};
      },{kind:"tensor-inference"})).value;
    }finally{leave();}
  }
  return Object.freeze({run,runExact,enter,leave,invalidate,describe:()=>({...feedback.describe(),discarded,active,coordination:work.stats()})});
}

// --- Merged from src/native-tensor-qwen4.mjs (GS-CODE-RETIRE-ROOT-MJS-MASS-CLUSTER-R12) ---
// One asynchronous admission queue over an existing transactional batch
// executor. Neither batching nor transport changes the numeric contract.
const _r12g1_fail=m=>{throw Error("GS language dispatch: "+m);};
const _r12g1_size=n=>Number.isSafeInteger(n)&&n>=0,_r12g1_positive=n=>_r12g1_size(n)&&n>0;
const abortError=()=>Object.assign(Error("GS language dispatch: request cancelled"),{name:"AbortError",code:"GS_REQUEST_CANCELLED"});
// Compress common causal paths into maximal runs between branches and
// endpoints. The root is an opaque, engine-proven state identity, not a
// token hash or a context length. Never join equal suffixes of different
// histories. Work is linear in the submitted token rows.
export function planNativeLanguageSharedPrefixes(requests){
  if(!Array.isArray(requests)||!requests.length)_r12g1_fail("invalid prefix requests");
  const roots=new Map(),segments=[],paths=requests.map(()=>[]),terminal=new Set();
  let logicalRows=0,evaluatedRows=0;
  for(const [i,r] of requests.entries()){
    if(r.root===undefined||!_r12g1_positive(r.tokens?.length))_r12g1_fail("invalid prefix request");
    logicalRows+=r.tokens.length;
    let group=roots.get(r.root);if(!group){group=[];roots.set(r.root,group);}
    group.push(i);
  }
  const tasks=[];
  function split(members,offset,parent){
    const groups=new Map();
    for(const i of members){
      const tokens=requests[i].tokens;
      if(offset===tokens.length){terminal.add(parent);continue;}
      const token=tokens[offset];let group=groups.get(token);
      if(!group){group=[];groups.set(token,group);}group.push(i);
    }
    for(const group of groups.values())tasks.push({members:group,offset,parent});
  }
  for(const members of roots.values())split(members,0,null);
  for(let at=0;at<tasks.length;at++){
    const {members,offset,parent}=tasks[at],rootIndex=members[0],first=requests[rootIndex].tokens;
    let end=first.length;
    for(let j=1;j<members.length;j++){
      const tokens=requests[members[j]].tokens,limit=Math.min(end,tokens.length);
      let p=offset+1;while(p<limit&&tokens[p]===first[p])p++;end=p;
    }
    const index=segments.length,tokens=first.slice(offset,end);
    segments.push({rootIndex,parent,tokens,offset:evaluatedRows});
    evaluatedRows+=tokens.length;
    for(const i of members)paths[i].push(index);
    split(members,end,index);
  }
  return {segments,paths,terminal,logicalRows,evaluatedRows,eliminatedRows:logicalRows-evaluatedRows,rootGroups:roots.size};
}

export function createNativeLanguageDispatcher({openSession,stepBatch,config,stopTokens=[],checkpointCache},{
  maxBatchRequests=8,maxBatchTokens=128,maxOutputBytes=32*1024*1024,maxWaitMs=2,
  maxQueuedRequests=256,maxQueuedTokens=config?.maxSequenceLength,reuseTransitions=false
}={}){
  if(typeof openSession!=="function"||typeof stepBatch!=="function"||!_r12g1_positive(config?.vocabSize)||!_r12g1_positive(config?.maxSequenceLength)||
    ![maxBatchRequests,maxBatchTokens,maxOutputBytes,maxQueuedRequests,maxQueuedTokens].every(_r12g1_positive)||
    !Number.isFinite(maxWaitMs)||maxWaitMs<0||maxWaitMs>2147483647||typeof reuseTransitions!=="boolean")_r12g1_fail("invalid configuration");
  const c=Object.freeze({...config}),stops=[...stopTokens],owned=new WeakSet(),pending=new WeakMap();
  let queue=[],queuedTokens=0,timer,immediate,closed=false,running=false,serial=0,
    submitted=0,completed=0,failed=0,cancelled=0,waves=0,sharedWaves=0,sharedRequests=0,
    totalRows=0,evaluatedRows=0,eliminatedRows=0,eliminatedLayerRows=0,evaluatedOutputRows=0,prefixSharedWaves=0,
    transitionHits=0,transitionReusedRows=0,transitionOnlyWaves=0,
    outputBytes=0,peakQueued=0,peakWaveRows=0,peakWaveRequests=0,peakWaveOutputBytes=0,
    totalQueueMs=0,totalExecutionMs=0,sourceReadBytes=0,oversizedWaves=0;
  const limits=Object.freeze({maxBatchRequests,maxBatchTokens,maxOutputBytes,maxWaitMs,maxQueuedRequests,maxQueuedTokens});
  const now=()=>performance.now();
  function describe(){return {schema:"gs-code/native-language-dispatch-v1",limits,closed,running,queuedRequests:queue.length,queuedTokens,
    submitted,completed,failed,cancelled,waves,sharedWaves,sharedRequests,totalRows,evaluatedRows,eliminatedRows,
    eliminatedLayerRows,evaluatedOutputRows,prefixSharedWaves,transitionHits,transitionReusedRows,transitionOnlyWaves,outputBytes,peakQueued,
    peakWaveRows,peakWaveRequests,peakWaveOutputBytes,totalQueueMs,totalExecutionMs,sourceReadBytes,oversizedWaves,
    accounting:"Wave output and row targets; excludes persistent model state, kernel workspace and OS cache. Oversized individual steps run alone."};}
  function checkOwned(session){if(closed)_r12g1_fail("closed dispatcher");if(!owned.has(session))_r12g1_fail("unknown session");}
  function open(){if(closed)_r12g1_fail("closed dispatcher");const s=openSession();owned.add(s);return s;}
  function fork(session,options){checkOwned(session);if(pending.has(session))_r12g1_fail("session has a pending step");const s=session.fork(options);owned.add(s);return s;}
  function clearTimer(){
    if(timer!==undefined){clearTimeout(timer);timer=undefined;}
    if(immediate!==undefined){clearImmediate(immediate);immediate=undefined;}
  }
  function settle(job,error,result){
    if(job.done)return;
    job.done=true;pending.delete(job.session);job.signal?.removeEventListener("abort",job.abort);
    if(error){if(error.code==="GS_REQUEST_CANCELLED")cancelled++;else failed++;job.reject(error);}
    else{completed++;job.resolve(result);}
  }
  function remove(job){
    const i=queue.indexOf(job);
    if(i<0)return false;
    queue.splice(i,1);queuedTokens-=job.tokens.length;return true;
  }
  function selection(){
    if(!queue.length)return [];
    const first=queue[0],group=[first];let rows=first.tokens.length,bytes=first.bytes;
    if(rows>maxBatchTokens||bytes>maxOutputBytes)return group;
    for(let i=1;i<queue.length&&group.length<maxBatchRequests;i++){
      const j=queue[i];if(j.key!==first.key)continue;
      if(rows+j.tokens.length>maxBatchTokens||bytes+j.bytes>maxOutputBytes)break;
      rows+=j.tokens.length;bytes+=j.bytes;group.push(j);
    }
    return group;
  }
  function schedule(){
    if(running||closed||!queue.length){if(!queue.length||closed)clearTimer();return;}
    const group=selection(),rows=group.reduce((n,j)=>n+j.tokens.length,0),bytes=group.reduce((n,j)=>n+j.bytes,0),
      delay=Math.max(0,queue[0].queuedAt+maxWaitMs-now());
    if(group.length>=maxBatchRequests||rows>=maxBatchTokens||bytes>=maxOutputBytes||delay===0){
      if(immediate===undefined){clearTimer();immediate=setImmediate(()=>{immediate=undefined;drain();});}
    }else if(timer===undefined&&immediate===undefined)timer=setTimeout(()=>{timer=undefined;drain();},Math.ceil(delay));
  }
  function drain(){
    if(closed||running||!queue.length)return;
    clearTimer();running=true;
    const group=selection(),started=now(),valid=[];
    for(const job of group){
      remove(job);
      try{
        if(job.signal?.aborted)throw abortError();
        const state=job.session.describe();
        if(state.revision!==job.revision)_r12g1_fail("stale revision");
        if(state.length+job.tokens.length>c.maxSequenceLength)_r12g1_fail("context length exceeded");
        valid.push(job);
      }catch(error){settle(job,error);}
    }
    try{
      if(valid.length){
        const wave=++serial,rows=valid.reduce((n,j)=>n+j.tokens.length,0),bytes=valid.reduce((n,j)=>n+j.bytes,0);
        waves++;if(valid.length>1){sharedWaves++;sharedRequests+=valid.length;}
        if(rows>maxBatchTokens||bytes>maxOutputBytes)oversizedWaves++;
        peakWaveRows=Math.max(peakWaveRows,rows);peakWaveRequests=Math.max(peakWaveRequests,valid.length);
        peakWaveOutputBytes=Math.max(peakWaveOutputBytes,bytes);
        const begin=now(),batch=stepBatch(valid.map(j=>({session:j.session,tokens:j.tokens,expectedRevision:j.revision})),valid[0].options),
          elapsed=now()-begin;
        if(!Array.isArray(batch.results)||batch.results.length!==valid.length)_r12g1_fail("invalid batch result coverage");
        const sharing=batch.metrics?.prefixSharing,transition=batch.metrics?.transitionReuse,physicalRows=sharing?.evaluatedRows??rows,
          physicalOutputs=sharing?.evaluatedOutputRows??bytes/(c.vocabSize*4);
        totalExecutionMs+=elapsed;totalRows+=rows;evaluatedRows+=physicalRows;eliminatedRows+=rows-physicalRows;
        eliminatedLayerRows+=sharing?.eliminatedLayerRows??0;evaluatedOutputRows+=physicalOutputs;
        if((sharing?.eliminatedRows??0)>(transition?.reusedTokens??0))prefixSharedWaves++;
        transitionHits+=transition?.hits??0;transitionReusedRows+=transition?.reusedTokens??0;
        if(transition?.hits&&!physicalRows)transitionOnlyWaves++;
        outputBytes+=bytes;sourceReadBytes+=batch.metrics?.placement?.readBytes??0;
        for(const [i,job] of valid.entries()){
          const result=batch.results[i],queueMs=Math.max(0,started-job.queuedAt);
          totalQueueMs+=queueMs;
          // Shared wave costs are reported once by the dispatcher. A
          // member receipt does not pretend that all weight reads belong
          // to that member; wave ID identifies the common execution.
          settle(job,null,{...result,metrics:{...result.metrics,dispatch:{wave,requests:valid.length,rows,evaluatedRows:physicalRows,eliminatedRows:rows-physicalRows,
            evaluatedOutputRows:physicalOutputs,outputBytes:bytes,queueMs,executionMs:elapsed,...(sharing?{prefixSharing:structuredClone(sharing)}:{}),
            ...(transition?{transitionReuse:structuredClone(transition)}:{})}}});
        }
      }
    }catch(error){for(const job of valid)settle(job,error);}
    finally{running=false;schedule();}
  }
  function step(session,tokens,{backend="auto",groupTokens=true,logits="last",tileColumns=8192,expectedRevision,reuseTransitions:reuse=reuseTransitions,signal}={}){
    return new Promise((resolve,reject)=>{
      checkOwned(session);
      if(pending.has(session))_r12g1_fail("session has a pending step");
      if(signal?.aborted)throw abortError();
      if(signal!==undefined&&(typeof signal.addEventListener!=="function"||typeof signal.removeEventListener!=="function"))_r12g1_fail("invalid cancellation signal");
      if(!(Array.isArray(tokens)||tokens instanceof Uint32Array)||!tokens.length)_r12g1_fail("invalid token IDs");
      const ids=Array.from(tokens);
      if(!ids.every(t=>_r12g1_size(t)&&t<c.vocabSize))_r12g1_fail("invalid token IDs");
      const state=session.describe(),revision=expectedRevision??state.revision;
      if(!_r12g1_size(revision)||revision!==state.revision)_r12g1_fail("stale revision");
      if(state.length+tokens.length>c.maxSequenceLength)_r12g1_fail("context length exceeded");
      if(typeof backend!=="string"||typeof groupTokens!=="boolean"||!["last","all"].includes(logits)||!_r12g1_positive(tileColumns)||typeof reuse!=="boolean")_r12g1_fail("invalid step options");
      const bytes=(logits==="last"?1:tokens.length)*c.vocabSize*4;
      if(!_r12g1_positive(bytes)||queue.length>=maxQueuedRequests||queuedTokens+tokens.length>maxQueuedTokens)_r12g1_fail("queue capacity exceeded");
      const options={backend,groupTokens,logits,tileColumns,reuseTransitions:reuse},key=JSON.stringify(options),job={session,tokens:Uint32Array.from(ids),revision,
        signal,options,key,bytes,queuedAt:now(),resolve,reject,done:false};
      job.abort=()=>{if(remove(job)){settle(job,abortError());schedule();}};
      signal?.addEventListener("abort",job.abort,{once:true});
      pending.set(session,job);queue.push(job);queuedTokens+=job.tokens.length;
      submitted++;peakQueued=Math.max(peakQueued,queue.length);
      schedule();
    });
  }
  function release(session){
    checkOwned(session);const job=pending.get(session);
    if(job&&remove(job))settle(job,abortError());
    owned.delete(session);schedule();
  }
  async function generate(prompt,{maxNewTokens=32,stopTokens=stops,backend="auto",groupTokens=true,tileColumns=8192,reusePrefix=false,reuseTransitions:reuse=reusePrefix&&reuseTransitions,signal}={}){
    if(signal?.aborted)throw abortError();
    const session=open(),dispatch={waves:0,sharedWaves:0,queueMs:0,executionMs:0,transitionHits:0,transitionReusedRows:0};
    const facade={describe:()=>session.describe(),
      fork:()=>session.fork(),
      restore:saved=>{checkOwned(session);if(signal?.aborted)throw abortError();return session.restore(saved);},
      stepAsync:async(tokens,options)=>{
      const result=await step(session,tokens,{...options,reuseTransitions:reuse,signal}),d=result.metrics.dispatch;
      dispatch.waves++;if(d.requests>1)dispatch.sharedWaves++;
      dispatch.queueMs+=d.queueMs;dispatch.executionMs+=d.executionMs;
      if(result.metrics.transitionReuse){dispatch.transitionHits++;dispatch.transitionReusedRows+=result.metrics.transitionReuse.reusedTokens;}
      return result;
    }};
    try{
      const result=await generateNativeLanguageSessionTokensAsync(facade,c,prompt,{maxNewTokens,stopTokens,
        ...(reusePrefix&&checkpointCache?{checkpointCache}:{}),stepOptions:{backend,groupTokens,tileColumns}});
      if(signal?.aborted)throw abortError();
      return {...result,metrics:{...result.metrics,dispatch}};
    }finally{if(!closed)release(session);}
  }
  function close(){
    if(closed)return;
    closed=true;clearTimer();
    for(const j of queue)settle(j,abortError());
    queue=[];queuedTokens=0;
  }
  return Object.freeze({open,fork,step,generate,release,describe,close});
}

// --- Merged from src/native-tensor-qwen4.mjs (GS-CODE-RETIRE-ROOT-MJS-MASS-CLUSTER-R12) ---
// Model-local canonical causal addresses and weak materializations.
// A history is a persistent sequence of compact token runs. Incremental
// digests only locate candidates; exact token comparison proves equality.
// Different numerical states at the same address remain distinct.
const _r12g2_fail=m=>{throw Error("GS language state graph: "+m);};
export function createNativeLanguageStateGraph({empty,equivalent,resources=nativeResources,transitionCapacityBytes=16*1024*1024}){
  if(!Array.isArray(empty)||typeof equivalent!=="function"||!Number.isSafeInteger(transitionCapacityBytes)||transitionCapacityBytes<0)
    _r12g2_fail("invalid state graph");
  const histories=new Map(),materializations=new WeakMap(),owned=new WeakSet(),pathData=new WeakMap(),advances=new WeakMap();
  let pathsCreated=1,pathsUnified=0,pathComparisons=0,pathComparisonNs=0,
    materializationsCreated=1,unified=0,comparisons=0,comparisonNs=0,distinctVariants=0,
    pathEntries=0,stateEntries=0,tokenBytes=0;
  // Weak indexes never keep tensor payloads alive. Finalizers remove
  // only their own entry, even if a replacement has since been installed.
  function remove({map,key,ref,kind,bucket,bytes}){
    if(map.get(key)!==ref)return;
    map.delete(key);
    if(kind==="path"){
      pathEntries--;tokenBytes-=bytes;
      if(!map.size&&histories.get(bucket)===map)histories.delete(bucket);
    }else stateEntries--;
  }
  const cleanup=new FinalizationRegistry(remove);
  function track(map,key,value,kind,bucket,bytes=0){
    const ref=new WeakRef(value);
    map.set(key,ref);
    if(kind==="path"){pathEntries++;tokenBytes+=bytes;}else stateEntries++;
    cleanup.register(value,{map,key,ref,kind,bucket,bytes},ref);
  }
  function node(path,payload,id){
    const result=Object.freeze({id,path,length:path.length,states:Object.freeze(payload)});
    owned.add(result);return result;
  }
  const emptyPath=Object.freeze({length:0});
  pathData.set(emptyPath,{id:0,hash:createHash("sha256").update("GS language causal tokens v1\0")});
  const root=node(emptyPath,empty,0);
  // Compare backward across different run boundaries. A shared ancestor
  // proves the entire remaining prefix in constant time.
  function samePath(a,b){
    if(a.length!==b.length)return false;
    let x=pathData.get(a),y=pathData.get(b),ai=x.segment?.length??0,bi=y.segment?.length??0;
    while(a.length&&b.length){
      if(a===b&&ai===bi)return true;
      const n=Math.min(ai,bi);
      if(!equalNativeTensorBits(x.segment,y.segment,ai-n,bi-n,n))return false;
      ai-=n;bi-=n;
      if(!ai){a=x.parent;x=pathData.get(a);ai=x.segment?.length??0;}
      if(!bi){b=y.parent;y=pathData.get(b);bi=y.segment?.length??0;}
    }
    return a===emptyPath&&b===emptyPath;
  }
  function certifyAdvance(parent,path){
    let destinations=advances.get(parent);
    if(!destinations){destinations=new WeakSet();advances.set(parent,destinations);}
    destinations.add(path);return path;
  }
  function advance(parent,tokens){
    if(!owned.has(parent)||!tokens?.length||!Number.isSafeInteger(parent.length+tokens.length))_r12g2_fail("invalid causal transition");
    const segment=Uint32Array.from(tokens,t=>{
      if(!Number.isSafeInteger(t)||t<0||t>0xffffffff)_r12g2_fail("invalid token edge");
      return t;
    }),hash=pathData.get(parent.path).hash.copy();
    // Process-local lookup; the exact u32 comparison is independent
    // of the digest and of how callers partition the token stream.
    hash.update(Buffer.from(segment.buffer,segment.byteOffset,segment.byteLength));
    const length=parent.length+segment.length,key=length+":"+hash.copy().digest("hex"),
      proposed=Object.freeze({length});
    pathData.set(proposed,{id:pathsCreated,parent:parent.path,segment,hash});
    let map=histories.get(key);
    if(map){
      for(const [id,ref] of map){
        const candidate=ref.deref();
        if(!candidate)continue; // finalizer owns metadata reclamation
        const started=performance.now();pathComparisons++;
        const equal=samePath(proposed,candidate);
        pathComparisonNs+=(performance.now()-started)*1e6;
        if(equal){pathsUnified++;return certifyAdvance(parent,candidate);}
      }
    }else{map=new Map();histories.set(key,map);}
    track(map,pathsCreated++,proposed,"path",key,segment.byteLength);return certifyAdvance(parent,proposed);
  }
  function intern(path,states){
    if(!pathData.has(path)||!Array.isArray(states)||states.length!==root.states.length)_r12g2_fail("invalid materialization");
    if(path===emptyPath){
      if(states===root.states||equivalent(states,root.states))return root;
      _r12g2_fail("inconsistent empty materialization");
    }
    let map=materializations.get(path);if(!map){map=new Map();materializations.set(path,map);}
    let variants=0;
    for(const [key,ref] of map){
      const candidate=ref.deref();
      if(!candidate){
        cleanup.unregister(ref);remove({map,key,ref,kind:"state"});continue;
      }
      variants++;
      const started=performance.now();comparisons++;
      const equal=states===candidate.states||equivalent(states,candidate.states);
      comparisonNs+=(performance.now()-started)*1e6;
      if(equal){unified++;return candidate;}
    }
    if(variants)distinctVariants++;
    const result=node(path,states,materializationsCreated++);
    track(map,result.id,result,"state");return result;
  }
  // Transition receipts own only detached output payload. Their endpoints
  // are weak: the graph never becomes a second cache of model state.
  const transitions=new Map(),conflicted=new WeakMap();
  function conflicts(parent,path){
    let paths=conflicted.get(parent);if(!paths){paths=new WeakMap();conflicted.set(parent,paths);}
    let scopes=paths.get(path);if(!scopes){scopes=new Set();paths.set(path,scopes);}
    return scopes;
  }
  let transitionClient,transitionBytes=0,transitionHits=0,transitionMisses=0,transitionStores=0,
    transitionEvictions=0,transitionReclaimedBytes=0,transitionConflictCount=0,closed=false;
  const edgeCleanup=new FinalizationRegistry(({key,record})=>{
    if(transitions.get(key)!==record)return;
    removeTransition(key);transitionClient?.update(transitionBytes);
  });
  function removeTransition(key){
    const r=transitions.get(key);if(!r)return;
    transitions.delete(key);edgeCleanup.unregister(r.sourceToken);edgeCleanup.unregister(r.targetToken);
    transitionBytes-=r.bytes;transitionEvictions++;
  }
  function reclaimTransitions(target){
    const before=transitionBytes;
    while(transitionBytes>target&&transitions.size)removeTransition(transitions.keys().next().value);
    transitionReclaimedBytes+=before-transitionBytes;return transitionBytes;
  }
  function edgeKey(parent,path,scope){
    if(!owned.has(parent)||!advances.get(parent)?.has(path)||typeof scope!=="string")_r12g2_fail("invalid transition identity");
    return JSON.stringify([parent.id,pathData.get(path).id,scope]);
  }
  function findTransition(parent,path,scope,rows){
    if(rows!==1&&rows!==path.length-parent.length)_r12g2_fail("invalid transition output demand");
    const key=edgeKey(parent,path,scope),r=transitions.get(key),target=r?.target.deref();
    if(closed||!transitionCapacityBytes||conflicted.get(parent)?.get(path)?.has(scope)){transitionMisses++;return;}
    if(r&&(!target||r.source.deref()!==parent)){
      removeTransition(key);transitionClient?.update(transitionBytes);
    }
    if(!target||r.source.deref()!==parent||r.rows<rows){transitionMisses++;return;}
    const started=performance.now(),data=r.data.slice((r.rows-rows)*r.vocab),routing=r.routing.map(l=>({
      layer:l.layer,routing:{ids:l.routing.ids.slice(),weights:l.routing.weights.slice(),shape:l.routing.shape.slice()},
      metrics:{reused:true,tokens:0}}));
    transitions.delete(key);transitions.set(key,r);transitionHits++;
    transitionClient.run(()=>transitionClient.observe(Math.max(0,r.computeNs-(performance.now()-started)*1e6)));
    return {node:target,data,shape:[rows,r.vocab],perLayer:routing};
  }
  function rememberTransition(parent,path,scope,target,result,{computeNs=0}={}){
    const key=edgeKey(parent,path,scope);
    if(closed||!transitionCapacityBytes||conflicted.get(parent)?.get(path)?.has(scope))return false;
    if(!owned.has(target)||target.path!==path||target.length<=parent.length)_r12g2_fail("invalid transition target");
    const rows=result.shape?.[0],vocab=result.shape?.[1],data=result.data,
      routing=result.metrics?.perLayer??[];
    if(!Number.isSafeInteger(rows)||rows<1||!Number.isSafeInteger(vocab)||vocab<1||
      !(data instanceof Float32Array)||data.length!==rows*vocab||!Number.isFinite(computeNs)||computeNs<0||
      !Array.isArray(routing)||routing.some(l=>!ArrayBuffer.isView(l.routing?.ids)||!(l.routing?.weights instanceof Float32Array)||!Array.isArray(l.routing?.shape)))
      _r12g2_fail("invalid transition receipt");
    if(rows!==1&&rows!==target.length-parent.length)_r12g2_fail("invalid transition output extent");
    // A route's finite ordered contractions are replayable independently
    // of batch composition. Do not move exceptional outputs into that
    // equivalence class.
    const prior=transitions.get(key),previousTarget=prior?.target.deref();
    if(!data.every(Number.isFinite)||routing.some(l=>!l.routing.weights.every(Number.isFinite))){
      if(previousTarget){conflicts(parent,path).add(scope);removeTransition(key);transitionClient?.update(transitionBytes);transitionConflictCount++;}
      return false;
    }
    if(prior&&previousTarget){
      const n=Math.min(rows,prior.rows)*vocab;
      if(previousTarget!==target||prior.vocab!==vocab||
        !equalNativeTensorBits(prior.data,data,prior.data.length-n,data.length-n,n)||
        prior.routing.length!==routing.length||routing.some((l,i)=>{
          const p=prior.routing[i];return p.layer!==l.layer||p.routing.shape.length!==l.routing.shape.length||
            p.routing.shape.some((n,j)=>n!==l.routing.shape[j])||!equalNativeTensorBits(p.routing.ids,l.routing.ids)||
            !equalNativeTensorBits(p.routing.weights,l.routing.weights);
        })){
        conflicts(parent,path).add(scope);removeTransition(key);transitionClient?.update(transitionBytes);transitionConflictCount++;return false;
      }
      if(prior.rows>=rows)return true;
    }
    const bytes=data.byteLength+routing.reduce((n,l)=>n+l.routing.ids.byteLength+l.routing.weights.byteLength+128,0)+256+key.length*2,
      budget=resources===false?transitionCapacityBytes:Math.min(transitionCapacityBytes,resources.budget());
    if(bytes>budget)return false;
    transitionClient??=nativeResourceClient(resources,"language-transitions",reclaimTransitions);
    const record={source:new WeakRef(parent),target:new WeakRef(target),sourceToken:{},targetToken:{},rows,vocab,bytes,computeNs,
      data:data.slice(),routing:routing.map(l=>({layer:l.layer,routing:{ids:l.routing.ids.slice(),weights:l.routing.weights.slice(),shape:l.routing.shape.slice()}}))};
    transitionClient.run(()=>{
      if(prior)removeTransition(key);
      reclaimTransitions(budget-bytes);
      transitions.set(key,record);transitionBytes+=bytes;transitionStores++;
      edgeCleanup.register(parent,{key,record},record.sourceToken);
      edgeCleanup.register(target,{key,record},record.targetToken);
      transitionClient.update(transitionBytes);transitionClient.observe(computeNs);
    });
    return transitions.get(key)===record;
  }
  function close(){
    if(closed)return;closed=true;reclaimTransitions(0);transitionClient?.close();
  }
  function describe(){
    return {schema:"gs-code/native-language-state-graph-v1",pathsCreated,pathsUnified,pathComparisons,pathComparisonNs,
      materializationsCreated,unifiedMaterializations:unified,distinctVariants,comparisons,comparisonNs,
      weakPathEntries:pathEntries,weakStateEntries:stateEntries,historyTokenBytes:tokenBytes,
      transitions:{entries:transitions.size,estimatedBytes:transitionBytes,capacityBytes:transitionCapacityBytes,
        hits:transitionHits,misses:transitionMisses,stores:transitionStores,evictions:transitionEvictions,
        reclaimedBytes:transitionReclaimedBytes,conflicts:transitionConflictCount,retainedStateBytes:0},
      accounting:"Weak index entries and compact history runs may include dead objects until collection; state payload is owned by live cursors or retained checkpoints. JS/hash metadata is not included in token bytes."};
  }
  return Object.freeze({root,advance,intern,findTransition,rememberTransition,describe,close});
}

// --- Merged from src/native-tensor-qwen4.mjs (GS-CODE-RETIRE-ROOT-MJS-MASS-CLUSTER-R13) ---
// Causal block selection and gated GQA over the shared paged KV executor.
// The index stores one immutable pooled key per completed block, plus an
// ordered sum for the incomplete tail. Raw full-block index keys can die.
const f=Math.fround,models=new WeakMap(),sessions=new WeakMap();
const _r13g1_fail=m=>{throw new Error("GS QSA: "+m);};
const _r13g1_positive=n=>Number.isSafeInteger(n)&&n>0;
const _r13g1_same=(a,b)=>a.length===b.length&&a.every((v,i)=>v===b[i]);
const _r13g1_size=a=>a.reduce((n,v)=>n*v,1);
const checked=n=>{if(!Number.isSafeInteger(n*4)||n<0)_r13g1_fail("shape overflow");return n;};
const decl=(n,s)=>"input "+n+":f32("+s.join(",")+");";
const keyGroup=(x,shape)=>createNativeTensorParameter(shape,x);
function finiteArray(x,n,name){
  if(!(x instanceof Float32Array||Array.isArray(x))||x.length!==n)_r13g1_fail("invalid "+name+" length");
  const a=x instanceof Float32Array?x:Float32Array.from(x,decodeTensorNumber);
  if(!a.every(Number.isFinite))_r13g1_fail("nonfinite "+name);
  return a;
}
function normal(row,weight,eps){
  let sum=0;
  for(const v of row)sum=f(sum+f(v*v));
  const den=f(Math.sqrt(f(f(sum/row.length)+eps)));
  for(let j=0;j<row.length;j++)row[j]=f(f(row[j]/den)*weight[j]);
}
function tables(c,position){
  const half=c.rotaryWidth/2,cos=new Float32Array(half),sin=new Float32Array(half);
  // Ordinary text positions use the same coordinate in every MRoPE section.
  // Frequency progression is defined by the rotated width, not head width.
  const factor=f(c.ropeTheta**(-2/c.rotaryWidth));
  let angle=f(position);
  for(let j=0;j<half;j++){cos[j]=f(Math.cos(angle));sin[j]=f(Math.sin(angle));angle=f(angle*factor);}
  return {cos,sin};
}
function rotate(row,{cos,sin}){
  const half=cos.length;
  for(let j=0;j<half;j++){
    const a=row[j],b=row[j+half];
    row[j]=f(f(a*cos[j])-f(b*sin[j]));row[j+half]=f(f(b*cos[j])+f(a*sin[j]));
  }
}
function configuration({hiddenSize,queryHeads,kvHeads,headWidth,valueWidth=headWidth,indexHeads,indexWidth,compressionRatio,
  topK,rotaryWidth,ropeTheta=10000,epsilon=1e-6,pageTokens=64,scale}={}){
  if(![hiddenSize,queryHeads,kvHeads,headWidth,valueWidth,indexHeads,indexWidth,compressionRatio,topK,rotaryWidth,pageTokens].every(_r13g1_positive)||
    queryHeads%kvHeads||headWidth!==valueWidth||compressionRatio<2||topK%compressionRatio||rotaryWidth%2||rotaryWidth>Math.min(headWidth,indexWidth)||
    !(Number.isFinite(ropeTheta)&&ropeTheta>0)||!(f(epsilon)>0&&Number.isFinite(f(epsilon))))_r13g1_fail("invalid geometry");
  const budget=checked(topK+compressionRatio-1),qWidth=checked(queryHeads*headWidth),kWidth=checked(kvHeads*headWidth),
    vWidth=checked(kvHeads*valueWidth),iqWidth=checked(indexHeads*indexWidth);
  for(const n of [hiddenSize*2*qWidth,hiddenSize*kWidth,hiddenSize*vWidth,hiddenSize*iqWidth,hiddenSize*indexWidth,
    queryHeads*valueWidth*hiddenSize,pageTokens*kvHeads*(headWidth+valueWidth),pageTokens*indexWidth])checked(n);
  const attnScale=scale===undefined?f(1/f(Math.sqrt(headWidth))):f(scale);
  if(!Number.isFinite(attnScale)||attnScale<=0)_r13g1_fail("invalid scale");
  return Object.freeze({hiddenSize,queryHeads,kvHeads,headWidth,valueWidth,indexHeads,indexWidth,compressionRatio,topK,rotaryWidth,
    ropeTheta:f(ropeTheta),epsilon:f(epsilon),pageTokens,scale:attnScale,budget,qWidth,kWidth,vWidth,iqWidth});
}
export function compileNativeTensorQSA(config){
  const c=configuration(config),h=c.hiddenSize;
  const parameterShapes=Object.freeze(Object.fromEntries(Object.entries({qGate:[h,2*c.qWidth],k:[h,c.kWidth],v:[h,c.vWidth],
    qNorm:[c.headWidth],kNorm:[c.headWidth],indexQ:[h,c.iqWidth],indexK:[h,c.indexWidth],indexQNorm:[c.indexWidth],
    indexKNorm:[c.indexWidth],out:[c.queryHeads*c.valueWidth,h]}).map(([k,v])=>[k,Object.freeze(v)])));
  const schema="gs-code/native-tensor-qsa-v1",
    numericPolicy="ordered-f32-partial-split-half-rope-pooled-key-scaled-relu-stable-block-rank-tail-v1",
    semanticConfig=Object.fromEntries(Object.entries(c).filter(([k])=>k!=="pageTokens")),
    model=Object.freeze({schema,numericPolicy,semanticHash:hashObject({schema,numericPolicy,config:semanticConfig}),config:c,parameterShapes});
  models.set(model,{graphs:new Map(),queryGraphs:new Map()});return model;
}
function modelState(model){const s=models.get(model);if(!s)_r13g1_fail("expected compiled QSA");return s;}
function graphSet(model,m,score){
  const c=model.config,h=c.hiddenSize,cache=modelState(model).graphs,key=m+":"+score;
  if(cache.has(key)){const found=cache.get(key);cache.delete(key);cache.set(key,found);return found;}
  const p=n=>decl(n,model.parameterShapes[n]);
  const pre=compileNativeTensor(decl("x",[m,h])+["qGate","k","v","indexK",...(score?["indexQ"]:[])].map(p).join("")+
    "output qGateOut=matmul(x,qGate);output keys=matmul(x,k);output values=matmul(x,v);output rawIndex=matmul(x,indexK);"+
    (score?"output indexQueries=matmul(x,indexQ);":""));
  const post=compileNativeTensor(decl("context",[m,c.queryHeads*c.valueWidth])+decl("gate",[m,c.qWidth])+p("out")+
    "output result=matmul(mul(context,sigmoid(gate)),out);");
  const value={pre,post};cache.set(key,value);if(cache.size>6)cache.delete(cache.keys().next().value);return value;
}
function queryGraph(model,rows){
  const cache=modelState(model).queryGraphs;
  if(cache.has(rows)){const g=cache.get(rows);cache.delete(rows);cache.set(rows,g);return g;}
  const g=compileNativeTensor(decl("x",[rows,model.config.hiddenSize])+decl("indexQ",model.parameterShapes.indexQ)+"output result=matmul(x,indexQ);");
  cache.set(rows,g);if(cache.size>4)cache.delete(cache.keys().next().value);return g;
}
function bind(model,bindings){
  if(!bindings||Object.keys(bindings).length!==Object.keys(model.parameterShapes).length||
    Object.keys(model.parameterShapes).some(n=>!Object.hasOwn(bindings,n)))_r13g1_fail("invalid parameter bindings");
  const p={},norms={},ids={};
  for(const [name,shape] of Object.entries(model.parameterShapes)){
    const value=bindings[name],packed=resolveNativeTensorWeight(value);
    if(shape.length===1){
      if(packed&&!_r13g1_same(packed.shape,[shape[0],1]))_r13g1_fail("invalid "+name+" shape");
      const a=finiteArray(packed?decodeNativeTensorWeights(packed):value,shape[0],name);
      norms[name]=a;ids[name]=packed?.identity??keyGroup(a,shape).identity;
    }else{p[name]=keyGroup(value,shape);ids[name]=p[name].identity;}
  }
  return {p,norms,identity:hashObject({model:model.semanticHash,parameters:ids})};
}
function newIndex(c){
  // Pages are append-only beyond the visible prefix. All earlier pages
  // are immutable. Divergence copies just the occupied prefix of a tail.
  return {pages:[],blocks:0,tail:new Float32Array(c.indexWidth),tailCount:0};
}
function indexFork(index){return {...index,pages:index.pages.slice(),tail:index.tail.slice()};}
function appendBlock(index,key,c){
  const d=c.indexWidth,pageSize=c.pageTokens,id=index.blocks,pageId=Math.floor(id/pageSize),slot=id%pageSize;
  let page=index.pages[pageId],copied=0;
  if(!page||page.used!==slot){
    const next={used:slot,data:new Float32Array(pageSize*d)};
    if(slot){next.data.set(page.data.subarray(0,slot*d));copied=slot*d*4;}
    index.pages[pageId]=page=next;
  }
  page.data.set(key,slot*d);page.used=slot+1;index.blocks++;
  return copied;
}
function addIndex(index,raw,c,norm){
  for(let j=0;j<c.indexWidth;j++)index.tail[j]=index.tailCount===0?raw[j]:f(index.tail[j]+raw[j]);
  index.tailCount++;
  if(index.tailCount!==c.compressionRatio)return {completed:0,copied:0};
  const pooled=index.tail.map(v=>f(v*f(1/c.compressionRatio)));
  normal(pooled,norm,c.epsilon);rotate(pooled,tables(c,index.blocks*c.compressionRatio));
  const copied=appendBlock(index,pooled,c);
  index.tail.fill(0);index.tailCount=0;
  return {completed:1,copied};
}
const better=(a,b)=>a.score>b.score||a.score===b.score&&a.id<b.id;
function heapInsert(heap,item,limit){
  if(!limit)return;
  // Root is the worst admitted block. Stable block-id ties are independent
  // of page layout, batching and execution order.
  if(heap.length<limit){
    let i=heap.length;heap.push(item);
    while(i){const p=(i-1)>>1;if(!better(heap[p],heap[i]))break;[heap[p],heap[i]]=[heap[i],heap[p]];i=p;}
  }else if(better(item,heap[0])){
    heap[0]=item;let i=0;
    while(true){let j=2*i+1;if(j>=heap.length)break;
      if(j+1<heap.length&&better(heap[j],heap[j+1]))j++;
      if(!better(heap[i],heap[j]))break;[heap[i],heap[j]]=[heap[j],heap[i]];i=j;
    }
  }
}
function rangesFromBlocks(blocks,tailCount,c){
  const tailStart=blocks.total*c.compressionRatio,r=c.compressionRatio;
  // Rank completed blocks as units. Only the causal tail is incomplete.
  // Attention consumes the selected cells in chronological order.
  const pieces=blocks.ranked.map(b=>[b.id*r,(b.id+1)*r]);
  if(tailCount)pieces.push([tailStart,tailStart+tailCount]);
  pieces.sort((a,b)=>a[0]-b[0]);const ranges=[];
  for(const piece of pieces){
    const last=ranges.at(-1);if(last&&last[1]===piece[0])last[1]=piece[1];else ranges.push(piece);
  }
  return ranges;
}
function select(index,query,c,hardware){
  const n=index.blocks*c.compressionRatio+index.tailCount;
  if(n<=c.budget)return {ranges:[[0,n]],scoreProducts:0,scoredBlocks:0,scratchBytes:0};
  const limit=c.topK/c.compressionRatio,heap=[],d=c.indexWidth,weight=f(1/f(Math.sqrt(d))),
    scores=new Float32Array(c.pageTokens),totals=new Float32Array(c.pageTokens);
  for(let page=0,start=0;start<index.blocks;page++,start+=c.pageTokens){
    const count=Math.min(c.pageTokens,index.blocks-start),keys=index.pages[page].data.subarray(0,count*d),row=scores.subarray(0,count);
    totals.fill(0,0,count);
    for(let h=0;h<c.indexHeads;h++){
      const q=query.subarray(h*d,(h+1)*d);
      if(!hardware.scores(q,keys,row,d,count,count,1))orderedTensorScores(q,keys,row,d,count,count,1);
      for(let b=0;b<count;b++)totals[b]=f(totals[b]+f(Math.max(0,row[b])*weight));
    }
    for(let b=0;b<count;b++){if(!Number.isFinite(totals[b]))_r13g1_fail("nonfinite index score");heapInsert(heap,{id:start+b,score:totals[b]},limit);}
  }
  heap.sort((a,b)=>better(a,b)?-1:better(b,a)?1:0);
  return {ranges:rangesFromBlocks({total:index.blocks,ranked:heap},index.tailCount,c),
    scoreProducts:index.blocks*c.indexHeads*d,scoredBlocks:index.blocks,scratchBytes:scores.byteLength+totals.byteLength,rankingCandidates:heap.length};
}
function indexReport(i,c){
  return {blocks:i.blocks,tailTokens:i.tailCount,pooledBytes:i.blocks*c.indexWidth*4,
    tailBytes:i.tail.byteLength,reservedBytes:i.pages.length*c.pageTokens*c.indexWidth*4+i.tail.byteLength,
    originalRawBytes:(i.blocks*c.compressionRatio+i.tailCount)*c.indexWidth*4};
}
function exportIndex(i,c){
  const pooled=new Float32Array(i.blocks*c.indexWidth);
  for(let p=0,start=0;start<i.blocks;p++,start+=c.pageTokens){
    const n=Math.min(c.pageTokens,i.blocks-start)*c.indexWidth;
    pooled.set(i.pages[p].data.subarray(0,n),start*c.indexWidth);
  }
  return {...indexReport(i,c),pooled,tail:i.tail.slice()};
}
function newKV(c,scope){return createNativeTensorKVCache({kvHeads:c.kvHeads,keyWidth:c.headWidth,valueWidth:c.valueWidth,pageTokens:c.pageTokens,scope});}
function transition(model,m,{qg,k,v,raw,iq},prior,norms,gate,backend){
  const c=model.config,scoring=prior.length+m>c.budget,
    q=new Float32Array(m*c.qWidth),selection=[],index=indexFork(prior.index),kv=prior.kv.fork(),
    hardware=createTensorBackend(isTensorLinearBackend(backend)?"js":backend);
  let completedBlocks=0,indexCopiedBytes=0,scoreProducts=0,scoredBlocks=0,selectionScratchBytes=0,rankingCandidates=0;
  for(let i=0;i<m;i++){
    const pos=prior.length+i,rope=tables(c,pos);
    for(let h=0;h<c.queryHeads;h++){
      const from=(i*c.queryHeads+h)*2*c.headWidth,to=(i*c.queryHeads+h)*c.headWidth,row=q.subarray(to,to+c.headWidth);
      row.set(qg.subarray(from,from+c.headWidth));gate.set(qg.subarray(from+c.headWidth,from+2*c.headWidth),to);
      normal(row,norms.qNorm,c.epsilon);rotate(row,rope);
    }
    for(let h=0;h<c.kvHeads;h++){
      const at=(i*c.kvHeads+h)*c.headWidth,row=k.subarray(at,at+c.headWidth);normal(row,norms.kNorm,c.epsilon);rotate(row,rope);
    }
    const added=addIndex(index,raw.subarray(i*c.indexWidth,(i+1)*c.indexWidth),c,norms.indexKNorm);
    completedBlocks+=added.completed;indexCopiedBytes+=added.copied;
    let query;
    if(pos+1>c.budget){
      query=iq.subarray(i*c.iqWidth,(i+1)*c.iqWidth);
      for(let h=0;h<c.indexHeads;h++){const row=query.subarray(h*c.indexWidth,(h+1)*c.indexWidth);normal(row,norms.indexQNorm,c.epsilon);rotate(row,rope);}
    }
    const chosen=select(index,query,c,hardware);selection.push(chosen.ranges);
    scoreProducts+=chosen.scoreProducts;scoredBlocks+=chosen.scoredBlocks;
    selectionScratchBytes=Math.max(selectionScratchBytes,chosen.scratchBytes);rankingCandidates=Math.max(rankingCandidates,chosen.rankingCandidates??0);
  }
  kv.append(k,v);
  const attention=kv.attend(q,{queryHeads:c.queryHeads,offset:prior.length,scale:c.scale,maskMode:"prefix",
    backend:isTensorLinearBackend(backend)?"js":backend,selection});
  const denseTokens=m*prior.length+m*(m+1)/2;
  return {context:attention.data,index,kv,length:prior.length+m,selection,metrics:{tokens:m,selectionBudget:c.budget,denseTokens,
    attendedTokens:attention.metrics.selectedTokens,skippedTokens:denseTokens-attention.metrics.selectedTokens,
    indexQueryProjection:scoring,completedBlocks,indexCopiedBytes,scoredBlocks,indexScoreProducts:scoreProducts,selectionScratchBytes,rankingCandidates,
    rawIndexHistoryRetainedBytes:0,index:indexReport(index,c),kv:kv.describe(),attention:attention.metrics,
    indexHardware:hardware.report()}};
}
export function stepNativeTensorQSABatch(requests,bindings,{backend="auto"}={}){
  if(!Array.isArray(requests)||!requests.length)_r13g1_fail("invalid QSA batch");
  const model=sessions.get(requests[0]?.session)?.model;
  modelState(model);
  const c=model.config,h=c.hiddenSize,seen=new Set();
  let rows=0;
  const entries=[];
  for(const request of requests){
    const handle=request?.session,saved=sessions.get(handle),s=saved?.state,m=request?.hidden?.length/h;
    if(!saved||saved.model!==model||seen.has(handle))_r13g1_fail("incompatible or duplicate QSA session");
    if(request.expectedRevision!==undefined&&request.expectedRevision!==s.revision)_r13g1_fail("stale revision");
    const prior=s.current,revision=s.revision,start=rows,parent=request.parent??null;
    if(parent!==null&&(!Number.isSafeInteger(parent)||parent<0||parent>=entries.length))_r13g1_fail("invalid QSA parent");
    const ancestor=parent===null?null:entries[parent],root=ancestor?.root??prior;
    if(root!==prior&&!(root.length===0&&prior.length===0&&root.identity===null&&prior.identity===null))_r13g1_fail("incompatible QSA parent state");
    const length=ancestor?ancestor.length+ancestor.m:prior.length;
    if(!_r13g1_positive(m)||!Number.isSafeInteger((length+m)*c.kWidth*4)||!Number.isSafeInteger((rows+m)*2*c.qWidth*4))_r13g1_fail("invalid token count");
    seen.add(handle);rows+=m;
    entries.push({s,prior,revision,start,m,length,parent,root,x:finiteArray(request.hidden,m*h,"hidden")});
  }
  const {p,norms,identity}=bind(model,bindings);
  for(const e of entries)if(e.prior.identity!==null&&e.prior.identity!==identity)_r13g1_fail("state belongs to different parameters");
  const x=joinNativeTensorRows(entries.map(e=>e.x)),scored=entries.filter(e=>e.length+e.m>c.budget),
    scoreRows=scored.reduce((n,e)=>n+e.m,0),allScore=scoreRows===rows,
    {pre,post}=graphSet(model,rows,allScore),params=Object.fromEntries(["qGate","k","v","indexK",...(allScore?["indexQ"]:[])].map(n=>[n,p[n]])),
    projected=prepareNativeTensorExecution(pre,params,{backend}).run({x}),
    qg=projected.outputs.qGateOut.data,k=projected.outputs.keys.data,v=projected.outputs.values.data,
    raw=projected.outputs.rawIndex.data,gate=new Float32Array(rows*c.qWidth);
  // Do not project index queries for otherwise short sequences just
  // because a different request happens to need sparse selection.
  const queries=scoreRows&&!allScore?prepareNativeTensorExecution(queryGraph(model,scoreRows),{indexQ:p.indexQ},{backend})
    .run({x:joinNativeTensorRows(scored.map(e=>e.x))}):null,
    iq=allScore?projected.outputs.indexQueries.data:queries?.outputs.result.data;
  if(![qg,k,v,raw,...(iq?[iq]:[])].every(a=>a.every(Number.isFinite)))_r13g1_fail("nonfinite projection");
  let at=0;for(const e of scored){e.iq=iq.subarray(at*c.iqWidth,(at+e.m)*c.iqWidth);at+=e.m;}
  const next=[];
  for(const e of entries){
    const end=e.start+e.m,view=(a,width)=>a?.subarray(e.start*width,end*width),
      prior=e.parent===null?e.prior:next[e.parent];
    next.push(transition(model,e.m,{qg:view(qg,2*c.qWidth),k:view(k,c.kWidth),v:view(v,c.vWidth),
      raw:view(raw,c.indexWidth),iq:e.iq},prior,norms,view(gate,c.qWidth),backend));
  }
  const context=joinNativeTensorRows(next.map(r=>r.context)),
    result=prepareNativeTensorExecution(post,{out:p.out},{backend}).run({context,gate}),data=result.outputs.result.data;
  if(!data.every(Number.isFinite))_r13g1_fail("nonfinite attention output");
  const common={requests:entries.length,tokens:rows,joinedInputBytes:x.buffer===entries[0].x.buffer?0:x.byteLength,
    indexQueryProjection:scoreRows>0,indexQueryRows:scoreRows,
    packedMatmulCalls:(projected.metrics.packedWeights?.matmulCalls??0)+(queries?.metrics.packedWeights?.matmulCalls??0)+(result.metrics.packedWeights?.matmulCalls??0),
    materializedPackedInputs:(projected.metrics.packedWeights?.materializedInputs??0)+(queries?.metrics.packedWeights?.materializedInputs??0)+(result.metrics.packedWeights?.materializedInputs??0),
    parameterCopyBytes:(projected.metrics.residentParameters?.parameterCopyBytes??0)+(queries?.metrics.residentParameters?.parameterCopyBytes??0)+(result.metrics.residentParameters?.parameterCopyBytes??0)};
  const results=entries.map((e,i)=>({schema:"gs-code/native-tensor-qsa-step-v1",shape:[e.m,h],length:next[i].length,revision:e.revision+1,
    data:data.subarray(e.start*h,(e.start+e.m)*h),selection:next[i].selection,
    metrics:{...next[i].metrics,...(entries.length===1?common:{sharedProjections:true})}}));
  for(const e of entries)if(e.s.revision!==e.revision)_r13g1_fail("stale revision");
  for(let i=0;i<entries.length;i++){
    const e=entries[i],r=next[i];e.s.current={identity,index:r.index,kv:r.kv,length:r.length};e.s.revision++;
  }
  return {data,results,metrics:common};
}
function makeSession(model,current){
  const c=model.config,s={current,revision:0};
  const check=expected=>{if(expected!==undefined&&s.revision!==expected)_r13g1_fail("stale revision");};
  const api=Object.freeze({
    describe:()=>({schema:model.schema,semanticHash:model.semanticHash,parameterIdentity:s.current.identity,length:s.current.length,revision:s.revision,
      index:indexReport(s.current.index,c),kv:s.current.kv.describe()}),
    exportState(){return {...api.describe(),index:exportIndex(s.current.index,c),kv:s.current.kv.exportState()};},
    fork({expectedRevision}={}){check(expectedRevision);return makeSession(model,s.current);},
    restore(other,{expectedRevision}={}){
      check(expectedRevision);const saved=sessions.get(other);if(!saved||saved.model!==model)_r13g1_fail("incompatible checkpoint");
      const v=saved.snapshot();if(s.current.identity!==null&&v.identity!==null&&s.current.identity!==v.identity)_r13g1_fail("checkpoint parameter mismatch");
      s.current=v;s.revision++;return api.describe();
    },
    step(hidden,bindings,{expectedRevision,backend="auto"}={}){
      return stepNativeTensorQSABatch([{session:api,hidden,expectedRevision}],bindings,{backend}).results[0];
    }
  });
  // current is immutable as a logical prefix; hidden append capacity can
  // be reused by a linear continuation without affecting earlier forks.
  sessions.set(api,{model,state:s,snapshot:()=>s.current});return api;
}
export function createNativeTensorQSASession(model){
  modelState(model);return makeSession(model,{identity:null,index:newIndex(model.config),kv:newKV(model.config,model.semanticHash),length:0});
}
export function equalNativeTensorQSAStates(a,b){
  const x=sessions.get(a),y=sessions.get(b);
  if(!x||!y)_r13g1_fail("unknown QSA session");
  if(x.model!==y.model)return false;
  const p=x.snapshot(),q=y.snapshot(),c=x.model.config;
  if(p===q)return true;
  if(p.length!==q.length||p.identity!==q.identity||!equalNativeTensorKVStates(p.kv,q.kv))return false;
  const i=p.index,j=q.index;
  if(i.blocks!==j.blocks||i.tailCount!==j.tailCount||!equalNativeTensorBits(i.tail,j.tail))return false;
  for(let page=0,start=0;start<i.blocks;page++,start+=c.pageTokens){
    const u=i.pages[page],v=j.pages[page];
    if(u!==v&&!equalNativeTensorBits(u.data,v.data,0,0,Math.min(c.pageTokens,i.blocks-start)*c.indexWidth))return false;
  }
  return true;
}
export function describeNativeTensorQSASessions(handles){
  if(!Array.isArray(handles))_r13g1_fail("expected sessions");
  const all=handles.map(h=>{const s=sessions.get(h);if(!s)_r13g1_fail("unknown QSA session");return s.snapshot();});
  const pages=new Set(),tails=new Set();let logicalIndexBytes=0;
  for(const i of all){for(const p of i.index.pages)pages.add(p);tails.add(i.index.tail);
    logicalIndexBytes+=i.index.blocks*i.index.tail.length*4+i.index.tail.byteLength;}
  return {sessions:all.length,logicalIndexBytes,reservedIndexBytes:[...pages].reduce((n,p)=>n+p.data.byteLength,0)+[...tails].reduce((n,t)=>n+t.byteLength,0),
    kv:describeNativeTensorKVCaches(all.map(i=>i.kv))};
}

// --- Merged from src/native-tensor-qwen4.mjs (GS-CODE-RETIRE-ROOT-MJS-MASS-CLUSTER-R13) ---
// Read-only GGUF v2/v3 index and bounded tensor access. No dependency on a
// particular inference engine, model registry, or quantization toolchain.
const _r13g2_fail=m=>{throw new Error("GS GGUF: "+m);};
const schema="gs-code/native-gguf-v1";
const sourceCacheOwners=new WeakMap();
const integer=(x,what)=>{
  const n=typeof x==="bigint"?Number(x):x;
  if(!Number.isSafeInteger(n)||n<0)_r13g2_fail("invalid "+what);
  return n;
};
const product=(a,what)=>a.reduce((p,v)=>integer(p*v,what),1);
function readExact(fd,buffer,position){
  let at=0;while(at<buffer.length){const n=readSync(fd,buffer,at,buffer.length-at,position+at);if(!n)_r13g2_fail("unexpected end of file");at+=n;}
  return buffer;
}
function cursor(fd,size){
  const buffer=Buffer.allocUnsafe(Math.min(size,65536));let base=-1,end=-1,p=0;
  function seek(n){if(!Number.isSafeInteger(n)||n<0||n>size)_r13g2_fail("invalid file position");p=n;}
  function take(n){
    const next=p+integer(n,"read length");
    if(!Number.isSafeInteger(next)||next>size)_r13g2_fail("truncated metadata");
    let value;
    if(n>buffer.length)value=readExact(fd,Buffer.allocUnsafe(n),p);
    else{
      if(p<base||next>end){base=p;end=p+Math.min(buffer.length,size-p);readExact(fd,buffer.subarray(0,end-base),p);}
      value=buffer.subarray(p-base,next-base);
    }
    p=next;return value;
  }
  const u32=()=>take(4).readUInt32LE(),u64=()=>integer(take(8).readBigUInt64LE(),"uint64");
  const string=()=>{const n=u64();return take(n).toString("utf8");};
  const skip=n=>seek(p+n);
  return {take,u32,u64,string,skip,get position(){return p;},size};
}
const scalarBytes=Object.freeze({0:1,1:1,2:2,3:2,4:4,5:4,6:4,7:1,10:8,11:8,12:8});
function scalar(c,type){
  const b=c.take(scalarBytes[type]);
  switch(type){
    case 0:return b.readUInt8();
    case 1:return b.readInt8();
    case 2:return b.readUInt16LE();
    case 3:return b.readInt16LE();
    case 4:return b.readUInt32LE();
    case 5:return b.readInt32LE();
    case 6:return b.readFloatLE();
    case 7:{const v=b[0];if(v>1)_r13g2_fail("invalid boolean");return Boolean(v);}
    case 10:case 11:{const v=type===10?b.readBigUInt64LE():b.readBigInt64LE();return v>=BigInt(Number.MIN_SAFE_INTEGER)&&v<=BigInt(Number.MAX_SAFE_INTEGER)?Number(v):v.toString();}
    case 12:return b.readDoubleLE();
    default:_r13g2_fail("unsupported metadata value type "+type);
  }
}
function metadataValue(c,type,includeTokenizer,key){
  if(type===8)return c.string();
  if(type!==9){
    if(!Object.hasOwn(scalarBytes,type))_r13g2_fail("unsupported metadata value type "+type);
    return scalar(c,type);
  }
  const itemType=c.u32(),count=c.u64();
  if(itemType!==8&&!Object.hasOwn(scalarBytes,itemType))_r13g2_fail("unsupported metadata array type "+itemType);
  // Large tokenizer tables are not needed for a tensor inventory. Skip their
  // bytes without retaining them. Small arrays remain available to adapters.
  const retain=count<=256||includeTokenizer&&key.startsWith("tokenizer.");
  if(itemType===8){
    if(count>Math.floor((c.size-c.position)/8))_r13g2_fail("truncated string array");
    if(retain)return Array.from({length:count},()=>c.string());
    for(let i=0;i<count;i++)c.skip(c.u64());
  }else{
    if(retain)return Array.from({length:count},()=>scalar(c,itemType));
    c.skip(product([count,scalarBytes[itemType]],"metadata array bytes"));
  }
  return Object.freeze({arrayType:itemType,count,omitted:true});
}
function readShard(path,includeTokenizer){
  const fd=openSync(path,"r");
  try{
    const reader=createNativeTensorGGMLFileReader(fd),stat={size:reader.size};
    const c=cursor(fd,integer(stat.size,"file size"));
    if(c.take(4).toString("ascii")!=="GGUF")_r13g2_fail("invalid magic");
    const version=c.u32();if(version!==2&&version!==3)_r13g2_fail("unsupported version "+version);
    const tensorCount=c.u64(),metadataCount=c.u64(),metadata=Object.create(null),tensors=[];
    if(metadataCount>Math.floor((stat.size-c.position)/13))_r13g2_fail("invalid metadata count");
    for(let i=0;i<metadataCount;i++){
      const key=c.string(),type=c.u32();
      if(Object.hasOwn(metadata,key))_r13g2_fail("duplicate metadata key "+key);
      metadata[key]=metadataValue(c,type,includeTokenizer,key);
    }
    if(tensorCount>Math.floor((stat.size-c.position)/24))_r13g2_fail("invalid tensor count");
    const names=new Set(),alignment=metadata["general.alignment"]??32;
    if(!Number.isSafeInteger(alignment)||alignment<=0||alignment>2**31||(BigInt(alignment)&BigInt(alignment-1))!==0n)_r13g2_fail("invalid alignment");
    for(let i=0;i<tensorCount;i++){
      const name=c.string(),rank=c.u32();
      if(!name||names.has(name)||rank<1||rank>4)_r13g2_fail("invalid tensor name or rank");
      names.add(name);
      const dimensions=Array.from({length:rank},()=>c.u64());
      if(dimensions.some(d=>!d))_r13g2_fail("zero tensor dimension");
      const type=c.u32(),offset=c.u64(),layout=nativeTensorGGMLType(type);
      if(offset%alignment)_r13g2_fail("misaligned tensor "+name);
      if(layout&&dimensions[0]%layout.elements)_r13g2_fail("invalid quantized row width "+name);
      const elements=product(dimensions,"tensor elements");
      const bytes=layout?product([elements/layout.elements,layout.bytes],"tensor bytes"):null;
      tensors.push({name,dimensions:Object.freeze(dimensions),type,format:layout?.format??"unsupported:"+type,elements,bytes,offset});
    }
    const dataOffset=Math.ceil(c.position/alignment)*alignment;
    if(dataOffset>stat.size)_r13g2_fail("truncated alignment padding");
    const sorted=[...tensors].sort((a,b)=>a.offset-b.offset);
    for(let i=0;i<sorted.length;i++){
      const t=sorted[i],limit=sorted[i+1]?.offset??stat.size-dataOffset;
      if(t.offset>=limit||limit>stat.size-dataOffset||t.bytes!==null&&t.bytes>limit-t.offset)_r13g2_fail("overlapping or truncated tensor "+t.name);
    }
    reader.assertUnchanged();
    return {fd,path,stat,reader,version,alignment,dataOffset,metadata:Object.freeze(metadata),tensors};
  }catch(e){closeSync(fd);throw e;}
}
// Split models are opened as a checked collection. For conventional split
// filenames a first-shard path is enough; the actual metadata is verified.
export function openNativeGGUF(paths,{includeTokenizer=false}={}){
  if(typeof paths==="string"){
    const match=paths.match(/-(\d{5})-of-(\d{5})\.gguf$/i);
    if(match&&Number(match[2])>1){
      const count=Number(match[2]),prefix=paths.slice(0,-match[0].length),suffix=match[2];
      paths=Array.from({length:count},(_,i)=>prefix+"-"+String(i+1).padStart(5,"0")+"-of-"+suffix+".gguf");
    }else paths=[paths];
  }
  if(!Array.isArray(paths)||!paths.length||new Set(paths).size!==paths.length||paths.some(p=>typeof p!=="string"||!p))_r13g2_fail("expected distinct GGUF paths");
  const shards=[],lookup=new Map(),pending=new Set();let closed=false,closing;
  try{
    for(const path of paths)shards.push(readShard(path,includeTokenizer));
    const count=shards[0].metadata["split.count"]??1;
    if(count!==shards.length)_r13g2_fail("incomplete split model");
    const numbers=new Set();
    for(let i=0;i<shards.length;i++){
      const s=shards[i],number=s.metadata["split.no"]??0;
      if((s.metadata["split.count"]??1)!==count||!Number.isSafeInteger(number)||number<0||number>=count||numbers.has(number))_r13g2_fail("inconsistent split metadata");
      numbers.add(number);
    }
    shards.sort((a,b)=>(a.metadata["split.no"]??0)-(b.metadata["split.no"]??0));
    const metadata=shards[0].metadata;
    for(let i=0;i<shards.length;i++){
      const s=shards[i],expected=s.metadata["split.tensors.count"];
      if(s.metadata["general.architecture"]!==undefined&&s.metadata["general.architecture"]!==metadata["general.architecture"]||
        expected!==undefined&&expected!==metadata["split.tensors.count"])_r13g2_fail("inconsistent model metadata across shards");
      for(const t of s.tensors){
        if(lookup.has(t.name))_r13g2_fail("duplicate tensor "+t.name);
        const descriptor=Object.freeze({...t,shard:i,position:s.dataOffset+t.offset});
        lookup.set(t.name,descriptor);
      }
    }
    if(metadata["split.tensors.count"]!==undefined&&metadata["split.tensors.count"]!==lookup.size)_r13g2_fail("split tensor count mismatch");
    function assertUnchanged(){
      if(closed)_r13g2_fail("model is closed");
      for(const s of shards)s.reader.assertUnchanged();
    }
    function tensor(name){
      if(closed)_r13g2_fail("model is closed");
      const t=lookup.get(name);if(!t)_r13g2_fail("unknown tensor "+name);
      if(t.bytes===null)_r13g2_fail("unsupported tensor format "+t.format);
      return t;
    }
    function ioMetrics(){
      const all=shards.map(s=>s.reader.describe());
      return Object.fromEntries(Object.keys(all[0]).map(k=>[k,all.reduce((sum,x)=>sum+x[k],0)]));
    }
    function matrixRange(name,{slice=[],columns}={}){
      const t=tensor(name),[k,n=1,...outer]=t.dimensions;
      if(!Array.isArray(slice)||slice.length!==outer.length||slice.some((x,i)=>!Number.isSafeInteger(x)||x<0||x>=outer[i]))_r13g2_fail("invalid matrix slice for "+name);
      let index=0,stride=1;
      for(let i=0;i<outer.length;i++){index+=slice[i]*stride;stride*=outer[i];}
      const [start,count]=columnRange(n,columns),layout=nativeTensorGGMLType(t.type),rowBytes=k/layout.elements*layout.bytes;
      const offset=(index*n+start)*rowBytes,length=count*rowBytes,end=integer(offset+length,"tensor read end");
      if(offset<0||end>t.bytes)_r13g2_fail("tensor read out of bounds");
      return {reader:shards[t.shard].reader,position:t.position+offset,options:{shape:[k,count],format:t.format}};
    }
    function matrix(name,options){
      const r=matrixRange(name,options);return r.reader.read(r.position,r.options);
    }
    async function matrixAsync(name,options){
      const r=matrixRange(name,options),work=r.reader.readAsync(r.position,r.options);
      pending.add(work);
      try{
        const weight=await work;assertUnchanged();return weight;
      }finally{pending.delete(work);}
    }
    function row(name,column,{slice=[]}={}){
      return readNativeTensorGGMLColumn(matrix(name,{slice,columns:[column,1]}),0);
    }
    const descriptors=Object.freeze([...lookup.values()]);
    const formats=Object.create(null);
    for(const t of descriptors)formats[t.format]=(formats[t.format]??0)+1;
    const fileRevision=hashObject(["gs-code/gguf-file-revision-v1",shards.map(s=>s.reader.fileRevision)]);
    const caches=new Set(),source=Object.freeze({schema,metadata,tensors:descriptors,fileRevision,
      describe(){return {schema,architecture:metadata["general.architecture"]??null,name:metadata["general.name"]??null,
        shards:shards.map(s=>({path:s.path,version:s.version,bytes:s.stat.size,tensors:s.tensors.length})),
        fileBytes:shards.reduce((sum,s)=>sum+s.stat.size,0),tensorCount:descriptors.length,formats,
        supportedTensorCount:descriptors.filter(t=>t.bytes!==null).length,
        metadata:Object.fromEntries(Object.entries(metadata).filter(([k])=>!k.startsWith("tokenizer.")))};},
      matrix,matrixAsync,row,assertUnchanged,ioMetrics,close(){
        if(closed)return closing;
        closed=true;
        const cleanup=[];
        try{for(const cache of caches){const work=cache.close();if(work)cleanup.push(work);}}finally{
          const release=()=>{for(const s of shards)closeSync(s.fd);};
          // Hold descriptor leases until all reads and staging releases
          // settle; do not permit a recycled descriptor to serve a read.
          if(pending.size||cleanup.length)closing=Promise.allSettled([...pending,...cleanup]).then(release);
          else release();
        }
        return closing;
      }});
    sourceCacheOwners.set(source,caches);return source;
  }catch(e){for(const s of shards)closeSync(s.fd);throw e;}
}

function columnRange(n,columns){
  if(columns===undefined)return [0,n];
  if(!Array.isArray(columns)||columns.length!==2||!columns.every(Number.isSafeInteger)||columns[0]<0||columns[1]<=0||columns[0]>n-columns[1])_r13g2_fail("invalid row or slice column range");
  return columns;
}

// Read-through placement is independent of tensor semantics. With repeated
// scans longer than capacity, LRU has zero steady-state reuse. Frequency
// admission retains equally useful residents and admits an incoming range
// only when it can replace enough lower-frequency payload. A bounded,
// periodically aged history learns demand without retaining cold weights.
// Content aliases share a physical payload and are considered as one victim.
export function createNativeGGUFMatrixCache(source,{capacityBytes=64*1024*1024,policy="reuse",metadataCapacity=32768,historyCapacity=65536,resources=nativeResources,prefetchWork}={}){
  if(!Number.isSafeInteger(capacityBytes)||capacityBytes<0||!["reuse","lru"].includes(policy)||
    ![metadataCapacity,historyCapacity].every(n=>Number.isSafeInteger(n)&&n>0))_r13g2_fail("invalid compact cache configuration");
  if(resources!==false&&(!resources||typeof resources.budget!=="function"||typeof resources.register!=="function"))_r13g2_fail("invalid compact cache resource pool");
  source.assertUnchanged();
  const descriptors=new Map(source.tensors.map(t=>[t.name,t])),entries=new Map(),contents=new Map(),
    history=new Map(),buckets=Array.from({length:256},()=>new Set());
  const learned=policy==="reuse";
  let residentBytes=0,peakResidentBytes=0,hits=0,misses=0,evictions=0,bypasses=0,readBytes=0,sharedBytes=0,
    hitBytes=0,admissionRejectedBytes=0,admissionRejections=0,accesses=0,ages=0,
    historyBytes=0,repeatedDemandBytes=0,resourceEvictions=0,resourceReclaimedBytes=0,estimatedAvoidedLoadNs=0,closed=false;
  const limit=()=>Math.min(capacityBytes,resources===false?capacityBytes:resources.budget());
  const client=nativeResourceClient(resources,"tensor-gguf-matrices",reclaim,{retainHistory:true});
  function reclaim(target){
    const before=residentBytes,evicted=evictions;
    if(learned){
      // Release complete payloads, not an arbitrary subset of aliases.
      for(let f=1;f<256&&residentBytes>target;f++)for(const item of buckets[f]){
        for(const key of item.keys)remove(key,true);
        if(residentBytes<=target)break;
      }
    }else while(residentBytes>target&&entries.size)remove(entries.keys().next().value,true);
    resourceEvictions+=evictions-evicted;resourceReclaimedBytes+=before-residentBytes;
    return residentBytes;
  }
  function dropHistory(key){
    const old=history.get(key);if(!old)return;
    historyBytes-=old.bytes;if(old.count>=2)repeatedDemandBytes-=old.bytes;history.delete(key);
  }
  function scoreItem(item,score){
    if(!learned||score===item.score)return;
    buckets[item.score].delete(item);item.score=score;buckets[score].add(item);
  }
  function age(){
    for(const [key,entry] of history){
      if(entry.count<=1)dropHistory(key);
      else{entry.count>>=1;if(entry.count===1)repeatedDemandBytes-=entry.bytes;}
    }
    for(const item of contents.values())scoreItem(item,Math.max(1,item.score>>1));
    ages++;
  }
  function observe(key,item,bytes){
    if(!learned||!capacityBytes)return 1;
    if(++accesses>=historyCapacity){accesses=0;age();}
    const previous=history.get(key),count=Math.min(255,(previous?.count??0)+1),score=Math.min(255,Math.max(count,(item?.score??0)+1));
    dropHistory(key);history.set(key,{count,bytes});historyBytes+=bytes;if(count>=2)repeatedDemandBytes+=bytes;
    if(history.size>historyCapacity)dropHistory(history.keys().next().value);
    return score;
  }
  function remove(key,evict){
    const item=entries.get(key);
    entries.delete(key);item.keys.delete(key);
    if(!item.keys.size){
      buckets[item.score].delete(item);
      contents.delete(item.weight.identity);residentBytes-=item.weight.storageBytes;
    }
    if(evict)evictions++;
  }
  function touch(key,item,score){
    entries.delete(key);entries.set(key,item);scoreItem(item,score);
  }
  function makeRoom(bytes,score,budget){
    if(!learned){
      while((residentBytes+bytes>budget||entries.size>=metadataCapacity)&&entries.size)remove(entries.keys().next().value,true);
      return true;
    }
    if(residentBytes+bytes<=budget&&entries.size<metadataCapacity)return true;
    const victims=[];let freed=0,keys=0;
    for(let f=1;f<score;f++)for(const item of buckets[f]){
      victims.push(item);freed+=item.weight.storageBytes;keys+=item.keys.size;
      if(residentBytes+bytes-freed<=budget&&entries.size-keys<metadataCapacity){
        for(const victim of victims)for(const key of victim.keys)remove(key,true);
        return true;
      }
    }
    // Never partially evict when admission ultimately cannot fit.
    return false;
  }
  let prefetcher;
  function request(name,{slice=[],columns}={}){
    const desc=descriptors.get(name);
    if(!desc||desc.bytes===null)_r13g2_fail("unknown or unsupported matrix "+name);
    const outer=desc.dimensions.slice(2);
    if(!Array.isArray(slice)||slice.length!==outer.length||slice.some((x,i)=>!Number.isSafeInteger(x)||x<0||x>=outer[i]))_r13g2_fail("invalid matrix slice");
    const n=desc.dimensions[1]??1,[start,count]=columnRange(n,columns),
      bytes=desc.bytes/outer.reduce((a,b)=>a*b,1)/n*count;
    return {name,slice:slice.slice(),columns:[start,count],bytes,key:JSON.stringify([name,slice,start,count])};
  }
  function prefetch(requests,options){
    if(closed)_r13g2_fail("compact matrix cache is closed");
    source.assertUnchanged();
    if(!Array.isArray(requests))_r13g2_fail("expected matrix prefetch requests");
    const ranges=requests.map(r=>typeof r==="string"?request(r):request(r.name,r));
    prefetcher??=createNativeMatrixPrefetch(source,{resources,work:prefetchWork,onRead:bytes=>{readBytes+=bytes;}});
    return prefetcher.start(ranges.filter(r=>!entries.has(r.key)),options);
  }
  function get(name,options){
    if(closed)_r13g2_fail("compact matrix cache is closed");
    source.assertUnchanged();
    const {key,bytes,slice,columns}=request(name,options),resident=entries.get(key),score=observe(key,resident,bytes);
    if(resident){
      prefetcher?.discard(key);
      touch(key,resident,score);hits++;hitBytes+=resident.weight.storageBytes;
      estimatedAvoidedLoadNs+=resident.loadNs;client.observe(resident.loadNs);return resident.weight;
    }
    misses++;
    const prefetched=prefetcher?.take(key),started=performance.now(),weight=prefetched??source.matrix(name,{slice,columns}),
      loadNs=prefetched?0:Math.max(0,(performance.now()-started)*1e6),budget=limit();
    if(!prefetched)readBytes+=weight.storageBytes;
    if(weight.storageBytes!==bytes)_r13g2_fail("unexpected compact storage size");
    if(weight.storageBytes>budget){bypasses++;return weight;}
    let item=contents.get(weight.identity);
    // Resolve aliases before considering eviction; equal contents need
    // no additional resident payload, even at full byte capacity.
    if(item){
      sharedBytes+=weight.storageBytes;
      item.loadNs=loadNs;
      scoreItem(item,Math.min(255,Math.max(score,item.score+1)));
      if(entries.size>=metadataCapacity){bypasses++;return item.weight;}
    }else{
      if(!makeRoom(bytes,score,budget)){
        bypasses++;admissionRejections++;admissionRejectedBytes+=bytes;return weight;
      }
      item={weight,keys:new Set(),score,loadNs};contents.set(weight.identity,item);
      if(learned)buckets[score].add(item);
      residentBytes+=weight.storageBytes;peakResidentBytes=Math.max(peakResidentBytes,residentBytes);
    }
    item.keys.add(key);entries.set(key,item);client.update(residentBytes);return item.weight;
  }
  function describe(){return {capacityBytes,policy,residentBytes,peakResidentBytes,entries:entries.size,uniqueMatrices:contents.size,hits,misses,evictions,bypasses,
    readBytes,hitBytes,admissionRejections,admissionRejectedBytes,contentDeduplicatedBytes:sharedBytes,
    historyEntries:history.size,historyBytes,repeatedDemandBytes,metadataCapacity,historyCapacity,ages,sourceIO:source.ioMetrics?.(),
    effectiveCapacityBytes:limit(),sharedResources:resources!==false,resourceEvictions,resourceReclaimedBytes,estimatedAvoidedLoadNs,...(prefetcher?{prefetch:prefetcher.describe()}:{}),
    accounting:"Compact payloads retained by this cache; excludes bounded index metadata, live caller handles, temporary reads and OS page cache. Source IO counters are shared by caches of this source."};}
  function clear(){
    prefetcher?.clear();
    for(const key of entries.keys())remove(key,false);
    history.clear();historyBytes=0;repeatedDemandBytes=0;accesses=0;
    if(!closed)client.update(0);
    return describe();
  }
  const owners=sourceCacheOwners.get(source);let closing;
  const cache=Object.freeze({get,prefetch,describe,clear,close(){
    if(!closed){
      clear();closed=true;client.close();
      const cleanup=prefetcher?.close();
      if(cleanup)closing=cleanup.finally(()=>owners?.delete(cache));else owners?.delete(cache);
    }
    return closing;
  }});
  owners?.add(cache);return cache;
}

// --- Merged from src/native-tensor-qwen4.mjs (GS-CODE-RETIRE-ROOT-MJS-MASS-CLUSTER-R11) ---
// One-shot read-ahead of immutable matrix ranges. The source's asynchronous
// reader creates the original private packed handle; no intermediate copy.
// Staging is separate from retention: speculative reads do not count as
// demand, displace the resident set, or acquire an immortal cache identity.
const storageWork=createNativeWorkCoordinator();
const _r13g2__r11g1_fail=m=>{throw Error("GS matrix prefetch: "+m);};
const capacity=n=>Number.isSafeInteger(n)&&n>=0;
export function createNativeMatrixPrefetch(source,{resources=nativeResources,onRead=()=>{},work=storageWork}={}){
  if(typeof source.matrixAsync!=="function")_r13g2__r11g1_fail("source has no asynchronous reader");
  const staged=new Map(),batches=new Set(),tasks=new Set();
  let bytes=0,peakBytes=0,closed=false,pinned=false,scheduledReads=0,scheduledBytes=0,
    completedReads=0,completedBytes=0,consumedReads=0,consumedBytes=0,discardedBytes=0,failedReads=0,
    skippedBytes=0,skippedReads=0,pendingDemandReads=0,
    deferredReads=0,deferredBytes=0,cancelledReads=0,cancelledBytes=0,activeReads=0,peakActiveReads=0;
  const client=nativeResourceClient(resources,"tensor-gguf-prefetch",()=>bytes);
  function account(next){
    if(next>0&&!pinned){client.begin();pinned=true;}
    bytes=next;peakBytes=Math.max(peakBytes,bytes);
    if(pinned){
      client.reserve(bytes);
      if(!bytes){pinned=false;client.end();if(closed)client.close();}
    }
  }
  function release(item){
    if(staged.get(item.key)===item)staged.delete(item.key);
    if(item.released)return;
    item.released=true;item.weight=undefined;account(bytes-item.bytes);
  }
  function discard(item){
    item.discard=true;
    if(item.done&&!item.released){
      if(item.weight)discardedBytes+=item.bytes;
      release(item);
    }
  }
  function take(key){
    const item=staged.get(key);
    if(!item)return;
    if(!item.done){pendingDemandReads++;discard(item);return;}
    if(!item.weight||item.discard)return;
    const w=item.weight;consumedReads++;consumedBytes+=item.bytes;release(item);return w;
  }
  function start(requests,{maxBytes=32*1024*1024,maxRequests=32}={}){
    if(closed)_r13g2__r11g1_fail("closed staging");
    if(!capacity(maxBytes)||!capacity(maxRequests))_r13g2__r11g1_fail("invalid staging capacity");
    // Only spend currently free shared bytes on speculation. Other active
    // clients can subsequently reserve memory, as with ordinary pinned
    // working sets; in-flight reads cannot be reclaimed mid-write.
    const headroom=resources===false?maxBytes:Math.max(0,resources.budget()-resources.stats().estimatedBytes);
    const allowance=Math.max(0,Math.min(maxBytes-bytes,headroom)),items=[];
    let reserved=0;
    for(const request of requests){
      if(staged.has(request.key))continue;
      if(staged.size>=maxRequests||request.bytes>allowance-reserved){
        skippedReads++;skippedBytes+=request.bytes;continue;
      }
      const item={...request,done:false,released:false,discard:false,weight:undefined,error:undefined};
      items.push(item);staged.set(item.key,item);reserved+=item.bytes;
    }
    account(bytes+reserved);scheduledReads+=items.length;scheduledBytes+=reserved;
    async function read(item){
      // Partial I/O grants can leave requests queued. Do not perform
      // an obsolete speculative read after a demand read or an ordinary
      // batch cancellation. Source shutdown retains its existing
      // outstanding-read error reporting and descriptor lifetime.
      if(item.discard&&!closed){
        item.done=true;cancelledReads++;cancelledBytes+=item.bytes;release(item);return;
      }
      activeReads++;peakActiveReads=Math.max(peakActiveReads,activeReads);
      try{
        const weight=await source.matrixAsync(item.name,{slice:item.slice,columns:item.columns});
        if(weight.storageBytes!==item.bytes)_r13g2__r11g1_fail("unexpected compact storage size");
        item.weight=weight;completedReads++;completedBytes+=item.bytes;onRead(item.bytes);
      }catch(error){item.error=error;failedReads++;}
      finally{
        activeReads--;item.done=true;
        if(item.discard||item.error){if(item.weight)discardedBytes+=item.bytes;release(item);}
      }
    }
    let signalAdmission;
    const admitted=new Promise(resolve=>{signalAdmission=resolve;});
    async function admit(){
      if(!items.length){signalAdmission();return;}
      // Partial grants bound the actual concurrent asynchronous readers.
      // No wait for a storage slot while holding speculative RAM.
      try{
        const attempt=await work.tryIOGroup(items.length,async granted=>{
          let cursor=0;
          const readers=Array.from({length:Math.min(granted,items.length)},async()=>{
            while(cursor<items.length)await read(items[cursor++]);
          });
          // All granted readers have initiated their first asynchronous
          // operation. A synchronous compute stage can now overlap I/O.
          signalAdmission();
          const results=await Promise.allSettled(readers);
          const failure=results.find(r=>r.status==="rejected");
          if(failure)throw failure.reason;
        },{kind:"matrix-prefetch"});
        if(!attempt.ran){
          // Optional read-ahead can disappear without affecting correctness.
          // The ordinary authenticated demand read remains available.
          for(const item of items){
            item.done=true;deferredReads++;deferredBytes+=item.bytes;
            release(item);
          }
        }
      }catch(error){
        for(const item of items)if(!item.done){
          item.error=error;item.done=true;failedReads++;release(item);
        }
        throw error;
      }finally{signalAdmission();}
    }
    const settled=admit();
    tasks.add(settled);settled.then(()=>tasks.delete(settled),()=>tasks.delete(settled));
    let ended=false;
    const batch=Object.freeze({
      requestedReads:items.length,requestedBytes:reserved,
      admitted:()=>admitted,
      async wait(){await settled;const failed=items.find(i=>i.error);if(failed)throw failed.error;},
      close(){
        if(!ended){ended=true;for(const item of items)discard(item);batches.delete(batch);}
        return settled;
      }
    });
    if(items.length)batches.add(batch);
    return batch;
  }
  function clear(){for(const b of batches)b.close();}
  function close(){
    if(!closed){closed=true;clear();if(!pinned)client.close();}
    if(tasks.size)return Promise.allSettled([...tasks]);
  }
  return Object.freeze({start,take,discard(key){const item=staged.get(key);if(item)discard(item);},clear,close,describe:()=>({stagedBytes:bytes,peakStagedBytes:peakBytes,stagedEntries:staged.size,
    scheduledReads,scheduledBytes,completedReads,completedBytes,consumedReads,consumedBytes,discardedBytes,failedReads,
    skippedReads,skippedBytes,pendingDemandReads,deferredReads,deferredBytes,cancelledReads,cancelledBytes,activeReads,peakActiveReads})});
}

// --- Merged from src/native-tensor-backend.mjs (GS-CODE-RETIRE-ROOT-MJS-MASS-CLUSTER-R14) ---
// Optional hardware kernels. The graph and numerical contract never depend
// on an installed compiler or a specific host instruction set.
// A request-local cap, not a process environment mutation. Nested callers
// can lower the cap but cannot enlarge an enclosing working budget.
const threadScope=new AsyncLocalStorage();
export function nativeTensorThreadBudget(){return threadScope.getStore();}
export function withNativeTensorThreadBudget(threads,execute){
  if(threads!==undefined&&(!Number.isSafeInteger(threads)||threads<1)||typeof execute!=="function")throw Error("GS invalid tensor thread scope");
  const prior=nativeTensorThreadBudget();
  if(threads===undefined)return execute();
  return threadScope.run(Math.min(threads,prior??threads),execute);
}

export const tensorCpuSource=new URL("./native-tensor-cpu.c",import.meta.url);
export const tensorCpuArtifact=new URL("../node_modules/.cache/gs-code/tensor-cpu.node",import.meta.url);
export const tensorCpuFlags=Object.freeze(["-std=c11","-O3","-fPIC","-shared","-fno-fast-math","-ffp-contract=off","-fno-tree-vectorize","-fexcess-precision=standard","-fopenmp"]);
export function tensorCpuBuildId(){
  return createHash("sha256").update(readFileSync(tensorCpuSource)).update(JSON.stringify([process.platform,process.arch,tensorCpuFlags,"gs-cpu-v1"])).digest("hex");
}
const require=createRequire(import.meta.url);
// Only backends created here may receive the private packed payload.
const packedDispatch=new WeakMap();
function sealBackend(api){packedDispatch.set(api,api.packedMatmul);return Object.freeze(api);}
export function dispatchPackedTensorMatmul(backend,...args){
  const execute=packedDispatch.get(backend);
  if(!execute)throw new Error("GS invalid packed tensor backend");
  return execute(...args);
}
const modes=Object.freeze({"cpu-scalar":0,"cpu-avx2":1,"cpu-avx512":2});
export const tensorBackendNames=Object.freeze(["auto","js","wasm-simd",...Object.keys(modes),"wasm-hybrid"]);
export const isTensorLinearBackend=backend=>backend==="wasm-simd"||backend==="wasm-hybrid";
let inspected;
function inspect(){
  if(inspected)return inspected;
  if(process.platform!=="linux"||process.arch!=="x64")return inspected={status:"unsupported-platform"};
  if(!existsSync(tensorCpuArtifact))return inspected={status:"not-built"};
  try{
    const addon=require(fileURLToPath(tensorCpuArtifact)),caps=addon.capabilities();
    if(caps.buildId!==tensorCpuBuildId())return inspected={status:"stale-build"};
    return inspected={status:"available",addon,caps};
  }catch(e){return inspected={status:"load-error",message:String(e.message)};}
}
export function tensorBackendCapabilities(){
  const {status,addon,caps,message}=inspect();
  const actual=addon?.capabilities()??caps;
  const portable=nativeTensorSimdCapability();
  const supported=["js",...(portable.available?["wasm-simd"]:[]),...(actual?.environmentOk?["cpu-scalar",...(actual.avx2?["cpu-avx2"]:[]),...(actual.avx512?["cpu-avx512"]:[])]:[]),
    ...(portable.available&&actual?.environmentOk?["wasm-hybrid"]:[])];
  return {status,platform:process.platform,arch:process.arch,supported,portable,
    ...(actual?{buildId:actual.buildId,environmentOk:actual.environmentOk,compactColumns:Boolean(actual.compactColumns&&actual.environmentOk)}:{}),...(message?{message}:{})};
}
// Prefer the installed native kernels. On other hosts choose portable SIMD
// for sufficiently large eligible work rather than paying its page and call
// overhead for tiny graphs. This is a cost heuristic, not a language rule.
export function selectTensorExecutionBackend(request,{vectorProducts,arenaUpperBytes},caps){
  if(!tensorBackendNames.includes(request))throw new Error("GS unknown tensor backend "+request);
  if(request!=="auto")return request;
  caps??=tensorBackendCapabilities();
  if(caps.supported.some(x=>x.startsWith("cpu-")))return request;
  return caps.supported.includes("wasm-simd")&&vectorProducts>=65536&&arenaUpperBytes<=2**32?"wasm-simd":"auto";
}
export function createTensorBackend(request="auto",{arenaBytes,requested=request,wasmMemory,threads:threadBudget}={}){
  if(threadBudget!==undefined&&(!Number.isSafeInteger(threadBudget)||threadBudget<1))throw Error("GS invalid tensor thread budget");
  if(isTensorLinearBackend(request)){
    const hybrid=request==="wasm-hybrid";
    if(hybrid&&!tensorBackendCapabilities().supported.includes(request))throw Error("GS unavailable tensor backend "+request);
    const arena=createNativeTensorSimdArena(arenaBytes,{memory:wasmMemory});
    // Host kernels operate directly on typed views of the same linear
    // memory. Private compact weights remain in their original host storage.
    let host=hybrid?createTensorBackend("auto",{threads:threadBudget}):undefined;
    let packedReferenceCalls=0,sharedPackedCalls=0;
    return sealBackend({view:arena.view,bindProgram:arena.bindProgram,matmul(...args){arena.matmul(...args);return true;},
      scores(...args){arena.scores(...args);return true;},
      packedMatmul(...args){
        if(host?.packedMatmul(...args)){if(arena.owns(args[0])&&arena.owns(args[3]))sharedPackedCalls++;return true;}
        packedReferenceCalls++;return false;
      },
      resetMetrics(){packedReferenceCalls=sharedPackedCalls=0;arena.resetMetrics();if(hybrid)host=createTensorBackend("auto",{threads:threadBudget});},
      report(){
        const metrics=arena.metrics(),cpu=host?.report();
        return {...cpu,...metrics,backend:request,requested,availability:"available",
          dispatch:{"wasm-simd":metrics.simdMatmulCalls+metrics.simdScoreCalls,...(cpu?.dispatch??(packedReferenceCalls?{js:packedReferenceCalls}:{}))},
          ...(packedReferenceCalls?{packedReferenceCalls}:{}),
          ...(hybrid?{placement:{memoryDomain:"shared-host-linear",engines:["wasm-simd","host-native"],sharedPackedCalls,
            intermediateTransferBytes:0,numericPolicy:"f32-rne-ordered-no-fma"}}:{})};
      }});
  }
  if(!tensorBackendNames.includes(request))throw new Error("GS unknown tensor backend "+request);
  const counts={};
  let calibratedCalls=0,calibratedChanges=0;
  let packedParallelCalls=0,maxPackedThreads=1,packedColumnTileCalls=0,packedCompactTileCalls=0;
  const info=request==="js"?{supported:["js"],status:"reference"}:tensorBackendCapabilities();
  const addon=info.status==="available"?inspect().addon:undefined;
  const policy=request==="auto"?configuredTensorDispatchPolicy(info):undefined;
  const dispatchProfile=policy?.describe();
  if(request!=="auto"&&request!=="js"&&!info.supported.includes(request))
    throw new Error("GS unavailable tensor backend "+request+" ("+info.status+")");
  // Conservative dispatch: small operations avoid native-call overhead.
  // Vector lanes parallelize independent columns, not reduction order.
  // Thresholds are cost heuristics, not semantic constraints.
  function choose(work,lanes){
    if(request!=="auto")return request;
    if(work<1024)return "js";
    if(lanes>=16&&info.supported.includes("cpu-avx512"))return "cpu-avx512";
    if(lanes>=8&&info.supported.includes("cpu-avx2"))return "cpu-avx2";
    return info.supported.includes("cpu-scalar")?"cpu-scalar":"js";
  }
  function measured(key,mode,threads=1,maxThreads=threads){
    // Profiles never turn a small reference fallback into an unmeasured
    // native call. Explicit backends are not silently overridden.
    if(!policy||mode==="js")return {backend:mode,threads};
    const result=policy.choose(key,{backend:mode,threads},maxThreads);
    if(!result)return {backend:mode,threads};
    calibratedCalls++;
    if(result.backend!==mode||result.threads!==threads)calibratedChanges++;
    return result;
  }
  function use(mode){counts[mode]=(counts[mode]??0)+1;}
  return sealBackend({
    matmul(a,b,out,m,k,n){
      let mode=choose(m*k*n,n);
      if(policy)mode=measured(tensorDispatchKey("matmul",m,k,n),mode).backend;
      use(mode);
      if(mode==="js")return false;
      addon.matmul(a,b,out,m,k,n,modes[mode]);return true;
    },
    accumulateMatmul(a,b,out,m,k,n){
      let mode=choose(m*k*n,n);
      if(policy)mode=measured(tensorDispatchKey("accumulate",m,k,n),mode).backend;
      use(mode);
      if(mode==="js")return false;
      addon.matmul(a,b,out,m,k,n,modes[mode],true);return true;
    },
    scores(q,k,row,d,n,count,scale){
      let mode=choose(d*count,d);
      if(policy&&count>0)mode=measured(tensorDispatchKey("scores",d,n,count),mode).backend;
      use(mode);
      if(mode==="js")return false;
      addon.scores(q,k,row,d,n,count,scale,modes[mode]);return true;
    },
    deltaHead(q,k,v,prior,next,out,coeff,variant=0){
      if(variant!==0&&variant!==1)throw new Error("GS invalid delta policy");
      const d=q.length;
      let mode=choose(2*d*d,d);
      if(policy)mode=measured(tensorDispatchKey("delta",d,d,variant+1),mode).backend;
      use(mode);
      if(mode==="js")return false;
      addon.deltaHead(q,k,v,prior,next,out,coeff,modes[mode],variant);return true;
    },
    packedMatmul(a,data,scales,out,m,k,n,format,group){
      const formats=["fp16","bf16","int8","int4","ggml-f32","ggml-f16","ggml-q8_0","ggml-q4_k","ggml-iq4_nl","ggml-bf16"],index=formats.indexOf(format);
      if(index<0)throw new Error("GS unknown packed format "+format);
      let mode=choose(m*k*n,index>=4?k:n);
      if(mode==="js"){use(mode);return false;}
      const capacity=availableParallelism(),configured=process.env.GS_CODE_TENSOR_THREADS;
      const ordinary=threadBudget??(configured===undefined?Math.min(m===1?2:4,capacity):Number(configured));
      if(!Number.isSafeInteger(ordinary)||ordinary<1)throw new Error("GS invalid GS_CODE_TENSOR_THREADS");
      const budget=Math.min(ordinary,nativeTensorThreadBudget()??ordinary);
      const maxThreads=index>=4?Math.max(1,Math.min(capacity,budget,Math.floor(n/32))):1;
      let threads=index>=4?(threadBudget===undefined?Math.max(1,Math.min(maxThreads,Math.floor(m*k*n/524288))):maxThreads):1;
      if(policy){
        const selected=measured(tensorDispatchKey("packed",m,k,n,format,group,data.byteLength+scales.byteLength),mode,threads,maxThreads);
        mode=selected.backend;threads=selected.threads;
      }
      use(mode);
      const used=addon.packedMatmul(a,data,scales,out,m,k,n,index,group,modes[mode],threads);
      if(used.threads>1)packedParallelCalls++;
      maxPackedThreads=Math.max(maxPackedThreads,used.threads);
      if(used.tileColumns)packedColumnTileCalls++;
      if(used.tileVariant===2)packedCompactTileCalls++;
      return true;
    },
    resetMetrics(){for(const key of Object.keys(counts))delete counts[key];packedParallelCalls=0;maxPackedThreads=1;packedColumnTileCalls=0;packedCompactTileCalls=0;calibratedCalls=0;calibratedChanges=0;},
    report(){return {requested:request,availability:info.status,dispatch:{...counts},...(dispatchProfile?{dispatchProfile,calibratedCalls,calibratedChanges}:{}),...(packedParallelCalls?{packedParallelCalls,maxPackedThreads}:{}),...(packedColumnTileCalls?{packedColumnTileCalls,packedCompactTileCalls,packedColumnTile:"avx2-8x8"}:{}),...(info.buildId?{buildId:info.buildId}:{})};}
  });
}

// --- Merged from src/native-tensor-backend.mjs (GS-CODE-RETIRE-ROOT-MJS-MASS-CLUSTER-R12) ---
// Portable executable SIMD lowering. The binary is emitted directly; no
// C compiler, toolchain download, native addon or external service is needed.
// Each lane is an independent output column. The k reduction order is
// unchanged, with separate f32 mul/add and no relaxed SIMD or FMA.
const page=65536;
const uleb=n=>{
  if(!Number.isSafeInteger(n)||n<0)throw new Error("Invalid unsigned WASM integer");
  const bytes=[];do{const b=n%128;n=Math.floor(n/128);bytes.push(b+(n?128:0));}while(n);
  return bytes;
};
const vector=items=>[...uleb(items.length),...items.flat()];
const string=s=>vector([...Buffer.from(s,"utf8")].map(x=>[x]));
const section=(id,body)=>[id,...uleb(body.length),...body];
const get=i=>[0x20,...uleb(i)],set=i=>[0x21,...uleb(i)];
const iconst=n=>[0x41,n]; // all immediates in this kernel are small nonnegative i32
const zero=[0x43,0,0,0,0];
const add=0x6a,mul=0x6c,shl=0x74,ge=0x4f,sub=0x6b,lt=0x49;
const fl=0x2a,fs=0x38,fa=0x92,fm=0x94;
const simd=(op,...args)=>[0xfd,...uleb(op),...args];
const vload=simd(0,2,0),vstore=simd(11,2,0),splat=simd(19),vadd=simd(228),vmul=simd(230);
const load=[fl,2,0],store=[fs,2,0];
// A block enclosing a loop; the guard exits the block, the body loops.
const loop=(guard,body)=>[0x02,0x40,0x03,0x40,...guard,0x0d,1,...body,0x0c,0,0x0b,0x0b];
const increment=(i,n)=>[...get(i),...iconst(n),add,...set(i)];
// Params: byte pointers A,B,C, and m,k,n. Locals i,j,t,vsum,ssum.
const A=0,B=1,C=2,M=3,K=4,N=5,I=6,J=7,T=8,V=9,S=10;
const address=(ptr,row,width,col)=>[...get(ptr),...get(row),...get(width),mul,...get(col),add,...iconst(2),shl,add];
const a=address(A,I,K,T),b=address(B,T,N,J),c=address(C,I,N,J);
const reduction=(acc,init,step)=>[
  ...init,...set(acc),...iconst(0),...set(T),
  ...loop([...get(T),...get(K),ge],[...get(acc),...step,...set(acc),...increment(T,1)])
];
const vectorStep=[...a,...load,...splat,...b,...vload,...vmul,...vadd];
const scalarStep=[...a,...load,...b,...load,fm,fa];
const instructions=[
  ...iconst(0),...set(I),
  ...loop([...get(I),...get(M),ge],[
    ...iconst(0),...set(J),
    ...loop([...get(N),...get(J),sub,...iconst(4),lt],[
      ...reduction(V,[...zero,...splat],vectorStep),...c,...get(V),...vstore,...increment(J,4)
    ]),
    ...loop([...get(J),...get(N),ge],[
      ...reduction(S,zero,scalarStep),...c,...get(S),...store,...increment(J,1)
    ]),
    ...increment(I,1)
  ]),
  0x0b
];
// Scores use packed products but add the four lanes in their original
// scalar order. A horizontal tree reduction would violate the GS contract.
const Q=0,KEYS=1,ROW=2,D=3,KEYCOUNT=4,ACTIVE=5,SCALE=6,R=7,U=8,SUM=9,PROD=10;
const qAddress=[...get(Q),...get(U),...iconst(2),shl,add];
const kAddress=address(KEYS,R,D,U);
const rowAddress=[...get(ROW),...get(R),...iconst(2),shl,add];
const scoreInstructions=[
  ...iconst(0),...set(R),
  ...loop([...get(R),...get(KEYCOUNT),ge],[
    ...get(R),...get(ACTIVE),lt,0x04,0x40,
      ...zero,...set(SUM),...iconst(0),...set(U),
      ...loop([...get(D),...get(U),sub,...iconst(4),lt],[
        ...qAddress,...vload,...kAddress,...vload,...vmul,...set(PROD),
        ...[0,1,2,3].flatMap(lane=>[...get(SUM),...get(PROD),...simd(31,lane),fa,...set(SUM)]),
        ...increment(U,4)
      ]),
      ...loop([...get(U),...get(D),ge],[
        ...get(SUM),...qAddress,...load,...kAddress,...load,fm,fa,...set(SUM),...increment(U,1)
      ]),
      ...rowAddress,...get(SUM),...get(SCALE),fm,...store,
    0x05,
      ...rowAddress,0x43,0,0,128,255,...store,
    0x0b,
    ...increment(R,1)
  ]),0x0b
];
export function emitNativeTensorSimd(){
  const locals=vector([[3,0x7f],[1,0x7b],[1,0x7d]]);
  const body=[...locals,...instructions];
  const scoreBody=[...vector([[2,0x7f],[1,0x7d],[1,0x7b]]),...scoreInstructions];
  return Uint8Array.from([
    0,97,115,109,1,0,0,0,
    ...section(1,vector([[0x60,...vector(Array.from({length:6},()=>[0x7f])),0],[0x60,...vector([...Array.from({length:6},()=>[0x7f]),[0x7d]]),0]])),
    ...section(2,vector([[...string("gs"),...string("memory"),2,0,0]])),
    ...section(3,vector([[0],[1]])),
    ...section(7,vector([[...string("matmul"),0,0],[...string("scores"),0,1]])),
    ...section(10,vector([[...uleb(body.length),...body],[...uleb(scoreBody.length),...scoreBody]]))
  ]);
}
let module,capability;
export function nativeTensorSimdCapability(){
  if(!capability){
    const bytes=emitNativeTensorSimd();
    capability=Object.freeze({backend:"wasm-simd",format:"wasm-v1",vectorBits:128,lanesF32:4,
      moduleBytes:bytes.length,moduleHash:createHash("sha256").update(bytes).digest("hex"),available:typeof WebAssembly!=="undefined"&&WebAssembly.validate(bytes),
      numericPolicy:"f32-rne-ordered-no-fma"});
  }
  return capability;
}
// A reusable static layout. All buffers and scratch are addressed in one
// fixed memory; no memory.grow can detach a live typed-array view.
export function createTensorArenaAllocator(){
  return createStorageArena({alignment:16,capacity:2**32});
}
export function createNativeTensorSimdArena(bytes,{memory:sharedMemory}={}){
  if(!Number.isSafeInteger(bytes)||bytes<0||bytes>2**32)throw new Error("Invalid wasm32 tensor arena size");
  if(!module){
    const binary=emitNativeTensorSimd();
    if(typeof WebAssembly==="undefined"||!WebAssembly.validate(binary))throw new Error("WebAssembly SIMD is unavailable");
    module=new WebAssembly.Module(binary);
  }
  const pages=Math.ceil(bytes/page),memory=sharedMemory??new WebAssembly.Memory({initial:pages,maximum:pages});
  if(!(memory instanceof WebAssembly.Memory)||memory.buffer.byteLength<bytes)throw Error("Invalid shared WASM tensor memory");
  const {matmul:execute,scores:executeScores}=new WebAssembly.Instance(module,{gs:{memory}}).exports;
  let calls=0,vectorProducts=0,scalarProducts=0,scoreCalls=0,scoreVectorProducts=0,scoreScalarProducts=0;
  function view(offset,length,clear=false){
    const a=new Float32Array(memory.buffer,offset,length);
    if(clear)a.fill(0);return a;
  }
  function matmul(a,b,out,m,k,n){
    if(![m,k,n].every(v=>Number.isSafeInteger(v)&&v>0)||
      a.length!==m*k||b.length!==k*n||out.length!==m*n||
      [a,b,out].some(x=>!(x instanceof Float32Array)||x.buffer!==memory.buffer)||
      [a,b].some(x=>out.byteOffset<x.byteOffset+x.byteLength&&x.byteOffset<out.byteOffset+out.byteLength))
      throw new Error("Invalid or overlapping SIMD matmul views");
    execute(a.byteOffset,b.byteOffset,out.byteOffset,m,k,n);
    calls++;vectorProducts+=m*k*(n-n%4);scalarProducts+=m*k*(n%4);
  }
  function scores(q,k,row,d,n,count,scale){
    if(![d,n].every(v=>Number.isSafeInteger(v)&&v>0)||!Number.isSafeInteger(count)||count<0||count>n||
      q.length!==d||k.length!==d*n||row.length!==n||typeof scale!=="number"||
      [q,k,row].some(x=>!(x instanceof Float32Array)||x.buffer!==memory.buffer)||
      [q,k].some(x=>row.byteOffset<x.byteOffset+x.byteLength&&x.byteOffset<row.byteOffset+row.byteLength))
      throw new Error("Invalid or overlapping SIMD attention views");
    executeScores(q.byteOffset,k.byteOffset,row.byteOffset,d,n,count,scale);
    scoreCalls++;scoreVectorProducts+=count*(d-d%4);scoreScalarProducts+=count*(d%4);
  }
  // Bind a complete generated schedule to the same private memory and
  // native SIMD exports. Host callbacks are scoped to the active invocation.
  function bindProgram(program){
    let active,rowReuse,memoHooks;
    // Compiled schedules enter the same exact row quotient as the
    // dynamic/prepared host path. Keep actual SIMD work accounting.
    const dispatchMatmul=(a,b,out,m,k,n)=>{
      m=m>>>0;k=k>>>0;n=n>>>0;
      if(rowReuse&&tensorRowReuseEligible(m,k,n)){
        const av=view(a>>>0,m*k),bv=view(b>>>0,k*n),cv=view(out>>>0,m*n);
        executeTensorRowReuse(av,cv,m,k,n,(rows,dest,count)=>matmul(rows,bv,dest,count,k,n),rowReuse);
      }else{
        execute(a,b,out,m,k,n);
        calls++;vectorProducts+=m*k*(n-n%4);scalarProducts+=m*k*(n%4);
      }
    };
    const dispatchScores=(q,k,row,d,n,count,scale)=>{
      executeScores(q,k,row,d,n,count,scale);
      d=d>>>0;count=count>>>0;
      scoreCalls++;scoreVectorProducts+=count*(d-d%4);scoreScalarProducts+=count*(d%4);
    };
    const {run}=new WebAssembly.Instance(program.module,{gs:{memory,matmul:dispatchMatmul,scores:dispatchScores,
      host:index=>active(index),exp:Math.exp,memoBefore:index=>memoHooks.before(index),memoAfter:index=>memoHooks.after(index)}}).exports;
    const m=program.metrics;
    return (host,addresses=[],reuse,hooks)=>{
      if(active)throw Error("GS reentrant WASM program");
      if(m.guardedMemo&&!hooks)throw Error("GS missing WASM memo hooks");
      if(addresses.length!==(m.residentInputs??0))throw Error("GS invalid WASM resident arguments");
      active=host;rowReuse=reuse;memoHooks=hooks;
      try{run(...addresses);}
      finally{active=undefined;rowReuse=undefined;memoHooks=undefined;}
    };
  }
  return {view,owns:value=>value instanceof Float32Array&&value.buffer===memory.buffer,matmul,scores,bindProgram,resetMetrics(){calls=vectorProducts=scalarProducts=scoreCalls=scoreVectorProducts=scoreScalarProducts=0;},metrics:()=>({backend:"wasm-simd",arenaHighWaterBytes:bytes,arenaReservedBytes:memory.buffer.byteLength,
    simdMatmulCalls:calls,simdLaneProducts:vectorProducts,scalarTailProducts:scalarProducts,
    simdScoreCalls:scoreCalls,scoreLaneProducts:scoreVectorProducts,scoreScalarTailProducts:scoreScalarProducts})};
}

// Static addresses follow the very same liveness and ownership decisions
// as the tensor executor. No separate semantic graph or extra data copy.
export function planNativeTensorSimdArena(nodes,plan,reuseBuffers,selectTransfer){
  const allocator=createTensorArenaAllocator(),offsets=new Map(),scratch=new Map(),uses=plan.uses.slice();
  const bytes=id=>nodes[id].shape.reduce((a,b)=>a*b,1)*4;
  for(const id of plan.order){
    const node=nodes[id],fusion=plan.fusions.get(id),args=fusion?.args??node.args??[];
    if(node.op==="tensor-input"){if(!plan.directPacked?.has(id)&&!plan.readOnly?.has(id))offsets.set(id,allocator.allocate(bytes(id)));continue;}
    const transfer=selectTransfer(nodes,id,args,uses,reuseBuffers,fusion,plan.readOnly);
    offsets.set(id,transfer===undefined?allocator.allocate(bytes(id)):offsets.get(transfer));
    if(fusion){
      const n=nodes[args[1]].shape[0]*4,offset=allocator.allocate(n);
      scratch.set(id,offset);allocator.release(offset,n);
    }
    for(const arg of args)if(--uses[arg]===0&&arg!==transfer&&!plan.directPacked?.has(arg)&&!plan.readOnly?.has(arg))allocator.release(offsets.get(arg),bytes(arg));
  }
  return {byteLength:allocator.byteLength,offsets,scratch};
}

// --- Merged from src/native-tensor-kv.mjs (GS-CODE-RETIRE-ROOT-MJS-MASS-CLUSTER-R14) ---
// Resident, branchable KV cache for the canonical ordered-f32 attention
// semantics. Pages retain immutable visible prefixes. Appending past a
// shared prefix is safe; overwriting a previously populated slot forks only
// the visible tail. No query copies the complete key/value history.

const owned=new WeakMap(),_r14_1_f=Math.fround;
const _r14_1_schema="gs-code/native-kv-cache-v1",_r14_1_fail=m=>{throw new Error("GS KV: "+m);};
const _r14_1_positive=x=>Number.isSafeInteger(x)&&x>0;
function _r14_1_configuration({kvHeads,keyWidth,valueWidth=keyWidth,pageTokens=64,scope=""}={}){
  if(![kvHeads,keyWidth,valueWidth,pageTokens].every(_r14_1_positive)||typeof scope!=="string"||
    !Number.isSafeInteger(kvHeads*pageTokens*(keyWidth+valueWidth)*4))_r14_1_fail("invalid cache dimensions");
  return Object.freeze({kvHeads,keyWidth,valueWidth,pageTokens,scope});
}
const bytesPerToken=c=>4*c.kvHeads*(c.keyWidth+c.valueWidth);
const pageBytes=c=>bytesPerToken(c)*c.pageTokens;
function verifyArray(value,length,name){
  if(!(value instanceof Float32Array||Array.isArray(value))||value.length!==length)_r14_1_fail(name+" length mismatch");
  if(!(value instanceof Float32Array))for(let i=0;i<length;i++)decodeTensorNumber(value[i]);
}
function getState(cache){const s=owned.get(cache);if(!s)_r14_1_fail("expected a live cache handle");return s;}
function checkRevision(s,revision){
  if(revision!==undefined&&revision!==s.revision)_r14_1_fail("stale revision");
}
function snapshot(s){
  return {_r14_1_schema,...s.config,revision:s.revision,length:s.length,pages:s.pages.length,
    logicalBytes:s.length*bytesPerToken(s.config),reservedBytes:s.pages.length*pageBytes(s.config),
    appendedBytes:s.appendedBytes,copiedPrefixBytes:s.copiedPrefixBytes,allocatedPageBytes:s.allocatedPageBytes};
}
function newPage(c){
  return {used:0,keys:new Float32Array(c.kvHeads*c.pageTokens*c.keyWidth),
    values:new Float32Array(c.kvHeads*c.pageTokens*c.valueWidth)};
}
function copyPrefix(c,old,length){
  const page=newPage(c);
  for(let h=0;h<c.kvHeads;h++){
    const ks=h*c.pageTokens*c.keyWidth,vs=h*c.pageTokens*c.valueWidth;
    page.keys.set(old.keys.subarray(ks,ks+length*c.keyWidth),ks);
    page.values.set(old.values.subarray(vs,vs+length*c.valueWidth),vs);
  }
  page.used=length;return page;
}
function append(s,keys,values,{expectedRevision}={}){
  checkRevision(s,expectedRevision);
  const c=s.config,kw=c.kvHeads*c.keyWidth,vw=c.kvHeads*c.valueWidth,n=keys?.length/kw;
  if(!Number.isSafeInteger(n)||n<0||!Number.isSafeInteger((s.length+n)*bytesPerToken(c)))_r14_1_fail("invalid append token count");
  verifyArray(keys,n*kw,"keys");verifyArray(values,n*vw,"values");
  if(!n)return snapshot(s);
  // Stage metadata separately. All externally supplied elements have been
  // validated before writing. Any physical extension of a shared page is
  // strictly outside the previously published logical prefix.
  const updates=[];
  let pos=s.length,consumed=0,copied=0,allocated=0;
  while(consumed<n){
    const index=Math.floor(pos/c.pageTokens),slot=pos%c.pageTokens;
    let page=s.pages[index];
    if(!page){
      page=newPage(c);updates.push([index,page]);allocated+=pageBytes(c);
    }else if(page.used!==slot){
      if(page.used<slot)_r14_1_fail("inconsistent page prefix");
      page=copyPrefix(c,page,slot);updates.push([index,page]);allocated+=pageBytes(c);copied+=slot*bytesPerToken(c);
    }
    const take=Math.min(c.pageTokens-slot,n-consumed);
    for(let t=0;t<take;t++)for(let h=0;h<c.kvHeads;h++){
      const ki=(consumed+t)*kw+h*c.keyWidth,vi=(consumed+t)*vw+h*c.valueWidth;
      const kd=(h*c.pageTokens+slot+t)*c.keyWidth,vd=(h*c.pageTokens+slot+t)*c.valueWidth;
      for(let j=0;j<c.keyWidth;j++)page.keys[kd+j]=decodeTensorNumber(keys[ki+j]);
      for(let j=0;j<c.valueWidth;j++)page.values[vd+j]=decodeTensorNumber(values[vi+j]);
    }
    page.used=slot+take;pos+=take;consumed+=take;
  }
  for(const [index,page] of updates)s.pages[index]=page;
  s.length=pos;s.revision++;
  s.appendedBytes+=n*bytesPerToken(c);s.copiedPrefixBytes+=copied;s.allocatedPageBytes+=allocated;
  return snapshot(s);
}
function makeCache(config,pages=[],length=0){
  const s={config,pages,length,revision:0,appendedBytes:0,copiedPrefixBytes:0,allocatedPageBytes:0};
  const api=Object.freeze({
    describe:()=>snapshot(s),
    append:(keys,values,options)=>append(s,keys,values,options),
    fork({expectedRevision}={}){checkRevision(s,expectedRevision);return makeCache(config,s.pages.slice(),s.length);},
    truncate(length,{expectedRevision}={}){
      checkRevision(s,expectedRevision);
      if(!Number.isSafeInteger(length)||length<0||length>s.length)_r14_1_fail("invalid truncation length");
      if(length===s.length)return snapshot(s);
      s.pages=s.pages.slice(0,Math.ceil(length/config.pageTokens));s.length=length;s.revision++;
      return snapshot(s);
    },
    attend:(queries,options)=>attend(s,queries,options),
    exportState(){
      const c=s.config,keys=new Float32Array(s.length*c.kvHeads*c.keyWidth),values=new Float32Array(s.length*c.kvHeads*c.valueWidth);
      for(let t=0;t<s.length;t++)for(let h=0;h<c.kvHeads;h++){
        const page=s.pages[Math.floor(t/c.pageTokens)],slot=t%c.pageTokens,
          k=(h*c.pageTokens+slot)*c.keyWidth,v=(h*c.pageTokens+slot)*c.valueWidth;
        keys.set(page.keys.subarray(k,k+c.keyWidth),(t*c.kvHeads+h)*c.keyWidth);
        values.set(page.values.subarray(v,v+c.valueWidth),(t*c.kvHeads+h)*c.valueWidth);
      }
      return {...snapshot(s),keys,values};
    },
    step(keys,values,queries,{expectedRevision,...options}={}){
      checkRevision(s,expectedRevision);
      // Publish the new length and result together. Failed queries cannot
      // advance the logical cache or invalidate a previously shared prefix.
      const staged={...s,pages:s.pages.slice()};
      append(staged,keys,values);
      const result=attend(staged,queries,options);
      Object.assign(s,staged);
      return {cache:snapshot(s),attention:result};
    }
  });
  owned.set(api,s);return api;
}
export function createNativeTensorKVCache(config){return makeCache(_r14_1_configuration(config));}

// Ignore unused tail capacity and counters. Compare only the immutable
// visible prefix, preserving every f32 bit and the logical geometry.
export function equalNativeTensorKVStates(a,b){
  const x=getState(a),y=getState(b),c=x.config;
  if(x===y)return true;
  if(x.length!==y.length||Object.keys(c).some(k=>c[k]!==y.config[k]))return false;
  for(let p=0,start=0;start<x.length;p++,start+=c.pageTokens){
    const u=x.pages[p],v=y.pages[p];
    if(u===v)continue;
    const rows=Math.min(c.pageTokens,x.length-start);
    for(let h=0;h<c.kvHeads;h++){
      const ks=h*c.pageTokens*c.keyWidth,vs=h*c.pageTokens*c.valueWidth;
      if(!equalNativeTensorBits(u.keys,v.keys,ks,ks,rows*c.keyWidth)||
        !equalNativeTensorBits(u.values,v.values,vs,vs,rows*c.valueWidth))return false;
    }
  }
  return true;
}
// Count physical page objects once across forks, not once per logical handle.
export function describeNativeTensorKVCaches(caches){
  if(!Array.isArray(caches))_r14_1_fail("expected cache handles");
  const pages=new Set();let logicalBytes=0,reservedBytes=0,unsharedReservedBytes=0;
  for(const cache of caches){
    const s=getState(cache),b=pageBytes(s.config);logicalBytes+=s.length*bytesPerToken(s.config);
    unsharedReservedBytes+=s.pages.length*b;
    for(const page of s.pages)if(!pages.has(page)){pages.add(page);reservedBytes+=b;}
  }
  return {caches:caches.length,uniquePages:pages.size,logicalBytes,reservedBytes,unsharedReservedBytes,
    sharedSavingsBytes:unsharedReservedBytes-reservedBytes};
}
// A range is [first inclusive, end exclusive]. Selection describes the
// actual mathematical domain, not a dense mask with zero-valued products.
// Split only at page boundaries, keeping the same chronological reduction.
function selectedRanges(ranges,active,pageTokens){
  if(!Array.isArray(ranges)||!ranges.length)_r14_1_fail("invalid selected ranges");
  let previous=0,count=0;const runs=[];
  for(const range of ranges){
    if(!Array.isArray(range)||range.length!==2||!range.every(Number.isSafeInteger)||
      range[0]<previous||range[1]<=range[0]||range[1]>active)_r14_1_fail("invalid or noncausal selected range");
    previous=range[1];
    for(let pos=range[0];pos<range[1];){
      const page=Math.floor(pos/pageTokens),slot=pos%pageTokens,take=Math.min(range[1]-pos,pageTokens-slot);
      runs.push({page,slot,take,offset:count});count+=take;pos+=take;
    }
  }
  return {runs,count};
}
function attend(s,queries,{queryHeads=s.config.kvHeads,causal=true,offset,scale,backend="auto",expectedRevision,maskMode="dense",selection}={}){
  checkRevision(s,expectedRevision);
  const c=s.config,d=c.keyWidth,dv=c.valueWidth,n=s.length;
  if(!n)_r14_1_fail("empty cache");
  if(!_r14_1_positive(queryHeads)||queryHeads%c.kvHeads!==0||typeof causal!=="boolean")_r14_1_fail("incompatible query heads");
  if(!["dense","prefix"].includes(maskMode))_r14_1_fail("invalid attention mask mode");
  const queryStride=queryHeads*d,m=queries?.length/queryStride;
  if(!_r14_1_positive(m)||!Number.isSafeInteger(m*queryHeads*dv*4))_r14_1_fail("invalid query length");
  verifyArray(queries,m*queryStride,"queries");
  offset??=n-m;
  if(!Number.isSafeInteger(offset))_r14_1_fail("invalid causal offset");
  scale=scale===undefined?_r14_1_f(1/Math.sqrt(d)):_r14_1_f(decodeTensorNumber(scale));
  // A resident page is already in host memory. WASM's separate linear
  // memory would require copying the entire cache; retain the host path.
  if(isTensorLinearBackend(backend))_r14_1_fail("resident WASM page placement is not implemented");
  const hardware=createTensorBackend(backend);
  const q=queries instanceof Float32Array?queries:Float32Array.from(queries,decodeTensorNumber);
  if(selection!==undefined&&(!Array.isArray(selection)||selection.length!==m||maskMode!=="prefix"))_r14_1_fail("selection requires one range list per query and prefix semantics");
  const activeFor=i=>causal?Math.max(0,Math.min(n,i+offset+1)):n;
  const selected=selection?.map((ranges,i)=>selectedRanges(ranges,activeFor(i),c.pageTokens));
  const row=new Float32Array(selected?selected.reduce((max,r)=>Math.max(max,r.count),0):n),out=new Float32Array(m*queryHeads*dv),group=queryHeads/c.kvHeads;
  let scoreProducts=0,valueProducts=0,scorePageCalls=0,selectedTokens=0;
  for(let i=0;i<m;i++){
    const active=activeFor(i);
    // Prefix semantics evaluates the actual causal domain, not a dense
    // matrix with zero weights multiplied by future non-finite values.
    // Keep the original dense-mask contract as the default for graph parity.
    const visible=selected?selected[i].count:maskMode==="prefix"?active:n;
    selectedTokens+=selected?visible:active;
    for(let h=0;h<queryHeads;h++){
      const kh=Math.floor(h/group),query=q.subarray((i*queryHeads+h)*d,(i*queryHeads+h+1)*d);
      const dest=out.subarray((i*queryHeads+h)*dv,(i*queryHeads+h+1)*dv);
      if(!visible){dest.fill(NaN);continue;}
      if(selected){
        const {runs}=selected[i];
        for(const run of runs){
          const {page,slot,take,offset:at}=run,base=(kh*c.pageTokens+slot)*d,key=s.pages[page].keys.subarray(base,base+take*d),scores=row.subarray(at,at+take);
          if(!hardware.scores(query,key,scores,d,take,take,scale))orderedTensorScores(query,key,scores,d,take,take,scale);
          scorePageCalls++;scoreProducts+=take*d;
        }
        softmaxTensorRow(row,0,row,0,visible);
        for(const {page,slot,take,offset:at} of runs){
          const base=(kh*c.pageTokens+slot)*dv,weights=row.subarray(at,at+take),values=s.pages[page].values.subarray(base,base+take*dv);
          if(!hardware.accumulateMatmul(weights,values,dest,1,take,dv))accumulateTensorWeightedRows(weights,values,dest);
          valueProducts+=take*dv;
        }
        continue;
      }
      for(let p=0,start=0;start<visible;p++,start+=c.pageTokens){
        const rows=Math.min(c.pageTokens,visible-start),page=s.pages[p],base=kh*c.pageTokens*d;
        const key=page.keys.subarray(base,base+rows*d),scores=row.subarray(start,start+rows);
        const count=Math.max(0,Math.min(rows,active-start));
        if(!count)scores.fill(-Infinity);
        else{
          if(!hardware.scores(query,key,scores,d,rows,count,scale))orderedTensorScores(query,key,scores,d,rows,count,scale);
          scorePageCalls++;scoreProducts+=count*d;
        }
      }
      softmaxTensorRow(row,0,row,0,visible);
      for(let p=0,start=0;start<visible;p++,start+=c.pageTokens){
        const rows=Math.min(c.pageTokens,visible-start),page=s.pages[p],base=kh*c.pageTokens*dv;
        const weights=row.subarray(start,start+rows),values=page.values.subarray(base,base+rows*dv);
        if(!hardware.accumulateMatmul(weights,values,dest,1,rows,dv))accumulateTensorWeightedRows(weights,values,dest);
        valueProducts+=rows*dv;
      }
    }
  }
  return {schema:"gs-code/native-kv-attention-v1",revision:s.revision,shape:[m,queryHeads,dv],data:out,
    metrics:{cacheLength:n,queryTokens:m,queryHeads,kvHeads:c.kvHeads,maskMode,scoreProducts,valueProducts,scorePageCalls,
      scratchBytes:row.byteLength,outputBytes:out.byteLength,queryCopyBytes:q===queries?0:q.byteLength,
      denseContextMaterializedBytes:0,...(selected?{selectedTokens,selectedRanges:selection.reduce((n,r)=>n+r.length,0)}:{}),hardware:hardware.report()}};
}
export function serializeNativeTensorKVResult(result){return {...result,data:Array.from(result.data,encodeTensorNumber)};}
export function nativeTensorKVCapabilities(){
  return {_r14_1_schema,layout:"head-major fixed-capacity pages; token-major external bindings",
    semantics:"ordered f32 causal or unmasked attention with grouped-query head mapping",maskModes:["dense","prefix"],backends:["auto",...tensorBackendCapabilities().supported.filter(x=>!isTensorLinearBackend(x))],
    prefixSharing:"copy-on-write visible tails; shared immutable prefixes within a process"};
}

// --- Merged from src/native-tensor-moe.mjs (GS-CODE-RETIRE-ROOT-MJS-MASS-CLUSTER-R14) ---
// Sparse feed-forward composition over the canonical tensor graph. Routing
// establishes demand; physical expert loading and batching do not alter it.

const _r14_2_schema="gs-code/native-tensor-moe-v1",_r14_2_owned=new WeakMap(),_r14_2_f=Math.fround;
const _r14_2_fail=m=>{throw new Error("GS MoE: "+m);};
const _r14_2_positive=n=>Number.isSafeInteger(n)&&n>0;
const _r14_2_decl=(name,shape)=>"input "+name+":f32("+shape.join(",")+");";
const graph=(cache,rows,build)=>{
  if(cache.has(rows)){const result=cache.get(rows);cache.delete(rows);cache.set(rows,result);return result;}
  const result=compileNativeTensor(build());cache.set(rows,result);if(cache.size>4)cache.delete(cache.keys().next().value);return result;
};
export function compileNativeTensorMoE({hiddenSize,intermediateSize,expertCount,activeExperts,sharedIntermediateSize=0,normalize=true}={}){
  if(![hiddenSize,intermediateSize,expertCount,activeExperts].every(_r14_2_positive)||expertCount>2**24||activeExperts>expertCount||
    !Number.isSafeInteger(sharedIntermediateSize)||sharedIntermediateSize<0||typeof normalize!=="boolean"||
    ![hiddenSize*intermediateSize,hiddenSize*expertCount,hiddenSize*sharedIntermediateSize].every(n=>Number.isSafeInteger(n*4)))_r14_2_fail("invalid configuration");
  const config=Object.freeze({hiddenSize,intermediateSize,expertCount,activeExperts,sharedIntermediateSize,normalize});
  const numericPolicy="ordered-f32-softmax-topk-id-ties-swiglu-v1";
  const model=Object.freeze({_r14_2_schema,config,numericPolicy,semanticHash:hashObject({_r14_2_schema,config,numericPolicy})});
  _r14_2_owned.set(model,{router:new Map(),expert:new Map(),shared:new Map()});return model;
}
function state(model){const s=_r14_2_owned.get(model);if(!s)_r14_2_fail("expected compiled sparse graph");return s;}
function input(model,hidden){
  const h=model.config.hiddenSize,m=hidden?.length/h;
  if(!(Array.isArray(hidden)||hidden instanceof Float32Array)||!_r14_2_positive(m)||
    !Number.isSafeInteger(m*h*4))_r14_2_fail("invalid hidden rows");
  const x=hidden instanceof Float32Array?hidden:Float32Array.from(hidden,decodeTensorNumber);
  for(const value of x)if(!Number.isFinite(value))_r14_2_fail("nonfinite router input");
  return {x,m,h};
}
// Select by rounded softmax probabilities (rather than by the original
// logits), with a deterministic expert-id tie break. Normalize in rank
// order, preserving the existing tensor arithmetic contract.
export function routeNativeTensorMoE(model,probabilities){
  state(model);
  const {expertCount:E,activeExperts:K,normalize}=model.config,m=probabilities?.length/E;
  if(!(probabilities instanceof Float32Array)||!_r14_2_positive(m)||!Number.isSafeInteger(m*K*4))_r14_2_fail("invalid probability rows");
  const ids=new Uint32Array(m*K),weights=new Float32Array(m*K);
  for(let i=0;i<m;i++){
    const top=[];
    for(let j=0;j<E;j++){
      const p=probabilities[i*E+j];
      if(!Number.isFinite(p)||p<0)_r14_2_fail("nonfinite or negative routing probability");
      if(top.length===K&&p<=probabilities[i*E+top.at(-1)])continue;
      let rank=top.length;
      while(rank>0&&p>probabilities[i*E+top[rank-1]])rank--;
      top.splice(rank,0,j);if(top.length>K)top.pop();
    }
    let total=0;
    for(let k=0;k<K;k++){const j=top[k],p=probabilities[i*E+j];ids[i*K+k]=j;weights[i*K+k]=p;total=_r14_2_f(total+p);}
    if(normalize){
      if(!(total>0&&Number.isFinite(total)))_r14_2_fail("invalid selected routing weight sum");
      for(let k=0;k<K;k++)weights[i*K+k]=_r14_2_f(weights[i*K+k]/total);
    }
  }
  return {ids,weights,shape:[m,K]};
}
function expertParameters(h,d,p){
  if(!p||typeof p!=="object")_r14_2_fail("missing expert parameters");
  return {gate:createNativeTensorParameter([h,d],p.gate),up:createNativeTensorParameter([h,d],p.up),down:createNativeTensorParameter([d,h],p.down)};
}
function evalExpert(model,x,rows,p,{backend,shared=false}){
  const c=model.config,h=c.hiddenSize,d=shared?c.sharedIntermediateSize:c.intermediateSize,
    cache=state(model)[shared?"shared":"expert"];
  const g=graph(cache,rows,()=>_r14_2_decl("x",[rows,h])+_r14_2_decl("gate",[h,d])+_r14_2_decl("up",[h,d])+_r14_2_decl("down",[d,h])+
    (shared?_r14_2_decl("mix",[h,1]):"")+"let y=matmul(mul(silu(matmul(x,gate)),matmul(x,up)),down);"+
    (shared?"output result=mul(y,sigmoid(matmul(x,mix)));":"output result=y;"));
  const params=expertParameters(h,d,p);
  if(shared)params.mix=createNativeTensorParameter([h,1],p.mix);
  // Prepared arenas are shared by shape/backend, not by expert identity.
  // A temporary parameter binding is not cached and cannot retain evicted
  // expert weights. The native tensor layer owns scheduling and arithmetic.
  return prepareNativeTensorExecution(g,params,{backend}).run({x});
}
export function evaluateNativeTensorMoERouter(model,hidden,router,{backend="auto"}={}){
  const {x,m,h}=input(model,hidden),E=model.config.expertCount;
  const g=graph(state(model).router,m,()=>_r14_2_decl("x",[m,h])+_r14_2_decl("router",[h,E])+
    "output probabilities=softmax(matmul(x,router));");
  const p=createNativeTensorParameter([h,E],router);
  const r=prepareNativeTensorExecution(g,{router:p},{backend}).run({x});
  const probabilities=r.outputs.probabilities.data;
  return {...routeNativeTensorMoE(model,probabilities),probabilities,metrics:r.metrics};
}
export function runNativeTensorMoE(model,hidden,{router,loadExpert,loadShared}={},{
  backend="auto",groupTokens=true
}={}){
  const c=model.config,{x,m,h}=input(model,hidden),K=c.activeExperts;
  if(typeof loadExpert!=="function"||c.sharedIntermediateSize&&typeof loadShared!=="function"||typeof groupTokens!=="boolean")
    _r14_2_fail("invalid expert source");
  const routed=evaluateNativeTensorMoERouter(model,x,router,{backend}),{ids,weights}=routed;
  const jobs=new Map();
  for(let index=0;index<ids.length;index++){
    const expert=ids[index];
    if(!jobs.has(expert))jobs.set(expert,[]);
    jobs.get(expert).push(index);
  }
  // Preserve each token's rank order when reducing, independent of expert
  // scheduling. Batches retain only selected expert outputs, not a dense
  // [tokens, all experts, hidden] tensor.
  const locations=new Array(ids.length),nextRank=new Uint32Array(m),out=new Float32Array(m*h);
  let expertCalls=0,matmulCalls=0,materializedInputs=0,parameterCopyBytes=0,expertInputCopyBytes=0,expertOutputBytes=0,peakExpertWeightBytes=0,
    pendingBytes=0,peakPendingExpertOutputBytes=0;
  function submit(group,data){
    const block={data,remaining:group.length};
    pendingBytes+=data.byteLength;
    peakPendingExpertOutputBytes=Math.max(peakPendingExpertOutputBytes,pendingBytes);
    for(let j=0;j<group.length;j++)locations[group[j]]={block,offset:j*h};
    // Consume each newly available prefix of ranks, immediately releasing
    // completed output blocks. In single-token decode only one output row
    // remains live; grouped prefill retains only out-of-order dependencies.
    for(const slot of group){
      const i=Math.floor(slot/K),base=i*h;
      while(nextRank[i]<K){
        const index=i*K+nextRank[i],item=locations[index];
        if(!item)break;
        const {block,offset}=item,weight=weights[index];
        for(let j=0;j<h;j++)out[base+j]=_r14_2_f(out[base+j]+_r14_2_f(weight*block.data[offset+j]));
        locations[index]=undefined;
        if(--block.remaining===0)pendingBytes-=block.data.byteLength;
        nextRank[i]++;
      }
    }
  }
  const count=metrics=>{
    matmulCalls+=metrics.packedWeights?.matmulCalls??0;
    materializedInputs+=metrics.packedWeights?.materializedInputs??0;
    parameterCopyBytes+=metrics.residentParameters?.parameterCopyBytes??0;
  };
  count(routed.metrics);
  for(const [id,slots] of jobs){
    const p=expertParameters(h,c.intermediateSize,loadExpert(id));
    peakExpertWeightBytes=Math.max(peakExpertWeightBytes,[...new Set(Object.values(p))].reduce((n,v)=>n+v.storageBytes,0));
    const groups=groupTokens?[slots]:slots.map(slot=>[slot]);
    for(const group of groups){
      const rows=group.length;let selected;
      if(rows===1){const i=Math.floor(group[0]/K);selected=x.subarray(i*h,(i+1)*h);}
      else{
        selected=new Float32Array(rows*h);
        for(let j=0;j<rows;j++){const i=Math.floor(group[j]/K);selected.set(x.subarray(i*h,(i+1)*h),j*h);}
        expertInputCopyBytes+=selected.byteLength;
      }
      const result=evalExpert(model,selected,rows,p,{backend}),data=result.outputs.result.data;
      expertCalls++;count(result.metrics);expertOutputBytes+=data.byteLength;
      submit(group,data);
    }
  }
  if(pendingBytes!==0||nextRank.some(rank=>rank!==K))_r14_2_fail("incomplete expert reduction");
  if(c.sharedIntermediateSize){
    const result=evalExpert(model,x,m,loadShared(),{backend,shared:true});
    count(result.metrics);
    const data=result.outputs.result.data;
    for(let i=0;i<out.length;i++)out[i]=_r14_2_f(out[i]+data[i]);
  }
  return {schema:"gs-code/native-tensor-moe-result-v1",semanticHash:model.semanticHash,shape:[m,h],data:out,
    routing:{ids,weights,shape:routed.shape},metrics:{tokens:m,expertCount:c.expertCount,activeExperts:K,
      selectedExpertEvaluations:m*K,denseExpertEvaluations:m*c.expertCount,distinctExperts:jobs.size,expertCalls,
      skippedExpertEvaluations:m*(c.expertCount-K),sharedExpertCalls:c.sharedIntermediateSize?1:0,
      packedMatmulCalls:matmulCalls,materializedInputs,parameterCopyBytes,expertInputCopyBytes,expertOutputBytes,peakPendingExpertOutputBytes,peakExpertWeightBytes,
      scope:"Ordered f32; sparse demand and compact weights; logical buffer bytes, not process RSS"}};
}
export function serializeNativeTensorMoEResult(result){
  return {...result,data:Array.from(result.data,encodeTensorNumber),routing:{...result.routing,
    ids:[...result.routing.ids],weights:Array.from(result.routing.weights,encodeTensorNumber)}};
}

// --- Merged from src/native-tensor-packed.mjs (GS-CODE-RETIRE-ROOT-MJS-MASS-CLUSTER-R14) ---
// Compact, immutable weight bindings for the native f32 semantic graph.
// Quantization is an explicit conversion of input values, not an identity
// rewrite of the mathematical program. The executor never owns the source.
const _r14_3_schema="gs-code/native-packed-weights-v1",ggmlSchema="gs-code/native-ggml-weights-v1",_r14_3_f=Math.fround;
export const packedTensorFormats=Object.freeze(["fp16","bf16","int8","int4"]);
const _r14_3_owned=new WeakMap();
const _r14_3_fail=(m,code)=>{throw Object.assign(new Error("GS packed weights: "+m),code?{code}:{});};
const bits=new DataView(new ArrayBuffer(4));
function f32Bits(x){bits.setFloat32(0,x,true);return bits.getUint32(0,true);}
function fromBits(x){bits.setUint32(0,x,true);return bits.getFloat32(0,true);}
function roundShift(value,shift){
  const divisor=2**shift,q=Math.floor(value/divisor),r=value-q*divisor;
  return q+Number(r>divisor/2||r===divisor/2&&q%2===1);
}
export function encodeTensorFP16(value){
  const raw=f32Bits(value),sign=(raw>>>16)&0x8000,exponent=(raw>>>23)&255,mantissa=raw&0x7fffff;
  if(exponent===255)return sign|(mantissa?0x7e00:0x7c00);
  if(exponent===0)return sign;
  const e=exponent-127;
  if(e>15)return sign|0x7c00;
  if(e< -25)return sign;
  if(e< -14)return sign|roundShift(0x800000+mantissa,-e-1);
  return sign|(((e+15)<<10)+roundShift(mantissa,13));
}
export function decodeTensorFP16(word){
  const sign=word&0x8000?-1:1,exponent=(word>>>10)&31,mantissa=word&1023;
  if(exponent===31)return mantissa?NaN:sign*Infinity;
  if(exponent===0)return sign*mantissa*2**-24;
  return sign*(1024+mantissa)*2**(exponent-25);
}
export function encodeTensorBF16(value){
  const raw=f32Bits(value);
  if((raw&0x7f800000)===0x7f800000&&(raw&0x7fffff))return (raw>>>16)|0x40;
  return ((raw+0x7fff+((raw>>>16)&1))>>>16)&0xffff;
}
export function decodeTensorBF16(word){return fromBits(word<<16);}
const quantized=format=>format==="int8"||format==="int4";
const sizeOf=shape=>shape[0]*shape[1];
function shapeOf(shape){
  if(!Array.isArray(shape)||shape.length!==2||!shape.every(n=>Number.isSafeInteger(n)&&n>0)||!Number.isSafeInteger(sizeOf(shape)*4))
    _r14_3_fail("expected positive rank-two matrix shape");
  return Object.freeze([...shape]);
}
function config(shape,format,groupSize){
  shape=shapeOf(shape);
  if(!packedTensorFormats.includes(format))_r14_3_fail("unknown format "+format);
  if(quantized(format)){
    groupSize??=64;
    if(!Number.isSafeInteger(groupSize)||groupSize<1||groupSize>0xffffffff)_r14_3_fail("invalid quantization group size");
  }else if(groupSize!==undefined)_r14_3_fail("group size is only meaningful for integer quantization");
  const size=sizeOf(shape),payloadBytes=format==="int4"?Math.ceil(size/2):format==="int8"?size:size*2;
  return {shape,format,groupSize,size,payloadBytes,scaleCount:quantized(format)?Math.ceil(size/groupSize):0};
}
// GGML blocks are stored by output column, as in the source GGUF tensor.
// Preserve those bytes and scales rather than requantizing or transposing.
const ggmlTypes=Object.freeze({
  0:Object.freeze({format:"ggml-f32",elements:1,bytes:4}),
  1:Object.freeze({format:"ggml-f16",elements:1,bytes:2}),
  8:Object.freeze({format:"ggml-q8_0",elements:32,bytes:34}),
  12:Object.freeze({format:"ggml-q4_k",elements:256,bytes:144}),
  20:Object.freeze({format:"ggml-iq4_nl",elements:32,bytes:18}),
  30:Object.freeze({format:"ggml-bf16",elements:1,bytes:2})
});
export function nativeTensorGGMLType(type){return ggmlTypes[type];}
function ggmlConfig(shape,format){
  shape=shapeOf(shape);
  const block=Object.values(ggmlTypes).find(t=>t.format===format);
  if(!block||shape[0]%block.elements)_r14_3_fail("invalid GGML matrix block layout");
  const rowBytes=shape[0]/block.elements*block.bytes,size=sizeOf(shape);
  return {shape,format,size,ggml:true,block,rowBytes,payloadBytes:rowBytes*shape[1],scaleCount:0};
}
const iq4Values=Object.freeze([-127,-104,-83,-65,-49,-35,-22,-10,1,13,25,38,53,69,89,113]);
const le16=(data,p)=>data[p]|data[p+1]<<8;
function ggmlDecodeBlock(c,data,p,out,start=0){
  const format=c.format;
  if(format==="ggml-f32"){out[start]=fromBits(data[p]|data[p+1]<<8|data[p+2]<<16|data[p+3]<<24);return;}
  const half=le16(data,p);
  if(format==="ggml-f16"||format==="ggml-bf16"){out[start]=format==="ggml-f16"?decodeTensorFP16(half):decodeTensorBF16(half);return;}
  const d=decodeTensorFP16(half);
  if(format==="ggml-q8_0"){
    for(let i=0;i<32;i++){const q=data[p+2+i];out[start+i]=_r14_3_f(d*(q<128?q:q-256));}
  }else if(format==="ggml-iq4_nl"){
    for(let i=0;i<16;i++){const q=data[p+2+i];out[start+i]=_r14_3_f(d*iq4Values[q&15]);out[start+16+i]=_r14_3_f(d*iq4Values[q>>>4]);}
  }else if(format==="ggml-q4_k"){
    const min=decodeTensorFP16(le16(data,p+2)),s=p+4;
    for(let g=0;g<8;g++){
      const sc=g<4?data[s+g]&63:(data[s+g+4]&15)|((data[s+g-4]>>>6)<<4);
      const mn=g<4?data[s+g+4]&63:(data[s+g+4]>>>4)|((data[s+g]>>>6)<<4);
      const ds=_r14_3_f(d*sc),dm=_r14_3_f(min*mn),q=p+16+Math.floor(g/2)*32;
      for(let j=0;j<32;j++){const code=(data[q+j]>>>((g%2)*4))&15;out[start+g*32+j]=_r14_3_f(_r14_3_f(ds*code)-dm);}
    }
  }else _r14_3_fail("unsupported GGML block");
}
// Content identity covers the actual quantized bytes and their logical shape.
// Ownership is private; no full decoded weight matrix is constructed here.
export function createNativeTensorGGMLWeights(data,{shape,format}={}){
  const c=ggmlConfig(shape,format);
  if(!(data instanceof Uint8Array)||data.byteLength!==c.payloadBytes)_r14_3_fail("GGML weight byte length mismatch");
  return make(c,Uint8Array.from(data),new Float32Array(0));
}
// File ranges are read straight into a compiler-owned allocation. The
// first access hashes actual bytes; subsequent reads of that same range
// may reuse its digest only while the open file's revision is unchanged.
// Unlike mmap, a concurrently truncated file is a checked read failure,
// not a process-level SIGBUS. No caller receives the mutable payload.
export function createNativeTensorGGMLFileReader(fd,{identityCapacity=16384}={}){
  if(!Number.isSafeInteger(fd)||fd<0||!Number.isSafeInteger(identityCapacity)||identityCapacity<0)_r14_3_fail("invalid file reader configuration");
  const revision=fstatSync(fd,{bigint:true}),size=Number(revision.size);
  if(!revision.isFile()||!Number.isSafeInteger(size))_r14_3_fail("expected a regular weight file");
  const identities=new Map(),empty=new Float32Array(0);
  let readCalls=0,readBytes=0,hashedBytes=0,identityHits=0,readMs=0,hashMs=0;
  function assertUnchanged(){
    const now=fstatSync(fd,{bigint:true});
    if(["dev","ino","size","mtimeNs","ctimeNs"].some(k=>now[k]!==revision[k]))_r14_3_fail("model file changed");
  }
  let asyncReads=0,asyncReadBytes=0;
  function admit(position,shape,format){
    const c=ggmlConfig(shape,format),length=c.payloadBytes;
    if(!Number.isSafeInteger(position)||position<0||position>size-length)_r14_3_fail("file matrix range out of bounds");
    assertUnchanged();
    return {c,length,key:JSON.stringify([position,c.shape,format]),data:Buffer.allocUnsafeSlow(length),started:performance.now()};
  }
  function finish({c,length,key,data,started},async=false){
    assertUnchanged();readMs+=performance.now()-started;readCalls++;readBytes+=length;
    if(async){asyncReads++;asyncReadBytes+=length;}
    const previous=identities.get(key),begin=performance.now(),weight=make(c,data,empty,undefined,previous);
    if(previous){identityHits++;identities.delete(key);}
    else{hashedBytes+=length;hashMs+=performance.now()-begin;}
    if(identityCapacity){
      identities.set(key,weight.identity);
      if(identities.size>identityCapacity)identities.delete(identities.keys().next().value);
    }
    return weight;
  }
  function read(position,{shape,format}={}){
    const range=admit(position,shape,format),{data,length}=range;
    for(let offset=0;offset<length;){
      const n=readSync(fd,data,offset,length-offset,position+offset);
      if(!n)_r14_3_fail("unexpected end of weight file");
      offset+=n;
    }
    return finish(range);
  }
  // libuv positional reads write into the very same private allocation as
  // synchronous reads. The source owns the descriptor lease until completion.
  async function readAsync(position,{shape,format}={}){
    const range=admit(position,shape,format),{data,length}=range;
    for(let offset=0;offset<length;){
      const n=await new Promise((resolve,reject)=>readFileRange(fd,data,offset,length-offset,position+offset,(e,n)=>e?reject(e):resolve(n)));
      if(!n)_r14_3_fail("unexpected end of weight file");
      offset+=n;
    }
    return finish(range,true);
  }
  const fileRevision=createHash("sha256").update(JSON.stringify(["dev","ino","size","mtimeNs","ctimeNs"].map(k=>String(revision[k])))).digest("hex");
  return Object.freeze({size,fileRevision,assertUnchanged,read,readAsync,describe:()=>({readCalls,readBytes,hashedBytes,
    identityHits,identityEntries:identities.size,readMs,hashMs,ownershipCopyBytes:0,asyncReads,asyncReadBytes})});
}
function decodeGGMLColumn(s,column,out){
  const {c,data}=s,{elements,bytes}=c.block;
  for(let t=0,p=column*c.rowBytes;t<c.shape[0];t+=elements,p+=bytes)ggmlDecodeBlock(c,data,p,out,t);
  return out;
}
// Embedding lookup is a direct column read from the same private weights.
export function readNativeTensorGGMLColumn(weights,column,out){
  const s=_r14_3_state(weights);
  if(!s.c.ggml||!Number.isSafeInteger(column)||column<0||column>=s.c.shape[1])_r14_3_fail("invalid GGML column");
  out??=new Float32Array(s.c.shape[0]);
  if(!(out instanceof Float32Array)||out.length!==s.c.shape[0])_r14_3_fail("invalid GGML column output");
  return decodeGGMLColumn(s,column,out);
}
function scaleBytes(scales){
  const bytes=Buffer.allocUnsafe(scales.length*4);
  for(let i=0;i<scales.length;i++)bytes.writeFloatLE(scales[i],i*4);
  return bytes;
}
function make(c,data,scales,calibration,verifiedIdentity){
  const metadata={schema:c.ggml?ggmlSchema:_r14_3_schema,shape:c.shape,format:c.format,...(c.groupSize===undefined?{}:{groupSize:c.groupSize})};
  const identity=verifiedIdentity??createHash("sha256").update(JSON.stringify(metadata)).update(data).update(scaleBytes(scales)).digest("hex");
  const weights=Object.freeze({...metadata,identity,storageBytes:data.byteLength+scales.byteLength,denseBytes:c.size*4,
    ...(calibration?{calibration:Object.freeze(calibration)}:{})});
  _r14_3_owned.set(weights,{c,data,scales});return weights;
}
function _r14_3_state(weights){
  const s=_r14_3_owned.get(weights);if(!s)_r14_3_fail("expected compiler-owned packed weights");return s;
}
export const isPackedNativeTensorWeights=value=>_r14_3_owned.has(value);
function rne(x){
  const lower=Math.floor(x),fraction=x-lower;
  return lower+Number(fraction>.5||fraction===.5&&lower%2!==0);
}
function codeAt(s,i){
  const {data,c}=s;
  if(c.format==="int8"){const q=data[i];return q<128?q:q-256;}
  const q=(data[Math.floor(i/2)]>>((i%2)*4))&15;return q<8?q:q-16;
}
function at(s,i){
  const {c,data,scales}=s;
  if(quantized(c.format))return _r14_3_f(codeAt(s,i)*scales[Math.floor(i/c.groupSize)]);
  const word=data[i*2]|data[i*2+1]<<8;
  return c.format==="fp16"?decodeTensorFP16(word):decodeTensorBF16(word);
}
function numberAt(data,i){
  const raw=data[i]==="-0"?-0:data[i];
  if(typeof raw!=="number"||!Number.isFinite(raw)||!Number.isFinite(_r14_3_f(raw)))_r14_3_fail("non-finite source weight at "+i);
  return _r14_3_f(raw);
}
export function validateNativeTensorErrorBudget(budget){
  if(!budget||typeof budget!=="object"||Array.isArray(budget))_r14_3_fail("expected error budget object");
  for(const [k,v] of Object.entries(budget))
    if(!["maxAbsoluteError","rmse","relativeL2Error","changed","signedZeroChanges"].includes(k)||typeof v!=="number"||!Number.isFinite(v)||v<0||(["changed","signedZeroChanges"].includes(k)&&!Number.isSafeInteger(v)))_r14_3_fail("invalid error budget "+k);
}
export function packNativeTensorWeights(source,{shape,format,groupSize,budget={}}={}){
  const c=config(shape,format,groupSize);validateNativeTensorErrorBudget(budget);
  if(!(source instanceof Float32Array||Array.isArray(source))||source.length!==c.size)_r14_3_fail("source length does not match shape");
  const data=new Uint8Array(c.payloadBytes),scales=new Float32Array(c.scaleCount),s={c,data,scales};
  if(quantized(format)){
    const bound=format==="int8"?127:7;
    for(let g=0;g<scales.length;g++){
      const start=g*c.groupSize,end=Math.min(c.size,start+c.groupSize);
      let maximum=0;
      for(let i=start;i<end;i++)maximum=Math.max(maximum,Math.abs(numberAt(source,i)));
      let scale=maximum===0?0:_r14_3_f(maximum/bound)||2**-149;
      // A finite f32 maximum near the overflow boundary can round the
      // reconstructed top code to infinity. Move the positive scale down.
      if(!Number.isFinite(_r14_3_f(scale*bound)))scale=fromBits(f32Bits(scale)-1);
      scales[g]=scale;
      for(let i=start;i<end;i++){
        const q=scale===0?0:Math.max(-bound,Math.min(bound,rne(numberAt(source,i)/scale)));
        if(format==="int8")data[i]=q&255;
        else data[Math.floor(i/2)]|=(q&15)<<((i%2)*4);
      }
    }
  }else for(let i=0;i<c.size;i++){
    const value=numberAt(source,i),word=format==="fp16"?encodeTensorFP16(value):encodeTensorBF16(value);
    data[2*i]=word&255;data[2*i+1]=word>>>8;
  }
  let maxAbsoluteError=0,squaredError=0,squaredSource=0,changed=0,signedZeroChanges=0;
  for(let i=0;i<c.size;i++){
    const original=numberAt(source,i),decoded=at(s,i);
    if(!Number.isFinite(decoded))_r14_3_fail("format overflow at "+i,"GS_PACKED_OVERFLOW");
    const delta=decoded-original;
    if(!Object.is(original,decoded))changed++;
    if(original===0&&decoded===0&&!Object.is(original,decoded))signedZeroChanges++;
    maxAbsoluteError=Math.max(maxAbsoluteError,Math.abs(delta));squaredError+=delta*delta;squaredSource+=original*original;
  }
  const calibration={elements:c.size,changed,signedZeroChanges,maxAbsoluteError,rmse:Math.sqrt(squaredError/c.size),
    relativeL2Error:squaredSource===0?0:Math.sqrt(squaredError/squaredSource)};
  for(const [key,limit] of Object.entries(budget))if(calibration[key]>limit)_r14_3_fail("error budget exceeded: "+key+" = "+calibration[key]+" > "+limit,"GS_PACKED_BUDGET");
  return make(c,data,scales,calibration);
}
export function decodeNativeTensorWeights(weights,out){
  const s=_r14_3_state(weights);out??=new Float32Array(s.c.size);
  if(!(out instanceof Float32Array)||out.length!==s.c.size)_r14_3_fail("invalid dense output");
  if(s.c.ggml){
    const [k,n]=s.c.shape,column=new Float32Array(k);
    for(let j=0;j<n;j++){decodeGGMLColumn(s,j,column);for(let t=0;t<k;t++)out[t*n+j]=column[t];}
  }else for(let i=0;i<out.length;i++)out[i]=at(s,i);
  return out;
}
// Portable wire representation contains the actual packed bytes and scales,
// not an unverifiable claim about the unavailable original calibration data.
export function exportNativeTensorWeights(weights){
  const {c,data,scales}=_r14_3_state(weights);
  return {schema:c.ggml?ggmlSchema:_r14_3_schema,shape:c.shape,format:c.format,...(c.groupSize===undefined?{}:{groupSize:c.groupSize}),
    data:Buffer.from(data).toString("base64"),scales:scaleBytes(scales).toString("base64"),identity:weights.identity};
}
function base64(text,expected){
  if(typeof text!=="string"||text.length!==Math.ceil(expected/3)*4)_r14_3_fail("incorrect packed byte length");
  const bytes=Buffer.from(text,"base64");
  if(bytes.length!==expected||bytes.toString("base64")!==text)_r14_3_fail("invalid canonical base64");
  return bytes;
}
export function importNativeTensorWeights(wire){
  if(isPackedNativeTensorWeights(wire))return wire;
  if(!wire||typeof wire!=="object"||Array.isArray(wire)||![_r14_3_schema,ggmlSchema].includes(wire.schema)||
    Object.keys(wire).some(k=>!["schema","shape","format","groupSize","data","scales","identity"].includes(k)))_r14_3_fail("invalid packed representation");
  if(wire.schema===ggmlSchema){
    if(wire.groupSize!==undefined||wire.scales!=="")_r14_3_fail("GGML scales are embedded in blocks");
    const c=ggmlConfig(wire.shape,wire.format),result=make(c,Uint8Array.from(base64(wire.data,c.payloadBytes)),new Float32Array(0));
    if(result.identity!==wire.identity)_r14_3_fail("packed weight identity mismatch");
    return result;
  }
  const c=config(wire.shape,wire.format,wire.groupSize),data=Uint8Array.from(base64(wire.data,c.payloadBytes)),raw=base64(wire.scales,c.scaleCount*4),scales=new Float32Array(c.scaleCount);
  for(let i=0;i<scales.length;i++){
    scales[i]=raw.readFloatLE(i*4);
    if(!Number.isFinite(scales[i])||scales[i]<0||Object.is(scales[i],-0))_r14_3_fail("invalid quantization scale");
  }
  if(c.format==="int4"&&c.size%2&&data.at(-1)&0xf0)_r14_3_fail("noncanonical nibble padding");
  const s={c,data,scales};
  for(let i=0;i<c.size;i++){
    if(quantized(c.format)){
      const q=codeAt(s,i),bound=c.format==="int8"?127:7;
      if(Math.abs(q)>bound||scales[Math.floor(i/c.groupSize)]===0&&q!==0)_r14_3_fail("invalid quantization code");
    }
    if(!Number.isFinite(at(s,i)))_r14_3_fail("non-finite packed weight");
  }
  const result=make(c,data,scales);
  if(result.identity!==wire.identity)_r14_3_fail("packed weight identity mismatch");
  return result;
}
export function resolveNativeTensorWeight(value){
  if(isPackedNativeTensorWeights(value))return value;
  return [_r14_3_schema,ggmlSchema].includes(value?.schema)?importNativeTensorWeights(value):undefined;
}
// The packed representation is decoded in bounded pieces at use. No full
// dense weight matrix is constructed. Each output accumulates increasing k
// with the existing GS f32 mul/add rounding sequence.
export function packedNativeTensorMatmul(weights,a,out,m,k,n,backend){
  const s=_r14_3_state(weights);
  if(!Number.isSafeInteger(m)||m<=0||s.c.shape[0]!==k||s.c.shape[1]!==n||!(a instanceof Float32Array)||!(out instanceof Float32Array)||a.length!==m*k||out.length!==m*n)
    _r14_3_fail("matmul shape mismatch");
  if(a.buffer===out.buffer&&a.byteOffset<out.byteOffset+out.byteLength&&out.byteOffset<a.byteOffset+a.byteLength)_r14_3_fail("overlapping matmul output");
  if(backend!==undefined&&dispatchPackedTensorMatmul(backend,a,s.data,s.scales,out,m,k,n,s.c.format,s.c.groupSize??0))return;
  out.fill(0);
  if(s.c.ggml){
    const {elements,bytes}=s.c.block,block=new Float32Array(elements);
    for(let j=0;j<n;j++)for(let t=0,p=j*s.c.rowBytes;t<k;t+=elements,p+=bytes){
      ggmlDecodeBlock(s.c,s.data,p,block);
      for(let i=0;i<m;i++){
        let sum=out[i*n+j];for(let b=0;b<elements;b++)sum=_r14_3_f(sum+_r14_3_f(a[i*k+t+b]*block[b]));out[i*n+j]=sum;
      }
    }
    return;
  }
  for(let t=0;t<k;t++)for(let j=0;j<n;j++){
    const weight=at(s,t*n+j);
    for(let i=0;i<m;i++)out[i*n+j]=_r14_3_f(out[i*n+j]+_r14_3_f(a[i*k+t]*weight));
  }
}

// --- Merged from src/native-tensor-qwen4-wide.mjs (GS-CODE-RETIRE-ROOT-MJS-MASS-CLUSTER-R14) ---
// Architecture bindings for Qwen4's wide residual and PLE. All compact
// parameters and demanded embedding columns use the caller's GGUF cache.
const _r14_4_fail=m=>{throw new Error("GS Qwen4 wide: "+m);};
const _r14_4_positive=n=>Number.isSafeInteger(n)&&n>0;
const _r14_4_same=(a,b)=>a.length===b.length&&a.every((v,i)=>v===b[i]);
export function bindNativeGGUFQwen4Wide(source,cache){
  const meta=source.metadata,get=k=>meta["qwen4exp."+k],h=get("embedding_length"),streams=get("hyper_connection.count"),
    rank=get("hyper_connection.low_rank"),layerCount=get("block_count"),epsilon=get("attention.layer_norm_rms_epsilon"),maxLength=get("context_length");
  if(![h,streams,rank,layerCount,maxLength].every(_r14_4_positive))_r14_4_fail("invalid hyperconnection configuration");
  const mixer=compileNativeTensorHyperconnection({hiddenSize:h,streams,rank,epsilon}),
    head=compileNativeTensorHyperconnection({hiddenSize:h,streams,rank,epsilon,inject:false}),width=h*streams,
    descriptors=new Map(source.tensors.map(t=>[t.name,t]));
  const check=(name,shape)=>{
    const t=descriptors.get(name);
    if(!t||t.bytes===null||!_r14_4_same(t.dimensions,shape))_r14_4_fail("missing or incompatible parameter "+name);
    return t;
  };
  function mixerNames(layer,kind){
    if(kind==="head")return {norm:"output_hc_norm.weight",down:"output_hc_down.weight",up:"output_hc_up.weight"};
    if(!Number.isSafeInteger(layer)||layer<0||layer>=layerCount||!["attn","ffn"].includes(kind))_r14_4_fail("invalid mixer stage");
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
  if(!_r14_4_positive(vocabSize))_r14_4_fail("invalid vocabulary");
  check("token_embd.weight",[h,vocabSize]);
  const classifier=check(descriptors.has("output.weight")?"output.weight":"token_embd.weight",[h,vocabSize]),headGraphs=new Map();
  // Output vocabulary columns are independently computable. Select a
  // bounded tile from the shared cache rather than materializing a second
  // dense classifier. The original column order and dot contract remain.
  function projectLogits(hidden,{backend="auto",tileColumns=8192}={}){
    source.assertUnchanged();
    if(!classifier)_r14_4_fail("missing output classifier");
    if(!(hidden instanceof Float32Array)||!_r14_4_positive(hidden.length/h)||!_r14_4_positive(tileColumns))_r14_4_fail("invalid classifier input");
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
    if(!logits.every(Number.isFinite))_r14_4_fail("nonfinite logits");
    return {data:logits,shape:[m,vocabSize],metrics:{tiles,tileColumns,classifierBytes:classifier.bytes,
      packedMatmulCalls:packedCalls,parameterCopyBytes,materializedPackedInputs:materialized,readBytes:cache.describe().readBytes-before.readBytes}};
  }
  const pleLayers=get("ple.layers")??[];
  if(!Array.isArray(pleLayers)||new Set(pleLayers).size!==pleLayers.length||
    pleLayers.some(l=>!Number.isSafeInteger(l)||l<0||l>=layerCount))_r14_4_fail("invalid PLE layers");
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
      !tokens.every(t=>Number.isSafeInteger(t)&&t>=0&&t<vocabSize))_r14_4_fail("invalid token IDs");
    return tokens;
  }
  function wrapPLE(layer,session){
    const describe=()=>({...session.describe(),layer});
    const api=Object.freeze({
      describe,exportState(){source.assertUnchanged();return {...session.exportState(),layer};},
      fork(options){source.assertUnchanged();return wrapPLE(layer,session.fork(options));},
      restore(other,options){
        source.assertUnchanged();const saved=pleSessions.get(other);if(!saved||saved.layer!==layer)_r14_4_fail("incompatible PLE checkpoint");
        session.restore(saved.session,options);return describe();
      },
      step(residual,tokens,{backend="auto",expectedRevision}={}){
        source.assertUnchanged();tokenIds(tokens);
        const prior=session.describe();
        if(prior.length+tokens.length>maxLength)_r14_4_fail("context length exceeded");
        if(expectedRevision!==undefined&&expectedRevision!==prior.revision)_r14_4_fail("stale revision");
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
    pleSession(layer){source.assertUnchanged();if(!pleSet.has(layer))_r14_4_fail("not a PLE layer");return wrapPLE(layer,createNativeTensorPLESession(ple));},
    equalPLEStates(a,b){
      source.assertUnchanged();const x=pleSessions.get(a),y=pleSessions.get(b);
      if(!x||!y)_r14_4_fail("unknown PLE session");
      return x.layer===y.layer&&equalNativeTensorPLEStates(x.session,y.session);
    },
    describePLESessions(list){
      source.assertUnchanged();if(!Array.isArray(list))_r14_4_fail("expected PLE sessions");
      return describeNativeTensorPLESessions(list.map(h=>{const s=pleSessions.get(h);if(!s)_r14_4_fail("unknown PLE session");return s.session;}));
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
function _r14_4_state(model){const s=_hcOwned.get(model);if(!s)_hcFail("expected compiled mixer");return s;}
function graphs(model,m){
  const cache=_r14_4_state(model).graphs,c=model.config;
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
  const s=_r14_4_state(model),c=model.config,shape=model.parameterShapes,x=rows(residual,c.width),m=x.length/c.width;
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
  _r14_4_state(model);const c=model.config;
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
const _r14_4_f=Math.fround,_r14_4_models=new WeakMap(),_r14_4_sessions=new WeakMap();
const _r14_4__r13g1_fail=m=>{throw new Error("GS PLE: "+m);};
const _r14_4__r13g1_positive=n=>Number.isSafeInteger(n)&&n>0;
const _r14_4_checked=n=>{if(!Number.isSafeInteger(n*4)||n<0)_r14_4__r13g1_fail("shape overflow");return n;};
const _r14_4_size=a=>a.reduce((x,y)=>x*y,1);
const _r14_4_decl=(name,shape)=>"input "+name+":f32("+shape.join(",")+");";
const _r14_4__r13g1_same=(a,b)=>a.length===b.length&&a.every((v,i)=>v===b[i]);
const sigmoid=x=>_r14_4_f(1/_r14_4_f(1+_r14_4_f(Math.exp(-x))));
const silu=x=>_r14_4_f(x/_r14_4_f(1+_r14_4_f(Math.exp(-x))));
function uint64(x){
  if(!(typeof x==="bigint"||typeof x==="number"&&Number.isSafeInteger(x)||typeof x==="string"&&/^\d+$/.test(x)))_r14_4__r13g1_fail("invalid uint64 multiplier");
  const n=BigInt(x);if(n<0n||n>0xffffffffffffffffn)_r14_4__r13g1_fail("invalid uint64 multiplier");return n;
}
export function compileNativeTensorPLE({hiddenSize,streams,ngramSize,headsPerNgram,headWidth,convKernel,epsilon=1e-6,
  eosToken,vocabSize,tableRows,multipliers,headOffsets,headVocabSizes}={}){
  if(![hiddenSize,streams,ngramSize,headsPerNgram,headWidth,convKernel,vocabSize,tableRows].every(_r14_4__r13g1_positive)||
    ngramSize<2||vocabSize>2**32||tableRows>2**32||!Number.isSafeInteger(eosToken)||eosToken<0||eosToken>=vocabSize||
    typeof epsilon!=="number"||!(_r14_4_f(epsilon)>0&&Number.isFinite(_r14_4_f(epsilon))))_r14_4__r13g1_fail("invalid configuration");
  const heads=_r14_4_checked((ngramSize-1)*headsPerNgram),embeddingWidth=_r14_4_checked(heads*headWidth),width=_r14_4_checked(hiddenSize*streams),
    historyRows=_r14_4_checked((convKernel-1)*ngramSize);
  _r14_4_checked(embeddingWidth*width);_r14_4_checked(embeddingWidth*hiddenSize);_r14_4_checked(width*historyRows);_r14_4_checked(width*convKernel);
  if(!Array.isArray(multipliers)||multipliers.length!==ngramSize||!Array.isArray(headOffsets)||!Array.isArray(headVocabSizes)||
    headOffsets.length!==heads||headVocabSizes.length!==heads||
    headOffsets.some((x,i)=>!Number.isSafeInteger(x)||x<0||!_r14_4__r13g1_positive(headVocabSizes[i])||x>tableRows-headVocabSizes[i]))_r14_4__r13g1_fail("invalid hash geometry");
  const mult=multipliers.map(uint64),config=Object.freeze({hiddenSize,streams,ngramSize,headsPerNgram,headWidth,convKernel,epsilon:_r14_4_f(epsilon),
    eosToken,vocabSize,tableRows,heads,embeddingWidth,width,historyRows,multipliers:Object.freeze(mult.map(String)),
    headOffsets:Object.freeze([...headOffsets]),headVocabSizes:Object.freeze([...headVocabSizes])});
  const parameterShapes=Object.freeze(Object.fromEntries(Object.entries({key:[embeddingWidth,width],value:[embeddingWidth,hiddenSize],
    normKey:[width],normQuery:[width],normConv:[width],conv:[convKernel,width]}).map(([n,s])=>[n,Object.freeze(s)])));
  const schema="gs-code/native-tensor-ple-v1",numericPolicy="uint64-xor-ngram-ordered-f32-gated-dilated-v1";
  const model=Object.freeze({schema,config,parameterShapes,numericPolicy,semanticHash:hashObject({schema,config,numericPolicy}),
    stateBytes:historyRows*width*4+(ngramSize-1)*4});
  _r14_4_models.set(model,{mult,graphs:new Map(),convModels:new Map(),ones:createNativeTensorParameter([hiddenSize],new Float32Array(hiddenSize).fill(1))});
  return model;
}
function _r14_4_modelState(model){const s=_r14_4_models.get(model);if(!s)_r14_4__r13g1_fail("expected compiled PLE");return s;}
function validTokens(tokens,c){
  if(!(Array.isArray(tokens)||tokens instanceof Uint32Array)||!tokens.length||
    !tokens.every(t=>Number.isSafeInteger(t)&&t>=0&&t<c.vocabSize))_r14_4__r13g1_fail("invalid token IDs");
  return tokens;
}
export function hashNativeTensorPLE(model,tokens,prior=[]){
  const {mult}=_r14_4_modelState(model),c=model.config;
  validTokens(tokens,c);
  if(!(Array.isArray(prior)||prior instanceof Uint32Array)||prior.length>=c.ngramSize||
    !prior.every(t=>Number.isSafeInteger(t)&&t>=0&&t<c.vocabSize))_r14_4__r13g1_fail("invalid token history");
  _r14_4_checked(tokens.length*c.heads);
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
  const s=_r14_4_modelState(model),c=model.config,cache=s.graphs;
  if(cache.has(m)){const pair=cache.get(m);cache.delete(m);cache.set(m,pair);return pair;}
  const dims=[m,c.width],normal=_r14_4_decl("ones",[c.hiddenSize])+_r14_4_decl("eps",[]),
    pre=compileNativeTensor(_r14_4_decl("x",dims)+_r14_4_decl("emb",[m,c.embeddingWidth])+normal+
      _r14_4_decl("key",model.parameterShapes.key)+_r14_4_decl("value",model.parameterShapes.value)+_r14_4_decl("nk",[c.width])+_r14_4_decl("nq",[c.width])+
      "output keyNorm=mul(rmsnorm_heads(matmul(emb,key),ones,eps),nk);output queryNorm=mul(rmsnorm_heads(x,ones,eps),nq);output valueOut=matmul(emb,value);"),
    conv=compileNativeTensor(_r14_4_decl("gated",dims)+normal+_r14_4_decl("norm",[c.width])+"output convInput=mul(rmsnorm_heads(gated,ones,eps),norm);");
  const pair={pre,conv};cache.set(m,pair);if(cache.size>4)cache.delete(cache.keys().next().value);return pair;
}
function _r14_4_bind(model,bindings,embeddingIdentity){
  if(typeof embeddingIdentity!=="string"||!embeddingIdentity||
    !bindings||Object.keys(bindings).length!==Object.keys(model.parameterShapes).length||
    Object.keys(model.parameterShapes).some(n=>!Object.hasOwn(bindings,n)))_r14_4__r13g1_fail("invalid parameter bindings");
  const p={},ids={};
  for(const [name,shape] of Object.entries(model.parameterShapes)){
    let v=bindings[name],packed=resolveNativeTensorWeight(v);
    if(packed&&shape.length===1){
      if(!_r14_4__r13g1_same(packed.shape,[shape[0],1]))_r14_4__r13g1_fail("invalid "+name+" shape");v=decodeNativeTensorWeights(packed);
    }
    p[name]=createNativeTensorParameter(shape,v);ids[name]=packed?.identity??p[name].identity;
  }
  return {p,identity:hashObject({model:model.semanticHash,embeddingIdentity,parameters:ids}),convIdentity:ids.conv};
}
function convModel(model,bindings,identity){
  const s=_r14_4_modelState(model),c=model.config,cache=s.convModels;
  if(cache.has(identity)){const found=cache.get(identity).deref();if(found)return found;cache.delete(identity);}
  let v=bindings.conv,packed=resolveNativeTensorWeight(v);
  if(packed)v=decodeNativeTensorWeights(packed);
  if(!(Array.isArray(v)||v instanceof Float32Array)||v.length!==_r14_4_size(model.parameterShapes.conv))_r14_4__r13g1_fail("invalid convolution weights");
  const compiled=compileNativeTensorCausalConv({channels:c.width,taps:c.convKernel,dilation:c.ngramSize,weights:v});
  cache.set(identity,new WeakRef(compiled));if(cache.size>8)cache.delete(cache.keys().next().value);return compiled;
}
function _r14_4_makeSession(model,current,length=0){
  const s={model,current,length,revision:0},c=model.config;
  const check=expected=>{if(expected!==undefined&&expected!==s.revision)_r14_4__r13g1_fail("stale revision");};
  const api=Object.freeze({
    describe:()=>({schema:model.schema,semanticHash:model.semanticHash,length:s.length,revision:s.revision,parameterIdentity:s.current.identity,
      stateBytes:model.stateBytes,tokenHistory:s.current.tail.length,convolutionHistoryRows:c.historyRows}),
    fork({expectedRevision}={}){check(expectedRevision);return _r14_4_makeSession(model,s.current,s.length);},
    restore(other,{expectedRevision}={}){
      check(expectedRevision);const saved=_r14_4_sessions.get(other);if(!saved||saved.model!==model)_r14_4__r13g1_fail("incompatible checkpoint");
      if(s.current.identity!==null&&saved.current.identity!==null&&s.current.identity!==saved.current.identity)_r14_4__r13g1_fail("checkpoint parameter mismatch");
      s.current=saved.current;s.length=saved.length;s.revision++;return api.describe();
    },
    exportState(){return {...api.describe(),tail:s.current.tail.slice(),history:s.current.conv?s.current.conv.exportState().history:new Float32Array(c.historyRows*c.width)};},
    step(residual,tokens,bindings,{loadRow,embeddingIdentity,backend="auto",expectedRevision}={}){
      check(expectedRevision);validTokens(tokens,c);const m=tokens.length;
      if(!(residual instanceof Float32Array||Array.isArray(residual))||residual.length!==m*c.width||
        typeof loadRow!=="function"||!Number.isSafeInteger(s.length+m))_r14_4__r13g1_fail("invalid hidden rows");
      const x=residual instanceof Float32Array?residual:Float32Array.from(residual);
      if(!x.every(Number.isFinite))_r14_4__r13g1_fail("nonfinite residual");
      const {p,identity,convIdentity}=_r14_4_bind(model,bindings,embeddingIdentity);
      if(s.current.identity!==null&&s.current.identity!==identity)_r14_4__r13g1_fail("state belongs to different parameters");
      const hash=hashNativeTensorPLE(model,tokens,s.current.tail),emb=new Float32Array(m*c.embeddingWidth),loaded=new Map();
      for(let i=0;i<hash.ids.length;i++){
        const id=hash.ids[i];let row=loaded.get(id);
        if(!row){row=loadRow(id);if(!(row instanceof Float32Array)||row.length!==c.headWidth||!row.every(Number.isFinite))_r14_4__r13g1_fail("invalid embedding row");loaded.set(id,row);}
        emb.set(row,i*c.headWidth);
      }
      const g=_r13g1_graphs(model,m),ones=_r14_4_modelState(model).ones,eps=[c.epsilon],
        pre=prepareNativeTensorExecution(g.pre,{ones,eps,key:p.key,value:p.value,nk:p.normKey,nq:p.normQuery},{backend}).run({x,emb}),
        k=pre.outputs.keyNorm.data,q=pre.outputs.queryNorm.data,v=pre.outputs.valueOut.data,gated=new Float32Array(x.length),gates=new Float32Array(m*c.streams),
        scale=_r14_4_f(1/_r14_4_f(Math.sqrt(c.hiddenSize)));
      for(let i=0;i<m;i++)for(let h=0;h<c.streams;h++){
        const start=i*c.width+h*c.hiddenSize;let dot=0;
        for(let j=0;j<c.hiddenSize;j++)dot=_r14_4_f(dot+_r14_4_f(k[start+j]*q[start+j]));
        const score=_r14_4_f(dot*scale),gate=sigmoid(_r14_4_f(Math.sign(score)*_r14_4_f(Math.sqrt(Math.max(_r14_4_f(Math.abs(score)),_r14_4_f(1e-6))))));
        gates[i*c.streams+h]=gate;
        for(let j=0;j<c.hiddenSize;j++)gated[start+j]=_r14_4_f(v[i*c.hiddenSize+j]*gate);
      }
      const norm=prepareNativeTensorExecution(g.conv,{ones,eps,norm:p.normConv},{backend}).run({gated}),
        staged=s.current.conv?s.current.conv.fork():createNativeTensorCausalConvSession(convModel(model,bindings,convIdentity)),
        conv=staged.step(norm.outputs.convInput.data),data=new Float32Array(x.length);
      for(let i=0;i<data.length;i++)data[i]=_r14_4_f(x[i]+_r14_4_f(gated[i]+silu(conv.data[i])));
      if(!data.every(Number.isFinite)||!gates.every(Number.isFinite))_r14_4__r13g1_fail("nonfinite PLE output");
      s.current={conv:staged,tail:hash.tail,identity};s.length+=m;s.revision++;
      return {schema:"gs-code/native-tensor-ple-step-v1",semanticHash:model.semanticHash,shape:[m,c.width],length:s.length,revision:s.revision,data,
        rows:hash.ids,gates,metrics:{tokens:m,embeddingLookups:hash.ids.length,distinctEmbeddingRows:loaded.size,embeddingOutputBytes:emb.byteLength,
          tableRows:c.tableRows,stateBytes:model.stateBytes,convolution:conv.metrics,
          packedMatmulCalls:pre.metrics.packedWeights?.matmulCalls??0,materializedPackedInputs:pre.metrics.packedWeights?.materializedInputs??0,
          parameterCopyBytes:(pre.metrics.residentParameters?.parameterCopyBytes??0)+(norm.metrics.residentParameters?.parameterCopyBytes??0)}};
    }
  });_r14_4_sessions.set(api,s);return api;
}
export function createNativeTensorPLESession(model){_r14_4_modelState(model);return _r14_4_makeSession(model,{conv:null,tail:new Uint32Array(0),identity:null});}
export function equalNativeTensorPLEStates(a,b){
  const x=_r14_4_sessions.get(a),y=_r14_4_sessions.get(b);
  if(!x||!y)_r14_4__r13g1_fail("unknown PLE session");
  if(x===y)return true;
  if(x.model!==y.model||x.length!==y.length||x.current.identity!==y.current.identity)return false;
  const p=x.current,q=y.current;
  return p===q||p.tail.length===q.tail.length&&equalNativeTensorBits(p.tail,q.tail)&&
    (p.conv===q.conv||Boolean(p.conv&&q.conv&&equalNativeTensorCausalConvStates(p.conv,q.conv)));
}
export function describeNativeTensorPLESessions(handles){
  if(!Array.isArray(handles))_r14_4__r13g1_fail("expected sessions");
  const all=handles.map(h=>{const s=_r14_4_sessions.get(h);if(!s)_r14_4__r13g1_fail("unknown session");return s;});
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
function _r14_4_finiteArray(x,n,name,{own=false}={}){
  if(!(Array.isArray(x)||x instanceof Float32Array)||x.length!==n)_ccFail("invalid "+name);
  const borrow=x instanceof Float32Array&&!own&&!(x.buffer instanceof SharedArrayBuffer);
  const out=borrow?x:Float32Array.from(x,v=>typeof v==="number"?v:NaN);
  if(!out.every(Number.isFinite))_ccFail("nonfinite "+name);return {out,copyBytes:borrow?0:out.byteLength};
}
export function compileNativeTensorCausalConv({channels,taps,dilation=1,weights}={}){
  if(![channels,taps,dilation].every(_ccPos))_ccFail("invalid dimensions");
  const historyRows=(taps-1)*dilation,weightCount=taps*channels,historyCount=historyRows*channels;
  if(!Number.isSafeInteger(weightCount*4)||!Number.isSafeInteger(historyCount*4))_ccFail("shape overflow");
  const w=_r14_4_finiteArray(weights,weightCount,"weights",{own:true}).out;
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
      const {out:x,copyBytes:inputCopyBytes}=_r14_4_finiteArray(input,m*channels,"input"),out=new Float32Array(x.length),w=parameters.weights,prior=s.current;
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

// --- Merged from src/native-tensor-recurrent.mjs (GS-CODE-RETIRE-ROOT-MJS-MASS-CLUSTER-R14) ---
// Ordered gated delta recurrence over key-major, value-contiguous state.
// Nonlinear coefficients are rounded by the common host numerical policy;
// native kernels only change physical placement of independent value lanes.
const _r14_5_schema="gs-code/native-tensor-recurrent-v1",_r14_5_models=new WeakMap(),_r14_5_sessions=new WeakMap(),_r14_5_f=Math.fround;
const _r14_5_fail=m=>{throw new Error("GS recurrent: "+m);};
const _r14_5_positive=n=>Number.isSafeInteger(n)&&n>0;
const _r14_5_size=shape=>shape.reduce((n,v)=>n*v,1);
const _r14_5_decl=(name,shape)=>"input "+name+":f32("+shape.join(",")+");";
const _r14_5_same=(a,b)=>a.length===b.length&&a.every((v,i)=>v===b[i]);
const _r14_5_sigmoid=x=>_r14_5_f(1/_r14_5_f(1+_r14_5_f(Math.exp(-x))));
const _r14_5_silu=x=>_r14_5_f(x/_r14_5_f(1+_r14_5_f(Math.exp(-x))));
const softplus=x=>x>20?x:_r14_5_f(Math.log(_r14_5_f(1+_r14_5_f(Math.exp(x)))));
function _r14_5_configuration({hiddenSize,keyHeads,valueHeads,headWidth,convKernel=4,epsilon=1e-6,variant="gdn-contiguous-v1"}={}){
  if(![hiddenSize,keyHeads,valueHeads,headWidth,convKernel].every(_r14_5_positive)||valueHeads%keyHeads||!['gdn-contiguous-v1','ik-grouped-v1'].includes(variant)||
    !(typeof epsilon==="number"&&_r14_5_f(epsilon)>0&&Number.isFinite(_r14_5_f(epsilon))))_r14_5_fail("invalid recurrent dimensions");
  const keySize=keyHeads*headWidth,valueSize=valueHeads*headWidth,convWidth=2*keySize+valueSize,
    stateSize=valueHeads*headWidth*headWidth,historySize=(convKernel-1)*convWidth,projectionSize=convWidth+valueSize;
  if(![keySize,valueSize,convWidth,stateSize,historySize,projectionSize,hiddenSize*projectionSize,hiddenSize*2*valueHeads,convKernel*convWidth,
    hiddenSize*valueSize,stateSize+historySize].every(n=>Number.isSafeInteger(n*4)))_r14_5_fail("recurrent dimensions overflow");
  return Object.freeze({hiddenSize,keyHeads,valueHeads,headWidth,convKernel,variant,epsilon:_r14_5_f(epsilon),keySize,valueSize,convWidth,stateSize,historySize,projectionSize});
}
export function nativeTensorRecurrentParameterShapes(config){
  const c=_r14_5_configuration(config),h=c.hiddenSize;
  return Object.freeze(Object.fromEntries(Object.entries({qkvz:[h,c.projectionSize],betaAlpha:[h,2*c.valueHeads],
    conv:[c.convKernel,c.convWidth],dt:[c.valueHeads],a:[c.valueHeads],norm:[c.headWidth],out:[c.valueSize,h]}).map(([n,s])=>[n,Object.freeze(s)])));
}
export function compileNativeTensorRecurrent(config){
  const c=_r14_5_configuration(config),parameterShapes=nativeTensorRecurrentParameterShapes(c),
    numericPolicy=c.variant==="gdn-contiguous-v1"?"ordered-f32-contiguous-qkvz-modulo-head-gdn-sigmoid-v1":"ordered-f32-grouped-qkvz-l2-delta-clamped-sigmoid-v1",
    semanticHash=hashObject({_r14_5_schema,config:c,numericPolicy});
  const model=Object.freeze({_r14_5_schema,semanticHash,config:c,parameterShapes,numericPolicy,
    stateBytes:(c.stateSize+c.historySize)*4});
  _r14_5_models.set(model,{graphs:new Map(),zero:{matrix:new Float32Array(c.stateSize),history:new Float32Array(c.historySize)}});return model;
}
function _r14_5_modelState(model){const s=_r14_5_models.get(model);if(!s)_r14_5_fail("expected compiled recurrent graph");return s;}
function _r14_5_finiteArray(value,n,name){
  if(!(value instanceof Float32Array||Array.isArray(value))||value.length!==n)_r14_5_fail("invalid "+name+" length");
  const out=value instanceof Float32Array?value:Float32Array.from(value,decodeTensorNumber);
  if(!out.every(Number.isFinite))_r14_5_fail("nonfinite "+name);
  return out;
}
function graphPair(model,rows){
  const cache=_r14_5_modelState(model).graphs,c=model.config,h=c.hiddenSize;
  if(cache.has(rows)){const pair=cache.get(rows);cache.delete(rows);cache.set(rows,pair);return pair;}
  const pre=compileNativeTensor(_r14_5_decl("x",[rows,h])+_r14_5_decl("qkvz",[h,c.projectionSize])+_r14_5_decl("ba",[h,c.valueHeads*2])+
    "output mixed=matmul(x,qkvz);output betaAlpha=matmul(x,ba);");
  const post=compileNativeTensor(_r14_5_decl("y",[rows,c.valueSize])+_r14_5_decl("z",[rows,c.valueSize])+_r14_5_decl("norm",[c.headWidth])+_r14_5_decl("eps",[])+_r14_5_decl("out",[c.valueSize,h])+
    "output result=matmul(mul(rmsnorm_heads(y,norm,eps),sigmoid(z)),out);");
  const result={pre,post};cache.set(rows,result);if(cache.size>4)cache.delete(cache.keys().next().value);return result;
}
function parameters(model,bindings){
  const shapes=model.parameterShapes;
  if(!bindings||Object.keys(bindings).length!==Object.keys(shapes).length||Object.keys(shapes).some(n=>!Object.hasOwn(bindings,n)))_r14_5_fail("invalid recurrent parameter bindings");
  const p={},small={},ids={};
  for(const [name,shape] of Object.entries(shapes)){
    const v=bindings[name],packed=resolveNativeTensorWeight(v);
    if(["conv","dt","a"].includes(name)){
      if(packed){
        const physical=shape.length===1?[shape[0],1]:shape;
        if(!_r14_5_same(packed.shape,physical))_r14_5_fail("invalid "+name+" shape");
        small[name]=_r14_5_finiteArray(decodeNativeTensorWeights(packed),_r14_5_size(shape),name);
        ids[name]=packed.identity;
      }else{
        small[name]=_r14_5_finiteArray(v,_r14_5_size(shape),name);
        ids[name]=createNativeTensorParameter(shape,small[name]).identity;
      }
    }else if(packed&&shape.length===1){
      if(!_r14_5_same(packed.shape,[shape[0],1]))_r14_5_fail("invalid "+name+" shape");
      p[name]=createNativeTensorParameter(shape,decodeNativeTensorWeights(packed));ids[name]=packed.identity;
    }else{
      p[name]=createNativeTensorParameter(shape,v);ids[name]=p[name].identity;
    }
  }
  return {p,small,identity:hashObject({model:model.semanticHash,parameters:ids})};
}
// Reference form retains the scalar arithmetic order of the pinned
// Qwen4 delta implementation, including its second normalization and clamp.
// Coefficients are passed to the physical kernel; no reassociation or FMA.
export function orderedNativeDeltaHead(q,k,v,prior,next,out,coeff){
  const d=q.length,[beta,decay,qInv,kInv,scale,score]=coeff;
  const vk=new Float32Array(d),vq=new Float32Array(d);
  for(let col=0;col<d;col++)for(let row=0;row<d;row++){
    const s=prior[col*d+row];
    vk[row]=_r14_5_f(vk[row]+_r14_5_f(s*k[col]));vq[row]=_r14_5_f(vq[row]+_r14_5_f(s*q[col]));
  }
  for(let row=0;row<d;row++){
    vk[row]=_r14_5_f(_r14_5_f(v[row]*beta)-_r14_5_f(_r14_5_f(_r14_5_f(vk[row]*beta)*decay)*kInv));
    out[row]=_r14_5_f(_r14_5_f(_r14_5_f(_r14_5_f(vq[row]*decay)*qInv)*scale)+_r14_5_f(vk[row]*score));
  }
  for(let col=0;col<d;col++){
    const kc=_r14_5_f(k[col]*kInv);
    for(let row=0;row<d;row++)next[col*d+row]=Math.max(-1e6,Math.min(1e6,_r14_5_f(_r14_5_f(decay*prior[col*d+row])+_r14_5_f(vk[row]*kc))));
  }
}
// Canonical gated delta: decay, retrieve, correct, then read updated
// state. State is key-major so vector lanes are independent value elements.
export function orderedNativeGDNHead(q,k,v,prior,next,out,coeff){
  const d=q.length,beta=coeff[0],decay=coeff[1],scale=coeff[4],delta=new Float32Array(d);
  for(let col=0;col<d;col++)for(let row=0;row<d;row++){
    const i=col*d+row,s=_r14_5_f(prior[i]*decay);
    next[i]=s;delta[row]=_r14_5_f(delta[row]+_r14_5_f(s*k[col]));
  }
  for(let row=0;row<d;row++)delta[row]=_r14_5_f(_r14_5_f(v[row]-delta[row])*beta);
  out.fill(0);
  for(let col=0;col<d;col++)for(let row=0;row<d;row++){
    const i=col*d+row,s=_r14_5_f(next[i]+_r14_5_f(k[col]*delta[row]));next[i]=s;
    out[row]=_r14_5_f(out[row]+_r14_5_f(s*q[col]));
  }
  for(let row=0;row<d;row++)out[row]=_r14_5_f(out[row]*scale);
}
function gdnL2(row,eps){
  let sum=0;for(const x of row)sum=_r14_5_f(sum+_r14_5_f(x*x));
  const n=row.length,den=_r14_5_f(Math.sqrt(_r14_5_f(_r14_5_f(sum/n)+_r14_5_f(eps/n)))),scale=_r14_5_f(1/_r14_5_f(Math.sqrt(n)));
  for(let i=0;i<n;i++)row[i]=_r14_5_f(_r14_5_f(row[i]/den)*scale);
}
function l2(row,eps){
  let sum=0;
  // GGML's scalar L2 norm accumulates rounded products in a wider sum.
  for(const x of row)sum+=_r14_5_f(x*x);
  const inv=_r14_5_f(1/Math.max(_r14_5_f(Math.sqrt(_r14_5_f(sum))),eps));
  for(let i=0;i<row.length;i++)row[i]=_r14_5_f(row[i]*inv);
}
function secondNorm(row){
  let sum=0;for(const x of row)sum=_r14_5_f(sum+_r14_5_f(x*x));
  return _r14_5_f(1/_r14_5_f(Math.sqrt(_r14_5_f(sum+_r14_5_f(1e-12)))));
}
// The causal transition consumes only the projected rows of one sequence.
// Stateless input/output projections are scheduled separately across all
// independent sequences, preserving the same per-head reduction order.
function _r14_5_transition(model,m,mixed,ba,prior,small,result,z,backend){
  const c=model.config,d=c.headWidth,H=c.valueHeads,G=c.keyHeads,ratio=H/G;
  const history=prior.history.slice(),matrix=new Float32Array(c.stateSize),raw=new Float32Array(c.convWidth),
    activated=new Float32Array(c.convWidth),coeff=new Float32Array(6),
    hardware=createTensorBackend(isTensorLinearBackend(backend)?"js":backend);
  const scale=_r14_5_f(1/_r14_5_f(Math.sqrt(d))),hist=c.convKernel-1,groupWidth=2*d+2*ratio*d,canonical=c.variant==="gdn-contiguous-v1";
  let state=prior.matrix;
  for(let i=0;i<m;i++){
    // Official GGUF merges contiguous projections [Q|K|V|Z], not
    // per-key-group interleaving. Preserve the old IK layout only as an
    // explicit distinct semantic variant.
    if(canonical){
      const base=i*c.projectionSize;raw.set(mixed.subarray(base,base+c.convWidth));
      z.set(mixed.subarray(base+c.convWidth,base+c.projectionSize),i*c.valueSize);
    }else for(let g=0;g<G;g++){
      const base=i*c.projectionSize+g*groupWidth,vd=ratio*d;
      raw.set(mixed.subarray(base,base+d),g*d);
      raw.set(mixed.subarray(base+d,base+2*d),c.keySize+g*d);
      raw.set(mixed.subarray(base+2*d,base+2*d+vd),2*c.keySize+g*vd);
      z.set(mixed.subarray(base+2*d+vd,base+2*d+2*vd),i*c.valueSize+g*vd);
    }
    for(let ch=0;ch<c.convWidth;ch++){
      let sum=0;
      for(let tap=0;tap<hist;tap++)sum=_r14_5_f(sum+_r14_5_f(history[tap*c.convWidth+ch]*small.conv[tap*c.convWidth+ch]));
      activated[ch]=_r14_5_silu(_r14_5_f(sum+_r14_5_f(raw[ch]*small.conv[hist*c.convWidth+ch])));
    }
    if(hist){history.copyWithin(0,c.convWidth);history.set(raw,(hist-1)*c.convWidth);}
    // Q/K normalization and their score belong to the key group, not
    // each value head. Compute them once for all dependent head updates.
    for(let g=0;g<G;g++){
      const q=activated.subarray(g*d,(g+1)*d),k=activated.subarray(c.keySize+g*d,c.keySize+(g+1)*d);
      const normalize=canonical?gdnL2:l2;normalize(q,c.epsilon);normalize(k,c.epsilon);
      const qInv=canonical?1:secondNorm(q),kInv=canonical?1:secondNorm(k),b=i*2*H+g*2*ratio;
      let score=0;
      if(!canonical)for(let j=0;j<d;j++)score=_r14_5_f(score+_r14_5_f(_r14_5_f(k[j]*kInv)*_r14_5_f(_r14_5_f(q[j]*qInv)*scale)));
      coeff[2]=qInv;coeff[3]=kInv;coeff[4]=scale;coeff[5]=score;
      for(let r=0;r<ratio;r++){
        const head=canonical?g+r*G:g*ratio+r,v=activated.subarray(2*c.keySize+head*d,2*c.keySize+(head+1)*d),
          beta=_r14_5_sigmoid(ba[canonical?i*2*H+head:b+r]),
          alpha=_r14_5_f(ba[canonical?i*2*H+H+head:b+ratio+r]+small.dt[head]),
          gate=_r14_5_f((canonical?(alpha>20?alpha:_r14_5_f(Math.log1p(_r14_5_f(Math.exp(alpha))))):softplus(alpha))*small.a[head]),
          decay=_r14_5_f(Math.exp(canonical?gate:Math.min(gate,50)));
        coeff[0]=beta;coeff[1]=decay;
        const start=head*d*d,old=state.subarray(start,start+d*d),next=matrix.subarray(start,start+d*d),
          out=result.subarray(i*c.valueSize+head*d,i*c.valueSize+(head+1)*d);
        if(!hardware.deltaHead?.(q,k,v,old,next,out,coeff,canonical?1:0))
          (canonical?orderedNativeGDNHead:orderedNativeDeltaHead)(q,k,v,old,next,out,coeff);
      }
    }
    state=matrix;
  }
  if(!matrix.every(Number.isFinite)||!result.every(Number.isFinite)||!history.every(Number.isFinite))_r14_5_fail("nonfinite recurrent state");
  return {matrix,history,metrics:{tokens:m,stateBytes:model.stateBytes,
    stateMatrixBytes:matrix.byteLength,historyBytes:history.byteLength,stateMatrixCopyBytes:0,historyCopyBytes:history.byteLength,
    stateScalarProducts:m*H*d*d*2,rankOneUpdates:m*H*d*d,convolutionProducts:m*c.convWidth*c.convKernel,
    evaluatedHeadSteps:m*H,normalizedKeyGroups:m*G,reusedGroupCoefficients:m*(H-G),hardware:hardware.report()}};
}
export function stepNativeTensorRecurrentBatch(requests,bindings,{backend="auto"}={}){
  if(!Array.isArray(requests)||!requests.length)_r14_5_fail("invalid recurrent batch");
  const model=_r14_5_sessions.get(requests[0]?.session)?.model;
  _r14_5_modelState(model);
  const c=model.config,h=c.hiddenSize,H=c.valueHeads,seen=new Set();
  let rows=0;
  const entries=[];
  for(const request of requests){
    const session=request?.session,s=_r14_5_sessions.get(session),m=request?.hidden?.length/h;
    if(!s||s.model!==model||seen.has(session))_r14_5_fail("incompatible or duplicate recurrent session");
    if(request.expectedRevision!==undefined&&request.expectedRevision!==s.revision)_r14_5_fail("stale revision");
    const parent=request.parent??null,prior=s.current,revision=s.revision;
    if(parent!==null&&(!Number.isSafeInteger(parent)||parent<0||parent>=entries.length))_r14_5_fail("invalid recurrent parent");
    const ancestor=parent===null?null:entries[parent],root=ancestor?.root??{prior,length:s.length};
    if(root.length!==s.length||root.prior.matrix!==prior.matrix||root.prior.history!==prior.history||
      root.prior.parameterIdentity!==prior.parameterIdentity)_r14_5_fail("incompatible recurrent parent state");
    const length=ancestor?ancestor.length+ancestor.m:s.length;
    if(!_r14_5_positive(m)||!Number.isSafeInteger(length+m)||!Number.isSafeInteger((rows+m)*c.projectionSize*4))_r14_5_fail("invalid recurrent length");
    seen.add(session);
    const start=rows;rows+=m;
    const x=_r14_5_finiteArray(request.hidden,m*h,"hidden");
    entries.push({s,m,start,prior,revision,length,x,parent,root});
  }
  const {p,small,identity}=parameters(model,bindings);
  for(const e of entries)if(e.prior.parameterIdentity!==null&&e.prior.parameterIdentity!==identity)_r14_5_fail("state belongs to different parameters");
  const x=joinNativeTensorRows(entries.map(e=>e.x));
  const {pre,post}=graphPair(model,rows),
    projection=prepareNativeTensorExecution(pre,{qkvz:p.qkvz,ba:p.betaAlpha},{backend}).run({x}),
    mixed=projection.outputs.mixed.data,ba=projection.outputs.betaAlpha.data;
  if(!mixed.every(Number.isFinite)||!ba.every(Number.isFinite))_r14_5_fail("nonfinite recurrent projection");
  const y=new Float32Array(rows*c.valueSize),z=new Float32Array(y.length),transitions=[];
  // All projections remain one batch. Only causal transitions follow
  // the parent topology, using the already evaluated parent's state.
  for(const e of entries){
    const end=e.start+e.m,prior=e.parent===null?e.prior:transitions[e.parent];
    transitions.push(_r14_5_transition(model,e.m,mixed.subarray(e.start*c.projectionSize,end*c.projectionSize),ba.subarray(e.start*2*H,end*2*H),
      prior,small,y.subarray(e.start*c.valueSize,end*c.valueSize),z.subarray(e.start*c.valueSize,end*c.valueSize),backend));
  }
  const final=prepareNativeTensorExecution(post,{norm:p.norm,eps:[c.epsilon],out:p.out},{backend}).run({y,z}),
    data=final.outputs.result.data;
  if(!data.every(Number.isFinite))_r14_5_fail("nonfinite recurrent output");
  const common={requests:entries.length,tokens:rows,joinedInputBytes:x.buffer===entries[0].x.buffer?0:x.byteLength,
    parameterCopyBytes:(projection.metrics.residentParameters?.parameterCopyBytes??0)+(final.metrics.residentParameters?.parameterCopyBytes??0),
    materializedPackedInputs:(projection.metrics.packedWeights?.materializedInputs??0)+(final.metrics.packedWeights?.materializedInputs??0),
    projection:projection.metrics,outputProjection:final.metrics};
  const results=entries.map((e,i)=>({schema:"gs-code/native-tensor-recurrent-step-v1",semanticHash:model.semanticHash,
    shape:[e.m,h],data:data.subarray(e.start*h,(e.start+e.m)*h),length:e.length+e.m,revision:e.revision+1,
    metrics:{...transitions[i].metrics,...(entries.length===1?common:{sharedProjections:true})}}));
  // Construct all results before publishing any checkpoint.
  for(const e of entries)if(e.s.revision!==e.revision)_r14_5_fail("stale revision");
  for(let i=0;i<entries.length;i++){
    const e=entries[i],next=transitions[i];
    e.s.current={matrix:next.matrix,history:next.history,parameterIdentity:identity};e.s.length=e.length+e.m;e.s.revision++;
  }
  return {data,results,metrics:common};
}
function _r14_5_makeSession(model,current,length=0){
  const s={model,current,length,revision:0};
  const check=expected=>{if(expected!==undefined&&expected!==s.revision)_r14_5_fail("stale revision");};
  const api=Object.freeze({
    describe:()=>({_r14_5_schema,semanticHash:model.semanticHash,parameterIdentity:s.current.parameterIdentity,length:s.length,revision:s.revision,
      stateBytes:model.stateBytes,historyBytes:s.current.history.byteLength,matrixBytes:s.current.matrix.byteLength}),
    fork({expectedRevision}={}){check(expectedRevision);return _r14_5_makeSession(model,s.current,s.length);},
    reset({expectedRevision}={}){check(expectedRevision);s.current={...modelState(model).zero,parameterIdentity:null};s.length=0;s.revision++;return api.describe();},
    restore(checkpoint,{expectedRevision}={}){
      check(expectedRevision);const saved=_r14_5_sessions.get(checkpoint);
      if(!saved||saved.model!==model)_r14_5_fail("incompatible recurrent checkpoint");
      if(s.current.parameterIdentity!==null&&saved.current.parameterIdentity!==null&&s.current.parameterIdentity!==saved.current.parameterIdentity)_r14_5_fail("checkpoint parameter mismatch");
      s.current=saved.current;s.length=saved.length;s.revision++;return api.describe();
    },
    exportState(){return {matrix:s.current.matrix.slice(),history:s.current.history.slice(),...api.describe()};},
    step(hidden,bindings,{expectedRevision,backend="auto"}={}){
      return stepNativeTensorRecurrentBatch([{session:api,hidden,expectedRevision}],bindings,{backend}).results[0];
    }
  });
  _r14_5_sessions.set(api,s);return api;
}
export function createNativeTensorRecurrentSession(model){
  const zero=_r14_5_modelState(model).zero;
  return _r14_5_makeSession(model,{...zero,parameterIdentity:null});
}
export function equalNativeTensorRecurrentStates(a,b){
  const x=_r14_5_sessions.get(a),y=_r14_5_sessions.get(b);
  if(!x||!y)_r14_5_fail("unknown recurrent session");
  return x===y||x.model===y.model&&x.length===y.length&&x.current.parameterIdentity===y.current.parameterIdentity&&
    equalNativeTensorBits(x.current.matrix,y.current.matrix)&&equalNativeTensorBits(x.current.history,y.current.history);
}
export function describeNativeTensorRecurrentSessions(handles){
  const buffers=new Set();let logicalStateBytes=0;
  for(const h of handles){
    const s=_r14_5_sessions.get(h);if(!s)_r14_5_fail("unknown recurrent session");
    logicalStateBytes+=s.model.stateBytes;buffers.add(s.current.matrix);buffers.add(s.current.history);
  }
  const stateBytes=[...buffers].reduce((sum,b)=>sum+b.byteLength,0);
  return {sessions:handles.length,logicalStateBytes,stateBytes,sharedStateSavingsBytes:logicalStateBytes-stateBytes};
}
export function serializeNativeTensorRecurrentStep(result){return {...result,data:Array.from(result.data,encodeTensorNumber)};}

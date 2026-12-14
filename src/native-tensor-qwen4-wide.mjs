// Architecture bindings for Qwen4's wide residual and PLE. All compact
// parameters and demanded embedding columns use the caller's GGUF cache.
import {compileNativeTensorHyperconnection,runNativeTensorHyperconnection,combineNativeTensorHyperconnection} from "./native-tensor-hyperconnection.mjs";
import {compileNativeTensorPLE,createNativeTensorPLESession,describeNativeTensorPLESessions,equalNativeTensorPLEStates} from "./native-tensor-ple.mjs";
import {readNativeTensorGGMLColumn} from "./native-tensor-packed.mjs";
import {hashObject} from "./snapshot.mjs";
import {compileNativeTensor,prepareNativeTensorExecution} from "./native-tensor.mjs";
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

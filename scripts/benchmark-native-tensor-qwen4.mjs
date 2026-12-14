// Reproducible full-model and selected-attention qualification without weight conversion.
import assert from "node:assert/strict";
import {performance} from "node:perf_hooks";
import {greedyNativeLanguageToken} from "../src/native-language-model.mjs";
import {openNativeGGUFQwen4} from "../src/native-tensor-qwen4.mjs";
import {openNativeGGUF,createNativeGGUFMatrixCache} from "../src/native-tensor-gguf.mjs";
import {compileNativeTensorQSA,createNativeTensorQSASession} from "../src/native-tensor-qsa.mjs";
const [path,backend="auto",...flags]=process.argv.slice(2);
const capacityFlag=flags.find(f=>f.startsWith("--capacity-bytes=")),capacityBytes=capacityFlag?Number(capacityFlag.slice(17)):256*1024*1024;
if(!path||!Number.isSafeInteger(capacityBytes)||capacityBytes<0||flags.some(f=>!["--verify-qsa","--qsa-only","--compare-cache"].includes(f)&&f!==capacityFlag))
  throw Error("Usage: <qwen4.gguf> [backend] [--verify-qsa|--qsa-only|--compare-cache] [--capacity-bytes=N]");
const exact=(a,b,label)=>{
  assert.equal(a.length,b.length,label);
  for(let i=0;i<a.length;i++)if(!Object.is(a[i],b[i]))throw Error(label+" mismatch at "+i);
};
const synthetic=(rows,width)=>Float32Array.from({length:rows*width},(_,i)=>Math.fround(Math.sin(i%width*.03+Math.floor(i/width)*.11)*.3));
if(flags.includes("--compare-cache")){
  let reference=[],checked=0;const runs=[];
  for(const policy of ["lru","reuse"]){
    const model=openNativeGGUFQwen4(path,{capacityBytes,policy});
    try{
      const session=model.languageSession(),generated=[],steps=[];let input=[760,6511,314,9338,369];
      for(let i=0;i<4;i++){
        const start=performance.now(),result=session.step(input,{backend}),ms=performance.now()-start;
        if(policy==="lru")reference.push(result.data);
        else{exact(result.data,reference[i],"cache policy step "+i);checked+=result.data.length;}
        const token=greedyNativeLanguageToken(result.data);generated.push(token);steps.push({ms,readBytes:result.metrics.placement.readBytes,cacheHits:result.metrics.placement.hits});input=[token];
      }
      runs.push({policy,generated,steps,decodeTokensPerSecond:3000/steps.slice(1).reduce((sum,s)=>sum+s.ms,0),cache:model.describe().cache});
    }finally{model.close();}
  }
  console.log(JSON.stringify({capacityBytes,backend,checkedLogits:checked,exact:true,runs},null,2));
}else{
const model=openNativeGGUFQwen4(path,{capacityBytes});
try{
  const d=model.describe(),report={architecture:d.architecture,layerCount:d.layerCount,recurrentLayers:d.recurrent.layers.length,
    attentionLayers:d.qsa.layers.length,backend};
  if(!flags.includes("--qsa-only")){
    // Prompt token IDs obtained with the official tokenizer for the pinned Qwen4-35B-A3B.
    report.generation=model.generate([760,6511,314,9338,369],{maxNewTokens:4,stopTokens:[],backend});
  }
  if(flags.includes("--verify-qsa")||flags.includes("--qsa-only")){
    const x=synthetic(3,d.hiddenSize);let values=0,kvValues=0,begin=performance.now();
    for(const layer of d.qsa.layers){
      const a=model.attentionSession(layer),b=model.attentionSession(layer),r=a.step(x,{backend}),s=b.step(x,{backend:"js"});
      exact(r.data,s.data,"QSA "+layer);values+=r.data.length;
      const state=a.exportState(),ref=b.exportState();
      for(const field of ["keys","values"]){exact(state.kv[field],ref.kv[field],field+" "+layer);kvValues+=state.kv[field].length;}
      const split=model.attentionSession(layer),pieces=[];
      for(let i=0;i<3;i++)pieces.push(...split.step(x.subarray(i*d.hiddenSize,(i+1)*d.hiddenSize),{backend}).data);
      exact(r.data,pieces,"split "+layer);
    }
    report.qsa={layers:d.qsa.layers,values,kvValues,allExact:true,ms:performance.now()-begin};
    // Exercise actual projections and selection with a deliberately smaller budget.
    // This is a distinct test graph, not the production model's configuration.
    const source=openNativeGGUF(path);
    try{
      const cache=createNativeGGUFMatrixCache(source,{capacityBytes:256*1024*1024}),
        layer=d.qsa.layers[0],c=d.qsa.configs[0],r=c.compressionRatio,
        component=compileNativeTensorQSA({...c,topK:r}),
        names={qGate:"attn_q.weight",k:"attn_k.weight",v:"attn_v.weight",qNorm:"attn_q_norm.weight",kNorm:"attn_k_norm.weight",
          indexQ:"indexer.q_proj.weight",indexK:"indexer.k_proj.weight",indexQNorm:"indexer.q_norm.weight",indexKNorm:"indexer.k_norm.weight",out:"attn_output.weight"},
        bindings=Object.fromEntries(Object.entries(names).map(([k,n])=>[k,cache.get("blk."+layer+"."+n)])),
        input=synthetic(3*r+1,d.hiddenSize),a=createNativeTensorQSASession(component),b=createNativeTensorQSASession(component),
        got=a.step(input,bindings,{backend}),expected=b.step(input,bindings,{backend:"js"});
      exact(got.data,expected.data,"real-weight reduced budget");assert.deepEqual(got.selection,expected.selection);
      assert.ok(got.metrics.skippedTokens>0);
      const state=a.exportState(),ref=b.exportState();
      exact(state.index.pooled,ref.index.pooled,"pooled keys");
      report.reducedBudget={layer,originalTopK:c.topK,testTopK:r,outputValues:got.data.length,
        denseTokens:got.metrics.denseTokens,attendedTokens:got.metrics.attendedTokens,skippedTokens:got.metrics.skippedTokens,
        index:got.metrics.index,allExact:true};
      cache.clear();
    }finally{source.close();}
  }
  console.log(JSON.stringify(report,null,2));
}finally{model.close();}
}

// Real local GGUF model experiment. Inputs are token IDs from the chosen
// tokenizer; no model download or external inference is performed.
import {performance} from "node:perf_hooks";
import {importNativeGGUFLanguageModel} from "../src/native-tensor-llm.mjs";
import {createNativeLanguageModelSession,greedyNativeLanguageToken} from "../src/native-language-model.mjs";
const [path,input,countText="4",backend="auto",...args]=process.argv.slice(2);
const count=Number(countText),prompt=JSON.parse(input??"null");
const options={execution:"prepared"};
for(let i=0;i<args.length;i+=2){
  const key={"--execution":"execution","--thread-sweep":"threadSweep"}[args[i]];
  if(!key||!args[i+1])throw Error("Invalid benchmark option");
  options[key]=args[i+1];
}
if(!path||!Array.isArray(prompt)||!prompt.length||!Number.isSafeInteger(count)||count<1||!["prepared","dynamic"].includes(options.execution))
  throw Error("Usage: <model.gguf> <token-id JSON array> [new tokens] [backend] [--execution prepared|dynamic] [--thread-sweep 1,2,4,8]");
const budgets=options.threadSweep?.split(",").map(Number);
if(budgets?.some(t=>!Number.isSafeInteger(t)||t<1))throw Error("Invalid thread sweep");
const start=performance.now(),{model,source}=importNativeGGUFLanguageModel(path),loadMs=performance.now()-start;
const median=xs=>{const ys=[...xs].sort((a,b)=>a-b),m=Math.floor(ys.length/2);return ys.length?ys.length%2?ys[m]:(ys[m-1]+ys[m])/2:null;};
function run({backend,execution,threads,reference,saveReference=false}){
  const previous=process.env.GS_CODE_TENSOR_THREADS;
  if(threads!==undefined)process.env.GS_CODE_TENSOR_THREADS=String(threads);
  try{
    const session=createNativeLanguageModelSession(model),generated=[],steps=[],logits=[];
    let tokens=prompt,mismatches=0,comparedLogits=0;
    for(let i=0;i<count;i++){
      const start=performance.now(),result=session.step(tokens,{backend,execution}),nextToken=greedyNativeLanguageToken(result.data),ms=performance.now()-start;
      if(saveReference)logits.push(result.data);
      if(reference){
        const expected=reference.logits[i];
        if(!expected||expected.length!==result.data.length)throw Error("Reference sequence or shape differs");
        for(let j=0;j<expected.length;j++)if(!Object.is(expected[j],result.data[j]))mismatches++;
        comparedLogits+=expected.length;
      }
      const {decoder,embedding,head}=result.metrics;
      const hardware=[embedding.hardware,head.hardware,...decoder.perLayer.flatMap(l=>[l.projection.hardware,l.feedForward.hardware])];
      generated.push(nextToken);steps.push({ms,nextToken,length:result.length,metrics:{newTokens:tokens.length,layerRows:decoder.evaluatedLayerRows,
        packedMatmulCalls:decoder.packedMatmulCalls+(head.packedWeights?.matmulCalls??0),
        packedParallelCalls:hardware.reduce((s,h)=>s+(h?.packedParallelCalls??0),0),
        packedColumnTileCalls:hardware.reduce((s,h)=>s+(h?.packedColumnTileCalls??0),0),
        maxPackedThreads:Math.max(1,...hardware.map(h=>h?.maxPackedThreads??1)),
        parameterCopyBytes:decoder.parameterCopyBytes+(head.residentParameters?.parameterCopyBytes??0)+(embedding.residentParameters?.parameterCopyBytes??0),
        embeddingMaterializedInputs:embedding.packedWeights?.materializedInputs??0,headMaterializedInputs:head.packedWeights?.materializedInputs??0,cache:decoder.cache}});
      if(nextToken===model.config.eosToken)break;
      tokens=[nextToken];
    }
    if(reference&&(mismatches||generated.length!==reference.generated.length||generated.some((t,i)=>t!==reference.generated[i])))
      throw Error("Numerical or token parity failed: "+mismatches+" logits");
    const times=steps.slice(1).map(s=>s.ms);
    return {backend,execution,threads:threads??previous??"auto",generated,prefillMs:steps[0].ms,decodeMedianMs:median(times),
      decodeTokensPerSecond:times.length?1000*times.length/times.reduce((a,b)=>a+b,0):null,
      ...(reference?{comparedLogits,mismatches}:{}),steps,...(saveReference?{logits}:{})};
  }finally{
    if(threads!==undefined){if(previous===undefined)delete process.env.GS_CODE_TENSOR_THREADS;else process.env.GS_CODE_TENSOR_THREADS=previous;}
  }
}
const common={scope:"GS native ordered-f32 generation on resident GGUF weights, token IDs supplied by caller",model,source,loadMs,prompt};
if(budgets){
  const reference=run({backend:"cpu-scalar",execution:"dynamic",threads:1,saveReference:true});
  const {logits,...report}=reference;
  const trials=budgets.map(threads=>run({backend,execution:options.execution,threads,reference}));
  console.log(JSON.stringify({...common,reference:report,trials},null,2));
}else console.log(JSON.stringify({...common,...run({backend,execution:options.execution})},null,2));

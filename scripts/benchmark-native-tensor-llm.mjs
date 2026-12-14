// Real local GGUF model experiment. Inputs are token IDs from the chosen
// tokenizer; no model download or external inference is performed.
import {performance} from "node:perf_hooks";
import {importNativeGGUFLanguageModel} from "../src/native-tensor-llm.mjs";
import {createNativeLanguageModelSession,greedyNativeLanguageToken} from "../src/native-language-model.mjs";
const [path,input,countText="4",backend="auto"]=process.argv.slice(2);
const count=Number(countText),prompt=JSON.parse(input??"null");
if(!path||!Array.isArray(prompt)||!prompt.length||!Number.isSafeInteger(count)||count<1)throw new Error("Usage: <model.gguf> <token-id JSON array> [new tokens] [backend]");
const start=performance.now(),{model,source}=importNativeGGUFLanguageModel(path),loadMs=performance.now()-start;
const session=createNativeLanguageModelSession(model),generated=[],steps=[];
let tokens=prompt;
for(let i=0;i<count;i++){
  const start=performance.now(),result=session.step(tokens,{backend}),nextToken=greedyNativeLanguageToken(result.data),ms=performance.now()-start;
  const {decoder,embedding,head}=result.metrics;
  generated.push(nextToken);steps.push({ms,nextToken,length:result.length,metrics:{newTokens:tokens.length,layerRows:decoder.evaluatedLayerRows,
    packedMatmulCalls:decoder.packedMatmulCalls+(head.packedWeights?.matmulCalls??0),
    parameterCopyBytes:decoder.parameterCopyBytes+(head.residentParameters?.parameterCopyBytes??0)+(embedding.residentParameters?.parameterCopyBytes??0),
    embeddingMaterializedInputs:embedding.packedWeights?.materializedInputs??0,headMaterializedInputs:head.packedWeights?.materializedInputs??0,cache:decoder.cache}});
  if(nextToken===model.config.eosToken)break;
  tokens=[nextToken];
}
const times=steps.slice(1).map(s=>s.ms),median=xs=>xs.length?[...xs].sort((a,b)=>a-b)[Math.floor(xs.length/2)]:null;
console.log(JSON.stringify({scope:"GS native ordered-f32 generation on resident GGUF weights, token IDs supplied by caller",model,source,backend,loadMs,prompt,generated,
  prefillMs:steps[0].ms,decodeMedianMs:median(times),decodeTokensPerSecond:times.length?1000*times.length/times.reduce((a,b)=>a+b,0):null,steps},null,2));

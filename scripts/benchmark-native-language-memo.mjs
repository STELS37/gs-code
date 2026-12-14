// Whole trained-model experiment: independent contexts, identical original
// weights and tokens, no prefix cache. Compare every raw output bit.
import {createHash} from "node:crypto";
import {performance} from "node:perf_hooks";
import {importNativeGGUFLanguageModel} from "../src/native-tensor-llm.mjs";
import {createNativeLanguageModelSession,greedyNativeLanguageToken} from "../src/native-language-model.mjs";
import {createNativeTensorMemo} from "../src/native-tensor.mjs";
import {tensorBackendCapabilities} from "../src/native-tensor-backend.mjs";
const [path,promptText="[785,6722,315,9625,374]",stepsText="4",roundsText="3",backendArg]=process.argv.slice(2),
  prompt=JSON.parse(promptText),steps=Number(stepsText),rounds=Number(roundsText),supported=tensorBackendCapabilities().supported,
  backend=backendArg??(supported.includes("cpu-avx2")?"cpu-avx2":"js");
if(!path||!Array.isArray(prompt)||!prompt.length||!Number.isSafeInteger(steps)||steps<1||!Number.isSafeInteger(rounds)||rounds<1)throw Error("Usage: model.gguf [token IDs JSON] [steps] [rounds] [backend]");
const {model,source}=importNativeGGUFLanguageModel(path),memo=createNativeTensorMemo({maxBytes:48*1024*1024}),raw=x=>Buffer.from(x.buffer,x.byteOffset,x.byteLength);
const median=x=>x.slice().sort((a,b)=>a-b)[Math.floor(x.length/2)];
let expected,referenceTokens;
function run(cache){
 const session=createNativeLanguageModelSession(model),tokens=[],outputs=[],ms=[],reports=[];
 let input=prompt,products=0,attentionProducts=0,hits=0,misses=0,eliminated=0,elements=0;
 const start=performance.now();
 for(let i=0;i<steps;i++){
   const t=performance.now(),r=session.step(input,{backend,execution:"prepared",memo:cache}),m=r.metrics;
   ms.push(performance.now()-t);
   if(expected&&!raw(expected[i]).equals(raw(r.data)))throw Error("Logit bit mismatch at step "+i);
   outputs.push(r.data);elements+=r.data.length;
   const next=greedyNativeLanguageToken(r.data);tokens.push(next);input=[next];
   products+=m.decoder.qkvScalarProducts+m.decoder.postScalarProducts+m.head.matmulScalarProducts;
   attentionProducts+=m.decoder.scoreProducts+m.decoder.valueProducts;
   hits+=m.memo?.hits??0;misses+=m.memo?.misses??0;eliminated+=m.memo?.scalarProductsEliminated??0;
   reports.push({ms:ms.at(-1),hits:m.memo?.hits??0,misses:m.memo?.misses??0,products:m.decoder.qkvScalarProducts+m.decoder.postScalarProducts+m.head.matmulScalarProducts});
 }
 const elapsedMs=performance.now()-start;
 if(referenceTokens&&tokens.some((t,i)=>t!==referenceTokens[i]))throw Error("Generated token mismatch");
 if(!expected){expected=outputs;referenceTokens=tokens;}
 return {elapsedMs,stepMs:ms,tokens,products,attentionProducts,hits,misses,eliminated,elements,mismatches:0,
  sha256:createHash("sha256").update(Buffer.concat(outputs.map(raw))).digest("hex"),reports};
}
try{
 const initial=run(undefined),cold=run(memo),baseline=[],warm=[];
 for(let i=0;i<rounds;i++){
   if(i%2){warm.push(run(memo));baseline.push(run(undefined));}
   else{baseline.push(run(undefined));warm.push(run(memo));}
 }
 const results={model:{identity:model.identity,layerCount:model.layerCount,parameterBytes:model.parameterBytes,vocabSize:model.config.vocabSize},source,
  backend,prompt,steps,rounds,initial,cold,baseline,warm,baselineMedianMs:median(baseline.map(x=>x.elapsedMs)),warmMedianMs:median(warm.map(x=>x.elapsedMs)),
  cache:memo.describe(),node:process.version,comparison:"Independent fresh token contexts, same model and backend, raw FP32 logits; KV attention computed separately in every context; no prefix-cache reuse."};
 console.log(JSON.stringify(results,null,2));
}finally{memo.close();}

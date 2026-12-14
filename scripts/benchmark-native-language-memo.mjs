// Whole trained-model experiment: independent contexts, identical original
// weights and tokens, no prefix cache. Compare every raw output bit.
import {createHash} from "node:crypto";
import {performance} from "node:perf_hooks";
import {importNativeGGUFLanguageModel} from "../src/native-tensor-llm.mjs";
import {createNativeLanguageModelSession,greedyNativeLanguageToken} from "../src/native-language-model.mjs";
import {createNativeTensorMemo} from "../src/native-tensor.mjs";
import {tensorBackendCapabilities} from "../src/native-tensor-backend.mjs";
const [path,promptText="[785,6722,315,9625,374]",stepsText="4",roundsText="3",backendArg,policy="eager",capacityText="48"]=process.argv.slice(2),
  prompt=JSON.parse(promptText),steps=Number(stepsText),rounds=Number(roundsText),supported=tensorBackendCapabilities().supported,
  backend=backendArg??(supported.includes("cpu-avx2")?"cpu-avx2":"js"),capacityMiB=Number(capacityText);
if(!path||!Array.isArray(prompt)||!prompt.length||!Number.isSafeInteger(steps)||steps<1||!Number.isSafeInteger(rounds)||rounds<1||!["eager","adaptive","compare"].includes(policy)||!Number.isSafeInteger(capacityMiB)||capacityMiB<1||capacityMiB>1024)throw Error("Usage: model.gguf [token IDs JSON] [steps] [rounds] [backend] [eager|adaptive|compare] [cache MiB]");
const {model,source}=importNativeGGUFLanguageModel(path),maxBytes=capacityMiB*1024*1024,raw=x=>Buffer.from(x.buffer,x.byteOffset,x.byteLength);
const median=x=>x.slice().sort((a,b)=>a-b)[Math.floor(x.length/2)];
const references=new Map();
function run(cache,request=prompt){
 const key=JSON.stringify(request),reference=references.get(key),expected=reference?.outputs,referenceTokens=reference?.tokens;
 const session=createNativeLanguageModelSession(model),tokens=[],outputs=[],ms=[],reports=[];
 let input=request,products=0,attentionProducts=0,hits=0,misses=0,eliminated=0,elements=0,storedBytes=0,skipped=0,rejected=0;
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
   storedBytes+=m.memo?.storedBytes??0;skipped+=m.memo?.retentionSkipped??0;rejected+=m.memo?.retentionRejected??0;
   reports.push({ms:ms.at(-1),hits:m.memo?.hits??0,misses:m.memo?.misses??0,products:m.decoder.qkvScalarProducts+m.decoder.postScalarProducts+m.head.matmulScalarProducts});
 }
 const elapsedMs=performance.now()-start;
 if(referenceTokens&&tokens.some((t,i)=>t!==referenceTokens[i]))throw Error("Generated token mismatch");
 if(!expected)references.set(key,{outputs,tokens});
 return {elapsedMs,stepMs:ms,tokens,products,attentionProducts,hits,misses,eliminated,elements,storedBytes,skipped,rejected,mismatches:0,
  sha256:createHash("sha256").update(Buffer.concat(outputs.map(raw))).digest("hex"),reports};
}
if(policy==="compare"){
 const alternate=prompt.slice();alternate[alternate.length-1]=(alternate.at(-1)+1)%model.config.vocabSize;
 const trace=[prompt,prompt,alternate,prompt],labels=["cold","repeat","novel","return"],
   policies=["off","eager","adaptive"],samples=Object.fromEntries(policies.map(name=>[name,[]]));
 run(undefined,prompt);run(undefined,alternate);
 for(let round=0;round<rounds;round++)for(let j=0;j<policies.length;j++){
   const name=policies[(round+j)%policies.length],memo=name==="off"?undefined:createNativeTensorMemo({maxBytes,policy:name});
   try{
     const requests=trace.map((tokens,i)=>({...run(memo,tokens),label:labels[i]}));
     samples[name].push({requests,cache:memo?.describe()??null,elapsedMs:requests.reduce((n,r)=>n+r.elapsedMs,0),
       products:requests.reduce((n,r)=>n+r.products,0),storedBytes:requests.reduce((n,r)=>n+r.storedBytes,0)});
   }finally{memo?.close();}
 }
 const aggregate=Object.fromEntries(policies.map(name=>{
   const rows=samples[name],medianAt=(key,index)=>median(rows.map(row=>row.requests[index][key]));
   return [name,{elapsedMedianMs:median(rows.map(r=>r.elapsedMs)),productsMedian:median(rows.map(r=>r.products)),
     storedBytesMedian:median(rows.map(r=>r.storedBytes)),requests:labels.map((label,i)=>({label,elapsedMedianMs:medianAt("elapsedMs",i),
       productsMedian:medianAt("products",i),hitsMedian:medianAt("hits",i),skippedMedian:medianAt("skipped",i),rejectedMedian:medianAt("rejected",i)})),
     estimatedBytesMedian:median(rows.map(r=>r.cache?.estimatedBytes??0)),resultBytesMedian:median(rows.map(r=>r.cache?.resultBytes??0)),
     identityBytesMedian:median(rows.map(r=>r.cache?.identityBytes??0))}];
 }));
 console.log(JSON.stringify({model:{identity:model.identity,layerCount:model.layerCount,parameterBytes:model.parameterBytes,vocabSize:model.config.vocabSize},source,backend,prompt,alternate,steps,rounds,capacityMiB,
   comparison:"Same immutable checkpoint, independent contexts, no prefix cache; cold/repeat/novel/return trace rotated by policy; all raw logits checked.",aggregate,samples,node:process.version},null,2));
}else{
const memo=createNativeTensorMemo({maxBytes,policy});
try{
 const initial=run(undefined),cold=run(memo),baseline=[],warm=[];
 for(let i=0;i<rounds;i++){
   if(i%2){warm.push(run(memo));baseline.push(run(undefined));}
   else{baseline.push(run(undefined));warm.push(run(memo));}
 }
 const results={model:{identity:model.identity,layerCount:model.layerCount,parameterBytes:model.parameterBytes,vocabSize:model.config.vocabSize},source,
  backend,prompt,steps,rounds,policy,capacityMiB,initial,cold,baseline,warm,baselineMedianMs:median(baseline.map(x=>x.elapsedMs)),warmMedianMs:median(warm.map(x=>x.elapsedMs)),
  cache:memo.describe(),node:process.version,comparison:"Independent fresh token contexts, same model and backend, raw FP32 logits; KV attention computed separately in every context; no prefix-cache reuse."};
 console.log(JSON.stringify(results,null,2));
}finally{memo.close();}
}

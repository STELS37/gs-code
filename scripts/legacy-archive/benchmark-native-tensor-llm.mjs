// Real local GGUF model experiment. Inputs are token IDs from the chosen
// tokenizer; no model download or external inference is performed.
import {performance} from "node:perf_hooks";
import {createHash} from "node:crypto";
import {tensorBackendCapabilities} from "../src/native-tensor-backend.mjs";
import {importNativeGGUFLanguageModel} from "../src/native-tensor-llm.mjs";
import {createNativeLanguageModelSession,greedyNativeLanguageToken} from "../src/native-language-model.mjs";
const [path,input,countText="4",backend="auto",...args]=process.argv.slice(2);
const count=Number(countText),prompt=JSON.parse(input??"null");
const options={execution:"prepared"};
for(let i=0;i<args.length;i+=2){
  const key={"--execution":"execution","--thread-sweep":"threadSweep","--backend-sweep":"backendSweep","--rounds":"rounds"}[args[i]];
  if(!key||!args[i+1])throw Error("Invalid benchmark option");
  options[key]=args[i+1];
}
if(!path||!Array.isArray(prompt)||!prompt.length||!Number.isSafeInteger(count)||count<1||!["prepared","prepared-resident","dynamic"].includes(options.execution))
  throw Error("Usage: <model.gguf> <token-id JSON array> [new tokens] [backend] [--execution prepared|prepared-resident|dynamic] [--thread-sweep 1,2,4,8] [--backend-sweep auto,wasm-hybrid] [--rounds 3]");
const budgets=options.threadSweep?.split(",").map(Number),sweep=options.backendSweep?.split(","),rounds=Number(options.rounds??3);
if(sweep&&(!Number.isSafeInteger(rounds)||rounds<3||rounds>31||!sweep.length||new Set(sweep).size!==sweep.length||
   sweep.some(b=>b!=="auto"&&!tensorBackendCapabilities().supported.includes(b))||budgets))throw Error("Invalid backend sweep");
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
        const a=new Uint32Array(expected.buffer,expected.byteOffset,expected.length),b=new Uint32Array(result.data.buffer,result.data.byteOffset,result.data.length);
        for(let j=0;j<a.length;j++)if(a[j]!==b[j])mismatches++;
        comparedLogits+=expected.length;
      }
      const {decoder,embedding,head}=result.metrics;
      const hardware=[embedding.hardware,head.hardware,...decoder.perLayer.flatMap(l=>[l.projection.hardware,l.feedForward.hardware])];
      generated.push(nextToken);steps.push({ms,nextToken,length:result.length,metrics:{newTokens:tokens.length,layerRows:decoder.evaluatedLayerRows,
        packedMatmulCalls:decoder.packedMatmulCalls+(head.packedWeights?.matmulCalls??0),
        packedParallelCalls:hardware.reduce((s,h)=>s+(h?.packedParallelCalls??0),0),
        packedColumnTileCalls:hardware.reduce((s,h)=>s+(h?.packedColumnTileCalls??0),0),
        sharedPackedCalls:hardware.reduce((s,h)=>s+(h?.placement?.sharedPackedCalls??0),0),
        intermediateTransferBytes:hardware.reduce((s,h)=>s+(h?.placement?.intermediateTransferBytes??0),0),
        wasmOperations:[embedding,head,...decoder.perLayer.flatMap(l=>[l.projection,l.feedForward])].reduce((s,g)=>s+(g.prepared?.wasmProgram?.nativeOperations??0),0),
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
if(sweep){
  const reference=run({backend:"auto",execution:options.execution,saveReference:true}),samples=Object.fromEntries(sweep.map(b=>[b,[]]));
  for(const b of sweep)run({backend:b,execution:options.execution,reference});
  for(let r=0;r<rounds;r++)for(let j=0;j<sweep.length;j++){
    const b=sweep[(r+j)%sweep.length];samples[b].push(run({backend:b,execution:options.execution,reference}));
  }
  const results=Object.fromEntries(sweep.map(b=>{
    const rows=samples[b],times=rows.map(r=>r.steps.reduce((s,t)=>s+t.ms,0));
    return [b,{medianMs:median(times),samplesMs:times,comparedLogits:rows[0].comparedLogits,mismatches:0,generated:rows[0].generated,
      sharedPackedCalls:rows[0].steps.reduce((s,t)=>s+t.metrics.sharedPackedCalls,0),
      intermediateTransferBytes:rows[0].steps.reduce((s,t)=>s+t.metrics.intermediateTransferBytes,0),
      wasmOperations:rows[0].steps.reduce((s,t)=>s+t.metrics.wasmOperations,0),
      parameterCopyBytes:rows[0].steps.reduce((s,t)=>s+t.metrics.parameterCopyBytes,0)}];
  }));
  console.log(JSON.stringify({modelIdentity:model.identity,layerCount:model.layerCount,prompt,count,rounds,source,
    referenceHash:createHash("sha256").update(Buffer.concat(reference.logits.map(a=>Buffer.from(a.buffer,a.byteOffset,a.byteLength)))).digest("hex"),
    results,scope:"Rotated prepared graph execution with identical existing weights, independent contexts and raw FP32 output comparison; no prefix cache or memo."},null,2));
}else if(budgets){
  const reference=run({backend:"cpu-scalar",execution:"dynamic",threads:1,saveReference:true});
  const {logits,...report}=reference;
  const trials=budgets.map(threads=>run({backend,execution:options.execution,threads,reference}));
  console.log(JSON.stringify({...common,reference:report,trials},null,2));
}else console.log(JSON.stringify({...common,...run({backend,execution:options.execution})},null,2));

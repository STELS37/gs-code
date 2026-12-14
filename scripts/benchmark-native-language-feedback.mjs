// Online selection consumes ordinary model steps, not duplicated probes.
// This benchmark independently repeats the exact requests solely to verify
// bitwise parity and compare wall/CPU cost on trained model checkpoints.
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {importNativeGGUFLanguageModel} from "../src/native-tensor-llm.mjs";
import {importLlama2cCheckpoint} from "../src/native-llama2c.mjs";
import {createNativeLanguageModelSession,describeNativeLanguageExecutionFeedback,executeNativeLanguageMeasuredRequest,greedyNativeLanguageToken,createNativeLanguagePrefixCache,generateNativeLanguageSessionTokens,generateNativeLanguageTokens,planNativeLanguageMeasuredGeneration,describeNativeLanguagePrefixStorage} from "../src/native-language-model.mjs";
import {createNativeTensorMemo} from "../src/native-tensor-memo.mjs";
import {nativeDecoderKVWorkingSet} from "../src/native-language-budget.mjs";
import {tensorBackendCapabilities} from "../src/native-tensor-backend.mjs";
const [path,promptText,trainText="22",validationText="5",stepsText="3",mode="independent"]=process.argv.slice(2);
const trainingRequests=Number(trainText),validationRequests=Number(validationText),steps=Number(stepsText);
if(!path||![trainingRequests,validationRequests,steps].every(n=>Number.isSafeInteger(n)&&n>0)||!["independent","reuse","budget-prefix"].includes(mode))throw Error("Usage: checkpoint [prompt token JSON] [training requests] [validation requests] [steps] [independent|reuse|budget-prefix]; budget-prefix uses the first count as cached prefix length and the second as measured pairs");
const {model}=path.endsWith(".gguf")?importNativeGGUFLanguageModel(path):importLlama2cCheckpoint(path),
  prompt=JSON.parse(promptText??(model.config.vocabSize>10000?"[785,6722,315,9625,374]":"[1,15,41,63,29]"));
if(!Array.isArray(prompt)||!prompt.length||prompt.some(id=>!Number.isSafeInteger(id)||id<0||id>=model.config.vocabSize)||
    prompt.length+steps-1>model.config.maxSequenceLength||trainingRequests+validationRequests>model.config.vocabSize)throw Error("Invalid experiment extent");
const bits=a=>Buffer.from(a.buffer,a.byteOffset,a.byteLength);
const median=xs=>xs.slice().sort((a,b)=>a-b)[Math.floor(xs.length/2)];
function runFixed(ids,backend){
  const session=createNativeLanguageModelSession(model),outputs=[],generated=[],routes=[],phases=[],decisions=[];
  let input=ids;
  const cpu=process.cpuUsage(),start=performance.now();
  for(let i=0;i<steps;i++){
    const r=session.step(input,{backend,execution:"prepared"});
    outputs.push(r.data);
    const id=greedyNativeLanguageToken(r.data);generated.push(id);input=[id];
    const feedback=r.metrics.executionFeedback;
    routes.push(feedback?.route??backend);phases.push(feedback?.phase??"fixed");
    if(feedback?.decision)decisions.push(feedback.decision);
  }
  const wallMs=performance.now()-start,c=process.cpuUsage(cpu);
  assert.equal(session.describe().length,ids.length+steps-1);
  return {wallMs,cpuMs:(c.user+c.system)/1000,outputs,generated,routes,phases,decisions,metrics:{logitRows:steps}};
}
function run(ids,backend){
  if(backend!=="auto-measured")return runFixed(ids,backend);
  const cpu=process.cpuUsage(),started=performance.now(),
    {result,feedback}=executeNativeLanguageMeasuredRequest(model,ids,{maxNewTokens:steps,stopTokens:[]},(route,tokens)=>runFixed(tokens,route));
  const c=process.cpuUsage(cpu);
  return {...result,wallMs:performance.now()-started,cpuMs:(c.user+c.system)/1000,
    phases:Array(steps).fill(feedback.phase),decisions:feedback.decision?[feedback.decision]:[]};
}
const digest=createHash("sha256");
let comparedLogits=0,comparedTokens=0;
function pairs(first,count){
  const receipts={auto:[],"auto-measured":[]},routeCounts={},phaseCounts={};
  for(let j=0;j<count;j++){
    const i=first+j,ids=prompt.slice();ids[ids.length-1]=(ids.at(-1)+i)%model.config.vocabSize;
    const order=i%2?["auto-measured","auto"]:["auto","auto-measured"],runs={};
    for(const backend of order)runs[backend]=run(ids,backend);
    const a=runs.auto,b=runs["auto-measured"];
    for(let k=0;k<steps;k++){
      assert.ok(bits(a.outputs[k]).equals(bits(b.outputs[k])),"FP32 mismatch at request "+i+" step "+k);
      comparedLogits+=a.outputs[k].length;digest.update(bits(a.outputs[k]));
    }
    assert.deepEqual(a.generated,b.generated);comparedTokens+=steps;
    for(const [backend,r] of Object.entries(runs)){
      receipts[backend].push({wallMs:r.wallMs,cpuMs:r.cpuMs,routes:r.routes,phases:r.phases});
      if(backend==="auto-measured")for(let k=0;k<steps;k++){
        const route=r.routes[k],phase=r.phases[k];
        routeCounts[route]=(routeCounts[route]??0)+1;phaseCounts[phase]=(phaseCounts[phase]??0)+1;
      }
    }
  }
  return {requests:count,routeCounts,phaseCounts,medianWallMs:Object.fromEntries(Object.entries(receipts).map(([b,s])=>[b,median(s.map(r=>r.wallMs))])),
    medianCpuMs:Object.fromEntries(Object.entries(receipts).map(([b,s])=>[b,median(s.map(r=>r.cpuMs))])),
    pairedWins:receipts["auto-measured"].filter((r,i)=>r.wallMs<receipts.auto[i].wallMs).length,receipts};
}
// Each policy has its own identical prefix/memo capacity. Compare the
// previous per-step selector against coherent generation and fixed auto.
// Endpoint parity is verified outside each timed request, using only
// exact retained endpoints; no extra inference is performed by the check.
function compareReuse(){
  const names=["fixed","step","coherent"],capacityBytes=64*1024*1024,memoBytes=16*1024*1024;
  const variants=Object.fromEntries(names.map(name=>[name,{
    backend:name==="fixed"?"auto":"auto-measured",cache:createNativeLanguagePrefixCache(model,{capacityBytes}),
    memo:createNativeTensorMemo({policy:"adaptive",maxBytes:memoBytes,resources:false})
  }]));
  const rows=[],digest=createHash("sha256");let comparedEndpointLogits=0,comparedTokens=0;
  function run(name,ids){
    const {backend,cache,memo}=variants[name],stepOptions={backend,execution:"prepared",memo},
      cpu=process.cpuUsage(),started=performance.now();
    const r=name==="step"?generateNativeLanguageSessionTokens(createNativeLanguageModelSession(model),model.config,ids,
      {maxNewTokens:steps,stopTokens:[],prefillCache:cache,stepOptions}):
      generateNativeLanguageTokens(model,ids,{...stepOptions,maxNewTokens:steps,stopTokens:[],prefixCache:cache});
    const wallMs=performance.now()-started,c=process.cpuUsage(cpu),m=r.metrics,feedback=m.executionFeedback;
    const endpoints=[ids,...(m.decodeSteps?[[...ids,...r.generatedTokens.slice(0,m.decodeSteps)]]:[])];
    const outputs=endpoints.map(tokens=>{
      const hit=cache.prefill(tokens,{backend,execution:"prepared",memo});
      assert.equal(hit.cache.exactHit,true,"Verification must not execute a model step");
      return hit.result.data;
    });
    assert.equal(r.generatedTokens.length,steps);
    return {outputs,generated:r.generatedTokens,wallMs,cpuMs:(c.user+c.system)/1000,
      reusedTokens:m.prefixReuse.reusedTokens,computedPrefillTokens:m.computedPrefillTokens,decodeSteps:m.decodeSteps,
      memoHits:m.memo?.hits??0,crossRouteHits:m.memo?.crossRouteHits??0,productsEliminated:m.memo?.scalarProductsEliminated??0,
      routes:feedback?.routes??{auto:m.logitRows},phase:feedback?.last?.phase??"fixed",feedbackRequests:feedback?.requests??0,
      entries:cache.describe().entries,prefixBytes:cache.describe().payloadBytes,memoBytes:memo.describe().estimatedBytes};
  }
  try{
    for(let i=0;i<trainingRequests+validationRequests;i++){
      const ids=prompt.slice();ids[ids.length-1]=(ids.at(-1)+i%2)%model.config.vocabSize;
      const runs={};
      for(const name of names.map((_,j)=>names[(i+j)%names.length]))runs[name]=run(name,ids);
      const base=runs.fixed;
      for(const name of names.slice(1)){
        const a=runs[name];
        assert.deepEqual(a.generated,base.generated);
        assert.equal(a.outputs.length,base.outputs.length);
        for(let k=0;k<a.outputs.length;k++){
          assert.ok(bits(a.outputs[k]).equals(bits(base.outputs[k])),"Retained FP32 endpoint mismatch "+name+" "+i);
          comparedEndpointLogits+=a.outputs[k].length;digest.update(bits(a.outputs[k]));
        }
        comparedTokens+=a.generated.length;
      }
      for(const r of Object.values(runs))delete r.outputs;
      rows.push(runs);
    }
    function summarize(slice){
      return Object.fromEntries(names.map(name=>{
        const rs=slice.map(r=>r[name]),routes={},phases={};
        for(const r of rs){for(const [key,n] of Object.entries(r.routes))routes[key]=(routes[key]??0)+n;phases[r.phase]=(phases[r.phase]??0)+1;}
        return [name,{requests:rs.length,medianWallMs:median(rs.map(r=>r.wallMs)),medianCpuMs:median(rs.map(r=>r.cpuMs)),
          computedPrefillTokens:rs.reduce((n,r)=>n+r.computedPrefillTokens,0),reusedTokens:rs.reduce((n,r)=>n+r.reusedTokens,0),
          memoHits:rs.reduce((n,r)=>n+r.memoHits,0),crossRouteHits:rs.reduce((n,r)=>n+r.crossRouteHits,0),productsEliminated:rs.reduce((n,r)=>n+r.productsEliminated,0),
          feedbackRequests:rs.reduce((n,r)=>n+r.feedbackRequests,0),routes,phases,
          peakPrefixBytes:Math.max(...rs.map(r=>r.prefixBytes)),peakMemoBytes:Math.max(...rs.map(r=>r.memoBytes)),
          prefixEntries:rs.at(-1).entries}];
      }));
    }
    const feedback=describeNativeLanguageExecutionFeedback(model),reference=rows[0].fixed.generated,
      training=summarize(rows.slice(0,trainingRequests)),validation=summarize(rows.slice(trainingRequests));
    for(const v of Object.values(variants)){v.cache.clear();v.memo.clear();}
    // Also test the coherent admission path against the tightest complete
    // physical route, independently of the prefix/memo experiment.
    const admission=planNativeLanguageMeasuredGeneration(model,{tokens:prompt.length,maxNewTokens:steps,memoryBudgetBytes:Number.MAX_SAFE_INTEGER}),
      memoryBudgetBytes=Math.min(...admission.candidates.filter(c=>c.available).map(c=>c.peakBytes)),
      bounded=generateNativeLanguageTokens(model,prompt,{backend:"auto-measured",maxNewTokens:steps,stopTokens:[],memoryBudgetBytes});
    assert.deepEqual(bounded.generatedTokens,reference);
    assert.equal(bounded.metrics.generationAdmission.strategy,"coherent");
    assert.ok(bounded.metrics.maxPlannedBytes<=memoryBudgetBytes);
    return {schema:"gs-code/native-language-feedback-reuse-benchmark-v1",modelIdentity:model.identity,layerCount:model.layerCount,
      parameterBytes:model.parameterBytes,prompt,steps,trainingRequests,validationRequests,comparedEndpointLogits,comparedTokens,
      outputDigest:digest.digest("hex"),training,validation,feedback,
      bounded:{memoryBudgetBytes,maxPlannedBytes:bounded.metrics.maxPlannedBytes,admission:bounded.metrics.generationAdmission,
        feedback:bounded.metrics.executionFeedback,generatedTokens:bounded.generatedTokens},
      scope:"Two alternating prompts, independent prefix/memo caches with equal capacities, three rotated policies; raw FP32 bits checked at prefill and final evaluated endpoints. Timings include generation and exclude verification reads. Model and prepared arenas shared. Budget admission checked separately without reuse."};
  }finally{
    for(const v of Object.values(variants)){v.cache.clear();v.memo.close();}
  }
}
function compareBudgetPrefix(){
  const prefixLength=trainingRequests,suffix=prompt.slice(0,4),prefix=Array.from({length:prefixLength},(_,i)=>prompt[i%prompt.length]),
    ids=[...prefix,...suffix],backend="auto-measured",execution="prepared",stopTokens=[];
  if(ids.length+steps-1>model.config.maxSequenceLength)throw Error("Prefix experiment exceeds model context");
  // A capacity equal to this one checkpoint prevents optional longer
  // endpoints from changing the repeated workload or its byte allowance.
  const kv=nativeDecoderKVWorkingSet(model.config,model.layerCount,0,prefixLength).resultReservedBytes,
    cache=createNativeLanguagePrefixCache(model,{capacityBytes:kv+4*(prefixLength+model.config.vocabSize)});
  try{
    const warm=cache.prefill(prefix,{backend,execution}),retainedContexts=[warm.session,warm.session.fork()],
      retained=cache.describe(),union=describeNativeLanguagePrefixStorage(cache,retainedContexts);
    assert.equal(union.payloadBytes,retained.payloadBytes);
    const base={backend,execution,stopTokens,prefixCache:cache,retainedContexts};
    const plan=(tokens,maxNewTokens,reusePrefix)=>planNativeLanguageMeasuredGeneration(model,{
      tokens:tokens.length,prompt:tokens,maxNewTokens,reusePrefix,memoryBudgetBytes:Number.MAX_SAFE_INTEGER,
      execution,prefixCache:cache,retainedContexts});
    const exact=plan(prefix,1,true),coldExact=plan(prefix,1,false),
      tightBytes=Math.min(...exact.candidates.filter(c=>c.available).map(c=>c.peakBytes)),
      coldExactBytes=Math.min(...coldExact.candidates.filter(c=>c.available).map(c=>c.peakBytes)),
      before=describeNativeLanguageExecutionFeedback(model).requests;
    assert.equal(exact.retainedPayloadBytes,retained.payloadBytes);
    assert.ok(tightBytes<coldExactBytes);
    const start=performance.now(),hit=generateNativeLanguageTokens(model,prefix,{...base,maxNewTokens:1,memoryBudgetBytes:tightBytes}),
      exactMs=performance.now()-start;
    assert.equal(hit.metrics.logitRows,0);assert.equal(hit.metrics.prefillChunks,0);
    assert.equal(hit.metrics.maxPlannedBytes,tightBytes);
    assert.equal(describeNativeLanguageExecutionFeedback(model).requests,before);
    assert.deepEqual(hit.generatedTokens,[greedyNativeLanguageToken(warm.result.data)]);
    assert.throws(()=>generateNativeLanguageTokens(model,prefix,{...base,maxNewTokens:1,reusePrefix:false,memoryBudgetBytes:tightBytes}),
      e=>e.code==="GS_MODEL_MEMORY_BUDGET");
    const warmPlan=plan(ids,steps,true),coldPlan=plan(ids,steps,false),
      memoryBudgetBytes=Math.max(...[...warmPlan.candidates,...coldPlan.candidates].filter(c=>c.available).map(c=>c.peakBytes));
    assert.equal(warmPlan.prefix.reusedTokens,prefixLength);
    const receipts={cold:[],reuse:[]};
    // All routes are admissible in both cases. Both cohorts start at the
    // ordinary baseline and rotate real requests; report the actual route.
    function run(reusePrefix){
      const cpu=process.cpuUsage(),started=performance.now(),
        result=generateNativeLanguageTokens(model,ids,{...base,maxNewTokens:steps,reusePrefix,memoryBudgetBytes}),
        wallMs=performance.now()-started,used=process.cpuUsage(cpu),m=result.metrics;
      assert.equal(result.reason,"limit");
      assert.ok(m.maxPlannedBytes<=memoryBudgetBytes);
      assert.equal(m.prefillChunks,1);assert.equal(m.generationAdmission.strategy,"coherent");
      if(reusePrefix)assert.equal(m.prefixReuse.reusedTokens,prefixLength);
      return {wallMs,cpuMs:(used.user+used.system)/1000,computedPrefillTokens:m.computedPrefillTokens??ids.length,
        peakBytes:m.maxPlannedBytes,route:m.executionFeedback.last.route,generatedTokens:result.generatedTokens};
    }
    let generated;
    for(let i=0;i<validationRequests;i++){
      const runs={};
      for(const name of i%2?["reuse","cold"]:["cold","reuse"])runs[name]=run(name==="reuse");
      assert.deepEqual(runs.cold.generatedTokens,runs.reuse.generatedTokens);
      generated=runs.cold.generatedTokens;
      for(const name of ["cold","reuse"])receipts[name].push(runs[name]);
      assert.equal(cache.describe().payloadBytes,retained.payloadBytes);
    }
    // Independent uncached endpoint calculations verify every retained
    // and continued logit bit, outside the timed generation receipts.
    const coldPrefix=createNativeLanguageModelSession(model).step(prefix,{backend:"auto",execution}),
      coldBranch=createNativeLanguageModelSession(model).step(ids,{backend:"auto",execution}),
      branch=cache.prefill(ids,{backend,execution});
    assert.equal(branch.cache.reusedTokens,prefixLength);
    assert.ok(bits(coldPrefix.data).equals(bits(warm.result.data)));
    assert.ok(bits(coldBranch.data).equals(bits(branch.result.data)));
    assert.equal(greedyNativeLanguageToken(coldBranch.data),generated[0]);
    const summarize=rs=>({medianWallMs:median(rs.map(r=>r.wallMs)),medianCpuMs:median(rs.map(r=>r.cpuMs)),
      computedPrefillTokens:rs.reduce((n,r)=>n+r.computedPrefillTokens,0),
      peakBytes:Math.max(...rs.map(r=>r.peakBytes)),routes:rs.map(r=>r.route),receipts:rs});
    return {schema:"gs-code/native-language-budget-prefix-benchmark-v1",modelIdentity:model.identity,layerCount:model.layerCount,
      prefixLength,suffixLength:suffix.length,generatedPositions:steps,measuredPairs:validationRequests,
      retainedPayloadBytes:retained.payloadBytes,sharedHandles:retainedContexts.length,unionPayloadBytes:union.payloadBytes,
      comparedEndpointLogits:2*model.config.vocabSize,comparedGeneratedIds:steps*validationRequests,generatedTokens:generated,
      exact:{budgetBytes:tightBytes,coldFullPrefillPeakBytes:coldExactBytes,elapsedMs:exactMs,
        evaluatedRows:hit.metrics.logitRows,coldRejected:true},
      continuation:{budgetBytes:memoryBudgetBytes,cold:summarize(receipts.cold),reuse:summarize(receipts.reuse)},
      scope:"Same retained physical pages and byte budget; two real generation cohorts with rotating admitted routes. Peak bytes are planned live-payload envelopes, not RSS. Raw endpoint parity checked independently."};
  }finally{cache.clear();}
}
if(mode==="budget-prefix")console.log(JSON.stringify(compareBudgetPrefix(),null,2));
else if(mode==="reuse")console.log(JSON.stringify(compareReuse(),null,2));
else{
const training=pairs(0,trainingRequests),trained=describeNativeLanguageExecutionFeedback(model),
  validation=pairs(trainingRequests,validationRequests),final=describeNativeLanguageExecutionFeedback(model);
assert.equal(final.requests,trainingRequests+validationRequests);
console.log(JSON.stringify({schema:"gs-code/native-language-feedback-benchmark-v1",modelIdentity:model.identity,layerCount:model.layerCount,
  parameterBytes:model.parameterBytes,backends:tensorBackendCapabilities().supported,prompt,steps,comparedLogits,comparedTokens,outputDigest:digest.digest("hex"),
  training,trained,validation,final,
  scope:"Actual pretrained model, fresh contexts, distinct final prompt IDs, alternating baseline and online execution; all FP32 logits compared bitwise. No speculative duplicate evaluation inside the online executor. Timing is local and includes route selection."},null,2));
}

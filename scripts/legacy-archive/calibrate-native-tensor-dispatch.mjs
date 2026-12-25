// Calibrate existing exact kernel variants, then test the resulting
// physical policy on complete independent model contexts. No repacking.
import {createHash} from "node:crypto";
import {writeFileSync,readFileSync,mkdtempSync,rmSync} from "node:fs";
import {tmpdir,availableParallelism} from "node:os";
import {join} from "node:path";
import {createTensorBackend,tensorBackendCapabilities} from "../src/native-tensor-backend.mjs";
import {createTensorDispatchProfile,createTensorDispatchPolicy,tensorDispatchKey,rankTensorDispatchTrials,planTensorForecastTrials,assessTensorForecastTrials,rankTensorDispatchCohorts} from "../src/native-tensor-dispatch.mjs";
import {openNativeGGUF} from "../src/native-tensor-gguf.mjs";
import {packedNativeTensorMatmul} from "../src/native-tensor-packed.mjs";
import {importNativeGGUFLanguageModel} from "../src/native-tensor-llm.mjs";
import {createNativeLanguageModelSession,greedyNativeLanguageToken} from "../src/native-language-model.mjs";

const [path,promptText="[785,6722,315,9625,374]",roundsText="5",mode="compare",profilePath]=process.argv.slice(2),
  prompt=JSON.parse(promptText),rounds=Number(roundsText),caps=tensorBackendCapabilities(),
  backends=caps.supported.filter(b=>b.startsWith("cpu-"));
if(!path||!Array.isArray(prompt)||!prompt.length||prompt.some(t=>!Number.isSafeInteger(t)||t<0)||
   !Number.isSafeInteger(rounds)||rounds<3||rounds>31||!["calibrate","compare","verify","forecast","forecast-calibrate"].includes(mode)||
   mode==="verify"&&!profilePath||!backends.length)throw Error("Usage: checkpoint.gguf [prompt token IDs] [rounds >=3] [calibrate|compare|verify|forecast|forecast-calibrate] [profile path]");
const median=a=>a.slice().sort((x,y)=>x-y)[Math.floor(a.length/2)];
const bits=a=>Buffer.from(a.buffer,a.byteOffset,a.byteLength);
const exact=(a,b,where)=>{if(!bits(a).equals(bits(b)))throw Error("FP32 bit mismatch: "+where);};
let seed=0x52c9ab;
const data=n=>Float32Array.from({length:n},()=>Math.fround(((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296-.5)*2));
function timed(fn){
  const cpu=process.cpuUsage(),start=performance.now();
  const value=fn(),wallNs=(performance.now()-start)*1e6,c=process.cpuUsage(cpu);
  return {value,wallNs:Math.max(1,wallNs),cpuNs:1000*(c.user+c.system)};
}
// Shared measurement for ordinary calibration and a forecast-nominated
// route. All routes receive identical inputs, rotated samples and the
// same reference check. The trial owns one output buffer, not a decoded
// weight replica for each engine.
function packedTrial(w,m){
  const [k,n]=w.shape,key=tensorDispatchKey("packed",m,k,n,w.format,0,w.storageBytes),
    input=data(m*k),reference=new Float32Array(m*n),out=new Float32Array(m*n),
    maxThreads=Math.max(1,Math.min(availableParallelism(),m===1?2:4,Math.floor(n/32))),
    ordinary=Math.max(1,Math.min(maxThreads,Math.floor(m*k*n/524288))),
    fallback={backend:backends.at(-1),threads:ordinary},
    threadChoices=[...new Set([1,Math.min(2,maxThreads),ordinary,maxThreads])],
    routes=backends.flatMap(backend=>threadChoices.map(threads=>({backend,threads}))),
    id=r=>r.backend+":"+r.threads;
  packedNativeTensorMatmul(w,input,reference,m,k,n,createTensorBackend("js"));
  const outputHash=createHash("sha256").update(bits(reference)).digest("hex");
  function measure(requested=routes){
    const candidates=requested.map(({backend,threads})=>{
      const executor=createTensorBackend(backend,{threads});
      return {backend,threads,execute(){
        executor.resetMetrics();packedNativeTensorMatmul(w,input,out,m,k,n,executor);
        return executor.report();
      },samples:[]};
    });
    let calls=0,checkedValues=0,wallNs=0,cpuNs=0;
    function trial(v,record){
      if(v.unavailable)return;
      const t=timed(v.execute);calls++;checkedValues+=reference.length;wallNs+=t.wallNs;cpuNs+=t.cpuNs;
      exact(reference,out,key+" "+id(v));
      if((t.value.maxPackedThreads??1)!==v.threads){v.unavailable=true;return;}
      if(record)v.samples.push({wallNs:t.wallNs,cpuNs:t.cpuNs,mismatches:0,work:m*k*n});
    }
    for(const v of candidates)trial(v,false);
    for(let r=0;r<rounds;r++)for(let j=0;j<candidates.length;j++)trial(candidates[(r+j)%candidates.length],true);
    const eligible=candidates.filter(v=>!v.unavailable&&v.samples.length===rounds);
    return {choices:eligible.map(v=>({backend:v.backend,threads:v.threads,wallNs:median(v.samples.map(t=>t.wallNs)),
      cpuNs:median(v.samples.map(t=>t.cpuNs)),samples:rounds})),
      samples:eligible.map(v=>({name:id(v),samples:v.samples})),calls,checkedValues,wallNs,cpuNs};
  }
  return {key,outputHash,routes,fallback,maxThreads,measure};
}
function calibrate(){
  const gguf=openNativeGGUF(path),cases=new Map(),experiments=[];
  try{
    const names=new Set(gguf.tensors.map(t=>t.name)),sources=["blk.0.attn_q.weight","blk.0.attn_k.weight","blk.0.attn_v.weight","blk.0.attn_output.weight",
      "blk.0.ffn_gate.weight","blk.0.ffn_up.weight","blk.0.ffn_down.weight"],
      classifier=names.has("output.weight")?"output.weight":"token_embd.weight";
    for(const name of [...sources,classifier]){
      const t=gguf.tensors.find(t=>t.name===name);
      if(!t||t.dimensions.length!==2)throw Error("Missing rank-two projection "+name);
      const [k,n]=t.dimensions,rows=name===classifier?[1]:[...new Set([1,prompt.length])];
      // Deduplicate matching physical layouts before reading any payload.
      const unmeasured=rows.filter(m=>!cases.has(tensorDispatchKey("packed",m,k,n,t.format,0,t.bytes)));
      if(!unmeasured.length)continue;
      const w=gguf.matrix(name);
      for(const m of unmeasured){
        const trial=packedTrial(w,m),{key,outputHash}=trial,{choices}=trial.measure();
        if(!choices.length)throw Error("No measured CPU choice");
        cases.set(key,{key,choices});
        experiments.push({name,key,outputHash,choices});
      }
    }
    gguf.assertUnchanged();
    return {profile:createTensorDispatchProfile(caps,[...cases.values()]),experiments};
  }finally{gguf.close();}
}
// A small local calibration grid derives physical coefficients from
// real compact checkpoint bytes. Held-out geometries never enter its
// fit. Forecast-calibrate measures a local frontier, expands missing
// alternatives in separate paired cohorts and confirms a nominee. Forecast adds
// an independent exhaustive control for measuring the shortcut itself.
function forecastCalibration(control){
  const gguf=openNativeGGUF(path),objective=process.env.GS_CODE_TENSOR_OBJECTIVE??"latency",
    metric=objective==="latency"?"wallNs":"cpuNs",training=[],targets=[],id=r=>r.backend+":"+r.threads;
  let calibrationCalls=0,calibrationValues=0,calibrationWallNs=0,calibrationCpuNs=0;
  try{
    const tensor=gguf.tensors.find(t=>t.name==="blk.0.attn_q.weight");
    if(!tensor||tensor.dimensions.length!==2||!tensor.format.startsWith("ggml-"))throw Error("Expected original compact query projection");
    const [k,width]=tensor.dimensions,align=n=>Math.floor(n/32)*32,full=align(width),
      trainColumns=[align(full/4),align(full/2),full];
    if(trainColumns[0]<128||new Set(trainColumns).size!==3)throw Error("Insufficient query projection calibration extent");
    for(const n of trainColumns){
      const w=gguf.matrix(tensor.name,{columns:[0,n]});
      for(const m of [2,8,16]){
        const trial=packedTrial(w,m),r=trial.measure();
        if(!r.choices.length)throw Error("No measured calibration route");
        training.push({key:trial.key,choices:r.choices});calibrationCalls+=r.calls;calibrationValues+=r.checkedValues;
        calibrationWallNs+=r.wallNs;calibrationCpuNs+=r.cpuNs;
      }
    }
    const calibration=createTensorDispatchProfile(caps,training),policy=createTensorDispatchPolicy(calibration,caps,{objective}),cases=[...training];
    for(const [m,n] of [[5,align(full*3/8)],[6,align(full*3/4)],[12,align(full*5/8)],[7,full]]){
      const w=gguf.matrix(tensor.name,{columns:[0,n]}),trial=packedTrial(w,m),
        forecast=policy.forecast(trial.key,trial.fallback,trial.maxThreads);
      const plan=planTensorForecastTrials(forecast,trial.routes,trial.fallback),
        full=planTensorForecastTrials({...forecast,status:"insufficient-support",estimates:[]},trial.routes,trial.fallback);
      function search(plan){
        let calls=0,checkedValues=0,wallNs=0,cpuNs=0;
        function measure(routes){
          const r=trial.measure(routes);
          calls+=r.calls;checkedValues+=r.checkedValues;wallNs+=r.wallNs;cpuNs+=r.cpuNs;
          return r;
        }
        const initial=measure(plan.routes),base=initial.samples.find(x=>x.name===plan.baseline);
        if(!base)throw Error("Ordinary calibration route unavailable");
        const availablePlan=plan.deferred.length?plan:{...plan,routes:plan.routes.filter(r=>initial.samples.some(s=>s.name===r.name))},
          assessment=assessTensorForecastTrials(availablePlan,initial.samples),cohorts=[initial.samples],
          confirmations=new Map(),validationHistory=[],rejected=new Set();
        let baselineChoices=initial.choices.filter(c=>id(c)===plan.baseline),expanded=false,cohortRanking;
        function confirm(name){
          if(name===plan.baseline)return {accepted:true,choices:baselineChoices,upper:Infinity};
          if(confirmations.has(name))return confirmations.get(name);
          const candidate=trial.routes.find(r=>id(r)===name),pair=measure([trial.fallback,candidate]),
            a=pair.samples.find(s=>s.name===plan.baseline),b=pair.samples.find(s=>s.name===name),
            validation=a&&b?rankTensorDispatchTrials(a.samples,[b],{objective}):null,
            accepted=validation?.selected===name;
          if(a)baselineChoices=pair.choices.filter(c=>id(c)===plan.baseline);
          const result={accepted,validation,choices:accepted?pair.choices:baselineChoices,
            upper:b?Math.max(...b.samples.map(s=>s[metric])):Infinity};
          confirmations.set(name,result);validationHistory.push({route:name,validation,accepted});
          if(!accepted)rejected.add(name);
          return result;
        }
        let selected=assessment.selected??plan.baseline,
          result=assessment.status==="expand"?null:confirm(selected);
        const needsExpansion=assessment.status==="expand"||plan.deferred.length&&
          (!result.accepted||selected!==plan.baseline&&result.upper>=assessment.deferredLowerNs*(1-plan.minGainBps/10000));
        if(needsExpansion){
          expanded=true;
          // Only deferred/missing routes and a new shared baseline are
          // measured. Compare relative costs within each actual cohort,
          // not raw times recorded under different host conditions.
          const missing=plan.routes.filter(r=>r.name!==plan.baseline&&!initial.samples.some(s=>s.name===r.name)),
            extra=[...plan.deferred,...missing];
          if(extra.length){
            const second=measure([trial.fallback,...extra]);
            if(!second.samples.some(s=>s.name===plan.baseline))throw Error("Expansion baseline unavailable");
            baselineChoices=second.choices.filter(c=>id(c)===plan.baseline);
            cohorts.push(second.samples);
          }
          cohortRanking=rankTensorDispatchCohorts(cohorts.map(c=>c.filter(t=>!rejected.has(t.name))),{baseline:plan.baseline,objective,minGainBps:plan.minGainBps});
          selected=cohortRanking.selected;result=confirm(selected);
        }
        if(!result.accepted){selected=plan.baseline;result={choices:baselineChoices,validation:result.validation};}
        return {assessment,validation:result.validation??null,validationHistory,selected,choices:result.choices,expanded,cohortRanking,
          calls,checkedValues,wallNs,cpuNs,initial};
      }
      const local=search(plan),cold=control?search(full):null;
      cases.push({key:trial.key,choices:local.choices});
      const ordinary=cold?.initial,best=ordinary?.choices.slice().sort((a,b)=>a[metric]-b[metric]||id(a).localeCompare(id(b)))[0],
        estimates=forecast.estimates.map(e=>{
          const actual=ordinary?.choices.find(c=>id(c)===id(e));
          return actual?{backend:e.backend,threads:e.threads,predictedNs:e.ns,actualNs:actual[metric],
            errorFactor:Math.max(e.ns/actual[metric],actual[metric]/e.ns),
            covered:actual[metric]>=e.lowerNs&&actual[metric]<=e.upperNs}:null;
        }).filter(Boolean);
      targets.push({key:trial.key,outputHash:trial.outputHash,forecast,fallback:trial.fallback,
        shortlist:plan,assessment:local.assessment,validation:local.validation,validationHistory:local.validationHistory,
        expanded:local.expanded,cohortRanking:local.cohortRanking,admitted:!!plan.deferred.length&&!local.expanded,
        selected:local.choices.find(c=>id(c)===local.selected),
        localCalls:local.calls,checkedValues:local.checkedValues,localWallNs:local.wallNs,localCpuNs:local.cpuNs,
        ...(cold?{coldCalls:cold.calls,coldCheckedValues:cold.checkedValues,coldWallNs:cold.wallNs,coldCpuNs:cold.cpuNs,coldBest:best,
          coldSelected:cold.choices.find(c=>id(c)===cold.selected),actual:ordinary.choices,estimates}:{})});
    }
    gguf.assertUnchanged();
    const profile=createTensorDispatchProfile(caps,cases);
    return {profile,report:{schema:"gs-code/native-physical-cost-experiment-v1",host:calibration.host,
      objective,tensor:tensor.name,originalShape:[k,width],format:tensor.format,rounds,
      calibrationProfile:calibration.identity,calibrationShapes:training.length,calibrationCalls,calibrationValues,calibrationWallNs,calibrationCpuNs,targets,
      profileIdentity:profile.identity,scope:"Original compact weights, held-out extents, local rotated numerical/cost validation. Kernel profile is not full-model latency evidence."}};
  }finally{gguf.close();}
}
function cohortProfiles(measured){
  const candidates=[{name:"local-kernels",profile:measured}],seen=new Set([measured.identity]);
  // A stable team across all contractions in a phase avoids expensive
  // OpenMP team resizing and models the shared memory-bandwidth regime.
  const modes=backends.filter(b=>b!=="cpu-scalar");
  for(const backend of modes.length?modes:backends)for(const [decode,prefill] of [[1,1],[2,2],[2,4]]){
    const cases=measured.cases.flatMap(entry=>{
      const shape=JSON.parse(entry.key),limit=shape[1]===1?decode:prefill;
      const choices=entry.choices.filter(c=>c.backend===backend&&c.threads<=limit).sort((a,b)=>b.threads-a.threads);
      return choices.length?[{key:entry.key,choices:[choices[0]]}]:[];
    });
    const profile=createTensorDispatchProfile(caps,cases);
    if(cases.length&&!seen.has(profile.identity)){seen.add(profile.identity);candidates.push({name:backend+":"+decode+"/"+prefill,profile});}
  }
  return candidates;
}
function tuneModel(measured,directory,verifyOnly=false){
  const {model}=importNativeGGUFLanguageModel(path),steps=4,
    alternate=prompt.slice();alternate[alternate.length-1]=(alternate.at(-1)+1)%model.config.vocabSize;
  const candidates=verifyOnly?[{name:"provided",profile:measured}]:cohortProfiles(measured),
    policies=[{name:"off"},...candidates],references=new Map(),prior=process.env.GS_CODE_TENSOR_DISPATCH_PROFILE,priorObjective=process.env.GS_CODE_TENSOR_OBJECTIVE;
  for(const c of candidates){c.file=join(directory,c.profile.identity+".json");writeFileSync(c.file,JSON.stringify(c.profile));}
  function run(policy,tokens){
    if(!policy.file)delete process.env.GS_CODE_TENSOR_DISPATCH_PROFILE;
    else process.env.GS_CODE_TENSOR_DISPATCH_PROFILE=policy.file;
    process.env.GS_CODE_TENSOR_OBJECTIVE="latency";
    const session=createNativeLanguageModelSession(model),outputs=[],generated=[],dispatch={},stepsMs=[];
    let calls=0,changes=0,input=tokens;
    const key=JSON.stringify(tokens),oracle=references.get(key),start=performance.now(),cpu=process.cpuUsage();
    for(let i=0;i<steps;i++){
      const t=performance.now(),r=session.step(input,{backend:"auto",execution:"prepared"});
      stepsMs.push(performance.now()-t);
      const m=r.metrics;
      for(const h of [m.embedding.hardware,m.head.hardware,...m.decoder.perLayer.flatMap(l=>[l.projection.hardware,l.feedForward.hardware])]){
        calls+=h.calibratedCalls??0;changes+=h.calibratedChanges??0;
        for(const [backend,count] of Object.entries(h.dispatch??{}))dispatch[backend]=(dispatch[backend]??0)+count;
      }
      outputs.push(r.data);const id=greedyNativeLanguageToken(r.data);generated.push(id);input=[id];
    }
    const wallNs=(performance.now()-start)*1e6,c=process.cpuUsage(cpu),cpuNs=(c.user+c.system)*1000;
    if(oracle){for(let i=0;i<steps;i++)exact(oracle.outputs[i],outputs[i],"model logits step "+i);if(JSON.stringify(oracle.generated)!==JSON.stringify(generated))throw Error("Greedy token mismatch");}
    else references.set(key,{outputs,generated});
    return {wallNs,cpuNs,stepsMs,dispatch,calibratedCalls:calls,calibratedChanges:changes,generated,
      elements:outputs.reduce((n,a)=>n+a.length,0),hash:createHash("sha256").update(Buffer.concat(outputs.map(bits))).digest("hex"),mismatches:0};
  }
  function measure(tokens,plans){
    for(const p of plans)run(p,tokens);
    const samples=Object.fromEntries(plans.map(p=>[p.name,[]]));
    for(let r=0;r<rounds;r++)for(let j=0;j<plans.length;j++){
      const policy=plans[(r+j)%plans.length];samples[policy.name].push(run(policy,tokens));
    }
    const ranking=rankTensorDispatchTrials(samples.off,plans.slice(1).map(p=>({name:p.name,samples:samples[p.name]})));
    const aggregate=Object.fromEntries(Object.entries(samples).map(([k,rows])=>[k,{medianMs:median(rows.map(x=>x.wallNs))/1e6,
      medianCpuMs:median(rows.map(x=>x.cpuNs))/1e6,samplesMs:rows.map(x=>x.wallNs/1e6),example:rows[0]}]));
    return {ranking,aggregate};
  }
  try{
    const training=measure(prompt,policies),winner=candidates.find(c=>c.name===training.ranking.selected);
    // The alternate prompt is never used to choose between trial variants.
    // It either admits the winner or returns to the existing baseline.
    const validation=winner?measure(alternate,[policies[0],winner]):null,
      admitted=winner&&validation?.ranking.selected===winner.name,
      selected=admitted?winner.profile:createTensorDispatchProfile(caps,[]);
    return {selected,model:{modelIdentity:model.identity,layerCount:model.layerCount,steps,trainingPrompt:prompt,heldOutPrompt:alternate,rounds,
      training,validation,selected:admitted?winner.name:"off",profileIdentity:selected.identity,
      scope:"Same checkpoint, prepared auto CPU backend, independent contexts, no memo or prefix reuse; rotated trials and separate held-out prompt."}};
  }finally{
    if(prior===undefined)delete process.env.GS_CODE_TENSOR_DISPATCH_PROFILE;else process.env.GS_CODE_TENSOR_DISPATCH_PROFILE=prior;
    if(priorObjective===undefined)delete process.env.GS_CODE_TENSOR_OBJECTIVE;else process.env.GS_CODE_TENSOR_OBJECTIVE=priorObjective;
  }
}
if(mode==="forecast"||mode==="forecast-calibrate"){
  const {profile,report}=forecastCalibration(mode==="forecast");
  if(profilePath)writeFileSync(profilePath,JSON.stringify(profile,null,2));
  console.log(JSON.stringify(mode==="forecast"?report:profile,null,2));
}else{
const measured=mode==="verify"?{profile:JSON.parse(readFileSync(profilePath,"utf8")),experiments:[]}:calibrate();
const directory=mkdtempSync(join(tmpdir(),"gs-dispatch-"));
try{
  if(!createTensorDispatchPolicy(measured.profile,caps).describe().compatible)throw Error("Cannot benchmark a profile measured on another host");
  const {selected,model}=tuneModel(measured.profile,directory,mode==="verify");
  if(mode==="calibrate")console.log(JSON.stringify(selected,null,2));
  else{
    if(profilePath&&mode==="compare")writeFileSync(profilePath,JSON.stringify(selected,null,2));
    console.log(JSON.stringify({host:measured.profile.host,measuredProfileIdentity:measured.profile.identity,profileIdentity:selected.identity,
      caseCount:measured.profile.cases.length,selectedCases:selected.cases.length,
      experiments:measured.experiments.map(e=>({...e,fastest:e.choices.slice().sort((a,b)=>a.wallNs-b.wallNs)[0]})),model},null,2));
  }
}finally{rmSync(directory,{recursive:true,force:true});}
}

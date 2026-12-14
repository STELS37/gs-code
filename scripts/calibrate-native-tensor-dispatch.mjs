// Calibrate existing exact kernel variants, then test the resulting
// physical policy on complete independent model contexts. No repacking.
import {createHash} from "node:crypto";
import {writeFileSync,readFileSync,mkdtempSync,rmSync} from "node:fs";
import {tmpdir,availableParallelism} from "node:os";
import {join} from "node:path";
import {createTensorBackend,tensorBackendCapabilities} from "../src/native-tensor-backend.mjs";
import {createTensorDispatchProfile,createTensorDispatchPolicy,tensorDispatchKey,rankTensorDispatchTrials} from "../src/native-tensor-dispatch.mjs";
import {openNativeGGUF} from "../src/native-tensor-gguf.mjs";
import {packedNativeTensorMatmul} from "../src/native-tensor-packed.mjs";
import {importNativeGGUFLanguageModel} from "../src/native-tensor-llm.mjs";
import {createNativeLanguageModelSession,greedyNativeLanguageToken} from "../src/native-language-model.mjs";

const [path,promptText="[785,6722,315,9625,374]",roundsText="5",mode="compare",profilePath]=process.argv.slice(2),
  prompt=JSON.parse(promptText),rounds=Number(roundsText),caps=tensorBackendCapabilities(),
  backends=caps.supported.filter(b=>b.startsWith("cpu-"));
if(!path||!Array.isArray(prompt)||!prompt.length||prompt.some(t=>!Number.isSafeInteger(t)||t<0)||
   !Number.isSafeInteger(rounds)||rounds<3||rounds>31||!["calibrate","compare","verify"].includes(mode)||
   mode==="verify"&&!profilePath||!backends.length)throw Error("Usage: checkpoint.gguf [prompt token IDs] [rounds >=3] [calibrate|compare|verify] [profile path]");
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
        const key=tensorDispatchKey("packed",m,k,n,w.format,0,w.storageBytes),input=data(m*k),reference=new Float32Array(m*n),out=new Float32Array(m*n),
          maxThreads=Math.max(1,Math.min(availableParallelism(),m===1?2:4,Math.floor(n/32))),
          threadChoices=[...new Set([1,Math.min(2,maxThreads),maxThreads])];
        // All measurements use the original, fully decoded mathematical
        // result of the existing JS packed reference as their oracle.
        packedNativeTensorMatmul(w,input,reference,m,k,n,createTensorBackend("js"));
        const variants=backends.flatMap(backend=>threadChoices.map(threads=>{
          const executor=createTensorBackend(backend,{threads});
          const execute=()=>{
            executor.resetMetrics();
            packedNativeTensorMatmul(w,input,out,m,k,n,executor);
            return executor.report();
          };
          return {backend,threads,execute,wall:[],cpu:[]};
        }));
        for(const v of variants){
          const report=v.execute();exact(reference,out,key+" warm "+v.backend);
          if((report.maxPackedThreads??1)!==v.threads)v.unavailable=true;
        }
        const eligible=variants.filter(v=>!v.unavailable);
        for(let r=0;r<rounds;r++)for(let j=0;j<eligible.length;j++){
          const v=eligible[(r+j)%eligible.length],t=timed(v.execute);
          exact(reference,out,key+" "+v.backend+":"+v.threads);
          if((t.value.maxPackedThreads??1)!==v.threads)v.unavailable=true;
          v.wall.push(t.wallNs);v.cpu.push(t.cpuNs);
        }
        const choices=eligible.filter(v=>!v.unavailable).map(v=>({backend:v.backend,threads:v.threads,wallNs:median(v.wall),cpuNs:median(v.cpu),samples:rounds}));
        if(!choices.length)throw Error("No measured CPU choice");
        cases.set(key,{key,choices});
        experiments.push({name,key,outputHash:createHash("sha256").update(bits(reference)).digest("hex"),choices});
      }
    }
    gguf.assertUnchanged();
    return {profile:createTensorDispatchProfile(caps,[...cases.values()]),experiments};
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

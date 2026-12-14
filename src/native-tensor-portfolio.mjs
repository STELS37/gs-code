// Whole-graph selection over existing exact execution routes. A batch
// is the unit of measurement and admission, including preparation,
// all result copies and within-batch reuse. No speculative production runs.
import {hashObject} from "./snapshot.mjs";
import {compileNativeTensor,createNativeTensorDenseAdmission,
  planNativeTensorPreparedExecution,prepareNativeTensorExecution,
  planNativeTensorLocalPlacement,prepareNativeTensorLocalPlacement,createNativeTensorMemo,serializeNativeTensorResult} from "./native-tensor.mjs";
import {tensorBackendCapabilities,nativeTensorThreadBudget} from "./native-tensor-backend.mjs";
import {tensorDispatchHost,configuredTensorDispatchPolicy,rankTensorDispatchTrials,replayTensorExecutionEvidence,tensorExecutionCaseId} from "./native-tensor-dispatch.mjs";
import {configuredNativeExecutionKnowledge,nativeExecutionEnvironment} from "./native-execution-knowledge.mjs";
import {nativeResources,createNativeResourcePool,quoteNativeWorkspace,reserveNativeWorkspace} from "./native-resources.mjs";
import {createNativeWorkCoordinator} from "./native-work.mjs";

const fail=m=>{throw Error("GS tensor portfolio: "+m);};
const schema="gs-code/native-tensor-batch-v1",protocol="whole-batch-quotient-v2";
const bytes=n=>{if(!Number.isSafeInteger(n)||n<0)fail("invalid byte extent");return n;};
const count=(n,min,max)=>{if(!Number.isSafeInteger(n)||n<min||n>max)fail("invalid measurement count");return n;};
const median=xs=>xs.slice().sort((a,b)=>a-b)[Math.floor(xs.length/2)];
const raw=a=>Buffer.from(a.buffer,a.byteOffset,a.byteLength);
const workCoordinator=createNativeWorkCoordinator();
const environment=()=>{const caps=tensorBackendCapabilities();return hashObject({
  runtime:nativeExecutionEnvironment(),host:tensorDispatchHost(caps).identity,wasm:caps.portable?.moduleHash??null,
  supported:caps.supported,threads:nativeTensorThreadBudget()??null,
  configuredThreads:process.env.GS_CODE_TENSOR_THREADS??null,dispatchProfile:configuredTensorDispatchPolicy(caps)?.describe()??null
});};
function exact(a,b){
  if(a.semanticHash!==b.semanticHash)return false;
  const names=Object.keys(a.outputs);
  return names.length===Object.keys(b.outputs).length&&names.every(n=>{
    const x=a.outputs[n],y=b.outputs[n];
    return y&&x.type===y.type&&x.shape.length===y.shape.length&&x.shape.every((v,i)=>v===y.shape[i])&&raw(x.data).equals(raw(y.data));
  });
}
function validateBatch(cases){
  if(!Array.isArray(cases)||!cases.length)fail("expected nonempty dense request batch");
  return cases.length;
}
export function createNativeTensorBatchPortfolio(source,{
  outputs,localPlacement,resources=nativeResources,knowledge=configuredNativeExecutionKnowledge(),
  workspaceCapacityBytes=Number.MAX_SAFE_INTEGER,memoBytes=4*1024*1024,
  samples=3,validationSamples=3,minGainBps=500
}={}){
  samples=count(samples,3,31);validationSamples=count(validationSamples,3,31);minGainBps=count(minGainBps,0,9999);
  bytes(workspaceCapacityBytes);bytes(memoBytes);
  const model=compileNativeTensor(source),admission=createNativeTensorDenseAdmission(model,outputs??localPlacement?.profile?.outputs),
    {demand}=admission,env=environment(),caps=tensorBackendCapabilities(),routes=[],rejected=[];
  // Bounded process-local decisions also work without a durable store.
  // They are cost receipts, not additional tensor payloads.
  const residentEvidence=new Map(),disqualified=new Map();let knowledgeErrors=0;
  function remember(map,key,value){
    map.delete(key);map.set(key,value);
    if(map.size>128)map.delete(map.keys().next().value);
  }
  const config=localPlacement===undefined?undefined:structuredClone(localPlacement);
  const addPrepared=(name,options,memo)=>{
    const execution={outputs:demand.outputs,...options,outputFormat:"f32"},
      plan=planNativeTensorPreparedExecution(model,{},execution),
      arenaBytes=plan.reservedArenaBytes,retentionBytes=memo?memoBytes:0,
      body={kind:"prepared",name,execution,layout:plan.layoutKey,arenaBytes,retentionBytes,memo:memo??null};
    const id=hashObject(body);
    routes.push({...body,id,plan});
  };
  addPrepared("prepared-auto",{backend:"auto"});
  addPrepared("prepared-auto-no-in-place",{backend:"auto",reuseBuffers:false,fuseAttention:"auto",reuseRows:true});
  if(demand.hasContractions){
    addPrepared("prepared-auto-no-row-reuse",{backend:"auto",reuseRows:false});
    // Compare the existing exact native projection with a compiled
    // whole-graph module and its host-dispatched counterpart.
    for(const backend of ["js",...caps.supported.filter(b=>b==="wasm-simd"||b==="wasm-hybrid")]){
      addPrepared("prepared-"+backend,{backend});
      if(backend.startsWith("wasm-"))addPrepared("prepared-"+backend+"-host",{backend,compileWasm:false});
    }
  }else if(caps.supported.includes("wasm-simd")){
    addPrepared("prepared-wasm-simd",{backend:"wasm-simd"});
  }
  const baseline=routes[0],unfused=planNativeTensorPreparedExecution(model,{},
    {outputs:demand.outputs,backend:"auto",fuseAttention:false,outputFormat:"f32"});
  if(unfused.layoutKey!==baseline.plan.layoutKey)addPrepared("prepared-auto-unfused",{backend:"auto",fuseAttention:false});
  if(memoBytes){
    addPrepared("prepared-auto-eager-memo",{backend:"auto"},"eager");
    addPrepared("prepared-auto-adaptive-memo",{backend:"auto"},"adaptive");
  }
  if(config){
    // The local plan is independently checked against its explicit
    // capacity. Runtime admission is for the complete batch below.
    const options={...config,outputs:demand.outputs,resources:false},
      plan=planNativeTensorLocalPlacement(model,options);
    if(plan.status==="planned"){
      const body={kind:"placement",name:"measured-placement",profile:config.profile?.identity??null,
        placementHash:plan.evidence.placementHash,arenaBytes:plan.local.arenaBytes,retentionBytes:0};
      routes.push({...body,id:hashObject(body),plan,options});
    }else rejected.push({name:"measured-placement",reason:plan.status});
  }
  const referencePlan=planNativeTensorPreparedExecution(model,{},
    {outputs:demand.outputs,backend:"js",reuseBuffers:false,fuseAttention:false,reuseRows:false,outputFormat:"f32"}),
    reference={kind:"prepared",name:"reference",id:hashObject(["reference",referencePlan.layoutKey]),plan:referencePlan,
      execution:{outputs:demand.outputs,backend:"js",reuseBuffers:false,fuseAttention:false,reuseRows:false,outputFormat:"f32"},
      arenaBytes:referencePlan.reservedArenaBytes,retentionBytes:0};
  const workspace=(route,length)=>bytes(route.arenaBytes+route.retentionBytes+bytes(demand.outputBytes*length)),
    context=(batch,route)=>({key:batch.key,choices:[baseline.id,route.id],objective:"latency",samples,validationSamples,minGainBps});
  function admit(cases){
    const batch=admission.snapshotBatch(cases),length=batch.cases.length;
    // A unique demanded input proves every complete binding is unique.
    // This ordinary path needs no tuple interning or result map.
    let representatives,uniqueRequests=length,partialReuse=length>1&&batch.repeated;
    if(length>1&&!batch.pattern.some(p=>p.every((v,i)=>v===i))){
      // Admission already proved exact input equivalence. Reuse its
      // class IDs rather than comparing tensor payloads again.
      const classes=new Map(),unique=[];
      representatives=Array.from({length},(_,i)=>{
        const key=batch.pattern.map(p=>p[i]).join(",");
        const representative=classes.get(key);
        if(representative!==undefined)return representative;
        classes.set(key,i);unique.push(i);return i;
      });
      uniqueRequests=unique.length;
      // Memo candidates address reuse BETWEEN distinct evaluations.
      partialReuse=uniqueRequests>1&&batch.pattern.some(p=>new Set(unique.map(i=>p[i])).size<uniqueRequests);
    }
    return {...batch,representatives,uniqueRequests,partialReuse,
      key:hashObject({schema,protocol,graph:model.semanticHash,outputs:demand.outputs,environment:env,
        length,pattern:batch.pattern,exceptional:batch.exceptional})};
  }
  const eligible=batch=>routes.filter(r=>!r.memo||batch.partialReuse);
  const snapshotBytes=length=>bytes(demand.inputBytes*length);
  function checkEnvironment(){if(environment()!==env)fail("execution environment changed");}
  function quote(route,length){
    const extent=workspace(route,length);
    if(extent>workspaceCapacityBytes)return {bytes:extent,feasible:false,reason:"workspace-capacity"};
    return quoteNativeWorkspace(resources,extent);
  }
  function execute(route,batch,{optional=false,allowance=Infinity}={}){
    const extent=workspace(route,batch.cases.length);
    if(extent>workspaceCapacityBytes)return {status:"deferred",reason:"workspace-capacity"};
    const lease=reserveNativeWorkspace(resources,"tensor-batch-workspace",extent,{maxEvictedUtilityNs:optional?0:allowance});
    if(lease.status!=="reserved")return lease;
    // Suballocate under the parent lease. A transient arena is reused
    // within the batch and reclaimed at its boundary, not retained once
    // per losing candidate. The global pool accounts this memory once.
    let child,memo;
    const started=performance.now(),cpuStart=process.cpuUsage();
    try{
      let prepared;
      if(route.kind==="prepared"){
        child=createNativeResourcePool({maxBytes:route.arenaBytes+route.retentionBytes});
        if(route.memo)memo=createNativeTensorMemo({policy:route.memo,maxBytes:route.retentionBytes,resources:child});
        prepared=prepareNativeTensorExecution(model,{}, {...route.execution,resources:child,memo});
        if(optional&&prepared.describe().backend!==route.plan.backend)return {status:"deferred",reason:"backend-fallback"};
      }else{
        prepared=prepareNativeTensorLocalPlacement(model,route.options);
        if(prepared.describe().evidence.placementHash!==route.placementHash)fail("placement route changed");
      }
      const results=[];
      let kernels=0,products=0,eliminated=0,hits=0,transferBytes=0,peakResident=0,reuses=0,requestProducts=0;
      for(const [i,input] of batch.cases.entries()){
        const source=batch.representatives?.[i]??i;
        // Keep the independent unoptimized verification path exhaustive.
        // Every production route executes the same exact request quotient.
        if(route!==reference&&source!==i){
          const prior=results[source],copies=new Map();
          const outputs=Object.fromEntries(Object.entries(prior.outputs).map(([name,o])=>{
            if(!copies.has(o.data))copies.set(o.data,o.data.slice());
            return [name,{...o,data:copies.get(o.data)}];
          }));
          const avoided=(prior.metrics.matmulScalarProducts??0)+(prior.metrics.memo?.scalarProductsEliminated??0)+
            (prior.metrics.rowReuse?.scalarProductsEliminated??0);
          requestProducts+=avoided;eliminated+=avoided;reuses++;
          results.push({schema:prior.schema,semanticHash:prior.semanticHash,outputs,metrics:{kernelCalls:0,
            ...(route.kind==="prepared"?{matmulScalarProducts:0}:{}),
            batchReuse:{sourceIndex:source,outputCopyBytes:demand.outputBytes}}});
          continue;
        }
        const r=prepared.run(input,{outputFormat:"f32",memo});
        const m=r.metrics;
        if(route.kind==="prepared"&&m.prepared.reservedArenaBytes>route.arenaBytes)fail("prepared arena exceeded its plan");
        if(route.kind==="placement"&&m.devicePlacement.placementHash!==route.placementHash)fail("placement changed during batch");
        results.push(r);kernels+=m.kernelCalls??0;products+=m.matmulScalarProducts??0;
        eliminated+=(m.memo?.scalarProductsEliminated??0)+(m.rowReuse?.scalarProductsEliminated??0);
        hits+=m.memo?.hits??0;transferBytes+=m.devicePlacement?.transferBytes??0;
        if(child)peakResident=Math.max(peakResident,child.stats().estimatedBytes);
      }
      // Include teardown in the measured batch lifetime.
      memo?.close();memo=undefined;child?.setBudget(0);child=undefined;
      const cpu=process.cpuUsage(cpuStart),wallNs=Math.max(1,Math.round((performance.now()-started)*1e6));
      return {status:"executed",results,receipt:{wallNs,cpuNs:(cpu.user+cpu.system)*1000,work:batch.cases.length},
        metrics:{route:route.name,routeId:route.id??null,workspaceBytes:extent,workspace:lease.quote,
          kernelCalls:kernels,matmulScalarProducts:route.kind==="prepared"?products:null,scalarProductsEliminated:eliminated,
          memoHits:hits,requestEvaluations:batch.cases.length-reuses,requestReuses:reuses,
          requestScalarProductsEliminated:route.kind==="prepared"?requestProducts:null,
          explicitDomainTransferBytes:route.kind==="placement"?transferBytes:null,peakResidentBytes:peakResident}};
    }finally{memo?.close();child?.setBudget(0);lease.release();}
  }
  function localLookup(ctx){
    const local=residentEvidence.get(tensorExecutionCaseId(ctx));
    if(local){
      const age=Date.now()-local.recordedAtMs;
      return {...local,expired:age<0||age>=24*60*60*1000};
    }
  }
  function lookupMany(contexts){
    let saved;
    if(knowledge!==false)try{
      saved=knowledge.lookupMany?knowledge.lookupMany(contexts):contexts.map(ctx=>knowledge.lookup(ctx));
    }catch{knowledgeErrors++;}
    return residentEvidence.size?contexts.map((ctx,i)=>saved?.[i]??localLookup(ctx)):saved??contexts.map(()=>undefined);
  }
  const safeLookup=ctx=>lookupMany([ctx])[0];
  function qualifyKey(batch,route){return batch.key+":"+route.id;}
  function allowed(batch,route){return !disqualified.has(qualifyKey(batch,route));}
  function rank(batch){
    const available=eligible(batch),observations=new Map(),baselines=[],
      comparable=available.slice(1).filter(route=>allowed(batch,route)),
      receipts=lookupMany(comparable.map(route=>context(batch,route)));
    for(const [i,route] of comparable.entries()){
      const saved=receipts[i];
      if(!saved||saved.expired)continue;
      const decision=saved.decision,trial=decision.candidates.find(c=>c.route===route.id),validation=decision.validation;
      if(!trial||!Number.isFinite(decision.baselineNs)||decision.baselineNs<=0)continue;
      baselines.push(validation?.baseline>0?validation.baseline:decision.baselineNs);
      if(decision.selected===route.id&&decision.stage==="validated"&&validation?.accepted&&validation.baseline>0){
        // Require both independent phases. Compare conservative ratios
        // to a common baseline, rather than raw times from different pairs.
        observations.set(route.id,{id:saved.id,ratio:Math.max(trial.costNs/decision.baselineNs,validation.cost/validation.baseline),decision});
      }
    }
    const baselineNs=baselines.length?median(baselines):null;
    const rows=available.map(route=>{
      const q=allowed(batch,route)?quote(route,batch.cases.length):
        {bytes:workspace(route,batch.cases.length),feasible:false,reason:"raw-f32-mismatch"},observed=observations.get(route.id),
        costNs=route===baseline?baselineNs:observed&&baselineNs!==null?observed.ratio*baselineNs:null;
      return {route,quote:q,costNs,objectiveNs:costNs===null?null:costNs+(q.evictedUtilityNs??0),evidence:observed?.id};
    });
    const measured=rows.filter(r=>r.quote.feasible&&r.costNs!==null).sort((a,b)=>a.objectiveNs-b.objectiveNs||a.quote.bytes-b.quote.bytes||a.route.id.localeCompare(b.route.id));
    const ordinary=rows.find(r=>r.route===baseline&&r.quote.feasible);
    // An unmeasured alternative is not a speed claim. It can still
    // supply an exact memory-feasible execution when the baseline cannot.
    const fallback=rows.filter(r=>r.quote.feasible).sort((a,b)=>(a.quote.evictedUtilityNs??0)-(b.quote.evictedUtilityNs??0)||a.quote.bytes-b.quote.bytes);
    let selected=measured[0]??ordinary??fallback[0];
    // If an actual comparison disproved raw parity of the ordinary
    // route, never use an unqualified fallback for this same case.
    if(!allowed(batch,baseline)){
      const q=quote(reference,batch.cases.length),r={route:reference,quote:q,costNs:null,objectiveNs:null};
      rows.push(r);selected=q.feasible?r:undefined;
    }
    return {selected,baselineNs,rows};
  }
  function report(batch,ranking){
    return {schema,semanticHash:model.semanticHash,caseKey:batch.key,requests:batch.cases.length,uniqueRequests:batch.uniqueRequests,
      inputRecurrence:batch.pattern,numericClass:batch.exceptional,selected:ranking.selected?.route.name??null,
      selection:ranking.selected?.evidence?"validated-whole-batch":ranking.selected?.route===baseline?"baseline":ranking.selected?.route===reference?"semantic-reference":ranking.selected?"memory-fallback":"unavailable",
      baselineNs:ranking.baselineNs,knowledgeErrors,routes:ranking.rows.map(r=>({name:r.route.name,id:r.route.id,
        arenaBytes:r.route.arenaBytes,retentionBytes:r.route.retentionBytes,workspace:r.quote,
        costNs:r.costNs,objectiveNs:r.objectiveNs,evidence:r.evidence??null})),rejected:[...rejected]};
  }
  function run(cases){
    checkEnvironment();const length=validateBatch(cases),lease=reserveNativeWorkspace(resources,"tensor-batch-input",snapshotBytes(length));
    if(lease.status!=="reserved")fail("batch input admission: "+lease.reason);
    try{
      const batch=admit(cases);lease.shrink(batch.inputBytes);
      const ranking=rank(batch),selected=ranking.selected;
      if(!selected)fail("no admitted tensor batch route");
      const actual=execute(selected.route,batch,{allowance:selected.quote.evictedUtilityNs??Infinity});
      if(actual.status!=="executed")fail("batch workspace admission: "+actual.reason);
      return {...report(batch,ranking),results:actual.results,measurement:actual.receipt,metrics:{...actual.metrics,
        admittedInputBytes:batch.inputBytes,inputSnapshotBytesAvoided:snapshotBytes(length)-batch.inputBytes}};
    }finally{lease.release();}
  }
  async function tune(cases,validationCases,{fresh=false,work=workCoordinator}={}){
    const researchStart=performance.now();
    checkEnvironment();const length=validateBatch(cases);
    if(validateBatch(validationCases)!==length)fail("validation batch length differs");
    // Snapshot both datasets before yielding to CPU admission. Optional
    // research may defer rather than displace a measured useful cache.
    const extent=bytes(2*snapshotBytes(length)+2*demand.outputBytes*length),
      lease=reserveNativeWorkspace(resources,"tensor-batch-trial-inputs",extent,{maxEvictedUtilityNs:0});
    if(lease.status!=="reserved")return {status:"deferred",reason:lease.reason,workspace:lease.quote};
    try{
      const batch=admit(cases),validation=admit(validationCases);
      lease.shrink(bytes(batch.inputBytes+validation.inputBytes+2*demand.outputBytes*length));
      if(batch.key!==validation.key||batch.content===validation.content)fail("expected distinct validation values with matching recurrence");
      const attempt=await work.tryCompute(()=>{
        checkEnvironment();
        const results=[],available=eligible(batch).slice(1),receipts=lookupMany(available.map(route=>context(batch,route))),
          pending=available.filter((route,i)=>{
          const saved=receipts[i];
          if(!fresh&&allowed(batch,route)&&saved&&!saved.expired){results.push({route:route.name,status:"reused",id:saved.id,decision:saved.decision});return false;}
          return true;
        });
        if(!pending.length)return {status:"reused",trials:results,selection:report(batch,rank(batch))};
        // Independent unoptimized reference on both supplied batches.
        const expected=execute(reference,batch,{optional:true}),heldOut=execute(reference,validation,{optional:true});
        if(expected.status!=="executed"||heldOut.status!=="executed")return {status:"deferred",reason:"reference-workspace",trials:results};
        let checkedValues=0,measurements=0;
        const trial=(route,data,ref)=>{
          let r;
          try{r=execute(route,data,{optional:true});}
          catch(error){return {reason:"execution-error",failedRoute:route.name,message:String(error.message??error)};}
          if(r.status!=="executed")return {reason:r.reason??"workspace"};
          for(let i=0;i<r.results.length;i++){
            if(!exact(r.results[i],ref.results[i])){
              remember(disqualified,qualifyKey(batch,route),true);
              return {reason:"raw-f32-mismatch",failedRoute:route.name};
            }
            checkedValues+=Object.values(r.results[i].outputs).reduce((n,o)=>n+o.data.length,0);
          }
          return {receipt:{...r.receipt,mismatches:0}};
        };
        function paired(route,data,ref,rounds){
          const pair=[baseline,route],rows=[[],[]];
          // Warm complete batches separately. Their resources are
          // reclaimed before the next route, including all memo state.
          for(const r of pair){const warm=trial(r,data,ref);if(!warm.receipt)return warm;}
          for(let i=0;i<rounds;i++)for(let j=0;j<2;j++){
            const index=(i+j)%2,r=trial(pair[index],data,ref);
            if(!r.receipt)return r;
            rows[index].push(r.receipt);measurements++;
          }
          return {rows};
        }
        for(const route of pending){
          const ctx=context(batch,route),prior=safeLookup(ctx);
          const fit=[baseline,route].every(r=>{
            const q=quote(r,length);return q.feasible&&(q.evictedUtilityNs??0)===0;
          });
          if(!fit){results.push({route:route.name,status:"deferred",reason:"workspace"});continue;}
          const first=paired(route,batch,expected,samples);
          if(!first.rows){results.push({route:route.name,status:"rejected",reason:first.reason,failedRoute:first.failedRoute,message:first.message});continue;}
          const nominated=rankTensorDispatchTrials(first.rows[0],[{name:route.id,samples:first.rows[1]}],{minGainBps}).selected;
          // Always qualify held-out values, including a slower candidate.
          const second=nominated?paired(route,validation,heldOut,validationSamples):trial(route,validation,heldOut);
          if(nominated?!second.rows:!second.receipt){results.push({route:route.name,status:"rejected",reason:second.reason,failedRoute:second.failedRoute,message:second.message});continue;}
          disqualified.delete(qualifyKey(batch,route));
          disqualified.delete(qualifyKey(batch,baseline));
          const evidence={context:ctx,measurements:first.rows,validation:nominated?{route:route.id,samples:second.rows}:null},
            decision=replayTensorExecutionEvidence(evidence);
          let saved={status:"unrecorded"};
          if(knowledge!==false)try{saved=knowledge.record(evidence,prior?.id);}catch{knowledgeErrors++;saved={status:"store-error"};}
          const localId=saved.id??hashObject(evidence);
          if(saved.status!=="conflict")remember(residentEvidence,tensorExecutionCaseId(ctx),{id:localId,recordedAtMs:Date.now(),decision:structuredClone(decision)});
          results.push({route:route.name,status:saved.status,id:localId,decision});
        }
        return {status:"measured",trials:results,checkedValues,measurements,selection:report(batch,rank(batch))};
      });
      if(!attempt.ran)return {status:"deferred",reason:attempt.reason??"compute-busy"};
      const result=attempt.value,researchMs=performance.now()-researchStart,
        winner=result.selection?.routes.find(r=>r.name===result.selection.selected),
        saving=winner?.objectiveNs!==null&&Number.isFinite(winner?.objectiveNs)&&Number.isFinite(result.selection?.baselineNs)?
          result.selection.baselineNs-winner.objectiveNs:0;
      return {...result,researchMs,breakEvenBatches:result.status==="measured"&&saving>0?Math.ceil(researchMs*1e6/saving):null};
    }finally{lease.release();}
  }
  return Object.freeze({run,tune,describe:()=>({schema,semanticHash:model.semanticHash,environment:env,protocol,
    outputs:[...demand.outputs],inputBytes:demand.inputBytes,outputBytes:demand.outputBytes,
    routes:routes.map(r=>({id:r.id,name:r.name,arenaBytes:r.arenaBytes,retentionBytes:r.retentionBytes})),rejected:[...rejected]})});
}

// Common CLI/MCP boundary. JSON options select only the existing measured
// routes; resource pools, work coordinators and evidence stores are local
// capabilities supplied by the embedding runtime, never by request data.
export async function runNativeTensorBatchRequest(source,request,{resources=nativeResources,
  knowledge=configuredNativeExecutionKnowledge(),work=workCoordinator}={}){
  if(!request||typeof request!=="object"||Array.isArray(request)||!["describe","tune","run"].includes(request.op)||
    Object.keys(request).some(k=>!["op","cases","validationCases","options","fresh"].includes(k)))fail("invalid batch request");
  const options=request.options??{},keys=["outputs","localPlacement","workspaceCapacityBytes","memoBytes","samples","validationSamples","minGainBps"];
  if(!options||typeof options!=="object"||Array.isArray(options)||Object.keys(options).some(k=>!keys.includes(k)))fail("invalid batch options");
  if(options.localPlacement!==undefined){
    const p=options.localPlacement;
    if(!p||typeof p!=="object"||Array.isArray(p)||!p.profile||
      Object.keys(p).some(k=>!["profile","hostCapacityBytes","linearCapacityBytes","workspaceCapacityBytes","maxStates"].includes(k)))fail("invalid batch placement profile");
  }
  if(request.fresh!==undefined&&typeof request.fresh!=="boolean")fail("invalid fresh timing option");
  const portfolio=createNativeTensorBatchPortfolio(source,{...options,resources,knowledge});
  if(request.op==="describe"){
    if(request.cases!==undefined||request.validationCases!==undefined||request.fresh!==undefined)fail("describe does not execute a batch");
    return portfolio.describe();
  }
  if(request.op==="tune")return portfolio.tune(request.cases,request.validationCases,{fresh:request.fresh,work});
  if(request.validationCases!==undefined||request.fresh!==undefined)fail("validation belongs to explicit tuning");
  // Dense kernels are synchronous and use one cooperative CPU lane.
  // Input arrays at this boundary belong to the parsed request.
  const attempt=await work.computeGroup(1,(_granted,permit)=>{
    const result=portfolio.run(request.cases);
    return {...result,results:result.results.map(serializeNativeTensorResult),computeAdmission:permit};
  },{kind:"tensor-batch"});
  return attempt.value;
}

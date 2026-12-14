// One lifecycle cost selector for qualified exact routes. No replay of
// production requests, no process-wide thread mutation and no approximation.
import {availableParallelism} from "node:os";
import {createTensorExecutionFeedback,tensorDispatchHost,configuredTensorDispatchPolicy} from "./native-tensor-dispatch.mjs";
import {tensorBackendCapabilities,nativeTensorThreadBudget,withNativeTensorThreadBudget} from "./native-tensor-backend.mjs";
import {nativeResources} from "./native-resources.mjs";
import {createNativeWorkCoordinator} from "./native-work.mjs";
import {nativeExecutionEnvironment} from "./native-execution-knowledge.mjs";
import {hashObject} from "./snapshot.mjs";
const inferenceWork=createNativeWorkCoordinator();
const fail=m=>{throw Error("GS pipeline feedback: "+m);};
const size=n=>Number.isSafeInteger(n)&&n>=0;
const positive=n=>size(n)&&n>0;
const band=n=>n>0?Math.floor(Math.log2(n)):-1;
const routeId=r=>JSON.stringify([r.prefetchBytes,r.prefetchDepth,r.prefetchRequests,r.threads]);
function parallelBackend(backend,caps){
  return caps.supported.some(b=>b.startsWith("cpu-"))&&["auto","cpu-scalar","cpu-avx2","cpu-avx512","wasm-hybrid"].includes(backend);
}
function requestedThreads(scope,route,caps){
  if(!parallelBackend(scope.backend??"auto",caps))return 1;
  const configured=process.env.GS_CODE_TENSOR_THREADS,ordinary=configured===undefined?(scope.tokens===1?2:4):Number(configured);
  if(!positive(ordinary))fail("invalid tensor thread configuration");
  return Math.min(availableParallelism(),ordinary,nativeTensorThreadBudget()??Infinity,route.threads??Infinity);
}
export function nativePipelineRoutes({maxBytes=64*1024*1024,maxDepth=2,maxRequests=32,maxThreads,objective="latency"}={},
  {layerCount,tokens,backend="auto",caps=tensorBackendCapabilities(),resources=nativeResources}={}){
  if(![maxBytes,maxDepth,maxRequests,layerCount].every(size)||maxThreads!==undefined&&!positive(maxThreads)||!["latency","cpu-time"].includes(objective))
    fail("invalid route budget");
  const env=process.env.GS_CODE_TENSOR_THREADS,configured=env===undefined?undefined:Number(env),outer=nativeTensorThreadBudget();
  if(configured!==undefined&&!positive(configured))fail("invalid tensor thread configuration");
  const ceiling=Math.min(availableParallelism(),configured??Infinity,outer??Infinity,maxThreads??Infinity);
  // The baseline retains the ordinary shape-dependent kernel heuristic.
  // Additional caps may reduce, but never increase, its parallelism.
  const explicitCap=maxThreads===undefined?outer??null:ceiling,
    canThread=parallelBackend(backend,caps),
    economy=Math.max(1,Math.floor(Math.min(ceiling,configured??(tokens===1?2:4))/2)),
    depth=Math.min(maxDepth,Math.max(0,layerCount-1)),
    budget=resources===false?maxBytes:Math.min(maxBytes,Math.max(0,resources.budget()-resources.stats().estimatedBytes)),
    routes=new Map();
  function add(prefetchBytes,prefetchDepth,threads){
    const r=Object.freeze({prefetchBytes,prefetchDepth,prefetchRequests:prefetchBytes?maxRequests:0,threads});
    routes.set(routeId(r),r);
  }
  add(0,0,explicitCap);
  if(canThread&&Math.min(ceiling,configured??(tokens===1?2:4))>economy)add(0,0,economy);
  if(budget&&depth&&maxRequests){
    add(Math.max(1,Math.floor(budget/2)),1,explicitCap);
    add(budget,depth,explicitCap);
    if(canThread&&Math.min(ceiling,configured??(tokens===1?2:4))>economy)add(budget,depth,economy);
  }
  return {routes:[...routes.values()],objective,budget,ceiling};
}
export function createNativePipelineFeedback({resources=nativeResources,feedbackOptions,work=inferenceWork,knowledge,modelRevision,layout}={}){
  const feedback=createTensorExecutionFeedback({...feedbackOptions,...(knowledge&&modelRevision?{knowledge}:{})});
  let serial=0,active=0,discarded=0;
  // Mark other execution on this model while a measured request is suspended.
  // Background contention outside the model remains part of the host cost.
  function invalidate(){serial++;}
  function enter(){const overlap=active>0;active++;return {serial:++serial,overlap};}
  function leave(){active--;}
  async function run(scope,policy,execute){
    const caps=tensorBackendCapabilities(),{routes,objective}=nativePipelineRoutes(policy,{...scope,caps,resources}),
      host=tensorDispatchHost(caps),pool=resources===false?null:resources.stats(),coordination=work.stats(),
      regime={...(knowledge&&modelRevision?{environment:nativeExecutionEnvironment(),layout:layout??null}:{}),
        coordination:{enabled:coordination.enabled,mode:coordination.mode,slots:coordination.maxConcurrent,
          ioSlots:coordination.maxConcurrentIO,waitMs:coordination.waitBudgetMs},
        layers:scope.layerCount,language:scope.language,
        contextBand:band(scope.contextLength+1),backend:scope.backend,logits:scope.logits,
        tileColumns:scope.tileColumns,groupTokens:scope.groupTokens,
        host:host.identity,supported:caps.supported,profile:["auto","wasm-hybrid"].includes(scope.backend)?configuredTensorDispatchPolicy(caps)?.describe()??null:null,
        environmentThreads:process.env.GS_CODE_TENSOR_THREADS??null,outerThreads:nativeTensorThreadBudget()??null,
        resourceBudget:pool?.maxBytes??null,headroomBand:pool?band(Math.max(0,pool.maxBytes-pool.estimatedBytes)):null,
        cacheCapacity:scope.cacheCapacity,cachePolicy:scope.cachePolicy,residentBand:band(scope.residentBytes),
        resident:scope.residentBytes>0},
      key=JSON.stringify({...regime,tokens:scope.tokens,...(knowledge&&modelRevision?{modelRevision}:{}),costGeometry:scope.costGeometry??null}),
      affinity=knowledge&&modelRevision&&scope.costGeometry?{
        family:hashObject(["gs-code/streaming-language-cost-v1",scope.costGeometry,regime,band(scope.tokens)]),
        subject:modelRevision}:undefined;
    const choices=routes.map(routeId),ticket=feedback.acquire(key,choices,objective,affinity),route=routes[choices.indexOf(ticket.route)],
      requested=requestedThreads(scope,route,caps),activity=enter(),queued=performance.now();
    try{
      const attempt=await work.computeGroup(requested,async(granted,permit)=>{
        const started=performance.now(),cpuStart=process.cpuUsage();
        const headroom=resources===false?route.prefetchBytes:Math.max(0,resources.budget()-resources.stats().estimatedBytes);
        const prefetchBytes=Math.min(route.prefetchBytes,headroom);
        const actual=Object.freeze({...route,threads:Math.min(requested,granted),prefetchBytes,
          ...(prefetchBytes?{}:{prefetchDepth:0,prefetchRequests:0})});
        const result=await withNativeTensorThreadBudget(actual.threads,()=>execute(actual));
        const cpu=process.cpuUsage(cpuStart),receipt={wallNs:Math.max(1,(performance.now()-started)*1e6),cpuNs:(cpu.user+cpu.system)*1000,work:scope.tokens};
        const reason=activity.overlap||serial!==activity.serial?"overlapping-model-execution":
          granted<requested||actual.prefetchBytes!==route.prefetchBytes?"resource-constrained-route":
          !permit.coordinated&&work.stats().enabled?"cpu-admission-bypass":
          result.metrics?.prefetch?.deferredReads>0?"storage-admission-deferred":undefined;
        const measurement=reason?(discarded++,{...ticket,...receipt,discarded:reason}):feedback.observe(ticket,receipt);
        return {...result,metrics:{...result.metrics,pipeline:{...measurement,configuration:actual,requestedConfiguration:route,
          permit,admissionMs:started-queued,candidates:routes,
          scope:"live whole-step cost; context and residency bands, not identical-input timing"}}};
      },{kind:"tensor-inference"});
      return attempt.value;
    }finally{leave();}
  }
  // Explicit async read-ahead and adaptive execution share one CPU
  // admission path. Required requests retain exact execution on fallback.
  async function runExact(scope,execute){
    const requested=requestedThreads(scope,{},tensorBackendCapabilities()),queued=performance.now();enter();
    try{
      return (await work.computeGroup(requested,async(granted,permit)=>{
        const admissionMs=performance.now()-queued,threads=Math.min(requested,granted);
        const result=await withNativeTensorThreadBudget(threads,execute);
        return {...result,metrics:{...result.metrics,computeAdmission:{permit,threads,admissionMs}}};
      },{kind:"tensor-inference"})).value;
    }finally{leave();}
  }
  return Object.freeze({run,runExact,enter,leave,invalidate,describe:()=>({...feedback.describe(),discarded,active,coordination:work.stats()})});
}

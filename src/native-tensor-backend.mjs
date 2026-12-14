// Optional hardware kernels. The graph and numerical contract never depend
// on an installed compiler or a specific host instruction set.
import {createRequire} from "node:module";
import {readFileSync,existsSync} from "node:fs";
import {createHash} from "node:crypto";
import {fileURLToPath} from "node:url";
import {availableParallelism} from "node:os";
import {AsyncLocalStorage} from "node:async_hooks";
// A request-local cap, not a process environment mutation. Nested callers
// can lower the cap but cannot enlarge an enclosing working budget.
const threadScope=new AsyncLocalStorage();
export function nativeTensorThreadBudget(){return threadScope.getStore();}
export function withNativeTensorThreadBudget(threads,execute){
  if(threads!==undefined&&(!Number.isSafeInteger(threads)||threads<1)||typeof execute!=="function")throw Error("GS invalid tensor thread scope");
  const prior=nativeTensorThreadBudget();
  if(threads===undefined)return execute();
  return threadScope.run(Math.min(threads,prior??threads),execute);
}

import {nativeTensorSimdCapability,createNativeTensorSimdArena} from "./native-tensor-simd.mjs";
import {configuredTensorDispatchPolicy,tensorDispatchKey} from "./native-tensor-dispatch.mjs";
export const tensorCpuSource=new URL("./native-tensor-cpu.c",import.meta.url);
export const tensorCpuArtifact=new URL("../node_modules/.cache/gs-code/tensor-cpu.node",import.meta.url);
export const tensorCpuFlags=Object.freeze(["-std=c11","-O3","-fPIC","-shared","-fno-fast-math","-ffp-contract=off","-fno-tree-vectorize","-fexcess-precision=standard","-fopenmp"]);
export function tensorCpuBuildId(){
  return createHash("sha256").update(readFileSync(tensorCpuSource)).update(JSON.stringify([process.platform,process.arch,tensorCpuFlags,"gs-cpu-v1"])).digest("hex");
}
const require=createRequire(import.meta.url);
// Only backends created here may receive the private packed payload.
const packedDispatch=new WeakMap();
function sealBackend(api){packedDispatch.set(api,api.packedMatmul);return Object.freeze(api);}
export function dispatchPackedTensorMatmul(backend,...args){
  const execute=packedDispatch.get(backend);
  if(!execute)throw new Error("GS invalid packed tensor backend");
  return execute(...args);
}
const modes=Object.freeze({"cpu-scalar":0,"cpu-avx2":1,"cpu-avx512":2});
export const tensorBackendNames=Object.freeze(["auto","js","wasm-simd",...Object.keys(modes),"wasm-hybrid"]);
export const isTensorLinearBackend=backend=>backend==="wasm-simd"||backend==="wasm-hybrid";
let inspected;
function inspect(){
  if(inspected)return inspected;
  if(process.platform!=="linux"||process.arch!=="x64")return inspected={status:"unsupported-platform"};
  if(!existsSync(tensorCpuArtifact))return inspected={status:"not-built"};
  try{
    const addon=require(fileURLToPath(tensorCpuArtifact)),caps=addon.capabilities();
    if(caps.buildId!==tensorCpuBuildId())return inspected={status:"stale-build"};
    return inspected={status:"available",addon,caps};
  }catch(e){return inspected={status:"load-error",message:String(e.message)};}
}
export function tensorBackendCapabilities(){
  const {status,addon,caps,message}=inspect();
  const actual=addon?.capabilities()??caps;
  const portable=nativeTensorSimdCapability();
  const supported=["js",...(portable.available?["wasm-simd"]:[]),...(actual?.environmentOk?["cpu-scalar",...(actual.avx2?["cpu-avx2"]:[]),...(actual.avx512?["cpu-avx512"]:[])]:[]),
    ...(portable.available&&actual?.environmentOk?["wasm-hybrid"]:[])];
  return {status,platform:process.platform,arch:process.arch,supported,portable,
    ...(actual?{buildId:actual.buildId,environmentOk:actual.environmentOk,compactColumns:Boolean(actual.compactColumns&&actual.environmentOk)}:{}),...(message?{message}:{})};
}
// Prefer the installed native kernels. On other hosts choose portable SIMD
// for sufficiently large eligible work rather than paying its page and call
// overhead for tiny graphs. This is a cost heuristic, not a language rule.
export function selectTensorExecutionBackend(request,{vectorProducts,arenaUpperBytes},caps){
  if(!tensorBackendNames.includes(request))throw new Error("GS unknown tensor backend "+request);
  if(request!=="auto")return request;
  caps??=tensorBackendCapabilities();
  if(caps.supported.some(x=>x.startsWith("cpu-")))return request;
  return caps.supported.includes("wasm-simd")&&vectorProducts>=65536&&arenaUpperBytes<=2**32?"wasm-simd":"auto";
}
export function createTensorBackend(request="auto",{arenaBytes,requested=request,wasmMemory,threads:threadBudget}={}){
  if(threadBudget!==undefined&&(!Number.isSafeInteger(threadBudget)||threadBudget<1))throw Error("GS invalid tensor thread budget");
  if(isTensorLinearBackend(request)){
    const hybrid=request==="wasm-hybrid";
    if(hybrid&&!tensorBackendCapabilities().supported.includes(request))throw Error("GS unavailable tensor backend "+request);
    const arena=createNativeTensorSimdArena(arenaBytes,{memory:wasmMemory});
    // Host kernels operate directly on typed views of the same linear
    // memory. Private compact weights remain in their original host storage.
    let host=hybrid?createTensorBackend("auto",{threads:threadBudget}):undefined;
    let packedReferenceCalls=0,sharedPackedCalls=0;
    return sealBackend({view:arena.view,bindProgram:arena.bindProgram,matmul(...args){arena.matmul(...args);return true;},
      scores(...args){arena.scores(...args);return true;},
      packedMatmul(...args){
        if(host?.packedMatmul(...args)){if(arena.owns(args[0])&&arena.owns(args[3]))sharedPackedCalls++;return true;}
        packedReferenceCalls++;return false;
      },
      resetMetrics(){packedReferenceCalls=sharedPackedCalls=0;arena.resetMetrics();if(hybrid)host=createTensorBackend("auto",{threads:threadBudget});},
      report(){
        const metrics=arena.metrics(),cpu=host?.report();
        return {...cpu,...metrics,backend:request,requested,availability:"available",
          dispatch:{"wasm-simd":metrics.simdMatmulCalls+metrics.simdScoreCalls,...(cpu?.dispatch??(packedReferenceCalls?{js:packedReferenceCalls}:{}))},
          ...(packedReferenceCalls?{packedReferenceCalls}:{}),
          ...(hybrid?{placement:{memoryDomain:"shared-host-linear",engines:["wasm-simd","host-native"],sharedPackedCalls,
            intermediateTransferBytes:0,numericPolicy:"f32-rne-ordered-no-fma"}}:{})};
      }});
  }
  if(!tensorBackendNames.includes(request))throw new Error("GS unknown tensor backend "+request);
  const counts={};
  let calibratedCalls=0,calibratedChanges=0;
  let packedParallelCalls=0,maxPackedThreads=1,packedColumnTileCalls=0,packedCompactTileCalls=0;
  const info=request==="js"?{supported:["js"],status:"reference"}:tensorBackendCapabilities();
  const addon=info.status==="available"?inspect().addon:undefined;
  const policy=request==="auto"?configuredTensorDispatchPolicy(info):undefined;
  const dispatchProfile=policy?.describe();
  if(request!=="auto"&&request!=="js"&&!info.supported.includes(request))
    throw new Error("GS unavailable tensor backend "+request+" ("+info.status+")");
  // Conservative dispatch: small operations avoid native-call overhead.
  // Vector lanes parallelize independent columns, not reduction order.
  // Thresholds are cost heuristics, not semantic constraints.
  function choose(work,lanes){
    if(request!=="auto")return request;
    if(work<1024)return "js";
    if(lanes>=16&&info.supported.includes("cpu-avx512"))return "cpu-avx512";
    if(lanes>=8&&info.supported.includes("cpu-avx2"))return "cpu-avx2";
    return info.supported.includes("cpu-scalar")?"cpu-scalar":"js";
  }
  function measured(key,mode,threads=1,maxThreads=threads){
    // Profiles never turn a small reference fallback into an unmeasured
    // native call. Explicit backends are not silently overridden.
    if(!policy||mode==="js")return {backend:mode,threads};
    const result=policy.choose(key,{backend:mode,threads},maxThreads);
    if(!result)return {backend:mode,threads};
    calibratedCalls++;
    if(result.backend!==mode||result.threads!==threads)calibratedChanges++;
    return result;
  }
  function use(mode){counts[mode]=(counts[mode]??0)+1;}
  return sealBackend({
    matmul(a,b,out,m,k,n){
      let mode=choose(m*k*n,n);
      if(policy)mode=measured(tensorDispatchKey("matmul",m,k,n),mode).backend;
      use(mode);
      if(mode==="js")return false;
      addon.matmul(a,b,out,m,k,n,modes[mode]);return true;
    },
    accumulateMatmul(a,b,out,m,k,n){
      let mode=choose(m*k*n,n);
      if(policy)mode=measured(tensorDispatchKey("accumulate",m,k,n),mode).backend;
      use(mode);
      if(mode==="js")return false;
      addon.matmul(a,b,out,m,k,n,modes[mode],true);return true;
    },
    scores(q,k,row,d,n,count,scale){
      let mode=choose(d*count,d);
      if(policy&&count>0)mode=measured(tensorDispatchKey("scores",d,n,count),mode).backend;
      use(mode);
      if(mode==="js")return false;
      addon.scores(q,k,row,d,n,count,scale,modes[mode]);return true;
    },
    deltaHead(q,k,v,prior,next,out,coeff,variant=0){
      if(variant!==0&&variant!==1)throw new Error("GS invalid delta policy");
      const d=q.length;
      let mode=choose(2*d*d,d);
      if(policy)mode=measured(tensorDispatchKey("delta",d,d,variant+1),mode).backend;
      use(mode);
      if(mode==="js")return false;
      addon.deltaHead(q,k,v,prior,next,out,coeff,modes[mode],variant);return true;
    },
    packedMatmul(a,data,scales,out,m,k,n,format,group){
      const formats=["fp16","bf16","int8","int4","ggml-f32","ggml-f16","ggml-q8_0","ggml-q4_k","ggml-iq4_nl","ggml-bf16"],index=formats.indexOf(format);
      if(index<0)throw new Error("GS unknown packed format "+format);
      let mode=choose(m*k*n,index>=4?k:n);
      if(mode==="js"){use(mode);return false;}
      const capacity=availableParallelism(),configured=process.env.GS_CODE_TENSOR_THREADS;
      const ordinary=threadBudget??(configured===undefined?Math.min(m===1?2:4,capacity):Number(configured));
      if(!Number.isSafeInteger(ordinary)||ordinary<1)throw new Error("GS invalid GS_CODE_TENSOR_THREADS");
      const budget=Math.min(ordinary,nativeTensorThreadBudget()??ordinary);
      const maxThreads=index>=4?Math.max(1,Math.min(capacity,budget,Math.floor(n/32))):1;
      let threads=index>=4?(threadBudget===undefined?Math.max(1,Math.min(maxThreads,Math.floor(m*k*n/524288))):maxThreads):1;
      if(policy){
        const selected=measured(tensorDispatchKey("packed",m,k,n,format,group,data.byteLength+scales.byteLength),mode,threads,maxThreads);
        mode=selected.backend;threads=selected.threads;
      }
      use(mode);
      const used=addon.packedMatmul(a,data,scales,out,m,k,n,index,group,modes[mode],threads);
      if(used.threads>1)packedParallelCalls++;
      maxPackedThreads=Math.max(maxPackedThreads,used.threads);
      if(used.tileColumns)packedColumnTileCalls++;
      if(used.tileVariant===2)packedCompactTileCalls++;
      return true;
    },
    resetMetrics(){for(const key of Object.keys(counts))delete counts[key];packedParallelCalls=0;maxPackedThreads=1;packedColumnTileCalls=0;packedCompactTileCalls=0;calibratedCalls=0;calibratedChanges=0;},
    report(){return {requested:request,availability:info.status,dispatch:{...counts},...(dispatchProfile?{dispatchProfile,calibratedCalls,calibratedChanges}:{}),...(packedParallelCalls?{packedParallelCalls,maxPackedThreads}:{}),...(packedColumnTileCalls?{packedColumnTileCalls,packedCompactTileCalls,packedColumnTile:"avx2-8x8"}:{}),...(info.buildId?{buildId:info.buildId}:{})};}
  });
}

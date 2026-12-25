import { createRequire } from 'node:module';
import { readFileSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { availableParallelism } from 'node:os';
import { AsyncLocalStorage } from 'node:async_hooks';
import { configuredTensorDispatchPolicy, tensorDispatchKey } from './native-tensor-dispatch.mjs';
import { createStorageArena } from './native-storage-lifetime.mjs';
import { executeTensorRowReuse, tensorRowReuseEligible } from './native-tensor.mjs';

// Optional hardware kernels. The graph and numerical contract never depend
// on an installed compiler or a specific host instruction set.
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

// --- Merged from src/native-tensor-backend.mjs (GS-CODE-RETIRE-ROOT-MJS-MASS-CLUSTER-R12) ---
// Portable executable SIMD lowering. The binary is emitted directly; no
// C compiler, toolchain download, native addon or external service is needed.
// Each lane is an independent output column. The k reduction order is
// unchanged, with separate f32 mul/add and no relaxed SIMD or FMA.
const page=65536;
const uleb=n=>{
  if(!Number.isSafeInteger(n)||n<0)throw new Error("Invalid unsigned WASM integer");
  const bytes=[];do{const b=n%128;n=Math.floor(n/128);bytes.push(b+(n?128:0));}while(n);
  return bytes;
};
const vector=items=>[...uleb(items.length),...items.flat()];
const string=s=>vector([...Buffer.from(s,"utf8")].map(x=>[x]));
const section=(id,body)=>[id,...uleb(body.length),...body];
const get=i=>[0x20,...uleb(i)],set=i=>[0x21,...uleb(i)];
const iconst=n=>[0x41,n]; // all immediates in this kernel are small nonnegative i32
const zero=[0x43,0,0,0,0];
const add=0x6a,mul=0x6c,shl=0x74,ge=0x4f,sub=0x6b,lt=0x49;
const fl=0x2a,fs=0x38,fa=0x92,fm=0x94;
const simd=(op,...args)=>[0xfd,...uleb(op),...args];
const vload=simd(0,2,0),vstore=simd(11,2,0),splat=simd(19),vadd=simd(228),vmul=simd(230);
const load=[fl,2,0],store=[fs,2,0];
// A block enclosing a loop; the guard exits the block, the body loops.
const loop=(guard,body)=>[0x02,0x40,0x03,0x40,...guard,0x0d,1,...body,0x0c,0,0x0b,0x0b];
const increment=(i,n)=>[...get(i),...iconst(n),add,...set(i)];
// Params: byte pointers A,B,C, and m,k,n. Locals i,j,t,vsum,ssum.
const A=0,B=1,C=2,M=3,K=4,N=5,I=6,J=7,T=8,V=9,S=10;
const address=(ptr,row,width,col)=>[...get(ptr),...get(row),...get(width),mul,...get(col),add,...iconst(2),shl,add];
const a=address(A,I,K,T),b=address(B,T,N,J),c=address(C,I,N,J);
const reduction=(acc,init,step)=>[
  ...init,...set(acc),...iconst(0),...set(T),
  ...loop([...get(T),...get(K),ge],[...get(acc),...step,...set(acc),...increment(T,1)])
];
const vectorStep=[...a,...load,...splat,...b,...vload,...vmul,...vadd];
const scalarStep=[...a,...load,...b,...load,fm,fa];
const instructions=[
  ...iconst(0),...set(I),
  ...loop([...get(I),...get(M),ge],[
    ...iconst(0),...set(J),
    ...loop([...get(N),...get(J),sub,...iconst(4),lt],[
      ...reduction(V,[...zero,...splat],vectorStep),...c,...get(V),...vstore,...increment(J,4)
    ]),
    ...loop([...get(J),...get(N),ge],[
      ...reduction(S,zero,scalarStep),...c,...get(S),...store,...increment(J,1)
    ]),
    ...increment(I,1)
  ]),
  0x0b
];
// Scores use packed products but add the four lanes in their original
// scalar order. A horizontal tree reduction would violate the GS contract.
const Q=0,KEYS=1,ROW=2,D=3,KEYCOUNT=4,ACTIVE=5,SCALE=6,R=7,U=8,SUM=9,PROD=10;
const qAddress=[...get(Q),...get(U),...iconst(2),shl,add];
const kAddress=address(KEYS,R,D,U);
const rowAddress=[...get(ROW),...get(R),...iconst(2),shl,add];
const scoreInstructions=[
  ...iconst(0),...set(R),
  ...loop([...get(R),...get(KEYCOUNT),ge],[
    ...get(R),...get(ACTIVE),lt,0x04,0x40,
      ...zero,...set(SUM),...iconst(0),...set(U),
      ...loop([...get(D),...get(U),sub,...iconst(4),lt],[
        ...qAddress,...vload,...kAddress,...vload,...vmul,...set(PROD),
        ...[0,1,2,3].flatMap(lane=>[...get(SUM),...get(PROD),...simd(31,lane),fa,...set(SUM)]),
        ...increment(U,4)
      ]),
      ...loop([...get(U),...get(D),ge],[
        ...get(SUM),...qAddress,...load,...kAddress,...load,fm,fa,...set(SUM),...increment(U,1)
      ]),
      ...rowAddress,...get(SUM),...get(SCALE),fm,...store,
    0x05,
      ...rowAddress,0x43,0,0,128,255,...store,
    0x0b,
    ...increment(R,1)
  ]),0x0b
];
export function emitNativeTensorSimd(){
  const locals=vector([[3,0x7f],[1,0x7b],[1,0x7d]]);
  const body=[...locals,...instructions];
  const scoreBody=[...vector([[2,0x7f],[1,0x7d],[1,0x7b]]),...scoreInstructions];
  return Uint8Array.from([
    0,97,115,109,1,0,0,0,
    ...section(1,vector([[0x60,...vector(Array.from({length:6},()=>[0x7f])),0],[0x60,...vector([...Array.from({length:6},()=>[0x7f]),[0x7d]]),0]])),
    ...section(2,vector([[...string("gs"),...string("memory"),2,0,0]])),
    ...section(3,vector([[0],[1]])),
    ...section(7,vector([[...string("matmul"),0,0],[...string("scores"),0,1]])),
    ...section(10,vector([[...uleb(body.length),...body],[...uleb(scoreBody.length),...scoreBody]]))
  ]);
}
let module,capability;
export function nativeTensorSimdCapability(){
  if(!capability){
    const bytes=emitNativeTensorSimd();
    capability=Object.freeze({backend:"wasm-simd",format:"wasm-v1",vectorBits:128,lanesF32:4,
      moduleBytes:bytes.length,moduleHash:createHash("sha256").update(bytes).digest("hex"),available:typeof WebAssembly!=="undefined"&&WebAssembly.validate(bytes),
      numericPolicy:"f32-rne-ordered-no-fma"});
  }
  return capability;
}
// A reusable static layout. All buffers and scratch are addressed in one
// fixed memory; no memory.grow can detach a live typed-array view.
export function createTensorArenaAllocator(){
  return createStorageArena({alignment:16,capacity:2**32});
}
export function createNativeTensorSimdArena(bytes,{memory:sharedMemory}={}){
  if(!Number.isSafeInteger(bytes)||bytes<0||bytes>2**32)throw new Error("Invalid wasm32 tensor arena size");
  if(!module){
    const binary=emitNativeTensorSimd();
    if(typeof WebAssembly==="undefined"||!WebAssembly.validate(binary))throw new Error("WebAssembly SIMD is unavailable");
    module=new WebAssembly.Module(binary);
  }
  const pages=Math.ceil(bytes/page),memory=sharedMemory??new WebAssembly.Memory({initial:pages,maximum:pages});
  if(!(memory instanceof WebAssembly.Memory)||memory.buffer.byteLength<bytes)throw Error("Invalid shared WASM tensor memory");
  const {matmul:execute,scores:executeScores}=new WebAssembly.Instance(module,{gs:{memory}}).exports;
  let calls=0,vectorProducts=0,scalarProducts=0,scoreCalls=0,scoreVectorProducts=0,scoreScalarProducts=0;
  function view(offset,length,clear=false){
    const a=new Float32Array(memory.buffer,offset,length);
    if(clear)a.fill(0);return a;
  }
  function matmul(a,b,out,m,k,n){
    if(![m,k,n].every(v=>Number.isSafeInteger(v)&&v>0)||
      a.length!==m*k||b.length!==k*n||out.length!==m*n||
      [a,b,out].some(x=>!(x instanceof Float32Array)||x.buffer!==memory.buffer)||
      [a,b].some(x=>out.byteOffset<x.byteOffset+x.byteLength&&x.byteOffset<out.byteOffset+out.byteLength))
      throw new Error("Invalid or overlapping SIMD matmul views");
    execute(a.byteOffset,b.byteOffset,out.byteOffset,m,k,n);
    calls++;vectorProducts+=m*k*(n-n%4);scalarProducts+=m*k*(n%4);
  }
  function scores(q,k,row,d,n,count,scale){
    if(![d,n].every(v=>Number.isSafeInteger(v)&&v>0)||!Number.isSafeInteger(count)||count<0||count>n||
      q.length!==d||k.length!==d*n||row.length!==n||typeof scale!=="number"||
      [q,k,row].some(x=>!(x instanceof Float32Array)||x.buffer!==memory.buffer)||
      [q,k].some(x=>row.byteOffset<x.byteOffset+x.byteLength&&x.byteOffset<row.byteOffset+row.byteLength))
      throw new Error("Invalid or overlapping SIMD attention views");
    executeScores(q.byteOffset,k.byteOffset,row.byteOffset,d,n,count,scale);
    scoreCalls++;scoreVectorProducts+=count*(d-d%4);scoreScalarProducts+=count*(d%4);
  }
  // Bind a complete generated schedule to the same private memory and
  // native SIMD exports. Host callbacks are scoped to the active invocation.
  function bindProgram(program){
    let active,rowReuse,memoHooks;
    // Compiled schedules enter the same exact row quotient as the
    // dynamic/prepared host path. Keep actual SIMD work accounting.
    const dispatchMatmul=(a,b,out,m,k,n)=>{
      m=m>>>0;k=k>>>0;n=n>>>0;
      if(rowReuse&&tensorRowReuseEligible(m,k,n)){
        const av=view(a>>>0,m*k),bv=view(b>>>0,k*n),cv=view(out>>>0,m*n);
        executeTensorRowReuse(av,cv,m,k,n,(rows,dest,count)=>matmul(rows,bv,dest,count,k,n),rowReuse);
      }else{
        execute(a,b,out,m,k,n);
        calls++;vectorProducts+=m*k*(n-n%4);scalarProducts+=m*k*(n%4);
      }
    };
    const dispatchScores=(q,k,row,d,n,count,scale)=>{
      executeScores(q,k,row,d,n,count,scale);
      d=d>>>0;count=count>>>0;
      scoreCalls++;scoreVectorProducts+=count*(d-d%4);scoreScalarProducts+=count*(d%4);
    };
    const {run}=new WebAssembly.Instance(program.module,{gs:{memory,matmul:dispatchMatmul,scores:dispatchScores,
      host:index=>active(index),exp:Math.exp,memoBefore:index=>memoHooks.before(index),memoAfter:index=>memoHooks.after(index)}}).exports;
    const m=program.metrics;
    return (host,addresses=[],reuse,hooks)=>{
      if(active)throw Error("GS reentrant WASM program");
      if(m.guardedMemo&&!hooks)throw Error("GS missing WASM memo hooks");
      if(addresses.length!==(m.residentInputs??0))throw Error("GS invalid WASM resident arguments");
      active=host;rowReuse=reuse;memoHooks=hooks;
      try{run(...addresses);}
      finally{active=undefined;rowReuse=undefined;memoHooks=undefined;}
    };
  }
  return {view,owns:value=>value instanceof Float32Array&&value.buffer===memory.buffer,matmul,scores,bindProgram,resetMetrics(){calls=vectorProducts=scalarProducts=scoreCalls=scoreVectorProducts=scoreScalarProducts=0;},metrics:()=>({backend:"wasm-simd",arenaHighWaterBytes:bytes,arenaReservedBytes:memory.buffer.byteLength,
    simdMatmulCalls:calls,simdLaneProducts:vectorProducts,scalarTailProducts:scalarProducts,
    simdScoreCalls:scoreCalls,scoreLaneProducts:scoreVectorProducts,scoreScalarTailProducts:scoreScalarProducts})};
}

// Static addresses follow the very same liveness and ownership decisions
// as the tensor executor. No separate semantic graph or extra data copy.
export function planNativeTensorSimdArena(nodes,plan,reuseBuffers,selectTransfer){
  const allocator=createTensorArenaAllocator(),offsets=new Map(),scratch=new Map(),uses=plan.uses.slice();
  const bytes=id=>nodes[id].shape.reduce((a,b)=>a*b,1)*4;
  for(const id of plan.order){
    const node=nodes[id],fusion=plan.fusions.get(id),args=fusion?.args??node.args??[];
    if(node.op==="tensor-input"){if(!plan.directPacked?.has(id)&&!plan.readOnly?.has(id))offsets.set(id,allocator.allocate(bytes(id)));continue;}
    const transfer=selectTransfer(nodes,id,args,uses,reuseBuffers,fusion,plan.readOnly);
    offsets.set(id,transfer===undefined?allocator.allocate(bytes(id)):offsets.get(transfer));
    if(fusion){
      const n=nodes[args[1]].shape[0]*4,offset=allocator.allocate(n);
      scratch.set(id,offset);allocator.release(offset,n);
    }
    for(const arg of args)if(--uses[arg]===0&&arg!==transfer&&!plan.directPacked?.has(arg)&&!plan.readOnly?.has(arg))allocator.release(offsets.get(arg),bytes(arg));
  }
  return {byteLength:allocator.byteLength,offsets,scratch};
}

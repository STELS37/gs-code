// Portable executable SIMD lowering. The binary is emitted directly; no
// C compiler, toolchain download, native addon or external service is needed.
// Each lane is an independent output column. The k reduction order is
// unchanged, with separate f32 mul/add and no relaxed SIMD or FMA.
import {createHash} from "node:crypto";
import {createStorageArena} from "./native-storage-lifetime.mjs";
import {executeTensorRowReuse,tensorRowReuseEligible} from "./native-tensor-row-reuse.mjs";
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

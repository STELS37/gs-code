// Native code lowering for the verified prepared tensor schedule.
// The generated WASM function shares the existing SIMD arena and kernels.
// Loads and unsupported operators are explicit host boundaries, at their
// original lifetime positions. No new numerical policy is introduced.
import {createHash} from "node:crypto";
const fail=m=>{throw Error("GS WASM program: "+m);};
const uleb=n=>{
  if(!Number.isSafeInteger(n)||n<0)fail("invalid unsigned immediate");
  const a=[];do{const b=n%128;n=Math.floor(n/128);a.push(b+(n?128:0));}while(n);return a;
};
const sleb=n=>{
  if(!Number.isSafeInteger(n)||n< -2147483648||n>4294967295)fail("invalid i32 immediate");
  n=n|0;const a=[];
  for(;;){const b=n&127;n>>=7;const done=(n===0&&!(b&64))||(n===-1&&(b&64));a.push(b|(done?0:128));if(done)return a;}
};
const vec=xs=>[...uleb(xs.length),...xs.flat()];
const str=s=>vec([...Buffer.from(s,"utf8")].map(x=>[x]));
const sec=(id,body)=>[id,...uleb(body.length),...body];
const ic=n=>[0x41,...sleb(n)],fc=n=>{const b=Buffer.alloc(4);b.writeFloatLE(n);return [0x43,...b];};
const localGet=i=>[0x20,...uleb(i)],localSet=i=>[0x21,...uleb(i)],call=i=>[0x10,...uleb(i)];
const plus=(a,b)=>[...a,...b,0x6a],times=(a,b)=>[...a,...b,0x6c],div=(a,b)=>[...a,...b,0x6e],rem=(a,b)=>[...a,...b,0x70];
const baseCode=base=>Array.isArray(base)?base:ic(base);
const addr=(base,index)=>plus(baseCode(base),times(index,ic(4)));
const read=(base,index)=>[...addr(base,index),0x2a,2,0];
const write=(base,index,value)=>[...addr(base,index),...value,0x38,2,0];
const scalar=base=>read(base,ic(0));
const I=0,J=1,P=2,R=3,A=4,B=5,C=6,S=7,M=8;
const fa=0x92,fs=0x93,fm=0x94,fd=0x95;
const size=s=>s.reduce((a,b)=>a*b,1);
const bin=Object.freeze({add:fa,sub:fs,mul:fm,div:fd}),vbin=Object.freeze({add:228,sub:229,mul:230,div:231});
const simd=(op,...args)=>[0xfd,...uleb(op),...args];
const eq=(a,b)=>a.length===b.length&&a.every((x,i)=>x===b[i]);
const supported=new Set([...Object.keys(bin),"relu","silu","matmul","matmul_rows","rmsnorm","rmsnorm_heads","rotary","rotary_interleaved","transpose","sum","softmax"]);
function broadcastIndex(shape,result,get){
  if(eq(shape,result))return get(I);
  if(size(shape)===1)return ic(0);
  let sourceStride=1,resultStride=1,index=ic(0);
  for(let i=result.length-1,j=shape.length-1;i>=0;i--,j--){
    if(j>=0&&shape[j]!==1){
      const coord=rem(div(get(I),ic(resultStride)),ic(result[i]));
      index=plus(index,times(coord,ic(sourceStride)));
    }
    if(j>=0)sourceStride*=shape[j];resultStride*=result[i];
  }
  return index;
}
const exp=value=>[...value,0xbb,...call(3),0xb6]; // exact host Math.exp, then f32
function emitKernel(node,shapes,offsets,out,index,metrics,pointerCount){
  const get=i=>localGet(i+pointerCount),set=i=>localSet(i+pointerCount);
  const loopFrom=(local,start,n,body,step=1)=>[...ic(start),...set(local),0x02,0x40,0x03,0x40,...get(local),...ic(n),0x4f,0x0d,1,
    ...body,...get(local),...ic(step),0x6a,...set(local),0x0c,0,0x0b,0x0b];
  const loop=(local,n,body)=>loopFrom(local,0,n,body);
  const vread=base=>[...addr(base,get(I)),...simd(0,2,0)];
  const vwrite=(base,value)=>[...addr(base,get(I)),...value,...simd(11,2,0)];
  const rowIndex=width=>plus(times(get(I),ic(width)),get(J));
  const {op,shape}=node,n=size(shape),[a,b,c]=offsets;
  if(Object.hasOwn(bin,op)||op==="relu"){
    const unary=op==="relu",scalarBody=write(out,get(I),unary?[...read(a,get(I)),...fc(0),0x97]:
      [...read(a,broadcastIndex(shapes[0],shape,get)),...read(b,broadcastIndex(shapes[1],shape,get)),bin[op]]);
    const bulk=n-n%4,vectorizable=bulk>0&&shapes.every(s=>eq(s,shape)||size(s)===1);
    if(!vectorizable){metrics.scalarElementwiseElements+=n;return loop(I,n,scalarBody);}
    const operand=(base,s)=>size(s)===1?[...scalar(base),...simd(19)]:vread(base);
    const value=unary?[...vread(a),...fc(0),...simd(19),...simd(233)]:
      [...operand(a,shapes[0]),...operand(b,shapes[1]),...simd(vbin[op])];
    metrics.simdElementwiseCalls++;metrics.simdElementwiseElements+=bulk;metrics.scalarElementwiseElements+=n-bulk;
    return [...loopFrom(I,0,bulk,vwrite(out,value),4),...loopFrom(I,bulk,n,scalarBody)];
  }
  if(op==="silu"){
    metrics.hostExpCalls+=n;
    return loop(I,n,[...read(a,get(I)),...set(A),...write(out,get(I),[...get(A),...fc(1),...exp([...get(A),0x8c]),fa,fd])]);
  }
  if(op==="matmul"){
    const [m,k]=shapes[0],cols=shape[1];
    metrics.matmulCalls++;metrics.vectorProducts+=m*k*(cols-cols%4);metrics.scalarProducts+=m*k*(cols%4);
    return [...baseCode(a),...baseCode(b),...ic(out),...ic(m),...ic(k),...ic(cols),...call(0)];
  }
  if(op==="matmul_rows"){
    const [m,k]=shapes[0],cols=shape[1];
    metrics.scoreCalls+=m;metrics.scoreVectorProducts+=m*cols*(k-k%4);metrics.scoreScalarProducts+=m*cols*(k%4);
    return loop(I,m,[...addr(a,times(get(I),ic(k))),...baseCode(b),...addr(out,times(get(I),ic(cols))),...ic(k),...ic(cols),...ic(cols),...fc(1),...call(1)]);
  }
  if(op==="rmsnorm"||op==="rmsnorm_heads"){
    const width=size(shapes[1]),at=rowIndex(width);
    // Match the reference's double division by integer width and sqrt,
    // rounded once at each declared binary32 boundary.
    const body=loop(I,n/width,[
      ...fc(0),...set(S),
      ...loop(J,width,[...read(a,at),...set(A),...get(S),...get(A),...get(A),fm,fa,...set(S)]),
      ...get(S),0xbb,...ic(width),0xb8,0xa3,0xb6,...scalar(c),fa,0xbb,0x9f,0xb6,...set(B),
      ...loop(J,width,write(out,at,[...read(a,at),...get(B),fd,...read(b,get(J)),fm]))
    ]);
    // Delegate invalid epsilon to the original checked host operation.
    return [...scalar(c),...fc(0),0x5e,...scalar(c),...fc(Infinity),0x5d,0x71,0x04,0x40,...body,0x05,...ic(index),...call(2),0x0b];
  }
  if(op==="rotary"||op==="rotary_interleaved"){
    const [rows,width]=shape,half=shapes[1][1],interleaved=op==="rotary_interleaved";
    const pair=plus(times(get(I),ic(width)),plus(times(div(get(J),ic(half)),ic(2*half)),
      times(rem(get(J),ic(half)),ic(interleaved?2:1))));
    const other=plus(get(P),ic(interleaved?1:half)),table=plus(times(get(I),ic(half)),rem(get(J),ic(half)));
    return loop(I,rows,loop(J,width/2,[
      ...pair,...set(P),...other,...set(R),
      ...read(a,get(P)),...set(A),...read(a,get(R)),...set(B),
      ...read(b,table),...set(C),...read(c,table),...set(S),
      ...write(out,get(P),[...get(A),...get(C),fm,...get(B),...get(S),fm,fs]),
      ...write(out,get(R),[...get(B),...get(C),fm,...get(A),...get(S),fm,fa])
    ]));
  }
  if(op==="transpose"){
    const [m,k]=shapes[0];
    return loop(I,m,loop(J,k,write(out,plus(times(get(J),ic(m)),get(I)),read(a,rowIndex(k)))));
  }
  if(op==="sum"){
    const width=shapes[0].at(-1);
    return loop(I,n,[...fc(0),...set(S),...loop(J,width,[...get(S),...read(a,rowIndex(width)),fa,...set(S)]),...write(out,get(I),get(S))]);
  }
  if(op==="softmax"){
    const width=shape.at(-1),at=rowIndex(width);metrics.hostExpCalls+=n;
    return loop(I,n/width,[
      ...fc(-Infinity),...set(M),...fc(0),...set(S),
      ...loop(J,width,[...get(M),...read(a,at),0x97,...set(M)]),
      ...loop(J,width,[...exp([...read(a,at),...get(M),fs]),...set(A),...write(out,at,get(A)),...get(S),...get(A),fa,...set(S)]),
      ...loop(J,width,write(out,at,[...read(out,at),...get(S),fd]))
    ]);
  }
  fail("unsupported native kernel "+op);
}
export function compileNativeTensorWasmProgram(nodes,plan,layout,operations,{memo=false}={}){
  const pointers=new Map((layout.residentIds??[]).map((id,index)=>[id,index]));
  const byId=new Map(operations.map(op=>[op.id,op])),metrics={residentInputs:pointers.size,nativeOperations:0,hostOperations:0,inputLoads:0,hostExpCalls:0,
    matmulCalls:0,vectorProducts:0,scalarProducts:0,scoreCalls:0,scoreVectorProducts:0,scoreScalarProducts:0,
    simdElementwiseCalls:0,simdElementwiseElements:0,scalarElementwiseElements:0};
  function checkedOffset(id){
    if(pointers.has(id))return localGet(pointers.get(id));
    const offset=layout.offsets.get(id),bytes=size(nodes[id].shape)*4;
    if(!Number.isSafeInteger(offset)||offset<(layout.residentBase??0)||offset%4||!Number.isSafeInteger(bytes)||bytes<4||offset+bytes>layout.byteLength)fail("invalid physical extent");
    return offset;
  }
  const code=[];
  for(let index=0;index<plan.order.length;index++){
    const id=plan.order[index],node=nodes[id],op=byId.get(id);
    if(!op){if(!pointers.has(id)){metrics.inputLoads++;code.push(...ic(index),...call(2));}continue;}
    if(op.fusion||op.packed||op.gather||!supported.has(node.op)||op.args.some(a=>!layout.offsets.has(a)&&!pointers.has(a))){
      metrics.hostOperations++;code.push(...ic(index),...call(2));continue;
    }
    const offsets=op.args.map(checkedOffset),out=checkedOffset(id);
    // The independently checked lifetime layout permits only exact in-place
    // ownership transfers. Reject any unexpected partial alias here as well.
    for(let i=0;i<offsets.length;i++){
      if(pointers.has(op.args[i]))continue;
      const a=offsets[i],b=a+size(op.shapes[i])*4,end=out+size(node.shape)*4;
      if(a<end&&out<b&&(op.clear||a!==out||b!==end))fail("unsafe native output alias");
    }
    metrics.nativeOperations++;
    const kernel=emitKernel(node,op.shapes,offsets,out,index,metrics,pointers.size);
    // A hit restores the complete output before the original kernel runs.
    // Misses execute identical instructions and then publish the result.
    if(memo)code.push(...ic(index),...call(4),0x45,0x04,0x40,...kernel,...ic(index),...call(5),0x0b);
    else code.push(...kernel);
  }
  if(!metrics.nativeOperations)return undefined;
  const i32=0x7f,f32=0x7d,f64=0x7c;
  const type=(params,results=[])=>[0x60,...vec(params.map(x=>[x])),...vec(results.map(x=>[x]))];
  const imp=(name,t)=>[...str("gs"),...str(name),0,...uleb(t)];
  const body=[...vec([[4,i32],[5,f32]]),...code,0x0b];
  const binary=Uint8Array.from([0,97,115,109,1,0,0,0,
    ...sec(1,vec([type(Array(6).fill(i32)),type([...Array(6).fill(i32),f32]),type([i32]),type([f64],[f64]),type(Array(pointers.size).fill(i32)),...(memo?[type([i32],[i32])]:[])])),
    ...sec(2,vec([[...str("gs"),...str("memory"),2,0,0],imp("matmul",0),imp("scores",1),imp("host",2),imp("exp",3),
      ...(memo?[imp("memoBefore",5),imp("memoAfter",2)]:[])])),
    ...sec(3,vec([[4]])),...sec(7,vec([[...str("run"),0,memo?6:4]])),
    ...sec(10,vec([[...uleb(body.length),...body]]))
  ]);
  const module=new WebAssembly.Module(binary);
  return {module,metrics:Object.freeze({...metrics,...(memo?{guardedMemo:true}:{}),moduleBytes:binary.length,moduleHash:createHash("sha256").update(binary).digest("hex")})};
}

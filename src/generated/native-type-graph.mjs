// Generated from canonical GS Code IR. Regenerate from the GS source.
export const semanticHash="51362d49e7f0da4e1eae8f8b2ca6a353d67ab92269ab9207471aa9556ba5d945";
export class NativeCompiledPreconditionError extends Error {
  constructor(callee,values){super("GS precondition failed for "+callee);this.name="NativeCompiledPreconditionError";this.callee=callee;this.argumentsMap=values;}
}
function ints_get(values,index,fallback){
  // For compiler-owned host arrays, converting a valid index is exact.
  const i=Number(index);
  return i>=0&&i<values.length?values[i]:fallback;
}
function ints_len(values){return BigInt(values.length);}
function ints_set(values,index,value){
  if(index<0n||index>=BigInt(values.length))return values;
  const i=Number(index);
  if(values[i]===value)return values;
  const result=values.slice();result[i]=value;return Object.freeze(result);
}
function iterate(step,count,seed,...captures){
  let result=seed;
  for(let i=0n;i<count;i++)result=step(result,i,...captures);
  return result;
}
function f0(p0,p1,p2){
  return ((((p0===(2n))&&(p1===p2))&&((((p1===(1n))||(p1===(2n)))||(p1===(3n)))||(p1===(4n))))?p1:(0n));
}
function f1(p0){
  return ((p0===(2n))?(2n):(0n));
}
function f2(p0){
  return ((p0===(1n))?(1n):(0n));
}
function f3(p0,p1){
  return (((p0===(2n))&&(p1===(2n)))?(2n):(0n));
}
function f4(p0,p1){
  return (((p0===p1)&&((((p0===(1n))||(p0===(2n)))||(p0===(3n)))||(p0===(4n))))?(2n):(0n));
}
function f5(p0,p1){
  return (((p0===(1n))&&(p1===(1n)))?(1n):(0n));
}
function f6(p0,p1){
  return (((p0===(1n))&&(p1===(1n)))?(2n):(0n));
}
function f7(p0){
  return ((p0===(3n))?(1n):(0n));
}
function f8(p0,p1){
  return (((p0===(3n))&&(p1===(1n)))?(1n):(0n));
}
function f9(p0,p1,p2){
  return ((((p0===(3n))&&(p1===(1n)))&&(p2===(1n)))?(3n):(0n));
}
function f10(p0,p1){
  return (((p0===(3n))&&(p1===(3n)))?(3n):(0n));
}
function f11(p0){
  return ((p0===(4n))?(1n):(0n));
}
function f12(p0,p1,p2){
  return ((((p0===(4n))&&(p1===(1n)))&&(p2===(1n)))?(1n):(0n));
}
function f13(p0,p1){
  return (((p0===(4n))&&(p1===(4n)))?(4n):(0n));
}
function f14(p0,p1,p2){
  return ((((p0===(4n))&&(p1===(1n)))&&(p2===(1n)))?(4n):(0n));
}
function f15(p0){
  return ((8n)+((4n)*p0));
}
function f16(ctx,p0){
  let cache=ctx.get("f16");if(!cache){cache=new Map();ctx.set("f16",cache);}
  const key=p0;if(cache.has(key))return cache.get(key);
  const value=(((2n)*p0)+(6n));cache.set(key,value);return value;
}
function f17(ctx,p0,p1){
  let cache=ctx.get("f17");if(!cache){cache=new Map();ctx.set("f17",cache);}
  const key=String(p0)+","+String(p1);if(cache.has(key))return cache.get(key);
  const value=(((2n)*p1)+(((2n)*p0)+(6n)));cache.set(key,value);return value;
}
function f18(ctx,p0,p1,p2){
  let cache=ctx.get("f18");if(!cache){cache=new Map();ctx.set("f18",cache);}
  const key=JSON.stringify([String(p0),String(p1),String(p2)]);if(cache.has(key))return cache.get(key);
  const value=ints_get(p0,(((4n)*(p1-(1n)))+p2),(0n));cache.set(key,value);return value;
}
function f19(ctx,p0,p1){
  let cache=ctx.get("f19");if(!cache){cache=new Map();ctx.set("f19",cache);}
  const key=JSON.stringify([String(p0),String(p1)]);if(cache.has(key))return cache.get(key);
  const value=ints_get(p0,(((2n)*p1)+(7n)),(0n));cache.set(key,value);return value;
}
function f20(ctx,p0,p1){
  let cache=ctx.get("f20");if(!cache){cache=new Map();ctx.set("f20",cache);}
  const key=JSON.stringify([String(p0),String(p1)]);if(cache.has(key))return cache.get(key);
  const value=ints_get(p0,(((2n)*p1)+(6n)),(0n));cache.set(key,value);return value;
}
function f21(ctx,p0){
  let cache=ctx.get("f21");if(!cache){cache=new Map();ctx.set("f21",cache);}
  const key=p0;if(cache.has(key))return cache.get(key);
  const value=((p0===(1n))?(0n):((((((p0===(2n))||(p0===(7n)))||(p0===(8n)))||(p0===(10n)))||(p0===(14n)))?(1n):(((((((((p0===(3n))||(p0===(4n)))||(p0===(5n)))||(p0===(6n)))||(p0===(11n)))||(p0===(13n)))||(p0===(16n)))||(p0===(18n)))?(2n):((((((p0===(9n))||(p0===(12n)))||(p0===(15n)))||(p0===(17n)))||(p0===(19n)))?(3n):(-1n)))));cache.set(key,value);return value;
}
function f22(p0){
  return ((p0>=(1n))&&(p0<=(4n)));
}
function f23(p0,p1){
  return ((((p0===p1)&&(p0>=(1n)))&&(p0<=(4n)))?p0:(0n));
}
function f24(p0,p1,p2){
  return (((p0===(1n))||(p0===(2n)))?(((p1>=(1n))&&(p1<=(4n)))?p1:(0n)):((p0===(3n))?f5(p1,p2):((p0===(4n))?f6(p1,p2):((p0===(5n))?f4(p1,p2):((p0===(6n))?f3(p1,p2):(0n))))));
}
function f25(p0,p1,p2,p3){
  return ((p0===(7n))?f2(p1):((p0===(8n))?f1(p1):((p0===(9n))?f0(p1,p2,p3):(0n))));
}
function f26(p0,p1,p2,p3){
  return ((p0===(10n))?f7(p1):((p0===(11n))?f8(p1,p2):((p0===(12n))?f9(p1,p2,p3):((p0===(13n))?f10(p1,p2):(0n)))));
}
function f27(p0,p1,p2,p3){
  return ((p0===(14n))?f11(p1):((p0===(15n))?f12(p1,p2,p3):((p0===(16n))?f13(p1,p2):((p0===(17n))?f14(p1,p2,p3):(0n)))));
}
function f28(p0,p1,p2,p3){
  return ((p0<=(6n))?f24(p0,p1,p2):((p0<=(9n))?f25(p0,p1,p2,p3):((p0<=(13n))?f26(p0,p1,p2,p3):((p0<=(17n))?f27(p0,p1,p2,p3):((p0===(18n))?f23(p1,p2):(((((p0===(19n))&&((p1===p2)||(p1===p3)))&&(p1>=(1n)))&&(p1<=(4n)))?p1:(0n)))))));
}
function f29(ctx,p0,p1,p2){
  let cache=ctx.get("f29");if(!cache){cache=new Map();ctx.set("f29",cache);}
  const key=JSON.stringify([String(p0),String(p1),String(p2)]);if(cache.has(key))return cache.get(key);
  const value=ints_set(ints_set(p0,(0n),p1),(4n),p2);cache.set(key,value);return value;
}
function f30(ctx,p0,p1,p2){
  let cache=ctx.get("f30");if(!cache){cache=new Map();ctx.set("f30",cache);}
  const key=JSON.stringify([String(p0),String(p1),String(p2)]);if(cache.has(key))return cache.get(key);
  const value=((((p2<(1n))||(p2>p1))||((ints_get(p0,(2n),(0n))+(1n))>p1))?f29(ctx,p0,(4n),p2):ints_set(ints_set(ints_set(ints_set(p0,(2n),(ints_get(p0,(2n),(0n))+(1n))),f16(ctx,p2),(1n)),f17(ctx,p1,(ints_get(p0,(2n),(0n))+(1n))),p2),(f17(ctx,p1,(ints_get(p0,(2n),(0n))+(1n)))+(1n)),(0n)));cache.set(key,value);return value;
}
function f31(ctx,p0,p1,p2){
  let s0;
  return ((p2===(0n))?f29(ctx,p0,(2n),p1):ints_set(ints_set(ints_set(ints_set(p0,(s0??=f16(ctx,p1)),(2n)),((s0??=f16(ctx,p1))+(1n)),p2),(2n),(ints_get(p0,(2n),(0n))-(1n))),(3n),(ints_get(p0,(3n),(0n))+(1n))));
}
function f32(ctx,p0,p1){
  return ((ints_get(p0,(1n),(1n))>p1)?ints_set(p0,(0n),(1n)):((f20(ctx,p0,ints_get(p0,(1n),(1n)))===(2n))?ints_set(p0,(1n),(ints_get(p0,(1n),(1n))+(1n))):f30(ctx,p0,p1,ints_get(p0,(1n),(1n)))));
}
function f33(ctx,p0,p1,p2,p3,p4,p5){
  let s0;
  return (((p3<(1n))||(p3>p1))?f29(ctx,p0,(4n),p2):(((s0??=f20(ctx,p0,p3))===(1n))?f29(ctx,p0,(3n),p3):(((s0??=f20(ctx,p0,p3))===(2n))?ints_set(p0,(p4+(1n)),(p5+(1n))):f30(ctx,p0,p1,p3))));
}
function f34(ctx,p0,p1,p2,p3){
  let s0;
  return f31(ctx,p0,p2,f28(p3,((p3===(1n))?(s0??=f18(ctx,p1,p2,(1n))):f19(ctx,p0,(s0??=f18(ctx,p1,p2,(1n))))),f19(ctx,p0,f18(ctx,p1,p2,(2n))),f19(ctx,p0,f18(ctx,p1,p2,(3n)))));
}
function f35(ctx,p0,p1,p2,p3){
  let s0;
  return ((((f21(ctx,f18(ctx,p1,ints_get(p0,(s0??=f17(ctx,p2,p3)),(0n)),(0n)))<(0n))||(ints_get(p0,((s0??=f17(ctx,p2,p3))+(1n)),(0n))<(0n)))||(ints_get(p0,((s0??=f17(ctx,p2,p3))+(1n)),(0n))>f21(ctx,f18(ctx,p1,ints_get(p0,(s0??=f17(ctx,p2,p3)),(0n)),(0n)))))?f29(ctx,p0,(4n),ints_get(p0,(s0??=f17(ctx,p2,p3)),(0n))):((ints_get(p0,((s0??=f17(ctx,p2,p3))+(1n)),(0n))<f21(ctx,f18(ctx,p1,ints_get(p0,(s0??=f17(ctx,p2,p3)),(0n)),(0n))))?f33(ctx,p0,p2,ints_get(p0,(s0??=f17(ctx,p2,p3)),(0n)),f18(ctx,p1,ints_get(p0,(s0??=f17(ctx,p2,p3)),(0n)),(ints_get(p0,((s0??=f17(ctx,p2,p3))+(1n)),(0n))+(1n))),(s0??=f17(ctx,p2,p3)),ints_get(p0,((s0??=f17(ctx,p2,p3))+(1n)),(0n))):f34(ctx,p0,p1,ints_get(p0,(s0??=f17(ctx,p2,p3)),(0n)),f18(ctx,p1,ints_get(p0,(s0??=f17(ctx,p2,p3)),(0n)),(0n)))));
}
function f36(ctx,p0,p1,p2,p3){
  return ((ints_get(p0,(0n),(4n))!==(0n))?p0:(((ints_get(p0,(2n),(0n))<(0n))||(ints_get(p0,(2n),(0n))>p3))?f29(ctx,p0,(4n),(0n)):((ints_get(p0,(2n),(0n))===(0n))?f32(ctx,p0,p3):f35(ctx,p0,p2,p3,ints_get(p0,(2n),(0n))))));
}
function f37(p0,p1){
  return ints_set(p0,p1,(0n));
}
function f38(ctx,p0,p1,p2){
  return ((((p2<(0n))||(ints_len(p1)!==((4n)*p2)))||(ints_len(p0)<f15(p2)))?f29(ctx,p0,(4n),(0n)):iterate((...xs)=>f36(ctx,...xs),((10n)*(p2+(1n))),ints_set(((q0,q1)=>{if(q0<=0n)return q1;const r=q1.slice();for(let i=0n;i<q0;i++){const at=i,item=(0n);if(at>=0n&&at<BigInt(r.length))r[Number(at)]=item;}return Object.freeze(r);})(ints_len(p0),p0),(1n),(1n)),p1,p2));
}
export const nativeFunctions=Object.freeze(Object.assign(Object.create(null),Object.fromEntries([["type_conditional",f0],["type_not",f1],["type_neg",f2],["type_logical",f3],["type_equality",f4],["type_arithmetic",f5],["type_order",f6],["type_text_len",f7],["type_text_at",f8],["type_text_slice",f9],["type_text_concat",f10],["type_ints_len",f11],["type_ints_get",f12],["type_ints_concat",f13],["type_ints_set",f14],["tg_capacity",f15],["tg_address",(p0)=>f16(new Map(),p0)],["tg_frame",(p0,p1)=>f17(new Map(),p0,p1)],["tg_fact",(p0,p1,p2)=>f18(new Map(),p0,p1,p2)],["tg_value",(p0,p1)=>f19(new Map(),p0,p1)],["tg_colour",(p0,p1)=>f20(new Map(),p0,p1)],["tg_arity",(p0)=>f21(new Map(),p0)],["tg_valid",f22],["tg_same",f23],["tg_numeric",f24],["tg_branch",f25],["tg_text",f26],["tg_collection",f27],["tg_rule",f28],["tg_fail",(p0,p1,p2)=>f29(new Map(),p0,p1,p2)],["tg_push",(p0,p1,p2)=>f30(new Map(),p0,p1,p2)],["tg_finish",(p0,p1,p2)=>f31(new Map(),p0,p1,p2)],["tg_root",(p0,p1)=>f32(new Map(),p0,p1)],["tg_operand",(p0,p1,p2,p3,p4,p5)=>f33(new Map(),p0,p1,p2,p3,p4,p5)],["tg_evaluate",(p0,p1,p2,p3)=>f34(new Map(),p0,p1,p2,p3)],["tg_active",(p0,p1,p2,p3)=>f35(new Map(),p0,p1,p2,p3)],["tg_step",(p0,p1,p2,p3)=>f36(new Map(),p0,p1,p2,p3)],["tg_clear",f37],["tg_solve",(p0,p1,p2)=>f38(new Map(),p0,p1,p2)]])));

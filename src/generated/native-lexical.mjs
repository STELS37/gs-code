// Generated from canonical GS Code IR. Regenerate from the GS source.
export const semanticHash="be3203ba70d59e3a3d862fba7cec4acb2b5ff5e8917bdb7f76d766b04b38bdd8";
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
function text_at(value,index){
  return index<0n||index>=BigInt(value.length)?-1n:BigInt(value.charCodeAt(Number(index)));
}
function text_len(value){return BigInt(value.length);}
function f0(p0){
  return (((((((((((((p0>=(9n))&&(p0<=(13n)))||(p0===(32n)))||(p0===(160n)))||(p0===(5760n)))||((p0>=(8192n))&&(p0<=(8202n))))||(p0===(8232n)))||(p0===(8233n)))||(p0===(8239n)))||(p0===(8287n)))||(p0===(12288n)))||(p0===(65279n)))?(1n):(((((p0>=(65n))&&(p0<=(90n)))||((p0>=(97n))&&(p0<=(122n))))||(p0===(95n)))?(2n):(((p0>=(48n))&&(p0<=(57n)))?(3n):((((((((((((((p0===(40n))||(p0===(41n)))||(p0===(43n)))||(p0===(42n)))||(p0===(45n)))||(p0===(33n)))||(p0===(60n)))||(p0===(62n)))||(p0===(44n)))||(p0===(58n)))||(p0===(59n)))||(p0===(61n)))||(p0===(63n)))?(4n):(0n)))));
}
function f1(ctx,p0,p1){
  let cache=ctx.get("f1");if(!cache){cache=new Map();ctx.set("f1",cache);}
  const key=String(p0)+","+String(p1);if(cache.has(key))return cache.get(key);
  const value=((((((p0===(45n))||(p0===(61n)))&&(p1===(62n)))||(((((p0===(61n))||(p0===(33n)))||(p0===(60n)))||(p0===(62n)))&&(p1===(61n))))||((p0===(38n))&&(p1===(38n))))||((p0===(124n))&&(p1===(124n))));cache.set(key,value);return value;
}
function f2(ctx,p0){
  let cache=ctx.get("f2");if(!cache){cache=new Map();ctx.set("f2",cache);}
  const key=p0;if(cache.has(key))return cache.get(key);
  const value=((p0===(5n))?(46n):((p0===(6n))?(34n):((p0===(7n))?(92n):((p0===(8n))?(47n):((p0===(9n))?(10n):(-1n))))));cache.set(key,value);return value;
}
function f3(ctx,p0){
  let cache=ctx.get("f3");if(!cache){cache=new Map();ctx.set("f3",cache);}
  const key=p0;if(cache.has(key))return cache.get(key);
  const value=((p0<(0n))?(10n):((p0===f2(ctx,(5n)))?(5n):((p0===f2(ctx,(6n)))?(6n):((p0===f2(ctx,(7n)))?(7n):((p0===f2(ctx,(8n)))?(8n):((p0===f2(ctx,(9n)))?(9n):f0(p0)))))));cache.set(key,value);return value;
}
function f4(ctx,p0){
  let s0;
  return ((((s0??=f3(ctx,p0))===(1n))||((s0??=f3(ctx,p0))===(9n)))?(1n):(((s0??=f3(ctx,p0))===(6n))?(5n):(((s0??=f3(ctx,p0))===(2n))?(2n):(((s0??=f3(ctx,p0))===(3n))?(3n):(((((((s0??=f3(ctx,p0))===(8n))||f1(ctx,p0,(62n)))||f1(ctx,p0,(61n)))||f1(ctx,p0,(38n)))||f1(ctx,p0,(124n)))?(8n):(((s0??=f3(ctx,p0))===(4n))?(6n):(0n)))))));
}
function f5(ctx,p0,p1){
  let s0,s1;
  return (((s0??=f4(ctx,p0))===(8n))?((((s1??=f3(ctx,p0))===(8n))&&(f3(ctx,p1)===(8n)))?(4n):(f1(ctx,p0,p1)?(7n):(((s1??=f3(ctx,p0))===(4n))?(6n):(0n)))):(s0??=f4(ctx,p0)));
}
function f6(p0){
  return (((p0===(4n))||(p0===(7n)))?(2n):(1n));
}
function f7(p0){
  return (((p0===(1n))||(p0===(4n)))?(0n):((p0===(5n))?(2n):(1n)));
}
function f8(ctx,p0,p1){
  let cache=ctx.get("f8");if(!cache){cache=new Map();ctx.set("f8",cache);}
  const key=String(p0)+","+String(p1);if(cache.has(key))return cache.get(key);
  const value=((p0===(1n))?(((p1===(1n))||(p1===(9n)))?(1n):(0n)):((p0===(2n))?(((p1===(2n))||(p1===(3n)))?(1n):((p1===(5n))?(4n):(0n))):((p0===(3n))?((p1===(3n))?(1n):(0n)):((p0===(4n))?(((p1===(9n))||(p1===(10n)))?(0n):(1n)):((p0===(5n))?((p1===(10n))?(5n):((p1===(6n))?(3n):((p1===(7n))?(2n):(1n)))):(0n))))));cache.set(key,value);return value;
}
function f9(p0){
  return ((p0===(2n))?(2n):(0n));
}
function f10(p0){
  return (((p0===(200n))||(p0===(201n)))?p0:((p0===(104n))?(14n):((p0===(107n))?(10n):(((p0>=(101n))&&(p0<=(105n)))?(p0-(100n)):((((p0>=(1n))&&(p0<=(5n)))||((p0>=(10n))&&(p0<=(15n))))?p0:(0n))))));
}
function f11(p0){
  return (((p0>=(1n))&&(p0<=(7n)))?((100n)+p0):(200n));
}
function f12(ctx,p0,p1){
  return f11(f5(ctx,p0,p1));
}
function f13(ctx,p0,p1,p2){
  let s0;
  return ((f8(ctx,p0,(s0??=f3(ctx,p1)))===(4n))?f9(f3(ctx,p2)):f8(ctx,p0,(s0??=f3(ctx,p1))));
}
function f14(p0,p1){
  return ((p1===(3n))?(0n):((p1===(5n))?(201n):(((p0>=(1n))&&(p0<=(5n)))?((p1===(2n))?((10n)+p0):p0):(0n))));
}
function f15(ctx,p0,p1,p2){
  let s0,s1;
  return (((p0===(200n))||(p0===(201n)))?p0:((p1<(0n))?(((p0===(5n))||(p0===(15n)))?(201n):(0n)):(((p0>=(10n))&&(p0<=(15n)))?(p0-(10n)):(((p0<(1n))||(p0>(5n)))?(s0??=f12(ctx,p1,p2)):(((s1??=f13(ctx,p0,p1,p2))===(0n))?(s0??=f12(ctx,p1,p2)):f14(p0,(s1??=f13(ctx,p0,p1,p2))))))));
}
function f16(ctx,p0,p1,p2){
  let cache=ctx.get("f16");if(!cache){cache=new Map();ctx.set("f16",cache);}
  const key=String(p0)+","+String(p1)+","+String(p2);if(cache.has(key))return cache.get(key);
  const value=f15(ctx,f10(p0),p1,p2);cache.set(key,value);return value;
}
function f17(ctx,p0,p1,p2){
  return ints_set(p0,p1,f16(ctx,ints_get(p0,(p1-(1n)),(0n)),text_at(p2,p1),text_at(p2,(p1+(1n)))));
}
function f18(ctx,p0,p1){
  return iterate((...xs)=>f17(ctx,...xs),((ints_len(p0)<=(text_len(p1)+(1n)))?ints_len(p0):(text_len(p1)+(1n))),p0,p1);
}
function f19(ctx,p0,p1,p2){
  return ints_set(p0,p1,f16(ctx,ints_get(p0,(p1-(1n)),(0n)),ints_get(p2,p1,(-1n)),ints_get(p2,(p1+(1n)),(-1n))));
}
function f20(ctx,p0,p1){
  return iterate((...xs)=>f19(ctx,...xs),((ints_len(p0)<=(ints_len(p1)+(1n)))?ints_len(p0):(ints_len(p1)+(1n))),p0,p1);
}
export const nativeFunctions=Object.freeze(Object.assign(Object.create(null),Object.fromEntries([["lexical_class",f0],["lexical_pair",(p0,p1)=>f1(new Map(),p0,p1)],["lexical_singleton",(p0)=>f2(new Map(),p0)],["lexical_symbol",(p0)=>f3(new Map(),p0)],["lexical_prefix",(p0)=>f4(new Map(),p0)],["lexical_start",(p0,p1)=>f5(new Map(),p0,p1)],["lexical_width",f6],["lexical_output",f7],["lexical_span",(p0,p1)=>f8(new Map(),p0,p1)],["lexical_follow",f9],["lexical_trace_next",f10],["lexical_trace_begin_mode",f11],["lexical_trace_begin",(p0,p1)=>f12(new Map(),p0,p1)],["lexical_trace_action",(p0,p1,p2)=>f13(new Map(),p0,p1,p2)],["lexical_trace_continue",f14],["lexical_trace_apply",(p0,p1,p2)=>f15(new Map(),p0,p1,p2)],["lexical_trace_mark",(p0,p1,p2)=>f16(new Map(),p0,p1,p2)],["lexical_trace_step",(p0,p1,p2)=>f17(new Map(),p0,p1,p2)],["lexical_trace",(p0,p1)=>f18(new Map(),p0,p1)],["lexical_trace_units_step",(p0,p1,p2)=>f19(new Map(),p0,p1,p2)],["lexical_trace_units",(p0,p1)=>f20(new Map(),p0,p1)]])));

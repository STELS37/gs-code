// Generated from canonical GS Code IR. Regenerate from the GS source.
export const semanticHash="1a14349675632d87116d5fc9c638667c5dbb3f5de419a4676a75225fa1cfb9b8";
export class NativeCompiledPreconditionError extends Error {
  constructor(callee,values){super("GS precondition failed for "+callee);this.name="NativeCompiledPreconditionError";this.callee=callee;this.argumentsMap=values;}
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
export const nativeFunctions=Object.freeze(Object.assign(Object.create(null),Object.fromEntries([["type_conditional",f0],["type_not",f1],["type_neg",f2],["type_logical",f3],["type_equality",f4],["type_arithmetic",f5],["type_order",f6],["type_text_len",f7],["type_text_at",f8],["type_text_slice",f9],["type_text_concat",f10],["type_ints_len",f11],["type_ints_get",f12],["type_ints_concat",f13],["type_ints_set",f14]])));

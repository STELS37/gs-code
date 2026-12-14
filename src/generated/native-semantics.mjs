// Generated from canonical GS Code IR. Regenerate from the GS source.
export const semanticHash="be7f9a9974bd96c01a4d991148cdf42c80e63aeb92b38969d83d788ccdfedd2d";
export class NativeCompiledPreconditionError extends Error {
  constructor(callee,values){super("GS precondition failed for "+callee);this.name="NativeCompiledPreconditionError";this.callee=callee;this.argumentsMap=values;}
}
function ints(...values){return Object.freeze(values);}
function nativeEqual(a,b){
  if(a===b)return true;
  return Array.isArray(a)&&Array.isArray(b)&&a.length===b.length&&a.every((v,i)=>v===b[i]);
}
function f0(){
  return ints((0n),(0n),(0n),(1n));
}
function f1(){
  return ints((1n),(0n),(0n),(1n));
}
function f2(){
  return ints((1n),(1n),(1n),(1n),(2n),(1n));
}
function f3(){
  return ints((0n),(0n),(0n),(0n),(0n));
}
function f4(){
  return ints((1n),(4n),(4n),(1n),(4n),(1n),(1n));
}
function f5(){
  return ints((2n),(1n),(1n),(-1n),(-1n),(-1n),(1n));
}
function f6(){
  return ints((2n),(3n),(4n),(-1n),(-1n),(-1n),(1n),(1n));
}
function f7(p0){
  return (p0?(1n):(2n));
}
function f8(p0){
  return (p0?(1n):(0n));
}
function f9(p0){
  return (p0?(0n):(1n));
}
function f10(p0,p1){
  return (p0+p1);
}
function f11(p0,p1){
  return (p0-p1);
}
function f12(p0,p1){
  return (p0*p1);
}
function f13(p0){
  return (-p0);
}
function f14(p0){
  return (!p0);
}
function f15(p0,p1){
  return (p0<p1);
}
function f16(p0,p1){
  return (p0<=p1);
}
function f17(p0,p1){
  return (p0>p1);
}
function f18(p0,p1){
  return (p0>=p1);
}
function f19(p0,p1){
  return (p0===p1);
}
function f20(p0,p1){
  return (p0!==p1);
}
function f21(p0,p1){
  return (p0===p1);
}
function f22(p0,p1){
  return (p0!==p1);
}
function f23(p0,p1){
  return (p0===p1);
}
function f24(p0,p1){
  return (p0!==p1);
}
function f25(p0,p1){
  return (nativeEqual(p0,p1));
}
function f26(p0,p1){
  return (!nativeEqual(p0,p1));
}
export const nativeFunctions=Object.freeze(Object.assign(Object.create(null),Object.fromEntries([["construct_prefix",f0],["construct_infix",f1],["construct_conditional",f2],["signature_call",f3],["signature_map_ints",f4],["signature_iterate",f5],["signature_fold",f6],["select_if",f7],["select_and",f8],["select_or",f9],["eval_add",f10],["eval_sub",f11],["eval_mul",f12],["eval_neg",f13],["eval_not",f14],["eval_lt",f15],["eval_lte",f16],["eval_gt",f17],["eval_gte",f18],["eval_eq_int",f19],["eval_ne_int",f20],["eval_eq_bool",f21],["eval_ne_bool",f22],["eval_eq_text",f23],["eval_ne_text",f24],["eval_eq_ints",f25],["eval_ne_ints",f26]])));

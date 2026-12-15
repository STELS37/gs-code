// Generated from canonical GS Code IR. Regenerate from the GS source.
export const semanticHash="d450b3d40c37797b205c9596abf4b3d80a671d58980201034774601d48f3116d";
export class NativeCompiledPreconditionError extends Error {
  constructor(callee,values){super("GS precondition failed for "+callee);this.name="NativeCompiledPreconditionError";this.callee=callee;this.argumentsMap=values;}
}
function ints(...values){return Object.freeze(values);}
function nativeEqual(a,b){
  if(a===b)return true;
  if(Array.isArray(a)||Array.isArray(b))
    return Array.isArray(a)&&Array.isArray(b)&&a.length===b.length&&a.every((v,i)=>v===b[i]);
  if(!a||!b||typeof a!=="object"||typeof b!=="object")return false;
  const keys=Object.keys(a);
  return keys.length===Object.keys(b).length&&keys.every(k=>Object.hasOwn(b,k)&&nativeEqual(a[k],b[k]));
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
function f7(){
  return ints((1n),(0n),(1n),(1n));
}
function f8(){
  return ints((1n),(0n),(2n),(2n));
}
function f9(){
  return ints((2n),(1n),(2n),(3n));
}
function f10(){
  return ints((2n),(0n),(2n),(4n));
}
function f11(){
  return ints((4n),(0n),(2n),(5n));
}
function f12(){
  return ints((1n),(-1n),(2n),(6n));
}
function f13(p0){
  return (p0?(1n):(2n));
}
function f14(p0){
  return (p0?(1n):(0n));
}
function f15(p0){
  return (p0?(0n):(1n));
}
function f16(p0,p1){
  return (p0+p1);
}
function f17(p0,p1){
  return (p0-p1);
}
function f18(p0,p1){
  return (p0*p1);
}
function f19(p0){
  return (-p0);
}
function f20(p0){
  return (!p0);
}
function f21(p0,p1){
  return (p0<p1);
}
function f22(p0,p1){
  return (p0<=p1);
}
function f23(p0,p1){
  return (p0>p1);
}
function f24(p0,p1){
  return (p0>=p1);
}
function f25(p0,p1){
  return (p0===p1);
}
function f26(p0,p1){
  return (p0!==p1);
}
function f27(p0,p1){
  return (p0===p1);
}
function f28(p0,p1){
  return (p0!==p1);
}
function f29(p0,p1){
  return (p0===p1);
}
function f30(p0,p1){
  return (p0!==p1);
}
function f31(p0,p1){
  return (nativeEqual(p0,p1));
}
function f32(p0,p1){
  return (!nativeEqual(p0,p1));
}
export const nativeFunctions=Object.freeze(Object.assign(Object.create(null),Object.fromEntries([["construct_prefix",f0],["construct_infix",f1],["construct_conditional",f2],["signature_call",f3],["signature_map_ints",f4],["signature_iterate",f5],["signature_fold",f6],["reduction_sum",f7],["reduction_count",f8],["reduction_all",f9],["reduction_any",f10],["reduction_filter_ints",f11],["reduction_find_index",f12],["select_if",f13],["select_and",f14],["select_or",f15],["eval_add",f16],["eval_sub",f17],["eval_mul",f18],["eval_neg",f19],["eval_not",f20],["eval_lt",f21],["eval_lte",f22],["eval_gt",f23],["eval_gte",f24],["eval_eq_int",f25],["eval_ne_int",f26],["eval_eq_bool",f27],["eval_ne_bool",f28],["eval_eq_text",f29],["eval_ne_text",f30],["eval_eq_ints",f31],["eval_ne_ints",f32]])));

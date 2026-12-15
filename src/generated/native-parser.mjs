// Generated from canonical GS Code IR. Regenerate from the GS source.
export const semanticHash="210cb253849d704b3b5eff1921103c72d50476d8f81ec0a39c0f2f719945033a";
export class NativeCompiledPreconditionError extends Error {
  constructor(callee,values){super("GS precondition failed for "+callee);this.name="NativeCompiledPreconditionError";this.callee=callee;this.argumentsMap=values;}
}
function ints(...values){return Object.freeze(values);}
function f0(p0,p1,p2){
  return ((p0===(7n))?(10n):(((p0>=(1n))&&(p0<=(4n)))?p0:(((p0===(5n))&&p1)?(5n):((p0===(6n))?(6n):(((p1&&(p2>=(1n)))&&(p2<=(3n)))?(p2+(6n)):(0n))))));
}
function f1(p0,p1){
  return (p1>=p0);
}
function f2(){
  return ints((0n),(41n),(1n),(2n));
}
function f3(){
  return ints((1n),(2n),(1n),(1n),(0n),(1n),(1n));
}
function f4(){
  return ints((0n),(0n),(0n),(0n),(0n));
}
function f5(){
  return ints((2n),(1n),(0n),(0n),(0n));
}
function f6(p0,p1){
  return ((p0===(0n))?((p1===(1n))?(0n):(1n)):(((p0===(1n))&&(p1===(2n)))?(2n):(0n)));
}
function f7(p0,p1){
  return ((!p0)&&p1);
}
export const nativeFunctions=Object.freeze(Object.assign(Object.create(null),Object.fromEntries([["parser_atom",f0],["parser_follow",f1],["parser_group",f2],["parser_call_iteration",f3],["parser_call_primitive",f4],["parser_call_direct",f5],["parser_argument",f6],["parser_continue",f7]])));

// Generated from canonical GS Code IR. Regenerate from the GS source.
export const semanticHash="6368746e90cea656674537524422148a7c73174912470e371a2dbef083d07f79";
export class NativeCompiledPreconditionError extends Error {
  constructor(callee,values){super("GS precondition failed for "+callee);this.name="NativeCompiledPreconditionError";this.callee=callee;this.argumentsMap=values;}
}
function f0(){
  return (220n);
}
function f1(){
  return (16n);
}
function f2(p0,p1,p2){
  if(!((((p0>=(1n))&&(p1>=(1n)))&&(p2>=(0n)))))throw new NativeCompiledPreconditionError("grid_required",new Map([["columns",p0],["minimum",p1],["gap",p2]]));
  return ((p0*(p1+p2))-p2);
}
function f3(p0,p1){
  if(!(((p0>=(1n))&&(p1>=(1n)))))throw new NativeCompiledPreconditionError("grid_span",new Map([["requested",p0],["columns",p1]]));
  return ((p0<=p1)?p0:p1);
}
function f4(p0,p1,p2){
  if(!(((((p0>=(0n))&&(p0<p2))&&(p1>=(1n)))&&(p1<=p2))))throw new NativeCompiledPreconditionError("grid_skip",new Map([["cursor",p0],["span",p1],["columns",p2]]));
  return (((p0+p1)<=p2)?(0n):(p2-p0));
}
export const nativeFunctions=Object.freeze(Object.assign(Object.create(null),Object.fromEntries([["grid_minimum",f0],["grid_gap",f1],["grid_required",f2],["grid_span",f3],["grid_skip",f4]])));

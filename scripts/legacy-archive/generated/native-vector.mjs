// Generated from canonical GS Code IR. Regenerate from the GS source.
export const semanticHash="23414da3efbf729bc7fe49948fb3b70e6d0f482f60c8dfff153556c361f09e36";
export class NativeCompiledPreconditionError extends Error {
  constructor(callee,values){super("GS precondition failed for "+callee);this.name="NativeCompiledPreconditionError";this.callee=callee;this.argumentsMap=values;}
}
function f0(p0,p1){
  if(!((p1>=(0n))))throw new NativeCompiledPreconditionError("vector_coord",new Map([["value",p0],["limit",p1]]));
  return ((p0<(0n))?(0n):((p0>p1)?p1:p0));
}
function f1(p0,p1){
  return ((p0<=p1)?p0:p1);
}
function f2(p0,p1){
  return ((p0>=p1)?p0:p1);
}
export const nativeFunctions=Object.freeze(Object.assign(Object.create(null),Object.fromEntries([["vector_coord",f0],["vector_lower",f1],["vector_upper",f2]])));

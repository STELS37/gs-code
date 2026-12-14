// Generated from canonical GS Code IR. Regenerate from the GS source.
export const semanticHash="0a5f2900f39b6eae2b7d005a854e73d04c1d5de1af2bf74fd4d366e6bbad1315";
export class NativeCompiledPreconditionError extends Error {
  constructor(callee,values){super("GS precondition failed for "+callee);this.name="NativeCompiledPreconditionError";this.callee=callee;this.argumentsMap=values;}
}
function f0(p0){
  return ((p0<(0n))?(-p0):p0);
}
function f1(p0,p1,p2,p3){
  return ((p0*p2)+(p1*p3));
}
function f2(p0,p1,p2,p3){
  return ((p0&&(p1>(0n)))?p1:((p2&&(p3<(0n)))?p3:(0n)));
}
export const nativeFunctions=Object.freeze(Object.assign(Object.create(null),Object.fromEntries([["integer_abs",f0],["linear_combination",f1],["choose_interval_value",f2]])));

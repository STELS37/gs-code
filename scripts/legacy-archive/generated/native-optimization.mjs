// Generated from canonical GS Code IR. Regenerate from the GS source.
export const semanticHash="e3f22749a1f0a79a6b81c92d8f8b5797514f8ae1399048b7a6e76a19c1bc2021";
export class NativeCompiledPreconditionError extends Error {
  constructor(callee,values){super("GS precondition failed for "+callee);this.name="NativeCompiledPreconditionError";this.callee=callee;this.argumentsMap=values;}
}
function f0(p0,p1,p2,p3){
  return ((p0+p2)+((p1+p3)*(3n)));
}
function f1(p0,p1,p2,p3){
  return ((p0<p2)||((p0===p2)&&(p1<p3)));
}
export const nativeFunctions=Object.freeze(Object.assign(Object.create(null),Object.fromEntries([["arithmetic_cost",f0],["prefer_implementation",f1]])));

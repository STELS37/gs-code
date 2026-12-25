// Generated from canonical GS Code IR. Regenerate from the GS source.
export const semanticHash="263c5ce7c617435c0eb2f86d24bdf0971640c9b1ce27374fcbc0cc33767dad56";
export class NativeCompiledPreconditionError extends Error {
  constructor(callee,values){super("GS precondition failed for "+callee);this.name="NativeCompiledPreconditionError";this.callee=callee;this.argumentsMap=values;}
}
function f0(p0){
  if(!(((p0>=(0n))&&(p0<=(1024n)))))throw new NativeCompiledPreconditionError("motion_linear",new Map([["t",p0]]));
  return (p0*(1048576n));
}
function f1(p0){
  if(!(((p0>=(0n))&&(p0<=(1024n)))))throw new NativeCompiledPreconditionError("motion_smooth",new Map([["t",p0]]));
  return ((p0*p0)*((3072n)-((2n)*p0)));
}
function f2(p0,p1,p2){
  if(!(((p2>=(0n))&&(p2<=(1073741824n)))))throw new NativeCompiledPreconditionError("motion_mix",new Map([["a",p0],["b",p1],["w",p2]]));
  return ((p0*(1073741824n))+((p1-p0)*p2));
}
export const nativeFunctions=Object.freeze(Object.assign(Object.create(null),Object.fromEntries([["motion_linear",f0],["motion_smooth",f1],["motion_mix",f2]])));

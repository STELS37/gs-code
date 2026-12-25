// Generated from canonical GS Code IR. Regenerate from the GS source.
export const semanticHash="2fcc3528edea934eaf0d644c9f01597127305e8a2fecb4e34700531a5b2d2a1f";
export class NativeCompiledPreconditionError extends Error {
  constructor(callee,values){super("GS precondition failed for "+callee);this.name="NativeCompiledPreconditionError";this.callee=callee;this.argumentsMap=values;}
}
function f0(p0,p1,p2,p3,p4,p5){
  return ((p4*(p0+(-p2)))+(p5*(p1+(-p3))));
}
function f1(p0,p1){
  if(!((p1>=(0n))))throw new NativeCompiledPreconditionError("gradient_phase",new Map([["n",p0],["d",p1]]));
  return ((p0<=(0n))?(0n):((p0>=p1)?(p1*(255n)):(p0*(255n))));
}
export const nativeFunctions=Object.freeze(Object.assign(Object.create(null),Object.fromEntries([["gradient_project",f0],["gradient_phase",f1]])));

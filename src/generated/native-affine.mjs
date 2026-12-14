// Generated from canonical GS Code IR. Regenerate from the GS source.
export const semanticHash="028169fed0b5ae25d5bfe5b9f9fb3183fb10657daeccc7cf64505fb444d63054";
export class NativeCompiledPreconditionError extends Error {
  constructor(callee,values){super("GS precondition failed for "+callee);this.name="NativeCompiledPreconditionError";this.callee=callee;this.argumentsMap=values;}
}
function f0(p0,p1,p2,p3,p4){
  return (((p0*p2)+(p1*p3))+((1048576n)*p4));
}
function f1(p0,p1,p2,p3){
  return ((p0*p3)-(p1*p2));
}
function f2(p0,p1){
  return ((p1-p0)*(p1+p0));
}
function f3(p0,p1){
  const t0=(p0*p1);
  return (t0+t0);
}
function f4(p0,p1){
  return ((p1*p1)+(p0*p0));
}
function f5(p0,p1){
  let s0,s1;
  return (((s0??=f2(p0,p1))*(s0??=f2(p0,p1)))+((s1??=f3(p0,p1))*(s1??=f3(p0,p1))));
}
export const nativeFunctions=Object.freeze(Object.assign(Object.create(null),Object.fromEntries([["affine_component",f0],["affine_det",f1],["circle_x",f2],["circle_y",f3],["circle_den",f4],["circle_radius",f5]])));

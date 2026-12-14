// Generated from canonical GS Code IR. Regenerate from the GS source.
export const semanticHash="814c998fb771177e9333c01770aa7e97111b8a8b4c9dd89def0d4ab721c589ba";
export class NativeCompiledPreconditionError extends Error {
  constructor(callee,values){super("GS precondition failed for "+callee);this.name="NativeCompiledPreconditionError";this.callee=callee;this.argumentsMap=values;}
}
function f0(p0,p1,p2){
  if(!(((((((p0>=(0n))&&(p0<=(255n)))&&(p1>=(0n)))&&(p1<=(255n)))&&(p2>=(0n)))&&(p2<=(255n)))))throw new NativeCompiledPreconditionError("raster_over",new Map([["src",p0],["dst",p1],["alpha",p2]]));
  return ((p1*(255n))+((p0-p1)*p2));
}
function f1(p0,p1,p2,p3,p4){
  return ((p0*(p3-p4))+(p2*(p4-p1)));
}
function f2(p0,p1,p2){
  return (((p0*p0)*(p1-p2))*(p1+p2));
}
export const nativeFunctions=Object.freeze(Object.assign(Object.create(null),Object.fromEntries([["raster_over",f0],["raster_crossing",f1],["raster_ellipse_limit",f2]])));

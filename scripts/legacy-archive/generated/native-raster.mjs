// Generated from canonical GS Code IR. Regenerate from the GS source.
export const semanticHash="3cb33615dbabd0fd6eda760d27bec250f9ed6667d62392f5a24f572a44e260c2";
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
function f3(p0,p1){
  return (((p0*p1)*(4n))+(16384n));
}
export const nativeFunctions=Object.freeze(Object.assign(Object.create(null),Object.fromEntries([["raster_over",f0],["raster_crossing",f1],["raster_ellipse_limit",f2],["raster_frame_bytes",f3]])));

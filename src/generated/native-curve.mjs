// Generated from canonical GS Code IR. Regenerate from the GS source.
export const semanticHash="7ab15150d6da45c4560b39dc868a6b49f148837f2bc108020c6f519af6a99485";
export class NativeCompiledPreconditionError extends Error {
  constructor(callee,values){super("GS precondition failed for "+callee);this.name="NativeCompiledPreconditionError";this.callee=callee;this.argumentsMap=values;}
}
function f0(ctx,p0,p1,p2){
  let cache=ctx.get("f0");if(!cache){cache=new Map();ctx.set("f0",cache);}
  const key=String(p0)+","+String(p1)+","+String(p2);if(cache.has(key))return cache.get(key);
  const value=((((3n)*p1)-((2n)*p0))-p2);cache.set(key,value);return value;
}
function f1(p0,p1,p2,p3){
  return (((p0+p1)+((2n)*(p1+p2)))+(p2+p3));
}
function f2(ctx,p0,p1,p2,p3,p4,p5){
  return ((p4*p5)*((p5*f0(ctx,p0,p1,p3))+(p4*f0(ctx,p3,p2,p0))));
}
function f3(p0,p1,p2){
  return ((p0+p1)+(p1+p2));
}
export const nativeFunctions=Object.freeze(Object.assign(Object.create(null),Object.fromEntries([["curve_defect",(p0,p1,p2)=>f0(new Map(),p0,p1,p2)],["curve_mid",f1],["curve_chord_difference",(p0,p1,p2,p3,p4,p5)=>f2(new Map(),p0,p1,p2,p3,p4,p5)],["curve_quad_mid",f3]])));

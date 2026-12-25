// Generated from canonical GS Code IR. Regenerate from the GS source.
export const semanticHash="8e9eb8e4f09b3fd3c4298df76a2fc18ad4caabf2704c17f47a2e6d1d6ab88bc2";
export class NativeCompiledPreconditionError extends Error {
  constructor(callee,values){super("GS precondition failed for "+callee);this.name="NativeCompiledPreconditionError";this.callee=callee;this.argumentsMap=values;}
}
function f0(ctx,p0,p1,p2){
  let cache=ctx.get("f0");if(!cache){cache=new Map();ctx.set("f0",cache);}
  const key=String(p0)+","+String(p1)+","+String(p2);if(cache.has(key))return cache.get(key);
  const value=(((p0<=p2)&&(p2<p1))?(1n):(((p1<=p2)&&(p2<p0))?(-1n):(0n)));cache.set(key,value);return value;
}
function f1(ctx,p0,p1,p2){
  return (f0(ctx,p0,p1,p2)+f0(ctx,p1,p0,p2));
}
function f2(p0,p1){
  if(!(((p1>=(-1n))&&(p1<=(1n)))))throw new NativeCompiledPreconditionError("path_even_crossing",new Map([["inside",p0],["delta",p1]]));
  return ((p1===(0n))?p0:(!p0));
}
export const nativeFunctions=Object.freeze(Object.assign(Object.create(null),Object.fromEntries([["path_crossing_sign",(p0,p1,p2)=>f0(new Map(),p0,p1,p2)],["path_reverse_sign",(p0,p1,p2)=>f1(new Map(),p0,p1,p2)],["path_even_crossing",f2]])));

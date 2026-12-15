// Generated from canonical GS Code IR. Regenerate from the GS source.
export const semanticHash="f0a806cc1793d351649652369820aee83dc54e3c2eddfde9a769207e0e33e195";
export class NativeCompiledPreconditionError extends Error {
  constructor(callee,values){super("GS precondition failed for "+callee);this.name="NativeCompiledPreconditionError";this.callee=callee;this.argumentsMap=values;}
}
function f0(p0){
  if(!(((p0>=(0n))&&(p0<=(4294967295n)))))throw new NativeCompiledPreconditionError("state_chunk_stride",new Map([["n",p0]]));
  return ((p0<=(32n))?(1n):((p0<=(1024n))?(32n):((p0<=(32768n))?(1024n):((p0<=(1048576n))?(32768n):((p0<=(33554432n))?(1048576n):((p0<=(1073741824n))?(33554432n):(1073741824n)))))));
}
function f1(p0){
  if(!(((p0>=(0n))&&(p0<=(4294967295n)))))throw new NativeCompiledPreconditionError("state_ordinal_stride",new Map([["n",p0]]));
  return ((p0<=(32768n))?(1024n):((p0<=(1048576n))?(32768n):((p0<=(33554432n))?(1048576n):((p0<=(1073741824n))?(33554432n):(1073741824n)))));
}
function f2(p0){
  return ((p0<(256n))?(0n):((p0<(1024n))?(1n):(2n)));
}
function f3(p0,p1,p2,p3){
  if(!((((p0>=(0n))&&(p0<=p1))&&(p1<p2))))throw new NativeCompiledPreconditionError("state_rank_lo",new Map([["lo",p0],["mid",p1],["hi",p2],["skip",p3]]));
  return (p3?(p1+(1n)):p0);
}
function f4(p0,p1,p2,p3){
  if(!((((p0>=(0n))&&(p0<=p1))&&(p1<p2))))throw new NativeCompiledPreconditionError("state_rank_hi",new Map([["lo",p0],["mid",p1],["hi",p2],["skip",p3]]));
  return (p3?p2:p1);
}
export const nativeFunctions=Object.freeze(Object.assign(Object.create(null),Object.fromEntries([["state_chunk_stride",f0],["state_ordinal_stride",f1],["state_anchor_policy",f2],["state_rank_lo",f3],["state_rank_hi",f4]])));

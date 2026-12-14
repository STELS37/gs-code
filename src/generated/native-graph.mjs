// Generated from canonical GS Code IR. Regenerate from the GS source.
export const semanticHash="45d281057a6a8e7da1be3c4646efcaf98e259c6d81310b0c073db37eb3583640";
export class NativeCompiledPreconditionError extends Error {
  constructor(callee,values){super("GS precondition failed for "+callee);this.name="NativeCompiledPreconditionError";this.callee=callee;this.argumentsMap=values;}
}
function ints(...values){return Object.freeze(values);}
function ints_concat(a,b){return Object.freeze(a.concat(b));}
function ints_get(values,index,fallback){
  // For compiler-owned host arrays, converting a valid index is exact.
  const i=Number(index);
  return i>=0&&i<values.length?values[i]:fallback;
}
function ints_len(values){return BigInt(values.length);}
function f0(p0,p1,p2){
  return ints_concat(p0,ints((ints_get(p0,p2,(0n))+p1)));
}
function f1(p0){
  return ((q0,q1)=>{if(q0.length===0)return q1;const r=q1.slice();for(let j=0;j<q0.length;j++){const i=BigInt(j),v=typeof q0==="string"?BigInt(q0.charCodeAt(j)):q0[j];r.push((ints_get(r,i,(0n))+v));}return Object.freeze(r);})(p0,ints((0n)));
}
function f2(p0){
  return ((p0<=(255n))?(1n):((p0<=(65535n))?(2n):((p0<=(4294967295n))?(4n):(8n))));
}
function f3(p0,p1){
  return ((p0>=(0n))&&(p0<p1));
}
function f4(p0,p1){
  return (((p1>=(0n))&&((p1+(1n))<ints_len(p0)))?(ints_get(p0,(p1+(1n)),(0n))-ints_get(p0,p1,(0n))):(0n));
}
function f5(p0,p1,p2,p3){
  return (((((p2>=(0n))&&((p2+(1n))<ints_len(p0)))&&(p3>=(0n)))&&(p3<(ints_get(p0,(p2+(1n)),(0n))-ints_get(p0,p2,(0n)))))?ints_get(p1,(ints_get(p0,p2,(0n))+p3),(-1n)):(-1n));
}
export const nativeFunctions=Object.freeze(Object.assign(Object.create(null),Object.fromEntries([["graph_offset_step",f0],["graph_offsets",f1],["graph_reference_width",f2],["graph_valid_reference",f3],["graph_row_size",f4],["graph_child",f5]])));

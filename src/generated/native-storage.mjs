// Generated from canonical GS Code IR. Regenerate from the GS source.
export const semanticHash="469d0b16b7289fad448801538d3368ae75e032cf85176bde67b6b9a9df7bb74f";
export class NativeCompiledPreconditionError extends Error {
  constructor(callee,values){super("GS precondition failed for "+callee);this.name="NativeCompiledPreconditionError";this.callee=callee;this.argumentsMap=values;}
}
function ints(...values){return Object.freeze(values);}
function ints_get(values,index,fallback){
  // For compiler-owned host arrays, converting a valid index is exact.
  const i=Number(index);
  return i>=0&&i<values.length?values[i]:fallback;
}
function ints_set(values,index,value){
  if(index<0n||index>=BigInt(values.length))return values;
  const i=Number(index);
  if(values[i]===value)return values;
  const result=values.slice();result[i]=value;return Object.freeze(result);
}
function f0(p0,p1,p2,p3){
  if(!(((p1>(0n))&&(p3>(0n)))))throw new NativeCompiledPreconditionError("storage_disjoint",new Map([["a",p0],["n",p1],["b",p2],["m",p3]]));
  return (((p0+p1)<=p2)||((p2+p3)<=p0));
}
function f1(p0,p1,p2){
  return (((p0>=(0n))&&(p1>=(0n)))&&(p1<=(p2-p0)));
}
function f2(p0,p1,p2){
  if(!(((((p0>=(0n))&&(p2>(0n)))&&(p1>=(0n)))&&(p1<p2))))throw new NativeCompiledPreconditionError("storage_align",new Map([["n",p0],["remainder",p1],["alignment",p2]]));
  return ((p1===(0n))?p0:((p0+p2)-p1));
}
function f3(p0,p1,p2,p3,p4,p5,p6){
  return ints_set(p0,((p1>=p4)?(0n):((p1>(0n))?p1:((p1<(-p4))?((-p1)-p4):((p1<(0n))?p4:(-1n))))),((p1>=p4)?(p1-p4):((p1>(0n))?((p1>=p3)?ints_get(p6,(p1-p3),(0n)):((ints_get(p0,((2n)*p1),(0n))>=ints_get(p0,(((2n)*p1)+(1n)),(0n)))?ints_get(p0,((2n)*p1),(0n)):ints_get(p0,(((2n)*p1)+(1n)),(0n)))):((p1<(-p4))?(0n):((p1<(0n))?((ints_get(p0,p4,(0n))!==(0n))?ints_get(p0,p4,(0n)):((ints_get(p0,(-p1),(0n))>ints_get(p5,ints_get(p0,(0n),(0n)),(0n)))?(ints_get(p0,(0n),(0n))+(1n)):(0n))):(0n))))));
}
function f4(p0,p1,p2,p3,p4,p5){
  return ((q0,q1,q2,q3,q4,q5)=>{if(q0.length===0)return q1;const r=q1.slice();for(let j=0;j<q0.length;j++){const i=BigInt(j),v=typeof q0==="string"?BigInt(q0.charCodeAt(j)):q0[j];const at=((v>=q3)?(0n):((v>(0n))?v:((v<(-q3))?((-v)-q3):((v<(0n))?q3:(-(1n)))))),item=((v>=q3)?(v-q3):((v>(0n))?((v>=q2)?ints_get(q5,(v-q2),(0n)):((ints_get(r,((2n)*v),(0n))>=ints_get(r,(((2n)*v)+(1n)),(0n)))?ints_get(r,((2n)*v),(0n)):ints_get(r,(((2n)*v)+(1n)),(0n)))):((v<(-q3))?(0n):((v<(0n))?((ints_get(r,q3,(0n))!==(0n))?ints_get(r,q3,(0n)):((ints_get(r,(-v),(0n))>ints_get(q4,ints_get(r,(0n),(0n)),(0n)))?(ints_get(r,(0n),(0n))+(1n)):(0n))):(0n)))));if(at>=0n&&at<BigInt(r.length))r[Number(at)]=item;}return Object.freeze(r);})(p0,p1,p2,p3,p4,p5);
}
function f5(p0,p1,p2){
  return ((p0&&(p1!==(0n)))?p1:p2);
}
function f6(p0,p1,p2){
  return (p0?(1n):(p1?(2n):(p2?(3n):(0n))));
}
function f7(p0,p1){
  return ((p0>(1n))?((p1<(0n))?(2n):(1n)):((p0<(-1n))?((p1>(0n))?(4n):(3n)):(0n)));
}
function f8(p0,p1,p2){
  return ((p0&&p1)?(0n):(p2?(1n):(2n)));
}
function f9(p0,p1){
  if(!(((p1>=(0n))&&(p1<=p0))))throw new NativeCompiledPreconditionError("storage_remaining",new Map([["length",p0],["used",p1]]));
  return (p0-p1);
}
function f10(p0,p1,p2){
  if(!((((p0>=(0n))&&(p1>=(0n)))&&(p2>=(0n)))&&(((p0>=p1)&&((p0-p1)<=(1n)))&&(((p0+(1n))-p2)===(2n)))))throw new NativeCompiledPreconditionError("storage_single_rotation_law",new Map([["a",p0],["b",p1],["c",p2]]));
  return true;
}
function f11(p0,p1,p2,p3){
  if(!(((((p0>=(0n))&&(p1>=(0n)))&&(p2>=(0n)))&&(p3>=(0n)))&&(((p1-p2)<=(1n))&&((p2-p1)<=(1n)))&&(((((p1>=p2)?p1:p2)+(1n))-p0)===(1n))&&(((((p1>=p2)?p1:p2)+(2n))-p3)===(2n))))throw new NativeCompiledPreconditionError("storage_double_rotation_law",new Map([["a",p0],["b",p1],["c",p2],["d",p3]]));
  return true;
}
function f12(p0){
  if(!((p0>=(0n))))throw new NativeCompiledPreconditionError("storage_coordinate_width",new Map([["maximum",p0]]));
  return ((p0<=(4294967295n))?(4n):(8n));
}
function f13(p0,p1){
  return ints((0n),(p0*p1),(((2n)*p0)*p1),(((3n)*p0)*p1),(p0*(((3n)*p1)+(8n))),(p0*(((3n)*p1)+(9n))));
}
function f14(p0,p1,p2){
  if(!(((((p0>=(0n))&&(p0<p2))&&(p1>=(0n)))&&(p1<=(1n)))))throw new NativeCompiledPreconditionError("storage_link_index",new Map([["node",p0],["side",p1],["records",p2]]));
  return (((2n)*p0)+p1);
}
function f15(p0,p1,p2,p3,p4,p5,p6){
  if(!((((p0>=(1n))&&(p1>=(0n)))&&(p1<p0))&&((((p3>=(0n))&&(p4>=(1n)))&&(p5>=(0n)))&&(p6>=(1n)))&&(((p3+p4)<=p2)&&((p5+p6)<=p4))))throw new NativeCompiledPreconditionError("storage_field_slack",new Map([["records",p0],["index",p1],["extent",p2],["base",p3],["step",p4],["offset",p5],["bytes",p6]]));
  return (((p0*((p2-p3)-p4))+(((p0-p1)-(1n))*p4))+((p4-p5)-p6));
}
function f16(p0,p1,p2,p3,p4){
  if(!((((p0>=(1n))&&(p1>=(0n)))&&(p1<p0))&&(((p2>=(0n))&&(p3>=(1n)))&&(p4>=(0n)))))throw new NativeCompiledPreconditionError("storage_field_address",new Map([["records",p0],["index",p1],["base",p2],["step",p3],["offset",p4]]));
  return (((p0*p2)+(p1*p3))+p4);
}
function f17(p0,p1,p2){
  return ints_set(p0,p1,(p2+(1n)));
}
function f18(p0,p1){
  return ((q0,q1)=>{if(q0.length===0)return q1;const r=q1.slice();for(let j=0;j<q0.length;j++){const i=BigInt(j),v=typeof q0==="string"?BigInt(q0.charCodeAt(j)):q0[j];const at=v,item=(i+(1n));if(at>=0n&&at<BigInt(r.length))r[Number(at)]=item;}return Object.freeze(r);})(p0,p1);
}
function f19(p0,p1){
  return (p0===(p1+(1n)));
}
function f20(p0,p1){
  return (p1?(p0+(1n)):(p0-(1n)));
}
function f21(p0,p1){
  if(!(((p0>=(0n))&&(p1||(p0>(0n))))))throw new NativeCompiledPreconditionError("storage_owner_step",new Map([["owners",p0],["acquire",p1]]));
  return f20(p0,p1);
}
function f22(p0,p1,p2,p3,p4){
  if(!(((((p0>=(0n))&&(p1>=(0n)))&&(p2>=(0n)))&&(p3>(0n)))&&(((p2+p3)<=p1)&&((p0+p1)<=p4))))throw new NativeCompiledPreconditionError("storage_relocated_slack",new Map([["base",p0],["span",p1],["relative",p2],["width",p3],["capacity",p4]]));
  return (((p4-p0)-p1)+((p1-p2)-p3));
}
function f23(p0,p1){
  if(!(((p0>=p1)&&(p1>=(0n)))))throw new NativeCompiledPreconditionError("storage_branch_requirement",new Map([["largest",p0],["second",p1]]));
  return ((p0>=(p1+(1n)))?p0:(p1+(1n)));
}
function f24(p0,p1,p2,p3){
  return ints_set(p0,p1,ints_get(p3,p2,(0n)));
}
function f25(p0,p1,p2){
  return ((q0,q1,q2)=>{if(q0.length===0)return q1;const r=q1.slice();for(let j=0;j<q0.length;j++){const i=BigInt(j),v=typeof q0==="string"?BigInt(q0.charCodeAt(j)):q0[j];const at=v,item=ints_get(q2,i,(0n));if(at>=0n&&at<BigInt(r.length))r[Number(at)]=item;}return Object.freeze(r);})(p0,p2,p1);
}
function f26(p0,p1,p2){
  return ((p0===(p1+(1n)))&&(p2===(1n)));
}
function f27(p0,p1){
  if(!((p1>=(0n))))throw new NativeCompiledPreconditionError("storage_pointwise_extent",new Map([["count",p0],["length",p1]]));
  return ((p0<=(0n))?(0n):((p0<=p1)?p0:p1));
}
function f28(p0,p1,p2){
  if(!(((((p0>=(0n))&&(p1>=(0n)))&&(p0<=p2))&&(p1<=p2))))throw new NativeCompiledPreconditionError("storage_pointwise_union",new Map([["left",p0],["right",p1],["length",p2]]));
  return ((p0>=p1)?p0:p1);
}
function f29(p0,p1,p2){
  if(!(((((p0>=(0n))&&(p1>=(0n)))&&(p1<=p0))&&(p2>(0n)))))throw new NativeCompiledPreconditionError("storage_tile_count",new Map([["length",p0],["start",p1],["pitch",p2]]));
  return (((p0-p1)<p2)?(p0-p1):p2);
}
function f30(p0,p1,p2){
  if(!(((((p0>=(0n))&&(p1>(0n)))&&(p2>=(0n)))&&(p2<p1))))throw new NativeCompiledPreconditionError("storage_tile_index",new Map([["lane",p0],["pitch",p1],["index",p2]]));
  return ((p0*p1)+p2);
}
function f31(p0,p1,p2,p3){
  if(!((((((p0>=(0n))&&(p1>(0n)))&&(p2>(0n)))&&(p3>=(0n)))&&(p3<p2))))throw new NativeCompiledPreconditionError("storage_stream_slot",new Map([["lanes",p0],["pitch",p1],["slots",p2],["index",p3]]));
  return ((p0*p1)+p3);
}
export const nativeFunctions=Object.freeze(Object.assign(Object.create(null),Object.fromEntries([["storage_disjoint",f0],["storage_fits",f1],["storage_align",f2],["storage_tree_step",f3],["storage_tree_apply",f4],["storage_order",f5],["storage_choice",f6],["storage_rotation",f7],["storage_summary_slot",f8],["storage_remaining",f9],["storage_single_rotation_law",f10],["storage_double_rotation_law",f11],["storage_coordinate_width",f12],["storage_record_layout",f13],["storage_link_index",f14],["storage_field_slack",f15],["storage_field_address",f16],["storage_last_use_step",f17],["storage_last_uses",f18],["storage_transfer",f19],["storage_owner_transition",f20],["storage_owner_step",f21],["storage_relocated_slack",f22],["storage_branch_requirement",f23],["storage_edge_use_step",f24],["storage_edge_uses",f25],["storage_transfer_edges",f26],["storage_pointwise_extent",f27],["storage_pointwise_union",f28],["storage_tile_count",f29],["storage_tile_index",f30],["storage_stream_slot",f31]])));

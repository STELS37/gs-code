// Generated from canonical GS Code IR. Regenerate from the GS source.
export const semanticHash="3655fa0ee7c3188703157d916fd120ca3262cc81d28822cf401bb2cb3ba26672";
export class NativeCompiledPreconditionError extends Error {
  constructor(callee,values){super("GS precondition failed for "+callee);this.name="NativeCompiledPreconditionError";this.callee=callee;this.argumentsMap=values;}
}
function ints(...values){return Object.freeze(values);}
function ints_get(values,index,fallback){
  // For compiler-owned host arrays, converting a valid index is exact.
  const i=Number(index);
  return i>=0&&i<values.length?values[i]:fallback;
}
function ints_len(values){return BigInt(values.length);}
function ints_set(values,index,value){
  if(index<0n||index>=BigInt(values.length))return values;
  const i=Number(index);
  if(values[i]===value)return values;
  const result=values.slice();result[i]=value;return Object.freeze(result);
}
function iterate(step,count,seed,...captures){
  let result=seed;
  for(let i=0n;i<count;i++)result=step(result,i,...captures);
  return result;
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
function f4(p0,p1,p2,p3,p4,p5,p6){
  return f3(p0,ints_get(p2,p1,(0n)),p1,p3,p4,p5,p6);
}
function f5(p0,p1,p2,p3,p4,p5){
  return iterate(f4,ints_len(p0),p1,p0,p2,p3,p4,p5);
}
function f6(p0,p1,p2,p3,p4,p5){
  return iterate(f4,ints_len(p1),p0,p1,p2,p3,p4,p5);
}
function f7(p0,p1,p2){
  return ((p0&&(p1!==(0n)))?p1:p2);
}
function f8(p0,p1,p2){
  return (p0?(1n):(p1?(2n):(p2?(3n):(0n))));
}
function f9(p0,p1){
  return ((p0>(1n))?((p1<(0n))?(2n):(1n)):((p0<(-1n))?((p1>(0n))?(4n):(3n)):(0n)));
}
function f10(p0,p1,p2){
  return ((p0&&p1)?(0n):(p2?(1n):(2n)));
}
function f11(p0,p1){
  if(!(((p1>=(0n))&&(p1<=p0))))throw new NativeCompiledPreconditionError("storage_remaining",new Map([["length",p0],["used",p1]]));
  return (p0-p1);
}
function f12(p0,p1,p2){
  if(!((((p0>=(0n))&&(p1>=(0n)))&&(p2>=(0n)))&&(((p0>=p1)&&((p0-p1)<=(1n)))&&(((p0+(1n))-p2)===(2n)))))throw new NativeCompiledPreconditionError("storage_single_rotation_law",new Map([["a",p0],["b",p1],["c",p2]]));
  return true;
}
function f13(p0,p1,p2,p3){
  if(!(((((p0>=(0n))&&(p1>=(0n)))&&(p2>=(0n)))&&(p3>=(0n)))&&(((p1-p2)<=(1n))&&((p2-p1)<=(1n)))&&(((((p1>=p2)?p1:p2)+(1n))-p0)===(1n))&&(((((p1>=p2)?p1:p2)+(2n))-p3)===(2n))))throw new NativeCompiledPreconditionError("storage_double_rotation_law",new Map([["a",p0],["b",p1],["c",p2],["d",p3]]));
  return true;
}
function f14(p0){
  if(!((p0>=(0n))))throw new NativeCompiledPreconditionError("storage_coordinate_width",new Map([["maximum",p0]]));
  return ((p0<=(4294967295n))?(4n):(8n));
}
function f15(p0,p1){
  return ints((0n),(p0*p1),(((2n)*p0)*p1),(((3n)*p0)*p1),(p0*(((3n)*p1)+(8n))),(p0*(((3n)*p1)+(9n))));
}
function f16(p0,p1,p2){
  if(!(((((p0>=(0n))&&(p0<p2))&&(p1>=(0n)))&&(p1<=(1n)))))throw new NativeCompiledPreconditionError("storage_link_index",new Map([["node",p0],["side",p1],["records",p2]]));
  return (((2n)*p0)+p1);
}
function f17(p0,p1,p2,p3,p4,p5,p6){
  if(!((((p0>=(1n))&&(p1>=(0n)))&&(p1<p0))&&((((p3>=(0n))&&(p4>=(1n)))&&(p5>=(0n)))&&(p6>=(1n)))&&(((p3+p4)<=p2)&&((p5+p6)<=p4))))throw new NativeCompiledPreconditionError("storage_field_slack",new Map([["records",p0],["index",p1],["extent",p2],["base",p3],["step",p4],["offset",p5],["bytes",p6]]));
  return (((p0*((p2-p3)-p4))+(((p0-p1)-(1n))*p4))+((p4-p5)-p6));
}
function f18(p0,p1,p2,p3,p4){
  if(!((((p0>=(1n))&&(p1>=(0n)))&&(p1<p0))&&(((p2>=(0n))&&(p3>=(1n)))&&(p4>=(0n)))))throw new NativeCompiledPreconditionError("storage_field_address",new Map([["records",p0],["index",p1],["base",p2],["step",p3],["offset",p4]]));
  return (((p0*p2)+(p1*p3))+p4);
}
function f19(p0,p1,p2){
  return ints_set(p0,p1,(p2+(1n)));
}
function f20(p0,p1,p2){
  return f19(p0,ints_get(p2,p1,(0n)),p1);
}
function f21(p0,p1){
  return iterate(f20,ints_len(p0),p1,p0);
}
function f22(p0,p1){
  return iterate(f20,ints_len(p1),p0,p1);
}
function f23(p0,p1){
  return (p0===(p1+(1n)));
}
function f24(p0,p1){
  return (p1?(p0+(1n)):(p0-(1n)));
}
function f25(p0,p1){
  if(!(((p0>=(0n))&&(p1||(p0>(0n))))))throw new NativeCompiledPreconditionError("storage_owner_step",new Map([["owners",p0],["acquire",p1]]));
  return f24(p0,p1);
}
function f26(p0,p1,p2,p3,p4){
  if(!(((((p0>=(0n))&&(p1>=(0n)))&&(p2>=(0n)))&&(p3>(0n)))&&(((p2+p3)<=p1)&&((p0+p1)<=p4))))throw new NativeCompiledPreconditionError("storage_relocated_slack",new Map([["base",p0],["span",p1],["relative",p2],["width",p3],["capacity",p4]]));
  return (((p4-p0)-p1)+((p1-p2)-p3));
}
function f27(p0,p1){
  if(!(((p0>=p1)&&(p1>=(0n)))))throw new NativeCompiledPreconditionError("storage_branch_requirement",new Map([["largest",p0],["second",p1]]));
  return ((p0>=(p1+(1n)))?p0:(p1+(1n)));
}
function f28(p0,p1,p2,p3){
  return ints_set(p0,p1,ints_get(p3,p2,(0n)));
}
function f29(p0,p1,p2,p3){
  return f28(p0,ints_get(p2,p1,(0n)),p1,p3);
}
function f30(p0,p1,p2){
  return iterate(f29,ints_len(p0),p2,p0,p1);
}
function f31(p0,p1,p2){
  return iterate(f29,ints_len(p1),p0,p1,p2);
}
function f32(p0,p1,p2){
  return ((p0===(p1+(1n)))&&(p2===(1n)));
}
function f33(p0,p1){
  if(!((p1>=(0n))))throw new NativeCompiledPreconditionError("storage_pointwise_extent",new Map([["count",p0],["length",p1]]));
  return ((p0<=(0n))?(0n):((p0<=p1)?p0:p1));
}
function f34(p0,p1,p2){
  if(!(((((p0>=(0n))&&(p1>=(0n)))&&(p0<=p2))&&(p1<=p2))))throw new NativeCompiledPreconditionError("storage_pointwise_union",new Map([["left",p0],["right",p1],["length",p2]]));
  return ((p0>=p1)?p0:p1);
}
function f35(p0,p1,p2){
  if(!(((((p0>=(0n))&&(p1>=(0n)))&&(p1<=p0))&&(p2>(0n)))))throw new NativeCompiledPreconditionError("storage_tile_count",new Map([["length",p0],["start",p1],["pitch",p2]]));
  return (((p0-p1)<p2)?(p0-p1):p2);
}
function f36(p0,p1,p2){
  if(!(((((p0>=(0n))&&(p1>(0n)))&&(p2>=(0n)))&&(p2<p1))))throw new NativeCompiledPreconditionError("storage_tile_index",new Map([["lane",p0],["pitch",p1],["index",p2]]));
  return ((p0*p1)+p2);
}
function f37(p0,p1,p2,p3){
  if(!((((((p0>=(0n))&&(p1>(0n)))&&(p2>(0n)))&&(p3>=(0n)))&&(p3<p2))))throw new NativeCompiledPreconditionError("storage_stream_slot",new Map([["lanes",p0],["pitch",p1],["slots",p2],["index",p3]]));
  return ((p0*p1)+p3);
}
export const nativeFunctions=Object.freeze(Object.assign(Object.create(null),Object.fromEntries([["storage_disjoint",f0],["storage_fits",f1],["storage_align",f2],["storage_tree_step",f3],["storage_tree_apply_iter",f4],["storage_tree_apply",f5],["storage_tree_apply_r0",f6],["storage_order",f7],["storage_choice",f8],["storage_rotation",f9],["storage_summary_slot",f10],["storage_remaining",f11],["storage_single_rotation_law",f12],["storage_double_rotation_law",f13],["storage_coordinate_width",f14],["storage_record_layout",f15],["storage_link_index",f16],["storage_field_slack",f17],["storage_field_address",f18],["storage_last_use_step",f19],["storage_last_use_iter",f20],["storage_last_uses",f21],["storage_last_uses_r0",f22],["storage_transfer",f23],["storage_owner_transition",f24],["storage_owner_step",f25],["storage_relocated_slack",f26],["storage_branch_requirement",f27],["storage_edge_use_step",f28],["storage_edge_use_iter",f29],["storage_edge_uses",f30],["storage_edge_uses_r0",f31],["storage_transfer_edges",f32],["storage_pointwise_extent",f33],["storage_pointwise_union",f34],["storage_tile_count",f35],["storage_tile_index",f36],["storage_stream_slot",f37]])));

// Generated from canonical GS Code IR. Regenerate from the GS source.
export const semanticHash="383f5fb1d89f53cb4077d7fd41c95ced37e079b4ee0bd3975b5ca20b25f7a245";
export class NativeCompiledPreconditionError extends Error {
  constructor(callee,values){super("GS precondition failed for "+callee);this.name="NativeCompiledPreconditionError";this.callee=callee;this.argumentsMap=values;}
}
function text_concat(a,b){return a+b;}
function f0(p0,p1){
  return text_concat(text_concat(text_concat(text_concat("(",p0),"+"),p1),")");
}
function f1(p0,p1){
  return text_concat(text_concat(text_concat(text_concat("(",p0),"-"),p1),")");
}
function f2(p0,p1){
  return text_concat(text_concat(text_concat(text_concat("(",p0),"*"),p1),")");
}
function f3(p0,p1){
  return text_concat(text_concat(text_concat(text_concat("(",p0),"==="),p1),")");
}
function f4(p0,p1){
  return text_concat(text_concat(text_concat(text_concat("(",p0),"!=="),p1),")");
}
function f5(p0,p1){
  return text_concat(text_concat(text_concat(text_concat("(",p0),"<"),p1),")");
}
function f6(p0,p1){
  return text_concat(text_concat(text_concat(text_concat("(",p0),"<="),p1),")");
}
function f7(p0,p1){
  return text_concat(text_concat(text_concat(text_concat("(",p0),">"),p1),")");
}
function f8(p0,p1){
  return text_concat(text_concat(text_concat(text_concat("(",p0),">="),p1),")");
}
function f9(p0,p1){
  return text_concat(text_concat(text_concat(text_concat("(",p0),"&&"),p1),")");
}
function f10(p0,p1){
  return text_concat(text_concat(text_concat(text_concat("(",p0),"||"),p1),")");
}
function f11(p0,p1){
  return text_concat(text_concat(text_concat(text_concat("(",p0)," + "),p1),")");
}
function f12(p0,p1){
  return text_concat(text_concat(text_concat(text_concat("(",p0)," - "),p1),")");
}
function f13(p0,p1){
  return text_concat(text_concat(text_concat(text_concat("(",p0)," * "),p1),")");
}
function f14(p0,p1){
  return text_concat(text_concat(text_concat(text_concat("(",p0)," == "),p1),")");
}
function f15(p0,p1){
  return text_concat(text_concat(text_concat(text_concat("(",p0)," != "),p1),")");
}
function f16(p0,p1){
  return text_concat(text_concat(text_concat(text_concat("(",p0)," < "),p1),")");
}
function f17(p0,p1){
  return text_concat(text_concat(text_concat(text_concat("(",p0)," <= "),p1),")");
}
function f18(p0,p1){
  return text_concat(text_concat(text_concat(text_concat("(",p0)," > "),p1),")");
}
function f19(p0,p1){
  return text_concat(text_concat(text_concat(text_concat("(",p0)," >= "),p1),")");
}
function f20(p0,p1){
  return text_concat(text_concat(text_concat(text_concat("(",p0)," and "),p1),")");
}
function f21(p0,p1){
  return text_concat(text_concat(text_concat(text_concat("(",p0)," or "),p1),")");
}
function f22(p0){
  return text_concat(text_concat("(-",p0),")");
}
function f23(p0){
  return text_concat(text_concat(text_concat("(","!"),p0),")");
}
function f25(p0){
  return text_concat(text_concat(text_concat("(","not "),p0),")");
}
function f26(p0,p1,p2){
  return text_concat(text_concat(text_concat(text_concat(text_concat(text_concat("(",p0),"?"),p1),":"),p2),")");
}
function f27(p0,p1,p2){
  return text_concat(text_concat(text_concat(text_concat(text_concat(text_concat("(",p1)," if "),p0)," else "),p2),")");
}
function f28(p0,p1){
  return text_concat(text_concat(text_concat(text_concat("(nativeEqual(",p0),","),p1),"))");
}
function f29(p0,p1){
  return text_concat(text_concat(text_concat(text_concat("(!nativeEqual(",p0),","),p1),"))");
}
function f30(p0,p1){
  return text_concat(text_concat(text_concat(p0,"("),p1),")");
}
function f31(p0,p1){
  return text_concat(text_concat(text_concat(text_concat("(",p0),"??="),p1),")");
}
function f32(p0){
  return text_concat(text_concat("(",p0),"n)");
}
function f33(p0,p1){
  return text_concat(text_concat(p0,"0x"),p1);
}
function f34(p0,p1){
  return text_concat(text_concat(text_concat(text_concat("(...xs)=>",p0),"("),p1),")");
}
export const nativeFunctions=Object.freeze(Object.assign(Object.create(null),Object.fromEntries([["js_add",f0],["js_sub",f1],["js_mul",f2],["js_eq",f3],["js_ne",f4],["js_lt",f5],["js_lte",f6],["js_gt",f7],["js_gte",f8],["js_and",f9],["js_or",f10],["py_add",f11],["py_sub",f12],["py_mul",f13],["py_eq",f14],["py_ne",f15],["py_lt",f16],["py_lte",f17],["py_gt",f18],["py_gte",f19],["py_and",f20],["py_or",f21],["js_neg",f22],["js_not",f23],["py_neg",f22],["py_not",f25],["js_if",f26],["py_if",f27],["js_eq_ints",f28],["js_ne_ints",f29],["emit_call",f30],["js_slot",f31],["js_int",f32],["py_int",f33],["js_step",f34]])));

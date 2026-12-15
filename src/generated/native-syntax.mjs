// Generated from canonical GS Code IR. Regenerate from the GS source.
export const semanticHash="92fabae23577f369ba52a2a778c266fcd6ce55061947e7f63b8b42b9aff12ea7";
export class NativeCompiledPreconditionError extends Error {
  constructor(callee,values){super("GS precondition failed for "+callee);this.name="NativeCompiledPreconditionError";this.callee=callee;this.argumentsMap=values;}
}
function ints(...values){return Object.freeze(values);}
function f0(){
  return ints((124n),(124n),(1n),(2n));
}
function f1(){
  return ints((38n),(38n),(2n),(3n));
}
function f2(){
  return ints((61n),(61n),(3n),(4n));
}
function f3(){
  return ints((33n),(61n),(3n),(4n));
}
function f4(){
  return ints((60n),(-1n),(4n),(5n),(1n));
}
function f5(){
  return ints((60n),(61n),(4n),(5n),(1n));
}
function f6(){
  return ints((62n),(-1n),(4n),(5n),(1n));
}
function f7(){
  return ints((62n),(61n),(4n),(5n),(1n));
}
function f8(){
  return ints((43n),(-1n),(5n),(6n));
}
function f9(){
  return ints((45n),(-1n),(5n),(6n));
}
function f10(){
  return ints((42n),(-1n),(6n),(7n));
}
function f11(){
  return ints((33n),(-1n),(7n),(7n));
}
function f12(){
  return ints((45n),(-1n),(7n),(7n));
}
function f13(){
  return ints((63n),(58n),(0n),(0n));
}
export const nativeFunctions=Object.freeze(Object.assign(Object.create(null),Object.fromEntries([["infix_or",f0],["infix_and",f1],["infix_eq",f2],["infix_ne",f3],["infix_lt",f4],["infix_lte",f5],["infix_gt",f6],["infix_gte",f7],["infix_add",f8],["infix_sub",f9],["infix_mul",f10],["prefix_not",f11],["prefix_neg",f12],["conditional_if",f13]])));

// The host ABI materializes compiler-owned GS rules once. No operator
// arithmetic, signature policy or conditional selection is reimplemented here.
import {nativeFunctions} from "./generated/native-semantics.mjs";
const construction=Object.create(null),signatures=Object.create(null),
  lazy=Object.create(null),strict=Object.create(null),reductions=Object.create(null);
for(const [name,fn] of Object.entries(nativeFunctions)){
  if(name.startsWith("construct_")){
    const [initial,finish,origin,...steps]=fn().map(Number);
    construction[name.slice(10)]=Object.freeze({initial,finish:!!finish,origin:!!origin,steps:Object.freeze(steps)});
  }else if(name.startsWith("signature_")){
    const [minimum,firstA,firstB,step,result,...prefix]=fn().map(Number);
    signatures[name.slice(10)]=Object.freeze({minimum,firstA,firstB,step,result,prefix:Object.freeze(prefix)});
  }else if(name.startsWith("reduction_")){
    const [seedType,seedValue,projectionType,combine]=fn().map(Number);
    reductions[name.slice(10)]=Object.freeze({seedType,seedValue,projectionType,combine});
  }else if(name.startsWith("select_")){
    lazy[name.slice(7)]=Object.freeze([Number(fn(false)),Number(fn(true))]);
  }else if(name.startsWith("eval_")){
    const [op,type]=name.slice(5).split("_");
    if(type)(strict[op]??=Object.create(null))[type]=fn;
    else strict[op]=fn;
  }
}
for(const rule of Object.values(strict))if(typeof rule!=="function")Object.freeze(rule);
export const nativeConstructionPlans=Object.freeze(construction),
  nativeSignaturePlans=Object.freeze(signatures),nativeReductionPlans=Object.freeze(reductions),
  nativeLazyOperators=Object.freeze(lazy),nativeStrictOperators=Object.freeze(strict);

// One structural lowering serves both the typed parser and lossless source
// recognition. The constructors emit the existing IR, never runtime operators.
const reductionInteger=value=>({op:"literal",type:"int",value:String(value)});
export function nativeReductionSeed(form){
  return form.seedType===1?reductionInteger(form.seedValue):
    form.seedType===2?{op:"literal",type:"bool",value:!!form.seedValue}:
    {op:"ints",type:"ints",args:[]};
}
export function nativeReductionBody(form,a,element,value,node){
  switch(form.combine){
    case 1:return node("add",a,value);
    case 2:return node("add",a,node("if",value,reductionInteger(1),reductionInteger(0)));
    case 3:return node("and",a,value);
    case 4:return node("or",a,value);
    case 5:return node("if",value,node("ints_concat",a,node("ints",element)),a);
    default:throw Error("Unknown GS reduction plan");
  }
}

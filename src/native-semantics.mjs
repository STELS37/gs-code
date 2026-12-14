// The host ABI materializes compiler-owned GS rules once. No operator
// arithmetic, signature policy or conditional selection is reimplemented here.
import {nativeFunctions} from "./generated/native-semantics.mjs";
const construction=Object.create(null),signatures=Object.create(null),
  lazy=Object.create(null),strict=Object.create(null);
for(const [name,fn] of Object.entries(nativeFunctions)){
  if(name.startsWith("construct_")){
    const [initial,finish,origin,...steps]=fn().map(Number);
    construction[name.slice(10)]=Object.freeze({initial,finish:!!finish,origin:!!origin,steps:Object.freeze(steps)});
  }else if(name.startsWith("signature_")){
    const [minimum,firstA,firstB,step,result,...prefix]=fn().map(Number);
    signatures[name.slice(10)]=Object.freeze({minimum,firstA,firstB,step,result,prefix:Object.freeze(prefix)});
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
  nativeSignaturePlans=Object.freeze(signatures),
  nativeLazyOperators=Object.freeze(lazy),nativeStrictOperators=Object.freeze(strict);

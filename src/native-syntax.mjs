// Both source frontends derive their operator grammar from the same GS module.
// The host adapts exact code units and binding powers into immutable lookup tables.
import {nativeFunctions} from "../scripts/legacy-archive/generated/native-syntax.mjs";

import {nativeConstructionPlans} from "./native-semantics.mjs";
const infix=Object.create(null),prefix=Object.create(null),byName=Object.create(null);
let conditional;
for(const [name,rule] of Object.entries(nativeFunctions)){
  const [kind,op]=name.split("_");
  const [a,b,left,right,chain=0]=rule().map(Number);
  const first=String.fromCharCode(a),second=b<0?"":String.fromCharCode(b);
  const token=kind==="conditional"?first:first+second;
  const construction=nativeConstructionPlans[kind];
  if(!construction)throw new Error("Missing native construction plan "+kind);
  const record=Object.freeze({kind,op,token,left,right,construction,...(chain?{chain:true}:{}),...(kind==="conditional"?{delimiter:second}:{})});
  if(Object.hasOwn(byName,op))throw new Error("Duplicate native syntax operation "+op);
  byName[op]=record;
  const table=kind==="infix"?infix:kind==="prefix"?prefix:null;
  if(table){
    if(Object.hasOwn(table,token))throw new Error("Duplicate native syntax token "+token);
    table[token]=record;
  }else if(kind==="conditional"&&!conditional)conditional=record;
  else throw new Error("Unknown or duplicate native syntax rule "+name);
}
if(!conditional)throw new Error("Missing native conditional syntax");
export const nativeInfix=Object.freeze(infix),nativePrefix=Object.freeze(prefix),
  nativeOperatorSyntax=Object.freeze(byName),nativeConditional=conditional;

export const nativeFollowing=Object.freeze(Object.assign(Object.create(null),infix,{[conditional.token]:conditional}));

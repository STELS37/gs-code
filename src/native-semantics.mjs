import {nativeFunctions as syn__nativeFunctions} from "../scripts/legacy-archive/generated/native-syntax.mjs";
// The host ABI materializes compiler-owned GS rules once. No operator
// arithmetic, signature policy or conditional selection is reimplemented here.
import {nativeFunctions} from "../scripts/legacy-archive/generated/native-semantics.mjs";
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

// Exact observation laws of immutable sequences. These equations describe
// total operands, including the out-of-range fallback. The same symbolic
// law is used forward by verification and backward by construction.
export function nativeSequenceObservation(read){
  if(read.op!=="ints_get"&&read.op!=="seq_get")return;
  const [sequence,index,fallback]=read.args,
    prefix=sequence.type==="ints"?"ints":"seq",
    node=(op,type,...args)=>({op,type,args}),
    length=value=>node(prefix+"_len","int",value),
    get=(value,i)=>node(read.op,read.type,value,i,fallback);
  if(sequence.op===prefix+"_set"){
    const [base,at,value]=sequence.args;
    const valid=node("and","bool",
      node("and","bool",node("gte","bool",at,reductionInteger(0)),node("lt","bool",at,length(base))),
      node("eq","bool",index,at));
    return node("if",read.type,valid,value,get(base,index));
  }
  if(sequence.op===prefix+"_concat"){
    const [left,right]=sequence.args,extent=length(left);
    // Negative indices enter the left operand and return the original
    // fallback. Subtraction occurs only on the right-hand side.
    return node("if",read.type,node("lt","bool",index,extent),
      get(left,index),get(right,node("sub","int",index,extent)));
  }
}

// Exact update equations for total immutable sequence operands. Callers must
// establish totality before using these to erase an overwritten computation.
// Both laws include negative and out-of-range coordinates; get's fallback is
// irrelevant only because an out-of-range set leaves the sequence unchanged.
// This is a symbolic semantic law, not a runtime source optimization.
export function nativeSequenceUpdate(update,identity){
  if(update.op!=="ints_set"&&update.op!=="seq_set")return;
  const [base,index,value]=update.args,prefix=update.op==="ints_set"?"ints":"seq",
    same=(a,b)=>a===b||identity(a)===identity(b);
  // set(s,i,get(s,i,d)) = s, for arbitrary d and arbitrary valid element type.
  if(value.op===prefix+"_get"&&same(value.args[0],base)&&same(value.args[1],index))return base;
  // Only the final update at the same coordinate survives. Returning the
  // existing IR shape lets ordinary normalization discover write-back next.
  if(base.op===update.op&&same(base.args[1],index))return {...update,args:[base.args[0],index,value]};
}

// Compare the exact observation equation modulo conjunction association,
// ordering, duplicate terms, and the two spellings of an ordered or
// symmetric comparison. Only total Boolean operands are admitted by the
// proof caller; construction merely proposes a candidate.
export function nativeSequenceObservationMatches(read,expected,identity){
  const derived=nativeSequenceObservation(read);
  if(!derived)return false;
  const same=(a,b)=>a===b||identity(a)===identity(b);
  if(same(derived,expected))return true;
  if(expected.op!=="if"||!same(derived.args[1],expected.args[1])||
    !same(derived.args[2],expected.args[2]))return false;
  function premises(root){
    const terms=new Set(),seen=new Set(),pending=[root];
    while(pending.length){
      const e=pending.pop();
      if(seen.has(e))continue;
      seen.add(e);
      if(e.op==="and"){pending.push(...e.args);continue;}
      if(e.op==="literal"&&e.value===true)continue;
      let op=e.op;
      if(["eq","ne","lt","lte","gt","gte"].includes(op)){
        let a=identity(e.args[0]),b=identity(e.args[1]);
        if(op==="gt"||op==="gte"){op=op==="gt"?"lt":"lte";[a,b]=[b,a];}
        if((op==="eq"||op==="ne")&&a>b)[a,b]=[b,a];
        terms.add(op+":"+a+":"+b);
      }else terms.add(identity(e));
    }
    return terms;
  }
  const a=premises(derived.args[0]),b=premises(expected.args[0]);
  return a.size===b.size&&[...a].every(key=>b.has(key));
}

// One structural lowering serves both the typed parser and lossless source
// recognition. The constructors emit the existing IR, never runtime operators.
// Structural absorption is a theorem about an admitted total transition,
// not a property of its name. A first-match transfer also requires all
// remaining guard operands to be independent of the negative seed.
export function nativeFoldAbsorption(fn){
  if(!fn||fn.parameters.length<3)return;
  const [acc,,index]=fn.parameters,body=fn.body;
  const variable=(e,p)=>e.op==="var"&&e.name===p.name&&e.type===p.type;
  if(acc.type==="bool"&&["and","or"].includes(body.op)&&body.args.some(e=>variable(e,acc)))
    return {kind:body.op==="and"?"false":"true"};
  if(acc.type!=="int"||index.type!=="int"||body.op!=="if"||
    !variable(body.args[1],index)||!variable(body.args[2],acc))return;
  const zero=e=>e.op==="literal"&&e.type==="int"&&e.value==="0",
    pending=[body.args[0]],seen=new Set(),predicates=[];
  let gate=false;
  while(pending.length){
    const e=pending.pop();
    if(seen.has(e))continue;
    seen.add(e);
    if(e.op==="and"){pending.push(...e.args);continue;}
    if(e.op==="lt"&&variable(e.args[0],acc)&&zero(e.args[1])||
      e.op==="gt"&&zero(e.args[0])&&variable(e.args[1],acc)){gate=true;continue;}
    predicates.push(e);
  }
  if(!gate)return;
  let firstMatch=true,indexSensitive=false;
  seen.clear();
  while(predicates.length){
    const e=predicates.pop();
    if(seen.has(e))continue;
    seen.add(e);
    if(variable(e,acc))firstMatch=false;
    if(variable(e,index))indexSensitive=true;
    predicates.push(...(e.args??[]));
  }
  return {kind:"nonnegative",firstMatch,indexSensitive};
}
const reductionInteger=value=>({op:"literal",type:"int",value:String(value)});
export function nativeReductionSeed(form){
  return form.seedType===1?reductionInteger(form.seedValue):
    form.seedType===2?{op:"literal",type:"bool",value:!!form.seedValue}:
    {op:"ints",type:"ints",args:[]};
}
export function nativeReductionBody(form,a,element,value,node,index){
  switch(form.combine){
    case 1:return node("add",a,value);
    case 2:return node("add",a,node("if",value,reductionInteger(1),reductionInteger(0)));
    case 3:return node("and",a,value);
    case 4:return node("or",a,value);
    case 5:return node("if",value,node("ints_concat",a,node("ints",element)),a);
    case 6:return node("if",node("and",node("lt",a,reductionInteger(0)),value),index,a);
    default:throw Error("Unknown GS reduction plan");
  }
}

// === MERGED FROM src/native-syntax.mjs ===
// Both source frontends derive their operator grammar from the same GS module.
// The host adapts exact code units and binding powers into immutable lookup tables.

const syn__infix=Object.create(null),syn__prefix=Object.create(null),syn__byName=Object.create(null);
let syn__conditional;
for(const [name,rule] of Object.entries(syn__nativeFunctions)){
  const [kind,op]=name.split("_");
  const [a,b,left,right,chain=0]=rule().map(Number);
  const first=String.fromCharCode(a),second=b<0?"":String.fromCharCode(b);
  const token=kind==="conditional"?first:first+second;
  const construction=nativeConstructionPlans[kind];
  if(!construction)throw new Error("Missing native construction plan "+kind);
  const record=Object.freeze({kind,op,token,left,right,construction,...(chain?{chain:true}:{}),...(kind==="conditional"?{delimiter:second}:{})});
  if(Object.hasOwn(syn__byName,op))throw new Error("Duplicate native syntax operation "+op);
  syn__byName[op]=record;
  const table=kind==="infix"?syn__infix:kind==="prefix"?syn__prefix:null;
  if(table){
    if(Object.hasOwn(table,token))throw new Error("Duplicate native syntax token "+token);
    table[token]=record;
  }else if(kind==="conditional"&&!syn__conditional)syn__conditional=record;
  else throw new Error("Unknown or duplicate native syntax rule "+name);
}
if(!syn__conditional)throw new Error("Missing native syn__conditional syntax");
export const nativeInfix=Object.freeze(syn__infix),nativePrefix=Object.freeze(syn__prefix),
  nativeOperatorSyntax=Object.freeze(syn__byName),nativeConditional=syn__conditional;

export const nativeFollowing=Object.freeze(Object.assign(Object.create(null),syn__infix,{[syn__conditional.token]:syn__conditional}));

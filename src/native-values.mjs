// Portable value semantics shared by the interpreter and generated backend.
// Text is an immutable sequence of UTF-16 code units. Integer collections
// have value semantics; their host ABI uses read-only arrays of BigInts.
import {nativeSignaturePlans} from "./native-semantics.mjs";
import {isNativeSequence,isNativePersistentSequence,encodeNativePersistentSequence,persistentNativeSequence,nativeSequenceAt,nativeSequenceConcat,nativeSequenceSet} from "./native-persistent-sequence.mjs";
export const nativeScalarTypes=Object.freeze(["int","bool","text"]);
export const nativeTypes=Object.freeze([...nativeScalarTypes,"ints"]);

const nativeTypeCodes=Object.freeze(Object.assign(Object.create(null),Object.fromEntries(nativeTypes.map((type,i)=>[type,BigInt(i+1)]))));
export const nativeTypeCode=type=>nativeTypeCodes[type]??0n;
export const nativeTypeName=code=>nativeTypes[Number(code)-1];
export const nativeValueType=value=>typeof value==="bigint"?"int":typeof value==="boolean"?"bool":typeof value==="string"?"text":isNativeSequence(value)?"ints":undefined;
export const encodeNativeValue=value=>typeof value==="bigint"?value.toString():isNativePersistentSequence(value)?
  encodeNativePersistentSequence(value):Array.isArray(value)?value.map(v=>v.toString()):value;
export function decodeNativeValue(type,value){
  if(type==="int")return BigInt(value);
  if(type==="ints")return Object.freeze(value.map(v=>BigInt(v)));
  return value;
}
export class NativeTheoryUndecided extends Error {}
export function requireNumericTheory(type){
  if(type!=="int"&&type!=="bool")throw new NativeTheoryUndecided("Symbolic theory not implemented for "+type);
}
function text_len(value){return BigInt(value.length);}
function text_at(value,index){
  return index<0n||index>=BigInt(value.length)?-1n:BigInt(value.charCodeAt(Number(index)));
}
function text_slice(value,from,to){
  const length=BigInt(value.length);
  const start=from<0n?0n:from>length?length:from;
  const end=to<0n?0n:to>length?length:to;
  return value.slice(Number(start),Number(end));
}
function text_concat(a,b){return a+b;}
export const textPrimitives=Object.freeze({text_len,text_at,text_slice,text_concat});

function ints(...values){return Object.freeze(values);}
function ints_len(values){return BigInt(values.length);}
function ints_get(values,index,fallback){
  // For compiler-owned host arrays, converting a valid index is exact.
  const i=Number(index);
  return i>=0&&i<values.length?values[i]:fallback;
}
function ints_concat(a,b){return Object.freeze(a.concat(b));}

function ints_set(values,index,value){
  if(index<0n||index>=BigInt(values.length))return values;
  const i=Number(index);
  if(values[i]===value)return values;
  const result=values.slice();result[i]=value;return Object.freeze(result);
}
export {nativeEqual} from "./native-value-equality.mjs";
function map_ints(step,values,...captures){
  const result=Array(values.length);
  for(let i=0;i<values.length;i++)result[i]=step(values[i],BigInt(i),...captures);
  return Object.freeze(result);
}
function fold(step,values,seed,...captures){
  let result=seed;
  const text=typeof values==="string";
  for(let i=0;i<values.length;i++)
    result=step(result,text?BigInt(values.charCodeAt(i)):values[i],BigInt(i),...captures);
  return result;
}
export const collectionPrimitives=Object.freeze({ints,ints_len,ints_get,ints_concat,ints_set});
export const nativePrimitives=Object.freeze({...textPrimitives,...collectionPrimitives});
// The standalone emitter retains its flat ABI. The interpreter additionally
// accepts compiler-owned persistent values for state and projection.
export const nativeRuntimePrimitives=Object.freeze({...nativePrimitives,
  ints_get:(values,index,fallback)=>nativeSequenceAt(values,Number(index))??fallback,
  ints_concat:nativeSequenceConcat,ints_set:nativeSequenceSet
});
// Count is an exact integer; a nonpositive count is the empty iteration.
// Captures and seed are evaluated eagerly, exactly as for fold.
function iterate(step,count,seed,...captures){
  let result=seed;
  for(let i=0n;i<count;i++)result=step(result,i,...captures);
  return result;
}
export const iterationPrimitives=Object.freeze({map_ints,fold,iterate});
export const nativeRuntimeIterationPrimitives=Object.freeze({...iterationPrimitives,
  map_ints(step,values,...captures){
    if(!isNativePersistentSequence(values))return map_ints(step,values,...captures);
    const result=[];let i=0n;
    for(const value of values)result.push(step(value,i++,...captures));
    return persistentNativeSequence(result);
  },
  fold(step,values,seed,...captures){
    if(!isNativePersistentSequence(values))return fold(step,values,seed,...captures);
    let result=seed,i=0n;
    for(const value of values)result=step(result,value,i++,...captures);
    return result;
  }
});
export const isNativeIteration=e=>Object.hasOwn(iterationPrimitives,e.op);
export const isNativeInvocation=e=>e.op==="call"||isNativeIteration(e);
// Arguments of a loop step are determined by the sequence and seed types.
// The step is a named, statically resolved dependency, never an arbitrary
// callable value. All captures are evaluated once before iteration begins.
export function invocationSignature(op,args){
  const rule=nativeSignaturePlans[op];
  if(!rule||args.length<rule.minimum)return;
  if(rule.firstA&&args[0].type!==nativeTypeName(rule.firstA)&&args[0].type!==nativeTypeName(rule.firstB))return;
  const resolve=code=>code===-1?args[1].type:nativeTypeName(code);
  const parameters=rule.prefix.map(resolve);
  for(let i=rule.minimum;i<args.length;i++)parameters.push(args[i].type);
  if(!rule.step)return {parameters};
  return {parameters,stepResult:resolve(rule.step),resultType:resolve(rule.result)};
}

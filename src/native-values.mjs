// Portable value semantics shared by the interpreter and generated backend.
// Text is an immutable sequence of UTF-16 code units. Integer collections
// have value semantics; their host ABI uses read-only arrays of BigInts.
import {nativeSignaturePlans} from "./native-semantics.mjs";
import {isNativeSequence,isNativePersistentSequence,encodeNativePersistentSequence,persistentNativeSequence,nativeSequenceAt,nativeSequenceConcat,nativeSequenceSet} from "./native-persistent-sequence.mjs";
export const nativeScalarTypes=Object.freeze(["int","bool","text"]);
export const nativeTypes=Object.freeze([...nativeScalarTypes,"ints"]);

// Structural product types have one canonical spelling. Field names are
// sorted by code unit, independent of construction/evaluation order.
// The cache is disposable: evicting a descriptor never changes a type.
const recordTypes=new Map(),fieldName=/^[A-Za-z_][A-Za-z_0-9]*$/;
export const nativeRecordType=fields=>"record("+fields.slice().sort((a,b)=>a.name<b.name?-1:a.name>b.name?1:0)
  .map(({name,type})=>name+":"+type).join(",")+")";
export function nativeRecordFields(type){
  if(typeof type!=="string"||!type.startsWith("record("))return;
  if(recordTypes.has(type))return recordTypes.get(type);
  let i=0;
  const invalid=Symbol("invalid structural type"),identifier=/[A-Za-z_][A-Za-z_0-9]*/y;
  function name(){
    identifier.lastIndex=i;const match=identifier.exec(type);
    if(!match)throw invalid;
    i=identifier.lastIndex;return match[0];
  }
  try{
    // Parse nested products with an explicit stack, not host recursion.
    const frames=[];let value,fields;
    for(;;){
      const start=i,t=name();
      if(nativeTypes.includes(t))value=t;
      else if(t==="record"&&type[i++]==="("){
        const frame={start,fields:[],previous:undefined};
        if(type[i]===")"){i++;value=type.slice(start,i);fields=frame.fields;}
        else {
          frame.name=name();if(type[i++]!==":")throw invalid;
          frames.push(frame);continue;
        }
      }else throw invalid;
      for(;;){
        if(!frames.length){
          if(i!==type.length||value!==type||!fields)throw invalid;
          const result=Object.freeze(fields.map(Object.freeze));
          recordTypes.set(type,result);
          if(recordTypes.size>512)recordTypes.delete(recordTypes.keys().next().value);
          return result;
        }
        const frame=frames.at(-1);
        if(frame.previous!==undefined&&frame.previous>=frame.name)throw invalid;
        frame.fields.push({name:frame.name,type:value});frame.previous=frame.name;
        const separator=type[i++];
        if(separator===","){
          frame.name=name();if(type[i++]!==":")throw invalid;
          break;
        }
        if(separator!==")")throw invalid;
        frames.pop();value=type.slice(frame.start,i);fields=frame.fields;
      }
    }
  }catch(error){if(error!==invalid)throw error;}
}
export const isNativeType=type=>nativeTypes.includes(type)||nativeRecordFields(type)!==undefined;
export const isNativeRecordType=type=>nativeRecordFields(type)!==undefined;
export const nativeFieldName=name=>typeof name==="string"&&fieldName.test(name);
export const nativeFieldType=(type,name)=>nativeRecordFields(type)?.find(f=>f.name===name)?.type;
export const nativeRecordValueObject=value=>value!==null&&typeof value==="object"&&!isNativeSequence(value)&&
  (Object.getPrototypeOf(value)===Object.prototype||Object.getPrototypeOf(value)===null);


const nativeTypeCodes=Object.freeze(Object.assign(Object.create(null),Object.fromEntries(nativeTypes.map((type,i)=>[type,BigInt(i+1)]))));
export const nativeTypeCode=type=>nativeTypeCodes[type]??0n;
export const nativeTypeName=code=>nativeTypes[Number(code)-1];
export function nativeValueType(value){
  const type=typeof value==="bigint"?"int":typeof value==="boolean"?"bool":typeof value==="string"?"text":isNativeSequence(value)?"ints":undefined;
  if(type!==undefined)return type;
  if(nativeRecordValueObject(value)){
    const fields=Object.keys(value).map(name=>({name,type:nativeValueType(value[name])}));
    if(fields.every(f=>nativeFieldName(f.name)&&f.type!==undefined))return nativeRecordType(fields);
  }
}
export function encodeNativeValue(value){
  if(typeof value==="bigint")return value.toString();
  if(isNativePersistentSequence(value))return encodeNativePersistentSequence(value);
  if(Array.isArray(value))return value.map(v=>v.toString());
  if(nativeRecordValueObject(value))return Object.freeze(Object.fromEntries(Object.keys(value).sort().map(name=>{
    const encoded=encodeNativeValue(value[name]);
    return [name,encoded&&typeof encoded==="object"?Object.freeze(encoded):encoded];
  })));
  return value;
}
export function decodeNativeValue(type,value){
  if(type==="int")return BigInt(value);
  if(type==="ints")return Object.freeze(value.map(v=>BigInt(v)));
  const fields=nativeRecordFields(type);
  if(fields)return Object.freeze(Object.fromEntries(fields.map(({name,type})=>[name,decodeNativeValue(type,value[name])])));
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
// Field labels are static typed literals in the existing expression DAG.
// Construct in source evaluation order, then expose an immutable record.
function record(...pairs){
  const fields=[];
  for(let i=0;i<pairs.length;i+=2)fields.push([pairs[i],pairs[i+1]]);
  return Object.freeze(Object.fromEntries(fields));
}
function field(value,name){return value[name];}
export const nativePrimitives=Object.freeze({...textPrimitives,...collectionPrimitives,record,field});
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

// Portable value semantics shared by the interpreter and generated backend.
// Text is an immutable sequence of UTF-16 code units. Integer collections
// have value semantics; their host ABI uses read-only arrays of BigInts.
import {nativeSignaturePlans} from "./native-semantics.mjs";
import {isNativeSequence,isNativePersistentSequence,encodeNativePersistentSequence,persistentNativeSequence,nativeSequenceAt,nativeSequenceConcat,nativeSequenceSet,persistentNativeTypedStorage,nativeTypedStorageSet,nativeTypedStorageConcat,nativeSequenceValues} from "./native-persistent-sequence.mjs";
export const nativeScalarTypes=Object.freeze(["int","bool","text"]);
export const nativeTypes=Object.freeze([...nativeScalarTypes,"ints"]);

// Structural product types have one canonical spelling. Field names are
// sorted by code unit, independent of construction/evaluation order.
// The cache is disposable: evicting a descriptor never changes a type.
const recordTypes=new Map(),fieldName=/^[A-Za-z_][A-Za-z_0-9]*$/;
export const nativeRecordType=fields=>"record("+fields.slice().sort((a,b)=>a.name<b.name?-1:a.name>b.name?1:0)
  .map(({name,type})=>name+":"+type).join(",")+")";
// All structural types share a single descriptor parser. Only the
// spelling of a homogeneous integer sequence aliases the existing ABI.
export const nativeSequenceType=element=>element==="int"?"ints":"seq("+element+")";
export const nativeChoiceType=cases=>"choice"+nativeRecordType(cases).slice(6);
function structuralType(type){
  if(typeof type!=="string"||!type.startsWith("record(")&&!type.startsWith("seq(")&&!type.startsWith("choice("))return;
  if(recordTypes.has(type))return recordTypes.get(type);
  let i=0;
  const invalid=Symbol("invalid structural type"),identifier=/[A-Za-z_][A-Za-z_0-9]*/y;
  function name(){
    identifier.lastIndex=i;const match=identifier.exec(type);
    if(!match)throw invalid;
    i=identifier.lastIndex;return match[0];
  }
  try{
    const frames=[];let value,descriptor;
    for(;;){
      const start=i,t=name();descriptor=undefined;
      if(nativeTypes.includes(t))value=t;
      else if(t==="seq"&&type[i++]==="("){
        frames.push({start,sequence:true});continue;
      }else if((t==="record"||t==="choice")&&type[i++]==="("){
        const frame={start,fields:[],previous:undefined,kind:t};
        if(type[i]===")"){
          if(t==="choice")throw invalid;
          i++;value=type.slice(start,i);descriptor={fields:[]};
        }
        else{
          frame.name=name();if(type[i++]!==":")throw invalid;
          frames.push(frame);continue;
        }
      }else throw invalid;
      for(;;){
        if(!frames.length){
          if(i!==type.length||value!==type||!descriptor)throw invalid;
          for(const k of ["fields","cases"])if(descriptor[k])descriptor[k]=Object.freeze(descriptor[k].map(Object.freeze));
          const result=Object.freeze(descriptor);
          recordTypes.set(type,result);
          if(recordTypes.size>512)recordTypes.delete(recordTypes.keys().next().value);
          return result;
        }
        const frame=frames.at(-1);
        if(frame.sequence){
          if(value==="int"||type[i++]!==")")throw invalid;
          frames.pop();descriptor={element:value};value=type.slice(frame.start,i);continue;
        }
        if(frame.previous!==undefined&&frame.previous>=frame.name)throw invalid;
        frame.fields.push({name:frame.name,type:value});frame.previous=frame.name;
        const separator=type[i++];
        if(separator===","){
          frame.name=name();if(type[i++]!==":")throw invalid;
          break;
        }
        if(separator!==")")throw invalid;
        frames.pop();value=type.slice(frame.start,i);descriptor={[frame.kind==="choice"?"cases":"fields"]:frame.fields};
      }
    }
  }catch(error){if(error!==invalid)throw error;}
}
export const nativeRecordFields=type=>structuralType(type)?.fields;
export const nativeChoiceCases=type=>structuralType(type)?.cases;
export const isNativeChoiceType=type=>nativeChoiceCases(type)!==undefined;
export const nativeCaseType=(type,tag)=>nativeChoiceCases(type)?.find(f=>f.name===tag)?.type;
export const nativeVariantType=value=>value?.[Symbol.for("gs-code/native-choice-type")];
export const nativeSequenceElementType=type=>type==="ints"?"int":structuralType(type)?.element;
// Structural products of scalar leaves have exact, finite typed keys.
export function nativeScalarProductType(type){
  if(["int","bool","text"].includes(type))return true;
  const fields=nativeRecordFields(type);
  return !!fields&&fields.every(f=>nativeScalarProductType(f.type));
}
export const isNativeGenericSequenceType=type=>structuralType(type)?.element!==undefined;
export const isNativeType=type=>nativeTypes.includes(type)||structuralType(type)!==undefined;
export const isNativeRecordType=type=>nativeRecordFields(type)!==undefined;
export const nativeGenericSequenceType=value=>value?.[Symbol.for("gs-code/native-sequence-type")];
export const nativeFieldName=name=>typeof name==="string"&&fieldName.test(name);
export const nativeFieldType=(type,name)=>nativeRecordFields(type)?.find(f=>f.name===name)?.type;
export const nativeRecordValueObject=value=>value!==null&&typeof value==="object"&&!isNativeSequence(value)&&!nativeGenericSequenceType(value)&&!nativeVariantType(value)&&
  (Object.getPrototypeOf(value)===Object.prototype||Object.getPrototypeOf(value)===null);


const nativeTypeCodes=Object.freeze(Object.assign(Object.create(null),Object.fromEntries(nativeTypes.map((type,i)=>[type,BigInt(i+1)]))));
export const nativeTypeCode=type=>nativeTypeCodes[type]??0n;
export const nativeTypeName=code=>nativeTypes[Number(code)-1];
export function nativeValueType(value){
  const structural=nativeGenericSequenceType(value)??nativeVariantType(value);if(structural)return structural;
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
  if(nativeGenericSequenceType(value))return Object.freeze(Array.from(value.values,encodeNativeValue));
  if(nativeVariantType(value))return Object.freeze({tag:value.tag,value:encodeNativeValue(value.value)});
  if(Array.isArray(value))return value.map(v=>v.toString());
  if(nativeRecordValueObject(value))return Object.freeze(Object.fromEntries(Object.keys(value).sort().map(name=>{
    const encoded=encodeNativeValue(value[name]);
    return [name,encoded&&typeof encoded==="object"?Object.freeze(encoded):encoded];
  })));
  return value;
}
export function decodeNativeValue(type,value,{persistentSequences=false}={}){
  const decode=(type,value)=>{
    if(type==="int")return BigInt(value);
    const element=nativeSequenceElementType(type);
    if(element){
      const values=value.map(v=>decode(element,v));
      return persistentSequences?persistentNativeSequenceValue(type,values):nativeSequenceValue(type,values);
    }
    const cases=nativeChoiceCases(type);
    if(cases)return variant(type,value.tag,decode(nativeCaseType(type,value.tag),value.value));
    const fields=nativeRecordFields(type);
    if(fields)return Object.freeze(Object.fromEntries(fields.map(({name,type})=>[name,decode(type,value[name])])));
    return value;
  };
  return decode(type,value);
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
// Generic sequences use the same immutable value model. The brand is
// not a source field and keeps integer-only physical optimizations exact.
export function nativeSequenceValue(type,values){
  const immutable=Object.freeze(values);
  return type==="ints"?immutable:Object.freeze({[Symbol.for("gs-code/native-sequence-type")]:type,values:immutable});
}
// The generated flat ABI keeps nativeSequenceValue self-contained.
// The interpreter selects the same value brand with shared typed
// physical storage, never changing the logical value or its type.
export function persistentNativeSequenceValue(type,values){
  if(type==="ints")return persistentNativeSequence(values);
  return Object.freeze({[Symbol.for("gs-code/native-sequence-type")]:type,values:persistentNativeTypedStorage(values)});
}
export const nativeCollectionStorage=value=>nativeGenericSequenceType(value)?value.values:value;
export const nativeCollectionLength=value=>nativeCollectionStorage(value).length;
export const nativeCollectionAt=(value,index)=>nativeSequenceAt(nativeCollectionStorage(value),index);
export const nativeCollectionValues=(value,start,end)=>nativeSequenceValues(nativeCollectionStorage(value),start,end);
function seq(element,...values){return nativeSequenceValue(element==="int"?"ints":"seq("+element+")",values);}
function seq_len(value){return BigInt(value.values.length);}
function seq_get(value,index,fallback){
  return index>=0n&&index<BigInt(value.values.length)?value.values[Number(index)]:fallback;
}
function seq_concat(a,b){
  return nativeSequenceValue(a[Symbol.for("gs-code/native-sequence-type")],a.values.concat(b.values));
}
function seq_set(value,index,item){
  if(index<0n||index>=BigInt(value.values.length))return value;
  const values=value.values.slice();values[Number(index)]=item;
  return nativeSequenceValue(value[Symbol.for("gs-code/native-sequence-type")],values);
}
function map(step,type,source,...captures){
  const values=Array.isArray(source)?source:source.values,result=Array(values.length);
  for(let i=0;i<values.length;i++)result[i]=step(values[i],BigInt(i),...captures);
  return nativeSequenceValue(type,result);
}
function filter(step,source,...captures){
  const values=Array.isArray(source)?source:source.values,result=[];
  for(let i=0;i<values.length;i++)if(step(values[i],BigInt(i),...captures))result.push(values[i]);
  return nativeSequenceValue(Array.isArray(source)?"ints":source[Symbol.for("gs-code/native-sequence-type")],result);
}
function seq_fold(step,source,seed,...captures){return fold(step,source.values,seed,...captures);}
export const collectionPrimitives=Object.freeze({ints,ints_len,ints_get,ints_concat,ints_set,seq,seq_len,seq_get,seq_concat,seq_set});
// Field labels are static typed literals in the existing expression DAG.
// Construct in source evaluation order, then expose an immutable record.
function record(...pairs){
  const fields=[];
  for(let i=0;i<pairs.length;i+=2)fields.push([pairs[i],pairs[i+1]]);
  return Object.freeze(Object.fromEntries(fields));
}
function field(value,name){return value[name];}
export function variant(type,tag,value){
  return Object.freeze({[Symbol.for("gs-code/native-choice-type")]:type,tag,value});
}
function is_case(value,tag){return value.tag===tag;}
function case_get(value,tag,fallback){return value.tag===tag?value.value:fallback;}
// Total fixed-width projections of mathematical integers. Counts are
// taken modulo 32, including negative and arbitrarily large integers.
function u32(a){return BigInt.asUintN(32,a);}
function u32_add(a,b){return BigInt.asUintN(32,BigInt.asUintN(32,a)+BigInt.asUintN(32,b));}
function u32_sub(a,b){return BigInt.asUintN(32,BigInt.asUintN(32,a)-BigInt.asUintN(32,b));}
function u32_mul(a,b){return BigInt.asUintN(32,BigInt.asUintN(32,a)*BigInt.asUintN(32,b));}
function u32_mul_hi(a,b){return (BigInt.asUintN(32,a)*BigInt.asUintN(32,b))>>32n;}
function u32_and(a,b){return BigInt.asUintN(32,a)&BigInt.asUintN(32,b);}
function u32_or(a,b){return BigInt.asUintN(32,a)|BigInt.asUintN(32,b);}
function u32_xor(a,b){return BigInt.asUintN(32,a)^BigInt.asUintN(32,b);}
function u32_shl(a,b){return BigInt.asUintN(32,BigInt.asUintN(32,a)<<(b&31n));}
function u32_shr(a,b){return BigInt.asUintN(32,a)>>(b&31n);}
function u32_rotl(a,b){const x=BigInt.asUintN(32,a),n=b&31n;return BigInt.asUintN(32,(x<<n)|(x>>(32n-n)));}
function u32_rotr(a,b){const x=BigInt.asUintN(32,a),n=b&31n;return BigInt.asUintN(32,(x>>n)|(x<<(32n-n)));}
// Low word of a rotate over two unsigned 32-bit words. The companion
// high word uses the same operation with its arguments exchanged.
function u32_rotl_pair(lo,hi,count){
  const x=BigInt.asUintN(32,lo)|(BigInt.asUintN(32,hi)<<32n),n=count&63n;
  return BigInt.asUintN(32,(x<<n)|(x>>(64n-n)));
}
function int_div(a,b){return b===0n?0n:a/b;}
function int_rem(a,b){return b===0n?0n:a%b;}
function int_min(a,b){return a<=b?a:b;}
function int_max(a,b){return a>=b?a:b;}
function int_abs(a){return a<0n?-a:a;}
function int_clamp(x,lo,hi){return lo>hi?lo:x<lo?lo:x>hi?hi:x;}
export const nativeWordPrimitives=Object.freeze({u32,u32_add,u32_sub,u32_mul,u32_mul_hi,u32_and,u32_or,u32_xor,u32_shl,u32_shr,u32_rotl,u32_rotr,u32_rotl_pair,int_div,int_rem,int_min,int_max,int_abs,int_clamp});
export const nativePrimitives=Object.freeze({...textPrimitives,...collectionPrimitives,...nativeWordPrimitives,record,field,variant,is_case,case_get});
// The standalone emitter retains its flat ABI. The interpreter additionally
// accepts compiler-owned persistent values for state and projection.
export const nativeRuntimePrimitives=Object.freeze({...nativePrimitives,
  ints_get:(values,index,fallback)=>nativeSequenceAt(values,Number(index))??fallback,
  ints_concat:nativeSequenceConcat,ints_set:nativeSequenceSet,
  seq:(element,...values)=>persistentNativeSequenceValue(element==="int"?"ints":"seq("+element+")",values),
  seq_get:(value,index,fallback)=>nativeCollectionAt(value,Number(index))??fallback,
  seq_concat:(a,b)=>persistentNativeSequenceValue(nativeGenericSequenceType(a),nativeTypedStorageConcat(a.values,b.values)),
  seq_set:(value,index,item)=>{
    const next=nativeTypedStorageSet(value.values,index,item);
    return next===value.values?value:persistentNativeSequenceValue(nativeGenericSequenceType(value),next);
  }
});
// Count is an exact integer; a nonpositive count is the empty iteration.
// Captures and seed are evaluated eagerly, exactly as for fold.
function iterate(step,count,seed,...captures){
  let result=seed;
  for(let i=0n;i<count;i++)result=step(result,i,...captures);
  return result;
}
export const iterationPrimitives=Object.freeze({map_ints,fold,iterate,map,filter,seq_map:map,seq_filter:filter,seq_fold});
export const nativeRuntimeIterationPrimitives=Object.freeze({...iterationPrimitives,
  map(step,type,source,...captures){
    const result=[];let i=0n;
    for(const value of nativeCollectionValues(source))result.push(step(value,i++,...captures));
    return persistentNativeSequenceValue(type,result);
  },
  filter(step,source,...captures){
    const result=[];let i=0n;
    for(const value of nativeCollectionValues(source))if(step(value,i++,...captures))result.push(value);
    return persistentNativeSequenceValue(nativeGenericSequenceType(source)??"ints",result);
  },
  seq_fold(step,source,seed,...captures){
    let result=seed,i=0n;
    for(const value of nativeCollectionValues(source))result=step(result,value,i++,...captures);
    return result;
  },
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
export const nativeIterationRule=op=>nativeSignaturePlans[["map","filter"].includes(op)?"map_ints":op==="seq_fold"?"fold":op];
export function invocationSignature(op,args,stepResult){
  if(op==="seq_map"||op==="seq_filter")op=op.slice(4);
  const source=args[0]?.type,element=nativeSequenceElementType(source);
  if(op==="filter"){
    if(!element||!args.length)return;
    return {parameters:[element,"int",...args.slice(1).map(a=>a.type)],stepResult:"bool",resultType:source};
  }
  if(op==="map"){
    if(!element||!args.length)return;
    return {parameters:[element,"int",...args.slice(1).map(a=>a.type)],
      ...(stepResult===undefined?{}:{stepResult,resultType:nativeSequenceType(stepResult)})};
  }
  if(op==="seq_fold"||op==="fold"&&isNativeGenericSequenceType(source)){
    if(!isNativeGenericSequenceType(source)||args.length<2)return;
    const seed=args[1].type;
    return {parameters:[seed,element,"int",...args.slice(2).map(a=>a.type)],stepResult:seed,resultType:seed};
  }
  const rule=nativeIterationRule(op);
  if(!rule||args.length<rule.minimum)return;
  if(rule.firstA&&args[0].type!==nativeTypeName(rule.firstA)&&args[0].type!==nativeTypeName(rule.firstB))return;
  const resolve=code=>code===-1?args[1].type:nativeTypeName(code);
  const parameters=rule.prefix.map(resolve);
  for(let i=rule.minimum;i<args.length;i++)parameters.push(args[i].type);
  if(!rule.step)return {parameters};
  return {parameters,stepResult:resolve(rule.step),resultType:resolve(rule.result)};
}

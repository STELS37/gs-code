// Exact observations of one immutable integer sequence. The interpreter
// owns when these operators are actually reached; this algebra owns only
// the facts needed to reuse their results. No old sequence is retained.
import {isNativeSequence,nativeSequenceAt,visitNativeSequenceDifferences} from "./native-persistent-sequence.mjs";
import {nativeRecordValueObject,nativeGenericSequenceType,nativeSequenceElementType,nativeEqual,nativeCollectionLength,nativeCollectionAt} from "./native-values.mjs";

// Walk only structural value edges. An integer array is an opaque leaf;
// a recognized capability can terminate the descent at any depth.
// The iterator stack bounds temporary traversal memory by nesting depth.
export function visitNativeValueObjects(value,visit){
  if(!value||typeof value!=="object")return;
  const seen=new WeakSet(),stack=[];
  function enter(v){
    if(!v||typeof v!=="object"||seen.has(v))return;
    seen.add(v);
    if(visit(v)===false||isNativeSequence(v))return;
    const type=nativeGenericSequenceType(v),element=type?nativeSequenceElementType(type):undefined;
    // A homogeneous scalar collection cannot contain a structural
    // source capability. Its type proves that without visiting cells.
    if(element==="int"||element==="bool"||element==="text")return;
    const values=type?v.values:nativeRecordValueObject(v)?Object.values(v):undefined;
    if(values?.length)stack.push(values[Symbol.iterator]());
  }
  enter(value);
  while(stack.length){
    const next=stack.at(-1).next();
    if(next.done)stack.pop();else enter(next.value);
  }
}


export function createNativeSequenceObservations({maxBytes=64*1024,valueBytes,onCollapse,onCheck}={}){
  const bytes=valueBytes??(value=>typeof value==="bigint"?32+Math.ceil(value.toString(16).length/2):8);
  function create(){return {whole:false,length:undefined,points:new Map(),bytes:96};}
  function whole(trace,collapsed=false){
    if(trace.whole)return;
    trace.whole=true;trace.length=undefined;trace.points.clear();trace.bytes=96;
    if(collapsed)onCollapse?.();
  }
  function point(trace,index,value){
    if(trace.whole||trace.points.has(index))return;
    const size=48+bytes(value,typeof maxBytes==="function"?maxBytes():maxBytes);
    if(trace.bytes+size>(typeof maxBytes==="function"?maxBytes():maxBytes)){whole(trace,true);return;}
    trace.points.set(index,value);trace.bytes+=size;
  }
  function merge(target,source){
    if(!target||!source||target.whole)return;
    if(source.whole){whole(target);return;}
    if(source.length!==undefined)target.length=source.length;
    for(const [index,value] of source.points){
      point(target,index,value);
      if(target.whole)break;
    }
  }
  function valid(trace,sequence){
    if(trace.whole||!isNativeSequence(sequence)&&!nativeGenericSequenceType(sequence))return false;
    if(trace.length!==undefined){
      onCheck?.();
      if(nativeCollectionLength(sequence)!==trace.length)return false;
    }
    for(const [index,value] of trace.points){
      onCheck?.();
      if(!nativeEqual(nativeCollectionAt(sequence,index),value))return false;
    }
    return true;
  }
  function observe(trace,sequence,op,values){
    if(trace.whole)return "whole";
    if((op==="ints_len"||op==="seq_len")&&values[0]===sequence){trace.length=nativeCollectionLength(sequence);return "length";}
    if((op==="ints_get"||op==="seq_get")&&values[0]===sequence){
      const index=Number(values[1]);
      // Outside the representable domain, fallback is independent of
      // every possible revision. Inside it, absence is an exact fact.
      if(Number.isSafeInteger(index)&&index>=0&&index<4294967295){
        point(trace,index,nativeCollectionAt(sequence,index));return trace.whole?"whole":index;
      }
      return;
    }
    if(values.includes(sequence)){whole(trace);return "whole";}
  }
  return Object.freeze({create,whole,merge,valid,observe});
}

// Compact hierarchical coverage of observed ordinal points. The
// exact leaves retain the ordinary read facts; internal nodes may
// coalesce intervals to bound memory. Coverage is a conservative
// invalidation witness only: a hit never establishes value equality.
function compactCoverage(ranges,limit){
  const sorted=ranges.slice().sort((a,b)=>a[0]-b[0]||a[1]-b[1]),merged=[];
  for(const [start,end] of sorted){
    if(start>=end)continue;
    const last=merged.at(-1);
    if(last&&start<=last[1])last[1]=Math.max(last[1],end);
    else merged.push([start,end]);
  }
  if(merged.length<=limit)return merged;
  const size=Math.ceil(merged.length/limit),result=[];
  for(let i=0;i<merged.length;i+=size)
    result.push([merged[i][0],merged[Math.min(i+size,merged.length)-1][1]]);
  return result;
}
export function nativeObservationCoverage(trace,limit=128){
  return {whole:trace.whole,length:trace.length,
    ranges:trace.whole?[]:compactCoverage([...trace.points.keys()].map(i=>[i,i+1]),limit)};
}
export function mergeNativeObservationCoverage(a,b,limit=128){
  if(!a)return b;
  if(!b)return a;
  const whole=a.whole||b.whole;
  return {whole,length:a.length??b.length,
    ranges:whole?[]:compactCoverage([...a.ranges,...b.ranges],limit)};
}
// Edits use old/new ordinal coordinates. A splice can change every
// following coordinate, including previously absent points. Keeping
// that suffix in the impact is conservative even across several edits
// or when later edits happen to restore the original values.
export function nativeObservationImpact(path){
  const ranges=[];
  for(const delta of path)for(const {at,next,remove,insert} of delta.edits){
    const start=Math.min(at,next??at);
    if(remove!==insert.length)ranges.push([start,4294967295]);
    else if(remove)ranges.push([start,Math.max(at+remove,(next??at)+insert.length)]);
  }
  return compactCoverage(ranges,Infinity);
}
// A derived immutable value may still have a live earlier root. Its
// shared storage proves unchanged intervals without an invented delta.
// If the exact difference is too large, use ordinary leaf observations.
export function nativeObservationDifferences(before,after,limit=4096){
  const end=Math.min(before.length,after.length),ranges=[];
  const complete=visitNativeSequenceDifferences(before,after,0,end,(a,b)=>a===b,index=>{
    ranges.push([index,index+1]);return ranges.length<limit;
  });
  if(!complete)return null;
  if(before.length!==after.length)ranges.push([end,4294967295]);
  return compactCoverage(ranges,Infinity);
}
export function nativeObservationPointAffected(index,impact){
  let lo=0,hi=impact.length;
  while(lo<hi){const mid=(lo+hi)>>>1;if(impact[mid][1]<=index)lo=mid+1;else hi=mid;}
  return lo<impact.length&&impact[lo][0]<=index;
}
export function nativeObservationIntersects(coverage,impact){
  if(coverage.whole)return true;
  const a=coverage.ranges,b=impact;
  // Sparse changes usually have many fewer intervals than a root's
  // read coverage. Binary search the ordered, disjoint coverage.
  for(const [start,end] of b){
    let lo=0,hi=a.length;
    while(lo<hi){const mid=(lo+hi)>>>1;if(a[mid][1]<=start)lo=mid+1;else hi=mid;}
    if(lo<a.length&&a[lo][0]<end)return true;
  }
  return false;
}

// Structural paths use the same integer-sequence read algebra. A
// projection already owns its committed input, so a whole subvalue can
// be checked against that input without retaining a second copy.
const absent=Symbol("absent structural path");
function atPath(value,path){
  for(const part of path){
    if(typeof part==="number"){
      if(!nativeGenericSequenceType(value)||part<0||part>=value.values.length)return absent;
      value=nativeCollectionAt(value,part);
    }else{
      if(!nativeRecordValueObject(value)||!Object.hasOwn(value,part))return absent;
      value=value[part];
    }
  }
  return value;
}
export function createNativeValueObservations({maxBytes=64*1024}={}){
  const integers=createNativeSequenceObservations({maxBytes});
  const create=()=>({whole:false,paths:new Map(),bytes:96});
  const limit=()=>typeof maxBytes==="function"?maxBytes():maxBytes;
  function collapse(trace){trace.whole=true;trace.paths.clear();trace.bytes=96;}
  function entry(trace,path){
    if(trace.whole)return;
    const key=JSON.stringify(path),prior=trace.paths.get(key);
    if(prior)return prior;
    const bytes=80+2*key.length;
    if(trace.bytes+bytes>limit()){collapse(trace);return;}
    const fact={path:path.slice(),whole:false,presence:false,length:false};
    trace.paths.set(key,fact);trace.bytes+=bytes;return fact;
  }
  function whole(trace,path){
    if(!path.length){collapse(trace);return;}
    const fact=entry(trace,path);
    if(!fact)return;
    fact.whole=true;
    if(fact.reads){trace.bytes-=fact.reads.bytes;delete fact.reads;}
  }
  function presence(trace,path){const fact=entry(trace,path);if(fact)fact.presence=true;}
  function length(trace,path){const fact=entry(trace,path);if(fact)fact.length=true;}
  function integer(trace,path,value,op,args){
    const fact=entry(trace,path);
    if(!fact||fact.whole)return;
    if(!fact.reads){fact.reads=integers.create();trace.bytes+=fact.reads.bytes;}
    const before=fact.reads.bytes;
    integers.observe(fact.reads,value,op,args);
    trace.bytes+=fact.reads.bytes-before;
    if(trace.bytes>limit())collapse(trace);
    else if(fact.reads.whole)whole(trace,path);
  }
  function valid(trace,before,after){
    if(trace.whole)return nativeEqual(before,after);
    for(const fact of trace.paths.values()){
      const a=atPath(before,fact.path),b=atPath(after,fact.path);
      if(fact.presence&&(a===absent)!==(b===absent))return false;
      if(fact.whole){if(a===absent||b===absent){if(a!==b)return false;}else if(!nativeEqual(a,b))return false;continue;}
      if(fact.length&&(!nativeGenericSequenceType(a)||!nativeGenericSequenceType(b)||a.values.length!==b.values.length))return false;
      if(fact.reads&&(a===absent||b===absent||!integers.valid(fact.reads,b)))return false;
    }
    return true;
  }
  return Object.freeze({create,whole,presence,length,integer,valid});
}

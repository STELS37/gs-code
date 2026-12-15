// Exact edit encoding for recursively typed native sequence values.
// Offsets refer to the original sequence, not the progressively edited one.
// A compact representation is chosen by actual JSON value length; recovery
// is independent of the planning heuristic and of the original operation.
import {isNativeSequence,knownNativeSequence,nativeSequenceValues,nativeSequenceCommonEdge,nativeSequenceAt,visitNativeSequenceDifferences} from "./native-persistent-sequence.mjs";
import {nativeSequenceElementType,nativeGenericSequenceType,nativeCollectionStorage,encodeNativeValue,nativeRecordFields,nativeChoiceCases,nativeCaseType,nativeEqual} from "./native-values.mjs";
import {nativeStructuralFlatEqual} from "./native-value-equality.mjs";
const fail=m=>{throw new Error("GS sequence delta: "+m);};
const integer=n=>Number.isSafeInteger(n)&&n>=0;
const decimal=x=>typeof x==="string"&&/^(0|-?[1-9][0-9]*)$/.test(x);
const exact=(x,keys)=>x!==null&&typeof x==="object"&&!Array.isArray(x)&&Object.keys(x).length===keys.length&&keys.every(k=>Object.hasOwn(x,k));
const encoded=x=>typeof x==="bigint"?x.toString():x;
// Shared canonical wire admission, usable by the browser, durable
// stores and the sequence codec. Decimal-looking text stays text.
export function validNativeWireValue(type,value){
  if(type==="int")return decimal(value);
  if(type==="bool")return typeof value==="boolean";
  if(type==="text")return typeof value==="string";
  const element=nativeSequenceElementType(type);
  if(element)return Array.isArray(value)&&Array.from(value).every(v=>validNativeWireValue(element,v));
  const fields=nativeRecordFields(type);
  if(fields)return exact(value,fields.map(f=>f.name))&&fields.every(f=>validNativeWireValue(f.type,value[f.name]));
  if(nativeChoiceCases(type)){
    if(!exact(value,["tag","value"]))return false;
    const selected=nativeCaseType(type,value.tag);
    return selected!==undefined&&validNativeWireValue(selected,value.value);
  }
  return false;
}
function codec(type,typed=false){
  if(type==="ints")return {encode:encoded,equal:(a,b)=>a===b,min:3};
  if(!nativeSequenceElementType(type))fail("expected sequence type");
  return {encode:typed?encodeNativeValue:v=>v,equal:typed?nativeEqual:nativeStructuralFlatEqual,min:2};
}
function arrayBytes(values,start,end,c,limit=Infinity){
  let bytes=2+Math.max(0,end-start-1);
  for(const value of nativeSequenceValues(values,start,end)){
    const wire=c.encode(value);
    bytes+=c.min===3?wire.length+2:JSON.stringify(wire).length;
    if(bytes>=limit)return bytes;
  }
  return bytes;
}
// Descriptor [original start, remove count, new start, new end].
const rangeBytes=(after,r,c,limit)=>4+String(r[0]).length+String(r[1]).length+arrayBytes(after,r[2],r[3],c,limit);
const patchBytes=(before,ranges,after,c)=>22+String(before.length).length+
  Math.max(0,ranges.length-1)+ranges.reduce((n,r)=>n+rangeBytes(after,r,c),0);
function differenceRanges(before,after,lo,hi,equal){
  const result=[];
  visitNativeSequenceDifferences(before,after,lo,hi,equal,i=>{
    const last=result.at(-1);
    if(last&&last[3]===i){last[1]++;last[3]++;}
    else result.push([i,1,i,i+1]);
  });
  return result;
}
// Original coordinates and exact structural equality, independent of
// the physical sequence geometry. For sparse equal-length mutations,
// shared immutable intervals are skipped before costing a wire payload.
export function planNativeSequenceDelta(before,after,{journal=false,type=nativeGenericSequenceType(before)??nativeGenericSequenceType(after)??"ints"}={}){
  const ta=nativeGenericSequenceType(before),tb=nativeGenericSequenceType(after);
  if(ta!==tb||ta&&ta!==type)fail("sequence type mismatch");
  if(!ta&&(!isNativeSequence(before)||!isNativeSequence(after)))fail("expected sequences");
  if(before===after)return null;
  const c=codec(type,Boolean(ta));
  if(ta){before=nativeCollectionStorage(before);after=nativeCollectionStorage(after);}
  else if(type==="ints"){
    const x=knownNativeSequence(before),y=knownNativeSequence(after);
    if(x&&y){before=x;after=y;}
  }
  let a=before.length,b=after.length;
  const lo=nativeSequenceCommonEdge(before,after,false,Math.min(a,b),c.equal);
  if(lo===a&&lo===b)return null;
  const suffix=nativeSequenceCommonEdge(before,after,true,Math.min(a,b)-lo,c.equal);
  a-=suffix;b-=suffix;
  const one=[lo,a-lo,lo,b];
  let ranges=[one];
  if(a===b&&a>lo){
    const sparse=differenceRanges(before,after,lo,a,c.equal);
    if(sparse.length>1){
      const sparseBytes=Math.max(0,sparse.length-1)+sparse.reduce((n,r)=>n+rangeBytes(after,r,c),0);
      // If the contiguous envelope is provably larger, never encode
      // or even visit its unchanged cells to estimate a size.
      const lower=4+String(lo).length+String(a-lo).length+2+Math.max(0,b-lo-1)+(b-lo)*c.min;
      if(sparseBytes<lower||sparseBytes<rangeBytes(after,one,c,sparseBytes+1))ranges=sparse;
    }
  }
  const cost=patchBytes(before,ranges,after,c)+(journal?0:40);
  const lower=n=>n?(c.min+1)*n+1:2;
  const minimum=lower(after.length)+(journal?lower(before.length)+7:0);
  if(cost>=minimum){
    const full=arrayBytes(after,0,after.length,c,cost)+(journal?arrayBytes(before,0,before.length,c,cost)+7:0);
    if(cost>=full)return null;
  }
  return {length:before.length,edits:ranges.map(([at,remove,start,end])=>
    [at,remove,Array.from(nativeSequenceValues(after,start,end),c.encode)])};
}
export function validateNativeSequenceDelta(before,patch){
  if(!isNativeSequence(before))fail("base length or patch shape mismatch");
  return validateNativeEditCoordinates(before.length,patch,(at,remove,insert)=>{
    for(const value of insert)if(!decimal(value))fail("invalid inserted integer");
    return remove===insert.length&&insert.every((x,i)=>x===encoded(nativeSequenceAt(before,at+i)));
  });
}
// A single coordinate and shape law for every sequence type. The caller
// admits inserted typed values and checks semantic equality at that type.
export function validateNativeEditCoordinates(baseLength,patch,empty){
  if(!exact(patch,["length","edits"])||patch.length!==baseLength||
    !Array.isArray(patch.edits)||!patch.edits.length)fail("base length or patch shape mismatch");
  let end=0,produced=0,first=true;
  for(const edit of patch.edits){
    if(!Array.isArray(edit)||edit.length!==3)fail("invalid edit");
    const [at,remove,insert]=edit;
    if(!integer(at)||!integer(remove)||at>baseLength||remove>baseLength-at||
      !first&&at<=end||!Array.isArray(insert)||!remove&&!insert.length)fail("unordered or out-of-range edit");
    if(empty(at,remove,insert))fail("empty semantic edit");
    produced+=at-end+insert.length;end=at+remove;first=false;
    if(!integer(produced)||produced>4294967295)fail("result length is not representable");
  }
  const length=produced+baseLength-end;
  if(!integer(length)||length>4294967295)fail("result length is not representable");
  return length;
}
export function applyNativeSequenceDelta(before,patch,type="ints"){
  // The wire ABI is flat at the outer sequence, not at nested elements.
  // Insertions are admitted recursively before publishing any part.
  if(!Array.isArray(before))fail("expected flat wire sequence");
  const element=nativeSequenceElementType(type);
  if(!element)fail("expected sequence type");
  const length=type==="ints"?validateNativeSequenceDelta(before,patch):validateNativeEditCoordinates(before.length,patch,(at,remove,insert)=>{
    if(!Array.from(insert).every(v=>validNativeWireValue(element,v)))fail("invalid inserted typed value");
    return remove===insert.length&&insert.every((v,i)=>nativeStructuralFlatEqual(v,before[at+i]));
  }),next=new Array(length);
  let read=0,write=0;
  for(const [at,remove,insert] of patch.edits){
    while(read<at)next[write++]=before[read++];
    for(const value of insert)next[write++]=value;
    read=at+remove;
  }
  while(read<before.length)next[write++]=before[read++];
  if(write!==length)fail("result length mismatch");
  return next;
}

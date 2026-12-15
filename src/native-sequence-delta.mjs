// Exact edit encoding for the existing flat native integer-sequence value.
// Offsets refer to the original sequence, not the progressively edited one.
// A compact representation is chosen by actual JSON value length; recovery
// is independent of the planning heuristic and of the original operation.
import {isNativeSequence,knownNativeSequence,nativeSequenceValues,nativeSequenceCommonEdge,nativeSequenceAt} from "./native-persistent-sequence.mjs";
const fail=m=>{throw new Error("GS sequence delta: "+m);};
const integer=n=>Number.isSafeInteger(n)&&n>=0;
const decimal=x=>typeof x==="string"&&/^(0|-?[1-9][0-9]*)$/.test(x);
const exact=(x,keys)=>x!==null&&typeof x==="object"&&!Array.isArray(x)&&Object.keys(x).length===keys.length&&keys.every(k=>Object.hasOwn(x,k));
const encoded=x=>typeof x==="bigint"?x.toString():x;
function arrayBytes(values,start=0,end=values.length){
  let bytes=2+Math.max(0,end-start-1);
  if(Array.isArray(values)){for(let i=start;i<end;i++)bytes+=encoded(values[i]).length+2;}
  else for(const value of nativeSequenceValues(values,start,end))bytes+=encoded(value).length+2;
  return bytes;
}
// Descriptor [original start, remove count, new start, new end].
const rangeBytes=(after,r)=>4+String(r[0]).length+String(r[1]).length+arrayBytes(after,r[2],r[3]);
const patchBytes=(before,ranges,after)=>22+String(before.length).length+
  Math.max(0,ranges.length-1)+ranges.reduce((n,r)=>n+rangeBytes(after,r),0);
// Compact a local insertion, deletion, append or replacement by removing
// the common prefix and suffix. For positional edits of equal length,
// preserve every unchanged island when this reduces the encoded cost.
export function planNativeSequenceDelta(before,after,{journal=false}={}){
  if(!isNativeSequence(before)||!isNativeSequence(after))fail("expected sequences");
  if(before===after)return null;
  // Canonical wire arrays produced by these roots can share their exact
  // typed identity. Use it only when both sides have private provenance.
  const x=knownNativeSequence(before),y=knownNativeSequence(after);
  if(x&&y){before=x;after=y;}
  let a=before.length,b=after.length;
  const lo=nativeSequenceCommonEdge(before,after);
  if(lo===a&&lo===b)return null;
  const suffix=nativeSequenceCommonEdge(before,after,true,Math.min(a,b)-lo);
  a-=suffix;b-=suffix;
  const one=[lo,a-lo,lo,b],oneBytes=rangeBytes(after,one);
  let ranges=[one];
  if(a===b&&a>lo){
    const sparse=[];let bytes=0,i=lo,start=-1;
    const right=nativeSequenceValues(after,lo,b);
    for(const value of nativeSequenceValues(before,lo,a)){
      const changed=value!==right.next().value;
      if(changed&&start<0)start=i;
      if(!changed&&start>=0){
        const r=[start,i-start,start,i];
        bytes+=rangeBytes(after,r)+(sparse.length?1:0);
        if(bytes>=oneBytes)break;
        sparse.push(r);start=-1;
      }
      i++;
    }
    if(i===a&&start>=0){
      const r=[start,i-start,start,i];
      bytes+=rangeBytes(after,r)+(sparse.length?1:0);sparse.push(r);
    }
    if(i===a&&bytes<oneBytes&&sparse.length)ranges=sparse;
  }
  const cost=patchBytes(before,ranges,after)+(journal?0:40);
  // The legacy wire value is the complete after array. A journal entry
  // formerly retained both before and after; its exact committed base is
  // already bound by the journal's revision and state fingerprint.
  const lower=n=>n?4*n+1:2;
  const minimum=lower(after.length)+(journal?lower(before.length)+7:0);
  if(cost>=minimum){
    const full=arrayBytes(after)+(journal?arrayBytes(before)+7:0);
    if(cost>=full)return null;
  }
  return {length:before.length,edits:ranges.map(([at,remove,start,end])=>{
    const insert=Array.from(nativeSequenceValues(after,start,end),encoded);
    return [at,remove,insert];
  })};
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
export function applyNativeSequenceDelta(before,patch){
  // The wire ABI still owns a flat string array. Typed resident splices
  // use nativeSequenceSplices with the same original-coordinate validation boundary.
  if(!Array.isArray(before))fail("expected flat wire sequence");
  const length=validateNativeSequenceDelta(before,patch),next=new Array(length);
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

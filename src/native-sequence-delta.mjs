// Exact edit encoding for recursively typed native sequence values.
// Offsets refer to the original sequence, not the progressively edited one.
// A compact representation is chosen by actual JSON value length; recovery
// is independent of the planning heuristic and of the original operation.
import {isNativeSequence,knownNativeSequence,nativeSequenceValues,nativeSequenceCommonEdge,nativeSequenceAt,visitNativeSequenceDifferences,nativeSequenceSplices,nativeTypedStorageSplices} from "./native-persistent-sequence.mjs";
import {nativeSequenceElementType,nativeGenericSequenceType,nativeCollectionStorage,encodeNativeValue,nativeRecordFields,nativeChoiceCases,nativeCaseType,nativeEqual,persistentNativeSequenceValue,variant,decodeNativeValue} from "./native-values.mjs";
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

// One recursive patch algebra over the existing GS type grammar. A patch
// has one constructor; child edits use the original value's coordinates.
// The sequence splice ABI remains unchanged and is a leaf of this algebra.
export const nativeRecursiveDeltaType=type=>Boolean(nativeRecordFields(type)||nativeChoiceCases(type)||
  nativeSequenceElementType(type)&&type!=="ints");
const jsonSize=value=>JSON.stringify(value).length;
const wireValue=(value,typed)=>typed?encodeNativeValue(value):value;
function minimumWireSize(type){
  if(type==="text"||nativeSequenceElementType(type))return 2;
  if(type==="int")return 3;
  if(type==="bool")return 4;
  const fields=nativeRecordFields(type);
  if(fields)return 2+Math.max(0,fields.length-1)+fields.reduce((n,f)=>n+jsonSize(f.name)+1+minimumWireSize(f.type),0);
  const cases=nativeChoiceCases(type);
  if(cases)return Math.min(...cases.map(c=>17+jsonSize(c.name)+minimumWireSize(c.type)));
  return 0;
}
// Capped measurement avoids serializing large unchanged children merely
// to decide that a few bytes of patch are cheaper than their full value.
function measureWire(type,value,typed,limit){
  const element=nativeSequenceElementType(type);
  if(element){
    const storage=nativeCollectionStorage(value),n=storage.length;
    let size=2+Math.max(0,n-1);
    if(size+n*minimumWireSize(element)>=limit)return size+n*minimumWireSize(element);
    for(const item of nativeSequenceValues(storage)){
      size+=measureWire(element,item,typed,limit-size);
      if(size>=limit)break;
    }
    return size;
  }
  const fields=nativeRecordFields(type);
  if(fields){
    let size=2+Math.max(0,fields.length-1)+fields.reduce((n,f)=>n+jsonSize(f.name)+1,0);
    for(const f of fields){
      size+=measureWire(f.type,value[f.name],typed,limit-size);
      if(size>=limit)break;
    }
    return size;
  }
  if(nativeChoiceCases(type)){
    const size=17+jsonSize(value.tag);
    return size+measureWire(nativeCaseType(type,value.tag),value.value,typed,limit-size);
  }
  return jsonSize(wireValue(value,typed));
}
export function planNativeValueDelta(before,after,{type,typed=false,journal=false}={}){
  const equal=typed?nativeEqual:nativeStructuralFlatEqual;
  function choose(type,b,patch){
    // A replacement is always available. Do not construct it if its
    // measured size already exceeds the candidate's encoded size.
    if(patch){
      const cost=jsonSize(patch);
      if(measureWire(type,b,typed,cost)>=cost)return patch;
    }
    return {value:wireValue(b,typed)};
  }
  function plan(type,a,b){
    if(a===b)return;
    const element=nativeSequenceElementType(type);
    if(element){
      let left=nativeCollectionStorage(a),right=nativeCollectionStorage(b);
      if(type==="ints"&&!typed){
        const x=knownNativeSequence(left),y=knownNativeSequence(right);
        if(x&&y){left=x;right=y;}
      }
      const lo=nativeSequenceCommonEdge(left,right,false,Math.min(left.length,right.length),equal);
      if(lo===left.length&&lo===right.length)return;
      if(left.length===right.length&&nativeRecursiveDeltaType(element)){
        const suffix=nativeSequenceCommonEdge(left,right,true,left.length-lo,equal),edits=[];
        visitNativeSequenceDifferences(left,right,lo,left.length-suffix,equal,(i,x,y)=>{
          const change=plan(element,x,y);
          if(change)edits.push([i,change]);
        });
        if(!edits.length)return;
        return choose(type,b,{items:{length:left.length,edits}});
      }
      const splice=planNativeSequenceDelta(a,b,{type,journal:true});
      return choose(type,b,splice?{splice}:undefined);
    }
    const fields=nativeRecordFields(type);
    if(fields){
      const changes=[];
      for(const f of fields){
        const patch=plan(f.type,a[f.name],b[f.name]);
        if(patch)changes.push([f.name,patch]);
      }
      if(!changes.length)return;
      return choose(type,b,{fields:Object.fromEntries(changes)});
    }
    if(nativeChoiceCases(type)&&a.tag===b.tag){
      const change=plan(nativeCaseType(type,b.tag),a.value,b.value);
      if(!change)return;
      return choose(type,b,{case:{tag:b.tag,patch:change}});
    }
    return equal(a,b)?undefined:{value:wireValue(b,typed)};
  }
  if(!nativeRecursiveDeltaType(type)&&type!=="ints")return null;
  const result=plan(type,before,after);
  if(!result||Object.hasOwn(result,"value"))return null;
  const cost=jsonSize(result)+(journal?0:36);
  if(measureWire(type,after,typed,cost)+(journal?measureWire(type,before,typed,cost):0)<=cost)return null;
  return result;
}
// Wire values are recursively immutable at publication. Unchanged
// descendants already belong to the admitted base and retain identity.
export function immutableNativeWire(value){
  if(Array.isArray(value))return Object.freeze(value.map(immutableNativeWire));
  if(value&&typeof value==="object")return Object.freeze(Object.fromEntries(Object.entries(value).map(([k,v])=>[k,immutableNativeWire(v)])));
  return value;
}
// The same canonical wire admission and recursive patch grammar serve
// browser replicas and the interpreter. Typed mode edits immutable GS
// storage directly; the legacy flat result remains available.
export function admitNativeWireValue(type,value,invalid=()=>fail("invalid typed wire value")){
  if(!validNativeWireValue(type,value))return invalid();
  return decodeAdmittedWire(type,value);
}
const decodeAdmittedWire=(type,value)=>decodeNativeValue(type,value,{persistentSequences:true});
export function applyNativeValueDelta(before,patch,type,{typed=false,metrics,onRootEdits}={}){
  const invalid=message=>fail("invalid value delta: "+message),equal=typed?nativeEqual:nativeStructuralFlatEqual;
  const admit=(t,v)=>typed?decodeAdmittedWire(t,v):immutableNativeWire(v);
  function splice(a,t,edits,root){
    if(metrics)metrics.patchedSequenceCells=(metrics.patchedSequenceCells??0)+edits.reduce((n,e)=>n+e.remove+e.insert.length,0);
    let result;
    if(typed){
      const storage=nativeCollectionStorage(a),next=t==="ints"?nativeSequenceSplices(storage,edits,metrics):nativeTypedStorageSplices(storage,edits,metrics);
      result=t==="ints"?next:persistentNativeSequenceValue(t,next);
    }else{
      result=new Array(a.length+edits.reduce((n,e)=>n+e.insert.length-e.remove,0));
      let read=0,write=0;
      for(const {at,remove,insert} of edits){
        for(;read<at;read++)result[write++]=a[read];
        for(const value of insert)result[write++]=value;
        read=at+remove;
      }
      for(;read<a.length;read++)result[write++]=a[read];
      Object.freeze(result);
    }
    if(root&&onRootEdits)onRootEdits(edits);
    return result;
  }
  function apply(a,p,t,root=false){
    if(exact(p,["value"])){
      if(!validNativeWireValue(t,p.value))invalid("replacement");
      const value=admit(t,p.value);
      if(equal(a,value))invalid("replacement");
      return value;
    }
    const element=nativeSequenceElementType(t),fields=nativeRecordFields(t);
    if(element&&exact(p,["splice"])){
      const storage=nativeCollectionStorage(a),edits=[];
      validateNativeEditCoordinates(storage.length,p.splice,(at,remove,insert)=>{
        if(!Array.from(insert).every(v=>validNativeWireValue(element,v)))fail(t==="ints"?"invalid inserted integer":"invalid inserted typed value");
        const values=Array.from(insert,v=>admit(element,v));
        if(remove===values.length&&values.every((v,i)=>equal(v,nativeSequenceAt(storage,at+i))))return true;
        edits.push({at,remove,insert:values});return false;
      });
      return splice(a,t,edits,root);
    }
    if(element&&exact(p,["items"])){
      const storage=nativeCollectionStorage(a),items=p.items;
      if(!exact(items,["length","edits"])||items.length!==storage.length||!Array.isArray(items.edits)||!items.edits.length)
        invalid("item base");
      let previous=-1;
      const edits=[];
      for(const edit of items.edits){
        if(!Array.isArray(edit)||edit.length!==2||!integer(edit[0])||edit[0]<=previous||edit[0]>=storage.length)invalid("item coordinate");
        previous=edit[0];
        edits.push({at:previous,remove:1,insert:[apply(nativeSequenceAt(storage,previous),edit[1],element)]});
      }
      return splice(a,t,edits,root);
    }
    if(fields&&exact(p,["fields"])){
      const edits=p.fields;
      if(!edits||typeof edits!=="object"||Array.isArray(edits)||!Object.keys(edits).length)invalid("record fields");
      const types=new Map(fields.map(f=>[f.name,f.type])),changed=new Map();
      for(const [name,change] of Object.entries(edits)){
        if(!types.has(name))invalid("record field");
        changed.set(name,apply(a[name],change,types.get(name)));
      }
      return Object.freeze(Object.fromEntries(fields.map(f=>[f.name,changed.has(f.name)?changed.get(f.name):a[f.name]])));
    }
    if(nativeChoiceCases(t)&&exact(p,["case"])){
      const choice=p.case,selected=nativeCaseType(t,choice?.tag);
      if(!exact(choice,["tag","patch"])||selected===undefined||a.tag!==choice.tag)invalid("choice tag");
      const value=apply(a.value,choice.patch,selected);
      return typed?variant(t,a.tag,value):Object.freeze({tag:a.tag,value});
    }
    invalid("constructor or type");
  }
  return apply(before,patch,type,true);
}

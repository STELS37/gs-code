// Read plane for native applications. No browser-owned state or durable
// cursor is required. Each response belongs to a single exact application
// revision. The full wire ABI remains available for non-demand clients.
import {nativePresentationDemandPlan,validNativeKey} from "./native-keyed-presentation.mjs";
import {nativeSequenceValues,isNativeSequence,nativeSequenceAt} from "./native-persistent-sequence.mjs";
import {createNativeResidentMembership} from "./native-chunk-membership.mjs";
import {encodeNativeValue,nativeSequenceElementType,nativeGenericSequenceType,nativeCollectionLength,nativeCollectionValues} from "./native-values.mjs";
const object=x=>x!==null&&typeof x==="object"&&!Array.isArray(x);
const natural=n=>Number.isSafeInteger(n)&&n>=0;
const exact=(value,required,optional=[])=>object(value)&&required.every(k=>Object.hasOwn(value,k))&&
  Object.keys(value).every(k=>required.includes(k)||optional.includes(k));
export function createNativeApplicationDemand(contract,read,invalid,{orderOf=()=>undefined,keyLocator=()=>undefined,indexedMembership=()=>undefined}={}){
  const plan=nativePresentationDemandPlan(contract);
  const types=new Map([...contract.fields.map(f=>["state."+f.name,f.type]),...contract.views.map(v=>["view."+v.name,v.type])]);
  const members=new Map(),current=new Map(),resident=createNativeResidentMembership();
  function membership(binding){
    const value=read(binding);
    if(!isNativeSequence(value))invalid("Expected collection sequence");
    const previous=current.get(binding);
    if(previous===value)return members.get(value);
    const old=previous===undefined?undefined:members.get(previous);
    let index=members.get(value);
    if(!index){
      const order=orderOf(value)??resident.order(value);
      // An established exclusive unordered index can update directly;
      // repeating a speculative uniqueness proof would reread unrelated leaves.
      const direct=old?.users===1&&old.chunkIndex&&order==="unordered"?undefined:keyLocator(value);
      if(direct||order==="ascending"||order==="descending"){
        // A verified distinct locator or strict ordering proves that the
        // exact first-occurrence projection has the original ordinal space.
        const locate=direct??(key=>{
          const target=BigInt(key);let lo=0,hi=value.length;
          while(lo<hi){
            const mid=Math.floor((lo+hi)/2),v=BigInt(nativeSequenceAt(value,mid));
            if(order==="ascending"?v<target:v>target)lo=mid+1;else hi=mid;
          }
          return lo<value.length&&BigInt(nativeSequenceAt(value,lo))===target?lo:undefined;
        });
        index={keys:{length:value.length,slice:(start,end)=>Array.from(nativeSequenceValues(value,start,end),String)},
          positions:{get:locate},users:0};
        members.set(value,index);
      }else{
        const prior=old?.users===1?old.chunkIndex:undefined,
          chunkIndex=indexedMembership(value,prior)??resident.indexed(value,prior);
        if(chunkIndex)index={keys:chunkIndex.keys,positions:chunkIndex.positions,chunkIndex,users:0};
        else{
          const keys=[],positions=new Map();
          for(const v of nativeSequenceValues(value)){
            const key=String(v);
            if(!positions.has(key)){positions.set(key,keys.length);keys.push(key);}
          }
          index={keys,positions,users:0};
        }
        members.set(value,index);
      }
    }
    if(old&&!--old.users)members.delete(previous);
    index.users++;current.set(binding,value);return index;
  }
  function validateWindows(windows){
    if(!Array.isArray(windows))invalid("Expected collection windows");
    const seen=new Set();
    for(const w of windows){
      if(!exact(w,["id","start","count"],["anchor","track"])||!plan.remote.has(w.id)||seen.has(w.id)||
        !natural(w.start)||!natural(w.count)||!w.count||
        w.anchor!==undefined&&(!exact(w.anchor,["key","offset"])||!validNativeKey(w.anchor.key)||
          !natural(w.anchor.offset)||w.anchor.offset>=w.count)||
        w.track!==undefined&&(!Array.isArray(w.track)||w.track.some(k=>!validNativeKey(k))))
        invalid("Invalid collection window");
      seen.add(w.id);
    }
  }
  function defaultWindow(spec){
    return {id:spec.id,start:0,count:Math.max(1,Math.ceil(spec.viewport/(spec.estimate+spec.gap))*4+4)};
  }
  function window(w){
    const {keys,positions}=membership(plan.remote.get(w.id).binding),length=keys.length;
    const anchor=w.anchor===undefined?undefined:positions.get(w.anchor.key);
    const start=Math.min(Math.max(0,anchor===undefined?w.start:anchor-w.anchor.offset),Math.max(0,length-1));
    return {id:w.id,length,start,keys:keys.slice(start,start+Math.min(w.count,length-start)),
      locations:[...new Set([...(w.track??[]),...(w.anchor?[w.anchor.key]:[])])].map(key=>[key,positions.get(key)??null])};
  }
  function range(r){
    const value=read(r.binding);
    if(!isNativeSequence(value)&&!nativeGenericSequenceType(value))invalid("Expected sequence value");
    const length=nativeCollectionLength(value);
    if(r.start>length||r.count>length-r.start)invalid("Sequence range exceeds value");
    // Legacy resident state already contains wire arrays; the durable
    // tree and projection readers return admitted typed collections.
    const encode=nativeSequenceElementType(types.get(r.binding))!=="int"&&!nativeGenericSequenceType(value)?v=>v:encodeNativeValue;
    return {binding:r.binding,length,start:r.start,values:Array.from(nativeCollectionValues(value,r.start,r.start+r.count),encode)};
  }
  function validateRanges(ranges){
    if(!Array.isArray(ranges))invalid("Expected sequence ranges");
    for(const r of ranges)if(!exact(r,["binding","start","count"])||!nativeSequenceElementType(types.get(r.binding))||
      !natural(r.start)||!natural(r.count))invalid("Invalid sequence range");
  }
  function wire(binding){
    const value=read(binding);
    return encodeNativeValue(value);
  }
  function snapshot(identity,{presentation=false,windows=[],ranges=[]}={}){
    const requested=new Map(windows.map(w=>[w.id,w]));
    if(presentation)for(const spec of plan.remote.values())if(!requested.has(spec.id))requested.set(spec.id,defaultWindow(spec));
    return {schema:"gs-code/native-application-demand-v1",...identity,
      ...(presentation?{state:Object.fromEntries([...plan.fields.state.keys()].map(k=>[k,wire("state."+k)])),
        views:Object.fromEntries([...plan.fields.view.keys()].map(k=>[k,wire("view."+k)]))}:{}),
      windows:[...requested.values()].map(window),ranges:ranges.map(range)};
  }
  // A presentation receipt can omit unconsumed arrays, but must still
  // describe the operation outcome and the actual changed field names.
  function receipt(result,{typed=false}={}){
    const wire=value=>typed?encodeNativeValue(value):value;
    const selected=(state,scope)=>state?Object.fromEntries(Object.entries(state).filter(([name])=>plan.fields[scope].has(name)).map(([name,value])=>[name,wire(value)])):state;
    const changes=result.changed?.map(c=>plan.fields.state.has(c.field)?{field:c.field,before:wire(c.before),after:wire(c.after)}:{
      field:c.field,...(isNativeSequence(c.before)||nativeGenericSequenceType(c.before)?{beforeLength:nativeCollectionLength(c.before),afterLength:nativeCollectionLength(c.after)}:{omitted:true})});
    const {state,before,after,proposed,changed,viewChanges,failedTransition,...rest}=result;
    return {...rest,
      ...(state?{state:selected(state,"state")}:{}),...(before?{before:selected(before,"state")}:{}),
      ...(after?{after:selected(after,"state")}:{}),...(proposed?{proposed:selected(proposed,"state")}:{}),
      ...(changes?{changed:changes}:{}),...(viewChanges?{viewChanges:selected(viewChanges,"view")}:{}),
      ...(failedTransition?{failedTransition:receipt(failedTransition,{typed})}:{})};
  }
  return {validateWindows,validateRanges,snapshot,receipt,viewNames:new Set(plan.fields.view.keys()),available:plan.remote.size>0};
}

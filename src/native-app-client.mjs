import {nativeRepeatNodes,nativeCollectionKeys,nativeOccurrenceId,nativeItemValue,nativePresentationDemandPlan} from "./native-keyed-presentation.mjs";
import {createNativeApplicationDemand} from "./native-application-demand.mjs";
import {admitNativeWireValue,applyNativeValueDelta,nativeRecursiveDeltaType} from "./native-sequence-delta.mjs";
import {nativeSequenceElementType,nativeRecordFields,nativeChoiceCases,nativeCaseType,nativeCollectionLength,nativeCollectionAt,nativeCollectionValues,encodeNativeValue} from "./native-values.mjs";
import {isNativeSequence, isNativePersistentSequence, knownNativeSequence, nativeSequenceCommonEdge} from "./native-persistent-sequence.mjs";
// The application replica is portable JavaScript, with no DOM, network or Node
// dependency. Desktop, mobile and browser renderers consume the same updates.
const object=x=>x!==null&&typeof x==="object"&&!Array.isArray(x);
const own=(x,k)=>Object.hasOwn(x,k);
const fail=m=>{throw new Error("GS application replica: "+m);};
const fingerprint=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x);
export function createNativeAppReplica(contract,initial,{demand=()=>[],presentationDemand=false,windowedCollections=false}={}){
  const presentation=nativePresentationDemandPlan(contract),plan=presentationDemand?presentation:undefined;
  const definitions=plan?.fields??{state:new Map(contract.fields.map(f=>[f.name,f.type])),view:new Map(contract.views.map(v=>[v.name,v.type]))};
  const index=new Map(contract.presentation.bindings.map(b=>[b.binding,b.targets.filter(t=>!(t.slot==="items"&&plan?.remote.has(t.id)))]));
  const repeats=nativeRepeatNodes(contract.presentation);
  let head;
  const residentWindows=windowedCollections&&!presentationDemand?createNativeApplicationDemand(contract,binding=>{
    const [scope,key]=binding.split(".");return head[scope]?.get(key);
  },fail):undefined;
  const wireCache=new WeakMap(),work={materializedCollections:0,materializedCells:0,patchedSequenceCells:0,allocatedLeafCells:0,flatCopiedCells:0};
  // Materialize only an actually requested wire value. Cached immutable
  // descendants preserve the public ABI and identity of unchanged records.
  function wire(type,value){
    if(value===undefined)return;
    if(type==="int")return value.toString();
    if(value===null||typeof value!=="object")return value;
    const cached=wireCache.get(value);if(cached!==undefined)return cached;
    const element=nativeSequenceElementType(type),fields=nativeRecordFields(type);
    let result;
    if(element){
      work.materializedCollections++;work.materializedCells+=nativeCollectionLength(value);
      result=element==="int"?Object.freeze(encodeNativeValue(value)):Object.freeze(Array.from(nativeCollectionValues(value),v=>wire(element,v)));
    }else if(fields)result=Object.freeze(Object.fromEntries(fields.map(f=>[f.name,wire(f.type,value[f.name])])));
    else if(nativeChoiceCases(type))result=Object.freeze({tag:value.tag,value:wire(nativeCaseType(type,value.tag),value.value)});
    else fail("invalid retained type");
    wireCache.set(value,result);return result;
  }
  function read(binding,path=[]){
    const item=nativeItemValue(binding);if(item!==undefined)return path.length?undefined:item;
    const dot=binding.indexOf("."),scope=binding.slice(0,dot),key=binding.slice(dot+1);
    let value=head[scope]?.get(key),type=definitions[scope]?.get(key);
    if(!Array.isArray(path))fail("invalid value path");
    for(const part of path){
      if(value===undefined)return;
      const element=nativeSequenceElementType(type),fields=nativeRecordFields(type);
      if(element&&Number.isSafeInteger(part)&&part>=0&&part<nativeCollectionLength(value)){
        value=nativeCollectionAt(value,part);type=element;
      }else if(fields&&typeof part==="string"&&fields.some(f=>f.name===part)){
        value=value[part];type=fields.find(f=>f.name===part).type;
      }else if(nativeChoiceCases(type)&&part==="value"){
        type=nativeCaseType(type,value.tag);value=value.value;
      }else if(nativeChoiceCases(type)&&part==="tag"){
        type="text";value=value.tag;
      }else return;
    }
    return wire(type,value);
  }
  function values(scope,input,full){
    if(!object(input))fail("invalid "+scope+" values");
    const expected=definitions[scope],keys=Object.keys(input);
    if(full&&(keys.length!==expected.size||[...expected.keys()].some(key=>!own(input,key))))fail("incomplete "+scope+" values");
    const admitted=new Map();
    for(const key of keys){
      if(!expected.has(key))fail("invalid "+scope+" value "+key);
      admitted.set(key,admitNativeWireValue(expected.get(key),input[key],()=>fail("invalid "+scope+" value "+key)));
    }
    return admitted;
  }
  function identity(value){
    if(!object(value)||value.contractHash!==contract.contractHash||value.modelHash!==contract.modelHash||
      !Number.isSafeInteger(value.revision)||value.revision<0||!fingerprint(value.stateHash))fail("snapshot identity mismatch");
  }
  function changes(patch){
    const updates=[];
    const retained=new Map();
    function keys(id){
      if(!retained.has(id)){
        const spec=repeats.get(id),[scope,key]=spec.binding.split(".");
        const old=head?.[scope].get(key)??[],next=patch[scope].get(key);
        if(plan?.remote.has(id)||residentWindows&&presentation.remote.has(id))retained.set(id,demand(id));
        else if(spec.viewport){
          const mounted=demand(id);
          // A global slot update with unchanged membership is bounded by
          // mounted demand, not by the length of the domain sequence.
          if(next===undefined||nativeEqual(old,next))retained.set(id,mounted);
          else{
            const membership=new Set(wire("ints",next));
            retained.set(id,mounted.filter(k=>membership.has(k)));
          }
        }else{
          const membership=new Set(nativeCollectionKeys(wire("ints",next??old)));
          retained.set(id,nativeCollectionKeys(wire("ints",old)).filter(k=>membership.has(k)));
        }
      }
      return retained.get(id);
    }
    for(const scope of ["state","view"]){
      const old=head?.[scope];
      for(const [key,value] of patch[scope]){
        if(old&&nativeEqual(old.get(key),value))continue;
        for(const {repeat,...target} of index.get(scope+"."+key)??[]){
          if(target.slot==="items"&&residentWindows&&presentation.remote.has(target.id))
            updates.push({...target,windowed:true});
          else if(repeat)for(const occurrence of keys(repeat))updates.push({...target,id:nativeOccurrenceId(target.id,occurrence),value:wire(definitions[scope].get(key),value)});
          else updates.push({...target,value:wire(definitions[scope].get(key),value)});
        }
      }
    }
    return updates;
  }
  function replace(snapshot){
    identity(snapshot);
    const state=values("state",snapshot.state,true),view=values("view",snapshot.views??{},true);
    const updates=changes({state,view});
    head={revision:snapshot.revision,stateHash:snapshot.stateHash,state,view};return updates;
  }
  replace(initial);
  return Object.freeze({
    revision:()=>head.revision,
    identity:()=>({contractHash:contract.contractHash,expectedRevision:head.revision,expectedStateHash:head.stateHash}),
    value:read,
    storageMetrics:()=>({...work}),
    collectionWindow(request){
      if(!residentWindows)fail("resident collection windows not enabled");
      residentWindows.validateWindows([request]);
      return residentWindows.snapshot({contractHash:contract.contractHash,modelHash:contract.modelHash,
        revision:head.revision,stateHash:head.stateHash},{windows:[request]}).windows[0];
    },
    replace,
    previewPatch(state,view={}){
      return changes({state:values("state",state,false),view:values("view",view,false)});
    },
    applyDelta(body){
      identity(body);
      if(body.status!=="applied"||body.baseRevision!==head.revision||body.baseStateHash!==head.stateHash||
        body.revision!==head.revision+1||!object(body.delta))fail("delta base mismatch");
      // Validate the entire patch before publishing any part of it.
      const state=values("state",body.delta.state,false),view=values("view",body.delta.views,false);
      if(own(body.delta,"sequences")){
        const sequences=body.delta.sequences;
        if(!contract.transaction.sequenceDelta||!object(sequences)||Object.keys(sequences).length!==2||
          !object(sequences.state)||!object(sequences.views))fail("invalid sequence delta envelope");
        for(const [scope,full,edits] of [["state",state,sequences.state],["view",view,sequences.views]]){
          for(const [key,edit] of Object.entries(edits)){
            const type=definitions[scope].get(key);
            if(full.has(key)||!nativeSequenceElementType(type))fail("invalid sequence delta target "+key);
            full.set(key,applyNativeValueDelta(head[scope].get(key),{splice:edit},type,{typed:true,metrics:work}));
          }
        }
      }
      if(own(body.delta,"values")){
        const edits=body.delta.values;
        if(!contract.transaction.valueDelta||!object(edits)||Object.keys(edits).length!==2||
          !object(edits.state)||!object(edits.views))fail("invalid recursive delta envelope");
        for(const [scope,full,changes] of [["state",state,edits.state],["view",view,edits.views]]){
          for(const [key,patch] of Object.entries(changes)){
            const type=definitions[scope].get(key);
            if(full.has(key)||!nativeRecursiveDeltaType(type))fail("invalid recursive delta target "+key);
            full.set(key,applyNativeValueDelta(head[scope].get(key),patch,type,{typed:true,metrics:work}));
          }
        }
      }
      const updates=changes({state,view});
      // Commit only changed entries after validating both patches; a sparse
      // update does not copy the entire client state or presentation tree.
      for(const [key,value] of state)head.state.set(key,value);
      for(const [key,value] of view)head.view.set(key,value);
      head.revision=body.revision;head.stateHash=body.stateHash;
      return updates;
    },
    request(operation,args,mode){
      return {contractHash:contract.contractHash,expectedRevision:head.revision,expectedStateHash:head.stateHash,
        operation,arguments:args,...(mode==="apply"?{response:contract.transaction.valueDelta?"value-delta":contract.transaction.sequenceDelta?"sequence-delta":"delta"}:{})};
    }
  });
}

// --- merged from src/native-value-equality.mjs (R10) ---
// Exact value equality shared by typed native values and their wire encoding.
export const nativeFlatEqual=function nativeEqual(a,b){
  if(a===b)return true;
  if(Array.isArray(a)||Array.isArray(b))
    return Array.isArray(a)&&Array.isArray(b)&&a.length===b.length&&a.every((v,i)=>v===b[i]);
  if(!a||!b||typeof a!=="object"||typeof b!=="object")return false;
  const keys=Object.keys(a);
  return keys.length===Object.keys(b).length&&keys.every(k=>Object.hasOwn(b,k)&&nativeEqual(a[k],b[k]));
};
// Structural sequence modules select this recursive equality ABI; integer
// and existing flat record modules keep their smaller generated kernel.
export const nativeStructuralFlatEqual=function nativeEqual(a,b){
  if(a===b)return true;
  const choice=Symbol.for("gs-code/native-choice-type"),ca=a?.[choice],cb=b?.[choice];
  if(ca||cb)return ca===cb&&a.tag===b.tag&&nativeEqual(a.value,b.value);
  const brand=Symbol.for("gs-code/native-sequence-type"),ta=a?.[brand],tb=b?.[brand];
  if(ta||tb)return ta===tb&&nativeEqual(a.values,b.values);
  if(Array.isArray(a)||Array.isArray(b))
    return Array.isArray(a)&&Array.isArray(b)&&a.length===b.length&&a.every((v,i)=>v===b[i]||nativeEqual(v,b[i]));
  if(!a||!b||typeof a!=="object"||typeof b!=="object")return false;
  const keys=Object.keys(a);
  return keys.length===Object.keys(b).length&&keys.every(k=>Object.hasOwn(b,k)&&nativeEqual(a[k],b[k]));
};
export function nativeEqual(a,b){
  if(a===b)return true;
  const choice=Symbol.for("gs-code/native-choice-type"),ca=a?.[choice],cb=b?.[choice];
  if(ca||cb)return ca===cb&&a.tag===b.tag&&nativeEqual(a.value,b.value);
  const brand=Symbol.for("gs-code/native-sequence-type"),ta=a?.[brand],tb=b?.[brand];
  if(ta||tb)return ta===tb&&a.values.length===b.values.length&&nativeSequenceCommonEdge(a.values,b.values,false,a.values.length,nativeEqual)===a.values.length;
  const seqA=isNativeSequence(a),seqB=isNativeSequence(b);
  if(!seqA&&!seqB){
    if(!a||!b||typeof a!=="object"||typeof b!=="object")return false;
    const keys=Object.keys(a);
    return keys.length===Object.keys(b).length&&keys.every(k=>Object.hasOwn(b,k)&&nativeEqual(a[k],b[k]));
  }
  if(!seqA||!seqB||a.length!==b.length)return false;
  const x=knownNativeSequence(a),y=knownNativeSequence(b);
  if(x&&y)return nativeSequenceCommonEdge(x,y)===a.length;
  if(isNativePersistentSequence(a)||isNativePersistentSequence(b))
    return nativeSequenceCommonEdge(a,b)===a.length;
  return a.every((v,i)=>v===b[i]||nativeEqual(v,b[i]));
}

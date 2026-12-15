// Application state adapter for the canonical durable tree. The public
// application owns validation, authority, contracts and HTTP transport.
// This adapter keeps typed immutable roots through the existing demand
// planner and performs wire encoding only for the requested response.
import {createNativeProjectionReader} from "./native-projection.mjs";
import {createNativeApplicationDemand} from "./native-application-demand.mjs";
import {encodeNativeTreeReceipt} from "./native-state-tree.mjs";
import {NativeStateConflictError} from "./native-state.mjs";
import {encodeNativeValue,nativeEqual,nativeSequenceElementType} from "./native-values.mjs";
import {planNativeSequenceDelta,planNativeValueDelta,nativeRecursiveDeltaType} from "./native-sequence-delta.mjs";

const wire=values=>Object.fromEntries(Object.entries(values).map(([k,v])=>[k,encodeNativeValue(v)]));
export function createNativeTreeApplicationState({store,contract,graph,invalid}){
  let head,projection;
  const reader=state=>createNativeProjectionReader(graph,name=>state[name]);
  function sync(snapshot=store.typedSnapshot()){
    if(!head||snapshot.stateHash!==head.stateHash){
      const next=reader(snapshot.state);projection?.close();projection=next;
    }
    head={revision:snapshot.revision,stateHash:snapshot.stateHash,state:snapshot.state};
  }
  sync();
  const planner=createNativeApplicationDemand(contract,binding=>projection.typedValue(binding),invalid,
    {orderOf:store.orderOf,keyLocator:store.keyLocator,indexedMembership:store.indexedMembership});
  const identity=()=>({contractHash:contract.contractHash,modelHash:contract.modelHash,
    revision:head.revision,stateHash:head.stateHash,stateIdentity:contract.transaction.stateIdentity});
  function metrics(before,after){
    return {mode:"demand",evaluated:after.evaluatedViews-before.evaluatedViews,
      retained:before.evaluatedViews,deferred:contract.views.length-after.evaluatedViews};
  }
  function compareViews(before,after,{compact=false,recursive=false,names}={}){
    const values={},sequences={},patches={};
    for(const v of contract.views){
      if(names&&!names.has(v.name))continue;
      const binding="view."+v.name,a=before.typedValue(binding),b=after.typedValue(binding);
      if(nativeEqual(a,b))continue;
      const nested=recursive&&nativeRecursiveDeltaType(v.type),patch=nested?planNativeValueDelta(a,b,{type:v.type,typed:true}):null;
      const sequence=!nested&&compact&&nativeSequenceElementType(v.type)?planNativeSequenceDelta(a,b,{type:v.type}):null;
      if(patch)Object.defineProperty(patches,v.name,{value:patch,enumerable:true});
      else if(sequence)Object.defineProperty(sequences,v.name,{value:sequence,enumerable:true});
      else Object.defineProperty(values,v.name,{value:b,enumerable:true});
    }
    return {values,sequences,patches};
  }
  function allViews(p){
    return Object.fromEntries(contract.views.map(v=>[v.name,encodeNativeValue(p.typedValue("view."+v.name))]));
  }
  return Object.freeze({
    planner,
    query(request,pinned){
      sync();
      if(pinned&&(request.expectedRevision!==head.revision||request.expectedStateHash!==head.stateHash))
        throw new NativeStateConflictError("Stale native application demand");
      return planner.snapshot(identity(),request);
    },
    snapshot(){
      sync();return {...identity(),state:wire(head.state),...(contract.views.length?{views:allViews(projection)}:{})};
    },
    invoke(mode,request,response,windows=[]){
      const result=store[mode](request,{typed:true});
      if(mode==="preview"){
        if(result.status!=="ok")return response==="presentation"?planner.receipt(result,{typed:true}):encodeNativeTreeReceipt(result);
        const old=reader(result.before),next=reader(result.after);
        try{
          const change=compareViews(old,next,{names:response==="presentation"?planner.viewNames:undefined});
          const receipt={...result,viewChanges:change.values,
            projection:metrics({evaluatedViews:0},next.metrics())};
          if(response==="presentation")return planner.receipt(receipt,{typed:true});
          return {...encodeNativeTreeReceipt(result),viewChanges:wire(change.values),projection:receipt.projection};
        }finally{old.close();next.close();}
      }
      if(result.status!=="applied")return response==="presentation"?planner.receipt(result,{typed:true}):encodeNativeTreeReceipt(result);
      const baseState={...result.state,...Object.fromEntries(result.changed.map(c=>[c.field,c.before]))};
      sync(result);
      const extra={writtenFields:result.writtenFields,...(result.stepsApplied!==undefined?
        {stepsApplied:result.stepsApplied,execution:result.execution}:{})};
      const before=projection.metrics();
      if(response==="presentation"){
        const snapshot=planner.snapshot(identity(),{presentation:true,windows});
        return {status:"applied",...identity(),baseRevision:request.expectedRevision,baseStateHash:result.baseStateHash,
          ...extra,projection:metrics(before,projection.metrics()),snapshot};
      }
      const old=reader(baseState);
      try{
        const recursive=response==="value-delta",compact=response==="sequence-delta"||recursive,changes=compareViews(old,projection,{compact,recursive});
        const viewChanges=wire(changes.values);
        if(response==="full"){
          const views=allViews(projection);
          return {...encodeNativeTreeReceipt(result),...(contract.views.length?
            {views,viewChanges,projection:metrics(before,projection.metrics())}:{})};
        }
        const state={},sequences={state:{},views:changes.sequences},values={state:{},views:changes.patches};
        for(const c of result.changed){
          const type=contract.fields.find(f=>f.name===c.field).type;
          const nested=recursive&&nativeRecursiveDeltaType(type),patch=nested?planNativeValueDelta(c.before,c.after,{type,typed:true}):null;
          const sequence=!nested&&compact&&nativeSequenceElementType(type)?planNativeSequenceDelta(c.before,c.after,{type}):null;
          Object.defineProperty(patch?values.state:sequence?sequences.state:state,c.field,
            {value:patch??sequence??encodeNativeValue(c.after),enumerable:true});
        }
        return {status:"applied",...identity(),baseRevision:request.expectedRevision,baseStateHash:result.baseStateHash,
          delta:{state,views:viewChanges,...(Object.keys(sequences.state).length||Object.keys(sequences.views).length?{sequences}:{}),
            ...(Object.keys(values.state).length||Object.keys(values.views).length?{values}:{})},
          ...extra,projection:metrics(before,projection.metrics())};
      }finally{old.close();}
    },
    metrics:()=>({mode:"tree",...store.storageMetrics()}),
    close(){projection?.close();}
  });
}

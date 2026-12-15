// Application state adapter for the canonical durable tree. The public
// application owns validation, authority, contracts and HTTP transport.
// This adapter keeps typed immutable roots through the existing demand
// planner and performs wire encoding only for the requested response.
import {createNativeProjectionReader} from "./native-projection.mjs";
import {createNativeApplicationDemand} from "./native-application-demand.mjs";
import {encodeNativeTreeReceipt} from "./native-state-tree.mjs";
import {NativeStateConflictError} from "./native-state.mjs";
import {encodeNativeValue,nativeEqual,nativeSequenceElementType} from "./native-values.mjs";
import {planNativeSequenceDelta} from "./native-sequence-delta.mjs";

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
    {orderOf:store.orderOf,keyLocator:store.keyLocator});
  const identity=()=>({contractHash:contract.contractHash,modelHash:contract.modelHash,
    revision:head.revision,stateHash:head.stateHash,stateIdentity:contract.transaction.stateIdentity});
  function metrics(before,after){
    return {mode:"demand",evaluated:after.evaluatedViews-before.evaluatedViews,
      retained:before.evaluatedViews,deferred:contract.views.length-after.evaluatedViews};
  }
  function compareViews(before,after,{compact=false,names}={}){
    const values={},sequences={};
    for(const v of contract.views){
      if(names&&!names.has(v.name))continue;
      const binding="view."+v.name,a=before.typedValue(binding),b=after.typedValue(binding);
      if(nativeEqual(a,b))continue;
      const sequence=compact&&nativeSequenceElementType(v.type)?planNativeSequenceDelta(a,b,{type:v.type}):null;
      if(sequence)Object.defineProperty(sequences,v.name,{value:sequence,enumerable:true});
      else Object.defineProperty(values,v.name,{value:b,enumerable:true});
    }
    return {values,sequences};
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
        const compact=response==="sequence-delta",changes=compareViews(old,projection,{compact});
        const viewChanges=wire(changes.values);
        if(response==="full"){
          const views=allViews(projection);
          return {...encodeNativeTreeReceipt(result),...(contract.views.length?
            {views,viewChanges,projection:metrics(before,projection.metrics())}:{})};
        }
        const state={},sequences={state:{},views:changes.sequences};
        for(const c of result.changed){
          const type=contract.fields.find(f=>f.name===c.field).type;
          const sequence=compact&&nativeSequenceElementType(type)?planNativeSequenceDelta(c.before,c.after,{type}):null;
          Object.defineProperty(sequence?sequences.state:state,c.field,
            {value:sequence??encodeNativeValue(c.after),enumerable:true});
        }
        return {status:"applied",...identity(),baseRevision:request.expectedRevision,baseStateHash:result.baseStateHash,
          delta:{state,views:viewChanges,...(Object.keys(sequences.state).length||Object.keys(sequences.views).length?{sequences}:{})},
          ...extra,projection:metrics(before,projection.metrics())};
      }finally{old.close();}
    },
    metrics:()=>({mode:"tree",...store.storageMetrics()}),
    close(){projection?.close();}
  });
}

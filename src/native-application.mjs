// A single application boundary derived from the compiler-owned state model.
// Transport adapters do not define business rules or repeat argument typing.
import {compileVerifiedNativeState,describeNativeState,NativeStateConflictError} from "./native-state.mjs";
import {NativeArgumentError} from "./native-language.mjs";
import {openNativeStateStore} from "./native-state-store.mjs";
import {hashObject} from "./snapshot.mjs";
import {nativeEqual} from "./native-value-equality.mjs";
import {planNativeSequenceDelta,planNativeValueDelta,nativeRecursiveDeltaType} from "./native-sequence-delta.mjs";
import {nativePresentationDemandPlan} from "./native-keyed-presentation.mjs";
import {knownNativeSequence} from "./native-persistent-sequence.mjs";
import {createNativeApplicationDemand} from "./native-application-demand.mjs";
import {openNativeCheckpointQuery} from "./native-checkpoint-query.mjs";
import {createNativeTreeApplicationState} from "./native-tree-application.mjs";
import {nativeSequenceElementType} from "./native-values.mjs";
import {compileNativeApplicationModel,createNativeProjection} from "./native-projection.mjs";

const own=(v,k)=>Object.hasOwn(v,k);
const object=v=>v!==null&&typeof v==="object"&&!Array.isArray(v);
const hash=/^[a-f0-9]{64}$/;
function immutable(value){
  if(value&&typeof value==="object"&&!Object.isFrozen(value)){
    for(const item of Object.values(value))immutable(item);
    Object.freeze(value);
  }
  return value;
}
export class NativeApplicationRequestError extends Error {
  constructor(code,message){super(message);this.code=code;}
}
const invalid=message=>{throw new NativeApplicationRequestError("invalid-request",message);};
function exact(value,required,optional=[]){
  if(!object(value)||required.some(k=>!own(value,k))||
    Object.keys(value).some(k=>!required.includes(k)&&!optional.includes(k)))
    invalid("Invalid application request envelope");
}
export async function createNativeApplication({model,storePath,initialState,solver,proofCacheDir,proofSpace=proofCacheDir===undefined,resources,maxObservationBytes,startupCheckpoint,stateBackend,treeLayout}){
  const compiled=compileNativeApplicationModel(model);
  const execution=await compileVerifiedNativeState(compiled.state,{solver,proofCacheDir,proofSpace});
  const descriptor=describeNativeState(execution);
  const hasSequences=[...descriptor.fields,...compiled.graph.views].some(p=>nativeSequenceElementType(p.type));
  const hasSequenceRanges=hasSequences;
  const hasValueDeltas=[...descriptor.fields,...compiled.graph.views].some(p=>nativeRecursiveDeltaType(p.type));
  const hasWindows=nativePresentationDemandPlan({presentation:compiled.presentation,fields:descriptor.fields,views:compiled.graph.views}).remote.size>0;
  const store=openNativeStateStore(storePath,execution,{backend:stateBackend,treeLayout});
  let stateIdentity;
  try{if(stateBackend==="tree")stateIdentity=store.stateIdentity();}
  catch(error){store.close();throw error;}
  const semanticContract={
    schema:"gs-code/native-application-v1",modelHash:descriptor.modelHash,
    fields:descriptor.fields,views:compiled.graph.views,operations:descriptor.operations,invariantCount:descriptor.invariantCount,
    presentation:compiled.presentation,
    encoding:{int:"decimal-string",bool:"boolean",
      ...([...descriptor.fields,...compiled.graph.views,...descriptor.operations.flatMap(o=>o.parameters)].some(p=>p.type==="ints")?{ints:"decimal-string-array"}:{}),
      ...([...descriptor.fields,...compiled.graph.views,...descriptor.operations.flatMap(o=>o.parameters)].some(p=>p.type==="text")?{text:"string"}:{})},
    transaction:{ordered:true,atomic:true,revision:"optimistic",preview:true,delta:true,...(hasSequences?{sequenceDelta:true}:{}),...(hasValueDeltas?{valueDelta:true}:{}),...(hasSequenceRanges?{sequenceRanges:true}:{}),...(hasWindows?{presentationDemand:true}:{}),...(stateIdentity?{stateIdentity}:{})}
  };
  const contract=immutable({...semanticContract,contractHash:hashObject(semanticContract),
    optimization:descriptor.optimization});
  const operations=new Set(contract.operations.map(o=>o.name));
  let head,projection,cold,tree;
  function remember(snapshot){
    head={modelHash:contract.modelHash,revision:snapshot.revision,stateHash:snapshot.stateHash,state:immutable(snapshot.state)};
  }
  function ensureResident(){
    if(head)return;
    if(cold){cold.close();cold=undefined;}
    const snapshot=store.residentSnapshot();
    const next=contract.views.length?createNativeProjection(compiled.graph,snapshot.state,{resources,maxObservationBytes}):undefined;
    remember(snapshot);projection=next;
  }
  try{
    if(stateBackend==="tree"){
      if(startupCheckpoint!==undefined)invalid("Tree state does not use a legacy checkpoint token");
      if(initialState!==undefined)store.initialize(initialState);
      tree=createNativeTreeApplicationState({store,contract,graph:compiled.graph,invalid});
    }else if(startupCheckpoint!==undefined){
      if(initialState!==undefined)invalid("An initial state and a startup checkpoint are distinct sources");
      cold=openNativeCheckpointQuery({model,directory:storePath,token:startupCheckpoint});
      if(!cold.current()){cold.close();cold=undefined;}
    }else if(initialState!==undefined)store.initialize(initialState);
    if(!cold&&!tree)ensureResident();
  }catch(error){tree?.close();cold?.close();store.close();throw error;}
  const demand=tree?.planner??createNativeApplicationDemand(contract,binding=>{
    if(binding.startsWith("state.")){
      const value=head.state[binding.slice(6)];return knownNativeSequence(value)??value;
    }
    return projection?.typedValue(binding);
  },invalid);
  const identity=()=>({contractHash:contract.contractHash,modelHash:contract.modelHash,revision:head.revision,stateHash:head.stateHash});
  function reconcile(snapshot){
    let evaluated=0;
    if(projection&&snapshot.stateHash!==head.stateHash){
      const patch=Object.fromEntries(Object.entries(snapshot.state).filter(([name,value])=>!nativeEqual(head.state[name],value)));
      evaluated=projection.apply(patch,{output:false}).evaluated;
    }
    remember(snapshot);return evaluated;
  }
  const statePatch=result=>Object.fromEntries(result.changed.map(item=>[item.field,item.after]));
  function advance(result,req,compactSequences,output=true,compactValues=false){
    const patch=statePatch(result);
    let catchUpEvaluated=0,resynchronized=false;
    if(projection&&(head.revision!==req.expectedRevision||head.stateHash!==req.expectedStateHash)){
      // Another connection may have committed since this application last read.
      // The store's atomic transition supplies the exact old values; reconstruct
      // that committed base without a second database read.
      const base={...result.state,...Object.fromEntries(result.changed.map(item=>[item.field,item.before]))};
      const stateHash=hashObject([contract.modelHash,base]);
      if(req.expectedStateHash!==undefined&&stateHash!==req.expectedStateHash)
        throw new Error("Native application base fingerprint mismatch");
      catchUpEvaluated=reconcile({revision:req.expectedRevision,stateHash,state:base});
      resynchronized=true;
    }
    const changes=projection?projection.apply(patch,{compactSequences,compactValues,output}):{views:{},evaluated:0,reused:0};
    const sequences={state:{},views:changes.sequences??{}},values={state:{},views:changes.values??{}};
    if(output&&(compactSequences||compactValues))for(const item of result.changed){
      const type=contract.fields.find(f=>f.name===item.field).type,recursive=compactValues&&nativeRecursiveDeltaType(type);
      const value=recursive?planNativeValueDelta(item.before,item.after,{type}):null;
      const sequence=!recursive&&compactSequences&&nativeSequenceElementType(type)?planNativeSequenceDelta(item.before,item.after,{type}):null;
      if(value||sequence){
        Object.defineProperty(value?values.state:sequences.state,item.field,{value:value??sequence,enumerable:true});
        delete patch[item.field];
      }
    }
    remember(result);
    return {delta:{state:patch,views:changes.views,
      ...(Object.keys(sequences.state).length||Object.keys(sequences.views).length?{sequences}:{}),
      ...(Object.keys(values.state).length||Object.keys(values.views).length?{values}:{})},
      projection:{evaluated:changes.evaluated,reused:changes.reused,resynchronized,catchUpEvaluated,
        ...(changes.observationReuses?{observationReuses:changes.observationReuses}:{})}};
  }
  function step(value){
    exact(value,["operation","arguments"]);
    if(typeof value.operation!=="string"||!operations.has(value.operation))invalid("Unknown application operation");
    if(!object(value.arguments))invalid("Expected operation arguments object");
    return {operation:value.operation,arguments:value.arguments};
  }
  function request(value){
    exact(value,["contractHash","expectedRevision"],["expectedStateHash","operation","arguments","steps","response","windows"]);
    if(value.contractHash!==contract.contractHash)
      throw new NativeApplicationRequestError("contract-changed","Application contract has changed");
    if(!Number.isSafeInteger(value.expectedRevision)||value.expectedRevision<0)
      invalid("Expected nonnegative integer revision");
    if(own(value,"expectedStateHash")&&(typeof value.expectedStateHash!=="string"||!hash.test(value.expectedStateHash)))
      invalid("Invalid state fingerprint");
    const revision={expectedRevision:value.expectedRevision,
      ...(own(value,"expectedStateHash")?{expectedStateHash:value.expectedStateHash}:{})};
    if(own(value,"steps")){
      if(own(value,"operation")||own(value,"arguments")||!Array.isArray(value.steps)||!value.steps.length)
        invalid("Supply one operation or a nonempty ordered transaction");
      return {...revision,steps:value.steps.map(step)};
    }
    return {...revision,...step({operation:value.operation,arguments:value.arguments})};
  }
  return Object.freeze({
    contract,
    proof:execution.proof,
    demand(value){
      exact(value,["contractHash"],["expectedRevision","expectedStateHash","presentation","windows","ranges"]);
      if(value.contractHash!==contract.contractHash)throw new NativeApplicationRequestError("contract-changed","Application contract has changed");
      const pinned=own(value,"expectedRevision")||own(value,"expectedStateHash");
      if(pinned&&(!Number.isSafeInteger(value.expectedRevision)||value.expectedRevision<0||typeof value.expectedStateHash!=="string"||!hash.test(value.expectedStateHash)))
        invalid("Demand requires an exact revision and state fingerprint");
      if(own(value,"presentation")&&typeof value.presentation!=="boolean")invalid("Invalid presentation demand");
      demand.validateWindows(own(value,'windows')?value.windows:[]);demand.validateRanges(own(value,'ranges')?value.ranges:[]);
      if(tree)return tree.query(value,pinned);
      if(cold?.current()){
        if(pinned&&(value.expectedRevision!==cold.identity.revision||value.expectedStateHash!==cold.identity.stateHash))
          throw new NativeStateConflictError("Stale native application demand");
        return cold.demand(contract,value,invalid);
      }
      ensureResident();reconcile(store.residentSnapshot());
      if(pinned&&(value.expectedRevision!==head.revision||value.expectedStateHash!==head.stateHash))
        throw new NativeStateConflictError("Stale native application demand");
      return demand.snapshot(identity(),value);
    },
    storageMetrics(){if(tree)return tree.metrics();return cold?{mode:"checkpoint",...cold.metrics()}:{mode:"resident"};},
    snapshot(){
      if(tree)return tree.snapshot();
      ensureResident();reconcile(store.residentSnapshot());
      return {...head,contractHash:contract.contractHash,...(projection?{views:projection.snapshot()}:{})};
    },
    invoke(mode,value){
      if(mode!=="preview"&&mode!=="apply")invalid("Unknown invocation mode");
      const req=request(value);
      const response=value.response??"full";
      if(!["full","delta","sequence-delta","value-delta","presentation"].includes(response)||own(value,"response")&&value.response!==response||
        response==="sequence-delta"&&!hasSequences||response==="value-delta"&&!hasValueDeltas||response==="presentation"&&!hasWindows||
        own(value,"windows")&&response!=="presentation"||
        response!=="full"&&(!req.expectedStateHash||response!=="presentation"&&mode!=="apply"))
        invalid("Delta responses require an exact base state fingerprint and a supported response mode");
      if(response==="presentation")demand.validateWindows(own(value,"windows")?value.windows:[]);
      if(tree)return tree.invoke(mode,req,response,value.windows??[]);
      ensureResident();
      const result=store[mode](req,{resident:true});
      if(mode==="preview"&&result.status==="ok"&&projection){
        reconcile({revision:result.revision,stateHash:hashObject([contract.modelHash,result.before]),state:result.before});
        const change=projection.preview(statePatch(result),response==='presentation'?{viewNames:demand.viewNames}:undefined);
        const receipt={...result,viewChanges:change.views,projection:{evaluated:change.evaluated,reused:change.reused,
          ...(change.observationReuses?{observationReuses:change.observationReuses}:{})}};
        return response==="presentation"?demand.receipt(receipt):receipt;
      }
      if(mode!=="apply"||result.status!=="applied")return response==="presentation"?demand.receipt(result):result;
      const update=advance(result,req,response==="sequence-delta"||response==="value-delta",response!=="presentation",response==="value-delta");
      if(response==="presentation")return {status:"applied",...identity(),
        baseRevision:req.expectedRevision,baseStateHash:req.expectedStateHash,writtenFields:result.writtenFields,
        projection:update.projection,snapshot:demand.snapshot(identity(),{presentation:true,windows:value.windows??[]}),
        ...(result.stepsApplied!==undefined?{stepsApplied:result.stepsApplied,execution:result.execution}:{})};
      if(response!=="full"){
        return {status:"applied",contractHash:contract.contractHash,modelHash:contract.modelHash,
          baseRevision:req.expectedRevision,baseStateHash:req.expectedStateHash,revision:result.revision,stateHash:result.stateHash,
          ...update,writtenFields:result.writtenFields,
          ...(result.stepsApplied!==undefined?{stepsApplied:result.stepsApplied,execution:result.execution}:{})};
      }
      return {...result,...(projection?{views:projection.snapshot(),viewChanges:update.delta.views,projection:update.projection}:{})};
    },
    close(){try{tree?.close();cold?.close();projection?.close();}finally{store.close();}}
  });
}
export function classifyNativeApplicationError(error){
  if(error instanceof NativeApplicationRequestError)return {status:error.code==="contract-changed"?409:400,code:error.code,message:error.message};
  if(error instanceof NativeStateConflictError)return {status:409,code:"stale-state",message:error.message};
  if(error instanceof NativeArgumentError)return {status:400,code:"invalid-arguments",message:error.message};
  return {status:500,code:"internal-error",message:"Application execution failed"};
}

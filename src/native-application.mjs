import path from "node:path";
import { compileVerifiedNativeState, describeNativeState, compileNativeStateAuthority, projectNativeStateReceipt, nativeStateInitial, NativeStateConflictError, NativeEffectAuthorityError, openNativeStateStore, openNativeStateCheckpoint, prepareNativeStateStoreEvolution, validateNativeStateEvolutionOrigin } from "./native-state.mjs";
import { NativeArgumentError, nativeArguments } from "./native-language.mjs";
import { hashObject } from "./snapshot.mjs";
import { nativeEqual, nativePresentationDemandPlan, validNativeKey } from "./native-http.mjs";
import { planNativeSequenceDelta, planNativeValueDelta, nativeRecursiveDeltaType, createNativeResidentMembership } from "./native-sequence-demand.mjs";
import { knownNativeSequence, isNativeSequence, nativeSequenceValues, nativeSequenceAt } from "./native-persistent-sequence.mjs";
import { nativeSequenceElementType, encodeNativeValue, nativeGenericSequenceType, nativeCollectionLength, nativeCollectionValues } from "./native-values.mjs";
import { compileNativeApplicationModel, createNativeProjection, createNativeProjectionReader } from "./native-projection.mjs";
import { encodeNativeTreeReceipt, acquireNativeStateIntent } from "./native-state-tree.mjs";
import { readdirSync, statSync, existsSync, rmSync, realpathSync, readFileSync } from "node:fs";
import { openNativeJournal, ensureDirectory, publishFile, syncDirectory } from "./native-journal.mjs";
import { spawn } from "node:child_process";
import { createInterface } from "node:readline";
import { fileURLToPath } from "node:url";
import { createNativeLocalAppSession } from "./native-app-ui.mjs";
import { createNativeRasterBridge } from "./native-raster.mjs";

// A single application boundary derived from the compiler-owned state model.
// Transport adapters do not define business rules or repeat argument typing.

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
// Preparation may perform expensive proof work while another application
// remains live. Opening a prepared model is synchronous and carries only
// the actual compiler-owned verification capability.
export async function prepareNativeApplication({model,solver,proofCacheDir,proofSpace=proofCacheDir===undefined}){
  const compiled=compileNativeApplicationModel(model);
  const execution=await compileVerifiedNativeState(compiled.state,{solver,proofCacheDir,proofSpace});
  return Object.freeze({state:compiled.state,open:options=>openPreparedNativeApplication(model,compiled,execution,options)});
}
export async function createNativeApplication(options){
  const prepared=await prepareNativeApplication(options);
  return prepared.open(options);
}
function openPreparedNativeApplication(model,compiled,execution,{storePath,initialState,resources,maxObservationBytes,startupCheckpoint,stateBackend,treeLayout}){
  const descriptor=describeNativeState(execution);
  const hasSequences=[...descriptor.fields,...compiled.graph.views].some(p=>nativeSequenceElementType(p.type));
  const hasSequenceRanges=hasSequences;
  const hasValueDeltas=[...descriptor.fields,...compiled.graph.views].some(p=>nativeRecursiveDeltaType(p.type));
  const presentationPlan=nativePresentationDemandPlan({presentation:compiled.presentation,fields:descriptor.fields,views:compiled.graph.views});
  const hasWindows=presentationPlan.remote.size>0;
  const store=openNativeStateStore(storePath,execution,{backend:stateBackend,treeLayout});
  let stateIdentity;
  try{
    if(startupCheckpoint!==undefined){
      if(stateBackend==="tree")invalid("Tree state does not use a legacy checkpoint token");
      if(initialState!==undefined)invalid("An initial state and a startup checkpoint are distinct sources");
    }else{
      const seed=nativeStateInitial(compiled.state,initialState);
      if(initialState!==undefined)store.initialize(seed);
      else if(seed!==undefined)store.ensureInitialized(seed);
    }
    if(stateBackend==="tree")stateIdentity=store.stateIdentity();
  }catch(error){store.close();throw error;}
  const semanticContract={
    schema:"gs-code/native-application-v1",modelHash:descriptor.modelHash,
    fields:descriptor.fields,views:compiled.graph.views,operations:descriptor.operations,invariantCount:descriptor.invariantCount,
    presentation:compiled.presentation,
    ...(compiled.composition?{composition:compiled.composition}:{}),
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
      tree=createNativeTreeApplicationState({store,contract,graph:compiled.graph,invalid});
    }else if(startupCheckpoint!==undefined){
      cold=openNativeCheckpointQuery({model,directory:storePath,token:startupCheckpoint});
      if(!cold.current()){cold.close();cold=undefined;}
    }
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
  function bindAuthority(grant){
    const authority=compileNativeStateAuthority(execution,grant);
    const fullRead=authority.descriptor.fullRead,readableViews=new Set();
    const readable=binding=>binding.startsWith("state.")?authority.canRead(binding.slice(6)):readableViews.has(binding.slice(5));
    // The projection compiler supplies topological order and all direct dependencies.
    // A view is observable only when its entire transitive input is observable.
    for(const view of compiled.graph.views)if(view.dependencies.every(readable))readableViews.add(view.name);
    const access=Object.freeze({...authority.descriptor,views:Object.freeze([...readableViews])});
    const select=(value,allowed)=>Object.fromEntries(Object.entries(value).filter(([name])=>allowed(name)));
    const fields=value=>select(value,authority.canRead),views=value=>select(value,name=>readableViews.has(name));
    const receipt=result=>projectNativeStateReceipt(authority,result,{canReadView:name=>readableViews.has(name)});
    const deny=()=>{throw new NativeEffectAuthorityError();};
    return Object.freeze({
      contract,access,proof:fullRead?execution.proof:undefined,
      snapshot(){
        const result=app.snapshot();
        return fullRead?result:{contractHash:contract.contractHash,modelHash:contract.modelHash,revision:result.revision,
          state:fields(result.state),views:views(result.views??{})};
      },
      demand(input){
        const value=structuredClone(input);
        if(fullRead)return app.demand(value);
        exact(value,["contractHash"],["expectedRevision","presentation","windows","ranges"]);
        if(own(value,"expectedRevision")&&(!Number.isSafeInteger(value.expectedRevision)||value.expectedRevision<0))
          invalid("Invalid scoped demand revision");
        if(own(value,"presentation")&&typeof value.presentation!=="boolean")invalid("Invalid presentation demand");
        const windows=value.windows??[],ranges=value.ranges??[];
        demand.validateWindows(windows);demand.validateRanges(ranges);
        if(value.presentation&&([...presentationPlan.fields.state.keys()].some(name=>!authority.canRead(name))||
          [...presentationPlan.fields.view.keys()].some(name=>!readableViews.has(name))||
          [...presentationPlan.remote.values()].some(spec=>!readable(spec.binding))))deny();
        if(windows.some(w=>!readable(presentationPlan.remote.get(w.id).binding))||
          ranges.some(r=>!readable(r.binding)))deny();
        const {expectedRevision,...query}=value,result=app.demand(query);
        if(expectedRevision!==undefined&&expectedRevision!==result.revision)
          throw new NativeStateConflictError("Stale native application demand");
        const {stateHash,...visible}=result;return visible;
      },
      invoke(mode,input){
        const result=app.invoke(mode,structuredClone(input),authority);
        return fullRead?result:{contractHash:contract.contractHash,modelHash:contract.modelHash,...receipt(result)};
      }
    });
  }
  const app=Object.freeze({
    contract,
    proof:execution.proof,
    bindAuthority,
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
    publicationIdentity(){
      if(!tree)throw new Error("Application publication identity requires tree storage");
      const identity=store.currentIdentity();
      return {...identity,contractHash:contract.contractHash,genesisHash:store.genesisHash()};
    },
    snapshot(){
      if(tree)return tree.snapshot();
      ensureResident();reconcile(store.residentSnapshot());
      return {...head,contractHash:contract.contractHash,...(projection?{views:projection.snapshot()}:{})};
    },
    invoke(mode,value,authority){
      if(mode!=="preview"&&mode!=="apply")invalid("Unknown invocation mode");
      const req=request(value);
      if(authority){
        authority.admit((req.steps??[req]).map(step=>step.operation));
        if(!authority.descriptor.fullRead&&(own(value,"expectedStateHash")||own(value,"response")&&value.response!=="full"))
          invalid("Scoped receipts use a revision rather than a whole-state fingerprint");
      }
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
  return app;
}
export function classifyNativeApplicationError(error){
  if(error instanceof NativeEffectAuthorityError)return {status:403,code:error.code,message:error.message};
  if(error instanceof NativeApplicationRequestError)return {status:error.code==="contract-changed"?409:error.code==="request-too-large"?413:400,code:error.code,message:error.message};
  if(error instanceof NativeStateConflictError)return {status:409,code:"stale-state",message:error.message};
  if(error instanceof NativeArgumentError)return {status:400,code:"invalid-arguments",message:error.message};
  return {status:500,code:"internal-error",message:"Application execution failed"};
}

// --- Merged from src/native-application.mjs (GS-CODE-RETIRE-ROOT-MJS-MASS-CLUSTER-R11) ---
// Application state adapter for the canonical durable tree. The public
// application owns validation, authority, contracts and HTTP transport.
// This adapter keeps typed immutable roots through the existing demand
// planner and performs wire encoding only for the requested response.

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

// --- Merged from src/native-application.mjs (GS-CODE-RETIRE-ROOT-MJS-MASS-CLUSTER-R11) ---
// Cold read-only execution against an explicitly pinned, previously verified
// native checkpoint. The normal state transaction API remains authoritative
// for latest-state mutation and complete invariant/fingerprint validation.
const fail=m=>{throw new Error("GS checkpoint query: "+m);};
const natural=n=>Number.isSafeInteger(n)&&n>=0;
const _r11g2_object=v=>v!==null&&typeof v==="object"&&!Array.isArray(v);
const _r11g2_exact=(v,required,optional=[])=>_r11g2_object(v)&&required.every(k=>Object.hasOwn(v,k))&&
  Object.keys(v).every(k=>required.includes(k)||optional.includes(k));
export function openNativeCheckpointQuery({model,directory,token,cachePages,cacheBytes}){
  const compiled=compileNativeApplicationModel(model),fields=new Map(compiled.state.fields.map(f=>[f.name,f])),
    types=new Map([...fields.values()].map(f=>["state."+f.name,f.type]).concat(compiled.graph.views.map(v=>["view."+v.name,v.type])));
  if(token?.modelHash!==compiled.state.modelHash)fail("checkpoint model mismatch");
  const reader=openNativeStateCheckpoint(directory,token,{cachePages,cacheBytes});
  try{
    const names=reader.fieldNames();
    if(names.length!==fields.size||names.some(k=>!fields.has(k))||
      reader.identity.fields.some(f=>!["ints","seq(text)"].includes(fields.get(f.name)?.type)))fail("checkpoint field schema mismatch");
    const projection=createNativeProjectionReader(compiled.graph,name=>{
      const field=fields.get(name);
      if(reader.hasPagedField(name)){
        if(field.type==="ints")return reader.sequence(name);
        // A sequence of decimal-looking text can use the same lossless
        // physical pages, but its source type remains text, not integer.
        const length=reader.identity.fields.find(f=>f.name===name).length;
        return nativeArguments({parameters:[field]},{[name]:reader.range(name,0,length)}).get(name);
      }
      return nativeArguments({parameters:[field]},{[name]:reader.inlineValue(name)},{persistentSequences:true}).get(name);
    });
    let closed=false,demandPlan,demandContract;
    function assertOpen(){if(closed)fail("reader closed");}
    const commitName=n=>String(n).padStart(16,"0")+".json";
    const commits=path.join(path.resolve(directory),"commits"),generation=reader.identity.journalRevision;
    // An issued checkpoint is a trusted historical pin, not a new proof
    // of the whole log. Only use it for live reads while its append slot
    // has no successor. Verify the ordinary contiguous inventory once.
    let inventoryChecked=false;
    function current(){
      assertOpen();
      if(!inventoryChecked){
        const names=readdirSync(commits).filter(n=>/^\d{16}\.json$/.test(n)).sort();
        if(names.length!==generation+1||names.some((n,i)=>n!==commitName(i)))return false;
        inventoryChecked=true;
      }
      try{
        if(!statSync(path.join(commits,commitName(generation))).isFile())return false;
      }catch(error){if(error.code==="ENOENT")return false;throw error;}
      try{statSync(path.join(commits,commitName(generation+1)));return false;}
      catch(error){if(error.code==="ENOENT")return true;throw error;}
    }
    function demand(contract,request,invalid){
      assertOpen();
      if(contract.modelHash!==reader.identity.modelHash||
        contract.views.length!==compiled.graph.views.length||
        contract.views.some((v,i)=>v.semanticHash!==compiled.graph.views[i].semanticHash||v.name!==compiled.graph.views[i].name))
        fail("checkpoint demand contract mismatch");
      if(!demandPlan||demandContract!==contract){
        demandPlan=createNativeApplicationDemand(contract,projection.typedValue,invalid,{orderOf:reader.orderOf,keyLocator:reader.keyLocator});
        demandContract=contract;
      }
      demandPlan.validateWindows(request.windows??[]);demandPlan.validateRanges(request.ranges??[]);
      return demandPlan.snapshot({contractHash:contract.contractHash,modelHash:reader.identity.modelHash,
        revision:reader.identity.revision,stateHash:reader.identity.stateHash},request);
    }
    function query(request){
      if(closed)fail("reader closed");
      if(!_r11g2_exact(request,[],["bindings","ranges"])||
        Object.hasOwn(request,"bindings")&&!Array.isArray(request.bindings)||
        Object.hasOwn(request,"ranges")&&!Array.isArray(request.ranges))fail("invalid request");
      const bindings=request.bindings??[],ranges=request.ranges??[],seen=new Set();
      for(const binding of bindings){
        if(typeof binding!=="string"||!types.has(binding)||seen.has(binding))fail("invalid or duplicate binding");
        seen.add(binding);
      }
      for(const r of ranges){
        if(!_r11g2_exact(r,["binding","start","count"])||types.get(r.binding)!=="ints"||
          !natural(r.start)||!natural(r.count))fail("invalid sequence range");
      }
      const before=reader.metrics(),prior=projection.metrics();
      const evaluatedRanges=ranges.map(r=>{
        const value=projection.typedValue(r.binding);
        if(!isNativeSequence(value)||r.start>value.length||r.count>value.length-r.start)fail("range exceeds sequence");
        return {...r,length:value.length,values:Array.from(nativeSequenceValues(value,r.start,r.start+r.count),String)};
      });
      const values=Object.fromEntries(bindings.map(binding=>[binding,encodeNativeValue(projection.typedValue(binding))]));
      const after=reader.metrics(),next=projection.metrics();
      return {schema:"gs-code/native-checkpoint-query-v1",modelHash:reader.identity.modelHash,
        revision:reader.identity.revision,stateHash:reader.identity.stateHash,
        checkpoint:{journalRevision:reader.identity.journalRevision,recordHash:reader.identity.recordHash,directoryHash:reader.identity.directoryHash},
        bindings:values,ranges:evaluatedRanges,
        metrics:{pages:after.pages-before.pages,readBytes:after.readBytes-before.readBytes,
          decodedCells:after.decodedCells-before.decodedCells,cacheHits:after.cacheHits-before.cacheHits,
          totalReadBytes:after.readBytes,cachedPages:after.cachedPages,cacheBytes:after.cacheBytes,
          evaluatedViews:next.evaluatedViews-prior.evaluatedViews,admittedFields:next.admittedFields-prior.admittedFields}};
    }
    return Object.freeze({query,demand,current,identity:reader.identity,metrics:reader.metrics,
      close(){if(!closed){closed=true;demandPlan=undefined;demandContract=undefined;projection.close();reader.close();}}});
  }catch(error){reader.close();throw error;}
}
export function queryNativeCheckpoint({request,...options}){
  const reader=openNativeCheckpointQuery(options);
  try{return reader.query(request);}finally{reader.close();}
}

// --- Merged from src/native-application.mjs (GS-CODE-RETIRE-ROOT-MJS-MASS-CLUSTER-R11) ---
// Read plane for native applications. No browser-owned state or durable
// cursor is required. Each response belongs to a single exact application
// revision. The full wire ABI remains available for non-demand clients.
const _r11g3_object=x=>x!==null&&typeof x==="object"&&!Array.isArray(x);
const _r11g3_natural=n=>Number.isSafeInteger(n)&&n>=0;
const _r11g3_exact=(value,required,optional=[])=>_r11g3_object(value)&&required.every(k=>Object.hasOwn(value,k))&&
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
      if(!_r11g3_exact(w,["id","start","count"],["anchor","track"])||!plan.remote.has(w.id)||seen.has(w.id)||
        !_r11g3_natural(w.start)||!_r11g3_natural(w.count)||!w.count||
        w.anchor!==undefined&&(!_r11g3_exact(w.anchor,["key","offset"])||!validNativeKey(w.anchor.key)||
          !_r11g3_natural(w.anchor.offset)||w.anchor.offset>=w.count)||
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
    for(const r of ranges)if(!_r11g3_exact(r,["binding","start","count"])||!nativeSequenceElementType(types.get(r.binding))||
      !_r11g3_natural(r.start)||!_r11g3_natural(r.count))invalid("Invalid sequence range");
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

// --- Merged from src/native-application.mjs (GS-CODE-RETIRE-ROOT-MJS-MASS-CLUSTER-R13) ---
// A local application publication boundary. The immutable version journal
// selects one prepared model and one durable state generation. Proof work
// precedes the synchronous cutover, so accepted requests are never replayed
// into a speculative version or discarded by it.

const _r13g1_object=value=>value!==null&&typeof value==="object"&&!Array.isArray(value);
const _r13g1_fail=message=>{throw new Error("GS application host: "+message);};
const stale=message=>{throw new NativeStateConflictError(message);};
const samePin=(a,b)=>a.modelHash===b.modelHash&&a.revision===b.revision&&a.stateHash===b.stateHash&&a.genesisHash===b.genesisHash;

export async function createNativeApplicationHost(options){
  if(typeof options.storePath!=="string"||options.storePath===":memory:")_r13g1_fail("expected durable host directory");
  if(options.stateBackend!==undefined&&options.stateBackend!=="tree")_r13g1_fail("versioned host uses native tree state");
  if(options.startupCheckpoint!==undefined)_r13g1_fail("versioned host recovers from its own publication journal");
  ensureDirectory(path.resolve(options.storePath));
  const root=realpathSync(options.storePath),versions=path.join(root,"versions"),generations=path.join(root,"generations");
  let adoptedGeneration;
  const generationPath=id=>id===adoptedGeneration?root:path.join(generations,"g-"+id);
  const hasGenesis=directory=>existsSync(path.join(directory,"commits","0000000000000000.json"));
  // Only one local coordinator owns the activation and admission boundary.
  // The existing process-identity intent recovers from a dead owner without
  // treating elapsed wall-clock time as proof that an owner is gone.
  const owner=acquireNativeStateIntent(path.join(root,"host-intents"),"collector");
  if(owner.status!=="acquired")stale("Native application host already has a live coordinator");
  const openOptions={resources:options.resources,maxObservationBytes:options.maxObservationBytes,stateBackend:"tree",treeLayout:options.treeLayout};
  const proofOptions={solver:options.solver,proofCacheDir:options.proofCacheDir,proofSpace:options.proofSpace};
  const knownGenerations=new Map(),bindings=new Set();
  function rememberVersion(record){
    if(record.adopted)adoptedGeneration=record.generation;
    const prior=knownGenerations.get(record.generation),genesisHash=record.activation.genesisHash;
    if(prior!==undefined&&prior!==genesisHash)_r13g1_fail("generation genesis changed");
    knownGenerations.set(record.generation,genesisHash);
  }
  function ensureGenerationBinding(generation,genesisHash){
    const lock=lockApplicationGeneration(generationPath(generation));
    try{bindApplicationGeneration(lock,root,generation,genesisHash);}
    finally{lock.release();}
  }
  let journal,head,current,active,closed=false,fault,upgrading=false;
  function assertOpen(){
    if(closed)_r13g1_fail("host closed");
    if(fault)throw new Error("Application publication outcome uncertain; reopen the host",{cause:fault});
  }
  function status(){
    assertOpen();
    const {source,...descriptor}=current;
    return {...structuredClone(descriptor),version:head.revision};
  }
  function removeUnpublished(){
    if(!existsSync(generations))return;
    for(const name of readdirSync(generations)){
      const match=/^g-([a-f0-9]{64})$/.exec(name);
      if(match&&!knownGenerations.has(match[1]))rmSync(path.join(generations,name),{recursive:true,force:true});
    }
  }
  try{
    if(hasGenesis(versions)){
      journal=openNativeJournal(versions,applicationVersionJournal);
      current=checkedVersion(journal.takeGenesisPayload(),undefined);head=journal.genesis;
      rememberVersion(current);
      for(let entry=journal.next(head);entry;entry=journal.next(head)){
        current=checkedVersion(entry.payload,current);
        rememberVersion(current);head=journal.cursor(entry);
      }
      // Recover publication bindings before exposing any mutable handle.
      // This also upgrades previously published version journals in place.
      for(const [generation,genesisHash] of knownGenerations)
        ensureGenerationBinding(generation,genesisHash);
      const storePath=generationPath(current.generation);
      if(!hasGenesis(storePath))_r13g1_fail("published state generation missing");
      const prepared=await prepareNativeApplication({model:current.source,...proofOptions});
      active=prepared.open({...openOptions,storePath});
      const actual=active.publicationIdentity(),a=current.activation;
      if(actual.modelHash!==a.modelHash||actual.contractHash!==a.contractHash||actual.genesisHash!==a.genesisHash||
        actual.stateIdentity!==a.stateIdentity||actual.revision<a.revision||
        actual.revision===a.revision&&actual.stateHash!==a.stateHash)_r13g1_fail("published application identity mismatch");
      removeUnpublished();
    }else{
      const adopted=hasGenesis(root);
      if(adopted&&options.initialState!==undefined)_r13g1_fail("existing state is adopted at its committed revision");
      // Do not interpret a damaged publication journal as an empty host.
      const commits=path.join(versions,"commits");
      if(existsSync(commits)&&readdirSync(commits).some(name=>/^\d{16}\.json$/.test(name)))_r13g1_fail("publication history gap");
      removeUnpublished();
      const source=sourceValue(options.model),sourceHash=hashObject(source),
        prepared=await prepareNativeApplication({model:source,...proofOptions});
      let generation=initialGeneration(sourceHash);
      const storePath=adopted?root:generationPath(generation);
      active=prepared.open({...openOptions,storePath,initialState:options.initialState});
      const lock=lockApplicationGeneration(storePath);
      try{
        const activation=active.publicationIdentity();
        if(adopted)generation=initialGeneration(sourceHash,activation.genesisHash);
        current=checkedVersion(versionRecord(source,generation,null,activation,null,adopted),undefined);
        checkApplicationGenerationBinding(lock,root,generation,activation.genesisHash);
        // A crash before the binding leaves the same generation active.
        // Recovery installs the missing binding before any further cutover.
        journal=openNativeJournal(versions,{...applicationVersionJournal,initial:current});
        journal.takeGenesisPayload();head=journal.genesis;rememberVersion(current);
        bindApplicationGeneration(lock,root,generation,activation.genesisHash);
      }finally{lock.release();}
    }
  }catch(error){try{active?.close();}finally{owner.release();}throw error;}
  function bindAuthority(grant){
    assertOpen();
    const captured=structuredClone(grant),binding={grant:captured,client:active.bindAuthority(captured)};
    bindings.add(binding);
    // An already authenticated HTTP client observes the same atomic
    // publication boundary as an unscoped application invocation.
    const client=()=>{assertOpen();return binding.client;};
    return Object.freeze({
      get contract(){return client().contract;},get access(){return client().access;},get proof(){return client().proof;},
      snapshot:()=>client().snapshot(),demand:value=>client().demand(value),
      invoke:(mode,value)=>client().invoke(mode,value)
    });
  }
  async function upgrade(model,{mapping={}}={}){
    assertOpen();
    if(!_r13g1_object(mapping))_r13g1_fail("expected typed evolution mapping");
    mapping=structuredClone(mapping);
    if(upgrading)stale("Native application publication is already being prepared");
    const source=sourceValue(model),sourceHash=hashObject(source),base=current;
    if(sourceHash===base.sourceHash&&!Object.keys(mapping).length)return {status:"unchanged",...status()};
    upgrading=true;
    let candidate,unpublished,sourceLock,targetLock,publicationAttempted=false;
    try{
      const prepared=await prepareNativeApplication({model:source,...proofOptions});
      const changed=prepared.state.modelHash!==base.activation.modelHash||Object.keys(mapping).length>0;
      const evolution=changed?await prepareNativeStateStoreEvolution(base.source,source,{mapping,...proofOptions}):undefined;
      // No await occurs from the exact current pin to publication. All
      // requests admitted during proof preparation are included in this pin.
      assertOpen();
      if(current.id!==base.id)stale("Native application version changed during preparation");
      const pin=active.publicationIdentity();
      let generation=base.generation,staged;
      if(evolution){
        generation=nextGeneration(sourceHash,base.id,evolution.plan.planHash,pin);
        if(knownGenerations.has(generation))_r13g1_fail("evolution generation already published");
        unpublished=generationPath(generation);
        if(existsSync(unpublished))rmSync(unpublished,{recursive:true,force:true});
        staged=evolution.stage(generationPath(base.generation),unpublished,{
          sourceBackend:"tree",backend:"tree",expectedRevision:pin.revision,expectedStateHash:pin.stateHash,metadataOnly:true});
      }
      // Staging is optimistic across processes. The final source lock
      // excludes independent state writers until the selector CAS and
      // forces a fresh exact-pin check. A competing write is retained in
      // the old generation and causes this stale preparation to abort.
      sourceLock=lockApplicationGeneration(generationPath(base.generation));
      if(!samePin(active.publicationIdentity(),pin))stale("Native application source state changed during staging");
      if(generation!==base.generation)targetLock=lockApplicationGeneration(generationPath(generation));
      candidate=prepared.open({...openOptions,storePath:generationPath(generation)});
      const activation=candidate.publicationIdentity();
      if(staged&&(activation.revision!==staged.target.revision||activation.stateHash!==staged.target.stateHash)||
        !staged&&!samePin(activation,pin))stale("Prepared application state changed");
      const replacements=[...bindings].map(binding=>[binding,candidate.bindAuthority(binding.grant)]);
      if(!samePin(active.publicationIdentity(),pin))stale("Native application source state changed before publication");
      const record=checkedVersion(versionRecord(source,generation,base.id,activation,staged?.origin??null),base);
      if(targetLock)bindApplicationGeneration(targetLock,root,generation,activation.genesisHash);
      publicationAttempted=true;
      let entry;
      try{entry=journal.append(head,record);}
      catch(error){fault=error;throw error;}
      // The durable selector has advanced. All in-process admission,
      // presentation and authority now resolve against this version.
      const previous=active;
      head=journal.cursor(entry);current=record;rememberVersion(record);
      active=candidate;candidate=undefined;
      for(const [binding,client] of replacements)binding.client=client;
      let cleanupWarning;
      try{previous.close();}catch(error){cleanupWarning=String(error.message??error);}
      return {status:"activated",...status(),...(staged?{proof:staged.proof,...(staged.reuse?{reuse:staged.reuse}:{}),
        ...(staged.execution?{evolutionExecution:staged.execution}:{})}:{retainedState:true}),
        ...(cleanupWarning?{cleanupWarning}:{})};
    }finally{
      try{candidate?.close();}
      finally{
        try{targetLock?.release();sourceLock?.release();}
        finally{
          try{if(unpublished&&!publicationAttempted)rmSync(unpublished,{recursive:true,force:true});}
          finally{upgrading=false;}
        }
      }
    }
  }
  return Object.freeze({
    get contract(){assertOpen();return active.contract;},get proof(){assertOpen();return active.proof;},
    version:status,upgrade,bindAuthority,
    publicationIdentity(){assertOpen();return active.publicationIdentity();},
    snapshot(){assertOpen();return active.snapshot();},
    demand(value){assertOpen();return active.demand(value);},
    invoke(mode,value){assertOpen();return active.invoke(mode,value);},
    storageMetrics(){assertOpen();return active.storageMetrics();},
    close(){if(!closed){closed=true;try{active?.close();}finally{owner.release();}}}
  });
}

// --- Merged from src/native-application.mjs (GS-CODE-RETIRE-ROOT-MJS-MASS-CLUSTER-R11) ---
// One durable application selector is shared by the host and every
// state writer, including handles opened before a host adopts the store.

const schema="gs-code/native-application-version-v1";
export const applicationVersionJournal=Object.freeze({kind:"application-versions",identity:hashObject([schema,"application-versions"])});
const bindingSchema="gs-code/native-application-state-binding-v1";
const _r13g1_hash=value=>typeof value==="string"&&/^[a-f0-9]{64}$/.test(value);
const _r13g1_natural=value=>Number.isSafeInteger(value)&&value>=0;
const _r11g1_object=value=>value!==null&&typeof value==="object"&&!Array.isArray(value);
const _r13g1_exact=(value,keys)=>_r11g1_object(value)&&Object.keys(value).length===keys.length&&keys.every(k=>Object.hasOwn(value,k));
const _r11g1_fail=message=>{throw new Error("GS application publication: "+message);};
const conflict=message=>{throw new NativeStateConflictError(message);};
export function applicationSourceValue(value){
  if(typeof value!=="string"&&!_r11g1_object(value))_r11g1_fail("expected GS application source");
  return structuredClone(value);
}
export const initialGeneration=(sourceHash,adoptedGenesis)=>hashObject(adoptedGenesis===undefined?
  [schema,"initial",sourceHash]:[schema,"adopted",sourceHash,adoptedGenesis]);
export const nextGeneration=(sourceHash,parent,planHash,pin)=>hashObject([schema,"evolved",sourceHash,parent,planHash,
  {modelHash:pin.modelHash,revision:pin.revision,stateHash:pin.stateHash}]);
export function versionRecord(source,generation,parent,activation,origin,adopted=false){
  const body={schema,source,sourceHash:hashObject(source),generation,parent,activation,origin,...(adopted?{adopted:true}:{})};
  return {...body,id:hashObject(body)};
}
export function checkedVersion(value,previous){
  const adopted=value?.adopted===true;
  if(!_r13g1_exact(value,["schema","source","sourceHash","generation","parent","activation","origin","id",...(adopted?["adopted"]:[])]))
    _r11g1_fail("invalid version record");
  const {id,...body}=value,a=body.activation;
  if(body.schema!==schema||id!==hashObject(body)||body.sourceHash!==hashObject(body.source)||
    !_r13g1_hash(body.generation)||body.parent!==(previous?.id??null)||
    !_r13g1_exact(a,["modelHash","contractHash","revision","stateHash","stateIdentity","genesisHash"])||
    ![a.modelHash,a.contractHash,a.stateHash,a.genesisHash].every(_r13g1_hash)||!_r13g1_natural(a.revision)||
    !["gs-code/native-state-tree-v1","gs-code/native-state-tree-v2"].includes(a.stateIdentity))_r11g1_fail("invalid version identity");
  applicationSourceValue(body.source);
  if(!previous){
    if(body.origin!==null||body.generation!==initialGeneration(body.sourceHash,adopted?a.genesisHash:undefined)||
      !adopted&&a.revision!==0)_r11g1_fail("invalid initial version");
  }else if(adopted)_r11g1_fail("adoption is an initial publication");
  else if(body.origin!==null){
    const origin=validateNativeStateEvolutionOrigin(body.origin,a.modelHash,a.revision,undefined,
      {stateIdentity:a.stateIdentity,stateHash:a.stateHash});
    if(origin.source.modelHash!==previous.activation.modelHash||origin.source.revision<previous.activation.revision||
      origin.source.stateIdentity!==undefined&&origin.source.stateIdentity!==previous.activation.stateIdentity||
      body.generation!==nextGeneration(body.sourceHash,previous.id,origin.planHash,origin.source))
      _r11g1_fail("invalid evolved version lineage");
  }else if(body.generation!==previous.generation||a.modelHash!==previous.activation.modelHash||
    a.genesisHash!==previous.activation.genesisHash||a.stateIdentity!==previous.activation.stateIdentity||
    a.revision<previous.activation.revision)_r11g1_fail("invalid retained state generation");
  return value;
}
const bindingFile=directory=>path.join(directory,"application-generation.json");
function readBinding(directory){
  let value;
  try{value=JSON.parse(readFileSync(bindingFile(directory),"utf8"));}
  catch(error){if(error.code==="ENOENT")return undefined;throw error;}
  if(!_r13g1_exact(value,["schema","host","generation","genesisHash","id"]))_r11g1_fail("invalid state generation binding");
  const {id,...body}=value;
  if(body.schema!==bindingSchema||![".","../.."].includes(body.host)||!_r13g1_hash(body.generation)||
    !_r13g1_hash(body.genesisHash)||id!==hashObject(body))_r11g1_fail("invalid state generation binding");
  const root=realpathSync(directory),host=realpathSync(path.resolve(root,body.host));
  if(body.host==="."?host!==root:path.join(host,"generations","g-"+body.generation)!==root)
    _r11g1_fail("state generation binding location mismatch");
  return {value,host};
}
// The existing intent rendezvous excludes state publication, maintenance
// and history retirement. Readers can continue observing pinned roots.
const locks=new WeakMap();
export function lockApplicationGeneration(directory){
  const root=realpathSync(directory),intent=acquireNativeStateIntent(path.join(root,"state-intents"),"collector");
  if(intent.status!=="acquired")conflict("Native application generation has a concurrent state writer or maintenance operation");
  const lock=Object.freeze({release(){if(locks.delete(lock))intent.release();}});
  locks.set(lock,root);return lock;
}
function generationBinding(lock,host,generation,genesisHash){
  const root=locks.get(lock);
  if(!root||!_r13g1_hash(generation)||!_r13g1_hash(genesisHash))_r11g1_fail("invalid generation publication lock");
  host=realpathSync(host);
  const relative=root===host?".":"../..";
  if(relative!=="."&&root!==path.join(host,"generations","g-"+generation))_r11g1_fail("invalid generation location");
  const body={schema:bindingSchema,host:relative,generation,genesisHash},value={...body,id:hashObject(body)};
  const existing=readBinding(root);
  if(existing&&existing.value.id!==value.id)_r11g1_fail("state generation belongs to a different publication");
  return {root,value,existing};
}
export function checkApplicationGenerationBinding(lock,host,generation,genesisHash){
  generationBinding(lock,host,generation,genesisHash);
}
export function bindApplicationGeneration(lock,host,generation,genesisHash){
  const {root,value,existing}=generationBinding(lock,host,generation,genesisHash);
  if(!existing&&!publishFile(root,bindingFile(root),value)&&readBinding(root)?.value.id!==value.id)
    _r11g1_fail("state generation binding conflict");
  syncDirectory(root);
}
function _r13g1_immutable(value){
  if(value&&typeof value==="object"&&!Object.isFrozen(value)){
    for(const child of Object.values(value))_r13g1_immutable(child);
    Object.freeze(value);
  }
  return value;
}
// A follower never opens a second publication coordinator. It advances
// through the same authenticated immutable selector as a state writer.
export function openApplicationPublication(directory){
  const root=realpathSync(directory),journal=openNativeJournal(path.join(root,"versions"),applicationVersionJournal);
  let current=_r13g1_immutable(checkedVersion(journal.takeGenesisPayload(),undefined)),head=journal.genesis;
  const adoptedGeneration=current.adopted?current.generation:undefined;
  return Object.freeze({current(){
    for(let entry=journal.next(head);entry;entry=journal.next(head)){
      current=_r13g1_immutable(checkedVersion(entry.payload,current));head=journal.cursor(entry);
    }
    const storePath=current.generation===adoptedGeneration?root:path.join(root,"generations","g-"+current.generation);
    return {record:current,version:head.revision,storePath};
  }});
}
// A missing binding is deliberately not cached: a long-lived standalone
// writer must discover a subsequent in-place adoption. Once bound, the
// immutable selector cursor reads only new version records.
export function createApplicationGenerationGate(directory){
  let binding,publication;
  return function assertWritable(genesisHash){
    if(!binding)binding=readBinding(directory);
    if(!binding)return;
    if(binding.value.genesisHash!==genesisHash)_r11g1_fail("state generation genesis mismatch");
    publication??=openApplicationPublication(binding.host);
    const {record}=publication.current();
    if(record.generation!==binding.value.generation||record.activation.genesisHash!==genesisHash)
      conflict("Native application generation changed; open the active application version");
  };
}

// --- Merged from src/native-app-desktop.mjs (GS-CODE-RETIRE-ROOT-MJS-MASS-CLUSTER-R14) ---
// Portable local renderer protocol. The child owns only presentation; the
// application, exact integers, proofs, persistence and replica stay here.
const _r14_0_schema="gs-code/native-renderer-v1";
const _r14_0_object=x=>x!==null&&typeof x==="object"&&!Array.isArray(x);
const _r14_0_exact=(x,keys)=>_r14_0_object(x)&&Object.keys(x).length===keys.length&&keys.every(k=>Object.hasOwn(x,k));
export function createNativeRendererProtocol(app,{reduced=process.env.GS_CODE_REDUCED_MOTION==="1",clock=()=>Math.floor(performance.now()),adaptive=false}={}){
  const session=createNativeLocalAppSession(app);
  const initial=session.describe();
  const raster=createNativeRasterBridge(app.contract.presentation,session.value,{reduced,adaptive,collections:initial.collections??[]});
  function frames(updates,collections){
    const changed=raster.collections(collections),painted=raster.size&&updates.length?raster.update(updates,clock()):[];
    return {...(collections.length?{collections}:{}),...(changed.length||painted.length?{raster:[...changed,...painted]}:{})};
  }
  let refreshRequired=false,lastRequest=0,lastReceipt;
  return Object.freeze({
    initialize:()=>({type:"init",_r14_0_schema,...session.describe(),...(raster.size?{raster:raster.initialize()}: {})}),
    receive(message){
      const id=message?.id;
      const reply=(status,extra={})=>({type:"response",id:Number.isSafeInteger(id)?id:null,
        status,revision:session.revision(),updates:[],refreshRequired,detailAvailable:lastReceipt!==undefined,...extra});
      if(!Number.isSafeInteger(id)||id<=lastRequest)return reply("invalid",{message:"Invalid or repeated request identity"});
      lastRequest=id;
      if(message.type==="raster-frame"){
        try{
          if(typeof message.reduced!=="boolean"||
            !(_r14_0_exact(message,["id","type","reduced"])||_r14_0_exact(message,["id","type","reduced","sizes"])))throw new Error("Invalid raster frame request");
          return {type:"raster-frame",id,revision:session.revision(),raster:raster.tick(clock(),message.reduced,message.sizes)};
        }catch(error){
          return {type:"raster-frame",id,revision:session.revision(),error:String(error.message),raster:[]};
        }
      }
      try{
        if(message.type==="collection-window"&&_r14_0_exact(message,["id","type","revision","collection","start"])){
          if(refreshRequired||message.revision!==session.revision()){
            refreshRequired=true;return reply("conflict",{message:"Refresh the current application state before retrying"});
          }
          if(typeof message.collection!=="string"||!session.collectionWindow(message.collection)||
             !Number.isSafeInteger(message.start)||message.start<0)return reply("invalid",{message:"Invalid collection window"});
          return reply("window",{...frames([],[session.demandWindow(message.collection,message.start)])});
        }
        if(message.type==="details"&&_r14_0_exact(message,["id","type"]))
          return reply("details",{receipt:lastReceipt??null});
        if(message.type==="refresh"&&_r14_0_exact(message,["id","type"])){
          const {updates,collections}=session.refresh();refreshRequired=false;
          return reply("refreshed",{updates,...frames(updates,collections)});
        }
        if(message.type!=="invoke"||!_r14_0_exact(message,["id","type","revision","mode","action","arguments"])||
          !["preview","apply"].includes(message.mode)||typeof message.action!=="string"||!_r14_0_object(message.arguments)||
          !Number.isSafeInteger(message.revision)||message.revision<0)
          return reply("invalid",{message:"Invalid renderer request"});
        if(refreshRequired||message.revision!==session.revision()){
          refreshRequired=true;return reply("conflict",{message:"Refresh the current application state before retrying"});
        }
        // Reject hidden actions at the presentation boundary without changing
        // the underlying runtime's authorization/contract semantics.
        if(!session.actionVisible(message.action))return reply("invalid",{message:"Unknown or currently hidden action"});
        const {result,updates,preview,collections}=session.invoke(message.mode,message.action,message.arguments);
        lastReceipt=result;
        return reply(result.status==="rejected"?"rejected":message.mode==="preview"?"preview":"applied",
          {updates,...frames(updates,collections),...(preview.length?{preview}:{}),...(result.status==="rejected"?{message:result.reason??"Operation rejected"}:{})});
      }catch(error){
        const classified=classifyNativeApplicationError(error);
        if(classified.status===409){refreshRequired=true;return reply("conflict",{message:classified.message});}
        if(classified.status===400)return reply("invalid",{message:classified.message});
        // A failure after a durable commit must never silently retry it.
        refreshRequired=true;return reply("error",{message:"Application execution failed; refresh before retrying"});
      }
    }
  });
}
export async function runNativeDesktop(app,{python=process.env.GS_CODE_DESKTOP_PYTHON??(process.platform==="win32"?"python":"python3"),
  renderer=fileURLToPath(new URL("./native-app-desktop.py",import.meta.url)),rendererArgs=[]}={}){
  const protocol=createNativeRendererProtocol(app,{adaptive:true});
  const child=spawn(python,["-X","utf8","-B","-u",renderer,...rendererArgs],{stdio:["pipe","pipe","inherit"],windowsHide:true});
  const lines=createInterface({input:child.stdout,crlfDelay:Infinity});
  return await new Promise((resolve,reject)=>{
    let failure,closed=false;
    function fail(error){failure??=error;if(!closed)child.kill();}
    child.on("error",fail);
    child.stdin.on("error",error=>{if(error.code!=="EPIPE")fail(error);});
    lines.on("error",fail);
    function send(message){if(!child.stdin.destroyed)child.stdin.write(JSON.stringify(message)+"\n");}
    child.once("spawn",()=>send(protocol.initialize()));
    lines.on("line",line=>{
      if(failure)return;
      let event;
      try{event=JSON.parse(line);}catch{fail(new Error("Invalid desktop renderer message"));return;}
      try{send(protocol.receive(event));}catch(error){fail(error);}
    });
    const stop=()=>child.kill();
    process.once("SIGINT",stop);process.once("SIGTERM",stop);
    child.once("close",(code,signal)=>{
      closed=true;lines.close();process.removeListener("SIGINT",stop);process.removeListener("SIGTERM",stop);
      if(failure)reject(failure);
      else if(code!==0)reject(new Error("Desktop renderer exited: "+(signal??code)));
      else resolve({status:"closed",revision:app.snapshot().revision});
    });
  });
}

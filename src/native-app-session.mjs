// In-process presentation session shared by local renderer targets.
// Visibility is indexed from the compiler-owned tree; it is a UI property,
// not a substitute for the runtime's operation contracts.
import {createNativeAppReplica} from "./native-app-client.mjs";
import {createNativeKeyedProjection,nativeBoundArguments,nativeOccurrenceSlots,nativePresentationDemandPlan} from "./native-keyed-presentation.mjs";
import {createNativeDemandProjection,checkedNativeDemandWindows} from "./native-viewport.mjs";
import {nativeSequenceElementType,nativeRecordFields,nativeChoiceCases,nativeCaseType} from "./native-values.mjs";
import {immutableNativeWire} from "./native-sequence-delta.mjs";
export function createNativeLocalAppSession(app){
  const {contract}=app,collections=new Map(),plan=nativePresentationDemandPlan(contract),
    sparse=contract.transaction.presentationDemand===true&&typeof app.demand==="function";
  const windowSize=node=>Math.max(1,Math.ceil(node.viewport/(node.estimate+node.gap)));
  const initial=sparse?app.demand({contractHash:contract.contractHash,presentation:true,
    windows:[...plan.remote.values()].map(node=>({id:node.id,start:0,count:windowSize(node)}))}):app.snapshot(),
    initialWindows=sparse?checkedNativeDemandWindows(initial,contract):undefined;
  const replica=createNativeAppReplica(contract,initial,{presentationDemand:sparse,demand:id=>collections.get(id)?.projection.keys()??[]});
  const types={state:new Map(contract.fields.map(f=>[f.name,f.type])),view:new Map(contract.views.map(v=>[v.name,v.type]))};
  // A user may explicitly demand a non-presented value. Prefer an
  // exact pinned range over a whole snapshot for collection accesses.
  // Never silently join values from different committed revisions.
  function read(binding,path=[]){
    if(!Array.isArray(path))throw new Error("Invalid native presentation value path");
    if(!sparse||binding.startsWith("item."))return replica.value(binding,path);
    const [scope,key]=binding.split("."),type=types[scope]?.get(key);
    if(type===undefined||plan.fields[scope].has(key))return replica.value(binding,path);
    const base=replica.identity();
    function range(start,count){
      const reply=app.demand({...base,ranges:[{binding,start,count}]});
      if(reply.revision!==base.expectedRevision||reply.stateHash!==base.expectedStateHash||
        reply.contractHash!==base.contractHash||reply.ranges?.length!==1||reply.ranges[0].binding!==binding)
        throw new Error("Native presentation value revision mismatch");
      return reply.ranges[0];
    }
    let value,t=type,parts=path;
    const element=nativeSequenceElementType(type);
    if(element){
      if(path.length){
        const at=path[0];
        if(!Number.isSafeInteger(at)||at<0)return;
        const length=range(0,0).length;
        if(at>=length)return;
        value=range(at,1).values[0];t=element;parts=path.slice(1);
      }else{
        const length=range(0,0).length;
        return immutableNativeWire(range(0,length).values);
      }
    }else{
      const snapshot=app.snapshot();
      if(snapshot.revision!==base.expectedRevision||snapshot.stateHash!==base.expectedStateHash)
        throw new Error("Stale native presentation value; refresh the session");
      value=(scope==="state"?snapshot.state:snapshot.views)?.[key];
    }
    for(const part of parts){
      if(value===undefined)return;
      const element=nativeSequenceElementType(t),fields=nativeRecordFields(t);
      if(element&&Number.isSafeInteger(part)&&part>=0&&part<value.length){value=value[part];t=element;}
      else if(fields&&fields.some(f=>f.name===part)){value=value[part];t=fields.find(f=>f.name===part).type;}
      else if(nativeChoiceCases(t)&&part==="value"){t=nativeCaseType(t,value.tag);value=value.value;}
      else if(nativeChoiceCases(t)&&part==="tag"){value=value.tag;t="text";}
      else return;
    }
    return immutableNativeWire(value);
  }
  const operations=new Map(contract.operations.map(o=>[o.name,o]));
  const actions=new Map(),nodes=new Map();
  function visit(node,ancestors){
    const conditions=node.when===undefined?ancestors:[...ancestors,node.when];
    nodes.set(node.id,{node,conditions});
    if(node.kind==="action")actions.set(node.id,{node,operation:operations.get(node.operation),conditions});
    if(node.kind==="repeat"){
      const projection=node.viewport?createNativeDemandProjection(node,{sparse}):createNativeKeyedProjection(node),group={projection,conditions,node};
      collections.set(node.id,group);
      if(node.viewport){
        group.size=windowSize(node);
        group.start=0;
        if(sparse)projection.replaceWindow(initialWindows.get(node.id),{reset:true});
        else projection.replace(replica.value(node.binding));
        projection.demand(0,Math.min(group.size,projection.index.count()));
      }else projection.reconcile(replica.value(node.binding));
      for(const instance of projection.instances())for(const child of instance.children)visit(child,conditions);
    }else for(const child of node.children??[])visit(child,conditions);
  }
  for(const node of contract.presentation.children)visit(node,[]);
  const visible=conditions=>conditions.every(binding=>replica.value(binding)===true);
  const proven=new Set(contract.optimization.provenOperations);
  function describeInstance(instance){return {...instance,slots:nativeOccurrenceSlots(instance,replica.value)};}
  function remove(node){
    nodes.delete(node.id);actions.delete(node.id);
    for(const child of node.children??[])remove(child);
  }
  const windowInfo=g=>({start:g.start,size:g.size,count:g.projection.index.count()});
  function changeGroup(id,group,old,change,retired=[]){
    const {projection,conditions}=group;
    for(const key of change.removed)for(const child of old.get(key).children)remove(child);
    for(const key of change.added)for(const child of projection.get(key).children)visit(child,conditions);
    return {id,keys:change.keys,removed:change.removed,placements:change.placements,
      added:change.added.map(key=>describeInstance(projection.get(key))),
      ...(group.node.viewport?{window:windowInfo(group),retired}:{})};
  }
  function pinnedWindow(id,start,count,track=[]){
    const base=replica.identity(),reply=app.demand({...base,windows:[{id,start,count,track}]});
    if(reply.revision!==base.expectedRevision||reply.stateHash!==base.expectedStateHash)
      throw new Error("Native collection window revision mismatch");
    return checkedNativeDemandWindows(reply,contract,[id]).get(id);
  }
  function windowRequests(){
    return [...collections.values()].filter(g=>g.node.viewport).map(g=>{
      const anchor=g.projection.index.at(g.start);
      return {id:g.node.id,start:g.start,count:g.size,track:g.projection.keys(),
        ...(anchor===undefined?{}:{anchor:{key:anchor,offset:0}})};
    });
  }
  function demandWindow(id,start){
    const group=collections.get(id);
    if(!group?.node.viewport||!Number.isSafeInteger(start)||start<0)throw new Error("Invalid collection window");
    const {projection}=group,index=projection.index;
    const old=new Map(projection.instances().map(i=>[i.key,i]));
    const nextStart=Math.min(start,Math.max(0,index.count()-group.size));
    if(sparse)projection.replaceWindow(pinnedWindow(id,nextStart,group.size,projection.keys()));
    group.start=nextStart;
    return changeGroup(id,group,old,projection.demand(group.start,Math.min(index.count(),group.start+group.size)));
  }
  function updateCollections(updates){
    const changes=[];
    for(const {id,slot,value} of updates){
      if(slot!=="items")continue;
      const group=collections.get(id),{projection}=group,old=new Map(projection.instances().map(i=>[i.key,i]));
      let change,retired=[];
      if(group.node.viewport){
        const key=projection.index.at(group.start);
        ({retired}=projection.replace(value));
        group.start=Math.min(projection.index.indexOf(key)??group.start,Math.max(0,projection.index.count()-group.size));
        change=projection.demand(group.start,Math.min(projection.index.count(),group.start+group.size));
      }else change=projection.reconcile(value);
      changes.push(changeGroup(id,group,old,change,retired));
    }
    return changes;
  }
  function replaceDemand(snapshot){
    const windows=checkedNativeDemandWindows(snapshot,contract),base=replica.identity(),
      changedRevision=snapshot.revision!==base.expectedRevision||snapshot.stateHash!==base.expectedStateHash;
    // Validate and clamp all windows before publishing a new replica.
    // A retained anchor near a shortened tail needs a preceding range.
    for(const [id,w] of windows){
      const group=collections.get(id),start=Math.min(w.start,Math.max(0,w.length-group.size));
      if(start!==w.start){
        const reply=app.demand({contractHash:contract.contractHash,expectedRevision:snapshot.revision,
          expectedStateHash:snapshot.stateHash,windows:[{id,start,count:group.size,track:group.projection.keys()}]});
        if(reply.revision!==snapshot.revision||reply.stateHash!==snapshot.stateHash)throw new Error("Native collection window revision mismatch");
        windows.set(id,checkedNativeDemandWindows(reply,contract,[id]).get(id));
      }
    }
    const updates=replica.replace(snapshot),changes=updateCollections(updates);
    for(const [id,w] of windows){
      const group=collections.get(id),{projection}=group,old=new Map(projection.instances().map(i=>[i.key,i])),
        previousCount=projection.index.count(),previousStart=group.start;
      const {retired}=projection.replaceWindow(w,{reset:changedRevision});
      group.start=w.start;
      const change=projection.demand(group.start,Math.min(w.length,group.start+group.size));
      if(change.removed.length||change.added.length||change.placements.length||retired.length||
        previousCount!==w.length||previousStart!==group.start)changes.push(changeGroup(id,group,old,change,retired));
    }
    return {updates,collections:changes};
  }
  // Virtual membership arrays stay host-side. The native transport sends
  // just materialized instances, ordered window metadata and ordinary slots.
  function rendererUpdates(updates){
    return updates.filter(u=>!(u.slot==="items"&&collections.get(u.id)?.node.viewport)&&
      (u.slot==="items"||nodes.has(u.id)));
  }
  return Object.freeze({
    revision:replica.revision,
    value:read,
    collectionInstances:id=>collections.get(id)?.projection.instances()??[],
    collectionWindow:id=>collections.get(id)?.node.viewport?windowInfo(collections.get(id)):undefined,
    demandWindow,
    visible:id=>nodes.has(id)&&visible(nodes.get(id).conditions),
    actionVisible:id=>actions.has(id)&&visible(actions.get(id).conditions),
    describe(){
      return {presentation:contract.presentation,revision:replica.revision(),contractHash:contract.contractHash,
        operations:contract.operations.map(o=>({name:o.name,parameters:o.parameters,proven:proven.has(o.name)})),
        slots:contract.presentation.bindings.flatMap(({binding,targets})=>targets.filter(t=>!t.repeat&&!(t.slot==="items"&&collections.get(t.id)?.node.viewport)).map(target=>({...target,value:replica.value(binding)}))),
        ...(collections.size?{collections:[...collections].map(([id,g])=>({id,instances:g.projection.instances().map(describeInstance),...(g.node.viewport?{window:windowInfo(g)}:{})}))}:{})};
    },
    refresh(){
      const result=sparse?replaceDemand(app.demand({contractHash:contract.contractHash,presentation:true,windows:windowRequests()})):
        (()=>{const updates=replica.replace(app.snapshot());return {updates,collections:updateCollections(updates)};})();
      return {revision:replica.revision(),updates:rendererUpdates(result.updates),collections:result.collections};
    },
    invoke(mode,id,args){
      if(!["preview","apply"].includes(mode))throw new Error("Unknown presentation operation mode");
      const action=actions.get(id);
      if(!action||!visible(action.conditions))throw new Error("Unknown or currently hidden action "+String(id));
      const request=replica.request(action.operation.name,nativeBoundArguments(action.node,args,replica.value),mode);
      if(sparse)Object.assign(request,{response:"presentation",windows:windowRequests()});
      const result=app.invoke(mode,request);
      let updates=[],collections=[];
      if(mode==="apply"&&result.status==="applied"){
        if(sparse){
          if(result.baseRevision!==request.expectedRevision||result.baseStateHash!==request.expectedStateHash||
            result.revision!==request.expectedRevision+1||result.snapshot?.revision!==result.revision||result.snapshot.stateHash!==result.stateHash)
            throw new Error("Native presentation response base mismatch");
          ({updates,collections}=replaceDemand(result.snapshot));
        }else{updates=replica.applyDelta(result);collections=updateCollections(updates);}
      }
      const preview=mode==="preview"&&result.status==="ok"?
        replica.previewPatch(Object.fromEntries(result.changed.filter(c=>Object.hasOwn(c,"after")).map(c=>[c.field,c.after])),result.viewChanges??{}):[];
      return {result,updates:rendererUpdates(updates),preview:rendererUpdates(preview),collections,revision:replica.revision()};
    }
  });
}

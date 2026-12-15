// In-process presentation session shared by local renderer targets.
// Visibility is indexed from the compiler-owned tree; it is a UI property,
// not a substitute for the runtime's operation contracts.
import {createNativeAppReplica} from "./native-app-client.mjs";
import {createNativeKeyedProjection,nativeBoundArguments,nativeOccurrenceSlots} from "./native-keyed-presentation.mjs";
import {createNativeDemandProjection} from "./native-viewport.mjs";
export function createNativeLocalAppSession(app){
  const {contract}=app,collections=new Map();
  const replica=createNativeAppReplica(contract,app.snapshot(),{demand:id=>collections.get(id)?.projection.keys()??[]});
  const operations=new Map(contract.operations.map(o=>[o.name,o]));
  const actions=new Map(),nodes=new Map();
  function visit(node,ancestors){
    const conditions=node.when===undefined?ancestors:[...ancestors,node.when];
    nodes.set(node.id,{node,conditions});
    if(node.kind==="action")actions.set(node.id,{node,operation:operations.get(node.operation),conditions});
    if(node.kind==="repeat"){
      const projection=node.viewport?createNativeDemandProjection(node):createNativeKeyedProjection(node),group={projection,conditions,node};
      collections.set(node.id,group);
      if(node.viewport){
        group.size=Math.max(1,Math.ceil(node.viewport/(node.estimate+node.gap)));
        group.start=0;projection.replace(replica.value(node.binding));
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
  function demandWindow(id,start){
    const group=collections.get(id);
    if(!group?.node.viewport||!Number.isSafeInteger(start)||start<0)throw new Error("Invalid collection window");
    const {projection}=group,index=projection.index;
    const old=new Map(projection.instances().map(i=>[i.key,i]));
    group.start=Math.min(start,Math.max(0,index.count()-group.size));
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
  // Virtual membership arrays stay host-side. The native transport sends
  // just materialized instances, ordered window metadata and ordinary slots.
  function rendererUpdates(updates){
    return updates.filter(u=>!(u.slot==="items"&&collections.get(u.id)?.node.viewport)&&
      (u.slot==="items"||nodes.has(u.id)));
  }
  return Object.freeze({
    revision:replica.revision,
    value:replica.value,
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
    refresh(){const updates=replica.replace(app.snapshot()),collections=updateCollections(updates);return {revision:replica.revision(),updates:rendererUpdates(updates),collections};},
    invoke(mode,id,args){
      if(!["preview","apply"].includes(mode))throw new Error("Unknown presentation operation mode");
      const action=actions.get(id);
      if(!action||!visible(action.conditions))throw new Error("Unknown or currently hidden action "+String(id));
      const result=app.invoke(mode,replica.request(action.operation.name,nativeBoundArguments(action.node,args,replica.value),mode));
      const updates=mode==="apply"&&result.status==="applied"?replica.applyDelta(result):[];
      const collections=updateCollections(updates);
      const preview=mode==="preview"&&result.status==="ok"?
        replica.previewPatch(Object.fromEntries(result.changed.map(c=>[c.field,c.after])),result.viewChanges??{}):[];
      return {result,updates:rendererUpdates(updates),preview:rendererUpdates(preview),collections,revision:replica.revision()};
    }
  });
}

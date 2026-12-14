// In-process presentation session shared by local renderer targets.
// Visibility is indexed from the compiler-owned tree; it is a UI property,
// not a substitute for the runtime's operation contracts.
import {createNativeAppReplica} from "./native-app-client.mjs";
import {createNativeKeyedProjection,nativeBoundArguments,nativeOccurrenceSlots} from "./native-keyed-presentation.mjs";
export function createNativeLocalAppSession(app){
  const {contract}=app,replica=createNativeAppReplica(contract,app.snapshot());
  const operations=new Map(contract.operations.map(o=>[o.name,o]));
  const actions=new Map(),nodes=new Map(),collections=new Map();
  function visit(node,ancestors){
    const conditions=node.when===undefined?ancestors:[...ancestors,node.when];
    nodes.set(node.id,{node,conditions});
    if(node.kind==="action")actions.set(node.id,{node,operation:operations.get(node.operation),conditions});
    if(node.kind==="repeat"){
      const projection=createNativeKeyedProjection(node),group={projection,conditions};
      collections.set(node.id,group);
      projection.reconcile(replica.value(node.binding));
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
  function updateCollections(updates){
    const changes=[];
    for(const {id,slot,value} of updates){
      if(slot!=="items")continue;
      const {projection,conditions}=collections.get(id),old=new Map(projection.instances().map(i=>[i.key,i]));
      const change=projection.reconcile(value);
      for(const key of change.removed)for(const child of old.get(key).children)remove(child);
      for(const key of change.added)for(const child of projection.get(key).children)visit(child,conditions);
      changes.push({id,keys:change.keys,removed:change.removed,placements:change.placements,added:change.added.map(key=>describeInstance(projection.get(key)))});
    }
    return changes;
  }
  return Object.freeze({
    revision:replica.revision,
    value:replica.value,
    collectionInstances:id=>collections.get(id)?.projection.instances()??[],
    visible:id=>nodes.has(id)&&visible(nodes.get(id).conditions),
    actionVisible:id=>actions.has(id)&&visible(actions.get(id).conditions),
    describe(){
      return {presentation:contract.presentation,revision:replica.revision(),contractHash:contract.contractHash,
        operations:contract.operations.map(o=>({name:o.name,parameters:o.parameters,proven:proven.has(o.name)})),
        slots:contract.presentation.bindings.flatMap(({binding,targets})=>targets.filter(t=>!t.repeat).map(target=>({...target,value:replica.value(binding)}))),
        ...(collections.size?{collections:[...collections].map(([id,g])=>({id,instances:g.projection.instances().map(describeInstance)}))}:{})};
    },
    refresh(){const updates=replica.replace(app.snapshot()),collections=updateCollections(updates);return {revision:replica.revision(),updates,collections};},
    invoke(mode,id,args){
      if(!["preview","apply"].includes(mode))throw new Error("Unknown presentation operation mode");
      const action=actions.get(id);
      if(!action||!visible(action.conditions))throw new Error("Unknown or currently hidden action "+String(id));
      const result=app.invoke(mode,replica.request(action.operation.name,nativeBoundArguments(action.node,args,replica.value),mode));
      const updates=mode==="apply"&&result.status==="applied"?replica.applyDelta(result):[];
      const collections=updateCollections(updates);
      const preview=mode==="preview"&&result.status==="ok"?
        replica.previewPatch(Object.fromEntries(result.changed.map(c=>[c.field,c.after])),result.viewChanges??{}):[];
      return {result,updates,preview,collections,revision:replica.revision()};
    }
  });
}

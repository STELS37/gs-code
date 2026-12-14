// In-process presentation session shared by local renderer targets.
// Visibility is indexed from the compiler-owned tree; it is a UI property,
// not a substitute for the runtime's operation contracts.
import {createNativeAppReplica} from "./native-app-client.mjs";
export function createNativeLocalAppSession(app){
  const {contract}=app,replica=createNativeAppReplica(contract,app.snapshot());
  const operations=new Map(contract.operations.map(o=>[o.name,o]));
  const actions=new Map(),nodes=new Map();
  function visit(node,ancestors){
    const conditions=node.when===undefined?ancestors:[...ancestors,node.when];
    nodes.set(node.id,{node,conditions});
    if(node.kind==="action")actions.set(node.id,{operation:operations.get(node.operation),conditions});
    for(const child of node.children??[])visit(child,conditions);
  }
  for(const node of contract.presentation.children)visit(node,[]);
  const visible=conditions=>conditions.every(binding=>replica.value(binding)===true);
  const proven=new Set(contract.optimization.provenOperations);
  return Object.freeze({
    revision:replica.revision,
    value:replica.value,
    visible:id=>nodes.has(id)&&visible(nodes.get(id).conditions),
    actionVisible:id=>actions.has(id)&&visible(actions.get(id).conditions),
    describe(){
      return {presentation:contract.presentation,revision:replica.revision(),contractHash:contract.contractHash,
        operations:contract.operations.map(o=>({name:o.name,parameters:o.parameters,proven:proven.has(o.name)})),
        slots:contract.presentation.bindings.flatMap(({binding,targets})=>targets.map(target=>({...target,value:replica.value(binding)})))};
    },
    refresh(){const updates=replica.replace(app.snapshot());return {revision:replica.revision(),updates};},
    invoke(mode,id,args){
      if(!["preview","apply"].includes(mode))throw new Error("Unknown presentation operation mode");
      const action=actions.get(id);
      if(!action||!visible(action.conditions))throw new Error("Unknown or currently hidden action "+String(id));
      const result=app.invoke(mode,replica.request(action.operation.name,args,mode));
      const updates=mode==="apply"&&result.status==="applied"?replica.applyDelta(result):[];
      const preview=mode==="preview"&&result.status==="ok"?
        replica.previewPatch(Object.fromEntries(result.changed.map(c=>[c.field,c.after])),result.viewChanges??{}):[];
      return {result,updates,preview,revision:replica.revision()};
    }
  });
}

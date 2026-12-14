// Derived index of durable lifecycle evidence. Bindings describe the
// execution identity against which each task was last established, not
// merely the identity of the current journal head.
import {hashObject} from "./snapshot.mjs";
import {isNativeObjectHash} from "./native-program-codec.mjs";

export function nativeActiveGoalFingerprint(item,executions){
  const hashes=item.functions.map(name=>executions.get(name));
  if(!hashes.every(isNativeObjectHash))throw new Error("Missing active goal function execution identity");
  return hashObject(["gs-code/native-active-goal-execution-v1",item.taskId,hashes]);
}
export function createNativeActiveGoalIndex(){
  const byFunction=new Map(),byTask=new Map();
  function remove(item){
    if(!byTask.has(item.taskId))throw new Error("Missing active goal index entry");
    const hashes=byTask.get(item.taskId);
    for(let i=0;i<item.functions.length;i++){
      const name=item.functions[i],groups=byFunction.get(name),hash=hashes?.[i]??null,ids=groups?.get(hash);
      if(!ids?.delete(item.taskId))throw new Error("Missing active goal dependency");
      if(!ids.size)groups.delete(hash);
      if(!groups.size)byFunction.delete(name);
    }
    byTask.delete(item.taskId);
  }
  function add(item,executions){
    if(byTask.has(item.taskId))throw new Error("Duplicate active goal index entry");
    const hashes=executions?item.functions.map(name=>executions.get(name)):null;
    if(hashes&&!hashes.every(isNativeObjectHash))throw new Error("Missing active goal execution binding");
    byTask.set(item.taskId,hashes);
    for(let i=0;i<item.functions.length;i++){
      const name=item.functions[i],hash=hashes?.[i]??null;
      if(!byFunction.has(name))byFunction.set(name,new Map());
      const groups=byFunction.get(name);
      if(!groups.has(hash))groups.set(hash,new Set());
      groups.get(hash).add(item.taskId);
    }
  }
  function select(executions,excluded=new Set()){
    const ids=new Set();let groupsVisited=0,matchingGroups=0,edgesVisited=0;
    // Every matching group is skipped as a unit, regardless of the number
    // of tasks observing it. Unknown legacy bindings remain candidates.
    for(const [name,groups] of byFunction){
      const current=executions.get(name);
      for(const [expected,members] of groups){
        groupsVisited++;
        if(expected!==null&&expected===current){matchingGroups++;continue;}
        for(const id of members){edgesVisited++;if(!excluded.has(id))ids.add(id);}
      }
    }
    return {ids:[...ids].sort(),functionsVisited:byFunction.size,groupsVisited,matchingGroups,edgesVisited};
  }
  function forNames(names){
    const ids=new Set();
    for(const name of names)for(const members of byFunction.get(name)?.values()??[])
      for(const id of members)ids.add(id);
    return [...ids].sort();
  }
  return Object.freeze({add,remove,select,forNames,bound:id=>Array.isArray(byTask.get(id)),
    clear(){byFunction.clear();byTask.clear();}});
}

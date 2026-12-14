// A context is an authenticated projection of a committed program, not a
// replacement program or a proof of its contracts. All selected functions
// are reached through the original ordered Merkle index. Expressions use
// the same content-addressed objects as the compiler and storage adapters.
import {createNativeObjectReader,createNativeFunctionDirectory,isNativeObjectHash} from "./native-program-codec.mjs";
import {encodeNativeExpressionGraph} from "./native-expression-graph.mjs";
import {isNativeInvocation} from "./native-values.mjs";

const natural=n=>Number.isSafeInteger(n)&&n>=0;
const text=s=>typeof s==="string"&&s.length>0;
const fail=s=>{throw new Error("Native context "+s);};
const modes=["signatures","contracts","implementation"];
const schema="gs-code/native-context-v1";

export function createNativeContextQuery({nameOf,activeGoals}={}){
  // Only one immutable root's ordered name directory is retained. Neither
  // expression bodies nor function descriptors are kept between queries.
  let catalog;
  function read(row,options={},loadObject){
    const {names,indices,query,offset=0,limit=32,mode=names||indices?"implementation":"signatures",
      dependencyDepth=0,dependencyMode="contracts",knownObjects=[],transport=knownObjects?.length?"objects":"dag",includeActiveGoals=false}=options;
    if(!natural(offset)||!natural(limit)||!natural(dependencyDepth)||!modes.includes(mode)||!modes.includes(dependencyMode)||
      typeof includeActiveGoals!=="boolean"||names!==undefined&&(!Array.isArray(names)||!names.every(text))||
      indices!==undefined&&(!Array.isArray(indices)||!indices.every(natural))||
      query!==undefined&&typeof query!=="string"||
      [names,indices,query].filter(x=>x!==undefined).length>1||
      !Array.isArray(knownObjects)||!knownObjects.every(isNativeObjectHash)||
      !["dag","objects"].includes(transport)||transport==="dag"&&knownObjects.length)
      fail("invalid selection");
    const known=new Set(knownObjects),objects=new Map(),reader=createNativeObjectReader(loadObject);
    const get=(key,kind)=>reader.get(key,kind);
    const {root,count,range}=createNativeFunctionDirectory(row,reader);
    function directory(){
      if(catalog?.root===row.root)return catalog;
      const byName=new Map(),ordered=[];
      for(const [ordinal,key] of range(0,count)){
        const name=nameOf?.(key)??get(key,"function").name;
        if(!text(name)||byName.has(name))fail("invalid function name directory");
        const entry={ordinal,key,name};
        byName.set(name,entry);ordered.push(entry);
      }
      catalog={root:row.root,byName,ordered};return catalog;
    }
    function at(ordinal){
      if(ordinal>=count)fail("unknown function ordinal "+ordinal);
      const pair=range(ordinal,ordinal+1).next().value;
      if(!pair)fail("missing function ordinal");
      return {ordinal,key:pair[1]};
    }
    function byName(name){
      const entry=directory().byName.get(name);
      if(!entry)fail("unknown function "+name);
      return entry;
    }
    let selected,total;
    if(names!==undefined){
      const items=[...new Set(names)].map(byName).sort((a,b)=>a.ordinal-b.ordinal);
      total=items.length;selected=items.slice(offset,offset+limit);
    }else if(indices!==undefined){
      const items=[...new Set(indices)].sort((a,b)=>a-b);
      if(items.some(i=>i>=count))fail("unknown function ordinal");
      total=items.length;selected=items.slice(offset,offset+limit).map(at);
    }else if(query!==undefined){
      const needle=query.toLowerCase(),items=directory().ordered.filter(e=>e.name.toLowerCase().includes(needle));
      total=items.length;selected=items.slice(offset,offset+limit);
    }else{
      total=count;selected=[...range(Math.min(count,offset),Math.min(count,offset+limit))]
        .map(([ordinal,key])=>({ordinal,key}));
    }
    const queue=selected.map(e=>({...e,distance:0})),enqueued=new Set(queue.map(e=>e.key)),functions=[],deferred=new Set();
    let reusedObjects=0,expressionObjects=0;
    const emitted=new Set(),visited=new Set(),emittedRoots=new Set();
    // Walk canonical objects rather than expanding repeated tree paths.
    function scan(roots,emit,calls){
      if(emit)for(const key of roots)emittedRoots.add(key);
      const stack=roots.slice(),seen=new Set();
      while(stack.length){
        const key=stack.pop();
        if(seen.has(key))continue;
        seen.add(key);
        const node=get(key,"expression");
        if(!visited.has(key)){visited.add(key);expressionObjects++;}
        if(node.children!==undefined&&(!Array.isArray(node.children)||!node.children.every(isNativeObjectHash)))
          fail("invalid expression edges");
        if(calls&&isNativeInvocation(node)){
          if(!text(node.callee))fail("invalid invocation");
          calls.add(node.callee);
        }
        if(emit&&!emitted.has(key)){
          emitted.add(key);
          if(transport==="objects"){
            if(known.has(key))reusedObjects++;
            else objects.set(key,node);
          }
        }
        for(let n=(node.children?.length??0)-1;n>=0;n--)stack.push(node.children[n]);
      }
    }
    for(let i=0;i<queue.length;i++){
      const {key,ordinal,distance,name:expectedName}=queue[i],fn=get(key,"function");
      if(!text(fn.name)||expectedName!==undefined&&fn.name!==expectedName||
        !Array.isArray(fn.parameters)||!Array.isArray(fn.requires)||!Array.isArray(fn.ensures)||
        ![fn.body,...fn.requires,...fn.ensures].every(isNativeObjectHash))fail("invalid function descriptor");
      const view=distance===0?mode:dependencyMode,contracts=[...fn.requires,...fn.ensures],contractCalls=new Set();
      const contractsScanned=view!=="signatures"||distance<dependencyDepth;
      if(contractsScanned)scan(contracts,view!=="signatures",contractCalls);
      const calls=new Set(contractCalls),bodyScanned=view==="implementation"||distance<dependencyDepth;
      if(bodyScanned)scan([fn.body],view==="implementation",calls);
      const {kind,semanticHash,...descriptor}=fn;
      functions.push({ordinal,functionHash:key,semanticHash:semanticHash??key,distance,mode:view,...descriptor,
        ...(contractsScanned?{contractDependencies:[...contractCalls].sort()}:{}),
        ...(bodyScanned?{dependencies:[...calls].sort()}: {})});
      for(const name of [...calls].sort()){
        if(distance<dependencyDepth){
          const next=byName(name);
          if(!enqueued.has(next.key)){enqueued.add(next.key);queue.push({...next,distance:distance+1});}
        }else deferred.add(name);
      }
    }
    const selectedNames=new Set(functions.map(f=>f.name)),rootHashes=[...emittedRoots];
    const graph=transport==="dag"?encodeNativeExpressionGraph(rootHashes.map(key=>reader.expression(key).value)):undefined;
    return {schema,revision:row.revision,semanticHash:row.semanticHash,root:row.root,programSchema:root.schema,transport,
      functionCount:count,total,offset,remaining:Math.max(0,total-offset-selected.length),
      selected: selected.length,functions,...(graph?{graph,rootHashes}:{objects:[...objects]}),
      unexpandedDependencies:[...deferred].filter(n=>!selectedNames.has(n)).sort(),
      ...(includeActiveGoals?{goalEvidence:activeGoals?.(selectedNames,row)??{status:"unavailable"}}:{}),
      selection:{expressionObjects,reusedObjects,emittedObjects:graph?.nodes.length??objects.size}};
  }
  return Object.freeze({read,clear(){catalog=undefined;}});
}

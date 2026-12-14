// Exact sharing of canonical typed expression subgraphs between tasks.
// A record stores only new DAG vertices and references to prior canonical
// roots. An external reference always targets an actual inline definition,
// never an alias. Child edges remain topological; cross-record traversal
// follows expression dependencies, not a chain of historical aliases.
import {hashObject} from "./snapshot.mjs";
import {encodeNativeExpressionGraph,nativeExpressionObject} from "./native-expression-graph.mjs";

export const memoryExpressionSchema="gs-code/native-memory-expressions-v1";
const graphSchema="gs-code/native-expression-dag-v1";
const inline=value=>value!==null&&typeof value==="object"&&!Array.isArray(value);
const natural=n=>Number.isSafeInteger(n)&&n>=0;
const hash=s=>typeof s==="string"&&/^[a-f0-9]{64}$/.test(s);
const bytes=value=>Buffer.byteLength(JSON.stringify(value));
const fail=message=>{throw new Error("GS agent memory expressions "+message);};
const ref=(n,limit)=>natural(n)&&n<limit;
export const isPackedMemoryGoal=item=>Array.isArray(item)&&["t","g"].includes(item[0]);
function nodeFields(value){
  if(!inline(value)||typeof value.op!=="string"||typeof value.type!=="string"||
    Object.hasOwn(value,"args")||Object.hasOwn(value,"children")||Object.hasOwn(value,"kind"))
    fail("invalid typed node fields");
  return value;
}
function splitNode(node,limit){
  if(!inline(node))fail("invalid graph node");
  const {args,...fields}=node;
  nodeFields(fields);
  if(args!==undefined&&(!Array.isArray(args)||!args.every(n=>ref(n,limit))))
    fail("invalid local child reference");
  return {fields,args};
}
function makeNode(fields,children){
  return {tree:{...fields,...(children===undefined?{}:{args:children.map(n=>n.tree)})},
    key:hashObject(nativeExpressionObject(fields,children?.map(n=>n.key)))};
}
function graphNodes(graph){
  const nodes=[];
  for(let i=0;i<graph.nodes.length;i++){
    const {fields,args}=splitNode(graph.nodes[i],i);
    nodes.push(makeNode(fields,args?.map(n=>nodes[n])));
  }
  return nodes;
}
// Retain unknown or noncanonical historical representations verbatim.
// Canonical compiler graphs round-trip from their ordered roots without
// preserving an additional copy of every local graph ordinal.
function goalGraph(goal){
  if(!inline(goal)||typeof goal.function!=="string")return undefined;
  try{
    if(Object.hasOwn(goal,"graph")){
      const {graph,...metadata}=goal;
      if(graph?.schema!==graphSchema||!Array.isArray(graph.nodes)||!Array.isArray(graph.roots)||
        !graph.roots.length||!graph.roots.every(n=>ref(n,graph.nodes.length))||
        Object.keys(graph).length!==3)return undefined;
      const nodes=graphNodes(graph);
      const reconstructed=encodeNativeExpressionGraph(graph.roots.map(n=>nodes[n].tree));
      if(hashObject(reconstructed)!==hashObject(graph))return undefined;
      return {tag:"g",metadata,graph,nodes};
    }
    const {when,ensures,...metadata}=goal;
    if(!inline(when)||!Array.isArray(ensures)||!ensures.length||!ensures.every(inline))return undefined;
    const graph=encodeNativeExpressionGraph([when,...ensures]);
    return {tag:"t",metadata,graph,nodes:graphNodes(graph)};
  }catch{return undefined;}
}
function expandGoal(item,pool){
  if(!isPackedMemoryGoal(item)||item.length!==3)fail("invalid packed goal");
  const [tag,metadata,ids]=item;
  if(!inline(metadata)||typeof metadata.function!=="string"||
    ["when","ensures","graph"].some(k=>Object.hasOwn(metadata,k))||
    !Array.isArray(ids)||ids.length<2||!ids.every(n=>ref(n,pool.length)))
    fail("invalid packed goal plan");
  const roots=ids.map(n=>pool[n].tree);
  if(tag==="t"){const [when,...ensures]=roots;return {...metadata,when,ensures};}
  return {...metadata,graph:encodeNativeExpressionGraph(roots)};
}

export function createNativeMemoryExpressions(){
  let locations=new Map(),storedNodes=0,reusedNodes=0,pooledRecords=0,packedGoals=0;
  // A read context owns its bounded source cache. Weak keys ensure that a
  // decoded source DAG is released when that source payload is evicted.
  const contexts=new WeakMap();
  function contextState(context){
    let state=contexts.get(context);
    if(!state){state=new WeakMap();contexts.set(context,state);}
    return state;
  }
  function stateFor(payload,sequence,unpack,context){
    const states=contextState(context);
    let state=states.get(payload);
    if(!state){
      state={sequence,source:unpack(payload),raw:new Map(),resolved:[]};states.set(payload,state);
    }
    if(state.sequence!==sequence)fail("source sequence mismatch");
    return state;
  }
  function rawGoal(state,slot){
    if(!state.raw.has(slot))state.raw.set(slot,goalGraph(state.source.record.goals?.[slot]));
    return state.raw.get(slot);
  }
  function poolEntry(state,index){
    const entry=state.source.pool?.[index];
    if(!Array.isArray(entry)||entry.length<1||entry.length>2)fail("invalid expression pool entry");
    const [body,args]=entry;
    if(inline(body)){
      nodeFields(body);
      if(entry.length===2&&(!Array.isArray(args)||!args.every(n=>ref(n,index))))
        fail("invalid pool child reference");
      return {fields:body,args};
    }
    if(entry.length!==1||!Array.isArray(body)||body.length!==3||
      !natural(body[0])||body[0]<1||body[0]>=state.sequence||
      !(body[1]===-1||natural(body[1]))||!natural(body[2]))
      fail("invalid backward node reference");
    return {reference:body};
  }
  // Demand-resolve one canonical vertex. A reference to a previous pool
  // must name an inline node; every other step descends a child edge.
  // The explicit stack handles deep compact expression graphs without
  // recursive expansion or repeated deserialization of source records.
  function resolve(state,index,load,unpack,context){
    const stack=[{state,index,ready:false}];
    while(stack.length){
      const frame=stack.pop(),{state:s,index:i}=frame;
      if(s.resolved[i]!==undefined)continue;
      if(frame.ready){
        if(frame.target){
          const {state:prior,node}=frame.target;
          if(prior.resolved[node]===undefined)fail("unresolved source node");
          s.resolved[i]=prior.resolved[node];
        }else{
          s.resolved[i]=makeNode(frame.fields,frame.args?.map(n=>s.resolved[n]));
        }
        continue;
      }
      const entry=poolEntry(s,i);
      if(entry.reference){
        const [sequence,slot,node]=entry.reference,payload=load(sequence),prior=stateFor(payload,sequence,unpack,context);
        if(prior.source.record?.kind!=="task")fail("node source kind mismatch");
        if(slot!==-1){
          if(!inline(prior.source.record.goals?.[slot]))fail("node reference must address an inline goal");
          const goal=rawGoal(prior,slot);
          if(!goal||!ref(node,goal.nodes.length))fail("missing referenced node");
          s.resolved[i]=goal.nodes[node];continue;
        }
        if(!Array.isArray(prior.source.pool?.[node])||!inline(prior.source.pool[node][0]))
          fail("node reference must address inline fields");
        if(prior.resolved[node]!==undefined){s.resolved[i]=prior.resolved[node];continue;}
        stack.push({...frame,ready:true,target:{state:prior,node}},{state:prior,index:node,ready:false});
      }else{
        stack.push({...frame,ready:true,fields:entry.fields,args:entry.args});
        for(let n=(entry.args?.length??0)-1;n>=0;n--){
          const child=entry.args[n];
          if(s.resolved[child]===undefined)stack.push({state:s,index:child,ready:false});
        }
      }
    }
    return state.resolved[index];
  }
  function decodePool(payload,pool,sequence,load,unpack,context){
    if(!Array.isArray(pool)||!pool.length)fail("empty expression pool");
    const state=stateFor(payload,sequence,unpack,context);
    for(let n=0;n<pool.length;n++)resolve(state,n,load,unpack,context);
    return state.resolved;
  }
  function encode(record,baseRecord,logicalHash){
    if(record.kind!=="task")return undefined;
    const pool=[],byKey=new Map(),goals=[];
    let count=0;
    for(const goal of baseRecord.goals){
      if(!inline(goal)){goals.push(goal);continue;}
      const descriptor=goalGraph(goal);
      if(!descriptor){goals.push(goal);continue;}
      const {tag,metadata,graph,nodes}=descriptor,needed=new Set(),cuts=new Map();
      const stack=graph.roots.slice();
      // Cut the graph at the largest already available subexpressions.
      // No descendants of a reused root need a new local representation.
      while(stack.length){
        const i=stack.pop(),key=nodes[i].key;
        if(byKey.has(key)||needed.has(i))continue;
        needed.add(i);
        const location=locations.get(key),{fields,args}=splitNode(graph.nodes[i],i);
        if(location&&(args?.length||bytes([location])<bytes([fields]))){cuts.set(i,location);continue;}
        for(const n of args??[])stack.push(n);
      }
      for(let i=0;i<graph.nodes.length;i++){
        const key=nodes[i].key;
        if(!needed.has(i)||byKey.has(key))continue;
        const cut=cuts.get(i);
        if(cut)pool.push([cut]);
        else{
          const {fields,args}=splitNode(graph.nodes[i],i),children=args?.map(n=>byKey.get(nodes[n].key));
          if(children?.some(n=>n===undefined))fail("missing encoded child");
          pool.push([fields,...(children===undefined?[]:[children])]);
        }
        byKey.set(key,pool.length-1);
      }
      goals.push([tag,metadata,graph.roots.map(n=>byKey.get(nodes[n].key))]);count++;
    }
    if(!count||!pool.length)return undefined;
    // The caller chooses the economical encoding, then binds it to the
    // original logical hash and independently verifies before publication.
    return [memoryExpressionSchema,{...baseRecord,goals},logicalHash??"0".repeat(64),pool];
  }
  function observe(payload,source,logical,sequence,firstFragments,load,unpack,context){
    if(source.record.kind!=="task")return;
    if(source.pool){
      const pool=decodePool(payload,source.pool,sequence,load,unpack,context);
      pooledRecords++;packedGoals+=source.record.goals.filter(isPackedMemoryGoal).length;
      for(let n=0;n<source.pool.length;n++){
        if(!inline(source.pool[n][0])){reusedNodes++;continue;}
        storedNodes++;
        const key=pool[n].key;
        if(!locations.has(key))locations.set(key,[sequence,-1,n]);
      }
    }
    for(const slot of firstFragments){
      const item=source.record.goals[slot];
      if(!inline(item))continue;
      const descriptor=rawGoal(stateFor(payload,sequence,unpack,context),slot);
      if(!descriptor)continue;
      for(let n=0;n<descriptor.nodes.length;n++){
        storedNodes++;
        const key=descriptor.nodes[n].key;
        if(!locations.has(key))locations.set(key,[sequence,slot,n]);
      }
    }
  }
  function stats(){return {uniqueNodes:locations.size,storedNodes,reusedNodes,pooledRecords,packedGoals};}
  function reset(){locations.clear();storedNodes=reusedNodes=pooledRecords=packedGoals=0;}
  function restore(snapshot,summaries){
    reset();if(snapshot===undefined)return;
    const s=snapshot?.stats,entries=snapshot?.locations;
    if(!s||!Array.isArray(entries)||["uniqueNodes","storedNodes","reusedNodes","pooledRecords","packedGoals"].some(k=>!natural(s[k]))||
      s.uniqueNodes!==entries.length||s.uniqueNodes>s.storedNodes||s.pooledRecords>summaries.length)
      fail("invalid node index snapshot");
    const restored=new Map();
    for(const item of entries){
      if(!Array.isArray(item)||item.length!==4)fail("invalid node location");
      const [key,sequence,slot,node]=item,summary=summaries[sequence-1];
      if(!hash(key)||restored.has(key)||!natural(sequence)||sequence<1||summary?.kind!=="task"||
        !(slot===-1||natural(slot)&&slot<summary.goalCount)||!natural(node))fail("invalid node location");
      restored.set(key,[sequence,slot,node]);
    }
    locations=restored;({storedNodes,reusedNodes,pooledRecords,packedGoals}=s);
  }
  return Object.freeze({encode,decodePool,expandGoal,observe,stats,reset,restore,
    snapshot:()=>({stats:stats(),locations:[...locations].map(([key,location])=>[key,...location])})});
}

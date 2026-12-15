// Exact sharing of canonical typed expression subgraphs between tasks.
// A record stores only new DAG vertices and references to prior canonical
// roots. An external reference always targets an actual inline definition,
// never an alias. Child edges remain topological; cross-record traversal
// follows expression dependencies, not a chain of historical aliases.
import {hashObject} from "./snapshot.mjs";
import {createNativeHashTupleIndex} from "./native-program-index.mjs";
import {encodeNativeExpressionGraph,nativeExpressionObject} from "./native-expression-graph.mjs";

export const memoryExpressionSchema="gs-code/native-memory-expressions-v1";
export const memorySharedExpressionSchema="gs-code/native-memory-expressions-v2";
const graphSchema="gs-code/native-expression-dag-v1";
const inline=value=>value!==null&&typeof value==="object"&&!Array.isArray(value);
const natural=n=>Number.isSafeInteger(n)&&n>=0;
const hash=s=>typeof s==="string"&&/^[a-f0-9]{64}$/.test(s);
const bytes=value=>Buffer.byteLength(JSON.stringify(value));
const fail=message=>{throw new Error("GS agent memory expressions "+message);};
const ref=(n,limit)=>natural(n)&&n<limit;
export const isPackedMemoryFragment=item=>Array.isArray(item)&&["t","g","et","eg","dg"].includes(item[0]);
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
function graphDescriptor(graph,tag,metadata){
  try{
      if(graph?.schema!==graphSchema||!Array.isArray(graph.nodes)||!Array.isArray(graph.roots)||
        !graph.roots.length||!graph.roots.every(n=>ref(n,graph.nodes.length))||
        Object.keys(graph).length!==3)return undefined;
      const nodes=graphNodes(graph);
      const reconstructed=encodeNativeExpressionGraph(graph.roots.map(n=>nodes[n].tree));
      if(hashObject(reconstructed)!==hashObject(graph))return undefined;
      return {tag,metadata,graph,nodes};
  }catch{return undefined;}
}
function treeDescriptor(roots,tag,metadata){
  if(!roots.every(inline))return undefined;
  try{
    const graph=encodeNativeExpressionGraph(roots);
    return {tag,metadata,graph,nodes:graphNodes(graph)};
  }catch{return undefined;}
}
const fragmentItems=record=>record.kind==="task"?record.goals:record.kind==="handoff"?record.operations:undefined;
function fragmentGraph(item,kind){
  if(!inline(item))return undefined;
  if(kind==="task"){
    if(typeof item.function!=="string")return undefined;
    if(Object.hasOwn(item,"graph")){
      const {graph,...metadata}=item;
      return graphDescriptor(graph,"g",metadata);
    }
    const {when,ensures,...metadata}=item;
    if(!inline(when)||!Array.isArray(ensures)||!ensures.length)return undefined;
    return treeDescriptor([when,...ensures],"t",metadata);
  }
  if(kind==="handoff"&&item.kind==="replace-expression"&&typeof item.target?.function==="string"){
    const {expression,...metadata}=item;
    if(expression?.schema===graphSchema){
      if(expression.roots?.length!==1)return undefined;
      return graphDescriptor(expression,"eg",metadata);
    }
    return treeDescriptor([expression],"et",metadata);
  }
  if(kind==="handoff"&&item.kind==="declare-function"&&typeof item.target?.function==="string"&&inline(item.declaration)){
    const {graph,...declaration}=item.declaration;
    if(!natural(declaration.requiresCount)||graph?.roots?.length<=declaration.requiresCount)return undefined;
    return graphDescriptor(graph,"dg",{...item,declaration});
  }
}
function expandGoal(item,pool,kind){
  if(!isPackedMemoryFragment(item)||item.length!==3)fail("invalid packed fragment");
  const [tag,metadata,ids]=item;
  const task=kind==="task";
  if(!inline(metadata)||!Array.isArray(ids)||!ids.every(n=>ref(n,pool.length))||
    (task?(!["t","g"].includes(tag)||typeof metadata.function!=="string"||ids.length<2||
      ["when","ensures","graph"].some(k=>Object.hasOwn(metadata,k))):
      (kind!=="handoff"||typeof metadata.target?.function!=="string"||
        (tag==="dg"?(metadata.kind!=="declare-function"||metadata.target.section!=="declaration"||
          !inline(metadata.declaration)||Object.hasOwn(metadata.declaration,"graph")||
          !natural(metadata.declaration.requiresCount)||ids.length<=metadata.declaration.requiresCount):
          (!["et","eg"].includes(tag)||metadata.kind!=="replace-expression"||ids.length!==1||Object.hasOwn(metadata,"expression"))))))
    fail("invalid packed fragment plan");
  const roots=ids.map(n=>pool[n].tree);
  if(tag==="t"){const [when,...ensures]=roots;return {...metadata,when,ensures};}
  if(tag==="g")return {...metadata,graph:encodeNativeExpressionGraph(roots)};
  if(tag==="dg")return {...metadata,declaration:{...metadata.declaration,graph:encodeNativeExpressionGraph(roots)}};
  return {...metadata,expression:tag==="et"?roots[0]:encodeNativeExpressionGraph(roots)};
}

export function createNativeMemoryExpressions({programObjects,shareProgramExpressions=true}={}){
  let locations=createNativeHashTupleIndex(3),handoffSequences=new Set(),sharedShape,storedNodes=0,reusedNodes=0,pooledRecords=0,packedGoals=0,packedOperations=0,programReferences=0;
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
    if(!state.raw.has(slot))state.raw.set(slot,fragmentGraph(fragmentItems(state.source.record)?.[slot],state.source.record.kind));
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
    if(state.source.shared&&entry.length===1&&hash(body))return {programHash:body};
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
  function resolve(state,index,load,unpack,context,programProofs){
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
      if(entry.programHash){
        if(!programObjects||!natural(s.source.record.revision))fail("program expression source unavailable");
        // Publication already has the candidate's canonical DAG. When
        // every member of its closure is present in the validated program
        // prefix, its content identity proves the reference without an
        // additional physical read. Never apply this evidence to older
        // source records, recovered index locations, or ordinary reads.
        const proof=s===state?programProofs?.get(entry.programHash):undefined;
        if(proof?.revision===s.source.record.revision&&programObjects.verified(entry.programHash,proof.revision)){
          s.resolved[i]=proof.node;continue;
        }
        const tree=programObjects.resolve(entry.programHash,s.source.record.revision,context);
        if(!inline(tree))fail("missing shared program expression");
        s.resolved[i]={tree,key:entry.programHash};continue;
      }
      if(entry.reference){
        const [sequence,slot,node]=entry.reference,payload=load(sequence),prior=stateFor(payload,sequence,unpack,context);
        if(!fragmentItems(prior.source.record))fail("node source kind mismatch");
        if(!s.source.shared&&prior.source.record.kind!=="task")fail("node source kind mismatch");
        if(slot!==-1){
          if(!inline(fragmentItems(prior.source.record)?.[slot]))fail("node reference must address an inline goal or operation");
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
  function decodePool(payload,pool,sequence,load,unpack,context,programProofs){
    if(!Array.isArray(pool)||!pool.length)fail("empty expression pool");
    const state=stateFor(payload,sequence,unpack,context);
    for(let n=0;n<pool.length;n++)resolve(state,n,load,unpack,context,programProofs);
    return state.resolved;
  }
  function encode(record,baseRecord,logicalHash,programProofs){
    const items=fragmentItems(baseRecord);
    if(!items)return undefined;
    const pool=[],byKey=new Map(),goals=[];
    let count=0,shared=record.kind==="handoff";
    for(const goal of items){
      if(!inline(goal)){goals.push(goal);continue;}
      const descriptor=fragmentGraph(goal,record.kind);
      if(!descriptor){goals.push(goal);continue;}
      const {tag,metadata,graph,nodes}=descriptor,needed=new Set(),cuts=new Map();
      // Compute verified closure once in topological order, using the
      // canonical hashes already computed for encoding. No second object
      // index, no persistent witness cache, and no new trust in a derived
      // checkpoint.
      const verified=[];
      if(programProofs&&shareProgramExpressions&&programObjects?.verified)
        for(let i=0;i<nodes.length;i++)
          verified[i]=programObjects.verified(nodes[i].key,record.revision)&&
            (graph.nodes[i].args??[]).every(child=>verified[child]);
      const stack=graph.roots.slice();
      // Cut the graph at the largest already available subexpressions.
      // No descendants of a reused root need a new local representation.
      function demand(i,location){
        const key=nodes[i].key,{fields,args}=splitNode(graph.nodes[i],i);
        // Earlier materialized memory roots retain their shorter references.
        // Otherwise use the already committed program object by its identity.
        if(location&&(args?.length||bytes([location])<bytes([fields]))){cuts.set(i,location);return;}
        if(shareProgramExpressions&&programObjects?.has(key,record.revision)&&
          (args?.length||bytes([key])<bytes([fields]))){cuts.set(i,key);return;}
        for(const n of args??[])stack.push(n);
      }
      while(stack.length){
        if(!locations.usesShared||stack.length<8){
          const i=stack.pop();
          if(byKey.has(nodes[i].key)||needed.has(i))continue;
          needed.add(i);demand(i,locations.get(nodes[i].key));continue;
        }
        // Batch only the live demand frontier. Descendants of a reusable
        // root are never looked up just to fill an I/O batch.
        const frontier=[];
        while(stack.length&&frontier.length<4096){
          const i=stack.pop();
          if(byKey.has(nodes[i].key)||needed.has(i))continue;
          needed.add(i);frontier.push(i);
        }
        const found=locations.getMany(frontier.map(i=>nodes[i].key));
        for(let at=0;at<frontier.length;at++)demand(frontier[at],found[at]);
      }
      for(let i=0;i<graph.nodes.length;i++){
        const key=nodes[i].key;
        if(!needed.has(i)||byKey.has(key))continue;
        const cut=cuts.get(i);
        if(cut){
          pool.push([cut]);
          if(typeof cut==="string"){
            shared=true;
            if(verified[i])programProofs.set(cut,{revision:record.revision,node:nodes[i]});
          }else if(sharedShape?.isHandoff(cut[0])||handoffSequences.has(cut[0]))shared=true;
        }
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
    return [shared?memorySharedExpressionSchema:memoryExpressionSchema,
      {...baseRecord,[record.kind==="task"?"goals":"operations"]:goals},logicalHash??"0".repeat(64),pool];
  }
  function observe(payload,source,logical,sequence,firstFragments,load,unpack,context){
    const items=fragmentItems(source.record);
    if(!items)return;
    if(source.record.kind==="handoff")handoffSequences.add(sequence);
    if(source.pool){
      const pool=decodePool(payload,source.pool,sequence,load,unpack,context);
      pooledRecords++;
      const packed=items.filter(isPackedMemoryFragment).length;
      if(source.record.kind==="task")packedGoals+=packed;else packedOperations+=packed;
      for(let n=0;n<source.pool.length;n++){
        if(!inline(source.pool[n][0])){
          reusedNodes++;if(typeof source.pool[n][0]==="string")programReferences++;continue;
        }
        storedNodes++;
        const key=pool[n].key;
        locations.insert(key,[sequence,-1,n]);
      }
    }
    for(const slot of firstFragments){
      const item=items[slot];
      if(!inline(item))continue;
      const descriptor=rawGoal(stateFor(payload,sequence,unpack,context),slot);
      if(!descriptor)continue;
      for(let n=0;n<descriptor.nodes.length;n++){
        storedNodes++;
        const key=descriptor.nodes[n].key;
        locations.insert(key,[sequence,slot,n]);
      }
    }
  }
  function stats(){return {uniqueNodes:locations.size,storedNodes,reusedNodes,pooledRecords,packedGoals,packedOperations,programReferences};}
  function reset(){locations.clear();handoffSequences.clear();sharedShape=undefined;storedNodes=reusedNodes=pooledRecords=packedGoals=packedOperations=programReferences=0;}
  function restore(snapshot,summaries,shared,shape){
    reset();if(snapshot===undefined&&!shared)return;
    const s=snapshot?.stats,entries=snapshot?.locations,count=shared?.count??entries?.length;
    if(!s||(shared?entries!==undefined||shared.width!==3:!Array.isArray(entries))||
      ["uniqueNodes","storedNodes","reusedNodes","pooledRecords","packedGoals"].some(k=>!natural(s[k]))||
      s.uniqueNodes!==count||s.uniqueNodes>s.storedNodes||s.pooledRecords>summaries.length||
      !natural(s.packedOperations??0)||!natural(s.programReferences??0)||(s.programReferences??0)>s.reusedNodes)
      fail("invalid node index snapshot");
    const restored=createNativeHashTupleIndex(3);
    if(shared)restored.attachShared(shared);
    else for(const item of entries){
      if(!Array.isArray(item)||item.length!==4)fail("invalid node location");
      const [key,sequence,slot,node]=item,summary=summaries[sequence-1];
      if(!hash(key)||restored.has(key)||!natural(sequence)||sequence<1||!["task","handoff"].includes(summary?.kind)||
        !(slot===-1||natural(slot)&&slot<(summary.goalCount??summary.operationCount))||!natural(node))fail("invalid node location");
      restored.insert(key,[sequence,slot,node]);
    }
    locations=restored;
    if(shape){
      if(shape.records!==summaries.length||typeof shape.isHandoff!=="function")fail("invalid node summary shape");
      sharedShape=shape;
    }else{
      let sequence=0;
      for(const summary of summaries){sequence++;if(summary.kind==="handoff")handoffSequences.add(sequence);}
    }
    ({storedNodes,reusedNodes,pooledRecords,packedGoals}=s);
    packedOperations=s.packedOperations??0;programReferences=s.programReferences??0;
  }
  return Object.freeze({encode,decodePool,expandGoal,observe,stats,reset,restore,
    indexStorage:()=>locations.stats(),
    sortedSnapshot:()=>({stats:stats(),locations:locations.sortedSource()}),
    snapshot:()=>({stats:stats(),locations:Array.from(locations,([key,location])=>[key,...location])})});
}

import {createDataflowQueue} from "./native-dataflow.mjs";
import {compileNativePresentation} from "./native-presentation.mjs";
import {nativeTypes,encodeNativeValue,nativeEqual} from "./native-values.mjs";
// A read-only semantic graph derived from the same typed expression IR as
// native state. Only changed values invalidate their direct consumers.
import {parseNativeStateSource,validateNativeExpression,nativeArguments,evaluateNative} from "./native-language.mjs";
import {compileNativeState} from "./native-state.mjs";
import {hashObject} from "./snapshot.mjs";
import {planNativeSequenceDelta} from "./native-sequence-delta.mjs";
import {persistentNativeSequence} from "./native-persistent-sequence.mjs";
const retain=value=>Array.isArray(value)?persistentNativeSequence(value):value;

const plans=new WeakMap();
const validName=name=>typeof name==="string"&&/^[A-Za-z_][A-Za-z_0-9]*$/.test(name);
const isObject=x=>x!==null&&typeof x==="object"&&!Array.isArray(x);
const encoded=x=>encodeNativeValue(x);
const fail=message=>{throw new Error("GS projection "+message);};
const freeze=x=>{
  if(x&&typeof x==="object"&&!Object.isFrozen(x)){for(const v of Object.values(x))freeze(v);Object.freeze(x);}
  return x;
};
function references(expression,result){
  if(expression.op==="var")result.add(expression.name);
  for(const child of expression.args??[])references(child,result);
}
export function compileNativeApplicationModel(input){
  if(typeof input==="string")input=input.trimStart().startsWith("{")?JSON.parse(input):parseNativeStateSource(input,{withViews:true});
  let stateInput=input,views=[],presentation;
  if(isObject(input)&&(Object.hasOwn(input,"views")||Object.hasOwn(input,"presentation"))){
    const {views:declarations=[],presentation:layout,...rest}=input;
    views=declarations;presentation=layout;stateInput=rest;
  }
  const state=compileNativeState(stateInput),graph=compileNativeProjection(state,views);
  return {state,graph,presentation:compileNativePresentation(state,graph,presentation)};
}
export function compileNativeProjection(state,declarations){
  const model=compileNativeState(state);
  if(!Array.isArray(declarations))fail("expected view declarations array");
  const fields=model.fields,bindings=new Map(fields.map(f=>["state."+f.name,f.type])),raw=new Map();
  for(const view of declarations){
    if(!isObject(view)||Object.keys(view).length!==3||!Object.hasOwn(view,"expression")||
      !validName(view.name)||!nativeTypes.includes(view.type)||raw.has(view.name))
      fail("invalid or duplicate view declaration");
    raw.set(view.name,view);bindings.set("view."+view.name,view.type);
  }
  const nodes=new Map(),consumers=new Map(),indegree=new Map();
  for(const name of [...raw.keys()].sort()){
    const item=raw.get(name),expression=validateNativeExpression(item.expression,bindings,item.type);
    const refs=new Set();references(expression,refs);
    const dependencies=[...refs].sort(),key="view."+name;
    const descriptor={name,type:item.type,dependencies,semanticHash:hashObject([item.type,expression])};
    nodes.set(key,{key,expression,descriptor});
    let pending=0;
    for(const dependency of dependencies){
      if(!consumers.has(dependency))consumers.set(dependency,[]);
      consumers.get(dependency).push(key);
      if(dependency.startsWith("view."))pending++;
    }
    indegree.set(key,pending);
  }
  const ready=[...nodes.keys()].filter(key=>indegree.get(key)===0),ordered=[];
  for(let i=0;i<ready.length;i++){
    const key=ready[i],node=nodes.get(key);ordered.push(node);
    for(const next of consumers.get(key)??[]){
      const remaining=indegree.get(next)-1;indegree.set(next,remaining);
      if(remaining===0)ready.push(next);
    }
  }
  if(ordered.length!==nodes.size)fail("cyclic view dependency");
  const rank=new Map(ordered.map((node,i)=>[node.key,i]));
  const graph=freeze({schema:"gs-code/native-projection-v1",modelHash:model.modelHash,
    views:ordered.map(node=>node.descriptor)});
  plans.set(graph,{fields,nodes,consumers,ordered,rank});
  return graph;
}
export function createNativeProjection(graph,initialState){
  const plan=plans.get(graph);
  if(!plan)fail("expected compiler-owned projection graph");
  const {fields,nodes,consumers,ordered,rank}=plan,fieldMap=new Map(fields.map(f=>[f.name,f]));
  const values=new Map([...nativeArguments({parameters:fields},initialState,{persistentSequences:true})].map(([name,value])=>["state."+name,value]));
  for(const node of ordered)values.set(node.key,retain(evaluateNative(node.expression,values)));
  function propagate(patch,commit,{compactSequences=false}={}){
    if(!isObject(patch))fail("expected state patch");
    const parameters=Object.keys(patch).map(name=>{
      const field=fieldMap.get(name);if(!field)fail("unknown state field "+name);return field;
    });
    const next=new Map(),queue=createDataflowQueue(rank),stateChanges=[],viewChanges=[],sequenceChanges=[];
    const env={get:key=>next.has(key)?next.get(key):values.get(key)};
    const enqueue=key=>{
      for(const consumer of consumers.get(key)??[])queue.add(consumer);
    };
    for(const [name,value] of nativeArguments({parameters},patch,{persistentSequences:true})){
      const key="state."+name;
      if(nativeEqual(values.get(key),value))continue;
      next.set(key,value);stateChanges.push([name,encoded(value)]);enqueue(key);
    }
    let evaluated=0;
    while(queue.size){
      const key=queue.pop(),node=nodes.get(key),value=retain(evaluateNative(node.expression,env));
      evaluated++;
      if(nativeEqual(values.get(key),value))continue;
      const sequence=compactSequences&&node.descriptor.type==="ints"?planNativeSequenceDelta(values.get(key),value):null;
      next.set(key,value);
      if(sequence)sequenceChanges.push([node.descriptor.name,sequence]);
      else viewChanges.push([node.descriptor.name,encoded(value)]);
      enqueue(key);
    }
    if(commit)for(const [key,value] of next)values.set(key,value);
    return {state:Object.fromEntries(stateChanges),views:Object.fromEntries(viewChanges),
      ...(sequenceChanges.length?{sequences:Object.fromEntries(sequenceChanges)}:{}),
      evaluated,reused:ordered.length-evaluated};
  }
  return Object.freeze({
    snapshot:()=>Object.fromEntries(ordered.map(node=>[node.descriptor.name,encoded(values.get(node.key))])),
    preview:patch=>propagate(patch,false),
    apply:(patch,options)=>propagate(patch,true,options)
  });
}

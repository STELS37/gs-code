import {createDataflowQueue} from "./native-relations.mjs";
import {compileNativePresentation} from "./native-presentation.mjs";
import {isNativeType,encodeNativeValue,nativeEqual,nativeRecordValueObject,nativeGenericSequenceType,nativeCollectionAt,nativeSequenceElementType} from "./native-values.mjs";
// A read-only semantic graph derived from the same typed expression IR as
// native state. Only changed values invalidate their direct consumers.
import {parseNativeStateSource,validateNativeExpression,nativeArguments,evaluateNative} from "./native-language.mjs";
import {compileNativeState} from "./native-state.mjs";
import {isNativeApplicationComposition,linkNativeApplicationComposition} from "./native-application-composition.mjs";
import {hashObject,createCanonicalFragmentCache} from "./snapshot.mjs";
import {isDeepStrictEqual} from "node:util";
import {planNativeSequenceDelta,planNativeValueDelta,nativeRecursiveDeltaType} from "./native-sequence-delta.mjs";
import {persistentNativeSequence,isNativeSequence} from "./native-persistent-sequence.mjs";
import {createNativeValueObservations,visitNativeValueObjects} from "./native-read-observation.mjs";
import {nativeResources,nativeResourceClient} from "./native-resources.mjs";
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
const applicationSourceReceipts=new WeakMap();
export function nativeApplicationSourceCompilationStats(model){
  const stats=applicationSourceReceipts.get(model)?.stats;
  return stats?{...stats}:undefined;
}
export function compileNativeApplicationModel(input,{prior,retainSource=false}={}){
  if(typeof input==="string")input=input.trimStart().startsWith("{")?JSON.parse(input):parseNativeStateSource(input,{withViews:true});
  let composition;
  if(isNativeApplicationComposition(input)){
    const linked=linkNativeApplicationComposition(input);
    input=linked.model;composition=freeze(linked.composition);
  }
  let stateInput=input,views=[],presentation;
  if(isObject(input)&&(Object.hasOwn(input,"views")||Object.hasOwn(input,"presentation"))){
    const {views:declarations=[],presentation:layout,...rest}=input;
    views=declarations;presentation=layout;stateInput=rest;
  }
  const old=applicationSourceReceipts.get(prior),fragments=retainSource||old?old?.fragments??createCanonicalFragmentCache():undefined,
    retain=!!fragments?.immutable(input);
  // Destructuring above makes a new wrapper; its children are the
  // admitted immutable authoring data. Do not freeze external inputs.
  if(retain&&stateInput!==input)Object.freeze(stateInput);
  const priorState=old?.state??prior;
  const state=compileNativeState(stateInput,{prior:retain?priorState:undefined,retainSource:retain}),
    graphReused=!!(retain&&old&&old.state===state&&isDeepStrictEqual(old.views,views)),
    graph=graphReused?old.graph:compileNativeProjection(state,views),
    presentationReused=!!(graphReused&&isDeepStrictEqual(old.layout,presentation)),
    layout=presentationReused?old.presentation:compileNativePresentation(state,graph,presentation);
  const model={state,graph,presentation:layout,...(composition?{composition}:{})};
  if(retain)applicationSourceReceipts.set(model,{state,graph,presentation:layout,views,layout:presentation,fragments,
    stats:{stateReused:state===priorState,graphReused,presentationReused}});
  return model;
}
export function compileNativeProjection(state,declarations){
  const model=compileNativeState(state);
  if(!Array.isArray(declarations))fail("expected view declarations array");
  const fields=model.fields,bindings=new Map(fields.map(f=>["state."+f.name,f.type])),raw=new Map();
  for(const view of declarations){
    if(!isObject(view)||Object.keys(view).length!==3||!Object.hasOwn(view,"expression")||
      !validName(view.name)||!isNativeType(view.type)||raw.has(view.name))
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
export function createNativeProjection(graph,initialState,{resources=nativeResources,maxObservationBytes}={}){
  const plan=plans.get(graph);
  if(!plan)fail("expected compiler-owned projection graph");
  const {fields,nodes,consumers,ordered,rank}=plan,fieldMap=new Map(fields.map(f=>[f.name,f]));
  const values=new Map([...nativeArguments({parameters:fields},initialState,{persistentSequences:true})].map(([name,value])=>["state."+name,value]));
  if(maxObservationBytes!==undefined&&(!Number.isSafeInteger(maxObservationBytes)||maxObservationBytes<0))
    fail("invalid observation budget");
  const budget=Math.min(maxObservationBytes??Number.MAX_SAFE_INTEGER,resources===false?Number.MAX_SAFE_INTEGER:resources.budget()),
    perView=Math.min(budget,64*1024),facts=new Map();
  let retainedBytes=0,evicted=0,closed=false;
  const observations=createNativeValueObservations({maxBytes:perView});
  function forget(key,eviction=false){
    const prior=facts.get(key);if(!prior)return;
    facts.delete(key);retainedBytes-=prior.bytes;if(eviction)evicted++;
  }
  const resource=nativeResourceClient(resources,"projection-read-observations",target=>{
    while(retainedBytes>target&&facts.size)forget(facts.keys().next().value,true);
    return retainedBytes;
  });
  function remember(key,record){
    forget(key);
    if(record&&record.bytes<=budget){
      while(retainedBytes+record.bytes>budget&&facts.size)forget(facts.keys().next().value,true);
      facts.set(key,record);retainedBytes+=record.bytes;
    }
    resource.update(retainedBytes);
  }
  // Observe exact paths through typed products and sequences. A
  // scalar read consumes its value; a structural field selection only
  // exposes a new alias until something actually reads its contents.
  const structural=value=>isNativeSequence(value)||nativeRecordValueObject(value)||Boolean(nativeGenericSequenceType(value));
  function evaluate(node,env){
    if(!perView||!node.descriptor.dependencies.length)return {value:retain(evaluateNative(node.expression,env))};
    const reads=new Map(),byValue=new Map();
    let bytes=96,transient=0,collapsed=false;
    function checkBudget(){
      if(bytes+transient<=perView)return true;
      collapsed=true;reads.clear();byValue.clear();return false;
    }
    function bind(value,trace,path){
      if(collapsed||!structural(value)||trace.whole)return;
      let aliases=byValue.get(value);
      if(!aliases){aliases=[];byValue.set(value,aliases);}
      const key=JSON.stringify(path);
      if(aliases.some(a=>a.trace===trace&&a.key===key))return;
      transient+=40+2*key.length;
      if(checkBudget())aliases.push({trace,path,key});
    }
    function update(trace,apply){
      if(collapsed||trace.whole)return;
      const prior=trace.bytes;apply();bytes+=trace.bytes-prior;checkBudget();
    }
    const binding={get(key){
      const value=env.get(key);
      if(collapsed||reads.has(key))return value;
      const trace=structural(value)?observations.create():null;
      bytes+=64+2*key.length+(trace?.bytes??0);
      if(!checkBudget())return value;
      reads.set(key,trace);
      if(trace)bind(value,trace,[]);
      return value;
    }};
    // A result/strict consumer may contain aliases at arbitrary
    // structural depth. A complete alias covers its descendants.
    function consume(value){
      visitNativeValueObjects(value,object=>{
        if(collapsed)return false;
        const aliases=byValue.get(object);
        if(!aliases)return;
        for(const {trace,path} of aliases)update(trace,()=>observations.whole(trace,path));
        return false;
      });
    }
    const memo={observe(op,args){
      if(collapsed)return;
      const value=args[0],aliases=byValue.get(value);
      if(op==="record"||op==="seq")return;
      if(op==="field"){
        // A constructed record may itself have no provenance; its
        // structural children still retain their original identities.
        if(!aliases||!nativeRecordValueObject(value))return;
        const child=value[args[1]];
        for(const {trace,path} of aliases.slice()){
          const selected=[...path,args[1]];
          if(structural(child))bind(child,trace,selected);
          else update(trace,()=>observations.whole(trace,selected));
        }
        return;
      }
      if(op==="seq_len"){
        if(aliases&&nativeGenericSequenceType(value))
          for(const {trace,path} of aliases)update(trace,()=>observations.length(trace,path));
        return;
      }
      if(op==="seq_get"){
        if(!aliases||!nativeGenericSequenceType(value))return;
        const index=Number(args[1]);
        if(!Number.isSafeInteger(index)||index<0||index>=4294967295)return;
        for(const {trace,path} of aliases.slice()){
          const selected=[...path,index];
          update(trace,()=>observations.presence(trace,selected));
          if(index<value.values.length){
            const child=nativeCollectionAt(value,index);
            if(structural(child))bind(child,trace,selected);
            else update(trace,()=>observations.whole(trace,selected));
          }
        }
        return;
      }
      if((op==="ints_len"||op==="ints_get")&&aliases&&isNativeSequence(value)){
        for(const {trace,path} of aliases)update(trace,()=>observations.integer(trace,path,value,op,args));
        return;
      }
      // Generic concat/set/filter and other full-value operators are
      // conservative unless their structural read law is established.
      for(const arg of args)consume(arg);
    }};
    const value=retain(evaluateNative(node.expression,binding,new Map(),memo));
    if(collapsed)return {value};
    consume(value);
    if(collapsed)return {value};
    const useful=reads.size<node.descriptor.dependencies.length||[...reads.values()].some(trace=>trace&&!trace.whole);
    return {value,record:useful?{reads,bytes}:undefined};
  }
  function valid(record,next){
    for(const [key,trace] of record.reads){
      if(!next.has(key))continue;
      if(!trace||!observations.valid(trace,values.get(key),next.get(key)))return false;
    }
    return true;
  }
  try{
    for(const node of ordered){
      const {value,record}=evaluate(node,values);values.set(node.key,value);
      if(record)remember(node.key,record);
    }
  }catch(error){facts.clear();resource.close();throw error;}
  function propagate(patch,commit,{compactSequences=false,compactValues=false,output=true,viewNames}={}){
    if(closed)fail("projection closed");
    if(!isObject(patch))fail("expected state patch");
    const parameters=Object.keys(patch).map(name=>{
      const field=fieldMap.get(name);if(!field)fail("unknown state field "+name);return field;
    });
    const next=new Map(),stagedFacts=new Set(),queue=createDataflowQueue(rank),stateChanges=[],viewChanges=[],sequenceChanges=[],valueChanges=[];
    const env={get:key=>next.has(key)?next.get(key):values.get(key)};
    const enqueue=key=>{
      for(const consumer of consumers.get(key)??[])queue.add(consumer);
    };
    for(const [name,value] of nativeArguments({parameters},patch,{persistentSequences:true})){
      const key="state."+name;
      if(nativeEqual(values.get(key),value))continue;
      next.set(key,value);if(output)stateChanges.push([name,encoded(value)]);enqueue(key);
    }
    let evaluated=0,observationReuses=0;
    try{
      while(queue.size){
        const key=queue.pop(),node=nodes.get(key),prior=facts.get(key);
        if(prior&&valid(prior,next)){
          observationReuses++;
          if(commit){facts.delete(key);facts.set(key,prior);}
          continue;
        }
        const {value,record}=evaluate(node,env);
        if(commit){
          // Facts are reconstructible. Admit each speculative record
          // to the same bounded table immediately, rather than retain
          // a second unaccounted table until the transaction finishes.
          stagedFacts.add(key);remember(key,record);
        }
        evaluated++;
        if(nativeEqual(values.get(key),value))continue;
        if(output&&(!viewNames||viewNames.has(node.descriptor.name))){
          const type=node.descriptor.type,recursive=compactValues&&nativeRecursiveDeltaType(type);
          const patch=recursive?planNativeValueDelta(values.get(key),value,{type,typed:true}):null;
          const sequence=!recursive&&compactSequences&&nativeSequenceElementType(type)?planNativeSequenceDelta(values.get(key),value,{type}):null;
          if(patch)valueChanges.push([node.descriptor.name,patch]);
          else if(sequence)sequenceChanges.push([node.descriptor.name,sequence]);
          else viewChanges.push([node.descriptor.name,encoded(value)]);
        }
        next.set(key,value);
        enqueue(key);
      }
    }catch(error){
      // The committed values remain untouched. Drop speculative facts;
      // losing old disposable records is preferable to retaining a
      // dependency from a state that never became visible.
      if(commit){
        for(const key of stagedFacts)forget(key);
        resource.update(retainedBytes);
      }
      throw error;
    }
    if(commit)for(const [key,value] of next)values.set(key,value);
    return {state:Object.fromEntries(stateChanges),views:Object.fromEntries(viewChanges),
      ...(sequenceChanges.length?{sequences:Object.fromEntries(sequenceChanges)}:{}),
      ...(valueChanges.length?{values:Object.fromEntries(valueChanges)}:{}),
      evaluated,reused:ordered.length-evaluated,...(observationReuses?{observationReuses}:{})};
  }
  return Object.freeze({
    snapshot:()=>Object.fromEntries(ordered.map(node=>[node.descriptor.name,encoded(values.get(node.key))])),
    typedValue:binding=>values.get(binding),
    preview:(patch,options)=>propagate(patch,false,options),
    apply:(patch,options)=>propagate(patch,true,options),
    observations:()=>({retainedViews:facts.size,estimatedBytes:retainedBytes,evictions:evicted}),
    close(){if(!closed){closed=true;facts.clear();values.clear();retainedBytes=0;resource.close();}}
  });
}

// Read-only, immutable state sources can evaluate the same compiled graph
// on demand. Eager transactional projection and cold checkpoint reading
// deliberately share the expression IR and interpreter.
export function createNativeProjectionReader(graph,readField){
  const plan=plans.get(graph);
  if(!plan||typeof readField!=="function")fail("expected compiler-owned projection graph and field reader");
  const fields=new Set(plan.fields.map(f=>"state."+f.name)),values=new Map();
  let admittedFields=0,evaluatedViews=0,closed=false;
  function typedValue(key){
    if(closed)fail("projection reader closed");
    if(values.has(key))return values.get(key);
    let value;
    if(fields.has(key)){value=readField(key.slice(6));admittedFields++;}
    else{
      const node=plan.nodes.get(key);
      if(!node)fail("unknown binding "+key);
      value=retain(evaluateNative(node.expression,{get:typedValue}));
      evaluatedViews++;
    }
    values.set(key,value);return value;
  }
  return Object.freeze({typedValue,metrics:()=>({admittedFields,evaluatedViews}),
    close(){closed=true;values.clear();}});
}

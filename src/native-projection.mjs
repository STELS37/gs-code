import { createDataflowQueue } from "./native-relations.mjs";
import { isNativeType, encodeNativeValue, nativeEqual, nativeRecordValueObject, nativeGenericSequenceType, nativeCollectionAt, nativeSequenceElementType, nativeRecordType } from "./native-values.mjs";
import { parseNativeStateSource, validateNativeExpression, nativeArguments, evaluateNative, parseNativeExpression, compileNativeComposition } from "./native-language.mjs";
import { compileNativeState, exportNativeStateModel, nativeStateInitial } from "./native-state.mjs";
import { hashObject, createCanonicalFragmentCache } from "./snapshot.mjs";
import { isDeepStrictEqual } from "node:util";
import { planNativeSequenceDelta, planNativeValueDelta, nativeRecursiveDeltaType, createNativeValueObservations, visitNativeValueObjects } from "./native-sequence-demand.mjs";
import { persistentNativeSequence, isNativeSequence } from "./native-persistent-sequence.mjs";
import { nativeResources, nativeResourceClient } from "./native-resources.mjs";
import { mapNativeExpressionGraph, shareNativeExpressionRoots, nativeExpressionObjectHash, encodeNativeExpressionGraph, nativeExpressionGraphStats } from "./native-expression-graph.mjs";
import { nativeAffineDefinitions, nativeAffineTransitionPower, nativeAffineRowExpression, sameNativeAffineRow } from "./native-polynomial.mjs";
import { getHeapStatistics } from "node:v8";
import { nativeLazyOperators } from "./native-semantics.mjs";
import { gridDefaults, layoutKernelHash } from "./native-layout.mjs";
import { vectorCoordinateKeys, vectorKinds, vectorKernelHash } from "./native-vector.mjs";
import { semanticHash as curveKernelHash } from "../scripts/legacy-archive/generated/native-curve.mjs";
import { semanticHash as pathKernelHash } from "../scripts/legacy-archive/generated/native-path.mjs";
import { pathFillRules } from "./native-path.mjs";
import { motionEasings, motionKernelHash } from "./native-motion.mjs";
import { affineSlots, affineKernelHash } from "./native-affine.mjs";
import { gradientSlots, materialKernelHash, rgbColor } from "./native-material.mjs";

// A read-only semantic graph derived from the same typed expression IR as
// native state. Only changed values invalidate their direct consumers.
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

// --- Merged from src/native-projection.mjs (GS-CODE-RETIRE-ROOT-MJS-MASS-CLUSTER-R13) ---
// Link application declarations, not transport adapters. Resource identity
// is explicit; equal types or names alone never imply shared business state.

export const nativeApplicationCompositionSchema="gs-code/native-application-composition-v3";
const legacyCompositionSchema="gs-code/native-application-composition-v1",previousCompositionSchema="gs-code/native-application-composition-v2";
export const isNativeApplicationComposition=input=>[nativeApplicationCompositionSchema,previousCompositionSchema,legacyCompositionSchema].includes(input?.schema);
const stateSchema="gs-code/native-state-v1";
const object=x=>x!==null&&typeof x==="object"&&!Array.isArray(x);
const own=(x,k)=>Object.hasOwn(x,k);
const _r13g1_validName=x=>typeof x==="string"&&/^[A-Za-z_][A-Za-z_0-9]*$/.test(x);
const _r13g1_fail=m=>{throw new Error("GS application composition: "+m);};
function shape(value,required,optional=[]){
  if(!object(value)||required.some(k=>!own(value,k))||Object.keys(value).some(k=>!required.includes(k)&&!optional.includes(k)))_r13g1_fail("invalid declaration");
}
const list=(value,label)=>{if(!Array.isArray(value))_r13g1_fail("expected "+label+" array");return value;};
const ordered=map=>[...map].sort(([a],[b])=>a<b?-1:a>b?1:0);
const variable=(name,type)=>({op:"var",name,type});
const qualified=(component,name)=>component+"__"+name;
function rewrite(roots,substitute){
  return shareNativeExpressionRoots(mapNativeExpressionGraph(roots,(node,args)=>{
    if(node.op==="var"){
      const value=substitute(node);
      if(value===undefined)_r13g1_fail("unavailable binding "+node.name);
      return value;
    }
    return args===undefined?node:{...node,args};
  }));
}
function conjunction(terms){
  let level=terms;
  while(level.length>1){
    const next=[];
    for(let i=0;i<level.length;i+=2)next.push(i+1<level.length?{op:"and",type:"bool",args:[level[i],level[i+1]]}:level[i]);
    level=next;
  }
  return level;
}
function unique(expressions){
  const result=[],seen=new Set();
  for(const expression of expressions){
    const key=nativeExpressionObjectHash(expression);
    if(!seen.has(key)){seen.add(key);result.push(expression);}
  }
  return result;
}
// A simultaneous relation has a single allocator for computed values,
// independent of how many times a caller invokes that relation.
function flowBindings(){
  const locals=[],byExpression=new Map();
  function bind(value){
    if(value.op==="literal"||value.op==="var")return value;
    const key=nativeExpressionObjectHash(value),prior=byExpression.get(key);
    if(prior)return prior;
    const name="v"+locals.length,result=variable("local."+name,value.type);
    locals.push({name,type:value.type,expression:value});byExpression.set(key,result);
    return result;
  }
  return {locals,bind};
}
function lowerFlowStep(op,actuals,current,bind,facts,factsByField){
  const bound=rewrite(actuals,node=>node.name.startsWith("before.")?current.get(node.name.slice(7)):node).map(bind);
  const argumentValues=new Map(op.parameters.map((p,i)=>["arg."+p.name,bound[i]])),localValues=new Map();
  const read=node=>node.name.startsWith("before.")?current.get(node.name.slice(7)):
    node.name.startsWith("local.")?localValues.get(node.name):argumentValues.get(node.name);
  for(const local of op.locals??[])
    localValues.set("local."+local.name,bind(rewrite([local.expression],read)[0]));
  const guards=rewrite(op.requires,read),outputs=rewrite(op.updates.map(u=>u.expression),read).map(bind),
    patch=new Map(),affected=new Set();
  for(let i=0;i<op.updates.length;i++){
    const field=op.updates[i].field;
    patch.set(field,outputs[i]);
    for(const index of factsByField.get(field)??[])affected.add(index);
  }
  const next=field=>patch.get(field)??current.get(field);
  for(const i of [...affected].sort((a,b)=>a-b))
    guards.push(rewrite([facts[i]],node=>next(node.name.slice(7)))[0]);
  guards.push(...rewrite(op.ensures,node=>node.name.startsWith("after.")?next(node.name.slice(6)):read(node)));
  return {guards,patch};
}
const comparisons=new Set(["eq","ne","lt","lte","gt","gte"]);
const inverseComparison={eq:"ne",ne:"eq",lt:"gte",lte:"gt",gt:"lte",gte:"lt"};
function constantComparison(op,n){
  return op==="eq"?n===0n:op==="ne"?n!==0n:op==="lt"?n<0n:op==="lte"?n<=0n:op==="gt"?n>0n:n>=0n;
}
// Equality and order predicates keep their truth under multiplication
// by a nonzero (positive for order) rational factor. Cross multiplication
// compares exact integer coefficients and the constant coordinate.
function stableAffinePredicate(op,row,projected){
  if(!projected)return false;
  if(sameNativeAffineRow(row,projected))return true;
  if(!row.coefficients.size&&!projected.coefficients.size)
    return constantComparison(op,row.constant)===constantComparison(op,projected.constant);
  const first=row.coefficients.entries().next().value;
  const a=first?.[1]??row.constant,b=first?projected.coefficients.get(first[0])??0n:projected.constant;
  if(a===0n||b===0n||op!=="eq"&&op!=="ne"&&(a>0n)!==(b>0n))return false;
  if(row.constant*b!==projected.constant*a)return false;
  const names=new Set([...row.coefficients.keys(),...projected.coefficients.keys()]);
  return [...names].every(name=>(row.coefficients.get(name)??0n)*b===(projected.coefficients.get(name)??0n)*a);
}
// Prove an exact compact quotient of all N ordered admissions. For a
// translation, each affine ordered/equality predicate is affine in the
// iteration index. Its truth at both endpoints is equivalent to truth
// at every integer point. Other transforms may use a preserved predicate;
// disjunctions and disequalities are never inferred from endpoints.
const repeatCoordinate="$repeat.count";
const integer=value=>({op:"literal",type:"int",value:String(value)});
const typedNode=(op,type,...args)=>({op,type,args});
function powerFlowStep(relation,locals,count){
  const dynamic=typeof count!=="bigint";
  const definitions=locals.map(l=>({...l,name:"local."+l.name})),
    updates=[...relation.patch].map(([field,expression],i)=>({field,name:"$update"+i,expression})),
    affine=nativeAffineDefinitions([...definitions,...updates]),rows=new Map();
  for(const update of updates){
    const row=affine.form(update.name);
    if(!row)return;
    rows.set("before."+update.field,row);
  }
  const powered=nativeAffineTransitionPower(rows,dynamic?1n:count);
  if(!powered||dynamic&&!powered.translation)return;
  const guards=rewrite(relation.guards,node=>affine.get(node.name)??node),compareNames=new Map(),terms=[];
  let unresolved=false;
  mapNativeExpressionGraph(guards,node=>{
    if(node.op==="var"&&node.name.startsWith("local."))unresolved=true;
    if(comparisons.has(node.op)&&node.args.every(a=>a.type==="int")){
      const name="$guard"+terms.length;
      compareNames.set(node,name);terms.push({name,expression:{op:"sub",type:"int",args:node.args}});
    }
  });
  if(unresolved)return;
  const guardForms=nativeAffineDefinitions(terms);
  const classify=(node,children)=>{
    if(node.op==="var")return {mode:powered.changed.has(node.name)?undefined:"stable"};
    if(!children?.length||children.every(c=>c.mode==="stable"))return {mode:"stable"};
    const name=compareNames.get(node);
    if(name!==undefined){
      const row=guardForms.form(name),projected=row&&powered.project(row);
      if(row&&stableAffinePredicate(node.op,row,projected))return {mode:"stable",row,projected};
      if(row&&powered.translation&&node.op!=="ne")return {mode:"endpoints",row,projected};
      return {row,projected};
    }
    if(node.op==="and"&&children.every(c=>c.mode))return {mode:"endpoints"};
    if(node.op==="not"&&children[0].row){
      const {row,projected}=children[0],inverse=inverseComparison[node.args[0].op];
      if(inverse&&stableAffinePredicate(inverse,row,projected))return {mode:"stable"};
      if(inverse&&powered.translation&&inverse!=="ne")return {mode:"endpoints"};
    }
    return {};
  };
  const modes=mapNativeExpressionGraph(guards,classify);
  if(modes.some(m=>!m.mode))return;
  const preceding=new Map(),countValue=dynamic?variable(repeatCoordinate,"int"):undefined,
    lastCount=dynamic?typedNode("sub","int",countValue,integer(1)):undefined;
  // A translation has delta independent of every changed coordinate.
  // A runtime count is frozen at entry, so the same induction applies
  // with N as an admitted integer parameter instead of a literal.
  function translated(name,n){
    const row=powered.deltas.get(name);
    if(!row.coefficients.size&&row.constant===0n)return variable(name,"int");
    const delta=nativeAffineRowExpression(row);
    return typedNode("add","int",variable(name,"int"),typedNode("mul","int",n,delta));
  }
  const last=node=>{
    if(!powered.preceding.has(node.name))return node;
    if(!preceding.has(node.name))preceding.set(node.name,dynamic?translated(node.name,lastCount):
      nativeAffineRowExpression(powered.preceding.get(node.name)));
    return preceding.get(node.name);
  };
  let admissions=unique(guards.flatMap((guard,i)=>modes[i].mode==="stable"?[guard]:[guard,rewrite([guard],last)[0]]));
  if(dynamic){
    const zero=typedNode("eq","bool",countValue,integer(0));
    admissions=[typedNode("gte","bool",countValue,integer(0)),...admissions.map(g=>typedNode("or","bool",zero,g))];
  }
  return {guards:admissions,patch:new Map(updates.map(u=>{
      const name="before."+u.field;
      return [u.field,dynamic?translated(name,countValue):nativeAffineRowExpression(powered.final.get(name))];
    })),
    method:dynamic?"affine-parameterized-translation":powered.translation?"affine-translation":"affine-power",compositions:powered.compositions};
}
function repeatCount(value,scope){
  if(Number.isSafeInteger(value))value=integer(value);
  const typed=expression(value,scope,"int");
  let closed=true;
  mapNativeExpressionGraph([typed],node=>{if(node.op==="var")closed=false;});
  if(!closed)return typed;
  const count=evaluateNative(typed,new Map());
  if(count<0n)_r13g1_fail("repeat count must be nonnegative");
  return count;
}
// The general finite relation is still available when no exact affine
// quotient applies. Check materialization against the current compiler's
// memory capacity before allocating a potentially enormous source graph.
function admitRepeatedExpansion(relation,locals,count){
  const roots=[...relation.guards,...relation.patch.values(),...locals.map(l=>l.expression)];
  const graph=nativeExpressionGraphStats(encodeNativeExpressionGraph(roots));
  const heap=getHeapStatistics(),available=Math.max(0,heap.heap_size_limit-heap.used_heap_size);
  const estimatedPerStep=Math.max(1024,graph.graphBytes*8+graph.nodes*512);
  if(count*BigInt(estimatedPerStep)>BigInt(Math.floor(available/4)))
    _r13g1_fail("repeated relation exceeds current compiler materialization capacity; no compact affine quotient was established");
}
// Remove unused local coordinates and compare an exact affine quotient
// with the compact general graph. Neither an economic decision nor an
// unsupported ring changes the accepted transition.
function reduceFlowCoordinates(op){
  if(!op.locals?.length)return op;
  const original=op.locals;
  function project(affine){
    const substitute=node=>affine?.get(node.name)??node;
    const requires=unique(rewrite(op.requires,substitute)),ensures=rewrite(op.ensures,substitute);
    const updates=op.updates.map(u=>({...u,expression:rewrite([u.expression],substitute)[0]}));
    const live=new Set(),locals=[];
    function demand(roots){
      mapNativeExpressionGraph(roots,node=>{if(node.op==="var"&&node.name.startsWith("local."))live.add(node.name);});
    }
    demand([...requires,...ensures,...updates.map(u=>u.expression)]);
    for(let i=original.length-1;i>=0;i--){
      const local=original[i];
      if(!live.has("local."+local.name))continue;
      const expression=rewrite([local.expression],substitute)[0];
      demand([expression]);locals.push({...local,expression});
    }
    locals.reverse();
    const {locals:ignored,...rest}=op;
    return {...rest,requires,ensures,updates,...(locals.length?{locals}:{})};
  }
  function measure(operation){
    const roots=[...operation.requires,...operation.ensures,...operation.updates.map(u=>u.expression),
      ...(operation.locals??[]).map(l=>l.expression)];
    const stats=nativeExpressionGraphStats(encodeNativeExpressionGraph(roots));
    return {depth:stats.depth,bytes:stats.expandedBytes+(operation.locals?.length??0)*64};
  }
  const compact=project(),affine=nativeAffineDefinitions(original.map(l=>({...l,name:"local."+l.name})));
  const reduced=project(affine),base=measure(compact),candidate=measure(reduced);
  return candidate.depth<128&&candidate.bytes<base.bytes?reduced:compact;
}
// V1 publication records capture the resolved source, not a disposable
// optimized execution graph. Reconstruct their original expression
// encoding from the same local relation so old model and contract
// fingerprints remain reproducible. New authoring uses V2.
function inlineLegacyFlow(op){
  if(!op.locals?.length)return op;
  const values=new Map(),substitute=node=>values.get(node.name)??node;
  for(const local of op.locals)
    values.set("local."+local.name,rewrite([local.expression],substitute)[0]);
  const {locals,...rest}=op;
  return {...rest,requires:unique(rewrite(op.requires,substitute)),ensures:rewrite(op.ensures,substitute),
    updates:op.updates.map(u=>({...u,expression:rewrite([u.expression],substitute)[0]}))};
}
const expression=(value,scope,type)=>validateNativeExpression(typeof value==="string"?parseNativeExpression(value,scope):value,scope,type);
function rawModule(source,ancestors){
  if(typeof source==="string")source=source.trimStart().startsWith("{")?JSON.parse(source):parseNativeStateSource(source,{withViews:true});
  if(isNativeApplicationComposition(source))return linkComposition(source,ancestors).model;
  if(!object(source))_r13g1_fail("expected component source");
  return source;
}

export function linkNativeApplicationComposition(input){return linkComposition(input,new Set());}
function linkComposition(input,parents){
  if(parents.has(input))_r13g1_fail("component composition cycle");
  const ancestors=new Set(parents);ancestors.add(input);
  shape(input,["schema","components"],["share","initial","invariants","views","workflows","presentation"]);
  if(!isNativeApplicationComposition(input)||!object(input.components)||!Object.keys(input.components).length)
    _r13g1_fail("expected application components");
  const legacy=input.schema===legacyCompositionSchema,generalRecurrences=input.schema===nativeApplicationCompositionSchema;
  const modules=new Map(),coordinates=new Map(),fields=new Map(),aliases=new Map(),helpers=new Map();
  // Pure helper identities contain no component coordinates. Intern the
  // actual function body and its already resolved dependencies, so two
  // independently imported equivalent steps share the same declaration.
  function define(declaration){
    const {body,requires,ensures,parameters,resultType}=declaration;
    const name="gs_repeat_"+hashObject([parameters,resultType,nativeExpressionObjectHash(body),
      requires.map(nativeExpressionObjectHash),ensures.map(nativeExpressionObjectHash)]);
    if(!helpers.has(name))helpers.set(name,{name,...declaration});
    return name;
  }
  function importHelpers(functions){
    const byName=new Map((functions??[]).map(f=>[f.name,f])),names=new Map();
    function resolve(name){
      if(names.has(name))return names.get(name);
      const fn=byName.get(name);
      if(!fn)_r13g1_fail("unknown state helper "+name);
      const {name:old,semanticHash,...declaration}=fn;
      const body=mapNativeExpressionGraph([fn.body],(node,args)=>{
        const value=args===undefined?node:{...node,args};
        return node.callee===undefined?value:{...value,callee:resolve(node.callee)};
      })[0];
      const result=define({...declaration,body});names.set(name,result);return result;
    }
    for(const name of byName.keys())resolve(name);
    return names;
  }
  const viewNames=new Map(),operationNames=new Map(),views=[],operations=[],invariants=[];
  const defaults=new Map(),componentDescriptors=[];
  // Compile each original state contract before linking. Constructive
  // updates and inferred effects retain their original meaning.
  for(const [name,value] of ordered(Object.entries(input.components))){
    if(!_r13g1_validName(name))_r13g1_fail("invalid component "+name);
    const raw=rawModule(value,ancestors),{views:localViews=[],presentation,...stateInput}=raw;
    const compiled=compileNativeState(stateInput),state=exportNativeStateModel(compiled);
    modules.set(name,{state,helperNames:importHelpers(state.functions),views:list(localViews,"component views"),values:nativeStateInitial(compiled,{})});
    for(const field of state.fields)coordinates.set(name+"."+field.name,field);
    componentDescriptors.push({name,modelHash:compiled.modelHash,fields:state.fields.length,operations:state.operations.length});
  }
  const share=input.share??{};
  if(!object(share))_r13g1_fail("invalid shared coordinates");
  for(const [name,members] of ordered(Object.entries(share))){
    if(!_r13g1_validName(name)||!Array.isArray(members)||members.length<2)_r13g1_fail("invalid shared field "+name);
    let type;
    for(const member of members){
      const field=coordinates.get(member);
      if(!field||aliases.has(member)||type!==undefined&&type!==field.type)
        _r13g1_fail("incompatible or repeated shared coordinate "+member);
      type=field.type;aliases.set(member,name);
    }
    fields.set(name,{name,type});
  }
  for(const [coordinate,field] of coordinates){
    if(aliases.has(coordinate))continue;
    const [module]=coordinate.split("."),name=qualified(module,field.name);
    if(fields.has(name))_r13g1_fail("linked field name collision "+name);
    aliases.set(coordinate,name);fields.set(name,{name,type:field.type});
  }
  const declarations=ordered(fields).map(([,f])=>f);
  const beforeScope=new Map(declarations.map(f=>["before."+f.name,f.type]));
  const overrides=new Map();
  for(const item of list(input.initial??[],"initial")){
    shape(item,["field","expression"]);
    const field=fields.get(item.field);
    if(!field||overrides.has(item.field))_r13g1_fail("invalid initial override "+item.field);
    overrides.set(item.field,expression(item.expression,new Map(),field.type));
  }
  function reserve(map,name,coordinate){
    if(!_r13g1_validName(name)||map.has(name))_r13g1_fail("linked declaration name collision "+name);
    map.set(name,coordinate);
  }
  for(const [module,{state,helperNames,views:localViews,values}] of modules){
    const fieldNames=new Map(state.fields.map(f=>[f.name,aliases.get(module+"."+f.name)]));
    const localViewNames=new Map();
    for(const view of localViews){
      shape(view,["name","type","expression"]);
      if(!_r13g1_validName(view.name)||!isNativeType(view.type)||localViewNames.has(view.name))_r13g1_fail("invalid component view");
      const name=qualified(module,view.name);
      reserve(viewNames,name,module+"."+view.name);localViewNames.set(view.name,name);
    }
    const substitute=node=>{
      const dot=node.name.indexOf("."),scope=node.name.slice(0,dot),name=node.name.slice(dot+1);
      if(scope==="arg"||scope==="local")return node;
      const mapped=scope==="view"?localViewNames.get(name):["before","after","state"].includes(scope)?fieldNames.get(name):undefined;
      return mapped===undefined?undefined:{...node,name:scope+"."+mapped};
    };
    invariants.push(...rewrite(state.invariants,substitute));
    for(const op of state.operations){
      const name=qualified(module,op.name);
      reserve(operationNames,name,module+"."+op.name);
      const updates=rewrite(op.updates.map(u=>u.expression),substitute),written=new Map();
      for(let i=0;i<op.updates.length;i++){
        const field=fieldNames.get(op.updates[i].field),expression=updates[i],prior=written.get(field);
        // Two local coordinates can intentionally alias one resource.
        // Identical simultaneous assignments describe one update.
        if(prior&&nativeExpressionObjectHash(prior)!==nativeExpressionObjectHash(expression))
          _r13g1_fail("operation assigns conflicting values to a shared field: "+module+"."+op.name);
        written.set(field,expression);
      }
      operations.push({name,parameters:op.parameters,requires:rewrite(op.requires,substitute),ensures:rewrite(op.ensures,substitute),
        ...(op.locals?.length?{locals:op.locals.map(l=>{
          const expression=mapNativeExpressionGraph(rewrite([l.expression],substitute),(node,args)=>{
            const value=args===undefined?node:{...node,args};
            if(node.callee===undefined)return value;
            const callee=helperNames.get(node.callee);
            if(callee===undefined)_r13g1_fail("unknown component helper "+node.callee);
            return {...value,callee};
          })[0];
          return {...l,expression};
        })}:{}),
        updates:[...written].map(([field,expression])=>({field,expression}))});
    }
    for(const view of localViews)views.push({name:localViewNames.get(view.name),type:view.type,
      expression:rewrite([view.expression],substitute)[0]});
    for(const item of state.initial??[]){
      const name=fieldNames.get(item.field);
      if(overrides.has(name))continue;
      const valueHash=hashObject(values[item.field]),prior=defaults.get(name);
      if(prior&&prior.valueHash!==valueHash)_r13g1_fail("conflicting initial values for "+name+"; declare its initial value");
      if(!prior)defaults.set(name,{valueHash,expression:item.expression});
    }
  }
  for(const value of list(input.invariants??[],"invariants"))invariants.push(expression(value,beforeScope,"bool"));
  const facts=unique(invariants),initial=declarations.flatMap(f=>{
    const value=overrides.get(f.name)??defaults.get(f.name)?.expression;
    return value?[{field:f.name,expression:value}]:[];
  });
  const addedViews=list(input.views??[],"views");
  for(const view of addedViews){
    shape(view,["name","type","expression"]);
    if(!isNativeType(view.type))_r13g1_fail("invalid view type");
    reserve(viewNames,view.name,view.name);
  }
  const viewScope=new Map([...declarations.map(f=>["state."+f.name,f.type]),
    ...[...views,...addedViews].map(v=>["view."+v.name,v.type])]);
  views.push(...addedViews.map(v=>({name:v.name,type:v.type,expression:expression(v.expression,viewScope,v.type)})));

  const operationByCoordinate=new Map(operations.map(op=>[operationNames.get(op.name),op])),workflowDescriptors=[];
  const factsByField=new Map();
  facts.forEach((f,i)=>{
    const reads=new Set();
    mapNativeExpressionGraph([f],node=>{if(node.op==="var")reads.add(node.name.slice(7));});
    for(const field of reads){
      if(!factsByField.has(field))factsByField.set(field,[]);
      factsByField.get(field).push(i);
    }
  });
  // Named flows are ordinary simultaneous typed operations after lowering.
  // Substitution of the existing transitions preserves ordered batch
  // semantics, including every intermediate guarantee and frame equation.
  for(const flow of list(input.workflows??[],"workflows")){
    shape(flow,["name","parameters","steps"],["ensures"]);
    reserve(operationNames,flow.name,flow.name);
    const parameters=list(flow.parameters,"flow parameters"),args=new Map();
    for(const p of parameters){
      shape(p,["name","type"]);
      if(!_r13g1_validName(p.name)||!isNativeType(p.type)||args.has("arg."+p.name))_r13g1_fail("invalid flow parameter");
      args.set("arg."+p.name,p.type);
    }
    const scope=new Map([...beforeScope,...args]),current=new Map(declarations.map(f=>[f.name,variable("before."+f.name,f.type)]));
    const touched=new Set(),guards=[],calls=[],{locals,bind}=flowBindings();
    const baseline=new Map(current);
    function install(relation){
      guards.push(...relation.guards);
      for(const [field,value] of relation.patch){current.set(field,value);touched.add(field);}
    }
    const steps=list(flow.steps,"flow steps");
    if(!steps.length)_r13g1_fail("expected a nonempty flow");
    for(const step of steps){
      shape(step,["operation"],legacy?["arguments"]:["arguments","repeat"]);
      const op=operationByCoordinate.get(step.operation);
      if(!op)_r13g1_fail("unknown component operation "+step.operation);
      const supplied=step.arguments,actuals=supplied===undefined?
        op.parameters.map(p=>{
          const name="arg."+p.name;
          if(args.get(name)!==p.type)_r13g1_fail("no matching flow parameter for "+step.operation+"."+p.name);
          return variable(name,p.type);
        }):list(supplied,"flow arguments").map((arg,i)=>{
          if(!op.parameters[i])_r13g1_fail("too many flow arguments");
          return expression(arg,scope,op.parameters[i].type);
        });
      if(actuals.length!==op.parameters.length)_r13g1_fail("flow argument count mismatch");
      const count=own(step,"repeat")?repeatCount(step.repeat,scope):1n,dynamic=typeof count!=="bigint",descriptor={
        operation:op.name,arguments:op.parameters.length,inferredArguments:supplied===undefined};
      if(count===1n)install(lowerFlowStep(op,actuals,current,bind,facts,factsByField));
      else if(dynamic||count>1n){
        const unit=flowBindings(),relation=lowerFlowStep(op,actuals,baseline,unit.bind,facts,factsByField);
        const powered=powerFlowStep(relation,unit.locals,count);
        if(powered){
          const before=node=>node.name.startsWith("before.")?current.get(node.name.slice(7)):node;
          const countValue=dynamic?bind(rewrite([count],before)[0]):undefined;
          const read=node=>node.name===repeatCoordinate?countValue:before(node);
          install({guards:rewrite(powered.guards,read),
            patch:new Map([...powered.patch].map(([field,value])=>[field,bind(rewrite([value],read)[0])]))});
          descriptor.strategy=powered.method;descriptor.transformCompositions=powered.compositions;
        }else if(generalRecurrences){
          const before=node=>node.name.startsWith("before.")?current.get(node.name.slice(7)):node;
          const countValue=dynamic?bind(rewrite([count],before)[0]):integer(count);
          const repeated=lowerNativeRepeatedFlow(relation,unit.locals,countValue,{define,bind,current});
          install(repeated);
          descriptor.strategy=repeated.method;
          if(repeated.stateType)Object.assign(descriptor,{stateType:repeated.stateType,guarded:repeated.guarded,captures:repeated.captureCount});
        }else{
          if(dynamic)_r13g1_fail("runtime repeat has no compact affine translation with exact intermediate admission");
          admitRepeatedExpansion(relation,unit.locals,count);
          for(let i=0n;i<count;i++)install(lowerFlowStep(op,actuals,current,bind,facts,factsByField));
          descriptor.strategy="ordered-relation";
        }
      }else descriptor.strategy="identity";
      if(own(step,"repeat"))descriptor.repeat=dynamic?count:String(count);
      calls.push(descriptor);
    }
    const outputScope=new Map([...scope,...declarations.map(f=>["after."+f.name,f.type])]);
    let admission=unique(guards);
    // The ordered relation is pure, but an unbounded recurrence must not
    // be demanded after an earlier admission has already been rejected.
    if(generalRecurrences){
      let invokes=false;
      mapNativeExpressionGraph(locals.map(l=>l.expression),node=>{if(node.callee!==undefined)invokes=true;});
      if(invokes)admission=conjunction(admission);
    }
    const op=(legacy?inlineLegacyFlow:reduceFlowCoordinates)({name:flow.name,parameters,requires:admission,...(locals.length?{locals}:{}),updates:declarations.filter(f=>touched.has(f.name))
      .map(f=>({field:f.name,expression:current.get(f.name)})),
      ensures:list(flow.ensures??[],"flow guarantees").map(e=>expression(e,outputScope,"bool"))});
    operations.push(op);operationByCoordinate.set(flow.name,op);
    workflowDescriptors.push({name:flow.name,steps:calls,writes:op.updates.map(u=>u.field),
      ...(!legacy?{localCoordinates:op.locals?.length??0,eliminatedCoordinates:locals.length-(op.locals?.length??0)}:{})});
  }
  const model={schema:stateSchema,fields:declarations,invariants:facts,operations,
    ...(helpers.size?{functions:[...helpers.values()]}:{}),
    ...(initial.length?{initial}:{}),views,...(own(input,"presentation")?{presentation:input.presentation}:{})};
  const composition={schema:"gs-code/native-application-link-v1",components:componentDescriptors,
    fields:ordered(aliases).map(([coordinate,field])=>({coordinate,field})),
    operations:ordered(operationNames).map(([name,coordinate])=>({coordinate,name})),
    views:ordered(viewNames).map(([name,coordinate])=>({coordinate,name})),
    workflows:workflowDescriptors,logicalFields:coordinates.size,physicalFields:declarations.length};
  return {model,composition};
}

// --- Merged from src/native-projection.mjs (GS-CODE-RETIRE-ROOT-MJS-MASS-CLUSTER-R12) ---
// A counted application call is an ordinary pure GS recurrence. The
// iteration carries the written product and, when necessary, an absorbing
// admission coordinate. No intermediate durable transaction is created.

const _r12g1_variable=(name,type)=>({op:"var",type,name});
const _r12g1_integer=n=>({op:"literal",type:"int",value:String(n)});
const bool=value=>({op:"literal",type:"bool",value});
const label=value=>({op:"literal",type:"text",value});
const node=(op,type,...args)=>({op,type,args});
const select=(condition,yes,no)=>node("if",yes.type,condition,yes,no);
const call=(callee,type,args)=>({op:"call",callee,type,args});
const declaration=(parameters,resultType,body)=>({parameters,resultType,requires:[],ensures:[],body});
function _r12g1_rewrite(roots,substitute){
  return shareNativeExpressionRoots(mapNativeExpressionGraph(roots,(e,args)=>{
    if(e.op==="var")return substitute(e)??e;
    return args===undefined?e:{...e,args};
  }));
}
function _r12g1_conjunction(roots){
  let level=roots.length?roots:[bool(true)];
  while(level.length>1){
    const next=[];
    for(let i=0;i<level.length;i+=2)next.push(i+1<level.length?node("and","bool",level[i],level[i+1]):level[i]);
    level=next;
  }
  return level[0];
}
const refs=roots=>{
  const bindings=new Map();
  mapNativeExpressionGraph(roots,e=>{if(e.op==="var")bindings.set(e.name,e.type);});
  return bindings;
};
const localName=l=>"local."+l.name;
function localDependencies(locals){
  const direct=new Map(),external=new Map();
  for(const local of locals){
    const name=localName(local),all=refs([local.expression]),inputs=new Map();
    for(const [ref,type] of all){
      if(external.has(ref))for(const [key,t] of external.get(ref))inputs.set(key,t);
      else inputs.set(ref,type);
    }
    direct.set(name,all);external.set(name,inputs);
  }
  return {direct,external,inputs(roots){
    const result=new Map();
    for(const [ref,type] of refs(roots)){
      if(external.has(ref))for(const [key,t] of external.get(ref))result.set(key,t);
      else result.set(ref,type);
    }
    return result;
  }};
}
function economicallyInline(roots){
  const s=nativeExpressionGraphStats(encodeNativeExpressionGraph(roots));
  return s.depth<=80&&s.expandedBytes<=65536;
}
// A local graph can be strict even when individual operators are lazy:
// the same coordinate may be demanded by every branch. Only those
// established demand sets can be evaluated ahead of an observation.
function mustRead(roots,names){
  const result=new Set();
  for(const set of mapNativeExpressionGraph(roots,(e,children)=>{
    if(e.op==="var")return names.has(e.name)?new Set([e.name]):new Set();
    const required=new Set(),selection=nativeLazyOperators[e.op];
    if(selection){
      for(const name of children[0])required.add(name);
      for(const name of children[selection[0]])if(children[selection[1]].has(name))required.add(name);
    }else for(const child of children??[])for(const name of child)required.add(name);
    return required;
  }))for(const name of set)result.add(name);
  return result;
}
// Lower a strict topological region into ordinary pure GS functions.
// Live locals cross each boundary as a typed product. Balanced function
// composition bounds call depth independently of the number of regions.
function strictProjection(roots,locals,direct,environment,parameters,define){
  const types=new Map(locals.map(l=>[localName(l),l.type])),lastUse=new Map();
  locals.forEach((l,i)=>{for(const name of direct.get(localName(l)).keys())if(types.has(name))lastUse.set(name,i);});
  for(const name of refs(roots).keys())if(types.has(name))lastUse.set(name,locals.length);
  // Frame identity is the ordered typed product, not the source-local
  // names or their ordinal position in the whole workflow. Repeated
  // equal regions therefore intern the same pure function.
  const field=i=>"v"+i,members=names=>names.map((name,i)=>({name:field(i),type:types.get(name)})),
    frameType=names=>names.length?nativeRecordType(members(names)):"bool",
    frameValue=(names,read)=>names.length?node("record",frameType(names),...names.flatMap((name,i)=>[label(field(i)),read(name)])):bool(true),
    projection=(frame,name,i)=>node("field",types.get(name),frame,label(field(i))),
    captures=parameters.map(p=>_r12g1_variable(p.name,p.type));
  let start=0,live=[],blocks=[];
  while(start<locals.length){
    const inputType=frameType(live),frame=_r12g1_variable("frame",inputType),
      values=new Map(live.map((name,i)=>[name,projection(frame,name,i)]));
    let end=start;
    while(end<locals.length){
      const local=locals[end],value=_r12g1_rewrite([local.expression],e=>values.get(e.name)??environment.get(e.name))[0];
      if(end>start&&(end-start>=32||!economicallyInline([value])))break;
      values.set(localName(local),value);end++;
    }
    const next=[...values.keys()].filter(name=>lastUse.get(name)>=end),resultType=frameType(next),
      body=frameValue(next,name=>values.get(name));
    const name=define(declaration([{name:"frame",type:inputType},...parameters],resultType,body));
    blocks.push({name,inputType,resultType});live=next;start=end;
  }
  function balanced(lo,hi){
    if(hi-lo===1)return blocks[lo];
    const mid=lo+Math.floor((hi-lo)/2),a=balanced(lo,mid),b=balanced(mid,hi);
    const frame=_r12g1_variable("frame",a.inputType),body=call(b.name,b.resultType,[call(a.name,a.resultType,[frame,...captures]),...captures]);
    return {name:define(declaration([{name:"frame",type:a.inputType},...parameters],b.resultType,body)),inputType:a.inputType,resultType:b.resultType};
  }
  const plan=balanced(0,blocks.length),frame=call(plan.name,plan.resultType,[bool(true),...captures]),names=new Map(live.map((name,i)=>[name,i]));
  return _r12g1_rewrite(roots,e=>names.has(e.name)?projection(frame,e.name,names.get(e.name)):environment.get(e.name));
}
function localProjection(roots,locals,dependencies,environment,parameters,define){
  const live=new Set(refs(roots).keys());
  for(let i=locals.length-1;i>=0;i--){
    const name=localName(locals[i]);
    if(live.has(name))for(const ref of dependencies.direct.get(name).keys())live.add(ref);
  }
  const needed=locals.filter(l=>live.has(localName(l)));
  if(!needed.length)return _r12g1_rewrite(roots,e=>environment.get(e.name));
  // Small units remain the original exact expression, which lets the
  // counted polynomial/event kernels see the recurrence directly.
  let values=new Map(),inline=true;
  for(const local of needed){
    const value=_r12g1_rewrite([local.expression],e=>values.get(e.name)??environment.get(e.name))[0];
    if(!economicallyInline([value])){inline=false;break;}
    values.set(localName(local),value);
  }
  if(inline){
    const result=_r12g1_rewrite(roots,e=>values.get(e.name)??environment.get(e.name));
    if(economicallyInline(result))return result;
  }
  const names=new Set(needed.map(localName)),must=mustRead(roots,names);
  for(let i=needed.length-1;i>=0;i--)if(must.has(localName(needed[i])))
    for(const name of mustRead([needed[i].expression],names))must.add(name);
  if(must.size===needed.length)return strictProjection(roots,needed,dependencies.direct,environment,parameters,define);
  // A conditional dependency is not forced by a region boundary. Pure
  // callable projections retain the ordinary evaluator's lazy branches.
  values=new Map();
  for(const local of needed){
    const body=_r12g1_rewrite([local.expression],e=>values.get(e.name)??environment.get(e.name))[0],read=refs([body]),
      captured=parameters.filter(p=>read.has(p.name)),name=define(declaration(captured,local.type,body));
    values.set(localName(local),call(name,local.type,captured.map(p=>_r12g1_variable(p.name,p.type))));
  }
  return _r12g1_rewrite(roots,e=>values.get(e.name)??environment.get(e.name));
}
export function lowerNativeRepeatedFlow(relation,locals,count,{define,bind,current}){
  const written=[...relation.patch.keys()],dynamic=new Set(written.map(f=>"before."+f)),
    dependencies=localDependencies(locals),guards=relation.guards,updates=[...relation.patch.values()],stable=[],changing=[];
  for(const guard of guards){
    if([...dependencies.inputs([guard]).keys()].some(name=>dynamic.has(name)))changing.push(guard);
    else stable.push(guard);
  }
  // All invariant and postcondition guards remain in the repeated unit.
  // Predicates over unchanged coordinates need only be observed once.
  const guarded=changing.length>0,offset=guarded?1:0,
    fields=written.map((field,i)=>({field,name:"v"+i,type:updates[i].type}));
  const scalar=fields.length===1&&!guarded,vector=fields.every(f=>f.type==="int"),
    members=[...(guarded?[{name:"admitted",type:"bool"}]:[]),...fields.map(({name,type})=>({name,type}))],
    type=scalar?fields[0].type:vector?"ints":nativeRecordType(members),seed=_r12g1_variable("state",type);
  const product=values=>scalar?values[0]:vector?node("ints","ints",...values):node("record",type,...members.flatMap((f,i)=>[label(f.name),values[i]]));
  const readField=(value,i)=>scalar?value:vector?node("ints_get","int",value,_r12g1_integer(i),_r12g1_integer(0)):
    node("field",members[i].type,value,label(members[i].name));
  const accepted=value=>vector?node("eq","bool",readField(value,0),_r12g1_integer(1)):readField(value,0);
  const status=value=>vector?_r12g1_integer(value?1:0):bool(value);
  const captured=[...dependencies.inputs([...guards,...updates])].filter(([name])=>!dynamic.has(name))
    .sort(([a],[b])=>a<b?-1:a>b?1:0);
  const parameters=[{name:"state",type},...captured.map(([,type],i)=>({name:"capture"+i,type}))],
    environment=new Map(fields.map((f,i)=>["before."+f.field,readField(seed,i+offset)]));
  captured.forEach(([name,type],i)=>environment.set(name,_r12g1_variable("capture"+i,type)));
  const read=e=>e.name.startsWith("before.")?current.get(e.name.slice(7)):e,
    initial=product([...(guarded?[status(true)]:[]),...fields.map(f=>current.get(f.field))]),
    args=captured.map(([name,type])=>read(_r12g1_variable(name,type))),
    entry=new Map(parameters.map((p,i)=>[p.name,i===0?initial:args[i-1]]));
  const admission=[node("gte","bool",count,_r12g1_integer(0))];
  if(stable.length){
    const [condition]=localProjection([_r12g1_conjunction(stable)],locals,dependencies,environment,parameters,define);
    const value=bind(_r12g1_rewrite([condition],e=>entry.get(e.name))[0]);
    admission.push(node("or","bool",node("eq","bool",count,_r12g1_integer(0)),value));
  }
  if(!fields.length)return {guards:[_r12g1_conjunction(admission)],patch:new Map(),method:"stable-admission"};
  const [test]=localProjection([_r12g1_conjunction(changing)],locals,dependencies,environment,parameters,define),
    next=localProjection(updates,locals,dependencies,environment,parameters,define);
  const success=product([...(guarded?[status(true)]:[]),...next]);
  // Returning the seed after rejection is a genuine absorbing state.
  // The ordinary index-independent iteration evaluator can stop at it.
  const failure=guarded?product([status(false),...fields.map((_,i)=>readField(seed,i+offset))]):undefined;
  const body=guarded?select(accepted(seed),select(test,success,failure),seed):success;
  const used=refs([body]),stepCaptures=parameters.slice(1).flatMap((p,i)=>used.has(p.name)?[{parameter:p,value:args[i]}]:[]);
  const callee=define(declaration([parameters[0],{name:"index",type:"int"},...stepCaptures.map(c=>c.parameter)],type,body));
  const result=bind({op:"iterate",callee,type,args:[count,initial,...stepCaptures.map(c=>c.value)]});
  if(guarded)admission.push(accepted(result));
  return {guards:[_r12g1_conjunction(admission)],patch:new Map(fields.map((f,i)=>[f.field,bind(readField(result,i+offset))])),
    method:"native-recurrence",stateType:type,guarded,captureCount:stepCaptures.length};
}

// --- Merged from src/native-presentation.mjs (GS-CODE-RETIRE-ROOT-MJS-MASS-CLUSTER-R14) ---
// Portable, typed presentation projection of the existing application model.
// The contract contains no platform widget, DOM reference or duplicated
// transition logic. Renderers may implement the same semantic tree.
const _r14_0_object=x=>x!==null&&typeof x==="object"&&!Array.isArray(x);
const _r14_0_own=(x,k)=>Object.hasOwn(x,k);
const name=x=>typeof x==="string"&&/^[A-Za-z_][A-Za-z_0-9]*$/.test(x);
const _r14_0_fail=m=>{throw new Error("GS presentation "+m);};
const _r14_0_freeze=x=>{if(x&&typeof x==="object"&&!Object.isFrozen(x)){for(const v of Object.values(x))_r14_0_freeze(v);Object.freeze(x);}return x;};
function _r14_0_shape(x,required,optional=[]){
  if(!_r14_0_object(x)||required.some(k=>!_r14_0_own(x,k))||Object.keys(x).some(k=>!required.includes(k)&&!optional.includes(k)))
    _r14_0_fail("invalid declaration");
}
const _r14_0_label=(x,kind)=>{if(typeof x!=="string"||!x.trim())_r14_0_fail("expected "+kind+" text");return x;};
function defaultLayout(state,graph){
  const values=(fields,scope)=>fields.map(f=>({kind:"value",id:scope+"_"+f.name,label:f.name+" · "+f.type,binding:scope+"."+f.name}));
  return {title:"GS Code application",description:"Live state and verified operations",children:[
    {kind:"grid",id:"layout_state",label:"Current state",columns:3,children:values(state.fields,"state")},
    ...(graph.views.length?[{kind:"grid",id:"layout_views",label:"Derived values",columns:3,children:values(graph.views,"view")}]:[]),
    {kind:"grid",id:"layout_operations",label:"Operations",columns:2,children:state.operations.map(o=>({kind:"action",id:"operation_"+o.name,label:o.name,operation:o.name}))}
  ]};
}
export function compileNativePresentation(state,graph,input){
  const spec=input===undefined?defaultLayout(state,graph):input;
  _r14_0_shape(spec,["title","children"],["description","accent"]);
  const title=_r14_0_label(spec.title,"screen title");
  const description=_r14_0_own(spec,"description")?_r14_0_label(spec.description,"description"):"";
  const accent=_r14_0_own(spec,"accent")?spec.accent:"#0f766e";
  if(typeof accent!=="string"||!/^#[0-9a-fA-F]{6}$/.test(accent))_r14_0_fail("expected RGB accent color");
  const fields=new Map([...state.fields.map(f=>["state."+f.name,f.type]),...graph.views.map(v=>["view."+v.name,v.type])]);
  const operations=new Map(state.operations.map(o=>[o.name,o]));
  const ids=new Set(),consumers=new Map();let hasVector=false,hasMotion=false,hasAffine=false,hasMaterial=false,hasCurve=false,hasPath=false;
  function identity(id){
    if(!name(id)||ids.has(id))_r14_0_fail("invalid or duplicate node "+id);
    ids.add(id);
  }
  const positive=n=>Number.isSafeInteger(n)&&n>=1;
  function vector(item,repeat){
    if(!_r14_0_object(item)||!vectorKinds.includes(item.kind))_r14_0_fail("unknown vector shape");
    const {kind,id}=item;
    _r14_0_shape(item,["kind","id","coordinates",...(kind==="path"?["segments"]:[])],["color","gradient","opacity","when","motion","transform",...(kind==="line"?["stroke"]:[]),...(kind==="path"?["fill"]:[])]);
    identity(id);
    if(_r14_0_own(item,"color")===_r14_0_own(item,"gradient"))_r14_0_fail("expected exactly one vector material");
    function component(value,key){
      if(_r14_0_object(value)&&_r14_0_own(value,"binding")){
        _r14_0_shape(value,["binding"]);link(value.binding,id,key,"int",repeat);return {binding:value.binding};
      }
      _r14_0_shape(value,["literal"]);
      if(typeof value.literal!=="string"||!/^(0|-?[1-9][0-9]*)$/.test(value.literal))_r14_0_fail("expected exact vector coordinate");
      return {literal:value.literal};
    }
    function components(input,keys){
      _r14_0_shape(input,keys);
      return Object.fromEntries(keys.map(key=>[key,component(input[key],key)]));
    }
    const node={kind,id,coordinates:components(item.coordinates,vectorCoordinateKeys(kind,item.segments))};
    if(kind==="path"){
      const fill=_r14_0_own(item,"fill")?item.fill:"evenodd";
      if(!pathFillRules.includes(fill))_r14_0_fail("unknown path fill rule");
      node.segments=[...item.segments];node.fill=fill;hasPath=true;
    }
    if(kind==="path"||kind==="bezier"||kind==="ellipse"&&_r14_0_own(item,"transform"))hasCurve=true;
    if(_r14_0_own(item,"gradient")){
      const g=item.gradient;
      _r14_0_shape(g,[...gradientSlots,"from","to"]);
      if(!rgbColor(g.from)||!rgbColor(g.to))_r14_0_fail("expected gradient RGB colors");
      node.gradient={...Object.fromEntries(gradientSlots.map(key=>[key,component(g[key],key)])),from:g.from.toLowerCase(),to:g.to.toLowerCase()};
      hasMaterial=true;
    }else{
      if(!rgbColor(item.color))_r14_0_fail("expected vector RGB color");
      node.color=item.color.toLowerCase();
    }
    if(_r14_0_own(item,"opacity")){node.opacity=component(item.opacity,"opacity");hasMaterial=true;}
    if(_r14_0_own(item,"transform")){node.transform=components(item.transform,affineSlots);hasAffine=true;}
    if(kind==="line"){
      const stroke=_r14_0_own(item,"stroke")?item.stroke:2;
      if(!positive(stroke))_r14_0_fail("invalid vector stroke width");
      node.stroke=stroke;
    }
    if(_r14_0_own(item,"when")){link(item.when,id,"visible","bool",repeat);node.when=item.when;}
    if(_r14_0_own(item,"motion")){
      _r14_0_shape(item.motion,["duration","easing"]);
      if(!positive(item.motion.duration)||!motionEasings.includes(item.motion.easing))_r14_0_fail("invalid vector motion policy");
      node.motion={duration:item.motion.duration,easing:item.motion.easing};hasMotion=true;
    }
    return node;
  }
  function link(binding,id,slot,type,repeat){
    if(binding==="item.key"){
      if(!repeat||type&&type!=="int")_r14_0_fail("invalid item key binding");
      return "int";
    }
    if(!fields.has(binding))_r14_0_fail("unknown binding "+binding);
    const actual=fields.get(binding);
    if(type&&actual!==type)_r14_0_fail("binding "+binding+" must be "+type);
    if(!consumers.has(binding))consumers.set(binding,[]);
    consumers.get(binding).push({id,slot,...(repeat?{repeat}:{})});
    return actual;
  }
  function children(items,depth,parentColumns,parentComposition=false,repeat){
    if(!Array.isArray(items)||depth>128)_r14_0_fail("invalid layout children");
    return items.map(item=>{
      if(!_r14_0_object(item))_r14_0_fail("invalid node");
      const {kind,id}=item;
      const specifics=kind==="repeat"?["binding","children"]:kind==="grid"?["columns","children"]:(kind==="section"||kind==="compose")?["children"]:kind==="scene"?["width","height","children"]:kind==="value"?["binding"]:kind==="action"?["operation"]:kind==="text"?[]:null;
      if(!specifics)_r14_0_fail("unknown node kind "+kind);
      _r14_0_shape(item,["kind","id","label",...specifics],["when","tone",...(kind==="action"?["bound"]:[]),...(kind==="repeat"?["gap","viewport","estimate"]:[]),...(kind==="grid"?["minWidth","gap"]:kind==="compose"?["gap","arrangements"]:[]),...(parentColumns!==undefined?["span"]:[]),...(parentComposition?["layer"]:[])]);
      identity(id);
      const node={kind,id,label:_r14_0_label(item.label,"node label")};
      if(_r14_0_own(item,"when")){link(item.when,id,"visible","bool",repeat);node.when=item.when;}
      const tone=item.tone??"normal";
      if(!["normal","hero","subtle","bare"].includes(tone))_r14_0_fail("unknown tone "+tone);
      node.tone=tone;
      if(_r14_0_own(item,"layer")){
        if(!Number.isSafeInteger(item.layer)||item.layer<0)_r14_0_fail("invalid composition layer");
        node.layer=item.layer;
      }
      if(_r14_0_own(item,"span")){
        if(!Number.isSafeInteger(item.span)||item.span<1||item.span>parentColumns)_r14_0_fail("invalid grid span");
        if(item.span!==1)node.span=item.span;
      }
      if(kind==="grid"){
        if(!Number.isSafeInteger(item.columns)||item.columns<1)_r14_0_fail("invalid grid column count");
        node.columns=item.columns;
        const minWidth=_r14_0_own(item,"minWidth")?item.minWidth:gridDefaults.minWidth,gap=_r14_0_own(item,"gap")?item.gap:gridDefaults.gap;
        if(!Number.isSafeInteger(minWidth)||minWidth<1||!Number.isSafeInteger(gap)||gap<0)_r14_0_fail("invalid grid geometry");
        node.minWidth=minWidth;node.gap=gap;
      }
      if(kind==="repeat"){
        if(repeat)_r14_0_fail("nested keyed projections are not implemented");
        node.binding=item.binding;link(item.binding,id,"items","ints");
        node.gap=item.gap??gridDefaults.gap;
        if(!Number.isSafeInteger(node.gap)||node.gap<0)_r14_0_fail("invalid collection gap");
        if(_r14_0_own(item,"viewport")){
          if(!positive(item.viewport)||_r14_0_own(item,"estimate")&&!positive(item.estimate))_r14_0_fail("invalid viewport geometry");
          node.viewport=item.viewport;node.estimate=item.estimate??128;
        }else if(_r14_0_own(item,"estimate"))_r14_0_fail("viewport estimate requires viewport");
      }
      if(kind==="grid"||kind==="section"||kind==="compose"||kind==="repeat")node.children=children(item.children,depth+1,kind==="grid"?node.columns:undefined,kind==="compose",kind==="repeat"?id:repeat);
      if(kind==="compose")node.composition=compileNativeComposition(node.children,item.arrangements??[],item.gap??gridDefaults.gap);
      if(kind==="scene"){
        if(!positive(item.width)||!positive(item.height)||!Array.isArray(item.children))_r14_0_fail("invalid scene dimensions or children");
        hasVector=true;node.width=item.width;node.height=item.height;node.children=item.children.map(_r14_0_shape=>vector(_r14_0_shape,repeat));
      }
      if(kind==="value"){node.binding=item.binding;node.type=link(item.binding,id,"value",undefined,repeat);}
      if(kind==="action"){
        if(!operations.has(item.operation))_r14_0_fail("unknown operation "+item.operation);
        node.operation=item.operation;
        if(_r14_0_own(item,"bound")){
          if(!_r14_0_object(item.bound))_r14_0_fail("invalid bound parameters");
          const params=new Map(operations.get(item.operation).parameters.map(p=>[p.name,p.type]));
          const bound=Object.entries(item.bound);
          for(const [parameter,binding] of bound)
            if(!repeat||binding!=="item.key"||params.get(parameter)!=="int")_r14_0_fail("invalid bound parameter "+parameter);
          node.bound=Object.fromEntries(bound.sort(([a],[b])=>a<b?-1:a>b?1:0));
        }
      }
      return node;
    });
  }
  const layout=children(spec.children,0);
  const body={schema:"gs-code/native-presentation-v1",title,description,accent:accent.toLowerCase(),layoutKernel:layoutKernelHash,...(hasVector?{vectorKernel:vectorKernelHash}:{}),...(hasMotion?{motionKernel:motionKernelHash}:{}),...(hasAffine?{affineKernel:affineKernelHash}:{}),...(hasMaterial?{materialKernel:materialKernelHash}:{}),...(hasCurve?{curveKernel:curveKernelHash}:{}),...(hasPath?{pathKernel:pathKernelHash}:{}),children:layout,
    bindings:[...consumers].sort(([a],[b])=>a<b?-1:a>b?1:0).map(([binding,targets])=>({binding,targets}))};
  return _r14_0_freeze({...body,presentationHash:hashObject(body)});
}

// Components are compiler-owned declaration closures. Their identity
// forgets source spelling but preserves types, contracts and every
// transitive invocation (including named iteration steps).
import {hashObject} from "./snapshot.mjs";
import {compileNative,validateNativeProgram,nativeDependencies} from "./native-language.mjs";
import {nativeGraphSchema,exportNativeProgramGraph} from "./native-program-codec.mjs";
import {isNativeInvocation} from "./native-values.mjs";
import {mapNativeExpressionGraph,nativeExpressionObjectHash,encodeNativeExpressionGraph,
  unpackNativeExpressionGraph} from "./native-expression-graph.mjs";

const schema="gs-code/native-component-v1";
const compare=(a,b)=>a<b?-1:a>b?1:0;
const indexes=new WeakMap(),summaries=new WeakMap();
const interfaceKey=fn=>JSON.stringify([fn.parameters.map(p=>p.type),fn.resultType,fn.requires.length,fn.ensures.length]);
export function nativeComponentIndex(input){
  const program=validateNativeProgram(input);
  if(indexes.has(program))return indexes.get(program);
  const functions=new Map(program.functions.map(f=>[f.name,f])),entries=new Map();
  function get(name){
    if(entries.has(name))return entries.get(name);
    const fn=functions.get(name);
    if(!fn)throw new Error("Unknown component function "+name);
    const children=nativeDependencies(fn).map(n=>[n,get(n)]);
    const deps=new Map(children.map(([n,child])=>[n,child.identity]));
    // Alpha identity is a reusable semantic component; a compiled plan
    // additionally binds exact declaration names and current revisions.
    // A rename-equivalent child may disappear from the executable table.
    const bindingIdentity=hashObject(["gs-code/native-component-bindings-v1",fn.semanticHash,
      children.map(([n,child])=>[n,child.bindingIdentity]).sort(([a],[b])=>compare(a,b))]);
    const previous=summaries.get(fn);
    if(previous&&previous.deps.size===deps.size&&[...deps].every(([n,id])=>previous.deps.get(n)===id)){
      const entry=previous.bindingIdentity===bindingIdentity?previous:{...previous,bindingIdentity};
      entries.set(name,entry);summaries.set(fn,entry);return entry;
    }
    const slots=new Map(fn.parameters.map((p,i)=>[p.name,"$"+i]));
    const roots=mapNativeExpressionGraph([fn.body,...fn.requires,...fn.ensures],(e,args)=>{
      if(e.op==="var")return {...e,name:slots.get(e.name)??e.name};
      if(isNativeInvocation(e))return {...e,callee:deps.get(e.callee),args};
      return args===undefined?e:{...e,args};
    });
    const identity=hashObject([schema,fn.parameters.map(p=>p.type),fn.resultType,fn.requires.length,
      roots.map(nativeExpressionObjectHash)]);
    const entry={identity,bindingIdentity,fn,deps,roots};
    entries.set(name,entry);summaries.set(fn,entry);return entry;
  }
  // Build identity buckets only for requested interfaces, and reuse them
  // for independent previews over the same immutable program.
  let interfaces;const matching=new Map();
  function candidates(identity,fn){
    if(!interfaces){
      interfaces=new Map();
      for(const [name,local] of functions){
        const key=interfaceKey(local);
        if(!interfaces.has(key))interfaces.set(key,[]);
        interfaces.get(key).push(name);
      }
    }
    const key=interfaceKey(fn);
    if(!matching.has(key)){
      const group=new Map();
      for(const name of (interfaces.get(key)??[]).slice().sort(compare)){
        const id=get(name).identity;
        if(!group.has(id))group.set(id,[]);
        group.get(id).push(name);
      }
      matching.set(key,group);
    }
    return matching.get(key).get(identity)??[];
  }
  const index={get,functions,candidates};
  indexes.set(program,index);return index;
}

// One multi-root graph transports a declaration without expanding shared
// body/contract vertices or introducing a second program representation.
export function nativeDeclaration(fn){
  return {parameters:fn.parameters.map(p=>({...p})),resultType:fn.resultType,
    requiresCount:fn.requires.length,graph:encodeNativeExpressionGraph([fn.body,...fn.requires,...fn.ensures])};
}
export function decodeNativeDeclaration(name,declaration){
  if(!declaration||typeof declaration!=="object"||Array.isArray(declaration)||
    Object.keys(declaration).sort().join(",")!=="graph,parameters,requiresCount,resultType"||
    !Array.isArray(declaration.parameters)||!Number.isSafeInteger(declaration.requiresCount)||declaration.requiresCount<0)
    throw new Error("Invalid native declaration");
  const [body,...clauses]=unpackNativeExpressionGraph(declaration.graph);
  if(!body||declaration.requiresCount>clauses.length)throw new Error("Invalid declaration roots");
  return {name,parameters:declaration.parameters,resultType:declaration.resultType,body,
    requires:clauses.slice(0,declaration.requiresCount),ensures:clauses.slice(declaration.requiresCount)};
}
export const declarationOperation=fn=>({kind:"declare-function",target:{function:fn.name,section:"declaration",path:[]},
  declaration:nativeDeclaration(fn)});

// Select the reachable closure, not all declarations of the supplied
// program. Reuse exact alpha-normalized component identities, including
// contract and dependency identities; no approximate semantic aliasing.
// Exclude existing declarations which would make the receiving caller
// recursive. The final ordinary program validator also checks all edges.
function planNativeComponent(localInput,componentInput,entryName,{caller,callers=[]}={}){
  const local=localInput===undefined?undefined:validateNativeProgram(localInput),
    component=typeof componentInput==="string"?compileNative(componentInput,{schema:nativeGraphSchema}):validateNativeProgram(componentInput);
  const incoming=nativeComponentIndex(component),existing=local?nativeComponentIndex(local):{functions:new Map(),candidates:()=>[]};
  incoming.get(entryName);
  const forbidden=new Map(),byIdentity=new Map(),occupied=new Set(existing.functions.keys()),changed=new Set([caller,...callers]);
  function dependsOnCaller(name){
    if(forbidden.has(name))return forbidden.get(name);
    const yes=changed.has(name)||nativeDependencies(existing.functions.get(name)).some(dep=>dependsOnCaller(dep));
    forbidden.set(name,yes);return yes;
  }
  const bound=new Map(),declarations=[],bindings=[];
  function bind(name){
    if(bound.has(name))return bound.get(name);
    const {identity,fn,deps,roots}=incoming.get(name);
    let selected=byIdentity.get(identity)??existing.candidates(identity,fn).find(name=>!dependsOnCaller(name)),
      reused=selected!==undefined;
    if(reused)byIdentity.set(identity,selected);
    if(!reused){
      const calleeNames=new Map();
      for(const [dep,key] of [...deps].sort(([a,x],[b,y])=>compare(x,y)||compare(a,b)))calleeNames.set(key,bind(dep));
      // Components use stable names derived from the entire declaration
      // identity, not the training project or its local parameter names.
      selected="gs_component_"+identity.slice(0,24);
      while(occupied.has(selected))selected+="_";
      occupied.add(selected);
      const callees=new Set(calleeNames.values()),slots=new Map();
      const parameters=fn.parameters.map((p,i)=>{
        let name="gs_arg_"+i;while(callees.has(name))name+="_";
        slots.set("$"+i,name);return {name,type:p.type};
      });
      const [body,...clauses]=mapNativeExpressionGraph(roots,(e,args)=>{
        if(e.op==="var")return {...e,name:slots.get(e.name)??e.name};
        if(isNativeInvocation(e))return {...e,callee:calleeNames.get(e.callee),args};
        return args===undefined?e:{...e,args};
      });
      const declaration={name:selected,parameters,resultType:fn.resultType,body,
        requires:clauses.slice(0,fn.requires.length),ensures:clauses.slice(fn.requires.length)};
      declarations.push(declaration);
      byIdentity.set(identity,selected);
    }
    bound.set(name,selected);
    bindings.push({source:name,name:selected,identity,reused});
    return selected;
  }
  const entry=bind(entryName);
  return {entry,identity:incoming.get(entryName).identity,bindings,declarations};
}
export function linkNativeComponent(local,component,entry,options){
  return planNativeComponent(validateNativeProgram(local),component,entry,options);
}
export function exportNativeComponent(program,name){
  const {entry,identity,declarations}=planNativeComponent(undefined,program,name);
  const closure=validateNativeProgram({schema:nativeGraphSchema,functions:declarations});
  return {entry,identity,program:exportNativeProgramGraph(closure),functions:declarations.length};
}

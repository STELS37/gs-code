// Static linking of independent, typed GS programs. Private symbols isolate
// each program's call graph. Only the ordinary compiler may then coalesce
// computations. User-facing identifiers stay in the per-program tables.
import {validateNativeProgram,nativeFunctionTotal} from "./native-language.mjs";
import {mapNativeExpressionGraph,shareNativeExpressionRoots,nativeExpressionObjectHash} from "./native-expression-graph.mjs";
import {nativeGraphSchema} from "./native-program-codec.mjs";
import {isNativeInvocation} from "./native-values.mjs";
import {hashObject} from "./snapshot.mjs";

export function linkNativePrograms(inputs){
  if(!Array.isArray(inputs)||!inputs.length)throw new Error("Expected a nonempty list of native programs");
  const programs=Array.from(inputs,p=>validateNativeProgram(p));
  const origins=new Map(),parameters=new Set(),functions=[];
  for(const p of programs)for(const fn of p.functions)for(const arg of fn.parameters)parameters.add(arg.name);
  let serial=0;
  function symbol(){
    let name;
    do{name="_gs"+serial++;}while(parameters.has(name));
    return name;
  }
  const units=programs.map((p,programIndex)=>{
    const names=new Map();
    for(const fn of p.functions){
      const id=symbol();
      names.set(fn.name,id);
      origins.set(id,{programIndex,name:fn.name});
    }
    // Reuse unchanged compiler-owned subtrees, including every binding
    // and contract. Calls and iteration steps resolve within this unit.
    for(const fn of p.functions){
      const {semanticHash,...fields}=fn;
      const [body,...contracts]=mapNativeExpressionGraph([fn.body,...fn.requires,...fn.ensures],(e,args)=>{
        if(args===undefined)return e;
        if(isNativeInvocation(e))return {...e,callee:names.get(e.callee),args};
        return args.every((arg,i)=>arg===e.args[i])?e:{...e,args};
      });
      functions.push({...fields,name:names.get(fn.name),body,
        requires:contracts.slice(0,fn.requires.length),ensures:contracts.slice(fn.requires.length)});
    }
    return {semanticHash:p.semanticHash,symbols:[...names.values()]};
  });
  const program=validateNativeProgram({schema:programs[0].schema,functions});
  const programHashes=units.map(u=>u.semanticHash);
  const semanticHash=hashObject(["gs-code/native-bundle-v1",programHashes]);
  function report(optimization){
    const changes=optimization.changes.map(change=>{
      const row={...change};
      for(const key of ["function","implementation","callee"])if(Object.hasOwn(row,key)){
        const origin=origins.get(row[key]);
        row[key]=origin.name;
        row[key==="function"?"programIndex":key+"ProgramIndex"]=origin.programIndex;
      }
      return row;
    });
    const feedback=optimization.arithmeticFeedback?.map(row=>{
      const origin=origins.get(row.function);
      return {...row,function:origin.name,programIndex:origin.programIndex};
    });
    return {...optimization,...(feedback?{arithmeticFeedback:feedback}:{}),schema:"gs-code/native-bundle-optimization-v1",semanticHash,programHashes,
      crossProgramShares:changes.filter(c=>c.method==="computation-sharing"&&c.programIndex!==c.implementationProgramIndex).length,
      changes};
  }
  return {program,semanticHash,units,origins,report};
}

// Constructive substitution of the existing typed, acyclic call graph.
// A callee with a structural totality theorem is a pure expression
// template. Actual arguments keep their interned identities, and an
// identical application is specialized only once. Entry requirements
// remain part of the domain, even if the entry itself is partial.
export function composeNativeTotalCalls(input,name,{maxWork=20000,allowIterations=false,region,select}={}){
  const program=validateNativeProgram(input),functions=new Map(program.functions.map(f=>[f.name,f])),root=functions.get(name);
  if(!root)return {status:"unsupported",reason:"unknown-entry"};
  const templates=new Map(),applications=new Map(),dependencies=new Map(),ids=new WeakMap();
  let serial=0,work=0,calls=0,reused=0;
  class Undecided extends Error{}
  function tick(){if(++work>maxWork)throw new Undecided("inline-work-budget");}
  const intern=e=>shareNativeExpressionRoots([e])[0];
  function identity(e){if(!ids.has(e))ids.set(e,++serial);return ids.get(e);}
  function substitute(fn,args){
    if(!nativeFunctionTotal(program,fn.name))throw new Undecided("partial-callee:"+fn.name);
    dependencies.set(fn.name,fn.semanticHash);
    const values=new Map(fn.parameters.map((p,i)=>[p.name,args[i]])),
      key=JSON.stringify([fn.name,args.map(identity)]);
    if(applications.has(key)){reused++;return applications.get(key);}
    const template=expand(fn),value=mapNativeExpressionGraph([template],(node,children)=>{
      tick();
      if(node.op==="var"){
        const bound=values.get(node.name);
        if(!bound)throw new Error("Unknown GS template binding "+node.name);
        return bound;
      }
      return intern(children?{...node,args:children}:node);
    })[0];
    applications.set(key,value);calls++;return value;
  }
  function roots(expressions){
    return mapNativeExpressionGraph(expressions,(e,args)=>{
      tick();
      if(e.op==="call"){
        const callee=functions.get(e.callee);
        if(!callee)throw new Error("Unknown GS template "+e.callee);
        if(select&&!select(callee.name)){
          if(!nativeFunctionTotal(program,callee.name))throw new Undecided("partial-callee:"+callee.name);
          dependencies.set(callee.name,callee.semanticHash);
          return intern({...e,args});
        }
        return substitute(callee,args);
      }
      if(isNativeInvocation(e)){
        if(!allowIterations)throw new Undecided("iteration-substitution-not-modeled");
        if(!nativeFunctionTotal(program,e.callee))throw new Undecided("partial-iteration:"+e.callee);
        dependencies.set(e.callee,functions.get(e.callee).semanticHash);
      }
      return intern(args?{...e,args}:e);
    });
  }
  function expand(fn){
    if(!templates.has(fn.name))templates.set(fn.name,roots([fn.body])[0]);
    return templates.get(fn.name);
  }
  try{
    // A compiler-owned subregion may be composed without disturbing
    // partial siblings or the entry's independently admitted domain.
    // The ordinary public entry path still composes its complete domain.
    const [body,...requires]=roots(region?[region]:[root.body,...root.requires]);
    const closure=[...dependencies].sort(([a],[b])=>a<b?-1:a>b?1:0).map(([name,semanticHash])=>({name,semanticHash}));
    return {status:"equivalent",body,requires,work,calls,reused,dependencies:closure,
      executionHash:hashObject(["gs-code/total-call-composition-v1",closure,
        [body,...requires].map(nativeExpressionObjectHash)])};
  }catch(error){
    if(error instanceof Undecided||/expression nesting exceeds|Maximum call stack/.test(error.message))
      return {status:"unknown",reason:error.message,work,calls,reused};
    throw error;
  }
}

// The migration boundary additionally requires a total entry and returns
// the existing single-declaration canonical program representation.
export function inlineNativeTotalEntry(input,name,{maxWork=20000}={}){
  const program=validateNativeProgram(input),root=program.functions.find(f=>f.name===name);
  if(!root||!nativeFunctionTotal(program,name))return {status:"unsupported",reason:"entry-not-total"};
  const result=composeNativeTotalCalls(program,name,{maxWork});
  if(result.status!=="equivalent")return result;
  try{
    const projected=validateNativeProgram({schema:nativeGraphSchema,functions:[{
      name:root.name,parameters:root.parameters,resultType:root.resultType,requires:[],ensures:[],body:result.body
    }]});
    return {status:"equivalent",program:projected,work:result.work,calls:result.calls,reused:result.reused};
  }catch(error){
    if(/expression nesting exceeds/.test(error.message))return {status:"unknown",reason:error.message,work:result.work,calls:result.calls};
    throw error;
  }
}

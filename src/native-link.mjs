// Static linking of independent, typed GS programs. Private symbols isolate
// each program's call graph. Only the ordinary compiler may then coalesce
// computations. User-facing identifiers stay in the per-program tables.
import {validateNativeProgram,nativeFunctionTotal} from "./native-language.mjs";
import {mapNativeExpressionGraph} from "./native-expression-graph.mjs";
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
    function bind(e){
      if(!e.args)return e;
      const args=e.args.map(bind);
      if(isNativeInvocation(e))return {...e,callee:names.get(e.callee),args};
      return args.every((arg,i)=>arg===e.args[i])?e:{...e,args};
    }
    for(const fn of p.functions){
      const {semanticHash,...fields}=fn;
      functions.push({...fields,name:names.get(fn.name),body:bind(fn.body)});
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

// Constructive substitution of a total, acyclic call graph. This is an
// equality of pure return values, not a transformation of partial calls,
// iteration effects or contracts. The caller chooses whether the compact
// call representation or the substituted expression is useful.
export function inlineNativeTotalEntry(input,name,{maxWork=20000}={}){
  const program=validateNativeProgram(input),functions=new Map(program.functions.map(f=>[f.name,f]));
  const root=functions.get(name);
  if(!root||!nativeFunctionTotal(program,name))return {status:"unsupported",reason:"entry-not-total"};
  const expanded=new Map();
  let work=0,calls=0;
  class Undecided extends Error{}
  function tick(){if(++work>maxWork)throw new Undecided("inline-work-budget");}
  function expand(fn){
    if(expanded.has(fn.name))return expanded.get(fn.name);
    const [body]=mapNativeExpressionGraph([fn.body],(e,args)=>{
      tick();
      if(e.op==="call"){
        const callee=functions.get(e.callee);
        if(!callee||!nativeFunctionTotal(program,callee.name))throw new Undecided("partial-callee");
        const values=new Map(callee.parameters.map((p,i)=>[p.name,args[i]]));
        const template=expand(callee);calls++;
        return mapNativeExpressionGraph([template],(node,children)=>{
          tick();
          if(node.op==="var")return values.get(node.name);
          return children?{...node,args:children}:node;
        })[0];
      }
      if(isNativeInvocation(e))throw new Undecided("iteration-substitution-not-modeled");
      return args?{...e,args}:e;
    });
    expanded.set(fn.name,body);return body;
  }
  try{
    const body=expand(root);
    const result=validateNativeProgram({schema:nativeGraphSchema,functions:[{
      name:root.name,parameters:root.parameters,resultType:root.resultType,requires:[],ensures:[],body
    }]});
    return {status:"equivalent",program:result,work,calls};
  }catch(error){
    if(error instanceof Undecided||/expression nesting exceeds/.test(error.message))
      return {status:"unknown",reason:error.message,work,calls};
    throw error;
  }
}

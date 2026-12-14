// Static linking of independent, typed GS programs. Private symbols isolate
// each program's call graph. Only the ordinary compiler may then coalesce
// computations. User-facing identifiers stay in the per-program tables.
import {validateNativeProgram} from "./native-language.mjs";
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
    return {...optimization,schema:"gs-code/native-bundle-optimization-v1",semanticHash,programHashes,
      crossProgramShares:changes.filter(c=>c.method==="computation-sharing"&&c.programIndex!==c.implementationProgramIndex).length,
      changes};
  }
  return {program,semanticHash,units,origins,report};
}

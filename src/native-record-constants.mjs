// Specialize immutable collection constants before assigning physical regions.
// This is an execution projection: source identity and public ABI are retained.
// Constants have no runtime pointer or mutable owner.
import {validateNativeProgram,evaluateNative} from "./native-language.mjs";
import {mapNativeExpressionGraph} from "./native-expression-graph.mjs";

const cached=new WeakMap(),arrays=new WeakMap();
function constantArray(e){
  if(e?.op!=="ints")return;
  if(arrays.has(e))return arrays.get(e);
  // Use the language's own arithmetic, not a second JS interpretation of
  // signed integers or word operators. Only closed scalar intrinsic nodes
  // are folded; user calls and counted recurrences are left to compilation.
  const args=mapNativeExpressionGraph(e.args,(node,children)=>{
    if(node.op==="literal")return node;
    if(!node.callee&&["int","bool"].includes(node.type)&&children?.length&&
      children.every(c=>c.op==="literal"&&["int","bool"].includes(c.type))){
      try{
        const value=evaluateNative({...node,args:children},{});
        if(typeof value==="bigint"||typeof value==="boolean")
          return {op:"literal",type:node.type,value:typeof value==="bigint"?String(value):value};
      }catch{/* A non-foldable intrinsic remains an ordinary expression. */}
    }
    return children===undefined?node:{...node,args:children};
  });
  const result=args.every(a=>a.op==="literal"&&a.type==="int")?{...e,args}:undefined;
  arrays.set(e,result);return result;
}
export function specializeNativeRecordConstants(input){
  if(cached.has(input))return cached.get(input);
  const declarations=[...input.functions],byName=new Map(declarations.map(f=>[f.name,f])),
    names=new Set(byName.keys()),specialized=new Map();
  let serial=0,changed=false;
  function rewrite(e,args){
    const node=args===undefined||args.every((a,i)=>a===e.args[i])?e:{...e,args};
    if(node.op!=="call"&&node.op!=="iterate")return node;
    const fn=byName.get(node.callee);
    if(!fn)return node;
    // The mutable seed is an actual region, never a captured constant.
    // Iterate's first two operands are count and seed, not call arguments.
    const owner=fn.resultType==="ints"?fn.parameters.findIndex(p=>p.type==="ints"):-1;
    const constants=new Map();
    for(let i=node.op==="iterate"?2:0;i<node.args.length;i++){
      if(i===owner||fn.parameters[i]?.type!=="ints")continue;
      const value=constantArray(node.args[i]);if(value)constants.set(i,value);
    }
    const selected=[...constants.keys()];
    if(!selected.length)return node;
    const key=JSON.stringify([fn.name,selected.map(i=>[i,constants.get(i).args.map(a=>a.value)])]);
    let name=specialized.get(key);
    if(name===undefined){
      do{name="gs_record_constant_"+serial++;}while(names.has(name));
      names.add(name);specialized.set(key,name);
      const replacements=new Map(selected.map(i=>[fn.parameters[i].name,constants.get(i)]));
      const roots=mapNativeExpressionGraph([fn.body,...fn.requires,...fn.ensures],(n,children)=>
        n.op==="var"&&replacements.has(n.name)?replacements.get(n.name):
          children===undefined?n:{...n,args:children});
      const declaration={name,resultType:fn.resultType,parameters:fn.parameters.filter((_,i)=>!constants.has(i)),
        body:roots[0],requires:roots.slice(1,1+fn.requires.length),ensures:roots.slice(1+fn.requires.length)};
      byName.set(name,declaration);declarations.push(declaration);
    }
    changed=true;
    return {...node,callee:name,args:node.args.filter((_,i)=>!constants.has(i))};
  }
  // Appending to this queue also specializes constants captured by another
  // helper or counted recurrence. Exact value keys share one declaration.
  const projected=[];
  for(let i=0;i<declarations.length;i++){
    const fn=declarations[i],roots=mapNativeExpressionGraph([fn.body,...fn.requires,...fn.ensures],rewrite);
    projected.push({name:fn.name,resultType:fn.resultType,parameters:fn.parameters,body:roots[0],requires:roots.slice(1,1+fn.requires.length),ensures:roots.slice(1+fn.requires.length)});
  }
  const result={program:changed?validateNativeProgram({schema:input.schema,functions:projected}):input,
    specializations:specialized.size};
  cached.set(input,result);return result;
}

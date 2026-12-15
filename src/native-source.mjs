// Lossless semantic source projection. Comments and whitespace are not part
// of canonical IR; parenthesize expressions so reparsing preserves the tree.
import {validateNativeProgram,nativeConstructiveBody} from "./native-language.mjs";
import {nativePrimitives,isNativeIteration} from "./native-values.mjs";
import {nativeOperatorSyntax} from "./native-syntax.mjs";
import {mapNativeExpressionGraph,nativeExpressionObjectHash} from "./native-expression-graph.mjs";
// Each piece carries its binding power. Work bottom-up once per
// shared node, and check lengths before concatenation. An exponential
// expansion is never allocated merely to decide whether to send a DAG.
export class NativeSourceProjectionOverflow extends Error{
  constructor(){super("Native source projection is larger than its compact representation");}
}
function expressions(roots,maxCharacters=Infinity){
  function concat(parts){
    let length=0;
    for(const part of parts){length+=part.length;if(length>maxCharacters)throw new NativeSourceProjectionOverflow();}
    return parts.join("");
  }
  const atom=text=>({text,left:Infinity}),child=(v,min=0)=>v.left<min?concat(["(",v.text,")"]):v.text;
  return mapNativeExpressionGraph(roots,(e,args)=>{
    if(e.op==="literal")return atom(e.type==="text"?JSON.stringify(e.value):e.type==="int"&&e.value.startsWith("-")?"int("+e.value+")":String(e.value));
    if(e.op==="var")return atom(e.name);
    if(isNativeIteration(e)||e.op==="call"||Object.hasOwn(nativePrimitives,e.op)){
      const call=isNativeIteration(e)?e.op:e.callee??e.op,
        parameters=isNativeIteration(e)?[e.callee,...args.map(a=>child(a))]:args.map(a=>child(a));
      const parts=[call,"("];for(let i=0;i<parameters.length;i++){if(i)parts.push(", ");parts.push(parameters[i]);}
      parts.push(")");return atom(concat(parts));
    }
    const rule=nativeOperatorSyntax[e.op];
    if(!rule)throw new Error("Unsupported canonical source operation "+e.op);
    const parts=rule.kind==="conditional"?
      [child(args[0],rule.left+1)," ",rule.token," ",child(args[1],rule.right)," ",rule.delimiter," ",child(args[2],rule.right)]:
      rule.kind==="prefix"?[rule.token,child(args[0],rule.right)]:[child(args[0],rule.left)," ",rule.token," ",child(args[1],rule.right)];
    return {text:concat(parts),left:rule.left};
  }).map(v=>v.text);
}
export function renderNativeDeclaration(f,{mode="implementation",compact=false,maxCharacters=Infinity}={}){
  const lines=["fn "+f.name+"("+f.parameters.map(p=>p.name+":"+p.type).join(", ")+") -> "+f.resultType];
  if(mode==="signatures")return lines[0];
  const requirements=expressions([...f.requires,...f.ensures],maxCharacters);
  lines.push(...f.requires.map((_,i)=>"  requires "+requirements[i]),...f.ensures.map((_,i)=>"  ensures "+requirements[f.requires.length+i]));
  if(mode==="implementation"){
    const exact=compact?nativeConstructiveBody(f.ensures,f.body.op==="if"?f.resultType:undefined):undefined;
    if(exact&&nativeExpressionObjectHash(exact)===nativeExpressionObjectHash(f.body))lines[lines.length-1]+=";";
    else lines.push("  = "+expressions([f.body],maxCharacters)[0]+";");
  }
  const length=lines.reduce((n,x)=>n+x.length+1,0)-1;
  if(length>maxCharacters)throw new NativeSourceProjectionOverflow();
  return lines.join("\n");
}
export function renderNativeSource(input){
  const program=validateNativeProgram(input);
  return program.functions.map(f=>renderNativeDeclaration(f)).join("\n\n")+"\n";
}

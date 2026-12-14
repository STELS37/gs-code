// Exact scalar Python projection of validated native GS IR. Keep source names
// out of executable identifiers. Python ints preserve mathematical integers.
import {validateNativeProgram} from "./native-language.mjs";
const binary={add:"+",sub:"-",mul:"*",eq:"==",ne:"!=",lt:"<",lte:"<=",gt:">",gte:">=",and:"and",or:"or"};
const scalar=type=>type==="int"||type==="bool";
export function emitNativePythonScalarModule(input){
  const program=validateNativeProgram(input),functions=new Map(program.functions.map((f,i)=>[f.name,"f"+i]));
  const quote=s=>JSON.stringify(s);
  const lines=["# Generated from canonical GS Code scalar IR. Do not edit.",
    "semantic_hash = "+quote(program.semanticHash),"",
    "class NativeCompiledPreconditionError(ValueError):","    pass",""];
  for(const fn of program.functions){
    if(!scalar(fn.resultType)||fn.parameters.some(p=>!scalar(p.type)))throw new Error("Python scalar target requires int or bool");
    const names=new Map(fn.parameters.map((p,i)=>[p.name,"p"+i]));
    const emit=e=>{
      if(!scalar(e.type))throw new Error("Unsupported Python scalar expression type "+e.type);
      if(e.op==="literal"){
        if(e.type==="bool")return e.value?"True":"False";
        const value=BigInt(e.value);
        // Hexadecimal avoids Python's decimal conversion digit limit.
        return (value<0n?"-":"")+"0x"+(value<0n?-value:value).toString(16);
      }
      if(e.op==="var"&&names.has(e.name))return names.get(e.name);
      if(e.op==="call"&&functions.has(e.callee))return functions.get(e.callee)+"("+e.args.map(emit).join(", ")+")";
      if(e.op==="if")return "("+emit(e.args[1])+" if "+emit(e.args[0])+" else "+emit(e.args[2])+")";
      if(e.op==="neg"||e.op==="not")return "("+(e.op==="not"?"not ":"-")+emit(e.args[0])+")";
      if(Object.hasOwn(binary,e.op))return "("+emit(e.args[0])+" "+binary[e.op]+" "+emit(e.args[1])+")";
      throw new Error("Unsupported Python scalar expression "+e.op);
    };
    lines.push("def "+functions.get(fn.name)+"("+[...names.values()].join(", ")+"):");
    for(const p of fn.parameters)lines.push("    if type("+names.get(p.name)+") is not "+(p.type==="int"?"int":"bool")+":",
      "        raise TypeError("+quote("Invalid GS argument "+p.name)+")");
    for(const requirement of fn.requires)lines.push("    if not "+emit(requirement)+":",
      "        raise NativeCompiledPreconditionError("+quote("GS precondition failed for "+fn.name)+")");
    lines.push("    return "+emit(fn.body),"");
  }
  lines.push("native_functions = {"+program.functions.map(fn=>quote(fn.name)+": "+functions.get(fn.name)).join(", ")+"}","");
  return lines.join("\n");
}

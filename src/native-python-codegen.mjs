// Exact scalar Python projection of validated native GS IR. Keep source names
// out of executable identifiers. Python ints preserve mathematical integers.
import {validateNativeProgram} from "./native-language.mjs";
import {nativeFunctions as emitter} from "../scripts/legacy-archive/generated/native-emitter.mjs";
import {nativeOperatorSyntax} from "./native-semantics.mjs";
const operators=Object.freeze(Object.assign(Object.create(null),Object.fromEntries(Object.keys(nativeOperatorSyntax).map(op=>[op,emitter["py_"+op]]))));
const scalar=type=>type==="int"||type==="bool"||type==="text";
const pythonType=type=>type==="text"?"str":type;
const textPrimitives=Object.freeze({text_len:"_gs_text_len",text_at:"_gs_text_at",text_slice:"_gs_text_slice",text_concat:"_gs_text_concat"});
function usesText(program){
  const pending=program.functions.flatMap(fn=>[fn.body,...fn.requires]),seen=new Set();
  if(program.functions.some(fn=>fn.resultType==="text"||fn.parameters.some(p=>p.type==="text")))return true;
  while(pending.length){
    const e=pending.pop();
    if(seen.has(e))continue;
    seen.add(e);
    if(e.type==="text")return true;
    pending.push(...(e.args??[]));
  }
  return false;
}
export function emitNativePythonScalarModule(input){
  const program=validateNativeProgram(input),functions=new Map(program.functions.map((f,i)=>[f.name,"f"+i]));
  const quote=s=>JSON.stringify(s);
  const lines=["# Generated from canonical GS Code scalar IR. Do not edit.",
    "semantic_hash = "+quote(program.semanticHash),"",
    "class NativeCompiledPreconditionError(ValueError):","    pass",""];
  if(usesText(program))lines.push(
    "# GS text is a sequence of UTF-16 code units, including isolated surrogates.",
    "def _gs_text_bytes(s):",
    "    return s.encode('utf-16-le', 'surrogatepass')",
    "",
    "def _gs_text(s):",
    "    return s if s.isascii() else _gs_text_bytes(s).decode('utf-16-le', 'surrogatepass')",
    "",
    "def _gs_text_len(s):",
    "    return len(s) if s.isascii() else len(_gs_text_bytes(s)) // 2",
    "",
    "def _gs_text_at(s, i):",
    "    if s.isascii():",
    "        return ord(s[i]) if 0 <= i < len(s) else -1",
    "    data = _gs_text_bytes(s)",
    "    return int.from_bytes(data[2*i:2*i+2], 'little') if 0 <= i < len(data)//2 else -1",
    "",
    "def _gs_text_slice(s, a, b):",
    "    if s.isascii():",
    "        return s[max(0,a):max(0,b)]",
    "    data = _gs_text_bytes(s)",
    "    n = len(data)//2",
    "    return data[2*min(n,max(0,a)):2*min(n,max(0,b))].decode('utf-16-le', 'surrogatepass')",
    "",
    "def _gs_text_concat(a,b):",
    "    return _gs_text(a+b)",
    "");
  for(const fn of program.functions){
    if(!scalar(fn.resultType)||fn.parameters.some(p=>!scalar(p.type)))throw new Error("Python scalar target requires int, bool or text");
    const names=new Map(fn.parameters.map((p,i)=>[p.name,"p"+i]));
    const emit=e=>{
      if(!scalar(e.type))throw new Error("Unsupported Python scalar expression type "+e.type);
      if(e.op==="literal"){
        if(e.type==="bool")return e.value?"True":"False";
        if(e.type==="text")return quote(e.value);
        const value=BigInt(e.value);
        // Hexadecimal avoids Python's decimal conversion digit limit.
        return emitter.py_int(value<0n?"-":"",(value<0n?-value:value).toString(16));
      }
      if(e.op==="var"&&names.has(e.name))return names.get(e.name);
      if(e.op==="call"&&functions.has(e.callee))return emitter.emit_call(functions.get(e.callee),e.args.map(emit).join(", "));
      if(Object.hasOwn(textPrimitives,e.op))return emitter.emit_call(textPrimitives[e.op],e.args.map(emit).join(", "));
      if(e.op==="u32")return "(("+emit(e.args[0])+") & 4294967295)";
      if(e.op==="u32_mul_hi"){const [a,b]=e.args.map(emit);return "((("+a+" & 4294967295) * ("+b+" & 4294967295)) >> 32)";}
      if(e.op==="u32_rotl_pair"){
        const [a,b,c]=e.args.map(emit);
        return "((lambda x,n: ((x << n) | (x >> (64-n))) & 4294967295)((("+a+") & 4294967295) | ((("+b+") & 4294967295) << 32), ("+c+") & 63))";
      }
      if(["u32_add","u32_sub","u32_mul","u32_and","u32_or","u32_xor","u32_shl","u32_shr","u32_rotl","u32_rotr"].includes(e.op)){
        const [a,b]=e.args.map(emit),x="(("+a+") & 4294967295)",y="(("+b+") & 4294967295)",n="(("+b+") & 31)";
        const op={u32_add:"+",u32_sub:"-",u32_mul:"*",u32_and:"&",u32_or:"|",u32_xor:"^",u32_shl:"<<",u32_shr:">>"}[e.op];
        if(op)return "(("+x+" "+op+" "+(["u32_shl","u32_shr"].includes(e.op)?n:y)+") & 4294967295)";
        return "((lambda x,n: ((x "+(e.op==="u32_rotl"?"<<":">>")+" n) | (x "+(e.op==="u32_rotl"?">>":"<<")+" (32-n))) & 4294967295)("+x+","+n+"))";
      }
      const render=operators[e.op];
      if(render)return render(...e.args.map(emit));
      throw new Error("Unsupported Python scalar expression "+e.op);
    };
    lines.push("def "+functions.get(fn.name)+"("+[...names.values()].join(", ")+"):");
    for(const p of fn.parameters){
      const name=names.get(p.name);
      lines.push("    if type("+name+") is not "+pythonType(p.type)+":",
        "        raise TypeError("+quote("Invalid GS argument "+p.name)+")");
      if(p.type==="text")lines.push("    "+name+" = _gs_text("+name+")");
    }
    for(const requirement of fn.requires)lines.push("    if not "+emit(requirement)+":",
      "        raise NativeCompiledPreconditionError("+quote("GS precondition failed for "+fn.name)+")");
    lines.push("    return "+emit(fn.body),"");
  }
  lines.push("native_functions = {"+program.functions.map(fn=>quote(fn.name)+": "+functions.get(fn.name)).join(", ")+"}","");
  return lines.join("\n");
}

// Lossless semantic source projection. Comments and whitespace are not part
// of canonical IR; parenthesize expressions so reparsing preserves the tree.
import {validateNativeProgram} from "./native-language.mjs";
import {nativePrimitives,isNativeIteration} from "./native-values.mjs";
import {nativeOperatorSyntax} from "./native-syntax.mjs";
function expression(e,min=0){
  if(e.op==="literal")return e.type==="text"?JSON.stringify(e.value):e.type==="int"&&e.value.startsWith("-")?"int("+e.value+")":String(e.value);
  if(e.op==="var")return e.name;
  if(isNativeIteration(e))return e.op+"("+[e.callee,...e.args.map(arg=>expression(arg))].join(", ")+")";
  if(e.op==="call"||Object.hasOwn(nativePrimitives,e.op))return (e.callee??e.op)+"("+e.args.map(arg=>expression(arg)).join(", ")+")";
  const rule=nativeOperatorSyntax[e.op];
  if(!rule)throw new Error("Unsupported canonical source operation "+e.op);
  let text;
  if(rule.kind==="conditional"){
    text=expression(e.args[0],rule.left+1)+" "+rule.token+" "+expression(e.args[1],rule.right)+" "+rule.delimiter+" "+expression(e.args[2],rule.right);
  }else if(rule.kind==="prefix"){
    text=rule.token+expression(e.args[0],rule.right);
  }else{
    text=expression(e.args[0],rule.left)+" "+rule.token+" "+expression(e.args[1],rule.right);
  }
  return rule.left<min?"("+text+")":text;
}
export function renderNativeSource(input){
  const program=validateNativeProgram(input);
  return program.functions.map(f=>[
    "fn "+f.name+"("+f.parameters.map(p=>p.name+":"+p.type).join(", ")+") -> "+f.resultType,
    ...f.requires.map(e=>"  requires "+expression(e)),
    ...f.ensures.map(e=>"  ensures "+expression(e)),
    "  = "+expression(f.body)+";"
  ].join("\n")).join("\n\n")+"\n";
}

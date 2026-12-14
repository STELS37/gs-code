// Lossless semantic source projection. Comments and whitespace are not part
// of canonical IR; parenthesize expressions so reparsing preserves the tree.
import {validateNativeProgram} from "./native-language.mjs";
import {nativePrimitives,isNativeIteration} from "./native-values.mjs";
const binary={or:["||",1],and:["&&",2],eq:["==",3],ne:["!=",3],
  lt:["<",4],lte:["<=",4],gt:[">",4],gte:[">=",4],add:["+",5],sub:["-",5],mul:["*",6]};
function expression(e,min=0){
  if(e.op==="literal")return e.type==="text"?JSON.stringify(e.value):e.type==="int"&&e.value.startsWith("-")?"int("+e.value+")":String(e.value);
  if(e.op==="var")return e.name;
  if(isNativeIteration(e))return e.op+"("+[e.callee,...e.args.map(arg=>expression(arg))].join(", ")+")";
  if(e.op==="call"||Object.hasOwn(nativePrimitives,e.op))return (e.callee??e.op)+"("+e.args.map(arg=>expression(arg)).join(", ")+")";
  let text,precedence;
  if(e.op==="if"){
    precedence=0;
    text=expression(e.args[0],1)+" ? "+expression(e.args[1])+" : "+expression(e.args[2]);
  }else if(e.op==="neg"||e.op==="not"){
    precedence=7;
    text=(e.op==="neg"?"-":"!")+expression(e.args[0],7);
  }else if(Object.hasOwn(binary,e.op)){
    const [operator,p]=binary[e.op];precedence=p;
    text=expression(e.args[0],p)+" "+operator+" "+expression(e.args[1],p+1);
  }else throw new Error("Unsupported canonical source operation "+e.op);
  return precedence<min?"("+text+")":text;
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

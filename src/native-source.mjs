// Lossless semantic source projection. Comments and whitespace are not part
// of canonical IR; parenthesize expressions so reparsing preserves the tree.
import {validateNativeProgram,compileNative,nativeConstructiveBody,nativeInlineStepName,nativeContractResultTypes} from "./native-language.mjs";
import {nativePrimitives,isNativeIteration} from "./native-values.mjs";
import {nativeSignaturePlans} from "./native-semantics.mjs";
import {nativeOperatorSyntax} from "./native-syntax.mjs";
import {mapNativeExpressionGraph,nativeExpressionObjectHash} from "./native-expression-graph.mjs";
import {nativeGraphSchema} from "./native-program-codec.mjs";
// Each piece carries its binding power. Work bottom-up once per
// shared node, and check lengths before concatenation. An exponential
// expansion is never allocated merely to decide whether to send a DAG.
export class NativeSourceProjectionOverflow extends Error{
  constructor(){super("Native source projection is larger than its compact representation");}
}
function expressions(roots,maxCharacters=Infinity,bindings=false,stepSource){
  function concat(parts){
    let length=0;
    for(const part of parts){length+=part.length;if(length>maxCharacters)throw new NativeSourceProjectionOverflow();}
    return parts.join("");
  }
  const atom=text=>({text,left:Infinity}),child=(v,min=0)=>v.left<min?concat(["(",v.text,")"]):v.text;
  function render(e,args){
    if(e.op==="literal")return atom(e.type==="text"?JSON.stringify(e.value):e.type==="int"&&e.value.startsWith("-")?"int("+e.value+")":String(e.value));
    if(e.op==="var")return atom(e.name);
    if(isNativeIteration(e)||e.op==="call"||Object.hasOwn(nativePrimitives,e.op)){
      const iteration=isNativeIteration(e),call=iteration?e.op:e.callee??e.op;
      const operands=args.map(a=>child(a)),step=iteration?stepSource?.(e):undefined;
      const parameters=!iteration?operands:typeof step==="object"?
        [...operands.slice(0,step.argumentCount),step.text]:[step??e.callee,...operands];
      const parts=[call,"("];for(let i=0;i<parameters.length;i++){if(i)parts.push(", ");parts.push(parameters[i]);}
      parts.push(")");return atom(concat(parts));
    }
    const rule=nativeOperatorSyntax[e.op];
    if(!rule)throw new Error("Unsupported canonical source operation "+e.op);
    // Recover a chain only from the exact left-associated conjunction.
    // A shared spelling alone is not enough: the middle typed expression
    // must also be identical. Keep grouping of every other conjunction.
    if(e.op==="and"){
      const [left,right]=args,a=left.relation,b=right.relation;
      if(a&&b?.single&&(a.end===b.start||
          nativeExpressionObjectHash(a.end)===nativeExpressionObjectHash(b.start))){
        return {text:concat([left.text,b.suffix]),left:right.left,relation:{start:a.start,end:b.end}};
      }
    }
    if(rule.chain){
      const suffix=concat([" ",rule.token," ",child(args[1],rule.right)]);
      return {text:concat([child(args[0],rule.left),suffix]),left:rule.left,
        relation:{start:e.args[0],end:e.args[1],suffix,single:true}};
    }
    const parts=rule.kind==="conditional"?
      [child(args[0],rule.left+1)," ",rule.token," ",child(args[1],rule.right)," ",rule.delimiter," ",child(args[2],rule.right)]:
      rule.kind==="prefix"?[rule.token,child(args[0],rule.right)]:[child(args[0],rule.left)," ",rule.token," ",child(args[1],rule.right)];
    return {text:concat(parts),left:rule.left};
  }
  if(!bindings)return mapNativeExpressionGraph(roots,render).map(v=>v.text);
  // Bind only subgraphs whose actual source occurrences cost more than
  // their definition and references. Each root keeps its own lexical
  // scope. The flat definition list does not deepen the semantic graph.
  return roots.map(root=>{
    const incoming=new Map(),names=new Set(),definitions=[];
    mapNativeExpressionGraph([root],e=>{
      if(e.op==="var")names.add(e.name);
      if(e.callee)names.add(e.callee);
      for(const a of e.args??[])incoming.set(a,(incoming.get(a)??0)+1);
    });
    let serial=0,definitionCharacters=0;
    function nextName(){let name;do{name="v"+serial++;}while(names.has(name));return name;}
    const [value]=mapNativeExpressionGraph([root],(e,args)=>{
      const piece=render(e,args),count=incoming.get(e)??0;
      if(count<2||!e.args?.length)return piece;
      const name=nextName(),overhead=definitions.length?2:8;
      const definition=name+" = "+piece.text;
      if(count*piece.text.length<=count*name.length+definition.length+overhead)return piece;
      definitionCharacters+=definition.length+overhead;
      if(definitionCharacters>maxCharacters)throw new NativeSourceProjectionOverflow();
      names.add(name);definitions.push(definition);return atom(name);
    });
    return definitions.length?concat(["let ",definitions.join(", ")," in ",value.text]):value.text;
  });
}
export function renderNativeDeclaration(f,{mode="implementation",compact=false,maxCharacters=Infinity,bindings=compact,stepSource,inferReturn=compact}={}){
  const signature="fn "+f.name+"("+f.parameters.map(p=>p.name+":"+p.type).join(", ")+")";
  if(mode==="signatures")return signature+" -> "+f.resultType;
  const exact=mode==="implementation"&&compact?nativeConstructiveBody(f.ensures,f.body.op==="if"?f.resultType:undefined):undefined;
  const omitBody=exact&&nativeExpressionObjectHash(exact)===nativeExpressionObjectHash(f.body);
  const inferred=mode==="implementation"&&inferReturn&&
    (!omitBody||nativeContractResultTypes(f.ensures).length===1);
  const lines=[signature+(inferred?"":" -> "+f.resultType)];
  const requirements=expressions([...f.requires,...f.ensures],maxCharacters,bindings,stepSource);
  const pre=f.requires.map((_,i)=>"  requires "+requirements[i]);
  const post=f.ensures.map((_,i)=>"  ensures "+requirements[f.requires.length+i]);
  lines.push(...pre);
  if(!inferred||omitBody)lines.push(...post);
  if(mode==="implementation"){
    if(!omitBody)lines.push("  = "+expressions([f.body],maxCharacters,bindings,stepSource)[0]);
    if(inferred&&!omitBody)lines.push(...post);
    lines[lines.length-1]+=";";
  }
  const length=lines.reduce((n,x)=>n+x.length+1,0)-1;
  if(length>maxCharacters)throw new NativeSourceProjectionOverflow();
  return lines.join("\n");
}
export function renderNativeSource(input){
  const program=validateNativeProgram(input),bindings=program.schema===nativeGraphSchema;
  const explicit=program.functions.map(f=>renderNativeDeclaration(f,{bindings,inferReturn:true})).join("\n\n")+"\n";
  // Generated steps are ordinary declarations. Recover anonymous source
  // from an exact generated suffix, without making its technical names
  // part of the authored algorithm. Repeated or independently referenced
  // helpers can remain named if that is the smaller lossless projection.
  const steps=new Map();
  let first=program.functions.length;
  while(first){
    const f=program.functions[first-1];
    if(!f.name.startsWith("gs_step_")||f.requires.length||f.ensures.length!==1||
      f.ensures[0].op!=="literal"||f.ensures[0].value!==true||
      f.name!==nativeInlineStepName(f.parameters,f.resultType,nativeExpressionObjectHash(f.body)))break;
    steps.set(f.name,f);first--;
  }
  if(!steps.size||!first)return explicit;
  let directReference=false;
  mapNativeExpressionGraph(program.functions.map(f=>f.body),e=>{
    if(e.op==="call"&&steps.has(e.callee))directReference=true;
  });
  if(directReference)return explicit;
  const budget=explicit.length;
  function projectSteps(trailing,recoverCaptures){
    const memo=new Map();
    function stepSource(e){
      const f=steps.get(e.callee);
      if(!f)return e.callee;
      const names=new Set(),slots=new Map(),firstUse=new Set();
      mapNativeExpressionGraph([f.body],n=>{
        if(n.callee)names.add(n.callee);
        if(n.op==="var")firstUse.add(n.name);
      });
      // Only variable-valued suffix operands can become lexical captures.
      // Preserve the exact first-use capture order and never move a partial
      // or computed operand into the step's demand-dependent body.
      const rule=nativeSignaturePlans[e.op];
      let captured=[];
      if(trailing&&recoverCaptures){
        const suffix=e.args.slice(rule.minimum),parameters=f.parameters.slice(rule.prefix.length);
        const ordered=[...firstUse].filter(name=>parameters.some(p=>p.name===name));
        if(suffix.length===parameters.length&&suffix.every(v=>v.op==="var")&&
          new Set(suffix.map(v=>v.name)).size===suffix.length&&
          ordered.length===parameters.length&&ordered.every((name,i)=>name===parameters[i].name)){
          captured=suffix;
        }
      }
      const key=JSON.stringify([f.name,e.op,captured.map(v=>v.name)]);
      if(memo.has(key))return memo.get(key);
      const localCount=f.parameters.length-captured.length;
      captured.forEach((v,i)=>{names.add(v.name);slots.set(f.parameters[localCount+i].name,v.name);});
      const role=e.op==="map_ints"?["v","i"]:e.op==="fold"?["a","v","i"]:["a","i"];
      const parameters=f.parameters.slice(0,localCount).map((p,i)=>{
        let name=role[i]??"c"+(i-role.length);while(names.has(name))name+="_";
        names.add(name);slots.set(p.name,name);return trailing?name:name+":"+p.type;
      });
      const [body]=mapNativeExpressionGraph([f.body],(n,args)=>
        n.op==="var"?{...n,name:slots.get(n.name)}:args===undefined?n:{...n,args});
      const text="fn("+parameters.join(",")+")=>"+expressions([body],budget,bindings,stepSource)[0];
      if(text.length>budget)throw new NativeSourceProjectionOverflow();
      const value=trailing?{text,argumentCount:e.args.length-captured.length}:text;
      memo.set(key,value);return value;
    }
    try{
      let used=0;const pieces=[];
      for(const f of program.functions.slice(0,first)){
        const piece=renderNativeDeclaration(f,{bindings,stepSource,inferReturn:true,maxCharacters:budget-used});
        used+=piece.length+(pieces.length?2:1);
        if(used>=budget)return;
        pieces.push(piece);
      }
      const source=pieces.join("\n\n")+"\n";
      // The source view is not a rewrite: declaration order, captures,
      // proof contracts and the complete original identity must agree.
      if(source.length<budget&&compileNative(source,{schema:program.schema}).semanticHash===program.semanticHash)
        return source;
    }catch(error){
      if(!(error instanceof NativeSourceProjectionOverflow)&&!String(error.message).startsWith("GS "))throw error;
    }
  }
  // Input-first notation can change the encounter order of nested step
  // declarations. Preserve the exact historical graph with the explicit
  // projection whenever that order or a lexical capture cannot be recovered.
  return projectSteps(true,true)??projectSteps(true,false)??projectSteps(false,false)??explicit;
}

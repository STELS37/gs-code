// Independent forward symbolic execution of an admitted TypeScript closure.
// The migration adapter composes return expressions backwards using compiler
// binding identities. This reference reparses the extracted source and uses
// lexical name environments and guarded return paths; it does not consume
// the adapter's expression graph or its return analysis.
import {createRequire} from "node:module";
let _ts;
const _tsRequire=createRequire(import.meta.url);
function _loadTs(){if(!_ts)_ts=_tsRequire("typescript");return _ts;}
const ts=new Proxy({},{get(_t,p){const m=_loadTs(),v=m[p];return typeof v==="function"?v.bind(m):v;},has(_t,p){return p in _loadTs();},ownKeys(){return Reflect.ownKeys(_loadTs());},getOwnPropertyDescriptor(_t,p){return Object.getOwnPropertyDescriptor(_loadTs(),p);}});
import {validateNativeProgram,nativeFunctionTotal} from "../native-language.mjs";
import {createNativeVerifier} from "../native-proof.mjs";
import {inlineNativeTotalEntry} from "../native-link.mjs";
import {nativeGraphSchema} from "../native-program-codec.mjs";
import {mapNativeExpressionGraph} from "../native-expression-graph.mjs";

export const sourceReferenceVersion="typescript-data-path-reference-v2";
export class SourceReferenceUndecided extends Error{}
const stop=reason=>{throw new SourceReferenceUndecided(reason);};
const uninitialized=Symbol("uninitialized");
const literal=(value,type=typeof value==="boolean"?"bool":"int")=>({op:"literal",value,type});
const term=(op,...args)=>({op,args,type:op==="if"?args[1].type:op==="text_concat"?"text":
  ["ints","ints_concat"].includes(op)?"ints":["add","sub","mul","neg","int_div","int_rem"].includes(op)?"int":"bool"});
const truth=literal(true);
const not=x=>x.op==="literal"&&typeof x.value==="boolean"?literal(!x.value):term("not",x);
const and=(a,b)=>a===null||b===null?null:a.op==="literal"&&a.value===true?b:
  b.op==="literal"&&b.value===true?a:term("and",a,b);
const or=(a,b)=>a===null?b:b===null?a:term("or",a,b);
const operators=Object.freeze({"+":"add","-":"sub","*":"mul","/":"int_div","%":"int_rem","<":"lt","<=":"lte",
  ">":"gt",">=":"gte","===":"eq","!==":"ne","&&":"and","||":"or"});
const type=node=>node?.kind===ts.SyntaxKind.BigIntKeyword?"int":
  node?.kind===ts.SyntaxKind.BooleanKeyword?"bool":
  node?.kind===ts.SyntaxKind.StringKeyword?"text":undefined;
export function buildTypeScriptSourceReference({source,entryName,parameterTypes,inputParameters},{maxWork=20000}={}){
  const sf=ts.createSourceFile("closure.ts",source,ts.ScriptTarget.Latest,true,ts.ScriptKind.TS);
  if(sf.parseDiagnostics.length)stop("reference-parse");
  const functions=new Map(),globals=new Map(),initializers=[];
  let work=0,pathCount=0;
  const tick=(n=1)=>{if((work+=n)>maxWork)stop("reference-work-budget");};
  function addBinding(map,name,value){
    if(map.has(name))stop("reference-duplicate-binding");
    map.set(name,value);
  }
  function constantStatement(statement){
    if(!ts.isVariableStatement(statement)||
      (statement.declarationList.flags&ts.NodeFlags.BlockScoped)!==ts.NodeFlags.Const)
      stop("reference-constant-statement");
    for(const d of statement.declarationList.declarations)
      if((!ts.isIdentifier(d.name)&&!ts.isObjectBindingPattern(d.name))||!d.initializer)stop("reference-constant-binding");
    return statement.declarationList.declarations;
  }
  for(const statement of sf.statements){
    tick();
    if(ts.isFunctionDeclaration(statement)&&statement.name&&statement.body)
      addBinding(functions,statement.name.text,statement);
    else for(const d of constantStatement(statement)){
      if(!ts.isIdentifier(d.name))stop("reference-module-binding");
      addBinding(globals,d.name.text,uninitialized);initializers.push(d);
    }
  }
  for(const name of functions.keys())if(globals.has(name))stop("reference-module-binding-conflict");
  function lookup(name,env){
    const value=env.has(name)?env.get(name):globals.get(name);
    if(value===undefined||value===uninitialized)stop("reference-unbound-or-uninitialized");
    return value;
  }
  // Record symbols are independent lexical values, not GS expression nodes.
  // They are reconstructed from the published flat ABI and interpreted by
  // ordinary source property lookup. Missing paths cannot silently become
  // symbolic values.
  const symbolicRecord=()=>({type:"record",fields:new Map()});
  function readField(value,key){
    if(value.type!=="record"||!value.fields.has(key))stop("reference-missing-record-field:"+key);
    return value.fields.get(key);
  }
  function bindingNames(pattern){
    if(ts.isIdentifier(pattern))return [pattern.text];
    if(!ts.isObjectBindingPattern(pattern))stop("reference-pattern");
    return pattern.elements.flatMap(e=>bindingNames(e.name));
  }
  function assignPattern(pattern,value,env){
    if(ts.isIdentifier(pattern)){env.set(pattern.text,value);return;}
    if(!ts.isObjectBindingPattern(pattern)||value.type!=="record")stop("reference-pattern");
    for(const e of pattern.elements){
      const key=e.propertyName??e.name;
      if(e.initializer||e.dotDotDotToken||!ts.isIdentifier(key)&&!ts.isStringLiteral(key))
        stop("reference-destructuring");
      assignPattern(e.name,readField(value,key.text),env);
    }
  }
  function expression(n,env,depth){
    tick();
    if(depth>128)stop("reference-expression-depth");
    const sub=x=>expression(x,env,depth+1);
    if(ts.isParenthesizedExpression(n))return sub(n.expression);
    if(ts.isIdentifier(n))return lookup(n.text,env);
    if(ts.isPropertyAccessExpression(n)&&!n.questionDotToken)return readField(sub(n.expression),n.name.text);
    if(ts.isElementAccessExpression(n)&&!n.questionDotToken&&ts.isStringLiteral(n.argumentExpression))
      return readField(sub(n.expression),n.argumentExpression.text);
    if(ts.isArrayLiteralExpression(n)){
      const chunks=[];let run=[];
      for(const element of n.elements){
        if(ts.isSpreadElement(element)){
          if(run.length){chunks.push(term("ints",...run));run=[];}
          const value=sub(element.expression);
          if(value.type!=="ints")stop("reference-collection-spread");
          chunks.push(value);
        }else{
          const value=sub(element);
          if(value.type!=="int")stop("reference-collection-element");
          run.push(value);
        }
      }
      if(run.length)chunks.push(term("ints",...run));
      return chunks.length?chunks.reduce((left,right)=>term("ints_concat",left,right)):term("ints");
    }
    if(ts.isBigIntLiteral(n))return literal(BigInt(n.getText(sf).slice(0,-1).replaceAll("_","")).toString());
    if(ts.isStringLiteral(n)||ts.isNoSubstitutionTemplateLiteral(n))return literal(n.text,"text");
    if(n.kind===ts.SyntaxKind.TrueKeyword)return truth;
    if(n.kind===ts.SyntaxKind.FalseKeyword)return literal(false);
    if(ts.isPrefixUnaryExpression(n)){
      if(n.operator===ts.SyntaxKind.MinusToken)return term("neg",sub(n.operand));
      if(n.operator===ts.SyntaxKind.ExclamationToken)return term("not",sub(n.operand));
      stop("reference-unary");
    }
    if(ts.isBinaryExpression(n)){
      const op=operators[n.operatorToken.getText(sf)];
      if(!op)stop("reference-binary");
      const left=sub(n.left),right=sub(n.right);
      return term(op==="add"&&left.type==="text"&&right.type==="text"?"text_concat":op,left,right);
    }
    if(ts.isConditionalExpression(n))return term("if",sub(n.condition),sub(n.whenTrue),sub(n.whenFalse));
    if(ts.isTemplateExpression(n)){
      const parts=[literal(n.head.text,"text")];
      for(const span of n.templateSpans){
        parts.push(sub(span.expression));
        if(span.literal.text)parts.push(literal(span.literal.text,"text"));
      }
      return parts.reduce((left,right)=>term("text_concat",left,right));
    }
    if(ts.isCallExpression(n)&&ts.isIdentifier(n.expression)){
      const name=n.expression.text;
      if(env.has(name)||globals.has(name)||!functions.has(name))stop("reference-call-binding");
      return invoke(functions.get(name),n.arguments.map(sub),depth+1);
    }
    stop("reference-expression");
  }
  // In this immutable fragment a block has a single lexical environment on
  // all fallthrough paths. Merge their guards, but keep each return value
  // under its own guard. No backwards continuation is used here.
  function execute(statements,outer,guard,depth,root=false){
    if(depth>128)stop("reference-block-depth");
    const env=new Map(outer),locals=new Set(),returned=[];
    for(const s of statements)if(ts.isVariableStatement(s)){
      for(const d of constantStatement(s)){
        for(const name of bindingNames(d.name)){
          if(locals.has(name)||root&&outer.has(name))stop("reference-duplicate-local");
          locals.add(name);env.set(name,uninitialized);
        }
      }
    }
    let live=guard;
    for(const statement of statements){
      tick();
      if(live===null)break;
      const value=n=>expression(n,env,depth+1);
      const branch=(s,g)=>execute(ts.isBlock(s)?s.statements:[s],env,g,depth+1);
      if(ts.isVariableStatement(statement)){
        for(const d of constantStatement(statement))assignPattern(d.name,value(d.initializer),env);
      }else if(ts.isReturnStatement(statement)){
        if(!statement.expression)stop("reference-missing-return");
        returned.push({guard:live,value:value(statement.expression)});
        pathCount++;live=null;
      }else if(ts.isIfStatement(statement)){
        const condition=value(statement.expression);
        const yes=branch(statement.thenStatement,and(live,condition));
        const no=statement.elseStatement?branch(statement.elseStatement,and(live,not(condition))):
          {returned:[],fallthrough:and(live,not(condition))};
        returned.push(...yes.returned,...no.returned);
        live=or(yes.fallthrough,no.fallthrough);
      }else if(ts.isBlock(statement)){
        const block=branch(statement,live);
        returned.push(...block.returned);live=block.fallthrough;
      }else stop("reference-statement");
    }
    return {returned,fallthrough:live};
  }
  const active=new Set();
  function invoke(fn,args,depth){
    tick();
    if(depth>128||active.has(fn)||args.length!==fn.parameters.length)stop("reference-call-domain");
    const env=new Map();
    for(let i=0;i<args.length;i++){
      const p=fn.parameters[i];
      if(!ts.isIdentifier(p.name))stop("reference-parameter");
      addBinding(env,p.name.text,args[i]);
    }
    active.add(fn);
    try{
      const {returned,fallthrough}=execute(fn.body.statements,env,truth,depth+1,true);
      if(fallthrough!==null||!returned.length)stop("reference-incomplete-return");
      // Exhaustiveness follows from every syntactic path ending in return.
      // The final alternative is reached only when previous guards fail.
      let result=returned.at(-1).value;
      for(let i=returned.length-2;i>=0;i--)result=term("if",returned[i].guard,returned[i].value,result);
      return result;
    }finally{active.delete(fn);}
  }
  for(const d of initializers)globals.set(d.name.text,expression(d.initializer,new Map(),0));
  const entry=functions.get(entryName);
  if(!entry)stop("reference-missing-entry");
  let parameters,args;
  if(inputParameters){
    if(inputParameters.length!==entry.parameters.length)stop("reference-layout-arity");
    parameters=[];args=[];
    for(let i=0;i<inputParameters.length;i++){
      const p=inputParameters[i],source=entry.parameters[i],direct=type(source.type);
      if(!ts.isIdentifier(source.name)||source.name.text!==p.source||direct&&direct!==p.type)
        stop("reference-layout-binding");
      const variable=f=>{
        if(f.native!=="p"+parameters.length||!["int","bool","text","ints"].includes(f.type))
          stop("reference-layout-slot");
        parameters.push({name:f.native,type:f.type});
        return {op:"var",name:f.native,type:f.type};
      };
      if(p.type!=="record"){
        if(p.fields.length!==1||p.fields[0].path.length||p.fields[0].type!==p.type)
          stop("reference-layout-scalar");
        args.push(variable(p.fields[0]));continue;
      }
      const root=symbolicRecord();
      function install(path,value){
        let node=root;
        for(let j=0;j<path.length;j++){
          const key=path[j],last=j===path.length-1;
          if(node.type!=="record")stop("reference-layout-conflict");
          if(last&&value){
            if(node.fields.has(key))stop("reference-layout-duplicate");
            node.fields.set(key,value);return;
          }
          if(!node.fields.has(key))node.fields.set(key,symbolicRecord());
          node=node.fields.get(key);
        }
        if(node.type!=="record")stop("reference-layout-conflict");
      }
      for(const path of p.records)install(path);
      for(const f of p.fields)install(f.path,variable(f));
      args.push(root);
    }
    if(parameterTypes&&(parameterTypes.length!==parameters.length||
       parameterTypes.some((t,i)=>t!==parameters[i].type)))stop("reference-layout-type");
  }else{
    parameters=entry.parameters.map((p,i)=>{
      const direct=type(p.type),mapped=parameterTypes?.[i];
      if(direct&&mapped&&direct!==mapped)stop("reference-signature-mismatch");
      const selected=direct??mapped;
      if(!["int","bool","text","ints"].includes(selected))stop("reference-signature");
      return {name:"p"+i,type:selected};
    });
    args=parameters.map(p=>({op:"var",name:p.name,type:p.type}));
  }
  const body=invoke(entry,args,0);
  if(body.type==="record")stop("reference-record-result");
  const [size]=mapNativeExpressionGraph([body],(node,children)=>
    Math.min(100001,1+(children??[]).reduce((n,x)=>n+x,0)));
  if(size>100000)stop("reference-size-budget");
  const program=validateNativeProgram({schema:nativeGraphSchema,functions:[{
    name:"entry",parameters,resultType:type(entry.type)??body.type,requires:[],ensures:[],body}]});
  return {program,work,pathCount};
}

// Compare the independently derived source result against the actual
// candidate with the existing native relational verifier. A single
// directional comparison is sufficient here because both programs are
// total over the same typed scalar domain (no preconditions).
export async function proveTypeScriptSourceReference(closure,input,{verifier,maxWork}={}){
  const candidate=validateNativeProgram(input);
  let reference;
  try{reference=buildTypeScriptSourceReference(closure,{maxWork});}
  catch(error){
    if(error instanceof SourceReferenceUndecided||/expression nesting exceeds/.test(error.message))
      return {schema:"gs-code/migration-source-proof-v1",reference:sourceReferenceVersion,
        candidateHash:candidate.semanticHash,status:"unknown",reason:error.message};
    throw error;
  }
  const {program,work,pathCount}=reference;
  const evidence={schema:"gs-code/migration-source-proof-v1",reference:sourceReferenceVersion,
    referenceHash:program.semanticHash,candidateHash:candidate.semanticHash,work,pathCount,
    scope:closure.inputParameters?
      "All typed projected inputs of the isolated immutable plain-data record model; not arbitrary JS object behavior or host integration.":
      "All typed value inputs of the isolated lexical source model (scalars and dense integer collections); not enclosing module initialization or host integration."};
  if(!nativeFunctionTotal(program,"entry")||!nativeFunctionTotal(candidate,"entry"))
    return {...evidence,status:"unknown",reason:"reference-or-candidate-is-not-total"};
  const own=verifier===undefined;
  verifier??=await createNativeVerifier({proofSpace:false});
  try{
    let comparison=await verifier.compareBehavior(program,candidate),substitution;
    if(comparison.status==="not-established"&&candidate.functions.length>1){
      const inlined=inlineNativeTotalEntry(candidate,"entry");
      if(inlined.status==="equivalent"&&inlined.calls){
        const alternative=await verifier.compareBehavior(program,inlined.program);
        if(alternative.status!=="not-established"){
          comparison=alternative;
          substitution={schema:"gs-code/total-call-substitution-v1",expandedHash:inlined.program.semanticHash,
            calls:inlined.calls,work:inlined.work};
        }
      }
    }
    const entry=comparison.functions.find(f=>f.name==="entry");
    if(comparison.status==="preserved"&&(entry?.status==="preserved"||comparison.identical===1)){
      const {method,proofMethod,proofBackend,comparisonHash,certificateAvailable}=entry??{};
      const established=method??proofMethod??(comparison.identical===1?"canonical-execution-identity":"symbolic-equivalence");
      return {...evidence,status:"proven",method:substitution?"total-call-substitution/"+established:established,
        ...(substitution?{substitution}:{}),...(proofBackend?{proofBackend}:{}),...(comparisonHash?{comparisonHash}:{}),
        certificateAvailable:certificateAvailable??false};
    }
    return {...evidence,status:comparison.status==="changed"?"failed":"unknown",
      ...(substitution?{substitution}:{}),...(entry?{comparison:entry}:{reason:comparison.status})};
  }finally{if(own)await verifier.close();}
}

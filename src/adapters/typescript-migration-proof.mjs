// Independent forward symbolic execution of an admitted TypeScript closure.
// The migration adapter composes return expressions backwards using compiler
// binding identities. This reference reparses the extracted source with a
// self-contained 100% zero-dependency parser and uses lexical name environments
// and guarded return paths; it does not consume the adapter's expression graph
// or its return analysis, and requires ZERO external npm packages.
import {validateNativeProgram,nativeFunctionTotal} from "../native-language.mjs";
import {createNativeVerifier} from "../native-proof.mjs";
import {inlineNativeTotalEntry} from "../native-codegen.mjs";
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

// ── Self-contained Zero-Dependency Tokenizer & Parser for Closed TS Fragment ──
function decodeEscape(ch){
  switch(ch){
    case "n":return "\n";case "r":return "\r";case "t":return "\t";
    case "b":return "\b";case "f":return "\f";case "v":return "\v";
    case "0":return "\0";default:return ch;
  }
}
function tokenizeRef(src){
  const toks=[];
  let i=0,n=src.length;
  const isIdStart=c=>(c>=65&&c<=90)||(c>=97&&c<=122)||c===95||c===36;
  const isIdPart=c=>isIdStart(c)||(c>=48&&c<=57);
  const readTemplateChunk=(startQuote)=>{
    let val="";
    while(i<n){
      const c=src.charCodeAt(i);
      if(c===92){
        i++;
        if(i>=n)stop("reference-parse");
        if(src[i]==="u"&&src[i+1]==="{"){
          const end=src.indexOf("}",i+2);if(end<0)stop("reference-parse");
          val+=String.fromCodePoint(parseInt(src.slice(i+2,end),16));i=end+1;
        }else if(src[i]==="u"){val+=String.fromCharCode(parseInt(src.slice(i+1,i+5),16));i+=5;}
        else if(src[i]==="x"){val+=String.fromCharCode(parseInt(src.slice(i+1,i+3),16));i+=3;}
        else{val+=decodeEscape(src[i]);i++;}
        continue;
      }
      if(c===96){i++;return {text:val,tail:true};}
      if(c===36&&src.charCodeAt(i+1)===123){i+=2;return {text:val,tail:false};}
      val+=src[i++];
    }
    stop("reference-parse");
  };
  const braceDepthStack=[];
  while(i<n){
    const c=src.charCodeAt(i);
    if(c===32||c===9||c===10||c===13){i++;continue;}
    if(c===47&&src.charCodeAt(i+1)===47){i+=2;while(i<n&&src.charCodeAt(i)!==10)i++;continue;}
    if(c===47&&src.charCodeAt(i+1)===42){
      i+=2;while(i+1<n&&!(src.charCodeAt(i)===42&&src.charCodeAt(i+1)===47))i++;
      if(i+1>=n)stop("reference-parse");
      i+=2;continue;
    }
    if(c===34||c===39){
      const q=c;i++;let val="";
      while(i<n){
        const ch=src.charCodeAt(i);
        if(ch===92){
          i++;if(i>=n)stop("reference-parse");
          if(src[i]==="u"&&src[i+1]==="{"){
            const end=src.indexOf("}",i+2);if(end<0)stop("reference-parse");
            val+=String.fromCodePoint(parseInt(src.slice(i+2,end),16));i=end+1;
          }else if(src[i]==="u"){val+=String.fromCharCode(parseInt(src.slice(i+1,i+5),16));i+=5;}
          else if(src[i]==="x"){val+=String.fromCharCode(parseInt(src.slice(i+1,i+3),16));i+=3;}
          else{val+=decodeEscape(src[i]);i++;}
          continue;
        }
        if(ch===q){i++;break;}
        if(ch===10||ch===13)stop("reference-parse");
        val+=src[i++];
      }
      toks.push({type:"string",value:val});continue;
    }
    if(c===96){
      i++;
      const chunk=readTemplateChunk();
      if(chunk.tail){toks.push({type:"string",value:chunk.text});}
      else{toks.push({type:"tplHead",value:chunk.text});braceDepthStack.push(0);}
      continue;
    }
    if(c===123&&braceDepthStack.length){braceDepthStack[braceDepthStack.length-1]++;toks.push({type:"punct",value:"{"});i++;continue;}
    if(c===125&&braceDepthStack.length){
      if(braceDepthStack[braceDepthStack.length-1]===0){
        i++;
        const chunk=readTemplateChunk();
        if(chunk.tail){braceDepthStack.pop();toks.push({type:"tplTail",value:chunk.text});}
        else{toks.push({type:"tplMid",value:chunk.text});}
        continue;
      }
      braceDepthStack[braceDepthStack.length-1]--;toks.push({type:"punct",value:"}"});i++;continue;
    }
    if(c>=48&&c<=57){
      const start=i;i++;
      while(i<n&&(isIdPart(src.charCodeAt(i))||src.charCodeAt(i)===95))i++;
      const raw=src.slice(start,i);
      if(raw.endsWith("n")){toks.push({type:"bigint",value:raw});}
      else{toks.push({type:"number",value:raw});}
      continue;
    }
    if(isIdStart(c)){
      const start=i;i++;
      while(i<n&&isIdPart(src.charCodeAt(i)))i++;
      toks.push({type:"id",value:src.slice(start,i)});continue;
    }
    const s3=src.slice(i,i+3);
    if(s3==="==="||s3==="!=="||s3==="..."){toks.push({type:"punct",value:s3});i+=3;continue;}
    const s2=src.slice(i,i+2);
    if(s2==="<="||s2===">="||s2==="&&"||s2==="||"||s2==="=>"||s2==="?."){toks.push({type:"punct",value:s2});i+=2;continue;}
    toks.push({type:"punct",value:src[i++]});
  }
  toks.push({type:"eof",value:""});
  return toks;
}

function parseRefProgram(source){
  const toks=tokenizeRef(source);
  let pos=0;
  const peek=(off=0)=>toks[Math.min(pos+off,toks.length-1)];
  const next=()=>toks[pos++];
  const eat=(val)=>{if(peek().value===val){pos++;return true;}return false;};
  const expect=(val)=>{if(peek().value!==val)stop("reference-parse");pos++;};

  function parseTypeAnnotation(){
    // Returns "int" | "bool" | "text" | undefined; skips complex TS type annotations cleanly.
    const start=pos;
    if(peek().type==="id"&&(peek().value==="bigint"||peek().value==="boolean"||peek().value==="string")){
      const kw=peek().value;
      const nxt=peek(1).value;
      if(nxt===","||nxt===")"||nxt==="{"||nxt==="="||nxt===";"||nxt===""||nxt==="}"){
        pos++;
        return kw==="bigint"?"int":kw==="boolean"?"bool":"text";
      }
    }
    let angle=0,brace=0,paren=0,brack=0;
    while(peek().type!=="eof"){
      const v=peek().value;
      if(angle===0&&brace===0&&paren===0&&brack===0){
        if(v===","||v===")"||v==="="||v===";")break;
        if(v==="{"&&pos>start){
          // Distinguish `{` starting function body vs object type literal
          const prev=toks[pos-1]?.value;
          if(prev!==":"&&prev!=="|"&&prev!=="&"&&prev!=="=>"&&prev!=="readonly")break;
        }
      }
      if(v==="<")angle++;else if(v===">"&&angle>0)angle--;
      else if(v==="{")brace++;else if(v==="}"&&brace>0)brace--;
      else if(v==="(")paren++;else if(v===")"&&paren>0)paren--;
      else if(v==="[")brack++;else if(v==="]"&&brack>0)brack--;
      pos++;
    }
    return undefined;
  }

  function parsePattern(){
    if(peek().type==="id")return {kind:"id",name:next().value};
    if(eat("{")){
      const elements=[];
      while(peek().value!=="}"&&peek().type!=="eof"){
        if(peek().value==="...")stop("reference-destructuring");
        let propName;
        if(peek().type==="id"||peek().type==="string"){propName=next().value;}
        else stop("reference-destructuring");
        let target;
        if(eat(":")){target=parsePattern();}
        else{target={kind:"id",name:propName};}
        if(peek().value==="=")stop("reference-destructuring");
        elements.push({key:propName,target});
        if(!eat(","))break;
      }
      expect("}");
      return {kind:"objectPattern",elements};
    }
    stop("reference-pattern");
  }

  function parsePrimary(){
    const t=peek();
    if(eat("(")){
      const e=parseExpr();expect(")");return e;
    }
    if(eat("[")){
      const elements=[];
      while(peek().value!=="]"&&peek().type!=="eof"){
        if(eat("...")){elements.push({spread:true,expr:parseExpr()});}
        else{elements.push({spread:false,expr:parseExpr()});}
        if(!eat(","))break;
      }
      expect("]");
      return {kind:"array",elements};
    }
    if(t.type==="bigint"){pos++;return {kind:"bigint",raw:t.value};}
    if(t.type==="string"){pos++;return {kind:"string",value:t.value};}
    if(t.type==="tplHead"){
      pos++;
      const spans=[];
      let head=t.value;
      while(true){
        const expr=parseExpr();
        const mid=next();
        if(mid.type==="tplMid"){spans.push({expr,text:mid.value});}
        else if(mid.type==="tplTail"){spans.push({expr,text:mid.value});break;}
        else stop("reference-parse");
      }
      return {kind:"template",head,spans};
    }
    if(t.type==="id"){
      pos++;
      if(t.value==="true")return {kind:"bool",value:true};
      if(t.value==="false")return {kind:"bool",value:false};
      return {kind:"id",name:t.value};
    }
    stop("reference-expression");
  }

  function parsePostfix(){
    let expr=parsePrimary();
    while(true){
      if(peek().value==="?.")stop("reference-expression");
      if(eat(".")){
        if(peek().type!=="id")stop("reference-parse");
        expr={kind:"prop",object:expr,name:next().value};
      }else if(eat("[")){
        const idx=parseExpr();expect("]");
        if(idx.kind!=="string")stop("reference-expression");
        expr={kind:"prop",object:expr,name:idx.value};
      }else if(eat("(")){
        const args=[];
        while(peek().value!==")"&&peek().type!=="eof"){
          args.push(parseExpr());
          if(!eat(","))break;
        }
        expect(")");
        expr={kind:"call",callee:expr,args};
      }else break;
    }
    return expr;
  }

  function parseUnary(){
    if(eat("-"))return {kind:"unary",op:"-",operand:parseUnary()};
    if(eat("!"))return {kind:"unary",op:"!",operand:parseUnary()};
    return parsePostfix();
  }

  const PREC={
    "||":1,"&&":2,"===":3,"!==":3,"<":4,"<=":4,">":4,">=":4,"+":5,"-":5,"*":6,"/":6,"%":6
  };
  function parseBinary(minPrec){
    let left=parseUnary();
    while(true){
      const op=peek().value;
      const p=PREC[op];
      if(!p||p<minPrec)break;
      pos++;
      const right=parseBinary(p+1);
      left={kind:"binary",op,left,right};
    }
    return left;
  }

  function parseExpr(){
    const cond=parseBinary(1);
    if(eat("?")){
      const whenTrue=parseExpr();
      expect(":");
      const whenFalse=parseExpr();
      return {kind:"cond",cond,whenTrue,whenFalse};
    }
    return cond;
  }

  function parseVarDeclList(){
    if(peek().value!=="const")stop("reference-constant-statement");
    pos++;
    const decls=[];
    while(true){
      const pattern=parsePattern();
      if(eat(":"))parseTypeAnnotation();
      if(!eat("="))stop("reference-constant-binding");
      const init=parseExpr();
      decls.push({pattern,init});
      if(!eat(","))break;
    }
    eat(";");
    return {kind:"const",decls};
  }

  function parseBlock(){
    expect("{");
    const stmts=[];
    while(peek().value!=="}"&&peek().type!=="eof"){
      stmts.push(parseStatement());
    }
    expect("}");
    return {kind:"block",stmts};
  }

  function parseStatement(){
    const t=peek();
    if(t.value==="{")return parseBlock();
    if(t.type==="id"&&t.value==="const")return parseVarDeclList();
    if(t.type==="id"&&(t.value==="let"||t.value==="var"))stop("reference-constant-statement");
    if(t.type==="id"&&t.value==="return"){
      pos++;
      if(peek().value===";"||peek().value==="}")stop("reference-missing-return");
      const expr=parseExpr();
      eat(";");
      return {kind:"return",expr};
    }
    if(t.type==="id"&&t.value==="if"){
      pos++;expect("(");const cond=parseExpr();expect(")");
      const thenStmt=parseStatement();
      let elseStmt=null;
      if(peek().type==="id"&&peek().value==="else"){pos++;elseStmt=parseStatement();}
      return {kind:"if",cond,thenStmt,elseStmt};
    }
    stop("reference-statement");
  }

  function parseFunctionDecl(){
    expect("function");
    if(peek().type!=="id")stop("reference-parse");
    const name=next().value;
    expect("(");
    const params=[];
    while(peek().value!==")"&&peek().type!=="eof"){
      if(peek().type!=="id")stop("reference-parameter");
      const pname=next().value;
      let ptype=undefined;
      if(eat(":"))ptype=parseTypeAnnotation();
      params.push({name:pname,type:ptype});
      if(!eat(","))break;
    }
    expect(")");
    let returnType=undefined;
    if(eat(":"))returnType=parseTypeAnnotation();
    const body=parseBlock();
    return {kind:"function",name,params,returnType,body};
  }

  const statements=[];
  while(peek().type!=="eof"){
    if(peek().type==="id"&&peek().value==="export")pos++;
    if(peek().type==="id"&&peek().value==="function"){
      statements.push(parseFunctionDecl());
    }else if(peek().type==="id"&&peek().value==="const"){
      statements.push(parseVarDeclList());
    }else{
      stop("reference-constant-statement");
    }
  }
  return statements;
}

export function buildTypeScriptSourceReference({source,entryName,parameterTypes,inputParameters},{maxWork=20000}={}){
  const statements=parseRefProgram(source);
  const functions=new Map(),globals=new Map(),initializers=[];
  let work=0,pathCount=0;
  const tick=(n=1)=>{if((work+=n)>maxWork)stop("reference-work-budget");};
  function addBinding(map,name,value){
    if(map.has(name))stop("reference-duplicate-binding");
    map.set(name,value);
  }
  for(const statement of statements){
    tick();
    if(statement.kind==="function")addBinding(functions,statement.name,statement);
    else for(const d of statement.decls){
      if(d.pattern.kind!=="id")stop("reference-module-binding");
      addBinding(globals,d.pattern.name,uninitialized);initializers.push(d);
    }
  }
  for(const name of functions.keys())if(globals.has(name))stop("reference-module-binding-conflict");
  function lookup(name,env){
    const value=env.has(name)?env.get(name):globals.get(name);
    if(value===undefined||value===uninitialized)stop("reference-unbound-or-uninitialized");
    return value;
  }
  const symbolicRecord=()=>({type:"record",fields:new Map()});
  function readField(value,key){
    if(value.type!=="record"||!value.fields.has(key))stop("reference-missing-record-field:"+key);
    return value.fields.get(key);
  }
  function bindingNames(pattern){
    if(pattern.kind==="id")return [pattern.name];
    if(pattern.kind!=="objectPattern")stop("reference-pattern");
    return pattern.elements.flatMap(e=>bindingNames(e.target));
  }
  function assignPattern(pattern,value,env){
    if(pattern.kind==="id"){env.set(pattern.name,value);return;}
    if(pattern.kind!=="objectPattern"||value.type!=="record")stop("reference-pattern");
    for(const e of pattern.elements){
      assignPattern(e.target,readField(value,e.key),env);
    }
  }
  function expression(n,env,depth){
    tick();
    if(depth>128)stop("reference-expression-depth");
    const sub=x=>expression(x,env,depth+1);
    if(n.kind==="id")return lookup(n.name,env);
    if(n.kind==="prop")return readField(sub(n.object),n.name);
    if(n.kind==="array"){
      const chunks=[];let run=[];
      for(const element of n.elements){
        if(element.spread){
          if(run.length){chunks.push(term("ints",...run));run=[];}
          const value=sub(element.expr);
          if(value.type!=="ints")stop("reference-collection-spread");
          chunks.push(value);
        }else{
          const value=sub(element.expr);
          if(value.type!=="int")stop("reference-collection-element");
          run.push(value);
        }
      }
      if(run.length)chunks.push(term("ints",...run));
      return chunks.length?chunks.reduce((left,right)=>term("ints_concat",left,right)):term("ints");
    }
    if(n.kind==="bigint")return literal(BigInt(n.raw.slice(0,-1).replaceAll("_","")).toString());
    if(n.kind==="string")return literal(n.value,"text");
    if(n.kind==="bool")return n.value?truth:literal(false);
    if(n.kind==="unary"){
      if(n.op==="-")return term("neg",sub(n.operand));
      if(n.op==="!")return term("not",sub(n.operand));
      stop("reference-unary");
    }
    if(n.kind==="binary"){
      const op=operators[n.op];
      if(!op)stop("reference-binary");
      const left=sub(n.left),right=sub(n.right);
      return term(op==="add"&&left.type==="text"&&right.type==="text"?"text_concat":op,left,right);
    }
    if(n.kind==="cond")return term("if",sub(n.cond),sub(n.whenTrue),sub(n.whenFalse));
    if(n.kind==="template"){
      const parts=[literal(n.head,"text")];
      for(const span of n.spans){
        parts.push(sub(span.expr));
        if(span.text)parts.push(literal(span.text,"text"));
      }
      return parts.reduce((left,right)=>term("text_concat",left,right));
    }
    if(n.kind==="call"&&n.callee.kind==="id"){
      const name=n.callee.name;
      if(env.has(name)||globals.has(name)||!functions.has(name))stop("reference-call-binding");
      return invoke(functions.get(name),n.args.map(sub),depth+1);
    }
    stop("reference-expression");
  }
  function execute(stmts,outer,guard,depth,root=false){
    if(depth>128)stop("reference-block-depth");
    const env=new Map(outer),locals=new Set(),returned=[];
    for(const s of stmts)if(s.kind==="const"){
      for(const d of s.decls){
        for(const name of bindingNames(d.pattern)){
          if(locals.has(name)||root&&outer.has(name))stop("reference-duplicate-local");
          locals.add(name);env.set(name,uninitialized);
        }
      }
    }
    let live=guard;
    for(const statement of stmts){
      tick();
      if(live===null)break;
      const value=n=>expression(n,env,depth+1);
      const branch=(s,g)=>execute(s.kind==="block"?s.stmts:[s],env,g,depth+1);
      if(statement.kind==="const"){
        for(const d of statement.decls)assignPattern(d.pattern,value(d.init),env);
      }else if(statement.kind==="return"){
        returned.push({guard:live,value:value(statement.expr)});
        pathCount++;live=null;
      }else if(statement.kind==="if"){
        const condition=value(statement.cond);
        const yes=branch(statement.thenStmt,and(live,condition));
        const no=statement.elseStmt?branch(statement.elseStmt,and(live,not(condition))):
          {returned:[],fallthrough:and(live,not(condition))};
        returned.push(...yes.returned,...no.returned);
        live=or(yes.fallthrough,no.fallthrough);
      }else if(statement.kind==="block"){
        const block=branch(statement,live);
        returned.push(...block.returned);live=block.fallthrough;
      }else stop("reference-statement");
    }
    return {returned,fallthrough:live};
  }
  const active=new Set();
  function invoke(fn,args,depth){
    tick();
    if(depth>128||active.has(fn)||args.length!==fn.params.length)stop("reference-call-domain");
    const env=new Map();
    for(let i=0;i<args.length;i++){
      addBinding(env,fn.params[i].name,args[i]);
    }
    active.add(fn);
    try{
      const {returned,fallthrough}=execute(fn.body.stmts,env,truth,depth+1,true);
      if(fallthrough!==null||!returned.length)stop("reference-incomplete-return");
      let result=returned.at(-1).value;
      for(let i=returned.length-2;i>=0;i--)result=term("if",returned[i].guard,returned[i].value,result);
      return result;
    }finally{active.delete(fn);}
  }
  for(const d of initializers)globals.set(d.pattern.name,expression(d.init,new Map(),0));
  const entry=functions.get(entryName);
  if(!entry)stop("reference-missing-entry");
  let parameters,args;
  if(inputParameters){
    if(inputParameters.length!==entry.params.length)stop("reference-layout-arity");
    parameters=[];args=[];
    for(let i=0;i<inputParameters.length;i++){
      const p=inputParameters[i],source=entry.params[i],direct=source.type;
      if(source.name!==p.source||direct&&direct!==p.type)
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
    parameters=entry.params.map((p,i)=>{
      const direct=p.type,mapped=parameterTypes?.[i];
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
    name:"entry",parameters,resultType:entry.returnType??body.type,requires:[],ensures:[],body}]});
  return {program,work,pathCount};
}

// Compare the independently derived source result against the actual
// candidate with the existing native relational verifier.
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

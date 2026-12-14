// TypeScript migration frontend for the shared GS expression/program DAG.
// Resolve lexical bindings with the TypeScript compiler in a source-only
// host. No imports, module initializers, or user code run during analysis.
import ts from "typescript";
import path from "node:path";
import {digest,hashObject} from "../snapshot.mjs";
import {validateNativeExpression,validateNativeProgram} from "../native-language.mjs";
import {nativeGraphSchema} from "../native-program-codec.mjs";
import {mapNativeExpressionGraph} from "../native-expression-graph.mjs";

export const typescriptMigrationVersion="typescript-exact-closure-v2";
export const isMigrationTypeScriptFile=file=>typeof file==="string"&&/\.(?:ts|mts|cts)$/.test(file)&&!/\.d\.(?:ts|mts|cts)$/.test(file);
export class UnsupportedTypeScriptMigration extends Error{
  constructor(code,node){super(code);this.code=code;this.node=node;}
}
const reject=(code,node)=>{throw new UnsupportedTypeScriptMigration(code,node);};
const contexts=new WeakMap();
const binary=new Map([
  [ts.SyntaxKind.PlusToken,"add"],[ts.SyntaxKind.MinusToken,"sub"],[ts.SyntaxKind.AsteriskToken,"mul"],
  [ts.SyntaxKind.LessThanToken,"lt"],[ts.SyntaxKind.LessThanEqualsToken,"lte"],
  [ts.SyntaxKind.GreaterThanToken,"gt"],[ts.SyntaxKind.GreaterThanEqualsToken,"gte"],
  [ts.SyntaxKind.EqualsEqualsEqualsToken,"eq"],[ts.SyntaxKind.ExclamationEqualsEqualsToken,"ne"],
  [ts.SyntaxKind.AmpersandAmpersandToken,"and"],[ts.SyntaxKind.BarBarToken,"or"]
]);
const typeOf=node=>node?.kind===ts.SyntaxKind.BigIntKeyword?"int":
  node?.kind===ts.SyntaxKind.BooleanKeyword?"bool":
  node?.kind===ts.SyntaxKind.StringKeyword?"text":undefined;
const integer=value=>({op:"literal",type:"int",value:String(value)});
const boolean=value=>({op:"literal",type:"bool",value});
const text=value=>({op:"literal",type:"text",value});
const variable=(name,type)=>({op:"var",name,type});

// The canonical validator owns operator typing. Validate each distinct
// signature once, including dead or unused pure initializers.
const operatorTypes=new Map();
function operation(op,args,node){
  const key=op+":"+args.map(a=>a.type).join(",");
  let type=operatorTypes.get(key);
  if(type===undefined){
    try{
      const bindings=new Map(args.map((a,i)=>["p"+i,a.type]));
      type=validateNativeExpression({op,args:args.map((a,i)=>variable("p"+i,a.type))},bindings).type;
      operatorTypes.set(key,type);
    }catch(error){reject("native-type-or-expression-rejected:"+error.message,node);}
  }
  return {op,type,args};
}
export function migrationLocation(sf,node){
  const start=node?.getStart(sf)??0,end=node?.getEnd()??0;
  const at=sf.getLineAndCharacterOfPosition(start);
  return {start,end,line:at.line+1,column:at.character+1};
}
export function migrationDeclaration(sf,node){
  return {name:node.name?.text??"<anonymous>",...migrationLocation(sf,node),
    declarationHash:digest(node.getText(sf))};
}
export function parseTypeScriptMigration(source,file){
  if(typeof source!=="string"||!isMigrationTypeScriptFile(file))
    throw new Error("Expected TypeScript source text and a non-declaration source file");
  return ts.createSourceFile(file,source,ts.ScriptTarget.Latest,true,ts.ScriptKind.TS);
}
export function typeScriptMigrationFunctions(sf){return context(sf).index;}
function context(sf){
  if(contexts.has(sf))return contexts.get(sf);
  const all=sf.statements.filter(ts.isFunctionDeclaration),names=new Map(),ids=new Map(),byId=new Map();
  for(const fn of all){
    const name=fn.name?.text;
    if(!names.has(name))names.set(name,[]);
    names.get(name).push(fn);
    const id="source"+ids.size;
    ids.set(fn,id);byId.set(id,fn);
  }
  const index={all,names},templates=new Map(),constants=new Map(),active=new Set();
  let checker,writes;
  function bindings(){
    if(checker)return checker;
    const options={target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ESNext,noLib:true,
      noResolve:true,types:[],strict:true};
    const host=ts.createCompilerHost(options);
    const same=name=>path.resolve(name)===path.resolve(sf.fileName);
    host.getSourceFile=name=>same(name)?sf:undefined;
    host.readFile=name=>same(name)?sf.text:undefined;
    host.fileExists=same;
    host.directoryExists=()=>false;
    host.getDirectories=()=>[];
    host.readDirectory=()=>[];
    host.realpath=name=>name;
    const program=ts.createProgram([sf.fileName],options,host);
    if(!program.getSourceFiles().includes(sf))throw new Error("TypeScript source-only binding failed");
    checker=program.getTypeChecker();
    return checker;
  }
  function declaration(node){
    const found=bindings().getSymbolAtLocation(node)?.declarations;
    if(found?.length!==1)reject("unresolved-or-ambiguous-binding",node);
    return found[0];
  }
  function signatureType(node,scope){
    if(!node)reject("explicit-exact-scalar-parameter-required",node);
    const direct=typeOf(node);
    if(direct)return direct;
    const ch=bindings(),observed=ch.getTypeFromTypeNode(node);
    function category(t){
      if(t.isUnion()){
        const values=new Set(t.types.map(category));
        return values.size===1?[...values][0]:undefined;
      }
      if(t.flags&ts.TypeFlags.BigIntLike)return "int";
      if(t.flags&ts.TypeFlags.BooleanLike)return "bool";
      if(t.flags&ts.TypeFlags.StringLike)return "text";
      return undefined;
    }
    const result=category(observed);
    if(!result)reject("explicit-exact-scalar-type-required",node);
    // The source-only checker resolves local aliases; preserve the source
    // identity of their transitive declarations alongside runtime bindings.
    const pending=[node],seen=new Set();
    while(pending.length){
      const n=pending.pop();
      if(seen.has(n))continue;
      seen.add(n);scope.work(n);
      if(ts.isTypeReferenceNode(n)){
        const symbol=ch.getSymbolAtLocation(n.typeName);
        for(const d of symbol?.declarations??[]){
          if(ts.isTypeAliasDeclaration(d)&&d.getSourceFile()===sf){
            scope.dependencies.add(d);pending.push(d.type);
          }
        }
      }
      ts.forEachChild(n,c=>{pending.push(c);});
    }
    return result;
  }
  // Same-file callable names must not have another observed assignment.
  // Collect conservatively by name, including destructuring and iteration
  // targets; an unrelated write may exclude a candidate, never bless one.
  function bindingWrites(){
    if(writes)return writes;
    const names=new Set();let dynamic=false;
    const pending=[sf];
    function target(node){
      const stack=[node];
      while(stack.length){
        const n=stack.pop();
        if(ts.isIdentifier(n))names.add(n.text);
        ts.forEachChild(n,c=>{stack.push(c);});
      }
    }
    while(pending.length){
      const n=pending.pop();
      if(ts.isIdentifier(n)&&n.text==="eval")dynamic=true;
      if(ts.isBinaryExpression(n)&&n.operatorToken.kind>=ts.SyntaxKind.FirstAssignment&&
         n.operatorToken.kind<=ts.SyntaxKind.LastAssignment)target(n.left);
      if((ts.isPrefixUnaryExpression(n)||ts.isPostfixUnaryExpression(n))&&
         (n.operator===ts.SyntaxKind.PlusPlusToken||n.operator===ts.SyntaxKind.MinusMinusToken))target(n.operand);
      if((ts.isForOfStatement(n)||ts.isForInStatement(n))&&!ts.isVariableDeclarationList(n.initializer))target(n.initializer);
      if(ts.isDeleteExpression(n))target(n.expression);
      ts.forEachChild(n,c=>{pending.push(c);});
    }
    return writes={names,dynamic};
  }
  function checkModuleDeclaration(d){
    bindings();
    const start=d.name.getStart(sf),end=d.name.getEnd();
    if(sf.bindDiagnostics?.some(diag=>diag.start!==undefined&&diag.start<end&&
      diag.start+(diag.length??1)>start))reject("module-binding-diagnostics",d.name);
  }
  function stableModuleBinding(d,at){
    if(!ts.isExternalModule(sf))reject("module-closure-requires-lexical-module",at);
    checkModuleDeclaration(d);
    const {names,dynamic}=bindingWrites();
    if(dynamic||names.has(d.name.text))reject("module-binding-may-change",at);
  }
  function constantDeclaration(d){
    return ts.isVariableDeclaration(d)&&ts.isIdentifier(d.name)&&d.initializer&&
      ts.isVariableDeclarationList(d.parent)&&(d.parent.flags&ts.NodeFlags.BlockScoped)===ts.NodeFlags.Const;
  }
  function moduleConstant(d){
    return constantDeclaration(d)&&ts.isVariableStatement(d.parent.parent)&&d.parent.parent.parent===sf&&
      !d.parent.parent.modifiers?.some(m=>m.kind!==ts.SyntaxKind.ExportKeyword);
  }
  function annotation(d,value,scope){
    if(d.type&&signatureType(d.type,scope)!==value.type)reject("native-type-or-expression-rejected:initializer type",d);
    return value;
  }
  // One typed expression frontend for both function bodies and immutable
  // module constants. Parameters/locals are bound by declaration identity.
  function expression(n,env,scope,depth=0){
    scope.work(n);
    if(depth>100)reject("translation-depth-budget",n);
    const next=x=>expression(x,env,scope,depth+1);
    if(ts.isParenthesizedExpression(n))return next(n.expression);
    if(ts.isIdentifier(n)){
      const d=declaration(n);
      if(env.has(d))return env.get(d);
      if(moduleConstant(d)){
        if(scope.initializer&&d.getStart(sf)>=scope.initializer.getStart(sf))
          reject("constant-used-before-initialization",n);
        const c=lowerConstant(d,n);
        scope.dependencies.add(d);
        for(const dep of c.dependencies)scope.dependencies.add(dep);
        return c.value;
      }
      if(ts.isVariableDeclaration(d))reject("uninitialized-or-unsupported-binding",n);
      reject("non-parameter-reference",n);
    }
    if(ts.isBigIntLiteral(n)){
      try{return integer(BigInt(n.getText(sf).slice(0,-1).replaceAll("_","")));}
      catch{reject("unsupported-bigint-literal",n);}
    }
    if(ts.isStringLiteral(n)||ts.isNoSubstitutionTemplateLiteral(n))return text(n.text);
    if(n.kind===ts.SyntaxKind.TrueKeyword)return boolean(true);
    if(n.kind===ts.SyntaxKind.FalseKeyword)return boolean(false);
    if(ts.isPrefixUnaryExpression(n)){
      const op=n.operator===ts.SyntaxKind.MinusToken?"neg":n.operator===ts.SyntaxKind.ExclamationToken?"not":undefined;
      if(!op)reject("unsupported-unary-operator",n);
      return operation(op,[next(n.operand)],n);
    }
    if(ts.isBinaryExpression(n)){
      const op=binary.get(n.operatorToken.kind);
      if(!op)reject("unsupported-binary-operator",n.operatorToken);
      const args=[next(n.left),next(n.right)];
      return operation(op==="add"&&args.every(a=>a.type==="text")?"text_concat":op,args,n);
    }
    if(ts.isConditionalExpression(n))
      return operation("if",[next(n.condition),next(n.whenTrue),next(n.whenFalse)],n);
    if(ts.isTemplateExpression(n)){
      let value=text(n.head.text);
      for(const span of n.templateSpans){
        const part=next(span.expression);
        if(part.type!=="text")reject("template-coercion-not-modeled",span.expression);
        value=operation("text_concat",[value,part],span);
        if(span.literal.text)value=operation("text_concat",[value,text(span.literal.text)],span);
      }
      return value;
    }
    if(ts.isCallExpression(n)){
      if(scope.initializer||!ts.isIdentifier(n.expression)||n.questionDotToken||n.typeArguments?.length)
        reject("unsupported-call-expression",n);
      const d=declaration(n.expression);
      if(!ids.has(d))reject("call-outside-exact-module-closure",n);
      stableModuleBinding(d,n);
      const callee=lowerFunction(d,n);
      const args=n.arguments.map(next);
      if(args.length!==callee.parameters.length||args.some((a,i)=>a.type!==callee.parameters[i].type))
        reject("native-type-or-expression-rejected:argument types",n);
      scope.dependencies.add(d);
      return {op:"call",type:callee.resultType,callee:ids.get(d),args};
    }
    reject("unsupported-expression:"+ts.SyntaxKind[n.kind],n);
  }
  function scopeFor(initializer){
    let steps=0;
    return {initializer,dependencies:new Set(),work(node){
      if(++steps>10000)reject("translation-work-budget",node);
    }};
  }
  function lowerConstant(d,at){
    stableModuleBinding(d,at);
    if(constants.has(d))return constants.get(d);
    if(declaration(d.name)!==d)reject("unresolved-or-ambiguous-binding",d);
    const scope=scopeFor(d);
    const value=annotation(d,expression(d.initializer,new Map(),scope),scope);
    const result={value,dependencies:scope.dependencies};
    constants.set(d,result);
    return result;
  }
  function lowerFunction(fn,at=fn){
    if(templates.has(fn))return templates.get(fn);
    if(active.has(fn))reject("recursive-function-dependency",at);
    if(active.size>128)reject("translation-dependency-depth-budget",at);
    if(!fn.name||!fn.body||fn.typeParameters?.length||fn.asteriskToken||
       fn.modifiers?.some(m=>m.kind!==ts.SyntaxKind.ExportKeyword))
      reject("unsupported-function-declaration",fn);
    if(names.get(fn.name.text).length!==1||declaration(fn.name)!==fn)
      reject("overloaded-or-redeclared-function",fn);
    if(fn.name.text==="eval"||fn.name.text==="arguments")reject("unsupported-strict-binding",fn);
    checkModuleDeclaration(fn);
    const env=new Map(),parameters=[],parameterNames=new Set(),scope=scopeFor();
    for(const p of fn.parameters){
      if(!ts.isIdentifier(p.name)||["this","eval","arguments"].includes(p.name.text)||
         p.dotDotDotToken||p.questionToken||p.initializer||p.modifiers?.length)
        reject("unsupported-parameter",p);
      const name=p.name.text,type=signatureType(p.type,scope),native="p"+parameters.length;
      if(parameterNames.has(name)||declaration(p.name)!==p)reject("duplicate-parameter",p);
      parameterNames.add(name);env.set(p,variable(native,type));parameters.push({source:name,native,type});
    }
    let resultType=fn.type?signatureType(fn.type,scope):undefined;
    active.add(fn);
    try{
      // Analyze forward so block scope and temporal dead zones follow the
      // original source. Compose the resulting return graph backwards.
      // Each local initializer has one typed DAG root, not substituted text.
      function block(statements,outer,depth=0){
        if(depth>100)reject("translation-depth-budget",fn);
        const env=new Map(outer),records=[],localNames=new Set();
        for(const n of statements)if(ts.isVariableStatement(n)){
          for(const d of n.declarationList.declarations)if(ts.isIdentifier(d.name)){
            const name=d.name.text;
            if(localNames.has(name)||depth===0&&parameterNames.has(name))reject("duplicate-local-binding",d);
            localNames.add(name);
          }
        }
        const branch=s=>ts.isBlock(s)?block(s.statements,env,depth+1):block([s],env,depth+1);
        for(const n of statements){
          scope.work(n);
          if(ts.isVariableStatement(n)){
            if(n.modifiers?.length||(n.declarationList.flags&ts.NodeFlags.BlockScoped)!==ts.NodeFlags.Const)
              reject("unsupported-local-variable",n);
            for(const d of n.declarationList.declarations){
              scope.work(d);
              if(!constantDeclaration(d)||["eval","arguments"].includes(d.name.text)||declaration(d.name)!==d)
                reject("unsupported-local-binding",d);
              const value=annotation(d,expression(d.initializer,env,scope),scope);
              env.set(d,value);
            }
          }else if(ts.isReturnStatement(n)){
            if(!n.expression)reject("missing-return-value",n);
            const value=expression(n.expression,env,scope);
            resultType??=value.type;
            if(value.type!==resultType)reject("native-type-or-expression-rejected:return type",n);
            records.push({kind:"return",value,node:n});
          }else if(ts.isIfStatement(n)){
            const condition=expression(n.expression,env,scope);
            if(condition.type!=="bool")reject("native-type-or-expression-rejected:condition type",n.expression);
            records.push({kind:"if",condition,yes:branch(n.thenStatement),
              no:n.elseStatement?branch(n.elseStatement):[],node:n});
          }else if(ts.isBlock(n))records.push({kind:"block",body:branch(n),node:n});
          else reject("unsupported-statement:"+ts.SyntaxKind[n.kind],n);
        }
        return records;
      }
      function returns(records,fallback){
        let out=fallback;
        for(let i=records.length-1;i>=0;i--){
          const r=records[i];
          if(r.kind==="return")out=r.value;
          else if(r.kind==="block")out=returns(r.body,out);
          else{
            const yes=returns(r.yes,out),no=returns(r.no,out);
            if(yes===null&&no===null){out=null;continue;}
            if(yes===null||no===null)reject("not-all-paths-return",r.node);
            out=operation("if",[r.condition,yes,no],r.node);
          }
        }
        return out;
      }
      const body=returns(block(fn.body.statements,env),null);
      if(body===null)reject("not-all-paths-return",fn);
      const result={parameters,resultType,body,dependencies:scope.dependencies};
      templates.set(fn,result);
      return result;
    }finally{active.delete(fn);}
  }
  function lower(root){
    if(sf.parseDiagnostics.length)reject("source-parse-diagnostics",root);
    const entry=lowerFunction(root);
    // Source evidence includes evaluated initializers even when their result
    // is not used. All accepted computations are total on typed inputs.
    const closure=new Set([root]),pending=[root];
    while(pending.length){
      const d=pending.pop();
      const deps=templates.get(d)?.dependencies??constants.get(d)?.dependencies??[];
      for(const dep of deps)if(!closure.has(dep)){closure.add(dep);pending.push(dep);}
    }
    const declarations=[...closure].sort((a,b)=>a.getStart(sf)-b.getStart(sf));
    const sourceDependencies=declarations.filter(d=>d!==root).map(d=>({
      kind:ts.isFunctionDeclaration(d)?"function":ts.isTypeAliasDeclaration(d)?"type":"constant",...migrationDeclaration(sf,d)
    }));
    const closureHash=hashObject([migrationDeclaration(sf,root).declarationHash,
      sourceDependencies.map(({kind,name,declarationHash})=>({kind,name,declarationHash}))]);
    // Assign canonical callable names by reachable call occurrence, not by
    // source spelling or position. Adding an unrelated source declaration
    // therefore does not change this program's native identity.
    const nativeNames=new Map([[root,"entry"]]),order=[root];
    const allocate=d=>{
      if(!nativeNames.has(d)){nativeNames.set(d,"h"+(order.length-1));order.push(d);}
      return nativeNames.get(d);
    };
    const functions=[];
    let expandedNodes=0;
    for(let i=0;i<order.length;i++){
      const d=order[i],t=templates.get(d);
      const seen=new Set(),stack=[t.body];
      while(stack.length){
        const e=stack.pop();
        if(seen.has(e))continue;
        seen.add(e);
        if(e.op==="call")allocate(byId.get(e.callee));
        for(let j=(e.args?.length??0)-1;j>=0;j--)stack.push(e.args[j]);
      }
      const [body]=mapNativeExpressionGraph([t.body],(e,args)=>e.op==="call"?
        {...e,callee:nativeNames.get(byId.get(e.callee)),args}:args?{...e,args}:e);
      const [size]=mapNativeExpressionGraph([body],(e,children)=>
        Math.min(100001,1+(children??[]).reduce((a,b)=>a+b,0)));
      expandedNodes+=size;
      // The current source renderer and code emitter still traverse some
      // occurrence paths. Retain the existing translation work envelope.
      if(expandedNodes>100000)reject("translation-size-budget",d);
      functions.push({name:nativeNames.get(d),parameters:t.parameters.map(p=>({name:p.native,type:p.type})),
        resultType:t.resultType,requires:[],ensures:[],body});
    }
    let program;
    try{program=validateNativeProgram({schema:nativeGraphSchema,functions});}
    catch(error){reject("native-type-or-expression-rejected:"+error.message,root);}
    return {program,parameters:entry.parameters,resultType:entry.resultType,declarations,
      sourceDependencies,closureHash};
  }
  const result={index,lower};contexts.set(sf,result);return result;
}
export function lowerTypeScriptClosure(sf,fn){return context(sf).lower(fn);}
export function renderTypeScriptClosure(sf,root,declarations){
  const printer=ts.createPrinter();
  const source=declarations.filter(d=>!ts.isTypeAliasDeclaration(d)).map(d=>{
    const standalone=ts.isFunctionDeclaration(d)?
      ts.factory.updateFunctionDeclaration(d,undefined,d.asteriskToken,d.name,d.typeParameters,d.parameters,d.type,d.body):
      ts.factory.createVariableStatement(undefined,ts.factory.createVariableDeclarationList([d],ts.NodeFlags.Const));
    return printer.printNode(ts.EmitHint.Unspecified,standalone,sf);
  }).join("\n");
  // Return the original root name; never rename only one side of a call.
  return {source,entry:root.name.getText(sf)};
}

// TypeScript migration frontend for the shared GS expression/program DAG.
// Resolve lexical bindings with the TypeScript compiler in a source-only
// host. No imports, module initializers, or user code run during analysis.
import ts from "typescript";
import path from "node:path";
import {digest,hashObject} from "../snapshot.mjs";
import {validateNativeExpression,validateNativeProgram} from "../native-language.mjs";
import {nativeGraphSchema} from "../native-program-codec.mjs";
import {mapNativeExpressionGraph} from "../native-expression-graph.mjs";

export const typescriptMigrationVersion="typescript-pinned-module-v4";
export const isMigrationTypeScriptFile=file=>typeof file==="string"&&/\.(?:ts|mts|cts)$/.test(file)&&!/\.d\.(?:ts|mts|cts)$/.test(file);
export class UnsupportedTypeScriptMigration extends Error{
  constructor(code,node){super(code);this.code=code;this.node=node;}
}
const reject=(code,node)=>{throw new UnsupportedTypeScriptMigration(code,node);};
const contexts=new WeakMap(),workspaces=new WeakMap();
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
const recordValue=(observed,root,path)=>({type:"record",observed,root,path});
const comparePath=(a,b)=>{
  for(let i=0;i<Math.min(a.length,b.length);i++)if(a[i]!==b[i])return a[i]<b[i]?-1:1;
  return a.length-b.length;
};
const isTypeDeclaration=d=>ts.isTypeAliasDeclaration(d)||ts.isInterfaceDeclaration(d);

// The canonical validator owns operator typing. Validate each distinct
// signature once, including dead or unused pure initializers.
const operatorTypes=new Map();
function operation(op,args,node){
  if(args.some(a=>a.type==="record"))reject("record-identity-or-value-operation",node);
  if(args.some(a=>a.type==="ints")&&["eq","ne"].includes(op))
    reject("collection-reference-identity-not-modeled",node);
  if(op==="ints"){
    if(args.some(a=>a.type!=="int"))reject("non-integer-collection-element",node);
    return {op,type:"ints",args};
  }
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
// Reconstruct module resolution from the pinned compiler observations.
// The virtual compiler host has no filesystem fallback, package discovery,
// or ambient library lookup. Unobserved imports remain unresolved.
export function createTypeScriptMigrationWorkspace(sources,{resolutions=[]}={}){
  const files=new Map(),byPath=new Map(),logicalNames=new WeakMap(),ids=new Map(),byId=new Map();
  const templates=new Map(),constants=new Map(),active=new Set(),activeConstants=new Set();
  const normalize=f=>path.resolve("/__gs_pinned_migration__",f);
  for(const [file,source] of sources){
    if(!isMigrationTypeScriptFile(file))continue;
    const key=normalize(file);
    if(byPath.has(key))throw new Error("Duplicate migration source path: "+file);
    const sf=typeof source==="string"?parseTypeScriptMigration(source,file):source;
    if(sf.fileName!==file)throw new Error("Migration AST file mismatch");
    files.set(file,sf);byPath.set(key,sf);logicalNames.set(sf,file);
  }
  const observed=new Map(),statementTargets=new Map(),exportEdges=new Map();
  for(const {from,to,start,end} of resolutions){
    const sf=files.get(from),target=files.get(to);
    if(!sf||!target)continue;
    const statement=sf.statements.find(n=>(ts.isImportDeclaration(n)||ts.isExportDeclaration(n))&&
      n.moduleSpecifier&&n.moduleSpecifier.getStart(sf)===start&&n.moduleSpecifier.getEnd()===end);
    if(!statement||!ts.isStringLiteral(statement.moduleSpecifier))continue;
    const key=JSON.stringify([from,statement.moduleSpecifier.text]);
    if(!observed.has(key))observed.set(key,new Set());
    observed.get(key).add(target);
    if(!statementTargets.has(statement))statementTargets.set(statement,new Set());
    statementTargets.get(statement).add(target);
  }
  for(const [statement,targets] of statementTargets)
    if(targets.size===1&&ts.isExportDeclaration(statement)){
      const owner=statement.getSourceFile();
      if(!exportEdges.has(owner))exportEdges.set(owner,[]);
      exportEdges.get(owner).push({statement,target:[...targets][0]});
    }
  // An alias may jump through an export-star barrel without an explicit
  // alias symbol at the intermediate module. Include the observed export
  // statements on routes to the resolved declaration in source evidence.
  const routeCache=new WeakMap();
  function exportRoute(statement,destination){
    const targets=statementTargets.get(statement);
    if(targets?.size!==1)return [];
    const start=[...targets][0];
    if(start===destination)return [];
    if(!routeCache.has(start))routeCache.set(start,new WeakMap());
    const cache=routeCache.get(start);
    if(cache.has(destination))return cache.get(destination);
    const visited=new Set([start]),pending=[start],incoming=new Map();
    while(pending.length){
      const owner=pending.pop();
      for(const edge of exportEdges.get(owner)??[]){
        if(!incoming.has(edge.target))incoming.set(edge.target,[]);
        incoming.get(edge.target).push({owner,statement:edge.statement});
        if(!visited.has(edge.target)){visited.add(edge.target);pending.push(edge.target);}
      }
    }
    const result=new Set(),reverseSeen=new Set([destination]),reverse=[destination];
    if(visited.has(destination))while(reverse.length){
      const target=reverse.pop();
      if(target===start)continue;
      for(const edge of incoming.get(target)??[]){
        result.add(edge.statement);
        if(!reverseSeen.has(edge.owner)){reverseSeen.add(edge.owner);reverse.push(edge.owner);}
      }
    }
    const route=[...result];cache.set(destination,route);return route;
  }
  let checker;
  const workspace={files,ids,byId,templates,constants,active,activeConstants,
    contains:sf=>logicalNames.has(sf),fileName:sf=>logicalNames.get(sf),exportRoute,
    bindings(){
      if(checker)return checker;
      const options={target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ESNext,
        moduleResolution:ts.ModuleResolutionKind.Bundler,noLib:true,types:[],strict:true};
      const host=ts.createCompilerHost(options);
      const find=name=>byPath.get(normalize(name));
      host.getSourceFile=name=>find(name);
      host.readFile=name=>find(name)?.text;
      host.fileExists=name=>!!find(name);
      host.directoryExists=()=>false;host.getDirectories=()=>[];host.readDirectory=()=>[];
      host.realpath=name=>name;
      host.getCurrentDirectory=()=>"/__gs_pinned_migration__";
      host.resolveModuleNames=(names,containingFile)=>names.map(name=>{
        const from=find(containingFile),matches=observed.get(JSON.stringify([from&&logicalNames.get(from),name]));
        if(matches?.size!==1)return undefined;
        const target=[...matches][0];
        const extension=target.fileName.endsWith(".mts")?ts.Extension.Mts:
          target.fileName.endsWith(".cts")?ts.Extension.Cts:ts.Extension.Ts;
        return {resolvedFileName:normalize(target.fileName),extension,isExternalLibraryImport:false};
      });
      const program=ts.createProgram([...byPath.keys()],options,host);
      if([...files.values()].some(sf=>!program.getSourceFiles().includes(sf)))
        throw new Error("TypeScript captured-source binding failed");
      checker=program.getTypeChecker();return checker;
    }
  };
  for(const sf of files.values()){
    workspaces.set(sf,workspace);
    for(const fn of sf.statements.filter(ts.isFunctionDeclaration)){
      const id="source"+ids.size;ids.set(fn,id);byId.set(id,fn);
    }
  }
  return workspace;
}
export function migrationFileName(sf){return workspaces.get(sf)?.fileName(sf)??sf.fileName;}
export function typeScriptMigrationFunctions(sf){return context(sf).index;}
function context(sf){
  if(contexts.has(sf))return contexts.get(sf);
  let workspace=workspaces.get(sf);
  if(!workspace)workspace=createTypeScriptMigrationWorkspace(new Map([[sf.fileName,sf]]));
  const {ids,byId,templates,constants,active,activeConstants}=workspace;
  const all=sf.statements.filter(ts.isFunctionDeclaration),names=new Map();
  for(const fn of all){
    const name=fn.name?.text;
    if(!names.has(name))names.set(name,[]);
    names.get(name).push(fn);
  }
  const index={all,names};
  let writes;
  const bindings=()=>workspace.bindings();
  const captured=d=>workspace.contains(d.getSourceFile());
  function aliasDeclaration(d){
    return ts.isImportSpecifier(d)||ts.isImportClause(d)||ts.isNamespaceImport(d)||ts.isExportSpecifier(d);
  }
  function importTypeOnly(d){
    if(ts.isImportSpecifier(d)&&d.isTypeOnly||ts.isExportSpecifier(d)&&d.isTypeOnly)return true;
    for(let n=d;n&&!ts.isSourceFile(n);n=n.parent)
      if((ts.isImportClause(n)||ts.isExportDeclaration(n))&&n.isTypeOnly)return true;
    return false;
  }
  function aliasStatement(d){
    for(let n=d;n&&!ts.isSourceFile(n);n=n.parent)
      if(ts.isImportDeclaration(n)||ts.isExportDeclaration(n))return n;
    return d;
  }
  function resolvedSymbol(node,scope,{runtime=false}={}){
    const ch=bindings();let symbol=ch.getSymbolAtLocation(node);
    const seen=new Set();
    while(symbol&&(symbol.flags&ts.SymbolFlags.Alias)){
      if(seen.has(symbol))return undefined;
      seen.add(symbol);
      const statements=[];
      for(const d of symbol.declarations??[]){
        if(!captured(d)||!aliasDeclaration(d))return undefined;
        if(runtime&&importTypeOnly(d))reject("type-only-runtime-binding",node);
        const statement=aliasStatement(d);
        statements.push(statement);scope?.dependencies.add(statement);
      }
      const next=ch.getImmediateAliasedSymbol?.(symbol)??ch.getAliasedSymbol(symbol);
      if(!next||next===symbol)return undefined;
      if(scope)for(const d of next.declarations??[])
        if(captured(d))for(const statement of statements)
          for(const route of workspace.exportRoute(statement,d.getSourceFile())){
            if(runtime&&route.isTypeOnly)reject("type-only-runtime-binding",node);
            scope.dependencies.add(route);
          }
      symbol=next;
    }
    return symbol;
  }
  function declaration(node,scope){
    const found=resolvedSymbol(node,scope,{runtime:true})?.declarations;
    if(found?.length===1&&captured(found[0]))return found[0];
    const original=bindings().getSymbolAtLocation(node)?.declarations;
    if(original?.length===1&&captured(original[0])&&aliasDeclaration(original[0]))return original[0];
    reject("unresolved-or-ambiguous-binding",node);
  }
  function scalarCategory(t){
    if(t.isUnion()){
      const values=new Set(t.types.map(scalarCategory));
      return values.size===1?[...values][0]:undefined;
    }
    if(t.flags&ts.TypeFlags.BigIntLike)return "int";
    if(t.flags&ts.TypeFlags.BooleanLike)return "bool";
    if(t.flags&ts.TypeFlags.StringLike)return "text";
    return undefined;
  }
  function recordCategory(t){
    // Only structural data types with source-local declarations. Other
    // members need not be representable when they are never projected.
    if(t.isIntersection())return t.types.every(recordCategory);
    if(!(t.flags&ts.TypeFlags.Object)||t.objectFlags&ts.ObjectFlags.Class||
       t.getCallSignatures().length||t.getConstructSignatures().length)return false;
    return t.getProperties().some(p=>p.declarations?.some(d=>
      ts.isPropertySignature(d)&&captured(d)));
  }
  function rememberTypes(node,scope){
    const ch=bindings(),pending=[node],seen=new Set();
    while(pending.length){
      const n=pending.pop();
      if(!n||seen.has(n))continue;
      seen.add(n);scope.work(n);
      if(ts.isTypeReferenceNode(n)||ts.isExpressionWithTypeArguments(n)){
        const symbol=resolvedSymbol(n.typeName??n.expression,scope);
        for(const d of symbol?.declarations??[]){
          if(isTypeDeclaration(d)&&captured(d)){
            scope.dependencies.add(d);
            if(ts.isTypeAliasDeclaration(d))pending.push(d.type);
            else for(const clause of d.heritageClauses??[])pending.push(...clause.types);
          }
        }
      }
      // Do not traverse unused field types of an entire interface. Their
      // declarations are already hashed; only projected types are needed.
      ts.forEachChild(n,c=>{pending.push(c);});
    }
  }
  // The no-library source checker cannot resolve ambient Array types.
  // Resolve explicit array syntax and source-local aliases instead of
  // confusing the compiler's unresolved type with a data collection.
  function collectionCategory(node,scope,seen=new Set()){
    if(!node||seen.has(node))return undefined;
    seen.add(node);scope.work(node);
    if(ts.isParenthesizedTypeNode(node))return collectionCategory(node.type,scope,seen);
    if(ts.isTypeOperatorNode(node)&&node.operator===ts.SyntaxKind.ReadonlyKeyword)
      return collectionCategory(node.type,scope,seen);
    if(ts.isArrayTypeNode(node)){
      const element=scalarCategory(bindings().getTypeFromTypeNode(node.elementType));
      if(element==="int"){rememberTypes(node.elementType,scope);return "ints";}
      return undefined;
    }
    if(ts.isTypeReferenceNode(node)&&!node.typeArguments?.length){
      const ds=resolvedSymbol(node.typeName,scope)?.declarations;
      if(ds?.length===1&&ts.isTypeAliasDeclaration(ds[0])&&captured(ds[0])&&!ds[0].typeParameters?.length){
        scope.dependencies.add(ds[0]);
        return collectionCategory(ds[0].type,scope,seen);
      }
    }
    return undefined;
  }
  function signatureType(node,scope,{records=false}={}){
    if(!node)reject("explicit-exact-scalar-parameter-required",node);
    const direct=typeOf(node);
    if(direct)return direct;
    const observed=bindings().getTypeFromTypeNode(node);
    const result=scalarCategory(observed)??collectionCategory(node,scope);
    if(!result&&!(records&&recordCategory(observed)))
      reject("explicit-exact-scalar-type-required",node);
    rememberTypes(node,scope);
    return result??{type:"record",observed};
  }
  function field(value,key,scope,at){
    scope.work(at);
    if(value.type!=="record")reject("unsupported-property-base",at);
    if(value.path.length>=32)reject("projection-depth-budget",at);
    const ch=bindings(),symbol=ch.getPropertyOfType(value.observed,key);
    const d=symbol?.declarations?.[0];
    if(!symbol||symbol.flags&ts.SymbolFlags.Optional||symbol.declarations?.length!==1||
       !d||!ts.isPropertySignature(d)||!captured(d))
      reject("unsupported-or-optional-record-field",at);
    const observed=ch.getTypeOfPropertyOfType(value.observed,key);
    if(!observed)reject("unresolved-record-field-type",at);
    rememberTypes(d.type,scope);
    // The enclosing named interface/alias is source evidence even when
    // reached through a helper's property access.
    for(let n=d.parent;n&&!ts.isSourceFile(n);n=n.parent)if(isTypeDeclaration(n)){
      scope.dependencies.add(n);break;
    }
    const path=[...value.path,key],type=scalarCategory(observed)??collectionCategory(d.type,scope);
    if(!type){
      if(!recordCategory(observed))reject("unsupported-record-field-type",at);
      scope.recordPaths.set(JSON.stringify([value.root,path]),{sourceIndex:value.root,path});
      return recordValue(observed,value.root,path);
    }
    const identity=JSON.stringify([value.root,path]);
    let p=scope.projections.get(identity);
    if(!p){
      if(scope.projections.size>=1024)reject("projection-field-budget",at);
      p={sourceIndex:value.root,path,type,native:"slot"+scope.projections.size};
      scope.projections.set(identity,p);
    }
    if(p.type!==type)reject("inconsistent-record-field-type",at);
    return variable(p.native,p.type);
  }
  function accessPath(value,path,scope,at){
    for(const key of path)value=field(value,key,scope,at);
    return value;
  }
  function localBindings(name){
    if(ts.isIdentifier(name))return [name];
    if(!ts.isObjectBindingPattern(name))reject("unsupported-local-binding",name);
    return name.elements.flatMap(e=>localBindings(e.name));
  }
  function bindLocal(name,owner,value,env,scope){
    if(ts.isIdentifier(name)){
      if(["eval","arguments"].includes(name.text)||declaration(name)!==owner)
        reject("unsupported-local-binding",name);
      env.set(owner,value);return;
    }
    if(!ts.isObjectBindingPattern(name)||value.type!=="record")reject("unsupported-local-binding",name);
    for(const e of name.elements){
      if(e.dotDotDotToken||e.initializer)reject("unsupported-record-destructuring",e);
      const key=e.propertyName??e.name;
      if(!ts.isIdentifier(key)&&!ts.isStringLiteral(key))reject("unsupported-record-destructuring",e);
      bindLocal(e.name,e,field(value,key.text,scope,e),env,scope);
    }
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
    return constantDeclaration(d)&&ts.isVariableStatement(d.parent.parent)&&d.parent.parent.parent===d.getSourceFile()&&captured(d)&&
      !d.parent.parent.modifiers?.some(m=>m.kind!==ts.SyntaxKind.ExportKeyword);
  }
  function annotation(d,value,scope){
    if(d.type){
      const declared=signatureType(d.type,scope,{records:value.type==="record"});
      if(typeof declared==="string"?declared!==value.type:
         value.type!=="record"||!bindings().isTypeAssignableTo(value.observed,declared.observed))
        reject("native-type-or-expression-rejected:initializer type",d);
    }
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
      const d=declaration(n,scope);
      if(env.has(d))return env.get(d);
      if(moduleConstant(d)){
        if(scope.initializer&&d.getSourceFile()===sf&&d.getStart(sf)>=scope.initializer.getStart(sf))
          reject("constant-used-before-initialization",n);
        const c=context(d.getSourceFile()).lowerConstant(d,n);
        scope.dependencies.add(d);
        for(const dep of c.dependencies)scope.dependencies.add(dep);
        return c.value;
      }
      if(ts.isVariableDeclaration(d))reject("uninitialized-or-unsupported-binding",n);
      reject("non-parameter-reference",n);
    }
    if(ts.isPropertyAccessExpression(n)&&!n.questionDotToken)
      return field(next(n.expression),n.name.text,scope,n);
    if(ts.isElementAccessExpression(n)&&!n.questionDotToken&&ts.isStringLiteral(n.argumentExpression))
      return field(next(n.expression),n.argumentExpression.text,scope,n);
    if(ts.isArrayLiteralExpression(n)){
      const parts=[];let elements=[];
      const flush=()=>{if(elements.length){parts.push(operation("ints",elements,n));elements=[];}};
      for(const e of n.elements){
        if(ts.isSpreadElement(e)){
          flush();const value=next(e.expression);
          if(value.type!=="ints")reject("unsupported-collection-spread",e);
          parts.push(value);
        }else{
          const value=next(e);
          if(value.type!=="int")reject("non-integer-collection-element",e);
          elements.push(value);
        }
      }
      flush();
      if(!parts.length)return operation("ints",[],n);
      // Balanced concatenation keeps source nesting logarithmic.
      while(parts.length>1){
        const grouped=[];
        for(let i=0;i<parts.length;i+=2)grouped.push(i+1<parts.length?
          operation("ints_concat",[parts[i],parts[i+1]],n):parts[i]);
        parts.splice(0,parts.length,...grouped);
      }
      return parts[0];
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
      const d=declaration(n.expression,scope);
      if(!ids.has(d))reject("call-outside-exact-module-closure",n);
      const owner=context(d.getSourceFile());
      owner.stableModuleBinding(d,n);
      const callee=owner.lowerFunction(d,n);
      const values=n.arguments.map(next);
      if(values.length!==callee.inputs.length||values.some((a,i)=>a.type!==callee.inputs[i].type))
        reject("native-type-or-expression-rejected:argument types",n);
      // A nested record may be read without reading any of its leaves.
      // Preserve those presence requirements across helper boundaries.
      for(const p of callee.recordPaths)
        if(accessPath(values[p.sourceIndex],p.path,scope,n).type!=="record")
          reject("native-type-or-expression-rejected:argument record shape",n);
      const args=callee.parameters.map(p=>accessPath(values[p.sourceIndex],p.path??[],scope,n));
      if(args.some((a,i)=>a.type!==callee.parameters[i].type))
        reject("native-type-or-expression-rejected:argument projection types",n);
      scope.dependencies.add(d);
      return {op:"call",type:callee.resultType,callee:ids.get(d),args};
    }
    reject("unsupported-expression:"+ts.SyntaxKind[n.kind],n);
  }
  function scopeFor(initializer){
    let steps=0;
    return {initializer,dependencies:new Set(),projections:new Map(),recordPaths:new Map(),work(node){
      if(++steps>10000)reject("translation-work-budget",node);
    }};
  }
  function lowerConstant(d,at){
    if(sf.parseDiagnostics.length)reject("source-parse-diagnostics",d);
    stableModuleBinding(d,at);
    if(constants.has(d))return constants.get(d);
    if(activeConstants.has(d))reject("recursive-constant-dependency",at);
    if(activeConstants.size>=128)reject("translation-dependency-depth-budget",at);
    if(declaration(d.name)!==d)reject("unresolved-or-ambiguous-binding",d);
    activeConstants.add(d);
    try{
      const scope=scopeFor(d);
      const value=annotation(d,expression(d.initializer,new Map(),scope),scope);
      // Module-level arrays may be mutated through an exported alias.
      if(value.type==="record"||value.type==="ints")reject("module-aggregate-value-not-modeled",d);
      const result={value,dependencies:scope.dependencies};
      constants.set(d,result);
      return result;
    }finally{activeConstants.delete(d);}
  }
  function lowerFunction(fn,at=fn){
    if(sf.parseDiagnostics.length)reject("source-parse-diagnostics",fn);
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
    const env=new Map(),inputs=[],parameterNames=new Set(),scope=scopeFor();
    for(const p of fn.parameters){
      if(!ts.isIdentifier(p.name)||["this","eval","arguments"].includes(p.name.text)||
         p.dotDotDotToken||p.questionToken||p.initializer||p.modifiers?.length)
        reject("unsupported-parameter",p);
      const name=p.name.text,shape=signatureType(p.type,scope,{records:true}),sourceIndex=inputs.length;
      if(parameterNames.has(name)||declaration(p.name)!==p)reject("duplicate-parameter",p);
      parameterNames.add(name);
      if(typeof shape==="string"){
        const native="slot"+scope.projections.size;
        const slot={sourceIndex,path:[],native,type:shape};
        scope.projections.set(JSON.stringify([sourceIndex,[]]),slot);
        env.set(p,variable(native,shape));inputs.push({source:name,type:shape});
      }else{
        env.set(p,recordValue(shape.observed,sourceIndex,[]));
        inputs.push({source:name,type:"record"});
      }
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
          for(const d of n.declarationList.declarations)for(const id of localBindings(d.name)){
            const name=id.text;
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
              if(!d.initializer)reject("unsupported-local-binding",d);
              const value=annotation(d,expression(d.initializer,env,scope),scope);
              bindLocal(d.name,d,value,env,scope);
            }
          }else if(ts.isReturnStatement(n)){
            if(!n.expression)reject("missing-return-value",n);
            const value=expression(n.expression,env,scope);
            if(value.type==="record")reject("record-result-not-modeled",n);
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
      // Flatten only observed data fields, in canonical source-argument
      // and lexical path order. Retain all ordinary scalar arguments for
      // ABI compatibility. The host layout remains separate from the GS DAG.
      const slots=[...scope.projections.values()].sort((a,b)=>
        a.sourceIndex-b.sourceIndex||comparePath(a.path,b.path));
      const names=new Map(slots.map((p,i)=>[p.native,"p"+i]));
      const parameters=slots.map(p=>({...p,native:names.get(p.native),source:inputs[p.sourceIndex].source}));
      const [canonicalBody]=mapNativeExpressionGraph([body],(e,args)=>
        e.op==="var"?{...e,name:names.get(e.name)}:args?{...e,args}:e);
      const recordPaths=[...scope.recordPaths.values()].sort((a,b)=>
        a.sourceIndex-b.sourceIndex||comparePath(a.path,b.path));
      const result={inputs,parameters,recordPaths,resultType,body:canonicalBody,dependencies:scope.dependencies};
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
    const sourceOf=d=>d.getSourceFile(),fileOf=d=>workspace.fileName(sourceOf(d));
    const declarations=[...closure].sort((a,b)=>fileOf(a)<fileOf(b)?-1:fileOf(a)>fileOf(b)?1:
      a.getStart(sourceOf(a))-b.getStart(sourceOf(b)));
    const multiFile=declarations.some(d=>sourceOf(d)!==sf);
    const sourceDependencies=declarations.filter(d=>d!==root).map(d=>({
      kind:ts.isFunctionDeclaration(d)?"function":isTypeDeclaration(d)?"type":
        ts.isImportDeclaration(d)||ts.isExportDeclaration(d)?"module-binding":"constant",
      ...migrationDeclaration(sourceOf(d),d),...(multiFile?{file:fileOf(d)}:{})
    }));
    const closureHash=hashObject([migrationDeclaration(sf,root).declarationHash,
      sourceDependencies.map(({kind,name,declarationHash,file})=>({kind,name,declarationHash,...(file?{file}:{})}))]);
    const sourceFiles=multiFile?[...new Set(declarations.map(sourceOf))].map(s=>({
      file:workspace.fileName(s),sourceHash:digest(s.text)})).sort((a,b)=>a.file<b.file?-1:a.file>b.file?1:0):undefined;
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
    const structured=entry.inputs.some(p=>p.type==="record");
    const parameters=entry.parameters.map(({source,native,type,path,sourceIndex})=>({
      source,native,type,...(structured?{sourceIndex,path}:{})
    }));
    const inputParameters=structured?entry.inputs.map((p,i)=>({...p,
      fields:parameters.filter(q=>q.sourceIndex===i).map(({native,type,path})=>({native,type,path})),
      ...(p.type==="record"?{records:entry.recordPaths.filter(q=>q.sourceIndex===i).map(q=>q.path)}:{})
    })):undefined;
    return {program,parameters,...(structured?{inputParameters}:{}),
      resultType:entry.resultType,declarations,sourceDependencies,closureHash,...(sourceFiles?{sourceFiles}:{})};
  }
  const result={index,lower,lowerFunction,lowerConstant,stableModuleBinding,
    resolveRuntime:node=>resolvedSymbol(node)?.declarations?.[0]};contexts.set(sf,result);return result;
}
export function lowerTypeScriptClosure(sf,fn){return context(sf).lower(fn);}
export function renderTypeScriptClosure(sf,root,declarations){
  const printer=ts.createPrinter();
  const runtime=declarations.filter(d=>ts.isFunctionDeclaration(d)||ts.isVariableDeclaration(d));
  const multiFile=runtime.some(d=>d.getSourceFile()!==sf);
  const workspace=workspaces.get(sf);
  const standalone=d=>ts.isFunctionDeclaration(d)?
    ts.factory.updateFunctionDeclaration(d,undefined,d.asteriskToken,d.name,d.typeParameters,d.parameters,d.type,d.body):
    ts.factory.createVariableStatement(undefined,ts.factory.createVariableDeclarationList([d],ts.NodeFlags.Const));
  if(!multiFile)return {source:runtime.map(d=>printer.printNode(ts.EmitHint.Unspecified,standalone(d),d.getSourceFile())).join("\n"),
    entry:root.name.getText(sf)};
  // Alpha-rename only selected module-level declarations, using the
  // compiler's lexical symbol identity. Locals and property keys remain
  // unchanged. No module loader or original module initializer executes.
  const identifiers=new Set();
  for(const file of new Set(runtime.map(d=>d.getSourceFile()))){
    const pending=[file];
    while(pending.length){
      const n=pending.pop();
      if(ts.isIdentifier(n))identifiers.add(n.text);
      ts.forEachChild(n,c=>{pending.push(c);});
    }
  }
  const names=new Map();
  let serial=0;
  for(const d of runtime){
    let name;
    do{name="__gs_migration_binding_"+serial++;}while(identifiers.has(name));
    names.set(d,name);
  }
  // Function declarations hoist. Constants are independently ordered by
  // their actual initializer dependencies; within one file the frontend
  // already checked temporal dead zones.
  const ordered=[],seen=new Set(),pending=new Set();
  function visit(d){
    if(seen.has(d))return;
    if(pending.has(d))throw new Error("Cyclic extracted module constants");
    pending.add(d);
    for(const dep of workspace.constants.get(d)?.dependencies??[])
      if(names.has(dep)&&ts.isVariableDeclaration(dep))visit(dep);
    pending.delete(d);seen.add(d);ordered.push(d);
  }
  for(const d of runtime)if(ts.isVariableDeclaration(d))visit(d);
  ordered.push(...runtime.filter(ts.isFunctionDeclaration));
  const source=ordered.map(d=>{
    const owner=d.getSourceFile(),resolve=context(owner).resolveRuntime;
    const transformed=ts.transform(standalone(d),[ctx=>node=>{
      const walk=n=>{
        if(ts.isIdentifier(n)){
          const target=resolve(n);
          if(names.has(target))return ts.factory.createIdentifier(names.get(target));
        }
        return ts.visitEachChild(n,walk,ctx);
      };
      return ts.visitNode(node,walk);
    }]);
    try{return printer.printNode(ts.EmitHint.Unspecified,transformed.transformed[0],owner);}
    finally{transformed.dispose();}
  }).join("\n");
  return {source,entry:names.get(root)};
}

import {createRequire} from "node:module";
let _ts;
const _tsRequire=createRequire(import.meta.url);
function _loadTs(){if(!_ts)_ts=_tsRequire("typescript");return _ts;}
const ts=new Proxy({},{get(_t,p){const m=_loadTs(),v=m[p];return typeof v==="function"?v.bind(m):v;},has(_t,p){return p in _loadTs();},ownKeys(){return Reflect.ownKeys(_loadTs());},getOwnPropertyDescriptor(_t,p){return Object.getOwnPropertyDescriptor(_loadTs(),p);}});
import {createFlowBuilder,flowPortId} from "../flow-model.mjs";
import {digest} from "../snapshot.mjs";
import {mergeOrderedRecordRuns} from "../ordered-records.mjs";

// The same lexical port-layout rule is used for extraction and durable
// rebinding; no checker or expression traversal is needed for the latter.
function declareLayout(declarations,{port,gap}){
  const storage=[],functions=[];
  for(const [n,owner] of declarations){
    if(ts.isFunctionLike(n)&&n.body){
      const params=n.parameters.map((p,i)=>{
        const name=p.name.getText(),id=port(owner,"parameter",name,i,p);
        if(ts.isIdentifier(p.name))storage.push([p,id]);
        if(!ts.isIdentifier(p.name)||p.dotDotDotToken)
          gap(owner,p,"parameter","Destructuring or rest parameter requires a richer binding model");
        return {id,rest:!!p.dotDotDotToken,destructured:!ts.isIdentifier(p.name)};
      });
      functions.push([n,{owner,params,returns:port(owner,"return","return","return",n)}]);
    }
    if(ts.isVariableDeclaration(n)||ts.isPropertyDeclaration(n)||ts.isPropertyAssignment(n)){
      const id=port(owner,"storage",n.name.getText(),"storage",n);
      if(ts.isIdentifier(n.name)||ts.isStringLiteral(n.name)||ts.isNumericLiteral(n.name))
        storage.push([n,id]);
      else gap(owner,n,"binding","Computed or destructured storage is not resolved");
    }
  }
  return {storage,functions};
}
export function lexicalTypeScriptLayout(declarations){
  const ids=[];
  const layout=declareLayout(declarations,{port(owner,kind,name,identity){
    const id=flowPortId(owner,kind,identity);ids.push(id);return id;
  },gap(){}});
  return {layout,ids};
}
export function rebindTypeScriptFlowLayout(fragment,loc){
  const ports=new Map(fragment.flow.ports.filter(p=>["parameter","return","storage"].includes(p.kind)).map(p=>[p.id,p]));
  const layout=declareLayout(fragment.declarations,{
    port(owner,kind,name,identity,n){
      const id=flowPortId(owner,kind,identity),p=ports.get(id),at=loc(n);
      if(!p||p.owner!==owner||p.kind!==kind||p.name!==name||p.file!==at.file||p.start!==at.start||p.end!==at.end)
        throw Error("Persisted flow port does not bind");
      ports.delete(id);return id;
    },gap(){}
  });
  if(ports.size)throw Error("Unbound persisted flow port");
  return layout;
}

// A deliberately flow-insensitive candidate analysis based on compiler symbols.
// The extraction is independent of the declaration graph's traversal algorithms.
export function buildTypeScriptFlow({sources,declIds,fileId,loc,checker,fragments,reuse=new Map(),fragmentMode=false}) {
  let flow=createFlowBuilder();
  const declarationPorts=new Map(),functions=new Map(),functionsByOwner=new Map();
  let expressionPorts,visitedFunctions;
  const builders=new Map();
  const at=n=>({...loc(n),contentHash:digest(n.getText(n.getSourceFile()))});
  const site=n=>{const p=loc(n);return [p.file,p.start,p.end];};
  const connect=(from,to,kind,n)=>flow.edge(from,to,kind,loc(n));
  const guard=(guards,to,n)=>guards.forEach(p=>connect(p,to,"control",n));
  const gap=(owner,n,kind,detail)=>flow.boundary(owner,kind,detail,loc(n));
  // Cross-file references use declaration port layouts, whether newly
  // extracted, resident or rebound from a durable semantic fragment.
  for(const sf of sources){
    const fragment=fragments.get(sf);
    if(!reuse.has(sf)){
      flow=createFlowBuilder();builders.set(sf,flow);
      fragment.layout=declareLayout(fragment.declarations,{
        port:(owner,kind,name,identity,n)=>flow.port(owner,kind,name,identity,at(n)),gap});
    }
    for(const [n,id] of fragment.layout.storage)declarationPorts.set(n,id);
    for(const [n,info] of fragment.layout.functions){
      functions.set(n,info);functionsByOwner.set(info.owner,info);
    }
  }
  function portsOfSymbol(symbol) {
    if(symbol&&(symbol.flags&ts.SymbolFlags.Alias)) {
      try{symbol=checker.getAliasedSymbol(symbol);}catch{return [];}
    }
    return [...new Set((symbol?.declarations??[]).map(d=>declarationPorts.get(d)).filter(Boolean))];
  }
  const symbolPorts=n=>portsOfSymbol(checker.getSymbolAtLocation(n));
  function storageTargets(n,owner) {
    if(ts.isIdentifier(n))return symbolPorts(n);
    if(ts.isPropertyAccessExpression(n)) {
      gap(owner,n,"alias","Property storage is a candidate; object identity is not modeled");
      return symbolPorts(n.name);
    }
    gap(owner,n,"binding","Computed or destructured storage target is not modeled");
    return [];
  }
  function read(n,owner,guards=[]) {
    if(!n)return undefined;
    if(expressionPorts.has(n))return expressionPorts.get(n);
    const call=ts.isCallExpression(n)||ts.isNewExpression(n);
    const id=flow.port(owner,call?"call-result":"expression",
      ts.isIdentifier(n)?n.text:ts.SyntaxKind[n.kind],site(n),at(n));
    expressionPorts.set(n,id);
    const value=child=>connect(read(child,owner,guards),id,"value",n);
    if(ts.isIdentifier(n)) {
      const ports=symbolPorts(n);
      ports.forEach(p=>connect(p,id,"read",n));
      if(!ports.length)gap(owner,n,"read","Value origin not resolved to a modeled storage or parameter");
    } else if(ts.isBinaryExpression(n)) {
      const op=n.operatorToken.kind;
      if(op>=ts.SyntaxKind.FirstAssignment&&op<=ts.SyntaxKind.LastAssignment) {
        const rhs=read(n.right,owner,guards);
        connect(rhs,id,"value",n);
        if(op!==ts.SyntaxKind.EqualsToken)value(n.left);
        if(ts.isPropertyAccessExpression(n.left))value(n.left.expression);
        if(ts.isElementAccessExpression(n.left)){value(n.left.expression);value(n.left.argumentExpression);}
        const targets=storageTargets(n.left,owner);
        if(!targets.length)gap(owner,n,"write","Assignment storage is unresolved");
        targets.forEach(p=>{connect(id,p,"write",n);guard(guards,p,n);});
      } else {
        value(n.left);value(n.right);
        if([ts.SyntaxKind.AmpersandAmpersandToken,ts.SyntaxKind.BarBarToken,ts.SyntaxKind.QuestionQuestionToken].includes(op))
          connect(read(n.left,owner,guards),id,"control",n);
      }
    } else if(ts.isTemplateExpression(n)) {
      for(const span of n.templateSpans)value(span.expression);
    } else if(ts.isArrayLiteralExpression(n)) {
      for(const element of n.elements) {
        if(ts.isOmittedExpression(element))continue;
        value(element);
        if(ts.isSpreadElement(element))gap(owner,element,"spread","Array spread element identity is not modeled");
      }
    } else if(ts.isObjectLiteralExpression(n)) {
      for(const property of n.properties) {
        if(ts.isPropertyAssignment(property)) {
          const rhs=read(property.initializer,owner,guards);
          connect(rhs,id,"value",property);
          const storage=declarationPorts.get(property);
          if(storage){connect(rhs,storage,"write",property);guard(guards,storage,property);}
          if(ts.isComputedPropertyName(property.name))value(property.name.expression);
        } else if(ts.isShorthandPropertyAssignment(property)) {
          const ports=portsOfSymbol(checker.getShorthandAssignmentValueSymbol(property));
          ports.forEach(p=>connect(p,id,"read",property));
          if(!ports.length)gap(owner,property,"read","Shorthand value origin is unresolved");
          if(property.objectAssignmentInitializer)value(property.objectAssignmentInitializer);
        } else if(ts.isSpreadAssignment(property)) {
          value(property.expression);
          gap(owner,property,"spread","Object spread field identity is not modeled");
        } else gap(owner,property,"member","Object method, accessor or other member is only partially modeled");
      }
      gap(owner,n,"alias","Object construction has candidate aggregate value dependencies, not field-sensitive heap identity");
    } else if(ts.isConditionalExpression(n)) {
      const condition=read(n.condition,owner,guards);
      connect(condition,id,"control",n);
      for(const branch of [n.whenTrue,n.whenFalse])
        connect(read(branch,owner,[...guards,condition]),id,"value",n);
    } else if(call) {
      const args=(n.arguments??[]).map(a=>read(a,owner,guards));
      const info=ts.isCallExpression(n)?functions.get(checker.getResolvedSignature(n)?.declaration):undefined;
      const spread=(n.arguments??[]).some(ts.isSpreadElement);
      const simple=info&&!spread&&!info.params.some(p=>p.rest||p.destructured)&&args.length<=info.params.length;
      if(simple) {
        args.forEach((arg,i)=>connect(arg,info.params[i].id,"argument",n));
        connect(info.returns,id,"result",n);
        // Method dispatch may reach a different implementation.
        if(!ts.isIdentifier(n.expression))
          gap(owner,n,"dispatch","Call links describe the compiler candidate, not all dynamic targets");
      } else {
        args.forEach(arg=>connect(arg,id,"opaque",n));
        gap(owner,n,"call","Unmodeled call, construction, spread or signature; argument/result relation is opaque");
      }
      if(ts.isPropertyAccessExpression(n.expression)||ts.isElementAccessExpression(n.expression))
        connect(read(n.expression.expression,owner,guards),id,"opaque",n);
      if(ts.isElementAccessExpression(n.expression))
        connect(read(n.expression.argumentExpression,owner,guards),id,"opaque",n);
      guard(guards,id,n);
    } else if(ts.isPropertyAccessExpression(n)||ts.isElementAccessExpression(n)) {
      value(n.expression);
      if(ts.isPropertyAccessExpression(n))symbolPorts(n.name).forEach(p=>connect(p,id,"read",n));
      else value(n.argumentExpression);
      gap(owner,n,"alias","Field/element access has unresolved object identity");
    } else if((ts.isPrefixUnaryExpression(n)||ts.isPostfixUnaryExpression(n))&&
      [ts.SyntaxKind.PlusPlusToken,ts.SyntaxKind.MinusMinusToken].includes(n.operator)) {
      value(n.operand);
      const targets=storageTargets(n.operand,owner);
      if(!targets.length)gap(owner,n,"write","Update storage is unresolved");
      targets.forEach(p=>{connect(id,p,"write",n);guard(guards,p,n);});
    } else if(ts.isFunctionLike(n)) {
      walk(n,owner,[]);
      gap(owner,n,"closure","Function value and captured environment are not modeled");
    } else if(ts.isLiteralExpression(n)||[ts.SyntaxKind.TrueKeyword,ts.SyntaxKind.FalseKeyword,
      ts.SyntaxKind.NullKeyword].includes(n.kind)) {
      // Literal is a source, not a dependency on a name.
    } else {
      ts.forEachChild(n,c=>{if(ts.isExpression(c))value(c);});
      if(!(ts.isParenthesizedExpression(n)||ts.isAsExpression(n)||ts.isTypeAssertionExpression(n)||
        ts.isNonNullExpression(n)||ts.isPrefixUnaryExpression(n)||ts.isAwaitExpression(n)))
        gap(owner,n,"expression","Expression semantics only partially modeled: "+ts.SyntaxKind[n.kind]);
    }
    return id;
  }
  function walk(n,owner,guards=[]) {
    if(!n||ts.isTypeNode(n)||ts.isImportDeclaration(n)||ts.isExportDeclaration(n)||
      ts.isInterfaceDeclaration(n)||ts.isTypeAliasDeclaration(n))return;
    if(ts.isFunctionLike(n)) {
      const f=functions.get(n);
      if(!f||visitedFunctions.has(n))return;
      visitedFunctions.add(n);
      for(let i=0;i<n.parameters.length;i++) {
        const p=n.parameters[i];
        if(p.initializer) {
          connect(read(p.initializer,f.owner),f.params[i].id,"value",p);
          gap(f.owner,p,"default","Default evaluation depends on argument presence");
        }
      }
      if(ts.isBlock(n.body))walk(n.body,f.owner,[]);
      else connect(read(n.body,f.owner),f.returns,"value",n.body);
      return;
    }
    if(ts.isVariableDeclaration(n)||ts.isPropertyDeclaration(n)||ts.isPropertyAssignment(n)) {
      const target=declarationPorts.get(n);
      if(n.initializer) {
        const rhs=read(n.initializer,owner,guards);
        if(target){connect(rhs,target,"write",n);guard(guards,target,n);}
        else gap(owner,n,"binding","Initializer storage is unresolved");
      }
      return;
    }
    if(ts.isReturnStatement(n)||ts.isThrowStatement(n)) {
      const isReturn=ts.isReturnStatement(n);
      const output=isReturn?functionsByOwner.get(owner)?.returns:
        flow.port(owner,"throw","throw",site(n),at(n));
      if(output){connect(read(n.expression,owner,guards),output,"value",n);guard(guards,output,n);}
      return;
    }
    if(ts.isIfStatement(n)) {
      const condition=read(n.expression,owner,guards);
      walk(n.thenStatement,owner,[...guards,condition]);
      walk(n.elseStatement,owner,[...guards,condition]);
      return;
    }
    if(ts.isWhileStatement(n)||ts.isDoStatement(n)) {
      const condition=read(n.expression,owner,guards);
      gap(owner,n,"control","Loop iterations and reaching definitions are not modeled");
      walk(n.statement,owner,[...guards,condition]);return;
    }
    if(ts.isForStatement(n)) {
      walk(n.initializer,owner,guards);
      const condition=read(n.condition,owner,guards);
      const loopGuards=condition?[...guards,condition]:guards;
      gap(owner,n,"control","Loop iterations and reaching definitions are not modeled");
      walk(n.statement,owner,loopGuards);read(n.incrementor,owner,loopGuards);return;
    }
    if(ts.isForOfStatement(n)||ts.isForInStatement(n)||ts.isSwitchStatement(n)||ts.isTryStatement(n))
      gap(owner,n,"control","Complex control flow only partially modeled");
    if(ts.isExpression(n)){read(n,owner,guards);return;}
    ts.forEachChild(n,c=>walk(c,owner,guards));
  }
  for(const sf of sources) {
    if(reuse.has(sf))continue;
    const fragment=fragments.get(sf);
    flow=builders.get(sf);builders.delete(sf);
    expressionPorts=new Map();visitedFunctions=new Set();
    gap(fileId(sf),sf,"coverage","Flow-insensitive, context-insensitive candidate graph; heap, runtime dispatch and complete control flow are not modeled");
    ts.forEachChild(sf,n=>walk(n,fileId(sf),[]));
    // Function expressions inside unmodeled expression shapes still get a body analysis.
    for(const [n,f] of fragment.layout.functions)walk(n,f.owner,[]);
    fragment.flow=flow.finish();
  }
  if(fragmentMode)return;
  const runs=[...fragments.values()].map(f=>f.flow);
  const combineEdges=(a,b)=>{
    // Keep immutable prior evidence and the original observation order.
    const evidence=a.evidence.slice();
    for(const at of b.evidence)
      if(!evidence.some(p=>p.file===at.file&&p.start===at.start&&p.end===at.end))evidence.push(at);
    return {...a,evidence};
  };
  return {schema:"gs-code/flow-v1",
    ports:mergeOrderedRecordRuns(runs.map(f=>f.ports),p=>p.id),
    edges:mergeOrderedRecordRuns(runs.map(f=>f.edges),e=>JSON.stringify([e.from,e.kind,e.to]),combineEdges),
    boundaries:mergeOrderedRecordRuns(runs.map(f=>f.boundaries),b=>JSON.stringify(b),(a)=>a)};
}
